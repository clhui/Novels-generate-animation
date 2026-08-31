/**
 * scenarioParams：场景参数 → 工作流节点字段 的运行时注入器
 *
 * 消费 WorkflowConfigWizard 保存的 workflows.node_mapping
 * （参数名 → {nodeId, fieldName, classType, paramLabel}），把生成请求的运行时参数
 * （prompt / negativePrompt / resolution / duration / steps / seed + 媒体资产）注入工作流对应节点。
 *
 * 参数注入优先级（Studio 审计结论）：
 *   ① node_mapping 精确映射（用户在向导显式指定，最高优先）
 *   ② class_type 启发式（aiClient.injectRefMedia / applyRef2vaParams，映射缺失时兜底）
 *   ③ extra_config.overrides 静态覆盖（buildPrompt 应用）
 * 本模块只负责 ①；② 由 aiClient 保留为 fallback。
 *
 * 媒体参数名约定（scenario-rules DEFAULT_RULES）：
 *   image_input / image_input_2 / ...        → staged.images[i]
 *   reference_video / reference_video_2 / ... → staged.videos[i]
 *   audio / audio_2 / ...                    → staged.audios[i]
 */

/** 解析媒体参数名 → 媒体槽位 {role, i}（无则 null，即标量参数） */
function resolveMediaSlot(paramName) {
  const mImg = /^image_input(?:_(\d+))?$/i.exec(paramName);
  if (mImg) return { role: 'images', i: +(mImg[1] || 1) - 1 };
  const mVid = /^reference_video(?:_(\d+))?$/i.exec(paramName);
  if (mVid) return { role: 'videos', i: +(mVid[1] || 1) - 1 };
  const mAud = /^audio(?:_(\d+))?$/i.exec(paramName);
  if (mAud) return { role: 'audios', i: +(mAud[1] || 1) - 1 };
  return null;
}

/** H3 length 帧数对齐：124 ≈ 5s，frame_count 向上对齐到 %17==5（与 aiClient.alignFrameCount 一致） */
function alignFrameCount(seconds) {
  let n = Math.max(5, Math.round(Number(seconds) * 24));
  while (n % 17 !== 5) n += 1;
  return n;
}

/**
 * 标量参数值转换：按映射目标字段类型输出正确数值
 * - resolution '1280*720' → width/height 字段拆数值；size/resolution 字段保留字符串
 * - duration（秒）→ length 字段转帧数；seconds/audio_duration/duration 保留秒
 * - steps/seed/cfg → 数值
 * - prompt/negativePrompt/其他 → 透传
 */
function scalarValue(paramName, value, fieldName) {
  if (value === undefined || value === null || value === '') return null;
  if (paramName === 'resolution') {
    const m = String(value).match(/(\d+)\s*[x*×]\s*(\d+)/i);
    if (m) {
      if (/^(width|w)$/i.test(fieldName)) return +m[1];
      if (/^(height|h)$/i.test(fieldName)) return +m[2];
      if (/^(size|resolution)$/i.test(fieldName)) return String(value);
    }
    // megapixels/aspect_ratio 等 ResolutionSelector 档位字段不接受像素字符串，
    // 跳过注入（返回 null）让启发式 applyRef2vaParams 继续往 H3 节点注入 width/height。
    if (/^(megapixels|aspect_ratio|resolution_selector)$/i.test(fieldName)) return null;
    return String(value);
  }
  if (paramName === 'duration') {
    const secs = +value;
    if (/^length$/i.test(fieldName)) return alignFrameCount(secs);
    if (/^(seconds|audio_duration|duration)$/i.test(fieldName)) return secs;
    return secs;
  }
  if (paramName === 'steps' || paramName === 'seed' || paramName === 'cfg') return +value;
  return value;
}

/**
 * 把 node_mapping 应用到 promptObj。
 * @param {object} promptObj API 格式工作流（原地修改）
 * @param {object} mapping workflows.node_mapping（参数名 → {nodeId, fieldName}）
 * @param {object} ctx { params, staged, placeholders }
 *   params: 运行时参数（prompt/negativePrompt/resolution/duration/steps/seed）
 *   staged: stageRefMedia 返回 { images, videos, audios }（每项 {name, subfolder, asset}）
 *   placeholders: { image, video, audio } 空槽位占位文件（相对 ComfyUI input）
 * @returns {{applied: Array, touched: Set<string>}}
 *   touched 为已注入媒体/标量的节点 id 集合，供启发式注入跳过避免覆盖。
 */
function applyScenarioMapping(promptObj, mapping, { params = {}, staged = {}, placeholders = {} } = {}) {
  const applied = [];
  const touched = new Set();
  if (!mapping || typeof mapping !== 'object') return { applied, touched };

  for (const [paramName, m] of Object.entries(mapping)) {
    if (!m || !m.nodeId || !m.fieldName) continue;
    const node = promptObj?.[m.nodeId];
    if (!node || typeof node !== 'object' || !node.inputs) continue;

    const media = resolveMediaSlot(paramName);
    if (media) {
      const list = staged[media.role] || [];
      const item = list[media.i];
      const ph = placeholders[media.role === 'images' ? 'image' : media.role === 'videos' ? 'video' : 'audio'];
      node.inputs[m.fieldName] = item ? `${item.subfolder}/${item.name}` : (ph || '');
      touched.add(m.nodeId);
      applied.push({ param: paramName, nodeId: m.nodeId, fieldName: m.fieldName, value: node.inputs[m.fieldName], kind: 'media' });
    } else {
      const val = scalarValue(paramName, params[paramName], m.fieldName);
      if (val === null) continue;
      node.inputs[m.fieldName] = val;
      touched.add(m.nodeId);
      applied.push({ param: paramName, nodeId: m.nodeId, fieldName: m.fieldName, value: val, kind: 'scalar' });
    }
  }
  return { applied, touched };
}

/**
 * 按工作流 id 从库读取 node_mapping（解析失败/不存在返回 null）
 * @param {string} workflowId workflows 表主键
 */
function loadNodeMapping(workflowId) {
  if (!workflowId) return null;
  try {
    const { db } = require('../db');
    const row = db.prepare('SELECT node_mapping FROM workflows WHERE id = ?').get(workflowId);
    if (!row?.node_mapping) return null;
    const parsed = JSON.parse(row.node_mapping);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (e) {
    console.warn('[scenarioParams] 读取工作流 node_mapping 失败:', e.message);
    return null;
  }
}

module.exports = { applyScenarioMapping, loadNodeMapping, resolveMediaSlot, alignFrameCount };
