const ScenarioAdapter = require('./ScenarioAdapter');

/**
 * 文生音乐场景适配器
 * 生成背景音乐、环境音或歌曲
 * 支持纯音乐和带人声的歌曲生成
 * 
 * 输入格式: { prompt: string, duration?: number, genre?: string, mood?: string, hasLyrics?: boolean, lyrics?: string, hasSinging?: boolean, language?: string }
 * 输出格式: { audioUrl: string, duration?: number, genre?: string, hasLyrics?: boolean, language?: string }
 */
class Text2MusicScenario extends ScenarioAdapter {
  constructor() {
    super();
    this.scenarioType = 'text2music';
    this.requiredInputFields = ['prompt'];
    
    // 支持的语言
    this.languageOptions = [
      { value: 'zh-CN', label: '中文（普通话）' },
      { value: 'zh-TW', label: '中文（粤语）' },
      { value: 'en-US', label: '英语（美式）' },
      { value: 'en-GB', label: '英语（英式）' },
      { value: 'ja-JP', label: '日语' },
      { value: 'ko-KR', label: '韩语' }
    ];
  }

  /**
   * 验证输入参数
   */
  validateInput(input) {
    const errors = [];

    // 验证必填字段
    if (!input.prompt || typeof input.prompt !== 'string') {
      errors.push('prompt（音乐描述）是必填的且必须是字符串');
    } else if (input.prompt.trim().length === 0) {
      errors.push('音乐描述不能为空');
    }

    // 验证时长参数
    if (input.duration !== undefined) {
      if (typeof input.duration !== 'number' || input.duration < 5 || input.duration > 300) {
        errors.push('音乐时长必须在5-300秒之间');
      }
    }

    // 验证BPM参数
    if (input.bpm !== undefined) {
      if (typeof input.bpm !== 'number' || input.bpm < 60 || input.bpm > 240) {
        errors.push('BPM必须在60-240之间');
      }
    }

    // 验证歌词（当有歌词时）
    if (input.hasLyrics && input.lyrics !== undefined) {
      if (typeof input.lyrics !== 'string' || input.lyrics.trim().length === 0) {
        errors.push('歌词不能为空');
      } else if (input.lyrics.length > 5000) {
        errors.push('歌词长度不能超过5000个字符');
      }
    }

    // 验证语言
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
      prompt,
      duration = 30,
      genre = 'ambient',
      mood = 'calm',
      bpm = 120,
      hasLyrics = false,
      lyrics = '',
      hasSinging = false,
      language = 'zh-CN',
      seed
    } = input;

    // 验证输入
    const validation = this.validateInput(input);
    if (!validation.valid) {
      throw new Error(`输入验证失败: ${validation.errors.join(', ')}`);
    }

    const transformed = {
      prompt: prompt,
      duration: duration,
      genre: genre,
      mood: mood,
      bpm: bpm,
      hasLyrics: hasLyrics,
      lyrics: lyrics,
      hasSinging: hasSinging,
      language: language,
      type: 'text2music'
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
      throw new Error('无法从响应中提取音乐URL');
    }

    return {
      audioUrl: audioUrl,
      duration: this.lastInput?.duration || 30,
      genre: this.lastInput?.genre || 'ambient',
      mood: this.lastInput?.mood || 'calm',
      hasLyrics: this.lastInput?.hasLyrics || false,
      hasSinging: this.lastInput?.hasSinging || false,
      language: this.lastInput?.language || 'zh-CN',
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
          label: '音乐描述',
          type: 'textarea',
          required: true,
          placeholder: '描述你想要生成的音乐风格和感觉'
        },
        {
          name: 'genre',
          label: '音乐风格',
          type: 'select',
          required: false,
          options: [
            { value: 'ambient', label: '环境音乐' },
            { value: 'classical', label: '古典音乐' },
            { value: 'electronic', label: '电子音乐' },
            { value: 'jazz', label: '爵士乐' },
            { value: 'orchestral', label: '交响乐' },
            { value: 'folk', label: '民族音乐' },
            { value: 'pop', label: '流行音乐' },
            { value: 'rock', label: '摇滚乐' },
            { value: 'hiphop', label: '嘻哈音乐' },
            { value: 'blues', label: '蓝调' }
          ]
        },
        {
          name: 'mood',
          label: '氛围',
          type: 'select',
          required: false,
          options: [
            { value: 'calm', label: '平静' },
            { value: 'energetic', label: '充满活力' },
            { value: 'dramatic', label: '戏剧性' },
            { value: 'romantic', label: '浪漫' },
            { value: 'mysterious', label: '神秘' },
            { value: 'epic', label: '史诗级' },
            { value: 'melancholic', label: '忧伤' },
            { value: 'uplifting', label: '鼓舞' }
          ]
        },
        {
          name: 'duration',
          label: '音乐时长（秒）',
          type: 'number',
          required: false,
          min: 5,
          max: 300,
          default: 30
        },
        {
          name: 'bpm',
          label: 'BPM (节拍)',
          type: 'number',
          required: false,
          min: 60,
          max: 240,
          default: 120
        },
        {
          name: 'hasSinging',
          label: '是否包含人声',
          type: 'checkbox',
          required: false,
          default: false,
          description: '勾选此项可在音乐中添加人声唱歌'
        },
        {
          name: 'hasLyrics',
          label: '是否有歌词',
          type: 'checkbox',
          required: false,
          default: false,
          description: '勾选此项可上传或输入歌词信息'
        },
        {
          name: 'lyrics',
          label: '歌词内容',
          type: 'textarea',
          required: false,
          placeholder: '输入歌词内容（当有歌词时）',
          description: '仅在勾选"是否有歌词"时需要填写',
          maxLength: 5000
        },
        {
          name: 'language',
          label: '演唱语言',
          type: 'select',
          required: false,
          options: this.languageOptions,
          default: 'zh-CN',
          description: '当包含人声或歌词时，指定演唱语言'
        },
        {
          name: 'seed',
          label: '随机种子',
          type: 'number',
          required: false,
          min: 0,
          max: 4294967295,
          placeholder: '为了重新生成的音乐，输入相同的种子值（不填字段时为随机）'
        }
      ]
    };
  }
}

module.exports = Text2MusicScenario;
