const axios = require('axios');
const APIAdapter = require('./APIAdapter');

/**
 * OpenAI API 适配器
 * 支持：文本生成、对话、函数调用等
 * 模型：GPT-4, GPT-3.5-turbo, GPT-4-turbo, 等
 */
class OpenAIAdapter extends APIAdapter {
  /**
   * 获取适配器信息
   */
  getAdapterInfo() {
    return {
      name: 'OpenAI',
      version: '1.0.0',
      description: '支持 ChatGPT、GPT-4 等模型的文本生成',
      supportedApiTypes: ['text-generation', 'chat-completion'],
      documentation: 'https://platform.openai.com/docs/api-reference',
      provider: 'OpenAI'
    };
  }

  /**
   * 验证 API 连接
   * 通过调用 models 接口来验证 API Key 的有效性
   */
  async validateConnection(config) {
    const {
      apiKey,
      endpoint = 'https://api.openai.com/v1',
      model = 'gpt-3.5-turbo'
    } = config;

    // 验证必填字段
    if (!apiKey || !apiKey.trim()) {
      return {
        success: false,
        message: 'API Key 不能为空',
        code: 'MISSING_API_KEY'
      };
    }

    if (!model || !model.trim()) {
      return {
        success: false,
        message: '模型不能为空',
        code: 'MISSING_MODEL'
      };
    }

    try {
      // 方法1: 调用 models 接口来验证 API Key
      const response = await axios.get(
        `${endpoint}/models`,
        {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: 10000
        }
      );

      if (response.status === 200 && response.data.data) {
        // 检查指定的模型是否存在
        const modelExists = response.data.data.some(m => m.id === model);

        if (!modelExists) {
          return {
            success: false,
            message: `模型 '${model}' 不可用`,
            code: 'MODEL_NOT_AVAILABLE',
            availableModels: response.data.data.map(m => m.id)
          };
        }

        return {
          success: true,
          message: 'OpenAI API 验证成功',
          data: {
            model: model,
            availableModels: response.data.data.slice(0, 5).map(m => m.id),
            total: response.data.data.length
          }
        };
      }

      return {
        success: false,
        message: 'OpenAI API 返回异常',
        code: 'INVALID_RESPONSE',
        details: response.data
      };
    } catch (error) {
      return this._handleError(error, 'OpenAI API 验证失败');
    }
  }

  /**
   * 验证用户输入
   */
  validateUserInput(userInput) {
    const { prompt, temperature, maxTokens } = userInput;

    const errors = [];

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      errors.push('提示词不能为空');
    }

    if (temperature !== undefined) {
      if (typeof temperature !== 'number' || temperature < 0 || temperature > 2) {
        errors.push('温度范围应在 0-2 之间');
      }
    }

    if (maxTokens !== undefined) {
      if (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 4000) {
        errors.push('最大 Token 数应在 1-4000 之间');
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * 转换用户输入为 API 请求格式
   */
  transformRequest(userInput, adapterConfig) {
    const { prompt, temperature = 0.7, maxTokens = 2000 } = userInput;
    const { model = 'gpt-3.5-turbo' } = adapterConfig;

    // 验证输入
    const validation = this.validateUserInput(userInput);
    if (!validation.valid) {
      throw new Error(`输入验证失败: ${validation.errors.join(', ')}`);
    }

    // 构建请求体
    const requestBody = {
      model: model,
      messages: [
        {
          role: 'system',
          content: '你是一个有帮助的助手。'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: Math.max(0, Math.min(2, temperature)),
      max_tokens: Math.max(1, Math.min(4000, maxTokens))
    };

    return requestBody;
  }

  /**
   * 转换 API 响应为统一格式
   */
  transformResponse(apiResponse) {
    try {
      // OpenAI API 返回格式
      const message = apiResponse.choices?.[0]?.message?.content;

      if (!message) {
        return {
          success: false,
          content: '',
          raw: apiResponse,
          error: 'API 响应格式异常'
        };
      }

      return {
        success: true,
        content: message,
        raw: {
          model: apiResponse.model,
          usage: apiResponse.usage,
          finishReason: apiResponse.choices?.[0]?.finish_reason
        }
      };
    } catch (error) {
      return {
        success: false,
        content: '',
        raw: apiResponse,
        error: error.message
      };
    }
  }

  /**
   * 获取配置 Schema（用于前端表单生成）
   */
  getConfigSchema() {
    return [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'text',
        required: true,
        placeholder: '输入你的 OpenAI API Key',
        description: '从 https://platform.openai.com/api-keys 获取',
        pattern: 'sk-[a-zA-Z0-9]{48}'
      },
      {
        name: 'endpoint',
        label: 'API 端点',
        type: 'text',
        required: false,
        placeholder: 'https://api.openai.com/v1',
        description: '默认为官方端点，如需使用代理请修改此项'
      },
      {
        name: 'model',
        label: '模型',
        type: 'select',
        required: true,
        default: 'gpt-3.5-turbo',
        options: [
          { value: 'gpt-4', label: 'GPT-4 (推荐)' },
          { value: 'gpt-4-turbo-preview', label: 'GPT-4 Turbo' },
          { value: 'gpt-3.5-turbo', label: 'GPT-3.5 Turbo' },
          { value: 'gpt-3.5-turbo-16k', label: 'GPT-3.5 Turbo 16K' }
        ],
        description: '选择要使用的模型'
      },
      {
        name: 'temperature',
        label: '温度（创意度）',
        type: 'slider',
        required: false,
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
        required: false,
        min: 1,
        max: 4000,
        step: 100,
        default: 2000,
        description: '生成的最大 Token 数'
      },
      {
        name: 'advanced',
        label: '高级配置',
        type: 'advanced',
        fields: [
          {
            name: 'topP',
            label: 'Top P（多样性）',
            type: 'slider',
            min: 0,
            max: 1,
            step: 0.1,
            default: 1,
            description: '控制回复的多样性'
          },
          {
            name: 'frequencyPenalty',
            label: '频率惩罚',
            type: 'slider',
            min: -2,
            max: 2,
            step: 0.1,
            default: 0,
            description: '减少重复内容'
          },
          {
            name: 'presencePenalty',
            label: '存在惩罚',
            type: 'slider',
            min: -2,
            max: 2,
            step: 0.1,
            default: 0,
            description: '鼓励引入新概念'
          }
        ]
      }
    ];
  }

  /**
   * 错误处理
   */
  _handleError(error, defaultMessage) {
    const message = error.response?.data?.error?.message || error.message || defaultMessage;

    // 识别特定的 OpenAI 错误
    if (error.response?.status === 401) {
      return {
        success: false,
        message: 'API Key 无效或已过期',
        code: 'UNAUTHORIZED'
      };
    }

    if (error.response?.status === 429) {
      return {
        success: false,
        message: '请求过于频繁，请稍后再试',
        code: 'RATE_LIMITED'
      };
    }

    if (error.response?.status === 500) {
      return {
        success: false,
        message: 'OpenAI 服务暂时不可用',
        code: 'SERVICE_UNAVAILABLE'
      };
    }

    if (error.code === 'ECONNREFUSED') {
      return {
        success: false,
        message: '无法连接到 OpenAI API，请检查网络和 API 端点',
        code: 'CONNECTION_FAILED'
      };
    }

    if (error.code === 'ENOTFOUND') {
      return {
        success: false,
        message: 'DNS 解析失败，请检查 API 端点',
        code: 'DNS_FAILED'
      };
    }

    return {
      success: false,
      message: message,
      code: 'UNKNOWN_ERROR'
    };
  }
}

module.exports = OpenAIAdapter;
