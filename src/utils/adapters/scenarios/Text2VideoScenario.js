const ScenarioAdapter = require('./ScenarioAdapter');

/**
 * 文生视频场景适配器
 * 从文本描述生成视频
 * 
 * 输入格式: { prompt: string, duration?: number, fps?: number }
 * 输出格式: { videoUrl: string, duration?: number, format?: string }
 */
class Text2VideoScenario extends ScenarioAdapter {
  constructor() {
    super();
    this.scenarioType = 'text2video';
    this.requiredInputFields = ['prompt'];
  }

  /**
   * 转换输入为API格式
   */
  transformInput(input) {
    const {
      prompt,
      duration = 5,
      fps = 24,
      resolution = '720p',
      negativePrompt = 'low quality, blurry, shaking',
      seed
    } = input;

    // 验证参数
    if (duration < 1 || duration > 60) {
      throw new Error('视频时长必须在1-60秒之间');
    }

    if (fps < 12 || fps > 60) {
      throw new Error('帧率必须在12-60之间');
    }

    const transformed = {
      prompt: prompt,
      duration: duration,
      fps: fps,
      resolution: resolution,
      negativePrompt: negativePrompt,
      type: 'text2video'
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
      duration: this.lastInput?.duration || 5,
      fps: this.lastInput?.fps || 24,
      resolution: this.lastInput?.resolution || '720p',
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
          label: '视频描述',
          type: 'textarea',
          required: true,
          placeholder: '详细描述你想要生成的视频内容'
        },
        {
          name: 'duration',
          label: '视频时长（秒）',
          type: 'number',
          required: false,
          min: 1,
          max: 60,
          default: 5,
          description: '生成视频的时长'
        },
        {
          name: 'fps',
          label: '帧率',
          type: 'select',
          required: false,
          options: [
            { value: 12, label: '12 fps (流畅)' },
            { value: 24, label: '24 fps (标准)' },
            { value: 30, label: '30 fps (高清)' },
            { value: 60, label: '60 fps (超高清)' }
          ]
        },
        {
          name: 'resolution',
          label: '分辨率',
          type: 'select',
          required: false,
          options: [
            { value: '480p', label: '480p' },
            { value: '720p', label: '720p (标准)' },
            { value: '1080p', label: '1080p (高清)' },
            { value: '2k', label: '2K' }
          ]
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
          placeholder: '为了重新生成的视频，输入相同的种子值（不填字段时为随机）'
        }
      ]
    };
  }
}

module.exports = Text2VideoScenario;
