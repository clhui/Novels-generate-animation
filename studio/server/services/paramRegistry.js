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
// ─────────────────────────────────────────────────────────────
const CAPABILITIES = [
  { key: 'text2text', label: '文生文', desc: '分析 / 改编 / 剧情文案', icon: 'robot', emoji: '💬', order: 1, debuggable: true, workflow_scenario: false },
  { key: 'text2image', label: '文生图', desc: '立绘 / 场景 / 分镜画面', icon: 'picture', emoji: '🖼️', order: 2, debuggable: true, workflow_scenario: true },
  { key: 'image2image', label: '图生图', desc: '参考图生成/编辑图片', icon: 'edit', emoji: '🎨', order: 3, debuggable: true, workflow_scenario: true },
  { key: 'text2video', label: '文生视频', desc: '文本直接生成视频', icon: 'video', emoji: '🎬', order: 4, debuggable: true, workflow_scenario: true },
  { key: 'image2video', label: '图生视频', desc: '静态图生成动态视频', icon: 'play', emoji: '🎞️', order: 5, debuggable: true, workflow_scenario: true },
  { key: 'ref2va', label: '参考生视频', desc: '参考图/视频/音频生成带音频视频', icon: 'film', emoji: '🎥', order: 6, debuggable: true, workflow_scenario: true, media_output: { images: 'imageAssetIds', videos: 'videoAssetIds', audios: 'audioAssetIds' } },
  { key: 'text2voice', label: '语音合成', desc: '对白配音（TTS）', icon: 'audio', emoji: '🗣️', order: 7, debuggable: true, workflow_scenario: false },
  { key: 'text2music', label: '音乐生成', desc: '背景音乐 / 旋律', icon: 'music', emoji: '🎵', order: 8, debuggable: true, workflow_scenario: true },
  { key: 'voiceClone', label: '声音克隆', desc: '克隆音色', icon: 'audio', emoji: '🧬', order: 9, debuggable: false, workflow_scenario: false },
  { key: 'text2sound', label: '音效生成', desc: '音效 / 环境音', icon: 'audio', emoji: '🔉', order: 10, debuggable: false, workflow_scenario: false },
  { key: 'lip2video', label: '对口型', desc: '音频驱动嘴型', icon: 'video', emoji: '👄', order: 11, debuggable: false, workflow_scenario: false },
];

// ─────────────────────────────────────────────────────────────
// 每能力参数规格（snake_case 规范键）。scope: 'debug'|'workbench'|'wizard'
// ─────────────────────────────────────────────────────────────
const RESOLUTIONS_IMG = ['1024*1024', '960*544', '544*960', '832*1216', '512*512', '1K', '2K'];
const RESOLUTIONS_VID = ['1280*720', '720P', '1080P'];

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
    P('resolution', 'enum', { label: '分辨率', enum_values: [...RESOLUTIONS_IMG, ...RESOLUTIONS_VID], default: '1024*1024', scope: ['debug', 'workbench', 'wizard'], group: 'basic', vendor_note: 'agnes/dashscope 用 size（1K/2K 档位）' }),
    P('megapixels', 'number', { label: '兆像素', min: 0.1, max: 2, step: 0.1, scope: ['debug', 'workbench'], group: 'advanced', runparam: true }),
    P('steps', 'number', { label: '采样步数', min: 1, max: 60, default: 24, scope: ['debug', 'workbench', 'wizard'], group: 'basic' }),
    P('cfg', 'number', { label: 'CFG', min: 1, max: 20, step: 0.5, default: 6.5, scope: ['debug', 'workbench', 'wizard'], group: 'basic' }),
    P('seed', 'number', { label: '随机种子', min: 0, max: 2147483647, scope: ['debug', 'workbench', 'wizard'], group: 'advanced' }),
    P('n', 'number', { label: '生成数量', min: 1, max: 4, default: 1, scope: ['debug'], group: 'advanced', vendor_note: '仅 dashscope' }),
    P('ratio', 'text', { label: '宽高比', scope: ['debug'], group: 'advanced', vendor_note: '仅 agnes' }),
  ],
  image2image: [
    P('prompt', 'textarea', { label: '正向提示词', required: true, scope: ['debug', 'wizard'], group: 'basic' }),
    P('negative_prompt', 'textarea', { label: '反向提示词', default: '', scope: ['debug', 'wizard'], group: 'advanced' }),
    P('image_input', 'media_ref', { label: '输入图像', media: 'image', role: 'images', required: true, scope: ['debug', 'wizard'], group: 'basic', maxCount: 8, aliasOf: ['refImages', 'images'] }),
    P('resolution', 'enum', { label: '分辨率', enum_values: [...RESOLUTIONS_IMG, ...RESOLUTIONS_VID], default: '1K', scope: ['debug', 'wizard'], group: 'basic' }),
    P('megapixels', 'number', { label: '兆像素', min: 0.1, max: 2, step: 0.1, scope: ['debug'], group: 'advanced', runparam: true }),
    P('steps', 'number', { label: '采样步数', min: 1, max: 60, default: 24, scope: ['debug', 'wizard'], group: 'basic' }),
    P('cfg', 'number', { label: 'CFG', min: 1, max: 20, step: 0.5, default: 6.5, scope: ['debug', 'wizard'], group: 'basic' }),
    P('seed', 'number', { label: '随机种子', min: 0, max: 2147483647, scope: ['debug', 'wizard'], group: 'advanced' }),
    P('strength', 'number', { label: '重绘强度', min: 0, max: 1, step: 0.05, scope: ['wizard'], group: 'advanced' }),
  ],
  text2video: [
    P('prompt', 'textarea', { label: '正向提示词', required: true, scope: ['debug'], group: 'basic' }),
    P('negative_prompt', 'textarea', { label: '反向提示词', default: '', scope: ['debug', 'wizard'], group: 'advanced' }),
    P('duration', 'number', { label: '时长（秒）', min: 2, max: 15, default: 5, scope: ['debug', 'wizard'], group: 'basic' }),
    P('resolution', 'enum', { label: '分辨率', enum_values: RESOLUTIONS_VID, default: '1280*720', scope: ['debug', 'wizard'], group: 'basic' }),
    P('aspect_ratio', 'enum', { label: '宽高比', enum_values: ['16:9', '9:16', '1:1'], default: '16:9', scope: ['debug'], group: 'basic', vendor_note: '仅 agnes' }),
    P('steps', 'number', { label: '采样步数', min: 1, max: 60, scope: ['debug', 'wizard'], group: 'advanced' }),
    P('cfg', 'number', { label: 'CFG', min: 1, max: 20, step: 0.5, scope: ['debug', 'wizard'], group: 'advanced' }),
    P('seed', 'number', { label: '随机种子', min: 0, max: 2147483647, scope: ['debug', 'wizard'], group: 'advanced' }),
    P('megapixels', 'number', { label: '兆像素', min: 0.1, max: 2, step: 0.1, scope: ['debug'], group: 'advanced', runparam: true }),
  ],
  image2video: [
    P('prompt', 'textarea', { label: '正向提示词', required: true, scope: ['debug'], group: 'basic' }),
    P('negative_prompt', 'textarea', { label: '反向提示词', default: '', scope: ['debug', 'wizard'], group: 'advanced' }),
    P('image_input', 'media_ref', { label: '输入图像', media: 'image', role: 'images', required: true, scope: ['debug', 'wizard'], group: 'basic', maxCount: 3, aliasOf: ['refImages', 'images'] }),
    P('reference_video', 'media_ref', { label: '参考视频', media: 'video', role: 'videos', scope: ['debug', 'wizard'], group: 'advanced', maxCount: 1 }),
    P('duration', 'number', { label: '时长（秒）', min: 2, max: 15, default: 5, scope: ['debug', 'wizard'], group: 'basic' }),
    P('resolution', 'enum', { label: '分辨率', enum_values: RESOLUTIONS_VID, default: '720P', scope: ['debug', 'wizard'], group: 'basic' }),
    P('aspect_ratio', 'enum', { label: '宽高比', enum_values: ['16:9', '9:16', '1:1'], default: '16:9', scope: ['debug'], group: 'basic', vendor_note: '仅 agnes' }),
    P('steps', 'number', { label: '采样步数', min: 1, max: 60, scope: ['debug', 'wizard'], group: 'advanced' }),
    P('cfg', 'number', { label: 'CFG', min: 1, max: 20, step: 0.5, scope: ['debug', 'wizard'], group: 'advanced' }),
    P('seed', 'number', { label: '随机种子', min: 0, max: 2147483647, scope: ['debug', 'wizard'], group: 'advanced' }),
    P('megapixels', 'number', { label: '兆像素', min: 0.1, max: 2, step: 0.1, scope: ['debug'], group: 'advanced', runparam: true }),
  ],
  ref2va: [
    P('prompt', 'textarea', { label: '正向提示词', required: true, scope: ['debug', 'wizard'], group: 'basic' }),
    P('negative_prompt', 'textarea', { label: '反向提示词', default: '', scope: ['debug', 'wizard'], group: 'advanced' }),
    P('resolution', 'enum', { label: '分辨率', enum_values: RESOLUTIONS_VID, default: '1280*720', required: true, scope: ['debug', 'wizard'], group: 'basic' }),
    P('duration', 'number', { label: '时长（秒）', min: 2, max: 15, scope: ['debug', 'wizard'], group: 'basic' }),
    P('steps', 'number', { label: '采样步数', min: 1, max: 60, default: 20, scope: ['debug', 'wizard'], group: 'basic' }),
    P('cfg', 'number', { label: 'CFG', min: 1, max: 20, step: 0.5, scope: ['debug', 'wizard'], group: 'advanced' }),
    P('seed', 'number', { label: '随机种子', min: 0, max: 2147483647, scope: ['debug', 'wizard'], group: 'advanced' }),
    P('megapixels', 'number', { label: '兆像素', min: 0.1, max: 2, step: 0.1, scope: ['debug'], group: 'advanced', runparam: true }),
    ...mediaSlots('image_input', { role: 'images', count: 9, requiredSlots: [1], labelBase: '输入图像' }),
    ...mediaSlots('reference_video', { role: 'videos', count: 3, labelBase: '参考视频' }),
    ...mediaSlots('audio', { role: 'audios', count: 3, labelBase: '音频' }),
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
  voiceClone: [
    P('audio', 'media_ref', { label: '参考音频', media: 'audio', role: 'audios', required: true, scope: ['wizard'], group: 'basic' }),
    P('text', 'textarea', { label: '克隆文本', required: true, scope: ['wizard'], group: 'basic' }),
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
// 场景规则（向导/规则编辑 UI 的 required/optional）。与 paramRegistry 同文件，防止两 API 漂移。
// ─────────────────────────────────────────────────────────────
const DEFAULT_RULES = {
  text2image: { name: '文生图', required: ['prompt', 'negative_prompt'], optional: ['style', 'width', 'height', 'sampler', 'checkpoint_loader', 'seed'] },
  image2image: { name: '图生图', required: ['prompt', 'negative_prompt', 'image_input'], optional: ['strength', 'sampler', 'checkpoint_loader', 'seed'] },
  text2video: { name: '文生视频', required: ['prompt', 'negative_prompt'], optional: ['duration', 'fps', 'resolution', 'sampler', 'seed'] },
  image2video: { name: '图生视频', required: ['prompt', 'negative_prompt', 'image_input'], optional: ['duration', 'fps', 'resolution', 'strength', 'sampler', 'seed'] },
  text2voice: { name: '文生语音', required: ['text'], optional: ['voice', 'speed', 'language', 'seed'] },
  text2music: { name: '文生音乐', required: ['prompt'], optional: ['duration', 'genre', 'mood', 'seed'] },
  text2sound: { name: '文生音效', required: ['prompt'], optional: ['duration', 'intensity', 'genre', 'seed'] },
  lip2video: { name: '对口型', required: ['image', 'audio'], optional: ['prompt', 'duration', 'strength', 'fps', 'inference_steps', 'seed'] },
  ref2va: { name: '参考生视频', required: ['prompt', 'resolution', 'image_input', 'image_input_2'], optional: ['duration', 'steps', 'image_input_3', 'image_input_4', 'image_input_5', 'image_input_6', 'image_input_7', 'image_input_8', 'image_input_9', 'reference_video', 'reference_video_2', 'reference_video_3', 'audio', 'audio_2', 'audio_3'] },
};

// 默认参数标签（含 paramRegistry 各参数的中文名 + 规则表里仅向导使用的 legacy 参数名）
const DEFAULT_LABELS = {
  prompt: '正向提示词', negative_prompt: '反向提示词', text: '文本内容', system: '系统提示词', user: '用户输入',
  image_input: '输入图像', image: '图像', audio: '音频', audio_2: '音频2', audio_3: '音频3',
  image_input_2: '输入图像2', image_input_3: '输入图像3', image_input_4: '输入图像4', image_input_5: '输入图像5',
  image_input_6: '输入图像6', image_input_7: '输入图像7', image_input_8: '输入图像8', image_input_9: '输入图像9',
  reference_video: '参考视频', reference_video_2: '参考视频2', reference_video_3: '参考视频3',
  resolution: '分辨率', size: '尺寸', width: '图片宽度', height: '图片高度', megapixels: '兆像素', duration: '时长（秒）',
  steps: '采样步数', cfg: 'CFG', seed: '随机种子', n: '生成数量', ratio: '宽高比', aspect_ratio: '宽高比', temperature: '温度', max_tokens: '最大token数',
  voice: '语音', voice_hint: '音色提示', speed: '语速', language: '语言', genre: '音乐类型', mood: '情绪', intensity: '强度',
  sampler: '采样器', checkpoint_loader: '模型加载器', strength: '强度', style: '图片风格', fps: '帧率', inference_steps: '推理步数',
};

// ─────────────────────────────────────────────────────────────
// 供应商亲和表：每能力×供应商 声明消费/忽略的参数。调试页据此报告「已忽略参数」。
// ─────────────────────────────────────────────────────────────
const VENDOR_AFFINITY = {
  text2image: {
    comfyui: { consumes: ['prompt', 'negative_prompt', 'resolution', 'megapixels', 'steps', 'cfg', 'seed'], note: '注入链 node_mapping > 启发式 > overrides' },
    agnes: { consumes: ['prompt', 'resolution', 'ratio', 'seed'], maps: { resolution: 'size' }, ignores: ['negative_prompt', 'steps', 'cfg', 'megapixels'] },
    dashscope: { consumes: ['prompt', 'negative_prompt', 'resolution', 'n', 'seed'], maps: { resolution: 'size' }, ignores: ['steps', 'cfg', 'megapixels', 'ratio'] },
    fallback: { note: '其他供应商回退文生图（ComfyUI/agnes/dashscope 之外）' },
  },
  image2image: {
    comfyui: { consumes: ['prompt', 'negative_prompt', 'image_input', 'resolution', 'megapixels', 'steps', 'cfg', 'seed'] },
    agnes: { consumes: ['prompt', 'image_input', 'resolution', 'ratio', 'seed'], ignores: ['steps', 'cfg', 'megapixels', 'negative_prompt'] },
    fallback: { note: '其他供应商回退文生图，image_input/steps/cfg 丢弃' },
  },
  text2video: {
    comfyui: { consumes: ['prompt', 'negative_prompt', 'resolution', 'megapixels', 'steps', 'cfg', 'duration', 'seed'] },
    agnes: { consumes: ['prompt', 'duration', 'resolution', 'aspect_ratio', 'seed'], maps: { resolution: 'size' }, ignores: ['steps', 'cfg', 'megapixels', 'negative_prompt'] },
    dashscope: { consumes: ['prompt', 'duration', 'resolution'], ignores: ['steps', 'cfg', 'seed', 'aspect_ratio', 'negative_prompt'] },
  },
  image2video: {
    comfyui: { consumes: ['prompt', 'negative_prompt', 'image_input', 'reference_video', 'resolution', 'megapixels', 'steps', 'cfg', 'duration', 'seed'] },
    agnes: { consumes: ['prompt', 'image_input', 'duration', 'resolution', 'aspect_ratio', 'seed'], ignores: ['steps', 'cfg', 'negative_prompt', 'reference_video'] },
    fallback: { note: '其他供应商回退文生视频，参考图/step 丢弃' },
  },
  ref2va: { comfyui: { consumes: ['prompt', 'negative_prompt', 'image_input*', 'reference_video*', 'audio*', 'resolution', 'duration', 'steps', 'cfg', 'seed', 'megapixels'], note: '唯一支持能力，其他供应商直接报错' } },
  text2voice: { openai: { consumes: ['text', 'voice'], ignores: ['voice_hint'] }, dashscope: { consumes: ['text', 'voice', 'voice_hint'] } },
  text2music: { comfyui: { consumes: ['prompt', 'duration', 'steps', 'cfg', 'seed'] } },
};

function providerOf(extra = {}, modelType = '') {
  if ((modelType || '').toLowerCase() === 'comfyui') return 'comfyui';
  if ((modelType || '').toLowerCase() === 'agnes') return 'agnes';
  if (String(extra?.api_style || '').toLowerCase() === 'anthropic' || String(modelType).toLowerCase() === 'anthropic') return 'openai';
  // dashscope 原生 / 阿里
  if (/aliyun|dashscope/i.test(String(extra?.endpoint || '')) || /dashscope/i.test(String(modelType))) return 'dashscope';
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
  return out;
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
function applyPresetParams(capKey, runtime = {}, preset = {}) {
  const known = new Set(paramsOf(capKey).map((p) => p.key));
  const base = {};
  for (const [k, v] of Object.entries(preset || {})) {
    const ck = canonicalKey(k);
    if (known.has(ck) && v !== undefined && v !== null && v !== '') base[ck] = v;
  }
  const run = canonicalizeParams(runtime);
  for (const [k, v] of Object.entries(run)) if (v !== undefined && v !== null && v !== '') base[k] = v;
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
      merged.push({ ...c, builtin: false, debuggable: false, workflow_scenario: false, params: [] });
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
function getRegistry() {
  const caps = mergeCapabilities(settingsGet('capabilities'));
  const storedRules = parseStored('scenario_rules', {});
  const storedLabels = parseStored('param_labels', {});
  const labels = { ...DEFAULT_LABELS, ...storedLabels };
  const capabilities = caps.map((c) => {
    const rule = storedRules[c.key] || DEFAULT_RULES[c.key] || null;
    const custom = !PARAMS[c.key]; // 纯自定义能力
    let params = paramsOf(c.key).map((p) => {
      const isRequired = !!DEFAULT_RULES[c.key]?.required?.includes(p.key) || p.required;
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
  PARAMS,
  VENDOR_AFFINITY,
  LEGACY_ALIASES,
  DEFAULT_RULES,
  DEFAULT_LABELS,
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
  getRegistry,
  capabilityMetas,
};
