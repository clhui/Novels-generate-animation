/**
 * 场景类型静态枚举 —— 已降级为「回退」源（fallback）。
 * 运行时唯一事实源是后端参数注册表（context/ParamRegistryContext），
 * 此文件仅在注册表 fetch 失败时兜底（避免非 hook 引用断裂）。勿再在此增改场景。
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
