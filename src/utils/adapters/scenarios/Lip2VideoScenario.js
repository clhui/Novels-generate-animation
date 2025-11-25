const ScenarioAdapter = require('./ScenarioAdapter');

/**
 * 对口型场景适配器
 * 根据音频和人物图像生成对口型视频
 * 
 * 输入格式: { imageUrl: string, audioUrl: string, prompt?: string, duration?: number }
 * 输出格式: { videoUrl: string, sourceImageUrl?: string, sourceAudioUrl?: string }
 */
class Lip2VideoScenario extends ScenarioAdapter {
  constructor() {
    super();
    this.scenarioType = 'lip2video';
    this.requiredInputFields = ['imageUrl', 'audioUrl'];
  }

  /**
   * 转换输入为API格式
   */
  transformInput(input) {
    const {
      imageUrl,
      audioUrl,
      prompt = '生成对口型视频',
      duration = 5,
      strength = 0.8,
      seed
    } = input;

    // 验证图片URL
    if (!this._isValidUrl(imageUrl)) {
      throw new Error('无效的图片URL');
    }

    // 验证音频URL
    if (!this._isValidUrl(audioUrl)) {
      throw new Error('无效的音频URL');
    }

    if (duration < 1 || duration > 60) {
      throw new Error('视频时长必须在1-60秒之间');
    }

    const transformed = {
      imageUrl: imageUrl,
      audioUrl: audioUrl,
      prompt: prompt,
      duration: duration,
      strength: strength,
      type: 'lip2video'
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
      sourceAudioUrl: this.lastInput?.audioUrl,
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
          label: '人物图像',
          type: 'url',
          required: true,
          placeholder: '输入人物图片URL或上传图片'
        },
        {
          name: 'audioUrl',
          label: '音频文件',
          type: 'url',
          required: true,
          placeholder: '输入音频URL或上传音频文件'
        },
        {
          name: 'prompt',
          label: '视频描述',
          type: 'textarea',
          required: false,
          placeholder: '描述对口型视频的风格和效果'
        },
        {
          name: 'duration',
          label: '视频时长（秒）',
          type: 'number',
          required: false,
          min: 1,
          max: 60,
          default: 5,
          description: '生成视频的时长（应与音频时长匹配）'
        },
        {
          name: 'strength',
          label: '对口型强度',
          type: 'slider',
          required: false,
          min: 0,
          max: 1,
          step: 0.1,
          default: 0.8,
          description: '值越大，嘴型与音频的同步效果越明显'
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

module.exports = Lip2VideoScenario;
