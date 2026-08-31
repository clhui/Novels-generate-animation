/**
 * 流水线服务：8 步制作流程
 * 1 import       导入小说
 * 2 analysis     AI 分析
 * 3 characters   角色资产（设定+立绘生成）
 * 4 scenes       场景资产（场景设计+首帧图）
 * 5 episodes     剧集拆分
 * 6 storyboard   分镜脚本
 * 7 generation   画面/视频生成
 * 8 compose      合成导出
 */
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const ai = require('./aiClient');
const projectService = require('./projectService');
const genLog = require('./generationLogService');
const { loadStyleContext } = require('./assetService');
const { H3_REF2VA_SYSTEM, CAMERA_LANGUAGE, buildH3UserPrompt } = require('./h3Prompt');

const STEPS = [
  { key: 'import', label: '导入小说', desc: '上传或粘贴小说原文，建立项目档案' },
  { key: 'analysis', label: 'AI 分析', desc: 'AI 分析故事结构、角色、世界观与艺术风格' },
  { key: 'strategy', label: '改编战略', desc: '生成企划书并逐模块拍板' },
  { key: 'adaptation', label: '改编稿', desc: '基于战略生成影视化改编稿' },
  { key: 'characters', label: '角色资产', desc: '生成角色设定档案与立绘形象' },
  { key: 'scenes', label: '场景设计', desc: '设计核心场景，生成场景首帧图' },
  { key: 'episodes', label: '剧集拆分', desc: '将小说拆分为可制作的剧集' },
  { key: 'storyboard', label: '分镜脚本', desc: '为每集生成分镜与镜头提示词' },
  { key: 'generation', label: '画面生成', desc: '批量生成分镜画面/动画视频' },
  { key: 'compose', label: '合成导出', desc: '编排片段、配音与字幕，合成最终视频' },
];

/** 改编战略是否已全部模块拍板（每个模块所有决策都终态 + 模块数据有内容） */
function isStrategyDecided(project) {
  let strategy = project?.strategy_data;
  try { strategy = typeof strategy === 'string' ? JSON.parse(strategy) : (strategy || {}); } catch { strategy = {}; }
  if (!strategy || !strategy.modules) return false;
  const TERMINAL = ['approved', 'modified', 'rejected'];
  const decisions = db.prepare('SELECT * FROM strategy_decisions WHERE project_id = ?').all(project.id);
  for (const mod of Object.values(strategy.modules)) {
    const modDecisions = decisions.filter((d) => d.module_key === mod.key);
    if (modDecisions.length === 0) return false;
    if (!modDecisions.every((d) => TERMINAL.includes(d.status))) return false;
    const data = mod.data || {};
    if (!(Object.keys(data).length > 0 && JSON.stringify(data) !== '{}')) return false;
  }
  return true;
}

function getPipeline(projectId) {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId);
  if (!project) return { projectId, steps: [] };
  const steps = STEPS.map((s, i) => ({
    ...s,
    step: i + 1,
    status: project.current_step > i + 1 ? 'done' : project.current_step === i + 1 ? 'active' : 'pending',
  }));
  // 完成后门控：改编战略须全部模块拍板、改编稿须已生成，才标记「完成」（未达成保持 active；未到达保持 pending）
  const strategyDecided = isStrategyDecided(project);
  const adaptationDone = !!(project.adapted_script || '').trim();
  const capped = steps.map((s) => {
    if (s.key === 'strategy' && !strategyDecided && (s.status === 'done' || s.status === 'active')) return { ...s, status: 'active' };
    if (s.key === 'adaptation' && !adaptationDone && (s.status === 'done' || s.status === 'active')) return { ...s, status: 'active' };
    return s;
  });
  return {
    projectId,
    currentStep: project.current_step,
    status: project.status,
    steps: capped,
  };
}

/**
 * 确定性 seed：同一机位 → 同一 seed → 相近构图
 */
function posSeed(posId) {
  let h = 0;
  for (let i = 0; i < posId.length; i++) {
    h = ((h << 5) - h + posId.charCodeAt(i)) | 0;
  }
  return Math.abs(h) % 2147483647;
}

/**
 * 机位一致性 prompt 后缀（英文为主，分镜 prompt 为英文）
 */
function posConsistencySuffix(pos, samePosPrevImage) {
  const parts = [
    `Camera position consistency: this shot belongs to camera position "${pos.name}".`,
    pos.description ? `Position spec: ${pos.description}.` : '',
    'Keep identical framing, camera angle, subject placement, lighting direction and background layout as other shots from this position.',
  ];
  if (samePosPrevImage) {
    parts.push('Maintain the exact same visual setup as the reference image of this camera position.');
  }
  return parts.filter(Boolean).join(' ');
}

/**
 * 加载项目机位 map：{posId: {...pos, scene_count, first_image}}
 */
function loadPosMap(projectId) {
  const rows = db.prepare(
    `SELECT cp.*, (
       SELECT s.image_path FROM scenes s
       WHERE s.camera_pos_id = cp.id AND s.image_path != ''
       ORDER BY s.scene_number LIMIT 1
     ) AS first_image
     FROM camera_positions cp WHERE cp.project_id = ?`
  ).all(projectId);
  return Object.fromEntries(rows.map((r) => [r.id, r]));
}

/**
 * 加载项目资产 map：{assetId: asset}（含提示词字段 + file_path + metadata，供镜头绑定合成提示词）
 */
function loadAssetMap(projectId) {
  const rows = db.prepare(
    "SELECT id, type, name, prompt, appearance_prompt, personality_prompt, costume_prompt, scene_overview_prompt, scene_objects_prompt, file_path, metadata, status FROM assets WHERE project_id = ?"
  ).all(projectId);
  return Object.fromEntries(rows.map((r) => [r.id, r]));
}

/**
 * 按镜头绑定合成一致性 prompt：角色外貌/表情 + 服装 + 场景 + 镜头自身提示词 + 艺术风格 + 机位一致性后缀
 */
function buildBoundPrompt(sc, assetMap, pos, artStyle = '') {
  const parts = [];
  const char = sc.character_id ? assetMap[sc.character_id] : null;
  const costume = sc.costume_id ? assetMap[sc.costume_id] : null;
  const sceneAsset = sc.scene_asset_id ? assetMap[sc.scene_asset_id] : null;

  // 角色外貌 + 性格语调 + 表情（绑定角色优先用其 prompt，缺省 appearance_prompt；性格影响姿态/气度）
  if (char) {
    const charDesc = char.prompt || char.appearance_prompt || '';
    const persona = char.personality_prompt ? `; personality: ${char.personality_prompt}` : '';
    parts.push(`Character (${char.name}): ${charDesc}${persona}${sc.expression ? `, ${sc.expression} expression` : ''}`);
  }
  if (costume) {
    const costumeDesc = costume.prompt || costume.costume_prompt || '';
    if (costumeDesc) parts.push(`Costume (${costume.name}): ${costumeDesc}`);
  }
  if (sceneAsset) {
    const sceneDesc = sceneAsset.prompt || sceneAsset.scene_overview_prompt || '';
    if (sceneDesc) parts.push(`Scene (${sceneAsset.name}): ${sceneDesc}`);
  }

  const base = sc.prompt || sc.description || '';
  if (base) parts.push(base);

  const assembled = parts.join('\n');
  // 全片统一艺术风格：追加后缀，保证每镜风格一致（无则回退不注入）
  const styleSuffix = artStyle ? `\n\nOverall art style: ${artStyle}. Keep this style consistent across all shots.` : '';
  const suffix = pos ? posConsistencySuffix(pos, pos.first_image) : '';
  const joined = `${assembled}${styleSuffix}`;
  return suffix ? `${joined}\n\n${suffix}` : joined;
}

/**
 * 收集分镜可用的参考图：绑定角色/服装/场景资产的已生成图 + 机位首帧（供「参考图生图」用）。
 */
function gatherShotRefImages(sc, assetMap, pos) {
  const refs = [];
  for (const id of [sc.character_id, sc.costume_id, sc.scene_asset_id]) {
    const a = id ? assetMap[id] : null;
    if (a && a.file_path && a.status === 'completed') refs.push(a.file_path);
  }
  if (pos && pos.first_image) refs.push(pos.first_image);
  return [...new Set(refs)].slice(0, 8);
}

/**
 * 执行流水线步骤
 * @param {string} projectId
 * @param {string} step 步骤 key
 * @param {function} onProgress (progress, message)
 */
async function executeStep(projectId, step, onProgress = () => {}, options = {}) {
  const project = projectService.getById(projectId);
  if (!project) throw new Error('项目不存在');

  const stepIdx = STEPS.findIndex((s) => s.key === step);
  if (stepIdx === -1) throw new Error(`未知步骤: ${step}`);

  const result = await runStep(project, step, onProgress, options);

  // 更新项目步骤
  const currentStep = Math.max(project.current_step, stepIdx + 2);
  const status = currentStep > STEPS.length ? 'completed' : (project.status === 'completed' ? 'completed' : 'in_progress');
  projectService.update(projectId, { current_step: Math.min(currentStep, STEPS.length), status });
  return result;
}

/**
 * 把弹窗勾选的「设为默认」参数写回 text2image 默认配置的 extra_config
 * （seed 不落默认：seed 是生成策略，不是固定参数；仅 resolution/steps/cfg 为默认值）
 */
function saveGenerationDefaults(genParams = {}) {
  if (!genParams || typeof genParams !== 'object') return;
  const defaults = {};
  if (genParams.resolution) defaults.resolution = String(genParams.resolution);
  if (genParams.steps != null) defaults.steps = Number(genParams.steps);
  if (genParams.cfg != null) defaults.cfg_scale = Number(genParams.cfg); // 与 buildOverrides 的 extra.cfg_scale 读取约定一致
  if (Object.keys(defaults).length === 0) return;

  const cfg = db.prepare(
    "SELECT * FROM api_configs WHERE api_type = 'text2image' AND enabled = 1 ORDER BY is_default DESC, created_at ASC LIMIT 1"
  ).get();
  if (!cfg) return;
  let extra = {};
  try { extra = JSON.parse(cfg.extra_config || '{}'); } catch {}
  extra = { ...extra, ...defaults };
  db.prepare("UPDATE api_configs SET extra_config = ?, updated_at = datetime('now','localtime') WHERE id = ?")
    .run(JSON.stringify(extra), cfg.id);
  console.log(`[Pipeline] 已将生成默认参数写回 text2image 配置 ${cfg.name}: ${JSON.stringify(defaults)}`);
}

async function runStep(project, step, onProgress, options = {}) {
  switch (step) {
    case 'import':
      onProgress(100, '小说已就绪');
      return { message: '小说已导入' };

    case 'analysis': {
      onProgress(10, '正在分析故事结构...');
      // 弹窗传入：指定 text2text 配置 + 临时温度；saveAsDefault 时把所选配置设为默认
      const aOpts = options.params || {};
      if (options.saveAsDefault && aOpts.configId) {
        db.prepare("UPDATE api_configs SET is_default = 0, updated_at = datetime('now','localtime') WHERE api_type = 'text2text' AND id != ?")
          .run(aOpts.configId);
        db.prepare("UPDATE api_configs SET is_default = 1, enabled = 1, updated_at = datetime('now','localtime') WHERE id = ?")
          .run(aOpts.configId);
      }
      const updated = await projectService.analyzeNovel(project.id, {
        configId: aOpts.configId,
        temperature: aOpts.temperature,
        contentOverride: aOpts.contentOverride,
        images: aOpts.images,
      });
      onProgress(60, '正在建立角色与世界观档案...');
      onProgress(100, '分析完成');
      return { message: 'AI 分析完成', characters: (updated.analysis_data?.characters || []).length };
    }

    case 'strategy': {
      onProgress(10, '正在生成改编战略企划书...');
      const strategyService = require('./strategyService');
      const raw = db.prepare('SELECT strategy_data FROM projects WHERE id = ?').get(project.id)?.strategy_data;
      let sdata = {};
      try { sdata = typeof raw === 'string' ? JSON.parse(raw) : (raw || {}); } catch { sdata = {}; }
      if (!sdata.generatedAt) {
        await strategyService.generateStrategy(project.id); // 无企划书才生成，避免覆盖人工拍板
      }
      const decided = isStrategyDecided({ id: project.id, strategy_data: db.prepare('SELECT strategy_data FROM projects WHERE id = ?').get(project.id)?.strategy_data });
      onProgress(100, decided ? '改编战略已全部拍板' : '企划书已生成，请逐模块拍板');
      return { message: decided ? '改编战略已完成（全部拍板）' : '企划书已生成，请逐模块拍板' };
    }

    case 'adaptation': {
      onProgress(10, '正在生成改编稿...');
      await projectService.generateAdaptation(project.id);
      // 提炼全篇情绪弧线（失败不阻塞改编稿完成）
      let arcErr = '';
      try { onProgress(70, '提炼情绪弧线...'); await projectService.deriveEmotionArc(project.id); } catch (e) { arcErr = e.message; console.warn('[Pipeline] 情绪弧线失败:', e.message); }
      const len = (db.prepare('SELECT adapted_script FROM projects WHERE id = ?').get(project.id)?.adapted_script || '').length;
      onProgress(100, '改编稿已生成');
      return { message: `改编稿已生成（${len} 字）${arcErr ? '；情绪弧线提取失败' : ''}` };
    }

    case 'characters': {
      const characters = db.prepare(
        "SELECT * FROM assets WHERE project_id = ? AND type = 'character' ORDER BY created_at"
      ).all(project.id);
      if (characters.length === 0) {
        // 没有角色档案时先做一次分析
        await projectService.analyzeNovel(project.id);
      }
      if (options.params && options.params.batch) {
        const done = await batchGenerateCharacters(project.id, onProgress);
        onProgress(100, `批量完成 ${done} 个角色立绘/声样`);
        return { message: `批量生成 ${done} 个角色立绘/声样`, count: done };
      }
      onProgress(50, `已建立 ${characters.length} 个角色档案，可手动或批量生成立绘/声样`);
      onProgress(100, '角色资产就绪');
      return { message: '角色资产就绪', count: characters.length };
    }

    case 'scenes': {
      const scenes = db.prepare(
        "SELECT * FROM assets WHERE project_id = ? AND type = 'scene' ORDER BY created_at"
      ).all(project.id);
      if (scenes.length === 0) {
        // 确保分析过（分析时已创建场景资产）
        await projectService.analyzeNovel(project.id);
      }
      if (options.params && options.params.batch) {
        const done = await batchGenerateScenes(project.id, onProgress);
        onProgress(100, `批量完成 ${done} 个场景图`);
        return { message: `批量生成 ${done} 个场景图`, count: done };
      }
      onProgress(100, `已设计 ${scenes.length} 个核心场景`);
      return { message: '场景设计就绪', count: scenes.length };
    }

    case 'episodes': {
      onProgress(10, '正在拆分剧集...');
      const episodes = await splitEpisodes(project);
      onProgress(100, `已拆分为 ${episodes.length} 集`);
      return { message: `已拆分为 ${episodes.length} 集`, count: episodes.length };
    }

    case 'storyboard': {
      onProgress(10, '正在生成分镜脚本...');
      const total = await generateStoryboards(project, onProgress);
      onProgress(100, `已生成 ${total} 个分镜`);
      return { message: `已生成 ${total} 个分镜`, count: total };
    }

    case 'generation': {
      onProgress(10, '正在批量生成画面...');
      // 弹窗传入的生成参数：只对本次批量生效；seed 留空则回退机位一致性
      const genParams = options.params || {};
      // 勾选「设为默认」→ 把 resolution/steps/cfg 写回 text2image 默认配置
      if (options.saveAsDefault) saveGenerationDefaults(genParams);
      // force=true 时连已完成分镜也重新生成（生成新版本，旧版进历史）
      const statusCond = options.force ? '' : " AND status != 'completed'";
      const scenes = db.prepare(
        `SELECT * FROM scenes WHERE project_id = ?${statusCond} ORDER BY episode_id, scene_number`
      ).all(project.id);
      const total = scenes.length;
      if (total === 0) {
        onProgress(100, '没有待生成的分镜');
        return { message: '没有待生成的分镜', count: 0 };
      }
      // 机位 map：同机位用同 seed + 一致性 prompt
      const posMap = loadPosMap(project.id);
      // 资产 map：镜头绑定的角色/场景/服装资产提示词合成
      const assetMap = loadAssetMap(project.id);
      // 全片统一艺术风格：注入到每个分镜 prompt，保证整片风格一致
      const styleCtx = loadStyleContext(project.id);
      let done = 0;
      for (let i = 0; i < total; i++) {
        const sc = scenes[i];
        onProgress(10 + Math.round((i / total) * 85), `生成画面 ${i + 1}/${total}: ${sc.title || sc.id}`);
        try {
          const pos = sc.camera_pos_id ? posMap[sc.camera_pos_id] : null;
          // 弹窗参数并入（负面提示词默认空）；seed 未传时回退机位确定性 seed
          const params = { ...genParams, negativePrompt: genParams.negativePrompt ?? '' };
          params.seed = genParams.seed != null ? Number(genParams.seed) : (pos ? posSeed(pos.id) : undefined);
          // 绑定资产合成 prompt：角色外貌/表情 + 服装 + 场景 + 镜头提示词 + 艺术风格 + 机位一致性
          const finalPrompt = buildBoundPrompt(sc, assetMap, pos, styleCtx.artStyle);
          // 勾选「参考图生图」：用绑定角色立绘/场景参考图作输入图（走 image2image 配置），否则文生图
          let result;
          if (genParams.img2img) {
            const refImages = gatherShotRefImages(sc, assetMap, pos);
            if (refImages.length) {
              result = await ai.imageToImageAuto(finalPrompt, { ...params, refImages });
            } else { result = await ai.textToImageAuto(finalPrompt, params); }
          } else {
            result = await ai.textToImageAuto(finalPrompt, params);
          }
          let url = result.url || '';
          if (!url && (result.taskId || result.id)) {
            // 异步任务：轮询直到完成
            onProgress(10 + Math.round((i / total) * 85), `画面 ${i + 1}/${total} 任务已提交，等待生成...`);
            const output = await ai.pollTask(result.config, result.taskId || result.id);
            const urls = (output?.results || []).map((r) => r.url).filter(Boolean);
            url = urls[0] || '';
          }
          if (url) {
            // 合并生成来源到 scenes.metadata（就近可读「当前版本用什么生成的」）
            let meta = {};
            try { meta = JSON.parse(sc.metadata || '{}'); } catch {}
            meta.generatedBy = result.configInfo || {};
            db.prepare(
              `UPDATE scenes SET image_path = ?, status = 'completed', metadata = ?, updated_at = datetime('now','localtime') WHERE id = ?`
            ).run(url, JSON.stringify(meta), sc.id);
            // 落一条生成日志 = 该分镜画面的一个历史版本
            try {
              genLog.log({
                project_id: project.id, content_type: 'image', target_type: 'scene', target_id: sc.id,
                configInfo: result.configInfo, prompt: finalPrompt, params: { seed: params.seed, boundPrompt: finalPrompt },
                result_path: url,
              });
            } catch (e) { console.warn('[GenLog] 分镜画面记录失败:', e.message); }
            // 自动入库：分镜画面 → frame 资产（幂等，重生成同步指向新图）
            try {
              const autoAsset = require('./assetAutoCreator');
              autoAsset.registerFrame({
                projectId: project.id, sceneId: sc.id, sceneNumber: sc.scene_number,
                title: sc.title, url, prompt: finalPrompt, configInfo: result.configInfo,
              });
            } catch (e) { console.warn('[AutoAsset] 分镜画面入库失败:', e.message); }
            // 首个完成的同机位图作为该机位参考图
            if (pos && !pos.first_image) {
              pos.first_image = url;
            }
            done++;
            // 勾选「同时生成 H3 视频」：有 h3_prompt 且该镜已生成首帧后，用参考图生成 H3 参考生视频
            if (options.params && options.params.batchH3 && sc.h3_prompt) {
              onProgress(10 + Math.round((i / total) * 85), `H3 视频 ${i + 1}/${total}...`);
              try { await generateSceneH3Video(sc.id); } catch (e) { console.warn(`[Pipeline] H3 视频失败 (${sc.id}):`, e.message); }
            }
          } else {
            console.warn(`[Pipeline] 分镜 ${sc.id} 未获取到生成结果`);
          }
        } catch (e) {
          console.warn(`[Pipeline] 分镜画面生成失败 (${sc.id}): ${e.message}`);
        }
      }
      onProgress(100, `已完成 ${done}/${total} 个画面`);
      return { message: `已完成 ${done}/${total} 个画面`, count: done };
    }

    case 'compose': {
      onProgress(100, '合成功能在「视频合成」页面完成');
      return { message: '请前往视频合成页面完成最终导出' };
    }

    default:
      throw new Error(`未知步骤: ${step}`);
  }
}

// ============ 剧集拆分 ============

async function splitEpisodes(project) {
  // 删除旧的未完成剧集
  db.prepare("DELETE FROM episodes WHERE project_id = ? AND status = 'draft'").run(project.id);

  const content = (projectService.workingTextOf(project) || '').slice(0, 12000);
  const analysis = typeof project.analysis_data === 'string' ? JSON.parse(project.analysis_data || '{}') : (project.analysis_data || {});

  const system = '你是动画剧集编剧。请将小说拆分为 3-5 集动画剧集，每集约 3-5 分钟，每集结尾都要留下让观众好奇下一集剧情的伏笔/悬念钩子。必须返回 JSON 数组。';
  const prompt = `请将以下小说拆分为动画剧集，返回 JSON 数组：
[{"title": "集标题", "summary": "本集剧情摘要", "content": "本集详细内容（包含关键对白和情节推进，1000字以内）", "duration": 240, "hook": "本集结尾的伏笔/悬念钩子（一句简短的话，引出观众对下一集的期待）"}]

【拆分要求】
- 每集都要有清晰的开端、发展、结尾
- 每集结尾必须留下伏笔（hook）：悬念、未解之谜、新线索、或一个让观众忍不住想看下一集的转折；hook 要自然融入剧情，不得生硬
- 伏笔要在下一集得到呼应或解决，形成连续的观剧钩子
- 遵循原著的叙事节奏与关键情节，不得为制造悬念而偏离主线

小说梗概：${analysis.summary || ''}
小说内容：
${content}`;

  let episodes = [];
  let resp = null;
  try {
    resp = await ai.chatWithInfoAuto({ system, user: prompt, temperature: 0.6 });
    episodes = ai.extractJson(resp.text, []);
  } catch (e) {
    console.warn('[Pipeline] 剧集拆分失败:', e.message);
    episodes = [];
  }

  if (!Array.isArray(episodes) || episodes.length === 0) {
    // fallback: 按字数简单切分
    const chunks = Math.max(1, Math.min(5, Math.ceil((content.length || 0) / 4000)));
    for (let i = 0; i < chunks; i++) {
      episodes.push({ title: `第${i + 1}集`, summary: '', content: content.slice(i * 4000, (i + 1) * 4000), duration: 240 });
    }
  }

  const insert = db.prepare(`
    INSERT INTO episodes (id, project_id, episode_number, title, summary, content, hook, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'published')
  `);
  episodes.forEach((ep, i) => {
    insert.run(uuidv4(), project.id, i + 1, ep.title || `第${i + 1}集`, ep.summary || '', ep.content || '', ep.hook || '');
  });

  // 记录「用什么生成的」
  try {
    genLog.log({
      project_id: project.id, content_type: 'episodes', target_type: 'project', target_id: project.id,
      configInfo: resp?.configInfo, prompt,
      summary: episodes.map((e, i) => `${i + 1}. ${e.title || ''}`).join('；').slice(0, 200),
    });
  } catch (e) { console.warn('[GenLog] 剧集拆分记录失败:', e.message); }

  return episodes;
}

// ============ 分镜生成 ============

async function generateStoryboards(project, onProgress) {
  const episodes = db.prepare(
    'SELECT * FROM episodes WHERE project_id = ? ORDER BY episode_number'
  ).all(project.id);

  if (episodes.length === 0) {
    await splitEpisodes(project);
  }
  const eps = db.prepare(
    'SELECT * FROM episodes WHERE project_id = ? ORDER BY episode_number'
  ).all(project.id);

  // 清除旧分镜
  db.prepare('DELETE FROM scenes WHERE project_id = ?').run(project.id);

  // 项目机位列表：AI 生成分镜时自动归类
  const positions = db.prepare(
    'SELECT id, name, description FROM camera_positions WHERE project_id = ? ORDER BY order_index'
  ).all(project.id);
  const posInstruction = positions.length > 0
    ? `\n\n本项目已定义机位（同一机位的镜头画面需保持构图一致）：
${positions.map((p, i) => `${i + 1}. "${p.name}"${p.description ? ` — ${p.description}` : ''}（机位ID: ${p.id}）`).join('\n')}
请为每个分镜判断所属机位，在 camera_pos_id 字段填写对应机位ID（无匹配可留空）。对话轮次中同一角色的反应镜头应归同一机位（如A说话→B说话→A再说话，两个A镜头归同一机位）。`
    : '';

  // 项目资产清单：AI 生成分镜时自动识别绑定角色/场景/服装（返回名字，插入时回查 id）
  const { charAssets, sceneAssets, costumeAssets, all: refAssets } = fetchRefAssets(project.id);
  // 名字 → 资产 id 映射（未命中留空，不误绑）
  const nameToId = {};
  [...charAssets, ...sceneAssets, ...costumeAssets].forEach((a) => { nameToId[a.name] = a.id; });
  const assetInstruction = `\n\n本项目已定义以下资产（镜头必须绑定到这些资产，用于生成时保持一致性）：
${charAssets.length > 0 ? '角色：' + charAssets.map((a) => `"${a.name}"`).join('、') : '（无角色资产）'}
${sceneAssets.length > 0 ? '场景：' + sceneAssets.map((a) => `"${a.name}"`).join('、') : '（无场景资产）'}
${costumeAssets.length > 0 ? '服装：' + costumeAssets.map((a) => `"${a.name}"`).join('、') : '（无服装资产）'}
请为每个分镜判断：涉及的主要角色填 character_name（用上述角色名，找不到可留空）、发生地点填 scene_name（用上述场景名）、角色所穿服装填 costume_name（用上述服装名，可留空）。必须使用上面的资产名，不要编造。`;

  // 全篇情绪弧线：让分镜按情绪节段给每个镜头落 mood / emotionChange
  let arc = [];
  try { arc = JSON.parse(project.emotion_arc || '[]'); } catch { arc = []; }
  const emotionInstruction = arc.length
    ? `\n\n本剧情绪弧线（按剧情推进的主导情绪与心境转变，请让每个分镜的情绪与之呼应）：
${arc.map((b, i) => `${i + 1}. ${b.segment || '段'}：${b.mood || ''}${b.shift ? ` ${b.shift}` : ''}`).join('\n')}
请为每个分镜填 mood（本镜主导情绪，中文 2-4 字，如 压抑/紧张/温馨/悲伤/决绝）与 emotionChange（相对上一镜的情绪变化，如 从压抑转向决绝；首镜填「开场」）。同时按剧情情绪与角色性格，为每个分镜的主要角色填 expression（该镜角色脸上的具体表情，用英文枚举：neutral/happy/sad/angry/surprised，如情绪悲伤可 sad，决绝坚定可 neutral 但眼神坚定）。`
    : '';

  // 艺术风格 + 世界观：让分镜的画面/镜头描述统一到已拍板风格与设定
  const styleCtx = loadStyleContext(project.id);
  const styleInstruction = [
    styleCtx.artStyle ? `\n\n【艺术风格】全片统一采用：${styleCtx.artStyle}。每个分镜的画面描述、AI 绘画提示词都要体现这一风格。` : '',
    styleCtx.worldRules ? `\n\n【世界观设定】${styleCtx.worldRules}${styleCtx.timeline ? `；时间线 ${styleCtx.timeline}` : ''}。镜头里的环境、建筑、器物、人物行为须符合该设定。` : '',
    styleCtx.locations.length ? `\n\n【本片场景地点】${styleCtx.locations.join('、')}。分镜发生的场景应来自这些地点，不要凭空新增。` : '',
  ].filter(Boolean).join('');

  const system = '你是动画分镜师。请为剧集生成详细分镜，每个分镜包含画面描述、对白、镜头运动、AI 绘画提示词，并标注本镜主导情绪、情绪变化与主要角色表情。必须返回 JSON 数组。';
  const insert = db.prepare(`
    INSERT INTO scenes (id, project_id, episode_id, scene_number, title, description, dialogue, camera, duration, prompt, camera_pos_id, character_id, costume_id, scene_asset_id, status, mood, emotion_change, expression)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?)
  `);

  let total = 0;
  for (let i = 0; i < eps.length; i++) {
    const ep = eps[i];
    onProgress(10 + Math.round((i / Math.max(1, eps.length)) * 80), `分镜: ${ep.title}...`);
    const prompt = `剧集：${ep.title}\n内容：${(ep.content || '').slice(0, 3000)}${styleInstruction}${posInstruction}${assetInstruction}${emotionInstruction}\n\n请生成 3-6 个分镜，返回 JSON 数组：
[{"title": "镜头标题", "description": "画面内容描述（含人物动作、环境）", "dialogue": "对白或旁白", "camera": "镜头运动（如：推近/特写/全景/俯拍）", "duration": 5, "prompt": "英文AI绘画提示词，含角色外貌、场景、光线、风格", "mood": "本镜主导情绪（中文2-4字）", "emotionChange": "相对上一镜的情绪变化（首镜填开场）", "expression": "主要角色表情（neutral/happy/sad/angry/surprised）"${positions.length > 0 ? ', "camera_pos_id": "所属机位ID或空"' : ''}, "character_name": "涉及的主要角色名或空", "scene_name": "发生地场景名或空", "costume_name": "角色所穿服装名或空"}]`;

    try {
      const resp = await ai.chatWithInfoAuto({ system, user: prompt, temperature: 0.7 });
      const scenes = ai.extractJson(resp.text, []);
      if (Array.isArray(scenes)) {
        const validPosIds = new Set(positions.map((p) => p.id));
        scenes.forEach((s, j) => {
          const posId = s.camera_pos_id && validPosIds.has(s.camera_pos_id) ? s.camera_pos_id : '';
          // 资产名回查 id（命中才绑定）
          const charId = nameToId[s.character_name] || '';
          const sceneId = nameToId[s.scene_name] || '';
          const costumeId = nameToId[s.costume_name] || '';
          insert.run(
            uuidv4(), project.id, ep.id, j + 1,
            s.title || `分镜 ${j + 1}`,
            s.description || '',
            s.dialogue || '',
            s.camera || '',
            s.duration || 5,
            s.prompt || '',
            posId,
            charId,
            costumeId,
            sceneId,
            s.mood || '',
            s.emotionChange || '',
            s.expression || ''
          );
          total++;
        });
        // 记录「分镜提示词用什么生成的」
        try {
          genLog.log({
            project_id: project.id, content_type: 'storyboard', target_type: 'episode', target_id: ep.id,
            configInfo: resp.configInfo, prompt,
            summary: `本集 ${scenes.length} 个分镜${scenes[0]?.title ? '，首镜：' + scenes[0].title : ''}`.slice(0, 200),
          });
        } catch (e) { console.warn('[GenLog] 分镜记录失败:', e.message); }
      }
    } catch (e) {
      console.warn(`[Pipeline] 分镜生成失败 (${ep.title}):`, e.message);
    }
    // 为本集所有分镜生成 H3（Ref2VA）视频提示词，写回 scenes.h3_prompt
    try {
      await generateEpisodeH3(project, ep, refAssets);
    } catch (e) {
      console.warn(`[Pipeline] H3 提示词生成失败 (${ep.title}):`, e.message);
    }
  }
  return total;
}

// 项目可用参考资产清单（分镜/H3 共用）
function fetchRefAssets(projectId) {
  const charAssets = db.prepare(
    "SELECT id, name, description, prompt, appearance_prompt, personality_prompt FROM assets WHERE project_id = ? AND type = 'character' ORDER BY created_at"
  ).all(projectId);
  const sceneAssets = db.prepare(
    "SELECT id, name, prompt, scene_overview_prompt FROM assets WHERE project_id = ? AND type = 'scene' ORDER BY created_at"
  ).all(projectId);
  const costumeAssets = db.prepare(
    "SELECT id, name, prompt, costume_prompt, related_asset_id FROM assets WHERE project_id = ? AND type = 'costume' ORDER BY created_at"
  ).all(projectId);
  const all = [
    ...charAssets.map((a) => ({ type: 'character', name: a.name, description: a.description, prompt: a.prompt, appearance_prompt: a.appearance_prompt, personality_prompt: a.personality_prompt })),
    ...sceneAssets.map((a) => ({ type: 'scene', name: a.name, prompt: a.prompt, scene_overview_prompt: a.scene_overview_prompt })),
    ...costumeAssets.map((a) => ({ type: 'costume', name: a.name, prompt: a.prompt, costume_prompt: a.costume_prompt })),
  ];
  return { charAssets, sceneAssets, costumeAssets, all };
}

/**
 * 为单个剧集的所有分镜生成 H3（Ref2VA）提示词，写回 scenes.h3_prompt。
 * 返回成功填充的分镜数。逐集一次调用，h3_prompt 把参考资产标成 <Subject N>、该镜首帧标成 <Picture 1>。
 */
async function generateEpisodeH3(project, ep, assets) {
  const shots = db.prepare(
    'SELECT id, title, description, dialogue, camera, duration, prompt, mood, emotion_change, expression, ref_prev_end, ref_next_start, character_id, costume_id, scene_asset_id FROM scenes WHERE episode_id = ? ORDER BY scene_number'
  ).all(ep.id);
  if (shots.length === 0) return 0;
  const user = buildH3UserPrompt(ep, shots, assets);
  const resp = await ai.chatWithInfoAuto({ system: `${H3_REF2VA_SYSTEM}\n\n${CAMERA_LANGUAGE}`, user, temperature: 0.7 });
  const arr = ai.extractJson(resp.text, []);
  let filled = 0;
  if (Array.isArray(arr)) {
    const upd = db.prepare('UPDATE scenes SET h3_prompt = ? WHERE id = ?');
    for (const item of arr) {
      const hole = Number.isInteger(item.index) ? shots[item.index] : null;
      if (hole && item.h3_prompt) { upd.run(String(item.h3_prompt).trim(), hole.id); filled++; }
    }
  }
  try {
    genLog.log({
      project_id: project.id, content_type: 'storyboard_h3', target_type: 'episode', target_id: ep.id,
      configInfo: resp.configInfo, prompt: user,
      summary: `本集 ${shots.length} 个分镜，H3 提示词填充 ${filled} 个`,
    });
  } catch (e) { console.warn('[GenLog] H3 分镜记录失败:', e.message); }
  return filled;
}

/** 为项目所有剧集生成/重刷 H3 分镜提示词（可独立重跑，不动分镜本身） */
async function generateStoryboardH3(projectId) {
  const project = db.prepare('SELECT id, title FROM projects WHERE id = ?').get(projectId);
  if (!project) throw new Error('项目不存在');
  const eps = db.prepare('SELECT * FROM episodes WHERE project_id = ? ORDER BY episode_number').all(projectId);
  const refAssets = fetchRefAssets(projectId).all;
  let filled = 0;
  for (const ep of eps) {
    try { filled += await generateEpisodeH3(project, ep, refAssets); } catch (e) { console.warn(`[Pipeline] H3 提示词失败 (${ep.title}):`, e.message); }
  }
  return filled;
}

/**
 * 找邻镜的分镜帧资产 id：dir='prev' → 同机位上一镜；'next' → 下一镜。无则 null。
 * 用于「参考同机位上一镜结束帧 / 参考下一镜起始帧」的连续性。
 */
function neighborFrameAssetId(sc, dir) {
  let neighbor;
  if (dir === 'prev') {
    neighbor = sc.camera_pos_id
      ? db.prepare(
        "SELECT id FROM scenes WHERE project_id = ? AND camera_pos_id = ? AND (episode_id < ? OR (episode_id = ? AND scene_number < ?)) ORDER BY episode_id DESC, scene_number DESC LIMIT 1"
      ).get(sc.project_id, sc.camera_pos_id, sc.episode_id, sc.episode_id, sc.scene_number)
      : null;
  } else {
    neighbor = db.prepare(
      "SELECT id FROM scenes WHERE project_id = ? AND (episode_id > ? OR (episode_id = ? AND scene_number > ?)) ORDER BY episode_id ASC, scene_number ASC LIMIT 1"
    ).get(sc.project_id, sc.episode_id, sc.episode_id, sc.scene_number);
  }
  if (!neighbor) return null;
  const f = db.prepare(
    "SELECT id FROM assets WHERE project_id = ? AND type = 'frame' AND metadata LIKE ? ORDER BY created_at DESC LIMIT 1"
  ).get(sc.project_id, `%"sourceSceneId":"${neighbor.id}"%`);
  return f?.id || null;
}

/**
 * 用分镜的 H3 提示词 + 参考图（分镜帧资产 + 绑定角色/场景/服装资产）生成 H3 参考生视频，
 * 结果写 scenes.video_path。返回视频 url。
 */
async function generateSceneH3Video(sceneId) {
  const sc = db.prepare('SELECT * FROM scenes WHERE id = ?').get(sceneId);
  if (!sc) throw new Error('分镜不存在');
  if (!sc.h3_prompt) throw new Error('该分镜还没有 H3 提示词，请先「生成H3提示词」');
  // 参考图：分镜帧资产（metadata.sourceSceneId 反链）+ 绑定角色/场景/服装资产
  const refIds = [];
  const frame = db.prepare(
    "SELECT id FROM assets WHERE project_id = ? AND type = 'frame' AND metadata LIKE ? ORDER BY created_at DESC LIMIT 1"
  ).get(sc.project_id, `%"sourceSceneId":"${sceneId}"%`);
  if (frame) refIds.push(frame.id);
  for (const id of [sc.character_id, sc.scene_asset_id, sc.costume_id]) if (id) refIds.push(id);
  // 连续性参考：勾选「参考同机位上一镜结束帧 / 参考下一镜起始帧」→ 取对应邻镜帧资产
  if (sc.ref_prev_end) { const n = neighborFrameAssetId(sc, 'prev'); if (n) refIds.push(n); }
  if (sc.ref_next_start) { const n = neighborFrameAssetId(sc, 'next'); if (n) refIds.push(n); }
  const imgTypes = ['character', 'scene', 'prop', 'costume', 'frame'];
  const valid = [];
  for (const id of [...new Set(refIds)]) {
    const a = db.prepare("SELECT id, type, file_path, status FROM assets WHERE id = ?").get(id);
    if (a && a.file_path && a.status === 'completed' && imgTypes.includes(a.type)) valid.push(a.id);
  }
  if (valid.length === 0) throw new Error('该分镜没有可用的参考图片（先生成画面/绑定资产）');
  // 提示词：勾选连续性时追加接续说明（覆盖 h3_prompt 生成后才勾选的情况）
  let prompt = sc.h3_prompt;
  const hints = [];
  if (sc.ref_prev_end) hints.push("This shot continues from the previous shot's end frame (same camera position): at the start, match its composition, subject placement, and lighting.");
  if (sc.ref_next_start) hints.push("This shot must land on the next shot's start frame: keep the final composition, lighting, and subject position compatible with the next shot's opening.");
  if (hints.length) prompt += '\n\nContinuity hints: ' + hints.join(' ');
  const result = await ai.referenceToVideoAuto(prompt, { imageAssetIds: valid, duration: sc.duration || 5 });
  const url = result.url || '';
  if (!url) throw new Error('H3 视频生成未返回结果');
  let meta = {}; try { meta = JSON.parse(sc.metadata || '{}'); } catch {}
  meta.generatedBy = result.configInfo || {};
  meta.h3RefAssetIds = valid;
  db.prepare("UPDATE scenes SET video_path = ?, metadata = ?, updated_at = datetime('now','localtime') WHERE id = ?").run(url, JSON.stringify(meta), sceneId);
  try {
    genLog.log({
      project_id: sc.project_id, content_type: 'video', target_type: 'scene', target_id: sceneId,
      configInfo: result.configInfo, prompt: sc.h3_prompt, params: { imageAssetIds: valid },
      result_path: url, summary: `H3 参考生视频完成（${valid.length} 张参考图）`,
    });
  } catch (e) { console.warn('[GenLog] H3视频记录失败:', e.message); }
  return url;
}

/** 批量生成所有角色资产的主立绘 + 语音样例（单条失败不中断）。返回处理的角色数 */
async function batchGenerateCharacters(projectId, onProgress) {
  const assetService = require('./assetService');
  const chars = db.prepare(
    "SELECT id, name FROM assets WHERE project_id = ? AND type = 'character' ORDER BY created_at"
  ).all(projectId);
  let done = 0;
  for (let i = 0; i < chars.length; i++) {
    const a = chars[i];
    onProgress?.(5 + Math.round((i / Math.max(1, chars.length)) * 88), `生成立绘/声样：${a.name}...`);
    try { await assetService.generateAsset(a.id, { onProgress }); } catch (e) { console.warn(`[资产] 立绘失败 ${a.name}:`, e.message); }
    try { await assetService.generateVoiceSamples(a.id, { onProgress }); } catch (e) { console.warn(`[资产] 声样失败 ${a.name}:`, e.message); }
    done++;
  }
  return done;
}

/** 批量生成所有场景资产的首图（单条失败不中断）。返回处理的场景数 */
async function batchGenerateScenes(projectId, onProgress) {
  const assetService = require('./assetService');
  const scenes = db.prepare(
    "SELECT id, name FROM assets WHERE project_id = ? AND type = 'scene' ORDER BY created_at"
  ).all(projectId);
  let done = 0;
  for (let i = 0; i < scenes.length; i++) {
    const a = scenes[i];
    onProgress?.(5 + Math.round((i / Math.max(1, scenes.length)) * 88), `生成场景图：${a.name}...`);
    try { await assetService.generateAsset(a.id, { onProgress }); } catch (e) { console.warn(`[资产] 场景图失败 ${a.name}:`, e.message); }
    done++;
  }
  return done;
}

module.exports = { STEPS, getPipeline, executeStep, generateStoryboardH3, generateSceneH3Video, batchGenerateCharacters, batchGenerateScenes };
