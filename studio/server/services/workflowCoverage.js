/**
 * workflowCoverage：能力必填参数 × ComfyUI 工作流可注入字段 的前置体检。
 *
 * 镜像运行时注入路径（改注入逻辑时同步这里，避免体检与实际行为漂移）：
 *   ① [TEXT_PROMPT]/[NEGATIVE_PROMPT]/[STEPS] 占位符（comfyuiClient.buildPrompt subs）
 *   ② node_mapping 精确映射（scenarioParams.applyScenarioMapping，键经 canonicalKey 归一）
 *   ③ KSampler positive/negative 连线注入（comfyuiClient.injectPromptByWiring）
 *      / PrimitiveStringMultiline（aiClient.applyRef2vaPrompt）/ AceStep tags（TextEncodeAceStepAudio）
 *   ④ class_type 启发式：LoadImage/LoadAndResizeImage、LoadVideo/VHS_LoadVideo、LoadAudio 槽位
 *      （aiClient.injectImgRefs/injectRefMedia/validateRefSlots）；REF2VA 节点宽高/时长（applyRef2vaParams）；
 *      text2music 全局 steps/cfg/seed/seconds（applyMusicParams）
 *   ⑤ buildPrompt 尺寸全图扇出：数值 width/height/megapixels 或字符串 aspect_ratio 字段
 *
 * 判定为 missing（无任何注入目标）的必填参数 = 阻断：向导保存 400、生成弹窗/调试页禁用开始。
 */
const { effectiveRules, canonicalKey, DEFAULT_LABELS } = require('./paramRegistry');
const { resolveMediaSlot } = require('./scenarioParams');

const IMG_LOADER_RE = /^(LoadImage|LoadAndResizeImage)$/i;
const VID_LOADER_RE = /^(LoadVideo|VHS_LoadVideo|LoadVideosFromFolder)$/i;
const AUD_LOADER_RE = /^LoadAudio$/i;
const REF2VA_NODE_RE = /MiniMaxH3|Ref2VA|RefVideo|VideoToVideo|V2V/i;
const ACE_STEP_RE = /AceStep/i;
// 走 applyRef2vaParams 全局标量注入（steps/seed/duration）的能力族
const REF_FAMILY = new Set(['ref2va', 'images2video', 'image_audio2video', 'ref_media2video', 'image2video']);

function parseWf(raw) {
  const wf = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!wf || typeof wf !== 'object' || Array.isArray(wf)) throw new Error('无效的工作流 JSON');
  return wf;
}

/** 归一 mapping 键（存量 camelCase negativePrompt → negative_prompt），并剔除指向不存在节点/字段的条目 */
function normalizeMapping(wf, mapping) {
  const out = {};
  for (const [k, m] of Object.entries(mapping || {})) {
    if (!m || !m.nodeId || !m.fieldName) continue;
    const node = wf[m.nodeId];
    if (!node?.inputs || !(m.fieldName in node.inputs)) continue;
    out[canonicalKey(k)] = m;
  }
  return out;
}

/** 扫描工作流可注入特征（一次遍历收集全部事实） */
function scanWorkflow(wf) {
  const f = {
    textPlaceholder: false, negPlaceholder: false, stepsPlaceholder: false,
    clipTextEncode: 0, aceStepTag: false, primitiveString: false,
    ksampler: false, ksamplerNeg: false,
    imgLoaders: 0, vidLoaders: 0, audLoaders: 0,
    ref2vaSizeField: false,   // REF2VA 生成节点带数值 width/height（applyRef2vaParams 定向注入）
    sizeFanout: false,        // 任意节点可承接 buildPrompt 尺寸扇出
    stepsField: false, seedField: false, noiseSeed: false, cfgField: false,
    lengthField: false, secondsField: false,
  };
  for (const node of Object.values(wf)) {
    if (!node || typeof node !== 'object' || !node.inputs) continue;
    const cls = String(node.class_type || '');
    for (const v of Object.values(node.inputs)) {
      if (typeof v !== 'string') continue;
      if (v.includes('[TEXT_PROMPT]')) f.textPlaceholder = true;
      if (v.includes('[NEGATIVE_PROMPT]')) f.negPlaceholder = true;
      if (v.includes('[STEPS]')) f.stepsPlaceholder = true;
    }
    if (/CLIPTextEncode/i.test(cls) && typeof node.inputs.text === 'string') f.clipTextEncode += 1;
    if (ACE_STEP_RE.test(cls) && typeof node.inputs.tags === 'string') f.aceStepTag = true;
    if (/^PrimitiveStringMultiline$/i.test(cls)) f.primitiveString = true;
    if (/^KSampler(Advanced)?$/i.test(cls)) {
      f.ksampler = true;
      if (Array.isArray(node.inputs.negative)) f.ksamplerNeg = true;
    }
    if (IMG_LOADER_RE.test(cls)) f.imgLoaders += 1;
    if (VID_LOADER_RE.test(cls)) f.vidLoaders += 1;
    if (AUD_LOADER_RE.test(cls)) f.audLoaders += 1;
    const numW = typeof node.inputs.width === 'number';
    const numH = typeof node.inputs.height === 'number';
    const numMp = typeof node.inputs.megapixels === 'number';
    const strAr = typeof node.inputs.aspect_ratio === 'string';
    if (numW || numH || numMp || strAr) f.sizeFanout = true;
    if (REF2VA_NODE_RE.test(cls) && (numW || numH)) f.ref2vaSizeField = true;
    if (typeof node.inputs.steps === 'number') f.stepsField = true;
    if (typeof node.inputs.seed === 'number') f.seedField = true;
    if (typeof node.inputs.noise_seed === 'number') f.noiseSeed = true;
    if (typeof node.inputs.cfg === 'number') f.cfgField = true;
    if (typeof node.inputs.length === 'number') f.lengthField = true;
    if (typeof node.inputs.seconds === 'number') f.secondsField = true;
  }
  return f;
}

const label = (key) => DEFAULT_LABELS[key] || key;

/**
 * 对单个参数键判定注入目标。返回 {ok, target}（target 为空串表示 missing）。
 */
function judgeKey(key, facts, mapping, capKey) {
  const m = mapping[key];
  const media = resolveMediaSlot(key);

  // ① node_mapping 精确映射（normalizeMapping 已验证节点/字段存在）
  if (m) return { ok: true, target: `映射 → #${m.nodeId}.${m.fieldName}` };

  // ② 媒体槽位：对应 Loader 节点数（必填槽位为第 1 槽，≥1 即可承接；运行时 validateRefSlots 管多给）
  if (media) {
    const n = media.role === 'images' ? facts.imgLoaders : media.role === 'videos' ? facts.vidLoaders : facts.audLoaders;
    const cn = media.role === 'images' ? '图片' : media.role === 'videos' ? '视频' : '音频';
    return n > 0
      ? { ok: true, target: `${cn}加载节点 ×${n}` }
      : { ok: false, target: '' };
  }

  // ③ 提示词族
  if (key === 'prompt') {
    if (facts.textPlaceholder) return { ok: true, target: '占位符 [TEXT_PROMPT]' };
    if (facts.primitiveString) return { ok: true, target: 'PrimitiveStringMultiline 节点' };
    if (facts.clipTextEncode > 0 && facts.ksampler) return { ok: true, target: 'KSampler 连线注入编码节点' };
    if (facts.aceStepTag) return { ok: true, target: 'AceStep tags 字段' };
    if (facts.clipTextEncode > 0) return { ok: true, target: 'CLIPTextEncode 文本节点' };
    return { ok: false, target: '' };
  }
  if (key === 'negative_prompt') {
    if (facts.negPlaceholder) return { ok: true, target: '占位符 [NEGATIVE_PROMPT]' };
    if (facts.clipTextEncode >= 2) return { ok: true, target: '第二个 CLIPTextEncode 节点' };
    if (facts.ksamplerNeg) return { ok: true, target: 'KSampler negative 连线' };
    return { ok: false, target: '' };
  }
  if (key === 'text') {
    if (facts.aceStepTag) return { ok: true, target: 'AceStep tags 字段' };
    if (facts.textPlaceholder) return { ok: true, target: '占位符 [TEXT_PROMPT]' };
    if (facts.clipTextEncode > 0) return { ok: true, target: 'CLIPTextEncode 文本节点' };
    return { ok: false, target: '' };
  }

  // ④ 尺寸：buildPrompt 全图扇出（数值 width/height/megapixels 或字符串 aspect_ratio）
  if (key === 'width' || key === 'height') {
    if (facts.sizeFanout) return { ok: true, target: '全图扇出（宽高/兆像素/宽高比字段）' };
    if (facts.ref2vaSizeField) return { ok: true, target: 'H3 生成节点宽高字段' };
    return { ok: false, target: '' };
  }

  // ⑤ 全局注入标量：ref 家族（applyRef2vaParams）/ 音乐（applyMusicParams）任意同名节点字段；
  //    其他能力依赖占位符或映射
  if (key === 'steps') {
    if (facts.stepsPlaceholder) return { ok: true, target: '占位符 [STEPS]' };
    if (facts.stepsField && (REF_FAMILY.has(capKey) || capKey === 'text2music')) return { ok: true, target: '全局注入 steps 字段' };
    return { ok: false, target: '' };
  }
  if (key === 'seed') {
    if ((facts.seedField || facts.noiseSeed) && (REF_FAMILY.has(capKey) || capKey === 'text2music')) return { ok: true, target: '全局注入 seed/noise_seed' };
    return { ok: false, target: '' };
  }
  if (key === 'cfg') {
    if (facts.cfgField && (REF_FAMILY.has(capKey) || capKey === 'text2music')) return { ok: true, target: '全局注入 cfg 字段' };
    return { ok: false, target: '' };
  }
  if (key === 'duration') {
    if ((facts.lengthField || facts.secondsField) && (REF_FAMILY.has(capKey) || capKey === 'text2music')) return { ok: true, target: '全局注入 length/seconds 字段' };
    return { ok: false, target: '' };
  }

  // 其余标量（n/ratio/voice...）：无通用注入路径，只能靠映射
  return { ok: false, target: '' };
}

/**
 * 能力参数 × 工作流体检。
 * @param {object|string} workflowJson ComfyUI API 格式
 * @param {object} nodeMapping workflows.node_mapping
 * @param {string} capKey 能力 key（需为 workflow_scenario 能力）
 * @returns {{supported, required, optional, missing}|null} 非 workflow_scenario 能力返回 null
 */
function injectionCoverage(workflowJson, nodeMapping, capKey) {
  const rules = effectiveRules();
  const rule = rules[capKey];
  if (!rule) return null;
  const wf = parseWf(workflowJson);
  const facts = scanWorkflow(wf);
  const mapping = normalizeMapping(wf, nodeMapping);
  const judge = (key) => {
    const r = judgeKey(key, facts, mapping, capKey);
    return { key, label: label(key), ok: r.ok, target: r.target };
  };
  const required = rule.required.map(judge);
  const optional = rule.optional.map(judge);
  return {
    supported: true,
    required,
    optional,
    missing: required.filter((r) => !r.ok).map((r) => r.key),
  };
}

/** 按工作流 id 从库体检（路由用） */
function coverageForWorkflow(workflowId, capKey) {
  const { db } = require('../db');
  const row = db.prepare('SELECT * FROM workflows WHERE id = ?').get(workflowId);
  if (!row) throw new Error('工作流不存在');
  let wfJson;
  let mapping = {};
  try { wfJson = JSON.parse(row.workflow_json || '{}'); mapping = JSON.parse(row.node_mapping || '{}'); } catch {}
  return injectionCoverage(wfJson, mapping, capKey);
}

module.exports = { injectionCoverage, coverageForWorkflow, scanWorkflow };
