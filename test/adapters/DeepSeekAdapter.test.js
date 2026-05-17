const DeepSeekAdapter = require('../../src/utils/adapters/DeepSeekAdapter');
const APIAdapter = require('../../src/utils/adapters/APIAdapter');

describe('DeepSeekAdapter', () => {
  let adapter;

  beforeEach(() => {
    adapter = new DeepSeekAdapter();
  });

  describe('基础方法', () => {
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
      
      expect(info).toHaveProperty('name', 'DeepSeek');
      expect(info).toHaveProperty('version');
      expect(info).toHaveProperty('description');
      expect(info).toHaveProperty('supportedApiTypes');
      expect(info.supportedApiTypes).toContain('text-generation');
      expect(info.supportedApiTypes).toContain('code-generation');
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

    test('模型选择应包含 DeepSeek Chat 和 Coder', () => {
      const schema = adapter.getConfigSchema();
      const modelField = schema.find(f => f.name === 'model');
      
      expect(modelField.options.some(o => o.value === 'deepseek-chat')).toBe(true);
      expect(modelField.options.some(o => o.value === 'deepseek-coder')).toBe(true);
    });

    test('温度范围应为 0-2（同 OpenAI）', () => {
      const schema = adapter.getConfigSchema();
      const tempField = schema.find(f => f.name === 'temperature');
      
      expect(tempField.min).toBe(0);
      expect(tempField.max).toBe(2);
    });

    test('maxTokens 应支持 1-8192 范围', () => {
      const schema = adapter.getConfigSchema();
      const maxTokensField = schema.find(f => f.name === 'maxTokens');
      
      expect(maxTokensField.min).toBe(1);
      expect(maxTokensField.max).toBe(8192);
    });
  });

  describe('validateUserInput()', () => {
    test('有效的输入应通过验证', () => {
      const input = {
        prompt: '写代码',
        temperature: 0.7,
        maxTokens: 500
      };
      
      const result = adapter.validateUserInput(input);
      expect(result.valid).toBe(true);
      expect(result.errors).toBeUndefined();
    });

    test('缺少提示词应失败', () => {
      const input = {
        temperature: 0.7
      };
      
      const result = adapter.validateUserInput(input);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('提示词'))).toBe(true);
    });

    test('温度超出范围应失败', () => {
      const input = {
        prompt: '测试',
        temperature: 2.5
      };
      
      const result = adapter.validateUserInput(input);
      expect(result.valid).toBe(false);
    });

    test('maxTokens 超出范围应失败', () => {
      const input = {
        prompt: '测试',
        maxTokens: 9000
      };
      
      const result = adapter.validateUserInput(input);
      expect(result.valid).toBe(false);
    });
  });

  describe('transformRequest()', () => {
    test('应该返回兼容 OpenAI 的请求体', () => {
      const userInput = {
        prompt: '你好'
      };
      const config = {
        model: 'deepseek-chat'
      };
      
      const request = adapter.transformRequest(userInput, config);
      
      expect(request.data).toHaveProperty('model', 'deepseek-chat');
      expect(request.data).toHaveProperty('messages');
      expect(request.data.messages[0].role).toBe('user');
      expect(request.data.messages[0].content).toBe('你好');
    });

    test('应该使用默认值', () => {
      const userInput = {
        prompt: '测试'
      };
      const config = {
        model: 'deepseek-chat'
      };
      
      const request = adapter.transformRequest(userInput, config);
      
      expect(request.data.temperature).toBe(0.7);
      expect(request.data.max_tokens).toBe(2048);
    });

    test('无效输入应抛出错误', () => {
      const userInput = {
        prompt: '   '
      };
      const config = {
        model: 'deepseek-chat'
      };
      
      expect(() => {
        adapter.transformRequest(userInput, config);
      }).toThrow();
    });
  });

  describe('transformResponse()', () => {
    test('应该正确转换 DeepSeek 响应', () => {
      const apiResponse = {
        model: 'deepseek-chat',
        choices: [
          {
            message: {
              content: '你好，我是 DeepSeek'
            },
            finish_reason: 'stop'
          }
        ],
        usage: {
          prompt_tokens: 5,
          completion_tokens: 10,
          total_tokens: 15
        }
      };
      
      const result = adapter.transformResponse(apiResponse);
      
      expect(result.success).toBe(true);
      expect(result.content).toBe('你好，我是 DeepSeek');
      expect(result.raw).toHaveProperty('model');
      expect(result.raw).toHaveProperty('usage');
    });

    test('应该处理异常响应', () => {
      const apiResponse = {
        error: 'Invalid'
      };
      
      const result = adapter.transformResponse(apiResponse);
      
      expect(result.success).toBe(false);
      expect(result.content).toBe('');
    });
  });

  describe('validateConnection()', () => {
    test('缺少 API Key 应返回错误', async () => {
      const config = {
        apiKey: '',
        model: 'deepseek-chat'
      };
      
      const result = await adapter.validateConnection(config);
      
      expect(result.success).toBe(false);
      expect(result.code).toBe('MISSING_API_KEY');
    });

    test('缺少模型应返回错误', async () => {
      const config = {
        apiKey: 'sk_test',
        model: ''
      };
      
      const result = await adapter.validateConnection(config);
      
      expect(result.success).toBe(false);
      expect(result.code).toBe('MISSING_MODEL');
    });

    test('无效的 API Key 应返回错误', async () => {
      const config = {
        apiKey: 'sk_invalid',
        model: 'deepseek-chat'
      };
      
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
        prompt: '写一个 Python 函数',
        temperature: 0.5,
        maxTokens: 1000
      };
      
      const validation = adapter.validateUserInput(userInput);
      expect(validation.valid).toBe(true);
      
      // 2. 转换请求
      const request = adapter.transformRequest(userInput, { model: 'deepseek-coder' });
      expect(request.data).toHaveProperty('messages');
      
      // 3. 模拟 API 响应
      const apiResponse = {
        model: 'deepseek-coder',
        choices: [
          {
            message: {
              content: 'def hello():\n    print("世界")'
            },
            finish_reason: 'stop'
          }
        ],
        usage: { prompt_tokens: 10, completion_tokens: 30 }
      };
      
      // 4. 转换响应
      const result = adapter.transformResponse(apiResponse);
      expect(result.success).toBe(true);
      expect(result.content).toContain('def');
    });
  });
});
