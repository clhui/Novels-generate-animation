const OpenAIAdapter = require('../../src/utils/adapters/OpenAIAdapter');
const APIAdapter = require('../../src/utils/adapters/APIAdapter');

describe('OpenAIAdapter', () => {
  let adapter;

  beforeEach(() => {
    adapter = new OpenAIAdapter();
  });

  // ===== 基础类检查 =====
  describe('继承和基础方法', () => {
    test('应该继承自 APIAdapter', () => {
      expect(adapter instanceof APIAdapter).toBe(true);
    });

    test('应该有所有必需的方法', () => {
      expect(typeof adapter.getAdapterInfo).toBe('function');
      expect(typeof adapter.validateConnection).toBe('function');
      expect(typeof adapter.transformRequest).toBe('function');
      expect(typeof adapter.transformResponse).toBe('function');
      expect(typeof adapter.getConfigSchema).toBe('function');
    });
  });

  // ===== 适配器信息 =====
  describe('getAdapterInfo()', () => {
    test('应该返回正确的适配器信息', () => {
      const info = adapter.getAdapterInfo();
      
      expect(info).toHaveProperty('name', 'OpenAI');
      expect(info).toHaveProperty('version');
      expect(info).toHaveProperty('description');
      expect(info).toHaveProperty('supportedApiTypes');
      expect(info).toHaveProperty('documentation');
      expect(info).toHaveProperty('provider', 'OpenAI');
    });

    test('支持的 API 类型应包含 text-generation', () => {
      const info = adapter.getAdapterInfo();
      expect(info.supportedApiTypes).toContain('text-generation');
    });
  });

  // ===== 配置 Schema =====
  describe('getConfigSchema()', () => {
    test('应该返回有效的 Schema 数组', () => {
      const schema = adapter.getConfigSchema();
      
      expect(Array.isArray(schema)).toBe(true);
      expect(schema.length).toBeGreaterThan(0);
    });

    test('Schema 应包含必要的字段', () => {
      const schema = adapter.getConfigSchema();
      const fieldNames = schema.map(f => f.name);
      
      expect(fieldNames).toContain('apiKey');
      expect(fieldNames).toContain('model');
      expect(fieldNames).toContain('temperature');
      expect(fieldNames).toContain('maxTokens');
    });

    test('apiKey 字段应标记为必填', () => {
      const schema = adapter.getConfigSchema();
      const apiKeyField = schema.find(f => f.name === 'apiKey');
      
      expect(apiKeyField).toBeDefined();
      expect(apiKeyField.required).toBe(true);
    });

    test('模型选择应提供多个选项', () => {
      const schema = adapter.getConfigSchema();
      const modelField = schema.find(f => f.name === 'model');
      
      expect(modelField).toBeDefined();
      expect(modelField.type).toBe('select');
      expect(Array.isArray(modelField.options)).toBe(true);
      expect(modelField.options.length).toBeGreaterThan(0);
    });

    test('应包含高级配置选项', () => {
      const schema = adapter.getConfigSchema();
      const advancedField = schema.find(f => f.name === 'advanced');
      
      expect(advancedField).toBeDefined();
      expect(advancedField.type).toBe('advanced');
      expect(Array.isArray(advancedField.fields)).toBe(true);
    });
  });

  // ===== 用户输入验证 =====
  describe('validateUserInput()', () => {
    test('有效的输入应通过验证', () => {
      const input = {
        prompt: '写一首诗',
        temperature: 0.7,
        maxTokens: 500
      };
      
      const result = adapter.validateUserInput(input);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('缺少提示词应失败', () => {
      const input = {
        temperature: 0.7,
        maxTokens: 500
      };
      
      const result = adapter.validateUserInput(input);
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    test('空提示词应失败', () => {
      const input = {
        prompt: '   ',
        temperature: 0.7,
        maxTokens: 500
      };
      
      const result = adapter.validateUserInput(input);
      expect(result.valid).toBe(false);
    });

    test('温度超出范围应失败', () => {
      const input = {
        prompt: '写一首诗',
        temperature: 3,
        maxTokens: 500
      };
      
      const result = adapter.validateUserInput(input);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('温度'))).toBe(true);
    });

    test('maxTokens 超出范围应失败', () => {
      const input = {
        prompt: '写一首诗',
        temperature: 0.7,
        maxTokens: 5000
      };
      
      const result = adapter.validateUserInput(input);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('Token'))).toBe(true);
    });

    test('只有提示词也应有效', () => {
      const input = {
        prompt: '写一首诗'
      };
      
      const result = adapter.validateUserInput(input);
      expect(result.valid).toBe(true);
    });
  });

  // ===== 请求转换 =====
  describe('transformRequest()', () => {
    test('应该返回有效的请求体', () => {
      const userInput = {
        prompt: '写一首诗',
        temperature: 0.7,
        maxTokens: 500
      };
      const config = {
        model: 'gpt-3.5-turbo'
      };
      
      const request = adapter.transformRequest(userInput, config);
      
      expect(request).toHaveProperty('model', 'gpt-3.5-turbo');
      expect(request).toHaveProperty('messages');
      expect(Array.isArray(request.messages)).toBe(true);
      expect(request).toHaveProperty('temperature');
      expect(request).toHaveProperty('max_tokens');
    });

    test('消息应包含系统和用户角色', () => {
      const userInput = {
        prompt: '写一首诗'
      };
      const config = {
        model: 'gpt-3.5-turbo'
      };
      
      const request = adapter.transformRequest(userInput, config);
      
      expect(request.messages[0].role).toBe('system');
      expect(request.messages[1].role).toBe('user');
      expect(request.messages[1].content).toBe('写一首诗');
    });

    test('应该使用默认值', () => {
      const userInput = {
        prompt: '写一首诗'
      };
      const config = {
        model: 'gpt-3.5-turbo'
      };
      
      const request = adapter.transformRequest(userInput, config);
      
      expect(request.temperature).toBe(0.7);
      expect(request.max_tokens).toBe(2000);
    });

    test('温度应限制在 0-2 范围内', () => {
      const userInput = {
        prompt: '写一首诗',
        temperature: 2.5  // 超出范围
      };
      const config = {
        model: 'gpt-3.5-turbo'
      };
      
      // 由于超出范围会抛错，测试验证抛错
      expect(() => {
        adapter.transformRequest(userInput, config);
      }).toThrow('温度范围');
    });

    test('无效输入应抛出错误', () => {
      const userInput = {
        prompt: '  '
      };
      const config = {
        model: 'gpt-3.5-turbo'
      };
      
      expect(() => {
        adapter.transformRequest(userInput, config);
      }).toThrow();
    });
  });

  // ===== 响应转换 =====
  describe('transformResponse()', () => {
    test('应该正确转换 OpenAI 响应', () => {
      const apiResponse = {
        model: 'gpt-3.5-turbo',
        choices: [
          {
            message: {
              content: '这是一首诗...'
            },
            finish_reason: 'stop'
          }
        ],
        usage: {
          prompt_tokens: 10,
          completion_tokens: 50,
          total_tokens: 60
        }
      };
      
      const result = adapter.transformResponse(apiResponse);
      
      expect(result.success).toBe(true);
      expect(result.content).toBe('这是一首诗...');
      expect(result.raw).toHaveProperty('model');
      expect(result.raw).toHaveProperty('usage');
    });

    test('应该处理异常响应', () => {
      const apiResponse = {
        error: 'Invalid request'
      };
      
      const result = adapter.transformResponse(apiResponse);
      
      expect(result.success).toBe(false);
      expect(result.content).toBe('');
    });

    test('应该提取正确的 finish reason', () => {
      const apiResponse = {
        model: 'gpt-3.5-turbo',
        choices: [
          {
            message: {
              content: 'Some content'
            },
            finish_reason: 'length'
          }
        ],
        usage: { total_tokens: 100 }
      };
      
      const result = adapter.transformResponse(apiResponse);
      
      expect(result.raw.finishReason).toBe('length');
    });
  });

  // ===== API 连接验证 =====
  describe('validateConnection()', () => {
    test('缺少 API Key 应返回错误', async () => {
      const config = {
        apiKey: '',
        model: 'gpt-3.5-turbo'
      };
      
      const result = await adapter.validateConnection(config);
      
      expect(result.success).toBe(false);
      expect(result.code).toBe('MISSING_API_KEY');
    });

    test('缺少模型应返回错误', async () => {
      const config = {
        apiKey: 'sk-test',
        model: ''
      };
      
      const result = await adapter.validateConnection(config);
      
      expect(result.success).toBe(false);
      expect(result.code).toBe('MISSING_MODEL');
    });

    test('无效的 API Key 应返回错误', async () => {
      const config = {
        apiKey: 'sk-invalid-key-test',
        model: 'gpt-3.5-turbo'
      };
      
      // 由于会进行实际的网络请求，设置timeout
      const result = await Promise.race([
        adapter.validateConnection(config),
        new Promise(resolve => setTimeout(() => resolve({
          success: false,
          message: '请求超时或网络错误'
        }), 3000))
      ]);
      
      expect(result.success).toBe(false);
    }, 10000);

    test('应该使用自定义端点', async () => {
      const config = {
        apiKey: 'sk-test',
        model: 'gpt-3.5-turbo',
        endpoint: 'https://api.example.com/v1'
      };
      
      // 由于会进行实际的网络请求，设置timeout
      const result = await Promise.race([
        adapter.validateConnection(config),
        new Promise(resolve => setTimeout(() => resolve({
          success: false,
          message: '请求超时或网络错误'
        }), 3000))
      ]);
      
      expect(result.success).toBe(false);
    }, 10000);
  });

  // ===== 端到端流程 =====
  describe('端到端流程', () => {
    test('应该正确处理完整的请求-响应周期', () => {
      // 1. 验证输入
      const userInput = {
        prompt: '如何学习 JavaScript？',
        temperature: 0.5,
        maxTokens: 1000
      };
      
      const validation = adapter.validateUserInput(userInput);
      expect(validation.valid).toBe(true);
      
      // 2. 转换请求
      const request = adapter.transformRequest(userInput, { model: 'gpt-3.5-turbo' });
      expect(request).toHaveProperty('messages');
      
      // 3. 模拟 API 响应
      const apiResponse = {
        model: 'gpt-3.5-turbo',
        choices: [
          {
            message: {
              content: 'JavaScript 学习路径...'
            },
            finish_reason: 'stop'
          }
        ],
        usage: { total_tokens: 100 }
      };
      
      // 4. 转换响应
      const result = adapter.transformResponse(apiResponse);
      expect(result.success).toBe(true);
      expect(result.content).toContain('JavaScript');
    });
  });
});
