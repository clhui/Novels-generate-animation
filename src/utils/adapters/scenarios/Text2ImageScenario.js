const ScenarioAdapter = require('./ScenarioAdapter');

/**
 * 文生图场景适配器
 * 将文本提示词转换为图片
 * 
 * 输入格式: { prompt: string, negativePrompt?: string, style?: string }
 * 输出格式: { imageUrl: string, width?: number, height?: number }
 */
class Text2ImageScenario extends ScenarioAdapter {
  constructor() {
    super();
    this.scenarioType = 'text2image';
    this.requiredInputFields = ['prompt'];
  }

  /**
   * 转换输入为API格式
   */
  transformInput(input) {
    const {
      prompt,
      negativePrompt = 'low quality, blurry, bad quality',
      style = 'realistic',
      width = 1024,
      height = 1024,
      seed
    } = input;

    const transformed = {
      prompt: prompt,
      negativePrompt: negativePrompt,
      style: style,
      width: width,
      height: height,
      type: 'text2image'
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

    // 处理不同格式的响应
    let imageUrl;
    if (response.data?.imageUrl) {
      imageUrl = response.data.imageUrl;
    } else if (response.data?.url) {
      imageUrl = response.data.url;
    } else if (response.content?.imageUrl) {
      imageUrl = response.content.imageUrl;
    } else if (typeof response.data === 'string') {
      imageUrl = response.data;
    } else {
      throw new Error('无法从响应中提取图片URL');
    }

    return {
      imageUrl: imageUrl,
      width: this.lastInput?.width || 1024,
      height: this.lastInput?.height || 1024,
      style: this.lastInput?.style || 'realistic',
      processingTime: response.processingTime,
      taskId: response.data?.taskId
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
          name: 'prompt',
          label: '图片描述',
          type: 'textarea',
          required: true,
          placeholder: '描述你想要生成的图片，越详细越好'
        },
        {
          name: 'negativePrompt',
          label: '反向提示词',
          type: 'textarea',
          required: false,
          placeholder: '描述你不想看到的元素'
        },
        {
          name: 'style',
          label: '风格',
          type: 'select',
          required: false,
          options: [
            { value: 'realistic', label: '🎭 现实风格' },
            { value: 'anime', label: '📺 动画风格' },
            { value: 'oil_painting', label: '🎨 油画风格' },
            { value: 'watercolor', label: '🌊 水彩风格' },
            { value: 'digital_art', label: '💻 数字艺术' },
            { value: 'cinematic', label: '🎬 电影质感' }
          ]
        },
        {
          name: 'width',
          label: '宽度',
          type: 'number',
          required: false,
          min: 512,
          max: 2048,
          step: 512,
          default: 1024
        },
        {
          name: 'height',
          label: '高度',
          type: 'number',
          required: false,
          min: 512,
          max: 2048,
          step: 512,
          default: 1024
        },
        {
          name: 'seed',
          label: '随机种子',
          type: 'number',
          required: false,
          min: 0,
          max: 4294967295,
          placeholder: '为了重新生成的图片，输入相同的种子值（不填字段时为随机）'
        }
      ]
    };
  }
}

module.exports = Text2ImageScenario;
