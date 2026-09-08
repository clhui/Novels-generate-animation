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
const { buildH3UserPrompt } = require('./h3Prompt');
const { applyPresetParams } = require('./paramRegistry');
const { BASE_PROMPTS } = require('./systemPrompts');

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
 * （seed 不落默认：seed 是生成策略，不是固定参数；仅 width/height/steps/cfg 为默认值）
 */
function saveGenerationDefaults(genParams = {}) {
  if (!genParams || typeof genParams !== 'object') return;
  const defaults = {};
  if (genParams.width != null) defaults.width = Number(genParams.width);
  if (genParams.height != null) defaults.height = Number(genParams.height);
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

/**
 * 预设基座 + 运行时覆盖（键按注册表过滤）。params.presetId 不存在或场景不匹配时抛错；
 * 未传 presetId 时原样返回。
 */
function mergePresetParams(capKey, params = {}) {
  if (!params?.presetId) return params;
  const preset = db.prepare(
    `SELECT p.parameters, w.scenario_type FROM workflow_presets p LEFT JOIN workflows w ON p.workflow_id = w.id WHERE p.id = ?`
  ).get(params.presetId);
  if (!preset) throw new Error('参数预设不存在');
  if (preset.scenario_type && preset.scenario_type !== capKey) {
    throw new Error(`预设场景(${preset.scenario_type})与能力(${capKey})不匹配`);
  }
  let presetParams = {};
  try { presetParams = JSON.parse(preset.parameters || '{}'); } catch {}
  const { presetId, ...runtime } = params;
  return applyPresetParams(capKey, runtime, presetParams);
}

/** 把所选配置设为 text2text 默认（其余同类型取消默认），并确保其启用 */
function setText2textDefault(configId) {
  db.prepare("UPDATE api_configs SET is_default = 0, updated_at = datetime('now','localtime') WHERE api_type = 'text2text' AND id != ?")
    .run(configId);
  db.prepare("UPDATE api_configs SET is_default = 1, enabled = 1, updated_at = datetime('now','localtime') WHERE id = ?")
    .run(configId);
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
      if (options.saveAsDefault && aOpts.configId) setText2textDefault(aOpts.configId);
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
      if (!sdata.generatedAt || options.force) {
        const tOpts = options.params || {};
        if (options.saveAsDefault && tOpts.configId) setText2textDefault(tOpts.configId);
        // 已有企划书 + force = 明确的重生成请求：走迭代契约（已拍板值延续、冲突标记、状态转修订中），不会静默覆盖人工拍板
        await strategyService.generateStrategy(project.id, { configId: tOpts.configId, temperature: tOpts.temperature, contentOverride: tOpts.contentOverride });
      } else {
        // 不静默跳过：明确反馈，避免「点了开始生成却什么都没发生」
        onProgress(100, '企划书已存在，未重新生成');
        return { message: '企划书已存在，已跳过生成（未做任何修改）。如需重生成，请在生成时确认重生成。' };
      }
      const decided = isStrategyDecided({ id: project.id, strategy_data: db.prepare('SELECT strategy_data FROM projects WHERE id = ?').get(project.id)?.strategy_data });
      onProgress(100, decided ? '改编战略已全部拍板' : '企划书已生成，请逐模块拍板');
      return { message: decided ? '改编战略已完成（全部拍板）' : '企划书已生成，请逐模块拍板' };
    }

    case 'adaptation': {
      onProgress(10, '正在生成改编稿...');
      const tOpts = options.params || {};
      if (options.saveAsDefault && tOpts.configId) setText2textDefault(tOpts.configId);
      await projectService.generateAdaptation(project.id, {
        configId: tOpts.configId,
        temperature: tOpts.temperature,
        contentOverride: tOpts.contentOverride,
        images: tOpts.images,
        onProgress: (p, m) => onProgress(p, m),
      });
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
        const done = await batchGenerateCharacters(project.id, onProgress, {
          configId: options.params.configId,
          temperature: options.params.temperature,
          imageConfigId: options.params.imageConfigId,
          voiceConfigId: options.params.voiceConfigId,
        });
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
        const done = await batchGenerateScenes(project.id, onProgress, {
          configId: options.params.configId,
          temperature: options.params.temperature,
          imageConfigId: options.params.imageConfigId,
        });
        onProgress(100, `批量完成 ${done} 个场景图`);
        return { message: `批量生成 ${done} 个场景图`, count: done };
      }
      onProgress(100, `已设计 ${scenes.length} 个核心场景`);
      return { message: '场景设计就绪', count: scenes.length };
    }

    case 'episodes': {
      onProgress(10, '正在拆分剧集...');
      const tOpts = options.params || {};
      if (options.saveAsDefault && tOpts.configId) setText2textDefault(tOpts.configId);
      const episodes = await splitEpisodes(project, { configId: tOpts.configId, temperature: tOpts.temperature, contentOverride: tOpts.contentOverride });
      onProgress(100, `已拆分为 ${episodes.length} 集`);
      return { message: `已拆分为 ${episodes.length} 集`, count: episodes.length };
    }

    case 'storyboard': {
      onProgress(10, '正在生成分镜脚本...');
      const tOpts = options.params || {};
      if (options.saveAsDefault && tOpts.configId) setText2textDefault(tOpts.configId);
      const total = await generateStoryboards(project, onProgress, { configId: tOpts.configId, temperature: tOpts.temperature });
      onProgress(100, `已生成 ${total} 个分镜`);
      return { message: `已生成 ${total} 个分镜`, count: total };
    }

    case 'generation': {
      onProgress(10, '正在批量生成画面...');
      // 弹窗传入的生成参数：只对本次批量生效；seed 留空则回退机位一致性
      const rawParams = options.params || {};
      // configId 是控制键（模型/工作流选择），预设套用会过滤掉它 → 先抽出，再作为 withFailoverEx 第三参透传
      const { configId, ...rawRest } = rawParams;
      // 预设套用（预设基座 + 运行时覆盖）；img2img/batchH3/h3Params 是流程开关不是注册表参数，需单独保留
      const genParams = {
        ...mergePresetParams('text2image', rawRest),
        ...(rawRest.img2img != null ? { img2img: rawRest.img2img } : {}),
        ...(rawRest.batchH3 != null ? { batchH3: rawRest.batchH3 } : {}),
        ...(rawRest.h3Params ? { h3Params: rawRest.h3Params } : {}),
      };
      const explicitCfg = configId ? { configId } : undefined;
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
          const params = { ...genParams, negativePrompt: genParams.negative_prompt ?? genParams.negativePrompt ?? '' };
          params.seed = genParams.seed != null ? Number(genParams.seed) : (pos ? posSeed(pos.id) : undefined);
          // 绑定资产合成 prompt：角色外貌/表情 + 服装 + 场景 + 镜头提示词 + 艺术风格 + 机位一致性
          const finalPrompt = buildBoundPrompt(sc, assetMap, pos, styleCtx.artStyle);
          // 勾选「参考图生图」：用绑定角色立绘/场景参考图作输入图（走 image2image 配置），否则文生图
          let result;
          if (genParams.img2img) {
            const refImages = gatherShotRefImages(sc, assetMap, pos);
            if (refImages.length) {
              result = await ai.imageToImageAuto(finalPrompt, { ...params, refImages }, explicitCfg);
            } else { result = await ai.textToImageAuto(finalPrompt, params, explicitCfg); }
          } else {
            result = await ai.textToImageAuto(finalPrompt, params, explicitCfg);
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
              try { await generateSceneH3Video(sc.id, options.params?.h3Params || {}); } catch (e) { console.warn(`[Pipeline] H3 视频失败 (${sc.id}):`, e.message); }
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

/**
 * 改编战略摘要（步骤7 ← 步骤3 衔接）：从战略数据提取拆分剧集必须遵循的拍板约束。
 * 战略未生成或字段为空时返回空文本/空集数（调用方回退默认 3-5 集行为）。
 */
function strategyDigestOf(project) {
  let sd = project.strategy_data;
  try { sd = typeof sd === 'string' ? JSON.parse(sd || '{}') : (sd || {}); } catch { sd = {}; }
  const mods = sd.modules || {};
  const cap = mods.capacity?.data || {};
  const nar = mods.narrative?.data || {};
  const plot = mods.plot?.data || {};
  const lines = [];
  const epCount = Number(cap.episodesCount);
  const perMin = Number(cap.perEpisodeMinutes);
  if (Number.isFinite(epCount) && epCount > 0) {
    lines.push(`目标集数：约 ${Math.round(epCount)} 集${Number.isFinite(perMin) && perMin > 0 ? `，每集约 ${perMin} 分钟` : ''}（按此拆分，集数不得偏差过大）`);
  }
  const sel = cap.chapterSelection || {};
  const kept = Array.isArray(sel.kept) ? sel.kept.filter(Boolean) : [];
  const dropped = Array.isArray(sel.dropped) ? sel.dropped.filter(Boolean) : [];
  if (kept.length) lines.push(`保留章节：${kept.join('、')}`);
  if (dropped.length) lines.push(`删减章节（其剧情不再出现）：${dropped.join('、')}`);
  if (nar.mainPOV) lines.push(`主视角：${nar.mainPOV}`);
  if (nar.pacingCurve) lines.push(`节奏曲线：${nar.pacingCurve}`);
  if (plot.mainline) lines.push(`主线：${plot.mainline}`);
  const subs = Array.isArray(plot.subplots) ? plot.subplots.filter((s) => s && s.name) : [];
  if (subs.length) {
    lines.push(`支线处理：${subs.map((s) => `${s.name}(${s.action === 'cut' ? '删减' : s.action === 'merge' ? '并入主线' : '保留'})`).join('、')}`);
  }
  if (sd.mediumType) lines.push(`载体形态：${sd.mediumType}${sd.targetAudience ? `；目标受众：${sd.targetAudience}` : ''}`);
  return {
    text: lines.join('\n'),
    epCount: Number.isFinite(epCount) && epCount > 0 ? Math.round(epCount) : null,
    perMin: Number.isFinite(perMin) && perMin > 0 ? perMin : null,
  };
}

/** 校验/整理某项目的剧集唯一性：同一 (project_id, episode_number) 只保留一行。
 *  被分镜引用的行优先保留（同集数下多行都被引用时取被引用最多的那行，其余行的
 *  scenes.episode_id 统一重指向保留行，再删除重复行）；无引用则保留最早一行。
 *  返回处理掉多少重复集组。修复「拆分剧集重跑重复插入 published」的积压。 */
function collapseDuplicateEpisodes(projectId) {
  const groups = db.prepare(
    'SELECT episode_number FROM episodes WHERE project_id = ? GROUP BY episode_number HAVING COUNT(*) > 1'
  ).all(projectId);
  if (!groups.length) return 0;
  const tx = db.transaction(() => {
    let handled = 0;
    for (const g of groups) {
      const rows = db.prepare(
        'SELECT id, created_at FROM episodes WHERE project_id = ? AND episode_number = ? ORDER BY created_at ASC'
      ).all(projectId, g.episode_number);
      if (rows.length <= 1) continue;
      const ref = db.prepare(
        'SELECT episode_id, COUNT(*) c FROM scenes WHERE episode_id IN (' + rows.map(() => '?').join(',') + ') GROUP BY episode_id'
      ).all(...rows.map((r) => r.id));
      const refCount = new Map(ref.map((r) => [r.episode_id, r.c]));
      // 保留：被分镜引用最多 → 创作时间最早
      const kept = rows.slice().sort((a, b) =>
        (refCount.get(b.id) || 0) - (refCount.get(a.id) || 0) || (a.created_at < b.created_at ? -1 : 1)
      )[0];
      const reassign = db.prepare('UPDATE scenes SET episode_id = ? WHERE episode_id = ?');
      for (const r of rows) {
        if (r.id === kept.id) continue;
        reassign.run(kept.id, r.id);
        db.prepare('DELETE FROM episodes WHERE id = ?').run(r.id);
      }
      handled += 1;
    }
    return handled;
  });
  return tx();
}

async function splitEpisodes(project, opts = {}) {
  // 合并同集数的重复行（场景重指向保留行）。旧逻辑只删 draft、只插 published，重跑必重复堆积，故改为先去重。
  collapseDuplicateEpisodes(project.id);

  // 文本源与确认弹窗「待分析文本」一致：弹窗覆盖值优先，否则改编稿优先（workingTextOf）
  const content = String((opts.contentOverride && String(opts.contentOverride).trim()) || projectService.workingTextOf(project) || '').slice(0, 12000);
  const analysis = typeof project.analysis_data === 'string' ? JSON.parse(project.analysis_data || '{}') : (project.analysis_data || {});

  // 步骤衔接：拆分遵循步骤3改编战略（集数/时长/取舍/主支线）+ 步骤2分析（角色/地点命名一致）
  const strat = strategyDigestOf(project);
  const charNames = (analysis.characters || []).map((c) => c.name).filter(Boolean);
  const locNames = ((analysis.worldbuilding || {}).locations || []).map((l) => l.name).filter(Boolean);
  const chainCtx = [
    strat.text ? `【改编战略约束（改编战略步骤已拍板，必须遵循）】\n${strat.text}` : '',
    charNames.length ? `【出场角色（须使用这些名字，不得改名或新增角色）】${charNames.join('、')}` : '',
    locNames.length ? `【场景地点（须使用这些地点名）】${locNames.join('、')}` : '',
  ].filter(Boolean).join('\n\n');
  const targetText = strat.epCount
    ? `${strat.epCount} 集${strat.perMin ? `、每集约 ${strat.perMin} 分钟` : ''}`
    : '3-5 集';

  const system = projectService.systemPromptFor(project.id, 'episodes');
  const prompt = `请将以下小说拆分为${targetText}，返回 JSON 数组：
[{"title": "集标题", "summary": "本集剧情摘要", "content": "本集详细内容（包含关键对白和情节推进，1000字以内）", "duration": 240, "hook": "本集结尾的伏笔/悬念钩子（一句简短的话，引出观众对下一集的期待）"}]

【拆分要求】
- 每集都要有清晰的开端、发展、结尾
- 每集结尾必须留下伏笔（hook）：悬念、未解之谜、新线索、或一个让观众忍不住想看下一集的转折；hook 要自然融入剧情，不得生硬
- 伏笔要在下一集得到呼应或解决，形成连续的观剧钩子
- 遵循原著的叙事节奏与关键情节，不得为制造悬念而偏离主线
${chainCtx ? `\n${chainCtx}\n` : ''}
小说梗概：${analysis.summary || ''}
小说内容：
${content}`;

  let episodes = [];
  let resp = null;
  try {
    resp = await ai.chatWithInfoAuto(
      { system, user: prompt, temperature: opts.temperature != null ? Number(opts.temperature) : 0.7 },
      opts.configId ? { configId: opts.configId } : undefined
    );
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

  // 按集数在位置替换（upsert）：同集数存在旧行则原地更新（分镜 episode_id 不倒），否则新增；
  // 本次拆分比旧的多集数时修剪多余集数（其分镜重指向最后一个保留集，避免孤立）。
  const selectEp = db.prepare('SELECT id FROM episodes WHERE project_id = ? AND episode_number = ?');
  const updEp = db.prepare(`UPDATE episodes SET title=?, summary=?, content=?, hook=?, status='published' WHERE id=?`);
  const insEp = db.prepare(`INSERT INTO episodes (id, project_id, episode_number, title, summary, content, hook, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'published')`);
  const wrEp = db.transaction((list) => {
    list.forEach((ep, i) => {
      const existing = selectEp.get(project.id, i + 1);
      const title = ep.title || `第${i + 1}集`;
      if (existing) updEp.run(title, ep.summary || '', ep.content || '', ep.hook || '', existing.id);
      else insEp.run(uuidv4(), project.id, i + 1, title, ep.summary || '', ep.content || '', ep.hook || '');
    });
    const extras = db.prepare('SELECT id FROM episodes WHERE project_id = ? AND episode_number > ?').all(project.id, list.length);
    const lastKept = selectEp.get(project.id, list.length);
    for (const ex of extras) {
      if (lastKept) db.prepare('UPDATE scenes SET episode_id = ? WHERE episode_id = ?').run(lastKept.id, ex.id);
      db.prepare('DELETE FROM episodes WHERE id = ?').run(ex.id);
    }
  });
  wrEp(episodes);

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

/**
 * 分镜生成的五段注入上下文（机位/资产清单/情绪弧线/风格世界观/剪辑原则）。
 * generateStoryboards 与 promptPreview 共用，保证「弹窗展示的分块 = 实际注入的文本」。
 */
function buildStoryboardContexts(project) {
  // 项目机位列表：AI 生成分镜时自动归类
  const positions = db.prepare(
    'SELECT id, name, description FROM camera_positions WHERE project_id = ? ORDER BY order_index'
  ).all(project.id);
  const posInstruction = positions.length > 0
    ? `\n\n本项目已定义机位（同一机位的镜头画面需保持构图一致）：
${positions.map((p, i) => `${i + 1}. "${p.name}"${p.description ? ` — ${p.description}` : ''}`).join('\n')}
请为每个分镜判断所属机位，在 camera_pos_name 字段填写对应机位名称（须用上面的机位名原文，不要改写；如镜头构图与描述吻合可选「${positions[0]?.name || ''}」这类最匹配的）。对话轮次中同一角色的反应镜头应归同一机位（如A说话→B说话→A再说话，两个A镜头归同一机位）。`
    : '';

  // 剪辑原则（项目开关 settings.use_editing_principles）：让相邻镜头可剪（衔接五原则）、duration 落在人眼可读区间
  const editingInstruction = projectService.getSettings(project.id).use_editing_principles
    ? `\n\n【剪辑原则（设计相邻镜头与 duration 时必须遵守）】\n${editingPrinciplesContent()}`
    : '';

  // 项目资产清单：AI 生成分镜时自动识别绑定角色/场景/服装（返回名字，插入时回查 id）
  const { charAssets, sceneAssets, costumeAssets, all: refAssets } = fetchRefAssets(project.id);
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

  // 名字 → 资产 id 映射（未命中留空，不误绑）
  const nameToId = {};
  [...charAssets, ...sceneAssets, ...costumeAssets].forEach((a) => { nameToId[a.name] = a.id; });
  const charNames = charAssets.map((a) => a.name);
  const sceneNames = sceneAssets.map((a) => a.name);
  const costumeNames = costumeAssets.map((a) => a.name);

  return { posInstruction, assetInstruction, emotionInstruction, styleInstruction, editingInstruction, positions, nameToId, refAssets, charNames, sceneNames, costumeNames };
}

/** 资产名模糊解析：AI 返回的角色/场景/服装名 → 资产 id。精确 > 别名/简称/包含（取名字最短的命中，避免「林」乱绑多个）。
 *  生成分镜时 AI 可能用别名、简写或带修饰（如「林尘」写成「林师兄」「主角林尘」），精确匹配不到时兜底。 */
function resolveAssetId(rawName, nameToId, nameList) {
  const n = String(rawName || '').trim();
  if (!n) return '';
  if (nameToId[n]) return nameToId[n];
  const hit = nameList.filter((nm) => nm.includes(n) || n.includes(nm)).sort((a, b) => a.length - b.length)[0];
  return hit ? nameToId[hit] : '';
}

/** 剪辑原则正文（打包在仓库里的 video-editing-principles skill，模块级缓存只读一次） */
let _editingPrinciplesCache = null;
function editingPrinciplesContent() {
  if (_editingPrinciplesCache == null) {
    try {
      _editingPrinciplesCache = require('fs').readFileSync(require('path').join(__dirname, 'videoEditingPrinciples.md'), 'utf-8').trim();
    } catch { _editingPrinciplesCache = ''; }
  }
  return _editingPrinciplesCache;
}

/** 分镜生成后的机位提炼：项目原本没有机位时，把本次生成的镜头内容归纳成 3-8 个可复用机位
 *  （这部剧自己的构图语言，而非通用模板），建库后逐镜绑定。提炼失败不抛出——镜头保持未绑定可手工归。
 *  返回创建的机位数。 */
async function deriveAndBindCameraPositions(project, onProgress, opts = {}) {
  // force：删掉现有全部机位再按当前分镜重提炼（用于「重新提炼机位」，刷新旧/通用机位名；不破坏分镜）
  if (opts.force) db.prepare('DELETE FROM camera_positions WHERE project_id = ?').run(project.id);
  const scenes = db.prepare(
    `SELECT s.id, s.title, s.description, s.camera, s.character_id, c.name AS char_name
     FROM scenes s LEFT JOIN assets c ON c.id = s.character_id
     WHERE s.project_id = ? ORDER BY s.episode_id, s.scene_number`
  ).all(project.id).slice(0, 150);
  if (!scenes.length) return 0;
  onProgress?.(90, '根据镜头内容提炼机位...');
  const list = scenes.map((s, i) => {
    const role = s.char_name ? `角色：${s.char_name}；` : '';
    return `${i}. 【${s.title || '未命名'}】${role}运镜：${s.camera || '-'}；画面：${String(s.description || '').replace(/\s+/g, ' ').slice(0, 80)}`;
  }).join('\n');
  const system = '你是动画摄影指导。把一批分镜镜头归纳为少量可复用的机位（特定角色的固定拍法），并给每个镜头指定所属机位。必须返回严格的 JSON 对象，不要输出任何其他文字。';
  const user = `以下是一部动画的分镜镜头（共 ${scenes.length} 个）。请归纳出 3-8 个可复用机位：
- 机位名用「角色 的 景别/构图」格式（如「云笙的特写」「林晚与玄冥的远景」）——同一主体的固定拍法；无明确角色的镜头可用「场景+景别」或纯景别词（如「大殿全景」）
- 同一角色 + 同一景别/构图只建一个机位（保证该角色反复出现时构图一致）；同类构图合并，不要一镜一机位
- name 4-12 字；description 写清构图特征（主体/景别/角度/朝向）
- assignments 里每个镜头都必须分配（i = 镜头清单序号，pos = 机位名原文）

镜头清单：
${list}

返回 JSON：{"positions":[{"name":"...","description":"..."}],"assignments":[{"i":0,"pos":"机位名"}]}`;
  const resp = await ai.chatWithInfoAuto(
    { system, user, temperature: opts.temperature != null ? Number(opts.temperature) : 0.3 },
    opts.configId ? { configId: opts.configId } : undefined
  );
  const data = ai.extractJson(resp.text, {});
  const positions = (Array.isArray(data.positions) ? data.positions : []).filter((p) => p && String(p.name || '').trim());
  if (!positions.length) { console.warn('[Pipeline] 机位提炼未返回有效机位，镜头保持未绑定'); return 0; }
  const colors = ['#1677ff', '#722ed1', '#13c2c2', '#fa8c16', '#52c41a', '#eb2f96', '#f5222d', '#faad14'];
  const nameToId = {};
  const ins = db.prepare('INSERT INTO camera_positions (id, project_id, name, description, color, order_index) VALUES (?, ?, ?, ?, ?, ?)');
  db.transaction(() => {
    positions.forEach((p, i) => {
      const id = uuidv4();
      nameToId[String(p.name).trim()] = id;
      ins.run(id, project.id, String(p.name).trim(), String(p.description || ''), colors[i % colors.length], i);
    });
  })();
  // 绑定：assignments 精确映射；漏掉的镜头按机位名/运镜关键词互含模糊兜底，仍无则留空（可手工归）
  const upd = db.prepare('UPDATE scenes SET camera_pos_id = ? WHERE id = ?');
  const assign = (scene, posName) => {
    const n = String(posName || '').trim();
    if (!n) return false;
    let pid = nameToId[n];
    if (!pid) {
      const hit = positions.find((p) => String(p.name).includes(n) || n.includes(String(p.name)));
      if (hit) pid = nameToId[String(hit.name).trim()];
    }
    if (pid) { upd.run(pid, scene.id); return true; }
    return false;
  };
  let bound = 0;
  const assignedIdx = new Set();
  for (const a of (Array.isArray(data.assignments) ? data.assignments : [])) {
    const idx = Number(a && a.i);
    const sc = Number.isInteger(idx) ? scenes[idx] : null;
    if (!sc || assignedIdx.has(idx)) continue;
    if (assign(sc, a && a.pos)) { bound++; assignedIdx.add(idx); }
  }
  for (let i = 0; i < scenes.length; i++) {
    if (assignedIdx.has(i)) continue;
    // 兜底：有角色则用「角色名+运镜」拼机位名（如「云笙的特写」），无角色用运镜词
    const fallbackName = scenes[i].char_name ? `${scenes[i].char_name}的${scenes[i].camera || ''}` : (scenes[i].camera || '');
    if (assign(scenes[i], fallbackName)) bound++;
  }
  onProgress?.(96, `已提炼 ${positions.length} 个机位，绑定 ${bound}/${scenes.length} 个镜头`);
  return positions.length;
}

/** 分镜生成时每集正文注入上限（字符）。逐集截取，避免单集过长把 style/机位/资产/情绪等上下文挤出。
 *  与 promptPreview「每集正文」提示共用同一常量，保证「展示 = 实际注入」。 */
const STORYBOARD_EPISODE_MAX = 6000;

async function generateStoryboards(project, onProgress, opts = {}) {
  const { episodeId } = opts;
  const episodes = db.prepare(
    'SELECT * FROM episodes WHERE project_id = ? ORDER BY episode_number'
  ).all(project.id);

  if (episodes.length === 0) {
    await splitEpisodes(project, opts);
  }
  let eps = db.prepare(
    'SELECT * FROM episodes WHERE project_id = ? ORDER BY episode_number'
  ).all(project.id);

  // 单集模式（每集各自的「生成本集分镜」按钮）：只清、只生成该集，不动其他集分镜
  if (episodeId) {
    eps = eps.filter((e) => e.id === episodeId);
    if (eps.length === 0) throw new Error('该剧集不存在');
    db.prepare('DELETE FROM scenes WHERE project_id = ? AND episode_id = ?').run(project.id, episodeId);
  } else {
    db.prepare('DELETE FROM scenes WHERE project_id = ?').run(project.id);
  }

  // 项目原本有没有机位：有 → 生成时按机位清单归类；没有 → 生成完镜头后从内容提炼机位并绑定
  const hadPositions = db.prepare('SELECT COUNT(*) c FROM camera_positions WHERE project_id = ?').get(project.id).c > 0;

  const { posInstruction, assetInstruction, emotionInstruction, styleInstruction, editingInstruction, positions, nameToId, refAssets, charNames, sceneNames, costumeNames } = buildStoryboardContexts(project);

  const system = projectService.systemPromptFor(project.id, 'storyboard');
  const insert = db.prepare(`
    INSERT INTO scenes (id, project_id, episode_id, scene_number, title, description, dialogue, camera, duration, prompt, camera_pos_id, character_id, costume_id, scene_asset_id, status, mood, emotion_change, expression)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?)
  `);

  let total = 0;
  for (let i = 0; i < eps.length; i++) {
    const ep = eps[i];
    onProgress(10 + Math.round((i / Math.max(1, eps.length)) * 80), `分镜: ${ep.title}...`);
    const prompt = `剧集：${ep.title}\n内容：${(ep.content || '').slice(0, STORYBOARD_EPISODE_MAX)}${styleInstruction}${posInstruction}${assetInstruction}${emotionInstruction}${editingInstruction}\n\n请生成 3-6 个分镜，返回 JSON 数组：
[{"title": "镜头标题", "description": "画面内容描述（含人物动作、环境）", "dialogue": "对白或旁白", "camera": "镜头运动（如：推近/特写/全景/俯拍）", "duration": 5, "prompt": "英文AI绘画提示词，含角色外貌、场景、光线、风格", "mood": "本镜主导情绪（中文2-4字）", "emotionChange": "相对上一镜的情绪变化（首镜填开场）", "expression": "主要角色表情（neutral/happy/sad/angry/surprised）"${positions.length > 0 ? ', "camera_pos_name": "所属机位名称（从上面机位清单选一个最匹配的，用原文名；无匹配填空）"' : ''}, "character_name": "涉及的主要角色名或空", "scene_name": "发生地场景名或空", "costume_name": "角色所穿服装名或空"}]`;

    try {
      const resp = await ai.chatWithInfoAuto(
        { system, user: prompt, temperature: opts.temperature != null ? Number(opts.temperature) : 0.7 },
        opts.configId ? { configId: opts.configId } : undefined
      );
      const scenes = ai.extractJson(resp.text, []);
      if (Array.isArray(scenes)) {
        // 机位名 → id（AI 回传机位名，插入时回查 id——比直接让 AI 填 UUID 可靠得多；兼容旧格式 camera_pos_id）
        const posNameToId = {};
        positions.forEach((p) => { posNameToId[String(p.name).trim()] = p.id; });
        const findPos = (name) => {
          if (!name) return '';
          const n = String(name).trim();
          if (posNameToId[n]) return posNameToId[n];
          // 模糊：机位名互相包含（如「正面中景A」vs「正面中景」）
          const hit = positions.find((p) => String(p.name).includes(n) || n.includes(String(p.name)));
          return hit ? hit.id : '';
        };
        const validPosIds = new Set(positions.map((p) => p.id));
        scenes.forEach((s, j) => {
          const posId = findPos(s.camera_pos_name) || (s.camera_pos_id && validPosIds.has(s.camera_pos_id) ? s.camera_pos_id : '');
          // 资产名回查 id（命中才绑定）
          const charId = resolveAssetId(s.character_name, nameToId, charNames);
          const sceneId = resolveAssetId(s.scene_name, nameToId, sceneNames);
          const costumeId = resolveAssetId(s.costume_name, nameToId, costumeNames);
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
      await generateEpisodeH3(project, ep, refAssets, opts);
    } catch (e) {
      console.warn(`[Pipeline] H3 提示词生成失败 (${ep.title}):`, e.message);
    }
  }
  // 项目原本没有机位：根据本次生成的镜头内容提炼可复用机位并绑定（不是套通用模板）
  if (!hadPositions && total > 0) {
    try { await deriveAndBindCameraPositions(project, onProgress, opts); } catch (e) { console.warn('[Pipeline] 机位提炼失败:', e.message); }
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
/** H3 生成调用 + 空内容重试：模型偶发截断/返回畸形 JSON（如「Unterminated string」），解析为空数组时自动重试一次，
 *  往往恢复；两次仍空则交由调用方报错。返回 { resp, arr }。 */
async function chatH3(system, user, opts = {}) {
  let resp, arr;
  for (let attempt = 0; attempt < 2; attempt++) {
    resp = await ai.chatWithInfoAuto(
      { system, user, temperature: opts.temperature != null ? Number(opts.temperature) : 0.7 },
      opts.configId ? { configId: opts.configId } : undefined
    );
    arr = ai.extractJson(resp.text, []);
    if (Array.isArray(arr) && arr.length) break;
    console.warn(`[H3] 第 ${attempt + 1} 次未返回可解析内容，重试...`);
  }
  return { resp, arr };
}

async function generateEpisodeH3(project, ep, assets, opts = {}) {
  const shots = db.prepare(
    'SELECT id, title, description, dialogue, camera, duration, prompt, mood, emotion_change, expression, ref_prev_end, ref_next_start, character_id, costume_id, scene_asset_id FROM scenes WHERE episode_id = ? ORDER BY scene_number'
  ).all(ep.id).map(withSceneAssetNames);
  if (shots.length === 0) return 0;
  const user = buildH3UserPrompt(ep, shots, assets);
  const { resp, arr } = await chatH3(projectService.systemPromptFor(project.id, 'h3'), user, opts);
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
async function generateStoryboardH3(projectId, opts = {}) {
  const project = db.prepare('SELECT id, title FROM projects WHERE id = ?').get(projectId);
  if (!project) throw new Error('项目不存在');
  const eps = db.prepare('SELECT * FROM episodes WHERE project_id = ? ORDER BY episode_number').all(projectId);
  const refAssets = fetchRefAssets(projectId).all;
  let filled = 0;
  for (const ep of eps) {
    try { filled += await generateEpisodeH3(project, ep, refAssets, opts); } catch (e) { console.warn(`[Pipeline] H3 提示词失败 (${ep.title}):`, e.message); }
  }
  return filled;
}

/** 给分镜行补绑定资产名（scenes 表只存 character_id/scene_asset_id/costume_id，H3 提示词与弹窗预览需要名字） */
function withSceneAssetNames(sc) {
  const nameOf = (id) => (id ? (db.prepare('SELECT name FROM assets WHERE id = ?').get(id)?.name || '') : '');
  return {
    ...sc,
    character_name: sc.character_id ? nameOf(sc.character_id) : '',
    scene_name: sc.scene_asset_id ? nameOf(sc.scene_asset_id) : '',
    costume_name: sc.costume_id ? nameOf(sc.costume_id) : '',
  };
}

/**
 * 单镜 H3 提示词的注入上下文：镜头脚本（补绑定资产名）+ 本集剧情 + 参考媒体档案。
 * 参考媒体顺序与 generateSceneH3Video 的 resolveSceneRefImages 一致（分镜帧 → 角色 → 场景 → 服装），
 * 保证 <Subject/Picture N> 编号与后续视频生成的媒体注入顺序对齐（对齐媒体编号）；
 * 每个参考带 _note 标注媒体角色，让模型按注入顺序定标签。
 * regenerateSceneH3Prompt 与确认弹窗分块预览（promptPreview case 'h3'）共用，保证「弹窗展示的分块 = 实际注入的文本」。
 */
function sceneH3ContextOf(sceneId) {
  const sc = db.prepare('SELECT * FROM scenes WHERE id = ?').get(sceneId);
  if (!sc) throw new Error('分镜不存在');
  const ROLE_NOTE = { frame: '本镜分镜帧', character: '本镜绑定角色', scene: '本镜绑定场景', costume: '本镜绑定服装' };
  const assetIds = [];
  const frame = db.prepare(
    "SELECT id FROM assets WHERE project_id = ? AND type = 'frame' AND metadata LIKE ? ORDER BY created_at DESC LIMIT 1"
  ).get(sc.project_id, `%"sourceSceneId":"${sceneId}"%`);
  if (frame) assetIds.push(frame.id);
  for (const id of [sc.character_id, sc.scene_asset_id, sc.costume_id]) if (id) assetIds.push(id);
  const refAssets = [];
  for (const id of [...new Set(assetIds)]) {
    const a = db.prepare(
      "SELECT id, type, name, prompt, appearance_prompt, scene_overview_prompt, costume_prompt, description, personality_prompt FROM assets WHERE id = ? AND status = 'completed' AND file_path != ''"
    ).get(id);
    if (a) refAssets.push({ ...a, _note: ROLE_NOTE[a.type] || '' });
  }
  const episode = db.prepare('SELECT title, content FROM episodes WHERE id = ?').get(sc.episode_id) || { title: '', content: '' };
  return { scene: withSceneAssetNames(sc), episode, refAssets };
}

/**
 * 单镜 H3 提示词重生成：基于该镜全部脚本细节（内容/对白/运镜/情绪/表情/画面提示词/绑定角色·场景·服装）
 * + 本集剧情 + 与 generateSceneH3Video 一致的参考媒体顺序（分镜帧 → 角色 → 场景 → 服装）重刷该镜
 * h3_prompt，保证 <Subject/Picture N> 编号与后续视频生成的媒体注入顺序对齐（对齐媒体编号）。
 * 返回 { index, h3_prompt }。
 */
async function regenerateSceneH3Prompt(sceneId, opts = {}) {
  const { scene, episode, refAssets } = sceneH3ContextOf(sceneId);
  const user = buildH3UserPrompt(episode, [scene], refAssets);
  const { resp, arr } = await chatH3(projectService.systemPromptFor(scene.project_id, 'h3'), user, opts);
  const first = Array.isArray(arr) ? arr[0] : null;
  const prompt = first?.h3_prompt ? String(first.h3_prompt).trim() : '';
  if (!prompt) throw new Error('H3 提示词生成失败（模型未返回有效内容，已重试）');
  db.prepare("UPDATE scenes SET h3_prompt = ?, updated_at = datetime('now','localtime') WHERE id = ?").run(prompt, sceneId);
  try {
    genLog.log({
      project_id: scene.project_id, content_type: 'storyboard_h3', target_type: 'scene', target_id: sceneId,
      configInfo: resp.configInfo, prompt: user, summary: `单镜 H3 提示词重生成（${refAssets.length} 参考）`,
    });
  } catch (e) { console.warn('[GenLog] H3 单镜记录失败:', e.message); }
  return { index: 0, h3_prompt: prompt };
}

/** 找相邻分镜（上一镜聚焦同机位，下一镜按顺序）。返回完整 scene 行或 null。 */
function getNeighborScene(sc, dir) {
  let neighbor;
  if (dir === 'prev') {
    neighbor = sc.camera_pos_id
      ? db.prepare(
        "SELECT * FROM scenes WHERE project_id = ? AND camera_pos_id = ? AND (episode_id < ? OR (episode_id = ? AND scene_number < ?)) ORDER BY episode_id DESC, scene_number DESC LIMIT 1"
      ).get(sc.project_id, sc.camera_pos_id, sc.episode_id, sc.episode_id, sc.scene_number)
      : db.prepare(
        "SELECT * FROM scenes WHERE project_id = ? AND (episode_id < ? OR (episode_id = ? AND scene_number < ?)) ORDER BY episode_id DESC, scene_number DESC LIMIT 1"
      ).get(sc.project_id, sc.episode_id, sc.episode_id, sc.scene_number);
  } else {
    neighbor = db.prepare(
      "SELECT * FROM scenes WHERE project_id = ? AND (episode_id > ? OR (episode_id = ? AND scene_number > ?)) ORDER BY episode_id ASC, scene_number ASC LIMIT 1"
    ).get(sc.project_id, sc.episode_id, sc.episode_id, sc.scene_number);
  }
  return neighbor || null;
}

/**
 * 从相邻镜已生成视频抽首尾帧作连续参考图，注册为 frame 资产（按 boundaryKey 幂等）。
 * which: 'prev_last'（上一镜末帧）| 'next_first'（下一镜首帧）。抽帧失败返回 null（不阻断）。
 */
async function extractBoundaryFrameAsset(sc, which, projectId) {
  const dir = which === 'prev_last' ? 'prev' : 'next';
  const neighbor = getNeighborScene(sc, dir);
  if (!neighbor || !neighbor.video_path) return null;
  const { execFileSync } = require('child_process');
  const fs = require('fs'), os = require('os'), path = require('path');
  const { fsPathFromWeb, saveBufferToUploads } = require('./fileStorage');
  const src = fsPathFromWeb(neighbor.video_path);
  if (!src) return null;
  const boundaryKey = `${sc.id}_${which}`;
  const existing = db.prepare(
    "SELECT id FROM assets WHERE project_id = ? AND type = 'frame' AND json_extract(metadata, '$.boundaryKey') = ?"
  ).get(projectId, boundaryKey);
  if (existing) return existing.id;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bnd-'));
  try {
    const outPng = path.join(tmp, `${which}.png`);
    const args = which === 'prev_last'
      ? ['-y', '-loglevel', 'error', '-sseof', '-0.2', '-i', src, '-frames:v', '1', outPng]
      : ['-y', '-loglevel', 'error', '-i', src, '-frames:v', '1', outPng];
    execFileSync('ffmpeg', args, { timeout: 30000 });
    if (!fs.existsSync(outPng) || fs.statSync(outPng).size === 0) return null;
    const web = await saveBufferToUploads(fs.readFileSync(outPng), { ext: 'png', prefix: `bnd_${which}` });
    const id = require('uuid').v4();
    const metadata = { autoCreated: true, category: 'boundary', sourceSceneId: neighbor.id, boundaryKey, tags: ['镜头连续', 'auto'] };
    const name = `${which === 'prev_last' ? '上一镜末帧' : '下一镜首帧'} · ${neighbor.title || ''}`;
    db.prepare(`
      INSERT INTO assets (id, project_id, type, name, description, file_path,
        thumb_path, related_asset_id, metadata, status, error)
      VALUES (?, ?, 'frame', ?, ?, ?, ?, '', ?, 'completed', '')
    `).run(id, projectId, name, neighbor.title || '', web, web, JSON.stringify(metadata));
    return id;
  } catch (e) {
    console.warn(`[Boundary] 抽帧失败 (${which}, ${sc.id}): ${e.message}`);
    return null;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/** 注册一条自动音频资产（对白配音 / BGM），返回资产 id。 */
function registerAudioAsset({ projectId, name, webPath, subType = 'dialogue', configInfo = {} }) {
  const id = require('uuid').v4();
  const metadata = { autoCreated: true, sub_type: subType, category: subType, tags: ['auto'], generatedBy: configInfo || {} };
  db.prepare(`
    INSERT INTO assets (id, project_id, type, name, description, file_path,
      thumb_path, related_asset_id, metadata, status, error)
    VALUES (?, ?, 'audio', ?, ?, ?, '', '', ?, 'completed', '')
  `).run(id, projectId, name, name, webPath, JSON.stringify(metadata));
  return id;
}

/** 对白自动配音（refVoice 勾选 / 能力需要音频且未手动给时）。返回音频资产 id 或 null。 */
async function synthesizeDialogueAudio(sc, projectId, configId) {
  const text = (sc.dialogue || '').trim();
  if (!text) return null;
  const explicit = configId ? { configId } : undefined;
  try {
    const result = await ai.textToVoiceAuto(text, {}, explicit);
    let webPath = '';
    const { saveBufferToUploads, saveRemoteToUploads } = require('./fileStorage');
    if (result.buffer) webPath = await saveBufferToUploads(result.buffer, { ext: 'mp3', prefix: 'tts' });
    if (!webPath && result.audioUrl) webPath = await saveRemoteToUploads(result.audioUrl, { ext: 'mp3', prefix: 'tts' });
    if (!webPath && (result.taskId || result.id)) {
      const output = await ai.pollTask(result.config, result.taskId || result.id, { interval: 3000, timeout: 180000 });
      const url = output?.audio?.url || output?.results?.[0]?.url || '';
      if (url) webPath = await saveRemoteToUploads(url, { ext: 'mp3', prefix: 'tts' });
    }
    if (!webPath) return null;
    return registerAudioAsset({ projectId, name: `对白配音 · ${sc.title || ''}`, webPath, subType: 'dialogue', configInfo: result.configInfo });
  } catch (e) {
    console.warn(`[TTS] 对白配音失败 (${sc.id}): ${e.message}`);
    return null;
  }
}

const toAssetIds = (v) => (Array.isArray(v) ? v.filter(Boolean) : (v ? [v] : []));

/** 镜头视频参考图：分镜帧资产 + 绑定角色/场景/服装资产 + （勾选时）相邻镜已生成视频的首尾帧。返回资产 id 数组。 */
async function resolveSceneRefImages(sc, { refPrev, refNext, projectId }) {
  const refIds = [];
  const frame = db.prepare(
    "SELECT id FROM assets WHERE project_id = ? AND type = 'frame' AND metadata LIKE ? ORDER BY created_at DESC LIMIT 1"
  ).get(sc.project_id, `%"sourceSceneId":"${sc.id}"%`);
  if (frame) refIds.push(frame.id);
  for (const id of [sc.character_id, sc.scene_asset_id, sc.costume_id]) if (id) refIds.push(id);
  if (refPrev) { const n = await extractBoundaryFrameAsset(sc, 'prev_last', projectId); if (n) refIds.push(n); }
  if (refNext) { const n = await extractBoundaryFrameAsset(sc, 'next_first', projectId); if (n) refIds.push(n); }
  const imgTypes = ['character', 'scene', 'prop', 'costume', 'frame'];
  const valid = [];
  for (const id of [...new Set(refIds)]) {
    const a = db.prepare("SELECT id, type, file_path, status FROM assets WHERE id = ?").get(id);
    if (a && a.file_path && a.status === 'completed' && imgTypes.includes(a.type)) valid.push(a.id);
  }
  return valid;
}

/**
 * H3 弹窗「自动挂载参考图」预览：与 resolveSceneRefImages 同源（分镜帧 → 角色 → 场景 → 服装），
 * 但只读无副作用——prev/next 首尾帧提取是确认后才做的重操作，这里不提取，由前端随勾选说明。
 * 同时解析 h3_prompt 的 <Picture N>/<Subject N>/<Audio N>/<Video N> 引用做对账：
 * 挂载序列的位次 = 模型侧 <Picture N> 的编号（images[0] 即 <Picture 1>，首帧契约），
 * 引用编号超出挂载数量即错位/落空，返回 warnings 让弹窗显式提示。
 */
function sceneH3RefsPreview(sceneId) {
  const sc = db.prepare('SELECT * FROM scenes WHERE id = ?').get(sceneId);
  if (!sc) throw new Error('分镜不存在');
  const ROLE_ZH = { frame: '分镜帧', character: '角色', scene: '场景', costume: '服装', prop: '道具' };
  const images = [];
  const push = (id, role) => {
    if (!id) return;
    const a = db.prepare('SELECT id, name, type, file_path, status FROM assets WHERE id = ?').get(id);
    if (a && a.file_path && a.status === 'completed' && ROLE_ZH[a.type]) {
      images.push({ assetId: a.id, role: role || ROLE_ZH[a.type], name: a.name, url: a.file_path });
    }
  };
  const frame = db.prepare(
    "SELECT id FROM assets WHERE project_id = ? AND type = 'frame' AND metadata LIKE ? ORDER BY created_at DESC LIMIT 1"
  ).get(sc.project_id, `%"sourceSceneId":"${sc.id}"%`);
  if (frame) push(frame.id, '分镜帧');
  push(sc.character_id, '角色');
  push(sc.scene_asset_id, '场景');
  push(sc.costume_id, '服装');

  // 挂载位次 = <Picture N> 编号（数组位次即模型引用编号）
  const labeled = images.map((img, i) => ({ ...img, pictureNo: i + 1 }));

  // 解析 h3_prompt 的引用标签（去重升序）
  const promptText = String(sc.h3_prompt || '');
  const distinct = (re) => [...new Set([...promptText.matchAll(re)].map((m) => Number(m[1])))].sort((a, b) => a - b);
  const promptRefs = {
    pictures: distinct(/<Picture\s*(\d+)>/gi),
    subjects: distinct(/<Subject\s*(\d+)>/gi),
    audios: distinct(/<Audio\s*(\d+)>/gi),
    videos: distinct(/<Video\s*(\d+)>/gi),
  };

  // 上一镜成片可用性（<Video N> 运动参考的前提），供告警与返回值共用
  const prev = getNeighborScene(sc, 'prev');
  const prevVideoAvailable = !!(prev && prev.video_path);

  // 对账告警：引用与挂载不呼应时显式暴露，而不是静默落空
  const warnings = [];
  if (!promptText.trim()) warnings.push('该分镜还没有 H3 提示词——请先生成，否则视频没有提示词依据');
  const overPictures = promptRefs.pictures.filter((n) => n > labeled.length);
  if (overPictures.length) {
    warnings.push(`提示词引用了 <Picture ${overPictures.join('>, <Picture ')}>，但本次只挂载 ${labeled.length} 张参考图——超出的引用会落空。请补参考图（生成画面/绑定资产），或重新生成 H3 提示词对齐编号`);
  }
  if (promptRefs.audios.length) {
    warnings.push(`提示词引用了 <Audio ${promptRefs.audios.join('>, <Audio ')}>——需勾选「音色」（对白 TTS）或「音乐」（BGM）才会挂载音频，否则音频引用落空`);
  }
  if (promptRefs.videos.length) {
    warnings.push(`提示词引用了 <Video ${promptRefs.videos.join('>, <Video ')}>——需勾选「音乐」（走视频/图/音乐生视频）且上一镜有成片，才会挂载运动参考视频${prevVideoAvailable ? '' : '；当前上一镜暂无成片'}`);
  }

  return {
    images: labeled,
    promptRefs,
    warnings,
    prevVideoAvailable,
  };
}

/**
 * 单镜画面生成：为指定分镜生成「分镜画面」（scenes.image_path），与步骤7「画面生成」的逐镜逻辑同源。
 * - 机位一致性：同机位用 posSeed 确定性 seed + 构图一致性 prompt 后缀；
 * - 绑定资产合成：角色外貌/表情 + 服装 + 场景 + 镜头 prompt + 全片艺术风格；
 * - 勾选 img2img 用绑定资产参考图/机位首帧走图生图，否则文生图；
 * - 完成后更新 scenes.image_path + 落 genLog + 自动入库分镜帧(frame)资产（H3 视频 <Picture 1> 的来源）。
 * @param {string} sceneId
 * @param {{configId?, width?, height?, steps?, cfg?, seed?, negative_prompt?, img2img?, presetId?}} params
 * @returns {Promise<{url, seed?}>}
 */
async function generateSceneImage(sceneId, params = {}) {
  const sc = db.prepare('SELECT * FROM scenes WHERE id = ?').get(sceneId);
  if (!sc) throw new Error('分镜不存在');
  const project = projectService.getById(sc.project_id);
  const { configId, ...rawRest } = params;
  const genParams = {
    ...mergePresetParams('text2image', rawRest),
    ...(rawRest.img2img != null ? { img2img: rawRest.img2img } : {}),
  };
  const explicitCfg = configId ? { configId } : undefined;
  const posMap = loadPosMap(project.id);
  const assetMap = loadAssetMap(project.id);
  const styleCtx = loadStyleContext(project.id);
  const pos = sc.camera_pos_id ? posMap[sc.camera_pos_id] : null;
  const gen = { ...genParams, negativePrompt: genParams.negative_prompt ?? genParams.negativePrompt ?? '' };
  gen.seed = genParams.seed != null ? Number(genParams.seed) : (pos ? posSeed(pos.id) : undefined);
  const finalPrompt = buildBoundPrompt(sc, assetMap, pos, styleCtx.artStyle);

  let result;
  if (gen.img2img) {
    const refImages = gatherShotRefImages(sc, assetMap, pos);
    if (refImages.length) result = await ai.imageToImageAuto(finalPrompt, { ...gen, refImages }, explicitCfg);
    else result = await ai.textToImageAuto(finalPrompt, gen, explicitCfg);
  } else {
    result = await ai.textToImageAuto(finalPrompt, gen, explicitCfg);
  }
  let url = result.url || '';
  if (!url && (result.taskId || result.id)) {
    const output = await ai.pollTask(result.config, result.taskId || result.id);
    url = (output?.results || []).map((r) => r.url).filter(Boolean)[0] || '';
  }
  if (!url) throw new Error('画面生成未返回结果');

  let meta = {};
  try { meta = JSON.parse(sc.metadata || '{}'); } catch {}
  meta.generatedBy = result.configInfo || {};
  db.prepare(
    `UPDATE scenes SET image_path = ?, status = 'completed', metadata = ?, updated_at = datetime('now','localtime') WHERE id = ?`
  ).run(url, JSON.stringify(meta), sc.id);
  try {
    genLog.log({
      project_id: project.id, content_type: 'image', target_type: 'scene', target_id: sc.id,
      configInfo: result.configInfo, prompt: finalPrompt, params: { seed: gen.seed, boundPrompt: finalPrompt },
      result_path: url,
    });
  } catch (e) { console.warn('[GenLog] 分镜画面记录失败:', e.message); }
  try {
    const autoAsset = require('./assetAutoCreator');
    autoAsset.registerFrame({
      projectId: project.id, sceneId: sc.id, sceneNumber: sc.scene_number,
      title: sc.title, url, prompt: finalPrompt, configInfo: result.configInfo,
    });
  } catch (e) { console.warn('[AutoAsset] 分镜画面入库失败:', e.message); }
  return { url, seed: gen.seed };
}

/**
 * 剧集分镜视频生成：按 capKey（from 前端参考勾选推导）分派到不同能力工作流。
 * - ref2va（默认，兼容 generation 批量 H3 开关）/ images2video / image_audio2video / ref_media2video
 * 共用「参考图 = 分镜帧 + 绑定资产 + 镜头首尾帧」拼装；音色 → TTS 对白配音轨；音乐 → BGM；
 * ref_media2video 取上一镜成片作运动参考视频。结果写 scenes.video_path。返回视频 url。
 */
async function generateSceneH3Video(sceneId, params = {}) {
  const sc = db.prepare('SELECT * FROM scenes WHERE id = ?').get(sceneId);
  if (!sc) throw new Error('分镜不存在');
  if (!sc.h3_prompt) throw new Error('该分镜还没有 H3 提示词，请先「生成H3提示词」');
  const capKey = params.capKey || 'ref2va';
  const refPrev = !!params.refPrev;
  const refNext = !!params.refNext;
  const refVoice = !!params.refVoice;
  const refMusic = !!params.refMusic;
  const projectId = sc.project_id;

  const imageAssetIds = await resolveSceneRefImages(sc, { refPrev, refNext, projectId });
  // 手动媒体覆盖优先（弹窗 media 槽位），否则自动取
  let audioAssetIds = toAssetIds(params.audio);
  let videoAssetIds = toAssetIds(params.reference_video || params.video);

  if (audioAssetIds.length === 0 && (refVoice || refMusic || capKey === 'image_audio2video')) {
    // voiceConfigId 只给 TTS（configId 是视频能力的选择键，两者混传会因 api_type 不同错配）
    const ttsId = await synthesizeDialogueAudio(sc, projectId, params.voiceConfigId);
    if (ttsId) audioAssetIds.push(ttsId);
  }
  if (videoAssetIds.length === 0 && capKey === 'ref_media2video') {
    const prev = getNeighborScene(sc, 'prev');
    if (prev?.video_path) {
      const va = db.prepare("SELECT id FROM assets WHERE project_id = ? AND type = 'video' AND file_path = ? ORDER BY created_at ASC LIMIT 1").get(projectId, prev.video_path);
      if (va) videoAssetIds.push(va.id);
    }
  }
  if (imageAssetIds.length === 0) throw new Error('该分镜没有可用的参考图片（先生成画面/绑定资产）');

  const AUTO = {
    ref2va: () => ai.referenceToVideoAuto,
    images2video: () => ai.imagesToVideoAuto,
    image_audio2video: () => ai.imageAudioToVideoAuto,
    ref_media2video: () => ai.refMediaToVideoAuto,
  };
  const fn = AUTO[capKey]?.();
  if (!fn) throw new Error(`未知视频能力: ${capKey}`);

  let prompt = sc.h3_prompt;
  const hints = [];
  if (refPrev) hints.push("This shot continues from the previous shot's end frame (same camera position): at the start, match its composition, subject placement, and lighting.");
  if (refNext) hints.push("This shot must land on the next shot's start frame: keep the final composition, lighting, and subject position compatible with the next shot's opening.");
  if (hints.length) prompt += '\n\nContinuity hints: ' + hints.join(' ');

  // configId 是控制键（与 img2img/batchH3 同类），预设套用会过滤掉它 → 必须先抽出再传 withFailoverEx 第三参
  const { configId, ...restParams } = params;
  const merged = mergePresetParams('ref2va', restParams);
  const result = await fn(prompt, {
    imageAssetIds,
    videoAssetIds,
    audioAssetIds,
    duration: merged.duration ?? (sc.duration || 5),
    width: merged.width,
    height: merged.height,
    steps: merged.steps,
    seed: merged.seed,
    negativePrompt: merged.negative_prompt || merged.negativePrompt,
  }, { configId });
  const url = result.url || '';
  if (!url) throw new Error('H3 视频生成未返回结果');
  let meta = {}; try { meta = JSON.parse(sc.metadata || '{}'); } catch {}
  meta.generatedBy = result.configInfo || {};
  meta.h3CapKey = capKey;
  meta.h3RefAssetIds = imageAssetIds;
  meta.h3AudioAssetIds = audioAssetIds;
  meta.h3VideoAssetIds = videoAssetIds;
  db.prepare("UPDATE scenes SET video_path = ?, metadata = ?, updated_at = datetime('now','localtime') WHERE id = ?").run(url, JSON.stringify(meta), sceneId);
  try {
    genLog.log({
      project_id: sc.project_id, content_type: 'video', target_type: 'scene', target_id: sceneId,
      configInfo: result.configInfo, prompt: sc.h3_prompt,
      params: { capKey, imageAssetIds, videoAssetIds, audioAssetIds },
      result_path: url, summary: `${capKey} 视频生成完成（${imageAssetIds.length} 参考图 / ${videoAssetIds.length} 视频 / ${audioAssetIds.length} 音频）`,
    });
  } catch (e) { console.warn('[GenLog] H3视频记录失败:', e.message); }
  return url;
}

/** 批量生成的逐资产进度包装：内部各子任务（提示词优化/出图/声样）各自报 0–100，会互相回跳；
 *  这里映射到整体 [base, base+span] 区间且百分比只前进不回退，消息统一带「(序号/总数) 资产名：」
 *  前缀——否则内部通用消息（如「正在调用 AI 生成...」）会覆盖批量上下文，看不到在生成哪个/第几个。 */
function perAssetProgress(onProgress, base, span, idx, total, label) {
  let high = 0;
  return (p, m) => {
    const ratio = Math.min(1, Math.max(0, (p || 0) / 100));
    const pct = base + Math.round(((idx + ratio) / Math.max(1, total)) * span);
    high = Math.max(high, pct);
    onProgress?.(high, `(${idx + 1}/${total}) ${label}：${m || '处理中'}`);
  };
}

/** 批量生成所有角色资产的主立绘（单条失败不中断）。返回处理的角色数。
 *  步骤衔接（步骤5 ← 步骤4）：生成前先用改编稿优化资产提示词（configId=文生文，只用于这一步）；
 *  立绘用 imageConfigId(text2image) 显式配置（withFailoverEx 校验 api_type，传错直接报错不降级），未传走默认链。
 *  音色不在此生成语音文件——角色页由「AI 匹配音色」从参考库绑定现成音频。 */
async function batchGenerateCharacters(projectId, onProgress, opts = {}) {
  const assetService = require('./assetService');
  const chars = db.prepare(
    "SELECT id, name FROM assets WHERE project_id = ? AND type = 'character' ORDER BY created_at"
  ).all(projectId);
  if (!chars.length) return 0;
  onProgress?.(4, `共 ${chars.length} 个角色待生成（立绘）`);
  let done = 0;
  for (let i = 0; i < chars.length; i++) {
    const a = chars[i];
    const prog = perAssetProgress(onProgress, 5, 88, i, chars.length, a.name);
    prog(0, '开始生成');
    await assetService.ensureAdaptedPrompts(a.id, { onProgress: prog, configId: opts.configId, temperature: opts.temperature });
    try { await assetService.generateAsset(a.id, { onProgress: prog, configId: opts.imageConfigId }); } catch (e) { console.warn(`[资产] 立绘失败 ${a.name}:`, e.message); }
    done++;
  }
  return done;
}

/** 批量生成所有场景资产的首图（单条失败不中断）。返回处理的场景数。configId/imageConfigId 语义同 batchGenerateCharacters。 */
async function batchGenerateScenes(projectId, onProgress, opts = {}) {
  const assetService = require('./assetService');
  const scenes = db.prepare(
    "SELECT id, name FROM assets WHERE project_id = ? AND type = 'scene' ORDER BY created_at"
  ).all(projectId);
  if (!scenes.length) return 0;
  onProgress?.(4, `共 ${scenes.length} 个场景待生成（首帧图）`);
  let done = 0;
  for (let i = 0; i < scenes.length; i++) {
    const a = scenes[i];
    const prog = perAssetProgress(onProgress, 5, 88, i, scenes.length, a.name);
    prog(0, '开始生成');
    await assetService.ensureAdaptedPrompts(a.id, { onProgress: prog, configId: opts.configId, temperature: opts.temperature });
    try { await assetService.generateAsset(a.id, { onProgress: prog, configId: opts.imageConfigId }); } catch (e) { console.warn(`[资产] 场景图失败 ${a.name}:`, e.message); }
    done++;
  }
  return done;
}

module.exports = { STEPS, getPipeline, executeStep, generateStoryboards, generateStoryboardH3, generateSceneH3Video, regenerateSceneH3Prompt, batchGenerateCharacters, batchGenerateScenes, strategyDigestOf, buildStoryboardContexts, deriveAndBindCameraPositions, resolveAssetId, STORYBOARD_EPISODE_MAX, sceneH3RefsPreview, sceneH3ContextOf, fetchRefAssets, generateSceneImage };
