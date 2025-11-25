const ScenarioAdapter = require('./ScenarioAdapter');

/**
 * 图生视频场景适配器
 * 通过参考图片和文本生成视频动画
 * 
 * 输入格式: { imageUrl: string, prompt?: string, duration?: number }
 * 输出格式: { videoUrl: string, sourceImageUrl?: string }
 */
class Image2VideoScenario extends ScenarioAdapter {
  constructor() {
    super();
    this.scenarioType = 'image2video';
    this.requiredInputFields = ['imageUrl'];
  }

  /**
   * 转换输入为API格式
   */
  transformInput(input) {
    const {
      imageUrl,
      prompt = '生成一个自然的动画效果',
      duration = 5,
      motionStrength = 0.7,
      seed
    } = input;

    // 验证图片URL
    if (!this._isValidUrl(imageUrl)) {
      throw new Error('无效的图片URL');
    }

    if (duration < 1 || duration > 60) {
      throw new Error('视频时长必须在1-60秒之间');
    }

    const transformed = {
      imageUrl: imageUrl,
      prompt: prompt,
      duration: duration,
      motionStrength: motionStrength,
      type: 'image2video'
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

    let videoUrl;
    if (response.data?.videoUrl) {
      videoUrl = response.data.videoUrl;
    } else if (response.data?.url) {
      videoUrl = response.data.url;
    } else if (typeof response.data === 'string') {
      videoUrl = response.data;
    } else {
      throw new Error('无法从响应中提取视频URL');
    }

    return {
      videoUrl: videoUrl,
      sourceImageUrl: this.lastInput?.imageUrl,
      duration: this.lastInput?.duration || 5,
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
          label: '参考图片',
          type: 'url',
          required: true,
          placeholder: '输入参考图片URL或上传图片'
        },
        {
          name: 'prompt',
          label: '动画描述',
          type: 'textarea',
          required: false,
          placeholder: '描述你想要的动画效果或镜头运动'
        },
        {
          name: 'duration',
          label: '视频时长（秒）',
          type: 'number',
          required: false,
          min: 1,
          max: 60,
          default: 5
        },
        {
          name: 'motionStrength',
          label: '运动强度',
          type: 'slider',
          required: false,
          min: 0,
          max: 1,
          step: 0.1,
          default: 0.7,
          description: '值越大运动效果越明显'
        },
        {
          name: 'seed',
          label: '随机种子',
          type: 'number',
          required: false,
          min: 0,
          max: 4294967295,
          placeholder: '为了重新生成的视频，输入相同的种子值（不填字段时为随机）'
        }
      ]
    };
  }
}

module.exports = Image2VideoScenario;
