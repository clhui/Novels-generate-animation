const ScenarioAdapter = require('./ScenarioAdapter');

/**
 * 图生图场景适配器
 * 通过文本提示词修改或融合图片
 * 
 * 输入格式: { prompt: string, imageUrl: string, strength?: number }
 * 输出格式: { imageUrl: string, originalImageUrl?: string }
 */
class Image2ImageScenario extends ScenarioAdapter {
  constructor() {
    super();
    this.scenarioType = 'image2image';
    this.requiredInputFields = ['prompt', 'imageUrl'];
  }

  /**
   * 转换输入为API格式
   */
  transformInput(input) {
    const {
      prompt,
      imageUrl,
      strength = 0.75,
      negativePrompt = 'low quality, blurry',
      seed
    } = input;

    // 验证图片URL
    if (!this._isValidUrl(imageUrl)) {
      throw new Error('无效的图片URL');
    }

    const transformed = {
      prompt: prompt,
      imageUrl: imageUrl,
      strength: strength,
      negativePrompt: negativePrompt,
      type: 'image2image'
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

    let imageUrl;
    if (response.data?.imageUrl) {
      imageUrl = response.data.imageUrl;
    } else if (response.data?.url) {
      imageUrl = response.data.url;
    } else if (typeof response.data === 'string') {
      imageUrl = response.data;
    } else {
      throw new Error('无法从响应中提取图片URL');
    }

    return {
      imageUrl: imageUrl,
      originalImageUrl: this.lastInput?.imageUrl,
      strength: this.lastInput?.strength || 0.75,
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
          name: 'imageUrl',
          label: '原始图片',
          type: 'url',
          required: true,
          placeholder: '输入图片URL或上传图片'
        },
        {
          name: 'prompt',
          label: '修改描述',
          type: 'textarea',
          required: true,
          placeholder: '描述你想要如何修改这张图片'
        },
        {
          name: 'strength',
          label: '修改强度',
          type: 'slider',
          required: false,
          min: 0,
          max: 1,
          step: 0.1,
          default: 0.75,
          description: '值越大修改越明显'
        },
        {
          name: 'negativePrompt',
          label: '反向提示词',
          type: 'textarea',
          required: false,
          placeholder: '描述你不想看到的元素'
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

module.exports = Image2ImageScenario;
