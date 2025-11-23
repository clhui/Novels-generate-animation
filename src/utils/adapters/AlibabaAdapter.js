const APIAdapter = require('./APIAdapter');
const axios = require('axios');

/**
 * 阿里云 API 适配器
 * 支持：文生图、文生语音、文本生成
 */
class AlibabaAdapter extends APIAdapter {
  /**
   * 获取适配器信息
   */
  getAdapterInfo() {
    return {
      name: 'Alibaba Cloud',
      version: '1.0.0',
      description: '阿里云 API 适配器，支持文生图、文生语音、文本生成',
      supportedApiTypes: ['text2image', 'tts', 'text-generation'],
      documentation: 'https://help.aliyun.com/',
      provider: 'Alibaba Cloud'
    };
  }

  /**
   * 验证 API 连接
   * 支持三种验证类型：TTS、文生图、文本生成
   */
  async validateConnection(config) {
    const {
      apiKey,
      endpoint = 'https://dashscope.aliyuncs.com/api/v1',
      apiType = 'text-generation'
    } = config;

    // 验证必填字段
    if (!apiKey || !apiKey.trim()) {
      return {
        success: false,
        message: 'API Key 不能为空',
        code: 'MISSING_API_KEY'
      };
    }

    try {
      let response;

      // 根据 API 类型选择不同的验证方式
      if (apiType === 'tts') {
        // 文生语音 (TTS) 验证
        response = await this._validateTTS(apiKey, endpoint);
      } else if (apiType === 'text2image') {
        // 文生图验证（异步轮询）
        response = await this._validateText2Image(apiKey, endpoint);
      } else {
        // 文本生成验证（默认）
        response = await this._validateTextGeneration(apiKey, endpoint);
      }

      return response;
    } catch (error) {
      return this._handleValidationError(error);
    }
  }

  /**
   * 文生语音验证
   */
  async _validateTTS(apiKey, endpoint) {
    try {
      const response = await axios.post(
        `${endpoint}/services/tts/multimodal-generation`,
        {
          model: 'cosyvoice-v1',
          input: {
            text: '测试'
          },
          parameters: {
            voice: 'longxiaochun'
          }
        },
        {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: 30000
        }
      );

      if (response.data.output && response.data.output.audio_url) {
        return {
          success: true,
          message: 'TTS API 验证成功',
          data: {
            type: 'audio',
            audioUrl: response.data.output.audio_url,
            sampleText: '测试'
          }
        };
      }

      return {
        success: false,
        message: 'TTS API 返回异常',
        code: 'INVALID_RESPONSE',
        details: response.data
      };
    } catch (error) {
      throw error;
    }
  }

  /**
   * 文生图验证（异步轮询）
   */
  async _validateText2Image(apiKey, endpoint) {
    const timeout = 60000; // 60 秒超时
    const startTime = Date.now();

    try {
      // 1. 提交异步任务
      const submitResponse = await axios.post(
        `${endpoint}/services/aigc/text2image/image-synthesis`,
        {
          model: 'flux-pro',
          input: {
            prompt: 'a beautiful landscape with mountains and lakes, digital art'
          },
          parameters: {
            size: '1024*768',
            n: 1
          }
        },
        {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'X-DashScope-Async': 'enable'
          },
          timeout: 30000
        }
      );

      // 检查是否是异步任务
      if (!submitResponse.data.output?.task_id) {
        return {
          success: false,
          message: '文生图 API 返回异常',
          code: 'INVALID_RESPONSE',
          details: submitResponse.data
        };
      }

      const taskId = submitResponse.data.output.task_id;

      // 2. 轮询等待结果
      while (Date.now() - startTime < timeout) {
        const queryResponse = await axios.get(
          `${endpoint}/services/aigc/text2image/image-synthesis?task_id=${taskId}`,
          {
            headers: {
              'Authorization': `Bearer ${apiKey}`
            },
            timeout: 10000
          }
        );

        const status = queryResponse.data.output?.task_status;

        if (status === 'SUCCEEDED') {
          const imageUrls = queryResponse.data.output?.results?.map(r => r.url) || [];
          return {
            success: true,
            message: '文生图 API 验证成功',
            data: {
              type: 'image',
              imageUrls: imageUrls,
              taskId: taskId,
              prompt: 'a beautiful landscape with mountains and lakes, digital art'
            }
          };
        }

        if (status === 'FAILED' || status === 'ERROR') {
          return {
            success: false,
            message: '文生图任务失败',
            code: 'TASK_FAILED',
            details: queryResponse.data
          };
        }

        // 等待 2 秒后重试
        await new Promise(resolve => setTimeout(resolve, 2000));
      }

      return {
        success: false,
        message: '文生图验证超时',
        code: 'TIMEOUT',
        details: { taskId }
      };
    } catch (error) {
      throw error;
    }
  }

  /**
   * 文本生成验证
   */
  async _validateTextGeneration(apiKey, endpoint) {
    try {
      const response = await axios.post(
        `${endpoint}/compatible-mode/v1/chat/completions`,
        {
          model: 'qwen-turbo',
          messages: [
            {
              role: 'user',
              content: '你好'
            }
          ],
          max_tokens: 100,
          temperature: 0.7
        },
        {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: 30000
        }
      );

      if (response.data.choices?.[0]?.message?.content) {
        return {
          success: true,
          message: '文本生成 API 验证成功',
          data: {
            type: 'text',
            content: response.data.choices[0].message.content,
            model: response.data.model
          }
        };
      }

      return {
        success: false,
        message: '文本生成 API 返回异常',
        code: 'INVALID_RESPONSE',
        details: response.data
      };
    } catch (error) {
      throw error;
    }
  }

  /**
   * 处理验证错误
   */
  _handleValidationError(error) {
    if (error.response) {
      const status = error.response.status;
      const data = error.response.data;

      if (status === 401 || status === 403) {
        return {
          success: false,
          message: 'API Key 无效或已过期',
          code: 'INVALID_API_KEY',
          details: data
        };
      }

      if (status === 429) {
        return {
          success: false,
          message: '请求过于频繁，请稍后再试',
          code: 'RATE_LIMITED',
          details: data
        };
      }

      return {
        success: false,
        message: `API 错误: ${status} ${error.response.statusText}`,
        code: `API_ERROR_${status}`,
        details: data
      };
    }

    if (error.code === 'ECONNABORTED') {
      return {
        success: false,
        message: '请求超时，请检查网络连接',
        code: 'TIMEOUT'
      };
    }

    if (error.message.includes('ENOTFOUND')) {
      return {
        success: false,
        message: '无法连接到 API 服务器',
        code: 'NETWORK_ERROR'
      };
    }

    return {
      success: false,
      message: error.message || '验证失败',
      code: 'UNKNOWN_ERROR'
    };
  }

  /**
   * 转换用户输入为 API 请求格式
   */
  transformRequest(userInput, adapterConfig) {
    const {
      endpoint = 'https://dashscope.aliyuncs.com/api/v1',
      apiKey,
      model = 'qwen-turbo'
    } = adapterConfig;

    const {
      prompt,
      systemPrompt,
      temperature = 0.7,
      maxTokens = 2000,
      apiType = 'text-generation'
    } = userInput;

    let requestData = {};
    let apiEndpoint = '';

    // 根据 API 类型构建请求
    if (apiType === 'text-generation') {
      apiEndpoint = `${endpoint}/compatible-mode/v1/chat/completions`;
      requestData = {
        model: model,
        messages: [
          ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
          { role: 'user', content: prompt }
        ],
        temperature: Math.max(0, Math.min(2, temperature)),
        max_tokens: Math.max(1, Math.min(8000, maxTokens))
      };
    } else if (apiType === 'tts') {
      apiEndpoint = `${endpoint}/services/tts/multimodal-generation`;
      requestData = {
        model: model || 'cosyvoice-v1',
        input: {
          text: prompt
        },
        parameters: {
          voice: userInput.voice || 'longxiaochun'
        }
      };
    } else if (apiType === 'text2image') {
      apiEndpoint = `${endpoint}/services/aigc/text2image/image-synthesis`;
      requestData = {
        model: model || 'flux-pro',
        input: {
          prompt: prompt,
          negative_prompt: userInput.negativePrompt
        },
        parameters: {
          size: userInput.size || '1024*768',
          n: userInput.imageCount || 1
        }
      };
    }

    return {
      method: 'POST',
      url: apiEndpoint,
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        ...(apiType === 'text2image' && { 'X-DashScope-Async': 'enable' })
      },
      data: requestData,
      timeout: apiType === 'text2image' ? 10000 : 30000
    };
  }

  /**
   * 转换 API 响应为统一格式
   */
  transformResponse(apiResponse, apiType = 'text-generation') {
    try {
      if (!apiResponse) {
        return {
          success: false,
          content: {
            error: '空响应'
          },
          raw: null
        };
      }

      let content = {};

      if (apiType === 'text-generation') {
        // 处理文本生成响应
        if (apiResponse.choices?.[0]?.message?.content) {
          content = {
            text: apiResponse.choices[0].message.content,
            model: apiResponse.model,
            usage: apiResponse.usage
          };
        } else {
          return {
            success: false,
            content: { error: '无法解析文本生成响应' },
            raw: apiResponse
          };
        }
      } else if (apiType === 'tts') {
        // 处理 TTS 响应
        if (apiResponse.output?.audio_url) {
          content = {
            audioUrl: apiResponse.output.audio_url,
            model: apiResponse.model
          };
        } else {
          return {
            success: false,
            content: { error: '无法解析 TTS 响应' },
            raw: apiResponse
          };
        }
      } else if (apiType === 'text2image') {
        // 处理文生图响应
        if (apiResponse.output?.task_id && apiResponse.output?.results) {
          // 同步响应或轮询结果
          const imageUrls = Array.isArray(apiResponse.output.results)
            ? apiResponse.output.results.filter(r => r && r.url).map(r => r.url)
            : [];

          content = {
            imageUrls: imageUrls,
            model: apiResponse.model,
            taskId: apiResponse.output.task_id
          };
        } else if (apiResponse.output?.task_id) {
          // 异步响应 - 仅返回任务 ID
          content = {
            taskId: apiResponse.output.task_id,
            taskStatus: apiResponse.output.task_status || 'PENDING',
            model: apiResponse.model
          };
        } else {
          return {
            success: false,
            content: { error: '无法解析文生图响应' },
            raw: apiResponse
          };
        }
      }

      return {
        success: true,
        content: content,
        raw: apiResponse
      };
    } catch (error) {
      return {
        success: false,
        content: {
          error: '响应转换失败: ' + error.message
        },
        raw: apiResponse
      };
    }
  }

  /**
   * 获取配置 Schema（用于前端动态表单）
   */
  getConfigSchema() {
    return [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'text',
        required: true,
        placeholder: '请输入阿里云 API Key',
        description: '从阿里云控制台获取，格式为 sk-xxx'
      },
      {
        name: 'endpoint',
        label: 'API 端点',
        type: 'text',
        default: 'https://dashscope.aliyuncs.com/api/v1',
        required: true,
        description: '阿里云 API 端点，通常无需修改'
      },
      {
        name: 'apiType',
        label: 'API 类型',
        type: 'select',
        default: 'text-generation',
        required: true,
        options: [
          { value: 'text-generation', label: '文本生成' },
          { value: 'tts', label: '文生语音 (TTS)' },
          { value: 'text2image', label: '文生图 (Text2Image)' }
        ],
        description: '选择要使用的 API 类型'
      },
      {
        name: 'model',
        label: '模型',
        type: 'text',
        default: 'qwen-turbo',
        required: true,
        description: '模型名称，如 qwen-turbo, qwen-plus, cosyvoice-v1, flux-pro'
      },
      {
        name: 'advanced',
        label: '高级配置',
        type: 'advanced',
        fields: [
          {
            name: 'temperature',
            label: '温度',
            type: 'slider',
            min: 0,
            max: 2,
            step: 0.1,
            default: 0.7,
            description: '越高越创意，越低越稳定'
          },
          {
            name: 'maxTokens',
            label: '最大 Token 数',
            type: 'number',
            min: 1,
            max: 8000,
            default: 2000,
            description: '生成文本的最大长度'
          },
          {
            name: 'voice',
            label: '语音（TTS）',
            type: 'select',
            default: 'longxiaochun',
            options: [
              { value: 'longxiaochun', label: '龙小春' },
              { value: 'longxiaowang', label: '龙小王' },
              { value: 'longxiaoyi', label: '龙小易' },
              { value: 'longnv', label: '龙女' }
            ],
            description: '选择 TTS 使用的语音'
          },
          {
            name: 'size',
            label: '图片大小（文生图）',
            type: 'select',
            default: '1024*768',
            options: [
              { value: '512*512', label: '512x512' },
              { value: '768*768', label: '768x768' },
              { value: '1024*768', label: '1024x768' },
              { value: '768*1024', label: '768x1024' },
              { value: '1024*1024', label: '1024x1024' }
            ],
            description: '生成图片的分辨率'
          }
        ]
      }
    ];
  }

  /**
   * 验证用户输入
   */
  validateUserInput(userInput) {
    const errors = [];

    if (!userInput.prompt || !userInput.prompt.trim()) {
      errors.push('提示词不能为空');
    }

    if (userInput.temperature !== undefined) {
      if (isNaN(userInput.temperature) || userInput.temperature < 0 || userInput.temperature > 2) {
        errors.push('温度必须在 0-2 之间');
      }
    }

    if (userInput.maxTokens !== undefined) {
      if (!Number.isInteger(userInput.maxTokens) || userInput.maxTokens < 1 || userInput.maxTokens > 8000) {
        errors.push('最大 Token 数必须在 1-8000 之间');
      }
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined
    };
  }

  /**
   * 处理 API 错误
   */
  handleError(error) {
    if (error.response) {
      const status = error.response.status;
      const message = error.response.data?.message || error.response.statusText;

      return {
        message: `阿里云 API 错误: ${message}`,
        code: status,
        details: error.response.data
      };
    }

    if (error.code === 'ECONNABORTED') {
      return {
        message: '请求超时，请检查网络或重试',
        code: 'TIMEOUT'
      };
    }

    return {
      message: error.message || '未知错误',
      code: 'UNKNOWN_ERROR'
    };
  }
}

module.exports = AlibabaAdapter;
