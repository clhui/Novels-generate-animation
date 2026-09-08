/**
 * paramRegistry：AI 能力参数体系唯一注册表（前端所有参数面 + 后端运行时注入链的唯一事实源）
 *
 * 定位：
 *  - 每能力（text2image 等）声明参数规格（类型/默认/约束/名/别名/媒体槽位），前端据此数据驱动渲染调试表单与生成弹窗。
 *  - 运行时注入链（aiClient 各 ComfyUI 分支）经 buildInjectableParams / normalizeMapping 把注册表规范键统一后
 *    交给 scenarioParams.applyScenarioMapping 精确注入（优先级 node_mapping > 启发式 > extra.overrides）。
 *  - 供应商标注 VENDOR_AFFINITY 供调试页报告「已忽略参数」。
 *
 * 命名约定：
 *  - 规范键统一 snake_case（negative_prompt / image_input / voice_hint …），与 node_mapping/规则表既有存储一致；
 *    运行时经 LEGACY_ALIASES + CAP_PARAM_ALIASES 对 camelCase 旧名（negativePrompt / refImages / voiceHint）做兼容，
 *    保证 DB 既有两种键名的映射都能命中（零迁移）。
 */

// ─────────────────────────────────────────────────────────────
// 别名表：camelCase 旧名 → snake_case 规范键（全后端唯一事实源）
// ─────────────────────────────────────────────────────────────
const LEGACY_ALIASES = {
  negativePrompt: 'negative_prompt',
  voiceHint: 'voice_hint',
  aspectRatio: 'aspect_ratio',
  maxTokens: 'max_tokens',
  inferenceSteps: 'steps',
  cfgScale: 'cfg', // extra_config 顶层 cfg_scale 的规范名（extra_config 内仍存 cfg_scale，见 buildOverrides 契约）
};

// 能力级参数别名：规范键(media_ref 槽位基名) → 可能来源键数组（camelCase 旧名）
const CAP_PARAM_ALIASES = {
  image2image: { image_input: ['refImages', 'images'] },
  image2video: { image_input: ['refImages', 'images'] },
};

function canonicalKey(key) {
  if (!key) return key;
  return LEGACY_ALIASES[key] || key;
}

// snake → camel（反向，供 buildInjectableParams 双写 camel 键）
const SNAKE_TO_CAMEL = Object.fromEntries(Object.entries(LEGACY_ALIASES).map(([c, s]) => [s, c]));

// ─────────────────────────────────────────────────────────────
// 参数构造辅助
// ─────────────────────────────────────────────────────────────
const P = (key, type, opts = {}) => ({ key, type, ...opts });

/**
 * 媒体槽位生成器：base='image_input' count=3 → [{key:'image_input',slot:1},...{key:'image_input_2',slot:2},...]
 * 命名即契约：与 scenarioParams.resolveMediaSlot 的 image_input(_N)/reference_video(_N)/audio(_N) 正则严格对应，不得改基名。
 * @param {string} base 槽位基名（不带后缀）
 * @param {{role:'images'|'videos'|'audios', count?:number, requiredSlots?:number[], labelBase?:string}} opts
 */
function mediaSlots(base, { role, count = 3, requiredSlots = [], labelBase = '' } = {}) {
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    const key = n === 1 ? base : `${base}_${n}`;
    const label = labelBase || base;
    return P(key, 'media_ref', {
      slot: n,
      role,
      media: role === 'images' ? 'image' : role === 'videos' ? 'video' : 'audio',
      label: n === 1 ? label : `${label}${n}`,
      required: requiredSlots.includes(n),
      scope: ['debug', 'wizard'],
      group: 'basic',
    });
  });
}

// ─────────────────────────────────────────────────────────────
// 能力清单（元信息）。icon 给 AntD 图标名，emoji 给 Radio/胶囊前缀。
// workbench_scenario=true 表示可在工作流管理/向导选为 scenario_type。
// output_type：主产物媒体类型（运行时下载/预览按它走，用户可在能力管理页覆盖）
const OUTPUT_TYPES = ['image', 'video', 'audio', 'text'];
// ─────────────────────────────────────────────────────────────
const CAPABILITIES = [
  { key: 'text2text', label: '文生文', desc: '分析 / 改编 / 剧情文案', icon: 'robot', emoji: '💬', order: 1, debuggable: true, workflow_scenario: false, output_type: 'text' },
  { key: 'text2image', label: '文生图', desc: '立绘 / 场景 / 分镜画面', icon: 'picture', emoji: '🖼️', order: 2, debuggable: true, workflow_scenario: true, output_type: 'image' },
  { key: 'image2image', label: '图生图', desc: '参考图生成/编辑图片', icon: 'edit', emoji: '🎨', order: 3, debuggable: true, workflow_scenario: true, output_type: 'image' },
  { key: 'text2video', label: '文生视频', desc: '文本直接生成视频', icon: 'video', emoji: '🎬', order: 4, debuggable: true, workflow_scenario: true, output_type: 'video' },
  { key: 'image2video', label: '图生视频', desc: '静态图生成动态视频', icon: 'play', emoji: '🎞️', order: 5, debuggable: true, workflow_scenario: true, output_type: 'video' },
  { key: 'ref2va', label: '参考生视频', desc: '参考图/视频/音频生成带音频视频', icon: 'film', emoji: '🎥', order: 6, debuggable: true, workflow_scenario: true, output_type: 'video' },
  { key: 'text2voice', label: '语音合成', desc: '对白配音（TTS）', icon: 'audio', emoji: '🗣️', order: 7, debuggable: true, workflow_scenario: false, output_type: 'audio' },
  { key: 'text2music', label: '音乐生成', desc: '背景音乐 / 旋律', icon: 'music', emoji: '🎵', order: 8, debuggable: true, workflow_scenario: true, output_type: 'audio' },
  { key: 'text2song', label: '歌曲生成', desc: '风格+歌词生成歌曲（ACE-Step）', icon: 'audio', emoji: '🎤', order: 8.5, debuggable: true, workflow_scenario: true, output_type: 'audio' },
  { key: 'voiceClone', label: '声音克隆', desc: '参考语音生语音（IndexTTS）', icon: 'audio', emoji: '🧬', order: 9, debuggable: true, workflow_scenario: true, output_type: 'audio' },
  { key: 'text2sound', label: '音效生成', desc: '音效 / 环境音', icon: 'audio', emoji: '🔉', order: 10, debuggable: false, workflow_scenario: false, output_type: 'audio' },
  { key: 'lip2video', label: '对口型', desc: '音频驱动嘴型', icon: 'video', emoji: '👄', order: 11, debuggable: false, workflow_scenario: false, output_type: 'video' },
  { key: 'images2video', label: '多图生视频', desc: '多张参考图生成视频', icon: 'picture', emoji: '🖼️', order: 12, debuggable: true, workflow_scenario: true, output_type: 'video' },
  { key: 'image_audio2video', label: '图+音频生视频', desc: '参考图+音频轨生成带音视频', icon: 'video', emoji: '🎞️', order: 13, debuggable: true, workflow_scenario: true, output_type: 'video' },
  { key: 'ref_media2video', label: '视频/图/音乐生视频', desc: '参考视频+图+音乐合成', icon: 'film', emoji: '🎥', order: 14, debuggable: true, workflow_scenario: true, output_type: 'video' },
];

// ─────────────────────────────────────────────────────────────
// 每能力参数规格（snake_case 规范键）。scope: 'debug'|'workbench'|'wizard'
// 尺寸范式统一为 width/height 数值对（用户决策：不再暴露 resolution/megapixels 参数）；
// ComfyUI 的 ResolutionSelector 需要的 aspect_ratio/megapixels 由运行时从宽高推导（comfyuiClient.deriveResolutionFields）。
// ─────────────────────────────────────────────────────────────
// width/height 数值对的公共约束 + 便捷构造（各能力仅给默认值/作用域/是否必填）
const wh = (scope, { w, h, required = false } = {}) => [
  P('width', 'number', { label: '宽度', min: 64, max: 4096, step: 8, default: w, required, scope, group: 'basic' }),
  P('height', 'number', { label: '高度', min: 64, max: 4096, step: 8, default: h, required, scope, group: 'basic' }),
];

const PARAMS = {
  text2text: [
    P('system', 'textarea', { label: '系统提示词', default: '你是调试助手。', scope: ['debug'], group: 'basic' }),
    P('user', 'textarea', { label: '用户输入', required: true, scope: ['debug'], group: 'basic' }),
    P('temperature', 'number', { label: '温度', min: 0, max: 2, step: 0.1, default: 0.7, scope: ['debug'], group: 'basic' }),
    P('max_tokens', 'number', { label: '最大token数', default: 4096, scope: ['debug'], group: 'advanced' }),
    P('images', 'media_ref', { label: '参考图片', media: 'image', role: 'images', scope: ['debug'], group: 'advanced', maxCount: 3 }),
  ],
  text2image: [
    P('prompt', 'textarea', { label: '正向提示词', required: true, scope: ['debug', 'workbench', 'wizard'], group: 'basic' }),
    P('negative_prompt', 'textarea', { label: '反向提示词', default: '', scope: ['debug', 'workbench', 'wizard'], group: 'advanced' }),
    ...wh(['debug', 'workbench', 'wizard'], { w: 1024, h: 1024 }),
    P('steps', 'number', { label: '采样步数', min: 1, max: 60, default: 24, scope: ['debug', 'workbench', 'wizard'], group: 'basic', vendor_note: 'ComfyUI 经 node_mapping 注入；turbo/蒸馏工作流建议留空（沿用工作流默认）' }),
    P('cfg', 'number', { label: 'CFG', min: 1, max: 20, step: 0.5, default: 6.5, scope: ['debug', 'workbench', 'wizard'], group: 'basic', vendor_note: 'ComfyUI 经 node_mapping 注入；turbo/蒸馏工作流建议留空（沿用工作流默认）' }),
    P('seed', 'number', { label: '随机种子', min: 0, max: 2147483647, scope: ['debug', 'workbench', 'wizard'], group: 'advanced' }),
    P('n', 'number', { label: '生成数量', min: 1, max: 4, default: 1, scope: ['debug'], group: 'advanced', vendor_note: '仅 dashscope' }),
    P('ratio', 'text', { label: '宽高比', scope: ['debug'], group: 'advanced', vendor_note: '仅 agnes' }),
  ],
  image2image: [
    P('prompt', 'textarea', { label: '正向提示词', required: true, scope: ['debug', 'workbench', 'wizard'], group: 'basic' }),
    P('negative_prompt', 'textarea', { label: '反向提示词', default: '', scope: ['debug', 'workbench', 'wizard'], group: 'advanced' }),
    P('image_input', 'media_ref', { label: '输入图像', media: 'image', role: 'images', required: true, scope: ['debug', 'wizard'], group: 'basic', maxCount: 8, aliasOf: ['refImages', 'images'] }),
    ...wh(['debug', 'workbench', 'wizard'], { w: 1024, h: 1024 }),
    P('steps', 'number', { label: '采样步数', min: 1, max: 60, default: 24, scope: ['debug', 'workbench', 'wizard'], group: 'basic', vendor_note: 'ComfyUI 经 node_mapping 注入；turbo/蒸馏工作流建议留空（沿用工作流默认）' }),
    P('cfg', 'number', { label: 'CFG', min: 1, max: 20, step: 0.5, default: 6.5, scope: ['debug', 'workbench', 'wizard'], group: 'basic', vendor_note: 'ComfyUI 经 node_mapping 注入；turbo/蒸馏工作流建议留空（沿用工作流默认）' }),
    P('seed', 'number', { label: '随机种子', min: 0, max: 2147483647, scope: ['debug', 'workbench', 'wizard'], group: 'advanced' }),
    P('strength', 'number', { label: '重绘强度', min: 0, max: 1, step: 0.05, scope: ['wizard'], group: 'advanced' }),
  ],
  text2video: [
    P('prompt', 'textarea', { label: '正向提示词', required: true, scope: ['debug'], group: 'basic' }),
    P('negative_prompt', 'textarea', { label: '反向提示词', default: '', scope: ['debug', 'wizard'], group: 'advanced' }),
    P('duration', 'number', { label: '时长（秒）', min: 2, max: 15, default: 5, scope: ['debug', 'wizard'], group: 'basic' }),
    ...wh(['debug', 'wizard'], { w: 1280, h: 720 }),
    P('aspect_ratio', 'enum', { label: '宽高比', enum_values: ['16:9', '9:16', '1:1'], default: '16:9', scope: ['debug'], group: 'basic', vendor_note: '仅 agnes' }),
    P('steps', 'number', { label: '采样步数', min: 1, max: 60, scope: ['debug', 'wizard'], group: 'advanced' }),
    P('cfg', 'number', { label: 'CFG', min: 1, max: 20, step: 0.5, scope: ['debug', 'wizard'], group: 'advanced' }),
    P('seed', 'number', { label: '随机种子', min: 0, max: 2147483647, scope: ['debug', 'wizard'], group: 'advanced' }),
  ],
  image2video: [
    P('prompt', 'textarea', { label: '正向提示词', required: true, scope: ['debug'], group: 'basic' }),
    P('negative_prompt', 'textarea', { label: '反向提示词', default: '', scope: ['debug', 'wizard'], group: 'advanced' }),
    P('image_input', 'media_ref', { label: '输入图像', media: 'image', role: 'images', required: true, scope: ['debug', 'wizard'], group: 'basic', maxCount: 3, aliasOf: ['refImages', 'images'] }),
    P('reference_video', 'media_ref', { label: '参考视频', media: 'video', role: 'videos', scope: ['debug', 'wizard'], group: 'advanced', maxCount: 1, aliasOf: ['video'] }),
    P('reference_audio', 'media_ref', { label: '参考音频', media: 'audio', role: 'audios', scope: ['debug', 'wizard'], group: 'advanced', maxCount: 3, aliasOf: ['audio'] }),
    P('duration', 'number', { label: '时长（秒）', min: 2, max: 15, default: 5, scope: ['debug', 'wizard'], group: 'basic' }),
    ...wh(['debug', 'wizard'], { w: 1280, h: 720 }),
    P('aspect_ratio', 'enum', { label: '宽高比', enum_values: ['16:9', '9:16', '1:1'], default: '16:9', scope: ['debug'], group: 'basic', vendor_note: '仅 agnes' }),
    P('steps', 'number', { label: '采样步数', min: 1, max: 60, scope: ['debug', 'wizard'], group: 'advanced' }),
    P('cfg', 'number', { label: 'CFG', min: 1, max: 20, step: 0.5, scope: ['debug', 'wizard'], group: 'advanced' }),
    P('seed', 'number', { label: '随机种子', min: 0, max: 2147483647, scope: ['debug', 'wizard'], group: 'advanced' }),
  ],
  ref2va: [
    P('prompt', 'textarea', { label: '正向提示词', required: true, scope: ['debug', 'wizard'], group: 'basic' }),
    P('negative_prompt', 'textarea', { label: '反向提示词', default: '', scope: ['debug', 'workbench', 'wizard'], group: 'advanced' }),
    ...wh(['debug', 'workbench', 'wizard'], { w: 720, h: 1280, required: true }),
    P('duration', 'number', { label: '时长（秒）', min: 2, max: 15, scope: ['debug', 'workbench', 'wizard'], group: 'basic' }),
    P('steps', 'number', { label: '采样步数', min: 1, max: 60, default: 4, scope: ['debug', 'workbench', 'wizard'], group: 'basic' }),
    P('cfg', 'number', { label: 'CFG', min: 1, max: 20, step: 0.5, scope: ['debug', 'workbench', 'wizard'], group: 'advanced' }),
    P('seed', 'number', { label: '随机种子', min: 0, max: 2147483647, scope: ['debug', 'workbench', 'wizard'], group: 'advanced' }),
    ...mediaSlots('image_input', { role: 'images', count: 9, requiredSlots: [1], labelBase: '输入图像' }),
    ...mediaSlots('reference_video', { role: 'videos', count: 3, labelBase: '参考视频' }),
    ...mediaSlots('audio', { role: 'audios', count: 3, labelBase: '音频' }),
  ],
  images2video: [
    P('prompt', 'textarea', { label: '正向提示词', required: true, scope: ['debug', 'wizard'], group: 'basic' }),
    P('negative_prompt', 'textarea', { label: '反向提示词', default: '', scope: ['debug', 'workbench', 'wizard'], group: 'advanced' }),
    ...wh(['debug', 'workbench', 'wizard'], { w: 720, h: 1280, required: true }),
    P('duration', 'number', { label: '时长（秒）', min: 2, max: 15, scope: ['debug', 'workbench', 'wizard'], group: 'basic' }),
    P('steps', 'number', { label: '采样步数', min: 1, max: 60, default: 4, scope: ['debug', 'workbench', 'wizard'], group: 'basic' }),
    P('cfg', 'number', { label: 'CFG', min: 1, max: 20, step: 0.5, scope: ['debug', 'workbench', 'wizard'], group: 'advanced' }),
    P('seed', 'number', { label: '随机种子', min: 0, max: 2147483647, scope: ['debug', 'workbench', 'wizard'], group: 'advanced' }),
    ...mediaSlots('image_input', { role: 'images', count: 4, requiredSlots: [1], labelBase: '输入图像' }),
  ],
  image_audio2video: [
    P('prompt', 'textarea', { label: '正向提示词', required: true, scope: ['debug', 'wizard'], group: 'basic' }),
    P('negative_prompt', 'textarea', { label: '反向提示词', default: '', scope: ['debug', 'workbench', 'wizard'], group: 'advanced' }),
    ...wh(['debug', 'workbench', 'wizard'], { w: 720, h: 1280, required: true }),
    P('duration', 'number', { label: '时长（秒）', min: 2, max: 15, scope: ['debug', 'workbench', 'wizard'], group: 'basic' }),
    P('steps', 'number', { label: '采样步数', min: 1, max: 60, default: 4, scope: ['debug', 'workbench', 'wizard'], group: 'basic' }),
    P('cfg', 'number', { label: 'CFG', min: 1, max: 20, step: 0.5, scope: ['debug', 'workbench', 'wizard'], group: 'advanced' }),
    P('seed', 'number', { label: '随机种子', min: 0, max: 2147483647, scope: ['debug', 'workbench', 'wizard'], group: 'advanced' }),
    ...mediaSlots('image_input', { role: 'images', count: 4, requiredSlots: [1], labelBase: '输入图像' }),
    ...mediaSlots('audio', { role: 'audios', count: 2, requiredSlots: [1], labelBase: '音频' }),
  ],
  ref_media2video: [
    P('prompt', 'textarea', { label: '正向提示词', required: true, scope: ['debug', 'wizard'], group: 'basic' }),
    P('negative_prompt', 'textarea', { label: '反向提示词', default: '', scope: ['debug', 'workbench', 'wizard'], group: 'advanced' }),
    ...wh(['debug', 'workbench', 'wizard'], { w: 720, h: 1280, required: true }),
    P('duration', 'number', { label: '时长（秒）', min: 2, max: 15, scope: ['debug', 'workbench', 'wizard'], group: 'basic' }),
    P('steps', 'number', { label: '采样步数', min: 1, max: 60, default: 4, scope: ['debug', 'workbench', 'wizard'], group: 'basic' }),
    P('cfg', 'number', { label: 'CFG', min: 1, max: 20, step: 0.5, scope: ['debug', 'workbench', 'wizard'], group: 'advanced' }),
    P('seed', 'number', { label: '随机种子', min: 0, max: 2147483647, scope: ['debug', 'workbench', 'wizard'], group: 'advanced' }),
    ...mediaSlots('reference_video', { role: 'videos', count: 1, requiredSlots: [1], labelBase: '参考视频' }),
    ...mediaSlots('image_input', { role: 'images', count: 4, labelBase: '输入图像' }),
    ...mediaSlots('audio', { role: 'audios', count: 2, labelBase: '音频' }),
  ],
  text2voice: [
    P('text', 'textarea', { label: '台词文本', required: true, scope: ['debug'], group: 'basic' }),
    P('voice', 'text', { label: '音色ID', scope: ['debug', 'workbench'], group: 'basic', default: '', placeholder: '留空用配置默认（extra_config.voice）' }),
    P('voice_hint', 'text', { label: '音色提示（描述式）', scope: ['debug', 'workbench'], group: 'advanced' }),
  ],
  text2music: [
    P('prompt', 'textarea', { label: '音乐描述', required: true, scope: ['debug', 'workbench'], group: 'basic' }),
    P('duration', 'number', { label: '时长（秒）', min: 5, max: 90, default: 30, scope: ['debug', 'workbench'], group: 'basic' }),
    P('steps', 'number', { label: '采样步数', default: 50, scope: ['debug', 'workbench'], group: 'advanced' }),
    P('cfg', 'number', { label: 'CFG', default: 5, step: 0.5, scope: ['debug', 'workbench'], group: 'advanced' }),
    P('seed', 'number', { label: '随机种子', min: 0, max: 2147483647, scope: ['debug', 'workbench'], group: 'advanced' }),
  ],
  text2song: [
    P('prompt', 'textarea', { label: '风格与特点描述', required: true, scope: ['debug', 'workbench', 'wizard'], group: 'basic', vendor_note: 'ACE-Step tags：逗号分隔的风格标签，如「j-pop, bright, piano, female vocal, +95 BPM」' }),
    P('lyrics', 'textarea', { label: '歌词（语言内容）', required: true, scope: ['debug', 'wizard'], group: 'basic', vendor_note: '支持 [verse]/[chorus]/[bridge]/[outro] 结构标签；纯器乐可留空或写 [instrumental]' }),
    P('duration', 'number', { label: '时长（秒）', min: 10, max: 300, default: 60, scope: ['debug', 'workbench', 'wizard'], group: 'basic', vendor_note: 'ACE-Step 按整段生成，超过模型上限会截断' }),
    P('bpm', 'number', { label: 'BPM（每分钟节拍）', min: 40, max: 220, default: 95, scope: ['debug', 'workbench'], group: 'advanced' }),
    P('language', 'enum', { label: '语言', enum_values: ['en', 'zh', 'ja', 'ko', 'fr', 'de', 'es'], default: 'en', scope: ['debug', 'workbench'], group: 'advanced' }),
    P('keyscale', 'text', { label: '调式', placeholder: '如 E minor / C major', scope: ['debug', 'workbench'], group: 'advanced' }),
    P('steps', 'number', { label: '采样步数', min: 4, max: 100, default: 8, scope: ['debug', 'workbench'], group: 'advanced' }),
    P('cfg', 'number', { label: 'CFG', min: 1, max: 20, step: 0.5, default: 1, scope: ['debug', 'workbench'], group: 'advanced' }),
    P('seed', 'number', { label: '随机种子', min: 0, max: 2147483647, scope: ['debug', 'workbench'], group: 'advanced' }),
  ],
  voiceClone: [
    P('text', 'textarea', { label: '台词文本', required: true, scope: ['debug', 'wizard'], group: 'basic' }),
    P('audio', 'media_ref', { label: '参考音频', media: 'audio', role: 'audios', required: true, scope: ['debug', 'wizard'], group: 'basic', maxCount: 1, vendor_note: '选项目音频资产或本地上传；ComfyUI 参考音色库（exampleAudio）文件可直接填文件名传给接口' }),
    P('lang', 'enum', { label: '语言', enum_values: ['ZH', 'ZH/EN', 'EN', 'JA', 'ES', 'AR'], default: 'ZH/EN', scope: ['debug', 'wizard'], group: 'basic' }),
    P('duration_factor', 'number', { label: '语速因子', min: 0.5, max: 2, step: 0.05, default: 1.0, scope: ['debug'], group: 'advanced', vendor_note: '时长倍率：>1 放慢，<1 加快' }),
    P('seed', 'number', { label: '随机种子', min: 0, max: 4294967295, scope: ['debug'], group: 'advanced' }),
  ],
  text2sound: [
    P('prompt', 'textarea', { label: '音效描述', required: true, scope: ['wizard'], group: 'basic' }),
    P('duration', 'number', { label: '时长（秒）', scope: ['wizard'], group: 'basic' }),
    P('intensity', 'number', { label: '强度', scope: ['wizard'], group: 'advanced' }),
    P('genre', 'text', { label: '类型', scope: ['wizard'], group: 'advanced' }),
  ],
  lip2video: [
    P('image', 'media_ref', { label: '目标图像', media: 'image', role: 'images', required: true, scope: ['wizard'], group: 'basic' }),
    P('audio', 'media_ref', { label: '驱动音频', media: 'audio', role: 'audios', required: true, scope: ['wizard'], group: 'basic' }),
    P('prompt', 'textarea', { label: '提示词', scope: ['wizard'], group: 'basic' }),
    P('duration', 'number', { label: '时长（秒）', scope: ['wizard'], group: 'basic' }),
    P('fps', 'number', { label: '帧率', scope: ['wizard'], group: 'advanced' }),
    P('strength', 'number', { label: '强度', min: 0, max: 1, scope: ['wizard'], group: 'advanced' }),
    P('inference_steps', 'number', { label: '推理步数', scope: ['wizard'], group: 'advanced', aliasOf: ['steps'] }),
    P('seed', 'number', { label: '随机种子', scope: ['wizard'], group: 'advanced' }),
  ],
};

// ─────────────────────────────────────────────────────────────
// 场景规则（向导/规则编辑 UI 的 required/optional）——派生自 CAPABILITIES×PARAMS（唯一源）。
// 曾因手维护清单与注册表漂移导致向导映射参数列表过期；现在规则即注册表投影，不再手维护。
// RULES_SNAPSHOT_V：注册表参数集变化时 +1，settings 里的旧版 scenario_rules 快照自动失效
//（向导始终取最新注册表清单；用户在规则编辑 UI 重新保存后才带新版本号参与合并）。
// ─────────────────────────────────────────────────────────────
const RULES_SNAPSHOT_V = 2;

function derivedRule(capKey) {
  const c = capabilityByKey(capKey);
  if (!c || !c.workflow_scenario || !PARAMS[capKey]) return null;
  const ps = paramsOf(capKey);
  return {
    name: c.label,
    required: ps.filter((p) => p.required).map((p) => p.key),
    optional: ps.filter((p) => !p.required).map((p) => p.key),
  };
}

const DEFAULT_RULES = Object.fromEntries(
  CAPABILITIES.map((c) => [c.key, derivedRule(c.key)]).filter(([, r]) => r)
);

/** 存量快照仅当版本号匹配时才参与合并（可定制 name/required/optional），否则一律回退派生规则 */
function ruleFromStored(capKey, stored) {
  const base = derivedRule(capKey);
  if (!base) return null;
  const s = stored?.[capKey];
  if (s && s.__v === RULES_SNAPSHOT_V) return { ...base, ...s, name: s.name || base.name };
  return base;
}

// 默认参数标签（含 paramRegistry 各参数的中文名 + 规则表里仅向导使用的 legacy 参数名）
const DEFAULT_LABELS = {
  prompt: '正向提示词', negative_prompt: '反向提示词', text: '文本内容', system: '系统提示词', user: '用户输入',
  image_input: '输入图像', image: '图像', audio: '音频', audio_2: '音频2', audio_3: '音频3',
  image_input_2: '输入图像2', image_input_3: '输入图像3', image_input_4: '输入图像4', image_input_5: '输入图像5',
  image_input_6: '输入图像6', image_input_7: '输入图像7', image_input_8: '输入图像8', image_input_9: '输入图像9',
  reference_video: '参考视频', reference_video_2: '参考视频2', reference_video_3: '参考视频3',
  resolution: '分辨率', size: '尺寸', width: '宽度', height: '高度', megapixels: '兆像素', duration: '时长（秒）',
  steps: '采样步数', cfg: 'CFG', seed: '随机种子', n: '生成数量', ratio: '宽高比', aspect_ratio: '宽高比', temperature: '温度', max_tokens: '最大token数',
  voice: '语音', voice_hint: '音色提示', speed: '语速', language: '语言', genre: '音乐类型', mood: '情绪', intensity: '强度',
  bpm: 'BPM', keyscale: '调式',
  sampler: '采样器', checkpoint_loader: '模型加载器', strength: '强度', style: '图片风格', fps: '帧率', inference_steps: '推理步数',
};

// ─────────────────────────────────────────────────────────────
// 供应商亲和表：每能力×供应商 声明消费/忽略的参数。调试页据此报告「已忽略参数」。
// ─────────────────────────────────────────────────────────────
const VENDOR_AFFINITY = {
  text2image: {
    comfyui: { consumes: ['prompt', 'negative_prompt', 'width', 'height', 'steps', 'cfg', 'seed'], note: '注入链 node_mapping > 启发式 > overrides' },
    agnes: { consumes: ['prompt', 'width', 'height', 'ratio', 'seed'], maps: { width: 'size', height: 'size' }, ignores: ['negative_prompt', 'steps', 'cfg'] },
    dashscope: { consumes: ['prompt', 'negative_prompt', 'width', 'height', 'n', 'seed'], maps: { width: 'size', height: 'size' }, ignores: ['steps', 'cfg', 'ratio'] },
    fallback: { note: '其他供应商回退文生图（ComfyUI/agnes/dashscope 之外）' },
  },
  image2image: {
    comfyui: { consumes: ['prompt', 'negative_prompt', 'image_input', 'width', 'height', 'steps', 'cfg', 'seed'] },
    agnes: { consumes: ['prompt', 'image_input', 'width', 'height', 'ratio', 'seed'], ignores: ['steps', 'cfg', 'negative_prompt'] },
    fallback: { note: '其他供应商回退文生图，image_input/steps/cfg 丢弃' },
  },
  text2video: {
    comfyui: { consumes: ['prompt', 'negative_prompt', 'width', 'height', 'steps', 'cfg', 'duration', 'seed'] },
    agnes: { consumes: ['prompt', 'duration', 'width', 'height', 'aspect_ratio', 'seed'], maps: { width: 'size', height: 'size' }, ignores: ['steps', 'cfg', 'negative_prompt'] },
    dashscope: { consumes: ['prompt', 'duration', 'width', 'height'], ignores: ['steps', 'cfg', 'seed', 'aspect_ratio', 'negative_prompt'] },
  },
  image2video: {
    comfyui: { consumes: ['prompt', 'negative_prompt', 'image_input', 'reference_video', 'width', 'height', 'steps', 'cfg', 'duration', 'seed'], ignores: ['reference_audio'] },
    agnes: { consumes: ['prompt', 'image_input', 'reference_audio', 'duration', 'width', 'height', 'aspect_ratio', 'seed'], ignores: ['steps', 'cfg', 'negative_prompt', 'reference_video'] },
    fallback: { note: '其他供应商回退文生视频，参考图/step 丢弃' },
  },
  ref2va: { comfyui: { consumes: ['prompt', 'negative_prompt', 'image_input*', 'reference_video*', 'audio*', 'width', 'height', 'duration', 'steps', 'cfg', 'seed'], note: '唯一支持能力，其他供应商直接报错' } },
  images2video: { comfyui: { consumes: ['prompt', 'negative_prompt', 'image_input*', 'width', 'height', 'duration', 'steps', 'cfg', 'seed'], note: '唯一支持能力，其他供应商直接报错' } },
  image_audio2video: { comfyui: { consumes: ['prompt', 'negative_prompt', 'image_input*', 'audio*', 'width', 'height', 'duration', 'steps', 'cfg', 'seed'], note: '唯一支持能力，其他供应商直接报错' } },
  ref_media2video: { comfyui: { consumes: ['prompt', 'negative_prompt', 'reference_video*', 'image_input*', 'audio*', 'width', 'height', 'duration', 'steps', 'cfg', 'seed'], note: '唯一支持能力，其他供应商直接报错' } },
  text2voice: { openai: { consumes: ['text', 'voice'], ignores: ['voice_hint'] }, dashscope: { consumes: ['text', 'voice', 'voice_hint'] } },
  voiceClone: { comfyui: { consumes: ['text', 'audio', 'lang', 'duration_factor', 'seed'], note: '唯一支持能力（IndexTTS2.5），其他供应商直接报错' } },
  text2music: { comfyui: { consumes: ['prompt', 'duration', 'steps', 'cfg', 'seed'] } },
  text2song: { comfyui: { consumes: ['prompt', 'lyrics', 'duration', 'bpm', 'language', 'keyscale', 'steps', 'cfg', 'seed'], note: '唯一支持能力（ACE-Step 1.5 XL turbo），其他供应商直接报错' } },
};

// ─────────────────────────────────────────────────────────────
// 调试 mock 提示词：每能力一句中文示例（服务端 debug 空参兜底 + 前端调试表单预填的唯一源，
// 经 GET /api/param-registry 的 mockPrompts 字段下发）。ref2va 沿用 H3 引用标签语法
//（<Subject N>/<Picture N>，与 services/h3Prompt.js 的 Ref2VA 规范一致）。
// ─────────────────────────────────────────────────────────────
const MOCK_PROMPTS = {
  text2text: '你好，请用一句话介绍你自己。',
  text2image: '赛博朋克风格的雨夜街道，霓虹灯倒映在积水中，电影感构图',
  image2image: '改成黄昏暖色调，柔和的电影布光，保留人物轮廓与构图不变',
  text2video: '一位穿风衣的少女撑伞走过雨夜街道，霓虹灯牌倒映在积水里，镜头缓慢跟随推进',
  image2video: '画面中的少女缓缓抬头，发丝被风吹起，镜头由中景缓推至面部特写',
  ref2va: '<Subject 1> 是 <Picture 1> 中的黑发少女：她撑伞站在雨夜街头，缓缓抬头望向霓虹招牌，镜头由中景缓推至特写',
  images2video: '参考图中的少女沿雨夜街道走向霓虹招牌，衣摆随步伐摆动，镜头平稳横移跟随',
  image_audio2video: '画面中的少女伴着音乐节奏轻轻摇摆，裙摆随节拍飘起，镜头缓慢环绕半圈',
  ref_media2video: '参考图中的主角按参考视频的运镜走过雨夜街道，脚步与音乐节拍同步，镜头跟随推进',
  text2voice: '今天的风儿甚是喧嚣，不过有你在身边，倒也不觉得冷了。',
  voiceClone: '今天的风儿甚是喧嚣，不过有你在身边，倒也不觉得冷了。',
  text2music: '舒缓的钢琴与弦乐交织，雨夜都市的淡淡忧伤，慢板，电影配乐质感',
  text2song: {
    prompt: 'j-pop, cheerful, bright, piano, guitar, fast, female vocal, 元气少女',
    lyrics: '[verse]\n街灯在夜里轻轻摇\n影子拉得很长\n\n[chorus]\n愿这旋律 带你去远方\n就算前路 没有光\n',
  },
};

/**
 * 供应商消费的参数清单（注册表键，去通配符）。供弹窗按所选厂商过滤展示参数。
 * 未知供应商返回空数组（调用方据此回退「显示全部」）。
 */
function vendorConsumes(capKey, provider) {
  const aff = VENDOR_AFFINITY[capKey]?.[provider] || VENDOR_AFFINITY[capKey]?.fallback;
  return (aff?.consumes || []).filter((c) => !c.endsWith('*'));
}

function providerOf(extra = {}, modelType = '') {
  if ((modelType || '').toLowerCase() === 'comfyui') return 'comfyui';
  if ((modelType || '').toLowerCase() === 'agnes') return 'agnes';
  if (String(extra?.api_style || '').toLowerCase() === 'anthropic' || String(modelType).toLowerCase() === 'anthropic') return 'openai';
  // dashscope 原生 / 阿里（兼容中文 model_type「阿里云/阿里/通义」；endpoint 可能在 extra.endpoint 或调用方并入）
  if (/aliyun|dashscope/i.test(String(extra?.endpoint || '')) || /dashscope|阿里|通义/i.test(String(modelType))) return 'dashscope';
  if ((modelType || '').toLowerCase() === 'openai') return 'openai';
  return 'other';
}

function computeIgnored(capKey, provider, canonical) {
  const aff = VENDOR_AFFINITY[capKey]?.[provider] || VENDOR_AFFINITY[capKey]?.fallback || {};
  const ignores = new Set(aff.ignores || []);
  const consumes = aff.consumes || [];
  const consumed = (k) => consumes.includes(k) || consumes.some((c) => c.endsWith('*') && k.startsWith(c.slice(0, -1)));
  const CORE = new Set(['prompt', 'negative_prompt', 'system', 'user', 'onProgress']);
  const ALIAS_CAMEL = new Set(Object.keys(LEGACY_ALIASES)); // negativePrompt 等 camel 别名（双写冗余），不参与 ignored
  const out = [];
  for (const k of Object.keys(canonical || {})) {
    if (CORE.has(k) || ALIAS_CAMEL.has(k)) continue;
    if (ignores.has(k)) { out.push({ key: k, reason: 'vendor_ignore' }); continue; }
    // 供应商有明确 consumes 清单时，才报告「未消费」的参数（避免未知供应商/兜底噪声）
    if (consumes.length && !consumed(k)) out.push({ key: k, reason: 'not_consumed' });
  }
  return out;
}

// ─────────────────────────────────────────────────────────────
// 工具函数
// ─────────────────────────────────────────────────────────────
function paramsOf(capKey) {
  return PARAMS[capKey] || [];
}

function capabilityByKey(capKey) {
  return CAPABILITIES.find((c) => c.key === capKey) || null;
}

function resolveSeed(seed, fallback = 42) {
  return seed === undefined || seed === null || seed === '' ? fallback : Number(seed);
}

/**
 * canonicalizeParams：清洗（剔函数/剔 null/undefined/''），并把键归一为 snake_case 规范键。
 * @returns {object} 仅含规范键值的新对象
 */
function canonicalizeParams(params = {}) {
  const out = {};
  const put = (k, v) => {
    if (typeof v === 'function') return;
    if (v === undefined || v === null || v === '') return;
    const ck = canonicalKey(k);
    out[ck] = v;
  };
  for (const [k, v] of Object.entries(params)) put(k, v);
  for (const [k, v] of Object.entries(params)) put(canonicalKey(k), v); // 双查兜底（alias 键）
  return out;
}

/**
 * buildInjectableParams：= canonicalizeParams + camelCase 别名双写。
 * 关键：让 params.negativePrompt 与 params.negative_prompt 同时存在，applyScenarioMapping 按参数名直查
 * params[paramName] 时，无论 node_mapping 存 camel 还是 snake 键都命中——兼顾存量两种键名（零迁移）。
 */
function buildInjectableParams(capKey, params = {}) {
  const out = canonicalizeParams(params);
  // 反向：为已落库的 snake 键补 camel（供 camel 键名的 mapping 直查）
  for (const [k, v] of Object.entries(out)) {
    const camel = SNAKE_TO_CAMEL[k];
    if (camel && !(camel in out)) out[camel] = v;
  }
  // 能力级别名（image2image/image2video：refImages/images → image_input）
  const capAliases = CAP_PARAM_ALIASES[capKey] || {};
  for (const [target, sources] of Object.entries(capAliases)) {
    if (target in out) continue;
    for (const src of sources) {
      if (params[src] != null && params[src] !== '') { out[target] = params[src]; break; }
    }
  }
  migrateResolution(out);
  return out;
}

// 存量兼容：旧预设/extra_config 仍存 resolution（'W*H' 或档位串）且未给宽高时，派生 width/height
function migrateResolution(out) {
  if (out.width !== undefined || out.height !== undefined) return;
  if (out.resolution === undefined || out.resolution === null || out.resolution === '') return;
  try {
    const d = require('./comfyuiClient').deriveResolutionFields(out.resolution);
    if (d) { out.width = d.width; out.height = d.height; }
  } catch { /* 解析不出像素则忽略，不阻塞注入 */ }
}

/**
 * normalizeMapping：node_mapping 键侧归一（rename camel→snake）。存量 camel 键改成规范键，snake 已存在则不覆盖。
 * 注意：此函数会丢弃 camel 原键（规范键权威），避免 applyScenarioMapping 重复注入。
 */
function normalizeMapping(mapping) {
  if (!mapping || typeof mapping !== 'object') return mapping;
  const out = {};
  for (const [k, v] of Object.entries(mapping)) {
    const ck = canonicalKey(k);
    if (ck === k) out[k] = v;
    else if (!(ck in out)) out[ck] = v;
  }
  return out;
}

const flatMediaArr = (v) => (Array.isArray(v) ? v.filter(Boolean) : String(v || '').split(/[\n,]+/).map((s) => s.trim()).filter(Boolean));

/**
 * mediaAggregate：把槽位字段（image_input / image_input_2 / reference_video …）聚合为
 * {imageAssetIds, videoAssetIds, audioAssetIds}。ref2va/image2video 调试与路由复用。
 */
function mediaAggregate(capKey, params = {}) {
  const agg = { images: [], videos: [], audios: [] };
  const slotKeys = new Set();
  for (const p of paramsOf(capKey)) {
    if (p.type !== 'media_ref') continue;
    slotKeys.add(p.key);
    for (const item of flatMediaArr(params[p.key])) agg[p.role].push(item);
  }
  // 兼容尚未用槽位字段、已直接聚合成 id 数组的旧形态（imageAssetIds 等）
  if (params.imageAssetIds) agg.images.push(...flatMediaArr(params.imageAssetIds));
  if (params.videoAssetIds) agg.videos.push(...flatMediaArr(params.videoAssetIds));
  if (params.audioAssetIds) agg.audios.push(...flatMediaArr(params.audioAssetIds));
  // media_ref 的 role 是 images/videos/audios，输出键名统一为 *AssetIds（与 ref2va 调试路由既有返回值一致）
  const dedupe = (a) => [...new Set(a)];
  return {
    imageAssetIds: dedupe(agg.images),
    videoAssetIds: dedupe(agg.videos),
    audioAssetIds: dedupe(agg.audios),
  };
}

/**
 * applyPresetParams：预设基座 + 运行时显式值覆盖。键按注册表过滤 + 归一 snake_case。
 * @returns {object} 合并后的 params
 */
// 'W*H' / 'WxH' / 档位串 → {width, height}（懒加载 comfyuiClient 防循环依赖），解析失败返回 null
function resolutionFields(v) {
  if (v === undefined || v === null || v === '') return null;
  try { return require('./comfyuiClient').deriveResolutionFields(v) || null; } catch { return null; }
}

// 存量兼容：旧参数面仍传 resolution（'W*H' 或档位串）而缺宽高时，派生 width/height 补齐
function migrateResolution(out) {
  if (out.width !== undefined && out.height !== undefined) return;
  const d = resolutionFields(out.resolution);
  if (d) { if (out.width === undefined) out.width = d.width; if (out.height === undefined) out.height = d.height; }
}

function applyPresetParams(capKey, runtime = {}, preset = {}) {
  const known = new Set(paramsOf(capKey).map((p) => p.key));
  const base = {};
  for (const [k, v] of Object.entries(preset || {})) {
    const ck = canonicalKey(k);
    if (v === undefined || v === null || v === '') continue;
    if (ck === 'resolution') {
      // 注册表已无 resolution 参数：旧预设里的 resolution 直接派生成宽高
      const d = resolutionFields(v);
      if (d) { if (base.width === undefined) base.width = d.width; if (base.height === undefined) base.height = d.height; }
      continue;
    }
    if (known.has(ck)) base[ck] = v;
  }
  const run = canonicalizeParams(runtime);
  for (const [k, v] of Object.entries(run)) if (v !== undefined && v !== null && v !== '') base[k] = v;
  migrateResolution(base);
  return base;
}

// ─────────────────────────────────────────────────────────────
// getRegistry：DEFAULT + settings 定制层 合并，输出前端消费的完整注册表
// ─────────────────────────────────────────────────────────────
function mergeCapabilities(stored) {
  let arr = [];
  try { arr = stored ? JSON.parse(stored) : []; } catch { arr = []; }
  const byKey = new Map(arr.filter((c) => c && typeof c === 'object' && c.key).map((c) => [c.key, c]));
  const merged = CAPABILITIES.map((d) => ({ ...d, builtin: true, ...(byKey.get(d.key) || {}) }));
  for (const c of arr) {
    if (c && typeof c === 'object' && c.key && !CAPABILITIES.some((d) => d.key === c.key)) {
      merged.push({ ...c, builtin: false, debuggable: false, workflow_scenario: false, params: [], output_type: OUTPUT_TYPES.includes(c.output_type) ? c.output_type : 'image' });
    }
  }
  merged.sort((a, b) => (a.order || 0) - (b.order || 0));
  return merged;
}

function parseStored(key, fallback) {
  const settingsService = require('./settingsService');
  const raw = settingsService.get(key, '');
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
}

/**
 * 读取合并后的注册表。
 * @returns {{capabilities: Array, aliases: object}}
 */
/**
 * 规则合并视图（scenario-rules GET 与 getRegistry 共用唯一实现）：
 * 存量快照带当前 RULES_SNAPSHOT_V 版本号才参与定制（name/required/optional），否则回退注册表派生——
 * 保证向导/规则编辑拿到的必填/选填清单永远来自最新场景参数注册表。
 */
function effectiveRules() {
  const stored = parseStored('scenario_rules', {});
  const rules = {};
  for (const c of mergeCapabilities(settingsGet('capabilities'))) {
    const r = ruleFromStored(c.key, stored);
    if (r) rules[c.key] = r;
  }
  return rules;
}

function getRegistry() {
  const caps = mergeCapabilities(settingsGet('capabilities'));
  const rules = effectiveRules();
  const storedLabels = parseStored('param_labels', {});
  const labels = { ...DEFAULT_LABELS, ...storedLabels };
  const capabilities = caps.map((c) => {
    const rule = rules[c.key] || null;
    const custom = !PARAMS[c.key]; // 纯自定义能力
    let params = paramsOf(c.key).map((p) => {
      const isRequired = p.required || !!rule?.required?.includes(p.key);
      return { ...p, required: isRequired, label: labels[p.key] || p.label };
    });
    // 规则表里声明的、但没在参数规格里的键（向导 legacy 或用户自加）→ 追加为 custom 参数
    if (rule) {
      const known = new Set(params.map((p) => p.key));
      for (const key of [...(rule.required || []), ...(rule.optional || [])]) {
        if (known.has(key)) continue;
        params.push({ key, label: labels[key] || key, type: 'text', scope: ['wizard'], custom: true, required: (rule.required || []).includes(key) });
      }
    }
    return { ...c, params, required: rule ? (rule.required || []) : undefined, optional: rule ? (rule.optional || []) : undefined };
  });
  return { capabilities, aliases: LEGACY_ALIASES };
}

// 轻量读取 settings（避免顶层 require 循环依赖）
let _settings;
function settingsGet(key) {
  if (!_settings) _settings = require('./settingsService');
  return _settings.get(key, '');
}

// 能力元信息列表（不含 params）——供 /api/api-configs/capabilities 老消费方使用
function capabilityMetas() {
  return mergeCapabilities(settingsGet('capabilities'));
}

module.exports = {
  // 数据
  CAPABILITIES,
  OUTPUT_TYPES,
  PARAMS,
  VENDOR_AFFINITY,
  LEGACY_ALIASES,
  DEFAULT_RULES,
  DEFAULT_LABELS,
  RULES_SNAPSHOT_V,
  MOCK_PROMPTS,
  // 工具
  canonicalKey,
  paramsOf,
  capabilityByKey,
  resolveSeed,
  canonicalizeParams,
  buildInjectableParams,
  normalizeMapping,
  mediaAggregate,
  applyPresetParams,
  computeIgnored,
  providerOf,
  vendorConsumes,
  getRegistry,
  capabilityMetas,
  effectiveRules,
  resolutionFields,
};
