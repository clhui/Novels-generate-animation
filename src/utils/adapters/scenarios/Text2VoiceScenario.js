const ScenarioAdapter = require('./ScenarioAdapter');

/**
 * 文生语音场景适配器
 * 将文本转换为语音
 * 
 * 输入格式: { text: string, voice?: string, speed?: number, pitch?: number }
 * 输出格式: { audioUrl: string, duration?: number, voice?: string }
 */
class Text2VoiceScenario extends ScenarioAdapter {
  constructor() {
    super();
    this.scenarioType = 'text2voice';
    this.requiredInputFields = ['text'];
    
    // 支持的音色
    this.voiceOptions = [
      { value: 'jiajia', label: '佳佳 (女性)' },
      { value: 'jiaming', label: '佳鸣 (男性)' },
      { value: 'jiajing', label: '佳晶 (女性)' },
      { value: 'jeevan', label: '吉云 (男性)' },
      { value: 'andrew', label: 'Andrew (男性英文)' },
      { value: 'amber', label: 'Amber (女性英文)' }
    ];
  }

  /**
   * 转换输入为API格式
   */
  transformInput(input) {
    const {
      text,
      voice = 'jiajia',
      speed = 1.0,
      pitch = 1.0,
      volume = 1.0,
      seed
    } = input;

    // 验证参数
    if (!text || text.trim().length === 0) {
      throw new Error('文本内容不能为空');
    }

    if (text.length > 5000) {
      throw new Error('文本长度不能超过5000个字符');
    }

    if (speed < 0.5 || speed > 2.0) {
      throw new Error('语速必须在0.5-2.0之间');
    }

    // 验证音色
    const validVoices = this.voiceOptions.map(v => v.value);
    if (!validVoices.includes(voice)) {
      throw new Error(`不支持的音色: ${voice}`);
    }

    const transformed = {
      text: text,
      voice: voice,
      speed: speed,
      pitch: pitch,
      volume: volume,
      type: 'text2voice'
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
      duration: estimatedDuration,
      voice: this.lastInput?.voice || 'jiajia',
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
   * 获取表单Schema
   */
  getFormSchema() {
    return {
      fields: [
        {
          name: 'text',
          label: '文本内容',
          type: 'textarea',
          required: true,
          placeholder: '输入需要转换为语音的文本（最多5000字符）'
        },
        {
          name: 'voice',
          label: '音色',
          type: 'select',
          required: false,
          options: this.voiceOptions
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

module.exports = Text2VoiceScenario;
