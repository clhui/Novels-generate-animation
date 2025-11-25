/**
 * 场景参数统一定义配置
 * 
 * 作用：
 * - 前后端共用的场景参数定义
 * - 防止前后端参数不同步
 * - 单一数据源原则，便于维护
 * 
 * 使用：
 * 后端: const paramConfig = require('../config/scenarioParams');
 * 前端: fetch('/api/scenario-params-config') 获取该配置
 */

const scenarioParams = {
  // ==================== 基础字段定义 ====================
  // 所有字段的通用配置
  fields: {
    // ---- 文本相关 ----
    prompt: {
      label: '正向提示词',
      type: 'textarea',
      required: true,
      maxLength: 500,
      placeholder: '描述想要生成的内容'
    },
    negative_prompt: {
      label: '反向提示词',
      type: 'textarea',
      required: false,
      maxLength: 500,
      placeholder: '描述不想要的内容'
    },
    text: {
      label: '文本内容',
      type: 'textarea',
      required: true,
      placeholder: '输入文本内容'
    },

    // ---- 图像相关 ----
    image_input: {
      label: '输入图像',
      type: 'file',
      required: true,
      accept: 'image/*',
      placeholder: '上传图像'
    },
    width: {
      label: '图片宽度',
      type: 'number',
      required: false,
      default: 1024,
      min: 512,
      max: 2048,
      step: 64
    },
    height: {
      label: '图片高度',
      type: 'number',
      required: false,
      default: 1024,
      min: 512,
      max: 2048,
      step: 64
    },
    style: {
      label: '图片风格',
      type: 'select',
      required: false,
      default: 'realistic',
      options: ['realistic', 'anime', 'oil_painting', 'watercolor', 'sketch', 'digital_art']
    },

    // ---- 视频相关 ----
    duration: {
      label: '时长（秒）',
      type: 'number',
      required: false,
      default: 5,
      min: 1,
      max: 60
    },
    fps: {
      label: '帧率（fps）',
      type: 'number',
      required: false,
      default: 24,
      min: 12,
      max: 60
    },
    resolution: {
      label: '分辨率',
      type: 'select',
      required: false,
      default: '720p',
      options: ['360p', '480p', '720p', '1080p']
    },
    strength: {
      label: '强度',
      type: 'slider',
      required: false,
      default: 0.5,
      min: 0,
      max: 1,
      step: 0.1
    },

    // ---- 音频相关 ----
    voice: {
      label: '语音',
      type: 'select',
      required: false,
      default: 'jiajia',
      options: ['jiajia', 'xiaofeng', 'xiaoxi', 'xiaoyun']
    },
    speed: {
      label: '语速',
      type: 'slider',
      required: false,
      default: 1.0,
      min: 0.5,
      max: 2.0,
      step: 0.1
    },
    language: {
      label: '语言',
      type: 'select',
      required: false,
      default: 'zh-CN',
      options: ['zh-CN', 'en-US', 'ja-JP']
    },

    // ---- 音乐相关 ----
    genre: {
      label: '音乐类型',
      type: 'select',
      required: false,
      default: 'ambient',
      options: ['ambient', 'classical', 'electronic', 'jazz', 'pop', 'rock']
    },
    mood: {
      label: '音乐气氛',
      type: 'select',
      required: false,
      default: 'calm',
      options: ['calm', 'energetic', 'sad', 'happy', 'mysterious']
    },
    hasLyrics: {
      label: '包含歌词',
      type: 'checkbox',
      required: false,
      default: false
    },
    hasSinging: {
      label: '包含唱歌',
      type: 'checkbox',
      required: false,
      default: false
    },

    // ---- 音效相关 ----
    intensity: {
      label: '强度',
      type: 'slider',
      required: false,
      default: 1.0,
      min: 0.1,
      max: 2.0,
      step: 0.1
    },

    // ---- 采样器相关 ----
    sampler: {
      label: '采样器',
      type: 'select',
      required: false,
      default: 'DPM++ 2M Karras',
      options: ['DPM++ 2M Karras', 'Euler', 'LCM', 'DDIM']
    },
    checkpoint_loader: {
      label: '模型加载器',
      type: 'select',
      required: false,
      default: 'default',
      options: ['default', 'custom']
    },
    image_output: {
      label: '输出配置',
      type: 'text',
      required: false,
      default: 'PNG'
    },

    // ---- 语音克隆相关 ----
    audioUrl: {
      label: '样例音频',
      type: 'file',
      required: false,
      accept: 'audio/*',
      placeholder: '上传样例音频'
    },
    similarity: {
      label: '相似度',
      type: 'slider',
      required: false,
      default: 0.8,
      min: 0,
      max: 1,
      step: 0.1
    },

    // ---- 通用参数 ----
    seed: {
      label: '随机种子',
      type: 'number',
      required: false,
      min: 0,
      max: 4294967295,
      placeholder: '为了重复生成，输入相同的种子值（不填时为随机）'
    }
  },

  // ==================== 场景参数配置 ====================
  // 定义每个场景包含哪些参数
  scenarios: {
    text2text: {
      name: '文生文',
      description: '文本生成和处理',
      icon: '📝',
      required: ['text'],
      optional: ['seed']
    },

    text2image: {
      name: '文生图',
      description: '根据文本描述生成图片',
      icon: '🖼️',
      required: ['prompt', 'negative_prompt'],
      optional: ['style', 'width', 'height', 'sampler', 'checkpoint_loader', 'image_output', 'seed']
    },

    image2image: {
      name: '图变图',
      description: '基于输入图像的变换',
      icon: '🎨',
      required: ['prompt', 'negative_prompt', 'image_input'],
      optional: ['strength', 'sampler', 'checkpoint_loader', 'image_output', 'seed']
    },

    text2video: {
      name: '文生视频',
      description: '根据文本描述生成视频',
      icon: '🎬',
      required: ['prompt', 'negative_prompt'],
      optional: ['duration', 'fps', 'resolution', 'sampler', 'checkpoint_loader', 'seed']
    },

    image2video: {
      name: '图变视频',
      description: '基于输入图像生成视频',
      icon: '📹',
      required: ['prompt', 'negative_prompt', 'image_input'],
      optional: ['duration', 'fps', 'resolution', 'strength', 'sampler', 'checkpoint_loader', 'seed']
    },

    text2voice: {
      name: '文生语音',
      description: '根据文本生成语音',
      icon: '🎤',
      required: ['text'],
      optional: ['voice', 'speed', 'language', 'seed']
    },

    text2music: {
      name: '文生音乐',
      description: '根据文本描述生成音乐',
      icon: '🎵',
      required: ['prompt'],
      optional: ['duration', 'genre', 'mood', 'hasLyrics', 'hasSinging', 'language', 'seed']
    },

    text2sound: {
      name: '文生音效',
      description: '根据文本描述生成音效',
      icon: '🔊',
      required: ['prompt'],
      optional: ['duration', 'intensity', 'genre', 'seed']
    },

    voice_clone: {
      name: '语音克隆',
      description: '克隆语音风格生成新语音',
      icon: '🎙️',
      required: ['audioUrl', 'text'],
      optional: ['similarity', 'speed', 'language', 'seed']
    },

    lip2video: {
      name: '对口型',
      description: '根据音频和人物图像生成对口型视频',
      icon: '🗣️',
      required: ['prompt', 'image_input', 'audioUrl'],
      optional: ['duration', 'fps', 'resolution', 'strength', 'sampler', 'checkpoint_loader', 'seed']
    }
  }
};

/**
 * 获取指定场景的参数配置
 * @param {string} scenarioType - 场景类型
 * @returns {Object} 场景参数配置
 */
function getScenarioConfig(scenarioType) {
  return scenarioParams.scenarios[scenarioType];
}

/**
 * 获取指定场景的所有参数（包括必填和可选）
 * @param {string} scenarioType - 场景类型
 * @returns {Object} 包含所有参数的对象数组
 */
function getScenarioParams(scenarioType) {
  const config = getScenarioConfig(scenarioType);
  if (!config) return null;

  const params = [];
  const allFields = [...(config.required || []), ...(config.optional || [])];

  for (const fieldName of allFields) {
    const fieldConfig = scenarioParams.fields[fieldName];
    if (fieldConfig) {
      params.push({
        name: fieldName,
        ...fieldConfig,
        required: config.required?.includes(fieldName) || false
      });
    }
  }

  return params;
}

/**
 * 获取所有场景的摘要（用于前端场景选择）
 * @returns {Array} 场景列表
 */
function getAllScenarios() {
  return Object.entries(scenarioParams.scenarios).map(([id, config]) => ({
    id,
    ...config
  }));
}

/**
 * 获取场景的参数规则（兼容前端的scenarioParamRules格式）
 * @returns {Object} 参数规则对象
 */
function getParamRules() {
  const rules = {};

  for (const [scenarioId, config] of Object.entries(scenarioParams.scenarios)) {
    rules[scenarioId] = {
      name: config.name,
      required: config.required || [],
      optional: config.optional || [],
      defaults: [] // 预留用于默认值
    };
  }

  return rules;
}

/**
 * 获取参数标签映射（兼容前端的parameterLabels格式）
 * @returns {Object} 参数标签映射
 */
function getParameterLabels() {
  const labels = {};

  for (const [fieldName, fieldConfig] of Object.entries(scenarioParams.fields)) {
    labels[fieldName] = fieldConfig.label;
  }

  return labels;
}

module.exports = {
  scenarioParams,
  getScenarioConfig,
  getScenarioParams,
  getAllScenarios,
  getParamRules,
  getParameterLabels
};
