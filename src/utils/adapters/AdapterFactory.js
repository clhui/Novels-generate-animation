/**
 * API 适配器工厂类
 * 负责创建和管理各类型的 API 适配器
 */
class AdapterFactory {
  // 静态适配器映射表
  static adapters = {};

  /**
   * 初始化工厂（仅在需要时调用）
   * 注册所有可用的适配器
   * 
   * @static
   */
  static initialize() {
    // 动态加载适配器类。只加载实际存在的文件
    const adaptersToLoad = {
      'alibaba': './AlibabaAdapter',
      'openai': './OpenAIAdapter',
      'anthropic': './AnthropicAdapter',
      'deepseek': './DeepSeekAdapter',
      'comfyui': './ComfyUIAdapter'
    };

    this.adapters = {};

    for (const [key, path] of Object.entries(adaptersToLoad)) {
      try {
        const AdapterClass = require(path);
        this.adapters[key] = AdapterClass;
      } catch (error) {
        // 不会患癫，继续加载下一个
        if (process.env.DEBUG_ADAPTERS) {
          console.warn(`⚠️ 适配器 '${key}' 无法加载:`, error.message);
        }
      }
    }

    if (Object.keys(this.adapters).length > 0) {
      console.log(`✅ 适配器工厂初始化完成 (加载了 ${Object.keys(this.adapters).length} 个适配器)`);
    }
  }

  /**
   * 根据模型类型获取适配器实例
   * 
   * @static
   * @param {string} modelType - 模型类型 (alibaba, openai, anthropic, deepseek, comfyui)
   * @returns {APIAdapter} 适配器实例
   * @throws {Error} 如果不支持的模型类型
   * 
   * @example
   * const adapter = AdapterFactory.getAdapter('alibaba');
   * const result = await adapter.validateConnection(config);
   */
  static getAdapter(modelType) {
    // 确保工厂已初始化
    if (Object.keys(this.adapters).length === 0) {
      this.initialize();
    }

    const AdapterClass = this.adapters[modelType?.toLowerCase()];

    if (!AdapterClass) {
      throw new Error(
        `❌ 不支持的模型类型: ${modelType}\n` +
        `📝 支持的类型: ${Object.keys(this.adapters).join(', ')}`
      );
    }

    return new AdapterClass();
  }

  /**
   * 获取指定模型类型的配置 Schema
   * 用于前端动态生成表单
   * 
   * @static
   * @param {string} modelType - 模型类型
   * @returns {Array} 配置字段定义数组
   * 
   * @example
   * const schema = AdapterFactory.getSchema('alibaba');
   * // 返回 [{name: 'model', type: 'select', options: [...]}, ...]
   */
  static getSchema(modelType) {
    const adapter = this.getAdapter(modelType);
    return adapter.getConfigSchema();
  }

  /**
   * 获取所有已支持的模型类型
   * 
   * @static
   * @returns {Array<string>} 模型类型列表
   * 
   * @example
   * const types = AdapterFactory.getSupportedTypes();
   * // 返回 ['alibaba', 'openai', 'anthropic', 'deepseek', 'comfyui']
   */
  static getSupportedTypes() {
    if (Object.keys(this.adapters).length === 0) {
      this.initialize();
    }
    return Object.keys(this.adapters);
  }

  /**
   * 获取所有已注册的适配器信息
   * 
   * @static
   * @returns {Object} 适配器信息映射
   *   {
   *     'alibaba': { name: 'Alibaba Cloud', version: '1.0', ... },
   *     'openai': { name: 'OpenAI', version: '1.0', ... },
   *     ...
   *   }
   * 
   * @example
   * const info = AdapterFactory.getAllAdapterInfo();
   */
  static getAllAdapterInfo() {
    if (Object.keys(this.adapters).length === 0) {
      this.initialize();
    }

    const info = {};

    for (const [type, AdapterClass] of Object.entries(this.adapters)) {
      try {
        const adapter = new AdapterClass();
        info[type] = adapter.getAdapterInfo();
      } catch (error) {
        console.warn(`⚠️ 获取 ${type} 适配器信息失败:`, error.message);
        info[type] = {
          name: type,
          version: '0.0.0',
          description: '未知适配器',
          error: error.message
        };
      }
    }

    return info;
  }

  /**
   * 注册新的适配器
   * 用于动态扩展支持的 API 类型
   * 
   * @static
   * @param {string} type - 适配器类型标识符
   * @param {Class} AdapterClass - 适配器类（必须继承 APIAdapter）
   * @throws {Error} 如果类型已存在或类不是有效的适配器
   * 
   * @example
   * class CustomAdapter extends APIAdapter { ... }
   * AdapterFactory.registerAdapter('custom', CustomAdapter);
   */
  static registerAdapter(type, AdapterClass) {
    if (this.adapters[type]) {
      throw new Error(`❌ 适配器类型已存在: ${type}`);
    }

    // 基本验证：检查是否有必需的方法
    const requiredMethods = [
      'getAdapterInfo',
      'validateConnection',
      'transformRequest',
      'transformResponse',
      'getConfigSchema'
    ];

    const instance = new AdapterClass();
    const missingMethods = requiredMethods.filter(
      method => typeof instance[method] !== 'function'
    );

    if (missingMethods.length > 0) {
      throw new Error(
        `❌ 适配器类缺少必需的方法: ${missingMethods.join(', ')}`
      );
    }

    this.adapters[type] = AdapterClass;
    console.log(`✅ 新适配器已注册: ${type}`);
  }

  /**
   * 注销一个适配器
   * 
   * @static
   * @param {string} type - 适配器类型
   * @returns {boolean} 是否成功注销
   */
  static unregisterAdapter(type) {
    if (this.adapters[type]) {
      delete this.adapters[type];
      console.log(`✅ 适配器已注销: ${type}`);
      return true;
    }
    return false;
  }

  /**
   * 检查是否支持某个模型类型
   * 
   * @static
   * @param {string} modelType - 模型类型
   * @returns {boolean} 是否支持
   */
  static isSupported(modelType) {
    if (Object.keys(this.adapters).length === 0) {
      this.initialize();
    }
    return modelType?.toLowerCase() in this.adapters;
  }

  /**
   * 获取适配器工厂的状态信息
   * 用于调试
   * 
   * @static
   * @returns {Object} 状态信息
   */
  static getStatus() {
    const types = this.getSupportedTypes();
    return {
      initialized: types.length > 0,
      supportedCount: types.length,
      supported: types,
      info: this.getAllAdapterInfo()
    };
  }
}

// 应用启动时自动初始化工厂
if (typeof module !== 'undefined' && module.exports) {
  // 延迟初始化以避免循环依赖
  // AdapterFactory.initialize();
}

module.exports = AdapterFactory;
