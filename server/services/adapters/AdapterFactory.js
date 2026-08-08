/**
 * 适配器工厂桥接
 * 复用现有 src/utils/adapters/ 下的适配器代码
 */

// 模型类型到适配器类名的映射（解决大小写问题）
const ADAPTER_NAME_MAP = {
  alibaba: 'AlibabaAdapter',
  openai: 'OpenAIAdapter',
  anthropic: 'AnthropicAdapter',
  deepseek: 'DeepSeekAdapter',
  comfyui: 'ComfyUIAdapter',
};

class AdapterFactory {
  static adapters = {};

  static getAdapter(modelType) {
    const className = ADAPTER_NAME_MAP[modelType];
    if (!className) {
      console.warn(`[AdapterFactory] 未知模型类型: ${modelType}`);
      return new BaseAdapter(modelType);
    }

    try {
      const adapterPath = `../../../src/utils/adapters/${className}`;
      const AdapterClass = require(adapterPath);
      return new AdapterClass();
    } catch (e) {
      // 如果加载失败，返回基础适配器
      console.warn(`[AdapterFactory] 无法加载 ${modelType} 适配器: ${e.message}`);
      return new BaseAdapter(modelType);
    }
  }
}

class BaseAdapter {
  constructor(type) {
    this.type = type;
  }

  async validateConnection(config) {
    // 基础连通性测试
    const url = config.endpoint || '';
    if (!url) return { success: false, error: '未配置端点' };
    try {
      const https = require('https');
      const http = require('http');
      const client = url.startsWith('https') ? https : http;

      return new Promise((resolve) => {
        const req = client.get(url, { timeout: 10000 }, (res) => {
          resolve({ success: res.statusCode < 500, statusCode: res.statusCode });
        });
        req.on('error', (err) => resolve({ success: false, error: err.message }));
        req.on('timeout', () => { req.destroy(); resolve({ success: false, error: '连接超时' }); });
      });
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
}

module.exports = AdapterFactory;
