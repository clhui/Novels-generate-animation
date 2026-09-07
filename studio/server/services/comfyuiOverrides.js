/**
 * ComfyUI overrides 桥接
 * 把 extra_config 里的参数 + 调用方运行时参数，解析成 buildPrompt 所需的节点覆盖
 *   { '<nodeId>': { '<field>': value } }
 *
 * 向后兼容：旧配置无 extra.overrides 时，仍走 RTX3060 模板的 '1'(ckpt) / '8'(KSampler) 覆盖
 */
function randomSeed() {
  return Math.floor(Math.random() * 4294967295);
}

// 默认 seed：未指定时用同一个固定值（可复现），用户填了才用填的值
const DEFAULT_SEED = 42;

/**
 * 构建节点覆盖
 * @param {object} extra extra_config 解析后的对象（可含 overrides / ckpt_name / steps / cfg_scale）
 * @param {object} params 调用方运行时参数（可含 seed / steps / cfg / width / height / onProgress 等）
 * @returns {object} { '<nodeId>': { '<field>': value } }
 */
function buildOverrides(extra = {}, params = {}) {
  const overrides = extra.overrides && typeof extra.overrides === 'object'
    ? JSON.parse(JSON.stringify(extra.overrides))
    : {};

  const hasCustom = Object.keys(overrides).length > 0;

  if (!hasCustom) {
    // 向后兼容：旧配置无 overrides，走 RTX3060 的 '1'/'8'
    if (extra.ckpt_name) overrides['1'] = { ckpt_name: extra.ckpt_name };
    overrides['8'] = {
      steps: Number(extra.steps ?? 24),
      cfg: Number(extra.cfg_scale ?? 6.5),
    };
    // F9：seed 留空 = 保留工作流保存值（确定性出图），仅显式传入才覆盖
    if (params.seed != null) overrides['8'].seed = Number(params.seed);
  } else {
    // 有自定义 overrides：调用方传 seed 则覆盖所有含 seed 的节点
    if (params.seed != null) {
      for (const patch of Object.values(overrides)) {
        if (patch && typeof patch === 'object' && 'seed' in patch) patch.seed = params.seed;
      }
    } else {
      // 留空不注入（保持工作流值，F9）；仅sanitize 用户显式写的负值（ComfyUI 会报错）
      for (const patch of Object.values(overrides)) {
        if (patch && typeof patch === 'object' && 'seed' in patch && patch.seed != null && patch.seed < 0) {
          delete patch.seed;
        }
      }
    }
  }

  // 运行时步数/CFG：覆盖所有含对应字段的节点（含旧兼容 '8'）
  if (params.steps != null) {
    for (const patch of Object.values(overrides)) {
      if (patch && typeof patch === 'object' && 'steps' in patch) patch.steps = Number(params.steps);
    }
  }
  if (params.cfg != null) {
    for (const patch of Object.values(overrides)) {
      if (patch && typeof patch === 'object' && 'cfg' in patch) patch.cfg = Number(params.cfg);
    }
  }

  // 运行时尺寸（width/height 数值对为注册表范式；存量 resolution/size 'WxH'/'W*H' 字符串兜底）：
  // 更新已有 width/height 节点，否则追加到默认 EmptyLatentImage '2'
  let w = params.width != null && params.width !== '' ? Number(params.width) : null;
  let h = params.height != null && params.height !== '' ? Number(params.height) : null;
  if ((!w || !h) && (params.resolution != null || params.size != null)) {
    const m = /^(\d+)\s*[x*×]\s*(\d+)$/.exec(String(params.resolution || params.size || '').trim());
    if (m) { w = w || Number(m[1]); h = h || Number(m[2]); }
  }
  if (w && h) {
    let target = null;
    for (const [nodeId, patch] of Object.entries(overrides)) {
      if (patch && typeof patch === 'object' && ('width' in patch || 'height' in patch)) {
        target = patch;
        break;
      }
    }
    if (!target) target = overrides['2'] = overrides['2'] && typeof overrides['2'] === 'object' ? overrides['2'] : {};
    target.width = w;
    target.height = h;
  }

  return overrides;
}

module.exports = { buildOverrides, randomSeed };
