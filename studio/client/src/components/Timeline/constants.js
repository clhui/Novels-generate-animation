/**
 * 时间轴编辑器常量
 */

/** 转场选项（clip.transition 值 + 中文标签） */
export const TRANSITIONS = [
  { key: 'none', label: '无' },
  { key: 'fade', label: '淡入淡出' },
  { key: 'dissolve', label: '溶解' },
  { key: 'wipe_left', label: '左划' },
  { key: 'wipe_right', label: '右划' },
  { key: 'zoom_in', label: '放大' },
  { key: 'zoom_out', label: '缩小' },
];

export const TRANSITION_LABEL = Object.fromEntries(TRANSITIONS.map((t) => [t.key, t.label]));

/** 片段配色（按 sceneNumber 取色） */
export const CLIP_COLORS = ['#1677ff', '#722ed1', '#13c2c2', '#fa8c16', '#eb2f96', '#52c41a', '#2f54eb'];

export const clipColor = (sceneNumber, i) => CLIP_COLORS[(Number(sceneNumber) || i || 0) % CLIP_COLORS.length];

/** 缩放档位（0.5x / 1x / 2x） */
export const ZOOM_OPTIONS = [0.5, 1, 2];

export const DEFAULT_TRANSITION_DURATION = 0.5;
export const BASE_PIXELS_PER_SECOND = 80;
