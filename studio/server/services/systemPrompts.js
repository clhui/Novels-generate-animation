/**
 * 各 AI 步骤静态系统提示词（非用户可覆盖项）的单一来源。
 * - 前端「AI 分析确认」等弹窗要展示本步骤实际使用的系统提示词（GET /api/system-prompts 下发）；
 * - 各生成服务（strategy / pipeline / asset）也从这里引用，保证「展示 = 实际使用」永不漂移。
 * - 可覆盖的 analysis / adaptation 归 projectService.PROMPT_DEFAULTS + projects.prompts 覆盖项管理，
 *   不在本文件。
 */
const { H3_REF2VA_SYSTEM, CAMERA_LANGUAGE } = require('./h3Prompt');

/** 各步骤静态系统提示词（key 与前端 promptKey 对齐，供确认弹窗展示） */
const BASE_PROMPTS = {
  // 改编战略企划（strategyService.SYSTEM）
  strategy: '你是一位资深的动画改编企划师。基于小说的 AI 分析，输出一份结构化的改编战略企划书。必须返回严格的 JSON，不要输出任何其他文字。',
  // 剧集拆分（pipelineService.splitEpisodes）：目标集数/时长由用户 prompt 按改编战略（capacity 拍板值）给定，不在系统提示词里硬编码
  episodes: '你是动画剧集编剧。请按给定的目标集数与每集时长，将小说拆分为若干动画剧集，每集结尾都要留下让观众好奇下一集剧情的伏笔/悬念钩子。必须返回 JSON 数组。',
  // 分镜生成（pipelineService.generateStoryboard）
  storyboard: '你是动画分镜师。请为剧集生成详细分镜，每个分镜包含画面描述、对白、镜头运动、AI 绘画提示词，并标注本镜主导情绪、情绪变化与主要角色表情。必须返回 JSON 数组。',
  // H3 参考生视频提示词（pipelineService 调用了 h3Prompt 的两段式拼接）
  h3: `${H3_REF2VA_SYSTEM}\n\n${CAMERA_LANGUAGE}`,
  // 从改编稿提取设定并建档（assetService.extractAndCreateAssets）
  asset_extract: '你是动画前期设定师。从动画剧集改编稿中提取可制作的角色/场景/道具/服装/音频设定。必须返回严格的 JSON 对象，不要输出任何其他文字。',
  // 优化资产提示词字字段（assetService.optimizeAssetPrompts）
  asset_optimize: '你是动画前期设定师。根据资产信息与项目风格/世界观，优化该资产的各提示词字段，使其更具体、一致、可直接用于 AI 生成。必须返回严格的 JSON 对象。',
};

module.exports = { BASE_PROMPTS };
