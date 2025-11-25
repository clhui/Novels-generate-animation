const ScenarioAdapter = require('./ScenarioAdapter');

/**
 * 语音克隆场景适配器
 * 使用样例音频克隆声音并朗读新的文本
 * 
 * 输入格式: { audioUrl: string, text: string, similarity?: number, language?: string, speed?: number }
 * 输出格式: { audioUrl: string, originalAudioUrl?: string, duration?: number, language?: string }
 */
class VoiceCloneScenario extends ScenarioAdapter {
  constructor() {
    super();
    this.scenarioType = 'voice2voice';
    this.requiredInputFields = ['audioUrl', 'text'];
    
    // 支持的语言
    this.languageOptions = [
      { value: 'zh-CN', label: '中文（简体）' },
      { value: 'zh-TW', label: '中文（繁体）' },
      { value: 'en-US', label: '英语（美式）' },
      { value: 'en-GB', label: '英语（英式）' },
      { value: 'ja-JP', label: '日语' },
      { value: 'ko-KR', label: '韩语' },
      { value: 'es-ES', label: '西班牙语' },
      { value: 'fr-FR', label: '法语' },
      { value: 'de-DE', label: '德语' }
    ];
  }

  /**
   * 验证输入参数
   */
  validateInput(input) {
    const errors = [];

    // 验证必填字段
    if (!input.audioUrl || typeof input.audioUrl !== 'string') {
      errors.push('audioUrl（样例音频URL）是必填的且必须是字符串');
    } else if (!this._isValidUrl(input.audioUrl)) {
      errors.push('audioUrl 必须是有效的URL格式');
    }

    if (!input.text || typeof input.text !== 'string') {
      errors.push('text（要克隆的文本）是必填的且必须是字符串');
    } else if (input.text.trim().length === 0) {
      errors.push('文本内容不能为空');
    } else if (input.text.length > 5000) {
      errors.push('文本长度不能超过5000个字符');
    }

    // 验证可选参数
    if (input.similarity !== undefined) {
      if (typeof input.similarity !== 'number' || input.similarity < 0 || input.similarity > 1) {
        errors.push('similarity（相似度）必须是0-1之间的数字');
      }
    }

    if (input.speed !== undefined) {
      if (typeof input.speed !== 'number' || input.speed < 0.5 || input.speed > 2.0) {
        errors.push('语速必须在0.5-2.0之间');
      }
    }

    if (input.language !== undefined) {
      const validLanguages = this.languageOptions.map(l => l.value);
      if (!validLanguages.includes(input.language)) {
        errors.push(`不支持的语言: ${input.language}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined
    };
  }

  /**
   * 转换输入为API格式
   */
  transformInput(input) {
    const {
      audioUrl,
      text,
      similarity = 0.8,
      language = 'zh-CN',
      speed = 1.0,
      pitch = 1.0,
      volume = 1.0,
      seed
    } = input;

    // 验证输入
    const validation = this.validateInput(input);
    if (!validation.valid) {
      throw new Error(`输入验证失败: ${validation.errors.join(', ')}`);
    }

    const transformed = {
      audioUrl: audioUrl,
      text: text,
      similarity: similarity,
      language: language,
      speed: speed,
      pitch: pitch,
      volume: volume,
      type: 'voice2voice'
    };

    // 种子可选，仅在提供时添加
    if (seed !== undefined && seed !== null) {
      transformed.seed = parseInt(seed);
    }

    return transformed;
  }

  /**
   * 转换API响应为场景输出
   */
  transformOutput(response) {
    if (!response || !response.success) {
      throw new Error('API响应失败');
    }

    let audioUrl;
    if (response.data?.audioUrl) {
      audioUrl = response.data.audioUrl;
    } else if (response.data?.url) {
      audioUrl = response.data.url;
    } else if (typeof response.data === 'string') {
      audioUrl = response.data;
    } else {
      throw new Error('无法从响应中提取音频URL');
    }

    // 计算大致时长（假设平均语速）
    const charCount = this.lastInput?.text?.length || 0;
    const estimatedDuration = Math.ceil(charCount / 20 / (this.lastInput?.speed || 1));

    return {
      audioUrl: audioUrl,
      originalAudioUrl: this.lastInput?.audioUrl,
      duration: estimatedDuration,
      language: this.lastInput?.language || 'zh-CN',
      similarity: this.lastInput?.similarity || 0.8,
      speed: this.lastInput?.speed || 1.0,
      processingTime: response.processingTime
    };
  }

  /**
   * 处理请求（保存输入）
   */
  async processRequest(input, apiAdapter) {
    this.lastInput = input;
    return super.processRequest(input, apiAdapter);
  }

  /**
   * 验证URL格式
   */
  _isValidUrl(url) {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 获取表单Schema
   */
  getFormSchema() {
    return {
      fields: [
        {
          name: 'audioUrl',
          label: '样例音频',
          type: 'url',
          required: true,
          placeholder: '输入样例音频URL或上传音频文件',
          description: '用于提取声音特征的样例音频，建议3-30秒'
        },
        {
          name: 'text',
          label: '要克隆的文本',
          type: 'textarea',
          required: true,
          placeholder: '输入要朗读的文本内容（最多5000字符）',
          description: '使用样例音频的声音特征来朗读此文本'
        },
        {
          name: 'similarity',
          label: '声音相似度',
          type: 'slider',
          required: false,
          min: 0,
          max: 1,
          step: 0.1,
          default: 0.8,
          description: '值越大越接近原声（0.0-1.0）'
        },
        {
          name: 'language',
          label: '语言',
          type: 'select',
          required: false,
          options: this.languageOptions,
          default: 'zh-CN'
        },
        {
          name: 'speed',
          label: '语速',
          type: 'slider',
          required: false,
          min: 0.5,
          max: 2.0,
          step: 0.1,
          default: 1.0,
          description: '0.5-2.0倍速'
        },
        {
          name: 'pitch',
          label: '音调',
          type: 'slider',
          required: false,
          min: 0.5,
          max: 2.0,
          step: 0.1,
          default: 1.0,
          description: '调整音调高低'
        },
        {
          name: 'volume',
          label: '音量',
          type: 'slider',
          required: false,
          min: 0.1,
          max: 2.0,
          step: 0.1,
          default: 1.0,
          description: '调整音量大小'
        },
        {
          name: 'seed',
          label: '随机种子',
          type: 'number',
          required: false,
          min: 0,
          max: 4294967295,
          placeholder: '为了重新生成的语音，输入相同的种子值（不填字段时为随机）'
        }
      ]
    };
  }
}

module.exports = VoiceCloneScenario;
