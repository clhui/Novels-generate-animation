const axios = require('axios');
const APIAdapter = require('./APIAdapter');

/**
 * Anthropic API 适配器
 * 支持：Claude 系列模型的文本生成
 * 模型：Claude-3-opus, Claude-3-sonnet, Claude-3-haiku
 */
class AnthropicAdapter extends APIAdapter {
  /**
   * 获取适配器信息
   */
  getAdapterInfo() {
    return {
      name: 'Anthropic',
      version: '1.0.0',
      description: '支持 Claude-3 系列模型的文本生成',
      supportedApiTypes: ['text-generation', 'chat-completion'],
      documentation: 'https://docs.anthropic.com/en/api',
      provider: 'Anthropic'
    };
  }

  /**
   * 验证 API 连接
   * 通过发送一个简单的消息来验证 API Key 的有效性
   */
  async validateConnection(config) {
    const {
      apiKey,
      endpoint = 'https://api.anthropic.com',
      model = 'claude-3-sonnet-20240229'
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
      // 发送测试消息来验证连接
      const response = await axios.post(
        `${endpoint}/v1/messages`,
        {
          model: model,
          max_tokens: 100,
          messages: [
            {
              role: 'user',
              content: '你好'
            }
          ]
        },
        {
          headers: {
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
            'Content-Type': 'application/json'
          },
          timeout: 10000
        }
      );

      if (response.status === 200 && response.data.content) {
        return {
          success: true,
          message: 'Anthropic API 验证成功',
          data: {
            model: model,
            responseContent: response.data.content[0]?.text?.substring(0, 50)
          }
        };
      }

      return {
        success: false,
        message: 'Anthropic API 返回异常',
        code: 'INVALID_RESPONSE',
        details: response.data
      };
    } catch (error) {
      return this._handleError(error, 'Anthropic API 验证失败');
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
      if (typeof temperature !== 'number' || temperature < 0 || temperature > 1) {
        errors.push('温度范围应在 0-1 之间');
      }
    }

    if (maxTokens !== undefined) {
      if (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 4096) {
        errors.push('最大 Token 数应在 1-4096 之间');
      }
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined
    };
  }

  /**
   * 转换用户输入为 API 请求格式
   */
  transformRequest(userInput, adapterConfig) {
    const { prompt, temperature = 0.7, maxTokens = 1024 } = userInput;
    const { model = 'claude-3-sonnet-20240229' } = adapterConfig;

    // 验证输入
    const validation = this.validateUserInput(userInput);
    if (!validation.valid) {
      throw new Error(`输入验证失败: ${validation.errors.join(', ')}`);
    }

    // 构建请求体
    const requestBody = {
      model: model,
      max_tokens: Math.max(1, Math.min(4096, maxTokens)),
      temperature: Math.max(0, Math.min(1, temperature)),
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ]
    };

    return requestBody;
  }

  /**
   * 转换 API 响应为统一格式
   */
  transformResponse(apiResponse) {
    try {
      // Anthropic API 返回格式
      const content = apiResponse.content?.[0]?.text;

      if (!content) {
        return {
          success: false,
          content: '',
          raw: apiResponse,
          error: 'API 响应格式异常'
        };
      }

      return {
        success: true,
        content: content,
        raw: {
          model: apiResponse.model,
          usage: apiResponse.usage,
          stopReason: apiResponse.stop_reason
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
        placeholder: '输入你的 Anthropic API Key',
        description: '从 https://console.anthropic.com/account/keys 获取',
        pattern: 'sk-ant-[a-zA-Z0-9]{48}'
      },
      {
        name: 'endpoint',
        label: 'API 端点',
        type: 'text',
        required: false,
        placeholder: 'https://api.anthropic.com',
        description: '默认为官方端点'
      },
      {
        name: 'model',
        label: '模型',
        type: 'select',
        required: true,
        default: 'claude-3-sonnet-20240229',
        options: [
          { value: 'claude-3-opus-20240229', label: 'Claude 3 Opus (最强)' },
          { value: 'claude-3-sonnet-20240229', label: 'Claude 3 Sonnet (平衡)' },
          { value: 'claude-3-haiku-20240307', label: 'Claude 3 Haiku (快速)' }
        ],
        description: '选择要使用的模型'
      },
      {
        name: 'temperature',
        label: '温度（创意度）',
        type: 'slider',
        required: false,
        min: 0,
        max: 1,
        step: 0.1,
        default: 0.7,
        description: '越高越创意，越低越稳定（0-1）'
      },
      {
        name: 'maxTokens',
        label: '最大 Token 数',
        type: 'number',
        required: false,
        min: 1,
        max: 4096,
        step: 100,
        default: 1024,
        description: '生成的最大 Token 数'
      },
      {
        name: 'advanced',
        label: '高级配置',
        type: 'advanced',
        fields: [
          {
            name: 'systemPrompt',
            label: '系统提示词',
            type: 'textarea',
            rows: 3,
            placeholder: '可选：为 Claude 设置角色和背景',
            description: '系统级别的指示'
          },
          {
            name: 'topK',
            label: 'Top K',
            type: 'number',
            min: 1,
            max: 40,
            default: 40,
            description: '样本空间大小'
          },
          {
            name: 'topP',
            label: 'Top P',
            type: 'slider',
            min: 0,
            max: 1,
            step: 0.1,
            default: 1,
            description: '核心采样'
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

    // 识别特定的 Anthropic 错误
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
        message: 'Anthropic 服务暂时不可用',
        code: 'SERVICE_UNAVAILABLE'
      };
    }

    if (error.code === 'ECONNREFUSED') {
      return {
        success: false,
        message: '无法连接到 Anthropic API，请检查网络和 API 端点',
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

module.exports = AnthropicAdapter;
