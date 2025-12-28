const axios = require('axios');
const APIAdapter = require('./APIAdapter');

/**
 * DeepSeek API 适配器
 * 支持：DeepSeek 系列模型的文本生成
 * 注：DeepSeek API 兼容 OpenAI 接口
 * 模型：deepseek-chat, deepseek-coder
 */
class DeepSeekAdapter extends APIAdapter {
  /**
   * 获取适配器信息
   */
  getAdapterInfo() {
    return {
      name: 'DeepSeek',
      version: '1.0.0',
      description: '支持 DeepSeek 系列模型的文本生成和代码补全',
      supportedApiTypes: ['text-generation', 'code-generation'],
      documentation: 'https://platform.deepseek.com/docs',
      provider: 'DeepSeek'
    };
  }

  /**
   * 验证 API 连接
   * DeepSeek API 兼容 OpenAI 接口
   */
  async validateConnection(config) {
    const {
      apiKey,
      endpoint = 'https://api.deepseek.com/v1',
      model = 'deepseek-chat'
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

    // 处理 endpoint：如果已经包含 /chat/completions，则直接使用；否则追加
    let apiUrl = endpoint;
    if (!endpoint.endsWith('/chat/completions')) {
      apiUrl = `${endpoint}/chat/completions`;
    }

    try {
      // 发送测试消息来验证连接
      const response = await axios.post(
        apiUrl,
        {
          model: model,
          messages: [
            {
              role: 'user',
              content: '你好'
            }
          ],
          max_tokens: 100
        },
        {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: 10000
        }
      );

      if (response.status === 200 && response.data.choices) {
        const content = response.data.choices[0]?.message?.content;
        return {
          success: true,
          message: 'DeepSeek API 验证成功',
          data: {
            model: model,
            responseContent: content?.substring(0, 50)
          }
        };
      }

      return {
        success: false,
        message: 'DeepSeek API 返回异常',
        code: 'INVALID_RESPONSE',
        details: response.data
      };
    } catch (error) {
      return this._handleError(error, 'DeepSeek API 验证失败');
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
      if (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 8192) {
        errors.push('最大 Token 数应在 1-8192 之间');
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
    const { prompt, systemPrompt, temperature = 0.7, maxTokens = 2048 } = userInput;
    let { endpoint = 'https://api.deepseek.com/v1', apiKey, model = 'deepseek-chat' } = adapterConfig;

    // 验证输入
    const validation = this.validateUserInput(userInput);
    if (!validation.valid) {
      throw new Error(`输入验证失败: ${validation.errors.join(', ')}`);
    }

    // 处理 endpoint：如果已经包含 /chat/completions，则直接使用；否则追加
    let apiUrl = endpoint;
    if (!endpoint.endsWith('/chat/completions')) {
      apiUrl = `${endpoint}/chat/completions`;
    }

    // 构建 messages 数组
    const messages = [];
    
    // 如果有系统提示词，添加为 system 角色
    if (systemPrompt && systemPrompt.trim()) {
      messages.push({
        role: 'system',
        content: systemPrompt
      });
    }
    
    // 添加用户提示词
    messages.push({
      role: 'user',
      content: prompt
    });

    // 构建请求体（兼容 OpenAI 接口）
    const requestBody = {
      model: model,
      messages: messages,
      temperature: Math.max(0, Math.min(2, temperature)),
      max_tokens: Math.max(1, Math.min(8192, maxTokens))
    };

    // 返回完整的请求对象
    return {
      method: 'POST',
      url: apiUrl,
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      data: requestBody,
      timeout: 90000  // 增加到 90 秒，支持长文本分析
    };
  }

  /**
   * 转换 API 响应为统一格式
   */
  transformResponse(apiResponse) {
    try {
      // DeepSeek API 返回格式（兼容 OpenAI）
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
        placeholder: '输入你的 DeepSeek API Key',
        description: '从 https://platform.deepseek.com/account/api_keys 获取',
        pattern: 'sk_[a-zA-Z0-9]{48}'
      },
      {
        name: 'endpoint',
        label: 'API 端点',
        type: 'text',
        required: false,
        placeholder: 'https://api.deepseek.com/v1',
        description: '默认为官方端点'
      },
      {
        name: 'model',
        label: '模型',
        type: 'select',
        required: true,
        default: 'deepseek-chat',
        options: [
          { value: 'deepseek-chat', label: 'DeepSeek Chat' },
          { value: 'deepseek-coder', label: 'DeepSeek Coder' }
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
        max: 8192,
        step: 100,
        default: 2048,
        description: '生成的最大 Token 数'
      },
      {
        name: 'advanced',
        label: '高级配置',
        type: 'advanced',
        fields: [
          {
            name: 'topP',
            label: 'Top P',
            type: 'slider',
            min: 0,
            max: 1,
            step: 0.1,
            default: 1,
            description: '核心采样'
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

    // 识别特定的 DeepSeek 错误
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
        message: 'DeepSeek 服务暂时不可用',
        code: 'SERVICE_UNAVAILABLE'
      };
    }

    if (error.code === 'ECONNREFUSED') {
      return {
        success: false,
        message: '无法连接到 DeepSeek API，请检查网络和 API 端点',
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

module.exports = DeepSeekAdapter;
