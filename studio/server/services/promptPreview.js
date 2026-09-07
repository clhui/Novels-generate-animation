/**
 * 步骤 prompt 预览（按引用来源分块）。
 * 供确认弹窗展示「实际会发给 AI 的内容组成」：系统提示词 + 正文（可编辑）+ 各注入上下文块（只读）。
 * 分块函数与各生成服务共用同一来源（workingTextOf / buildMustKeepList / adaptationInjectionOf /
 * strategyDigestOf / buildStoryboardContexts / loadStyleContext / adaptationExcerptsOf），
 * 保证「弹窗展示的分块 = 实际注入的文本」，不在前端复刻拼装逻辑。
 */
const projectService = require('./projectService');
const { BASE_PROMPTS } = require('./systemPrompts');
const { db } = require('../db');

const MAX_TEXT = 12000; // 与各生成服务 slice 上限一致

/** 解析项目 JSON 字段（db 原始行为 string） */
function parseJsonOf(v, fallback) {
  try { return typeof v === 'string' ? JSON.parse(v || JSON.stringify(fallback)) : (v || fallback); } catch { return fallback; }
}

/**
 * 组装某步骤的 prompt 预览分块。
 * @returns {{ system: string, blocks: Array<{key, title, editable, text, note?}> }}
 */
function preview({ projectId, step, assetId, assetType, episodeId, sceneId } = {}) {
  const project = projectService.getById(projectId);
  if (!project) throw new Error('项目不存在');
  const prompts = projectService.getPrompts(projectId);
  const analysis = parseJsonOf(project.analysis_data, {});
  const workingText = (projectService.workingTextOf(project) || '').slice(0, MAX_TEXT);
  const assetService = require('./assetService');

  // 通用：正文块（步骤消费 contentOverride 时 editable）
  const textBlock = (title, text) => ({ key: 'text', title, editable: true, text: String(text || '') });

  switch (step) {
    case 'analysis': {
      return {
        system: prompts.analysis || projectService.PROMPT_DEFAULTS.analysis,
        blocks: [textBlock('待分析文本（改编稿优先，后端截取前 12000 字）', workingText)],
      };
    }

    case 'adaptation': {
      const structure = analysis.structure ? JSON.stringify(analysis.structure) : '';
      const names = (analysis.characters || []).map((c) => c.name).filter(Boolean);
      const mustKeep = projectService.buildMustKeepList(analysis);
      // 延迟 require 规避 strategyService→projectService 循环（与 generateAdaptation 同款）
      let strategyInjection = '';
      try { strategyInjection = require('./strategyService').adaptationInjectionOf(project); } catch { strategyInjection = ''; }
      return {
        system: prompts.adaptation || projectService.PROMPT_DEFAULTS.adaptation,
        blocks: [
          textBlock('待分析文本（小说原文，后端截取前 12000 字）', (project.content || '').slice(0, MAX_TEXT)),
          strategyInjection
            ? { key: 'strategy', title: '改编战略决策（已拍板，硬前提）', editable: false, text: strategyInjection }
            : { key: 'strategy_missing', title: '改编战略决策', editable: false, text: '（尚未拍板——不拍板无法生成改编稿）', note: 'warning' },
          mustKeep ? { key: 'must_keep', title: '必须保留清单（来自 AI 分析）', editable: false, text: mustKeep } : null,
          structure ? { key: 'structure', title: '结构分析', editable: false, text: structure } : null,
          names.length ? { key: 'characters', title: '角色名单', editable: false, text: names.join('、') } : null,
        ].filter(Boolean),
      };
    }

    case 'strategy': {
      const strategyService = require('./strategyService');
      const resolved = strategyService.resolvedConstraints(projectId);
      return {
        system: prompts.strategy || projectService.PROMPT_DEFAULTS.strategy,
        blocks: [
          textBlock('待分析文本（改编稿优先，后端截取前 12000 字）', workingText),
          { key: 'analysis', title: '小说分析（来自 AI 分析步骤）', editable: false, text: strategyService.analysisContext(project) },
          resolved ? { key: 'resolved', title: '已拍板决策（重生成时必须延续）', editable: false, text: resolved } : null,
        ].filter(Boolean),
      };
    }

    case 'episodes': {
      const { strategyDigestOf } = require('./pipelineService');
      const strat = strategyDigestOf(project);
      const charNames = (analysis.characters || []).map((c) => c.name).filter(Boolean);
      const locNames = ((analysis.worldbuilding || {}).locations || []).map((l) => l.name).filter(Boolean);
      return {
        system: projectService.systemPromptFor(projectId, 'episodes'),
        blocks: [
          textBlock('待分析文本（改编稿优先，后端截取前 12000 字）', workingText),
          strat.text ? { key: 'strategy', title: '改编战略约束（已拍板）', editable: false, text: strat.text } : null,
          charNames.length ? { key: 'characters', title: '出场角色名单（来自 AI 分析）', editable: false, text: charNames.join('、') } : null,
          locNames.length ? { key: 'locations', title: '场景地点名单（来自 AI 分析）', editable: false, text: locNames.join('、') } : null,
        ].filter(Boolean),
      };
    }

    case 'storyboard': {
      const { buildStoryboardContexts, STORYBOARD_EPISODE_MAX } = require('./pipelineService');
      const ctx = buildStoryboardContexts(project);
      const trim = (s) => String(s || '').trim();
      // 单集模式（弹窗由「生成本集分镜」打开，带了 episodeId）：展示该集真实正文，而不是占位文案——
      // 保证「弹窗展示的每集正文 = 生成时实际注入的那集内容」。
      let perEpisode = { key: 'per_episode', title: '每集正文', editable: false, note: 'info', text: `（生成时按每集的剧集内容逐集注入，每集截取前 ${STORYBOARD_EPISODE_MAX} 字）` };
      if (episodeId) {
        const ep = db.prepare('SELECT content FROM episodes WHERE id = ?').get(episodeId);
        if (ep && String(ep.content || '').trim()) {
          perEpisode = { key: 'per_episode', title: '本集正文（该集实际注入）', editable: false, text: String(ep.content).slice(0, STORYBOARD_EPISODE_MAX) };
        }
      }
      return {
        system: projectService.systemPromptFor(projectId, 'storyboard'),
        blocks: [
          trim(ctx.styleInstruction) ? { key: 'style', title: '艺术风格与世界观（战略/分析）', editable: false, text: trim(ctx.styleInstruction) } : null,
          trim(ctx.posInstruction)
            ? { key: 'positions', title: '机位清单（生成时自动归类）', editable: false, text: trim(ctx.posInstruction) }
            : { key: 'pos_derive', title: '机位提炼（生成后自动执行）', editable: false, note: 'info', text: '（项目尚无机位——分镜生成完成后，AI 会根据本次生成的镜头内容归纳 3-8 个可复用机位并自动绑定；下次打开本弹窗即可看到机位清单）' },
          trim(ctx.assetInstruction) ? { key: 'assets', title: '资产清单（镜头自动绑定）', editable: false, text: trim(ctx.assetInstruction) } : null,
          trim(ctx.emotionInstruction) ? { key: 'emotion', title: '情绪弧线（改编稿提炼）', editable: false, text: trim(ctx.emotionInstruction) } : null,
          trim(ctx.editingInstruction) ? { key: 'editing', title: '剪辑原则（项目开关已开）', editable: false, text: trim(ctx.editingInstruction) } : null,
          perEpisode,
        ].filter(Boolean),
      };
    }

    case 'h3': {
      const { H3_EPISODE_MAX, buildH3PromptBlocks, assetSectionText, H3_OUTPUT_INSTRUCTION } = require('./h3Prompt');
      // 单镜模式（弹窗由镜头卡片的「单镜重生成 H3 提示词」打开，带 sceneId）：与 regenerateSceneH3Prompt
      // 共用 sceneH3ContextOf，展示该镜真实脚本细节 + 参考资产（分镜帧→角色→场景→服装，与视频参考媒体同序）。
      if (sceneId) {
        const { sceneH3ContextOf } = require('./pipelineService');
        const { scene, episode, refAssets } = sceneH3ContextOf(sceneId);
        const blocks = buildH3PromptBlocks(episode, [scene], refAssets).map((b) => ({
          ...b,
          editable: false,
          ...(b.key === 'assets' ? { title: '参考资产（该镜绑定，注入顺序 = 视频参考媒体顺序：分镜帧→角色→场景→服装）' } : {}),
        }));
        blocks.push({ key: 'instruction', title: '输出要求', editable: false, note: 'info', text: H3_OUTPUT_INSTRUCTION });
        return { system: projectService.systemPromptFor(projectId, 'h3'), blocks };
      }
      // 批量模式（「生成H3提示词」逐集逐镜）：资产行为真实注入内容；剧集正文与分镜在生成时才逐个确定
      const { fetchRefAssets } = require('./pipelineService');
      return {
        system: projectService.systemPromptFor(projectId, 'h3'),
        blocks: [
          { key: 'episode', title: '剧集与剧情', editable: false, note: 'info', text: `（生成时逐集注入：剧集标题 + 该集剧情，剧情截取前 ${H3_EPISODE_MAX} 字）` },
          { key: 'assets', title: '可用参考资产（全部项目资产，AI 按镜选用）', editable: false, text: assetSectionText(fetchRefAssets(projectId).all) },
          { key: 'per_scene', title: '镜头脚本', editable: false, note: 'info', text: '（生成时按每个分镜的画面描述/对白/运镜/情绪/表情/画面提示词与绑定角色·场景·服装逐镜注入）' },
          { key: 'instruction', title: '输出要求', editable: false, note: 'info', text: H3_OUTPUT_INSTRUCTION },
        ],
      };
    }

    case 'asset_optimize': {
      const styleCtx = assetService.loadStyleContext(projectId);
      const single = assetId ? assetService.getById(assetId) : null;
      const excerpts = single ? assetService.adaptationExcerptsOf(projectId, single.name) : [];
      // 批量（无 assetId）：按类型列出该类资产；无 assetType（AssetCenter 全项目批量）则列出与
      // autoPromptProject 同源同序的全部目标资产（非 frame/video），逐资产展示现有设定与改编稿片段，
      // 避免「弹窗只见设定+风格、改编稿注入静默不可见」。
      const batchAssets = !assetId
        ? (assetType
          ? assetService.list(projectId, { type: assetType })
              .slice().sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')))
          : assetService.autoPromptTargets(projectId))
        : null;
      // 本次将优化的提示词字段（= autoPrompt 的 PROMPT_FIELDS，AI 输出 JSON 后覆盖写回这些字段）
      const FIELD_ZH = {
        description: '描述', appearance_prompt: '外貌', personality_prompt: '性格', voice_prompt: '声音',
        costume_prompt: '服装', scene_overview_prompt: '场景概览', scene_objects_prompt: '场景物件', prompt: '绘画提示词',
      };
      const fieldKeys = assetService.PROMPT_FIELDS[single?.type || assetType] || null;
      // 改编稿片段：单资产直接取；批量按资产逐个取真实片段（与生成时 adaptationExcerptsOf 同源，每资产最多 2 处 ±200 字）。
      // 改编稿整体为空时注入也是空——显式提示，避免「为什么没有这块」的困惑。
      const hasScript = !!String(project.adapted_script || '').trim();
      // 旧档标记：名字未出现在当前改编稿中的资产 = 历次换剧本提取的遗留（或剧本称呼不一致）。
      // 批量生成会照常处理它们（无片段时回退稿首总览）——弹窗里显式标 ⚠，避免「看似正常实则优化/生成旧档」。
      const scriptText = String(project.adapted_script || '');
      const staleHint = (name) => (!name || !scriptText.includes(name) ? '\n⚠ 名字未在改编稿中出现（疑似旧版提取遗留或称呼不一致，建议清理/合并/更名）' : '');
      let excerptsBlock = null;
      if (single) {
        excerptsBlock = excerpts.length
          ? { key: 'excerpts', title: '改编稿相关片段（与该资产相关的剧本描写）', editable: false, text: excerpts.map((s, i) => `(${i + 1}) …${s}…`).join('\n') }
          : null;
      } else if (batchAssets?.length) {
        // 只展示「名字确实在稿中出现」的资产片段，不再对每个未命中资产重复贴同一份稿首回退文本
        //（曾把弹窗片段块撑到七千字、大半重复）；未命中资产已在「将处理的资产」块标 ⚠。
        const text = batchAssets
          .filter((a) => a.name && scriptText.includes(a.name))
          .map((a) => {
            const ex = assetService.adaptationExcerptsOf(projectId, a.name);
            return `【${a.name}】\n${ex.map((s, i) => `(${i + 1}) …${s}…`).join('\n')}`;
          })
          .join('\n\n');
        excerptsBlock = text
          ? { key: 'excerpts_batch', title: '改编稿相关片段（按资产逐个注入；⚠ 资产未在稿中，优化时回退稿首总览）', editable: false, text }
          : null;
      }
      // 改编稿片段缺失时不再静默——区分「改编稿为空」与「改编稿有内容但资产名没匹配上」，
      // 后者正是「剧本称呼与资产名不一致」的信号，提示用户先统一命名。
      if (!excerptsBlock) {
        excerptsBlock = !hasScript
          ? { key: 'excerpts_missing', title: '改编稿相关片段', editable: false, note: 'info', text: '（改编稿为空——本次提示词优化只凭资产档案与风格/世界观进行；先完成步骤4改编稿可让设定贴合剧本描写）' }
          : {
              key: 'excerpts_nomatch',
              title: '改编稿相关片段',
              editable: false,
              note: 'warning',
              text: single
                ? `（改编稿已有内容，但未在其中找到「${single.name}」——本次不注入剧本上下文，只凭资产档案与风格/世界观优化；若剧本中称呼与资产名不一致，先统一命名再优化可让设定贴合剧本）`
                : '（改编稿已有内容，但逐个资产都未在改编稿中匹配到相关片段——本次不注入剧本上下文，只凭资产档案与风格/世界观优化）',
            };
      }
      return {
        system: projectService.systemPromptFor(projectId, 'asset_optimize'),
        blocks: [
          {
            key: 'asset',
            title: assetId ? '资产现有设定' : (batchAssets ? `将处理的资产（${batchAssets.length} 个）` : '资产现有设定'),
            editable: false,
            text: assetId
              ? (assetFieldsOf(assetId) || '（空）') + staleHint(single?.name)
              : (batchAssets
                ? (batchAssets.length
                  ? batchAssets.map((a, i) => `【${i + 1}】${assetFieldsOf(a.id) || a.name || '（空）'}${staleHint(a.name)}`).join('\n\n')
                  : '（该项目暂无可处理的该类资产）')
                : '（按各资产现有设定逐个注入）'),
            note: (assetId || !batchAssets) ? 'info' : undefined,
          },
          { key: 'style', title: '项目艺术风格/世界观（战略+分析）', editable: false, text: `艺术风格：${styleCtx.artStyle || '（未定）'}\n世界观：${styleCtx.worldRules || '（未定）'}` },
          fieldKeys
            ? { key: 'fields', title: '本次优化的提示词字段（AI 输出 JSON 覆盖写回）', editable: false, note: 'info', text: fieldKeys.map((f) => FIELD_ZH[f] || f).join('、') }
            : null,
          excerptsBlock,
        ].filter(Boolean),
      };
    }

    case 'asset_extract': {
      const script = (project.adapted_script || '').trim();
      // 已有资产名清单与 extractFromScript 注入共用同一函数（展示 = 实际注入），重新提取时 AI 沿用确切名称防近似重名
      const existingText = assetService.existingAssetNamesText(projectId);
      return {
        system: projectService.systemPromptFor(projectId, 'asset_extract'),
        blocks: [
          existingText
            ? { key: 'existing', title: '已有资产（重新提取时沿用确切名称，防近似名重复建档）', editable: false, text: existingText }
            : { key: 'existing_empty', title: '已有资产', editable: false, note: 'info', text: '（项目暂无资产——本次为首次提取）' },
          { key: 'text', title: '待提取改编稿', editable: true, text: script.slice(0, MAX_TEXT) },
        ],
      };
    }

    default:
      throw new Error(`未知步骤: ${step}`);
  }
}

function assetFieldsOf(assetId) {
  const a = require('./assetService').getById(assetId);
  if (!a) return '';
  // 字段集与 assetService.autoPrompt 实际拼接的「已有描述/外貌/性格/声音/服装/场景概览/物件/绘画提示词」对齐
  return [
    `名称：${a.name || ''}`,
    a.description ? `描述：${a.description}` : '',
    a.appearance_prompt ? `外貌：${a.appearance_prompt}` : '',
    a.personality_prompt ? `性格：${a.personality_prompt}` : '',
    a.voice_prompt ? `声音：${a.voice_prompt}` : '',
    a.costume_prompt ? `服装：${a.costume_prompt}` : '',
    a.scene_overview_prompt ? `场景概览：${a.scene_overview_prompt}` : '',
    a.scene_objects_prompt ? `场景物件：${a.scene_objects_prompt}` : '',
    a.prompt ? `绘画提示词：${a.prompt}` : '',
  ].filter(Boolean).join('\n');
}

module.exports = { preview };
