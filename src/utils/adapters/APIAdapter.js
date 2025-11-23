/**
 * API 适配器基类
 * 所有 API 适配器都必须继承此类并实现以下方法
 * 
 * @abstract
 */
class APIAdapter {
  /**
   * 获取适配器信息
   * @returns {Object} { name, version, description, supportedApiTypes }
   */
  getAdapterInfo() {
    throw new Error('getAdapterInfo() must be implemented by subclass');
  }

  /**
   * 验证 API 连接是否有效
   * 通过实际调用 API 进行测试
   * 
   * @async
   * @param {Object} config - API 配置对象
   * @param {string} config.endpoint - API 端点 URL
   * @param {string} config.apiKey - API 密钥
   * @param {Object} config.adapterConfig - 适配器特定的配置参数
   * @returns {Promise<Object>} { success: boolean, message: string, data?: any }
   */
  async validateConnection(config) {
    throw new Error('validateConnection() must be implemented by subclass');
  }

  /**
   * 转换用户输入为 API 请求格式
   * 用户提供统一的输入格式，适配器负责转换为对应 API 的请求格式
   * 
   * @param {Object} userInput - 用户提供的统一输入格式
   * @param {string} userInput.prompt - 主要提示词
   * @param {string} [userInput.systemPrompt] - 系统提示词
   * @param {number} [userInput.temperature] - 温度参数
   * @param {number} [userInput.maxTokens] - 最大 token 数
   * @param {string} [userInput.negativePrompt] - 负向提示词（ComfyUI）
   * @param {number} [userInput.seed] - 随机种子
   * @param {*} [userInput.*] - 其他参数
   * 
   * @param {Object} adapterConfig - 适配器的配置参数
   * @returns {Object} API 请求对象 { method, url?, headers, data, timeout? }
   */
  transformRequest(userInput, adapterConfig) {
    throw new Error('transformRequest() must be implemented by subclass');
  }

  /**
   * 转换 API 响应为统一格式
   * API 返回各种不同的格式，适配器负责转换为统一的响应格式
   * 
   * @param {Object} apiResponse - 原始 API 响应对象
   * @returns {Object} 统一格式的响应
   *   {
   *     success: boolean,
   *     content: {
   *       text?: string,
   *       audioUrl?: string,
   *       imageUrl?: string,
   *       taskId?: string,
   *       usage?: Object,
   *       [key]: any
   *     },
   *     raw: Object (原始响应，便于调试)
   *   }
   */
  transformResponse(apiResponse) {
    throw new Error('transformResponse() must be implemented by subclass');
  }

  /**
   * 获取此适配器的配置 Schema
   * 用于前端动态生成配置表单
   * 
   * @returns {Array} 配置字段定义数组
   *   [
   *     {
   *       name: 'model',
   *       label: '模型名称',
   *       type: 'select|text|number|slider|advanced',
   *       options: [...] (type 为 select 时必填),
   *       min: 0,
   *       max: 100,
   *       step: 0.1,
   *       default: 'value',
   *       required: true,
   *       placeholder: 'input placeholder',
   *       description: '字段说明'
   *     },
   *     ...
   *   ]
   */
  getConfigSchema() {
    throw new Error('getConfigSchema() must be implemented by subclass');
  }

  /**
   * 验证用户输入是否有效
   * 此方法是可选的，子类可以覆盖以提供自定义验证逻辑
   * 
   * @param {Object} userInput - 用户输入
   * @returns {Object} { valid: boolean, errors?: string[] }
   */
  validateUserInput(userInput) {
    // 默认实现：仅检查 prompt 是否存在
    const errors = [];
    
    if (!userInput.prompt || !userInput.prompt.trim()) {
      errors.push('提示词不能为空');
    }
    
    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined
    };
  }

  /**
   * 处理 API 错误
   * 此方法是可选的，子类可以覆盖以提供自定义错误处理
   * 
   * @param {Error} error - 捕获的错误对象
   * @returns {Object} { message: string, code?: string, details?: any }
   */
  handleError(error) {
    // 默认错误处理
    if (error.response) {
      // API 返回了错误响应
      return {
        message: `API 错误: ${error.response.status} ${error.response.statusText}`,
        code: error.response.status,
        details: error.response.data
      };
    } else if (error.request) {
      // 请求已发送但没有收到响应
      return {
        message: '网络错误：无法连接到服务器',
        code: 'NETWORK_ERROR'
      };
    } else {
      // 其他错误
      return {
        message: error.message,
        code: 'UNKNOWN_ERROR'
      };
    }
  }
}

module.exports = APIAdapter;
