const AnthropicAdapter = require('../../src/utils/adapters/AnthropicAdapter');
const APIAdapter = require('../../src/utils/adapters/APIAdapter');

describe('AnthropicAdapter', () => {
  let adapter;

  beforeEach(() => {
    adapter = new AnthropicAdapter();
  });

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

  describe('getAdapterInfo()', () => {
    test('应该返回正确的适配器信息', () => {
      const info = adapter.getAdapterInfo();
      
      expect(info).toHaveProperty('name', 'Anthropic');
      expect(info).toHaveProperty('version');
      expect(info).toHaveProperty('description');
      expect(info).toHaveProperty('supportedApiTypes');
      expect(info).toHaveProperty('provider', 'Anthropic');
    });

    test('支持的 API 类型应包含 text-generation', () => {
      const info = adapter.getAdapterInfo();
      expect(info.supportedApiTypes).toContain('text-generation');
    });
  });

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

    test('模型选择应包含 Claude 系列', () => {
      const schema = adapter.getConfigSchema();
      const modelField = schema.find(f => f.name === 'model');
      
      expect(modelField).toBeDefined();
      expect(modelField.type).toBe('select');
      expect(modelField.options.some(o => o.value.includes('claude-3-opus'))).toBe(true);
      expect(modelField.options.some(o => o.value.includes('claude-3-sonnet'))).toBe(true);
      expect(modelField.options.some(o => o.value.includes('claude-3-haiku'))).toBe(true);
    });

    test('温度范围应为 0-1（不同于 OpenAI 的 0-2）', () => {
      const schema = adapter.getConfigSchema();
      const tempField = schema.find(f => f.name === 'temperature');
      
      expect(tempField.min).toBe(0);
      expect(tempField.max).toBe(1);
    });
  });

  describe('validateUserInput()', () => {
    test('有效的输入应通过验证', () => {
      const input = {
        prompt: '写一首诗',
        temperature: 0.7,
        maxTokens: 500
      };
      
      const result = adapter.validateUserInput(input);
      expect(result.valid).toBe(true);
      expect(result.errors).toBeUndefined();
    });

    test('缺少提示词应失败', () => {
      const input = {
        temperature: 0.7,
        maxTokens: 500
      };
      
      const result = adapter.validateUserInput(input);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('提示词'))).toBe(true);
    });

    test('温度超出范围（0-1）应失败', () => {
      const input = {
        prompt: '写一首诗',
        temperature: 1.5,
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
  });

  describe('transformRequest()', () => {
    test('应该返回有效的请求体', () => {
      const userInput = {
        prompt: '写一首诗',
        temperature: 0.7,
        maxTokens: 500
      };
      const config = {
        model: 'claude-3-sonnet-20240229'
      };
      
      const request = adapter.transformRequest(userInput, config);
      
      expect(request).toHaveProperty('model', 'claude-3-sonnet-20240229');
      expect(request).toHaveProperty('messages');
      expect(Array.isArray(request.messages)).toBe(true);
      expect(request).toHaveProperty('temperature');
      expect(request).toHaveProperty('max_tokens');
    });

    test('消息应包含用户角色', () => {
      const userInput = {
        prompt: '写一首诗'
      };
      const config = {
        model: 'claude-3-sonnet-20240229'
      };
      
      const request = adapter.transformRequest(userInput, config);
      
      expect(request.messages[0].role).toBe('user');
      expect(request.messages[0].content).toBe('写一首诗');
    });

    test('应该使用默认值', () => {
      const userInput = {
        prompt: '写一首诗'
      };
      const config = {
        model: 'claude-3-sonnet-20240229'
      };
      
      const request = adapter.transformRequest(userInput, config);
      
      expect(request.temperature).toBe(0.7);
      expect(request.max_tokens).toBe(1024);
    });

    test('温度应限制在 0-1 范围内', () => {
      const userInput = {
        prompt: '写一首诗',
        temperature: 1.5
      };
      const config = {
        model: 'claude-3-sonnet-20240229'
      };
      
      // 应该抛出错误因为超出范围
      expect(() => {
        adapter.transformRequest(userInput, config);
      }).toThrow('温度');
    });

    test('无效输入应抛出错误', () => {
      const userInput = {
        prompt: '  '
      };
      const config = {
        model: 'claude-3-sonnet-20240229'
      };
      
      expect(() => {
        adapter.transformRequest(userInput, config);
      }).toThrow();
    });
  });

  describe('transformResponse()', () => {
    test('应该正确转换 Anthropic 响应', () => {
      const apiResponse = {
        model: 'claude-3-sonnet-20240229',
        content: [
          {
            type: 'text',
            text: '这是一首诗...'
          }
        ],
        usage: {
          input_tokens: 10,
          output_tokens: 50
        },
        stop_reason: 'end_turn'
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

    test('应该提取正确的 stop reason', () => {
      const apiResponse = {
        model: 'claude-3-sonnet-20240229',
        content: [
          {
            text: 'Some content'
          }
        ],
        usage: { input_tokens: 10, output_tokens: 20 },
        stop_reason: 'max_tokens'
      };
      
      const result = adapter.transformResponse(apiResponse);
      
      expect(result.raw.stopReason).toBe('max_tokens');
    });
  });

  describe('validateConnection()', () => {
    test('缺少 API Key 应返回错误', async () => {
      const config = {
        apiKey: '',
        model: 'claude-3-sonnet-20240229'
      };
      
      const result = await adapter.validateConnection(config);
      
      expect(result.success).toBe(false);
      expect(result.code).toBe('MISSING_API_KEY');
    });

    test('缺少模型应返回错误', async () => {
      const config = {
        apiKey: 'sk-ant-test',
        model: ''
      };
      
      const result = await adapter.validateConnection(config);
      
      expect(result.success).toBe(false);
      expect(result.code).toBe('MISSING_MODEL');
    });

    test('无效的 API Key 应返回错误', async () => {
      const config = {
        apiKey: 'sk-ant-invalid-key',
        model: 'claude-3-sonnet-20240229'
      };
      
      // 设置超时防止测试卡住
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
        apiKey: 'sk-ant-test',
        model: 'claude-3-sonnet-20240229',
        endpoint: 'https://api.example.com'
      };
      
      // 设置超时防止测试卡住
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

  describe('端到端流程', () => {
    test('应该正确处理完整的请求-响应周期', () => {
      // 1. 验证输入
      const userInput = {
        prompt: '解释量子计算',
        temperature: 0.5,
        maxTokens: 1000
      };
      
      const validation = adapter.validateUserInput(userInput);
      expect(validation.valid).toBe(true);
      
      // 2. 转换请求
      const request = adapter.transformRequest(userInput, { model: 'claude-3-sonnet-20240229' });
      expect(request).toHaveProperty('messages');
      
      // 3. 模拟 API 响应
      const apiResponse = {
        model: 'claude-3-sonnet-20240229',
        content: [
          {
            text: '量子计算是...'
          }
        ],
        usage: { input_tokens: 10, output_tokens: 100 }
      };
      
      // 4. 转换响应
      const result = adapter.transformResponse(apiResponse);
      expect(result.success).toBe(true);
      expect(result.content).toContain('量子');
    });
  });
});
