/**
 * 场景类型统一枚举（单一事实源）。
 * 工作流管理 / 工作流向导 / 配置向导 等所有「场景类型」下拉/分组都应从这里读，
 * 避免各自手写一版导致某处缺项（如曾缺 image2image 图生图）。
 */
export const SCENARIO_OPTIONS = [
  { value: 'text2image', label: '文生图' },
  { value: 'image2image', label: '图生图' },
  { value: 'text2video', label: '文生视频' },
  { value: 'image2video', label: '图生视频' },
  { value: 'text2voice', label: '文生语音' },
  { value: 'text2music', label: '文生音乐' },
  { value: 'text2sound', label: '文生音效' },
  { value: 'lip2video', label: '对口型' },
  { value: 'ref2va', label: '参考生视频' },
];

export const SCENARIO_TYPES = SCENARIO_OPTIONS.map((o) => o.value);
export const SCENARIO_LABELS = Object.fromEntries(SCENARIO_OPTIONS.map((o) => [o.value, o.label]));
