/**
 * 分辨率固定预设（宽×高数值对）。
 * 用户在生成/资产/调试弹窗里不再自由输入 width/height，而是从这些按宽高比分组的预设里选。
 * 所有宽高均为 8 的倍数（ComfyUI 要求），并覆盖 megapixels 对照表里的常用锚点
 * （16:9 的 1376×768≈1.0MP、1920×1088≈2.0MP）以及各能力默认值（text2image 1024×1024、
 * text2video 1280×720、ref2va 720×1280）。
 *
 * key 用 '宽*高'（如 '1280*720'）作为下拉 value，与后端『分辨率数字对』契约一致。
 */
export const RESOLUTION_PRESETS = [
  // 16:9 横屏
  { key: '608*352', width: 608, height: 352, ratio: '16:9', group: '16:9 横屏' },
  { key: '864*480', width: 864, height: 480, ratio: '16:9', group: '16:9 横屏' },
  { key: '1024*576', width: 1024, height: 576, ratio: '16:9', group: '16:9 横屏' },
  { key: '1280*720', width: 1280, height: 720, ratio: '16:9', group: '16:9 横屏' },
  { key: '1376*768', width: 1376, height: 768, ratio: '16:9', group: '16:9 横屏' },
  { key: '1920*1088', width: 1920, height: 1088, ratio: '16:9', group: '16:9 横屏' },
  // 9:16 竖屏
  { key: '352*608', width: 352, height: 608, ratio: '9:16', group: '9:16 竖屏' },
  { key: '480*864', width: 480, height: 864, ratio: '9:16', group: '9:16 竖屏' },
  { key: '576*1024', width: 576, height: 1024, ratio: '9:16', group: '9:16 竖屏' },
  { key: '720*1280', width: 720, height: 1280, ratio: '9:16', group: '9:16 竖屏' },
  { key: '768*1376', width: 768, height: 1376, ratio: '9:16', group: '9:16 竖屏' },
  { key: '1088*1920', width: 1088, height: 1920, ratio: '9:16', group: '9:16 竖屏' },
  // 1:1 方形
  { key: '768*768', width: 768, height: 768, ratio: '1:1', group: '1:1 方形' },
  { key: '1024*1024', width: 1024, height: 1024, ratio: '1:1', group: '1:1 方形' },
  // 4:3 / 3:4
  { key: '1024*768', width: 1024, height: 768, ratio: '4:3', group: '4:3' },
  { key: '768*1024', width: 768, height: 1024, ratio: '3:4', group: '3:4' },
];

/** 宽 → 分辨率键：`${w}*${h}` */
export const keyOf = (w, h) => `${w}*${h}`;

/** 按宽高查找预设（找不到返回 null，用于自定义分辨率兜底） */
export const findPreset = (w, h) =>
  RESOLUTION_PRESETS.find((p) => p.width === Number(w) && p.height === Number(h)) || null;

/** 按键查找预设 */
export const presetOfKey = (key) => RESOLUTION_PRESETS.find((p) => p.key === key) || null;

/**
 * 下拉选项（按组划分）。currentKey 若不在预设内，则顶置一个「自定义」占位项，
 * 保证当前宽高不会在固定选项里显示为空。
 * @param {string} [currentKey] 当前分辨率键（'宽*高'）
 */
export const groupedResolutionOptions = (currentKey) => {
  const groups = {};
  for (const p of RESOLUTION_PRESETS) {
    (groups[p.group] ||= []).push({ value: p.key, label: `${p.width}×${p.height}` });
  }
  const opts = Object.entries(groups).map(([label, options]) => ({ label, options }));
  if (currentKey && !presetOfKey(currentKey)) {
    const [w, h] = String(currentKey).split('*').map(Number);
    opts.unshift({ label: w && h ? `自定义 ${w}×${h}` : '自定义', value: currentKey, disabled: true });
  }
  return opts;
};
