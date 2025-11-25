/**
 * Text2SoundScenario - 文生音效场景适配器
 * 
 * 用于生成各种音效（爆炸声、雨声、脚步声等）
 * 
 * 入参格式：{ prompt, duration?, intensity?, genre? }
 * 出参格式：{ audioUrl, duration, intensity, genre, processingTime, taskId }
 */

import ScenarioAdapter from './ScenarioAdapter.js';

class Text2SoundScenario extends ScenarioAdapter {
  constructor() {
    super();
    this.scenarioType = 'text2sound';
    this.requiredInputFields = ['prompt'];
    this.outputFields = ['audioUrl', 'duration', 'intensity', 'genre', 'processingTime', 'taskId'];
    
    // 支持的音效类型
    this.soundGenres = [
      { value: 'ambient', label: '环境音 🌍' },
      { value: 'urban', label: '城市音效 🏙️' },
      { value: 'nature', label: '自然音效 🌳' },
      { value: 'mechanical', label: '机械音效 ⚙️' },
      { value: 'impact', label: '撞击音效 💥' },
      { value: 'creature', label: '生物音效 🦁' },
      { value: 'magical', label: '魔法音效 ✨' },
      { value: 'sci-fi', label: '科幻音效 🚀' }
    ];
  }

  /**
   * 验证输入参数
   */
  validateInput(input) {
    const errors = [];

    // 验证必填字段
    if (!input.prompt || typeof input.prompt !== 'string') {
      errors.push('prompt（音效描述）是必填的且必须是字符串');
    }

    // 验证prompt长度
    if (input.prompt && input.prompt.length > 500) {
      errors.push('prompt（音效描述）不能超过500个字符');
    }

    // 验证duration
    if (input.duration !== undefined) {
      const duration = parseFloat(input.duration);
      if (isNaN(duration) || duration < 5 || duration > 120) {
        errors.push('duration（时长）必须在5-120秒之间');
      }
    }

    // 验证intensity
    if (input.intensity !== undefined) {
      const intensity = parseFloat(input.intensity);
      if (isNaN(intensity) || intensity < 0.1 || intensity > 2.0) {
        errors.push('intensity（强度）必须在0.1-2.0之间');
      }
    }

    // 验证genre
    if (input.genre !== undefined) {
      const validGenres = this.soundGenres.map(g => g.value);
      if (!validGenres.includes(input.genre)) {
        errors.push(`genre（音效类型）必须是以下之一: ${validGenres.join(', ')}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * 转换输入为API调用格式
   */
  transformInput(input) {
    this.lastInput = input;

    const apiInput = {
      prompt: input.prompt,
      duration: input.duration || 10,
      intensity: input.intensity || 1.0,
      genre: input.genre || 'ambient',
      type: 'text2sound'
    };

    // 种子可选，仅在提供时添加
    if (input.seed !== undefined && input.seed !== null) {
      apiInput.seed = parseInt(input.seed);
    }

    return apiInput;
  }

  /**
   * 转换API响应为场景输出格式
   */
  transformOutput(response) {
    // 处理不同的响应格式
    const audioUrl = response.audioUrl || response.data?.audioUrl || response.url || '';
    const taskId = response.taskId || response.data?.taskId || response.id || '';

    return {
      audioUrl: audioUrl,
      duration: response.duration || this.lastInput?.duration || 10,
      intensity: response.intensity || this.lastInput?.intensity || 1.0,
      genre: response.genre || this.lastInput?.genre || 'ambient',
      processingTime: response.processingTime || 0,
      taskId: taskId
    };
  }

  /**
   * 获取场景的表单Schema
   */
  getFormSchema() {
    return {
      title: '文生音效',
      description: '根据文本描述生成音效',
      fields: [
        {
          name: 'prompt',
          label: '音效描述',
          type: 'textarea',
          placeholder: '例如：下雨的声音，有打雷，环境安静',
          required: true,
          maxLength: 500,
          helpText: '详细描述你想要生成的音效'
        },
        {
          name: 'duration',
          label: '时长（秒）',
          type: 'slider',
          min: 5,
          max: 120,
          step: 5,
          default: 10,
          required: false,
          helpText: '生成音效的时长，范围：5-120秒'
        },
        {
          name: 'intensity',
          label: '强度',
          type: 'slider',
          min: 0.1,
          max: 2.0,
          step: 0.1,
          default: 1.0,
          required: false,
          helpText: '音效的强度和音量，范围：0.1-2.0'
        },
        {
          name: 'genre',
          label: '音效类型',
          type: 'select',
          options: this.soundGenres,
          default: 'ambient',
          required: false,
          helpText: '音效的主要类别'
        },
        {
          name: 'seed',
          label: '随机种子',
          type: 'number',
          required: false,
          min: 0,
          max: 4294967295,
          placeholder: '为了重新生成的音效，输入相同的种子值（不填字段时为随机）'
        }
      ]
    };
  }

  /**
   * 获取场景的说明文档
   */
  getDocumentation() {
    return {
      name: '文生音效',
      description: '根据文本描述生成各种音效',
      useCases: [
        '生成环境音效（下雨、风、鸟鸣）',
        '生成城市音效（汽车喇叭、脚步声、门声）',
        '生成自然音效（水流、树叶沙沙声）',
        '生成机械音效（机器运转、齿轮摩擦）',
        '生成撞击音效（爆炸、碰撞、摔落）',
        '生成生物音效（动物叫声、呼吸声）',
        '生成魔法音效（咒语、魔法闪烁）',
        '生成科幻音效（光线枪、传送器、警报）'
      ],
      parameters: {
        prompt: {
          description: '音效描述，越详细越好',
          example: '一声巨大的爆炸，然后是碎片落地的声音',
          constraints: '不超过500个字符'
        },
        duration: {
          description: '生成音效的时长',
          example: 10,
          constraints: '5-120秒'
        },
        intensity: {
          description: '音效的强度和音量',
          example: 1.0,
          constraints: '0.1-2.0，1.0为标准'
        },
        genre: {
          description: '音效的类别',
          example: 'impact',
          constraints: '必须是支持的类型之一'
        }
      },
      outputFormat: {
        audioUrl: '生成的音频文件URL',
        duration: '实际生成的音效时长',
        intensity: '应用的强度值',
        genre: '音效的类别',
        processingTime: '处理耗时（毫秒）',
        taskId: '任务ID，用于追踪'
      }
    };
  }
}

export default Text2SoundScenario;
