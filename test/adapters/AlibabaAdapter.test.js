const AlibabaAdapter = require('../../src/utils/adapters/AlibabaAdapter');
const APIAdapter = require('../../src/utils/adapters/APIAdapter');

describe('AlibabaAdapter', () => {
  let adapter;

  beforeEach(() => {
    adapter = new AlibabaAdapter();
  });

  describe('继承检查', () => {
    test('应该继承自 APIAdapter', () => {
      expect(adapter instanceof APIAdapter).toBe(true);
    });
  });

  describe('getAdapterInfo()', () => {
    test('应该返回有效的适配器信息', () => {
      const info = adapter.getAdapterInfo();

      expect(info).toHaveProperty('name', 'Alibaba Cloud');
      expect(info).toHaveProperty('version');
      expect(info).toHaveProperty('description');
      expect(info).toHaveProperty('supportedApiTypes');
      expect(info.supportedApiTypes).toEqual(['text2image', 'tts', 'text-generation']);
      expect(info).toHaveProperty('provider', 'Alibaba Cloud');
    });
  });

  describe('getConfigSchema()', () => {
    test('应该返回有效的配置 Schema', () => {
      const schema = adapter.getConfigSchema();

      expect(Array.isArray(schema)).toBe(true);
      expect(schema.length).toBeGreaterThan(0);

      // 验证必需的字段
      const fieldNames = schema.map(f => f.name);
      expect(fieldNames).toContain('apiKey');
      expect(fieldNames).toContain('endpoint');
      expect(fieldNames).toContain('apiType');
      expect(fieldNames).toContain('model');
      expect(fieldNames).toContain('advanced');
    });

    test('API Key 字段应该是必需的', () => {
      const schema = adapter.getConfigSchema();
      const apiKeyField = schema.find(f => f.name === 'apiKey');

      expect(apiKeyField).toBeDefined();
      expect(apiKeyField.required).toBe(true);
      expect(apiKeyField.type).toBe('text');
    });

    test('高级配置应该包含温度和 maxTokens', () => {
      const schema = adapter.getConfigSchema();
      const advancedField = schema.find(f => f.name === 'advanced');

      expect(advancedField).toBeDefined();
      expect(advancedField.type).toBe('advanced');
      expect(Array.isArray(advancedField.fields)).toBe(true);

      const fieldNames = advancedField.fields.map(f => f.name);
      expect(fieldNames).toContain('temperature');
      expect(fieldNames).toContain('maxTokens');
    });
  });

  describe('validateUserInput()', () => {
    test('空提示词应该返回错误', () => {
      const result = adapter.validateUserInput({ prompt: '' });

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('提示词不能为空');
    });

    test('有效的提示词应该通过验证', () => {
      const result = adapter.validateUserInput({ prompt: '写一首诗' });

      expect(result.valid).toBe(true);
      expect(result.errors).toBeUndefined();
    });

    test('无效的温度值应该返回错误', () => {
      const result = adapter.validateUserInput({
        prompt: '写一首诗',
        temperature: 5
      });

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('温度必须在 0-2 之间');
    });

    test('有效的温度值应该通过验证', () => {
      const result = adapter.validateUserInput({
        prompt: '写一首诗',
        temperature: 1.5
      });

      expect(result.valid).toBe(true);
    });

    test('无效的 maxTokens 应该返回错误', () => {
      const result = adapter.validateUserInput({
        prompt: '写一首诗',
        maxTokens: 10000
      });

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('最大 Token 数必须在 1-8000 之间');
    });

    test('有效的 maxTokens 应该通过验证', () => {
      const result = adapter.validateUserInput({
        prompt: '写一首诗',
        maxTokens: 2000
      });

      expect(result.valid).toBe(true);
    });
  });

  describe('transformRequest()', () => {
    test('文本生成请求应该格式正确', () => {
      const userInput = {
        prompt: '写一首诗',
        systemPrompt: '你是一个诗人',
        temperature: 0.8,
        maxTokens: 500
      };

      const adapterConfig = {
        apiKey: 'sk-test-key',
        model: 'qwen-turbo',
        apiType: 'text-generation'
      };

      const request = adapter.transformRequest(userInput, adapterConfig);

      expect(request.method).toBe('POST');
      expect(request.url).toContain('compatible-mode/v1/chat/completions');
      expect(request.headers).toHaveProperty('Authorization');
      expect(request.headers.Authorization).toBe('Bearer sk-test-key');

      expect(request.data.model).toBe('qwen-turbo');
      expect(request.data.messages).toEqual([
        { role: 'system', content: '你是一个诗人' },
        { role: 'user', content: '写一首诗' }
      ]);
      expect(request.data.temperature).toBe(0.8);
      expect(request.data.max_tokens).toBe(500);
    });

    test('TTS 请求应该格式正确', () => {
      const userInput = {
        prompt: '你好',
        voice: 'longxiaochun',
        apiType: 'tts'
      };

      const adapterConfig = {
        apiKey: 'sk-test-key',
        model: 'cosyvoice-v1',
        apiType: 'tts'
      };

      const request = adapter.transformRequest(userInput, adapterConfig);

      expect(request.method).toBe('POST');
      expect(request.url).toContain('services/tts/multimodal-generation');
      expect(request.data.model).toBe('cosyvoice-v1');
      expect(request.data.input.text).toBe('你好');
      expect(request.data.parameters.voice).toBe('longxiaochun');
    });

    test('文生图请求应该格式正确', () => {
      const userInput = {
        prompt: 'a beautiful sunset',
        negativePrompt: 'ugly, bad quality',
        size: '1024*768',
        imageCount: 1,
        apiType: 'text2image'
      };

      const adapterConfig = {
        apiKey: 'sk-test-key',
        model: 'flux-pro',
        apiType: 'text2image'
      };

      const request = adapter.transformRequest(userInput, adapterConfig);

      expect(request.method).toBe('POST');
      expect(request.url).toContain('services/aigc/text2image/image-synthesis');
      expect(request.headers).toHaveProperty('X-DashScope-Async', 'enable');
      expect(request.data.model).toBe('flux-pro');
      expect(request.data.input.prompt).toBe('a beautiful sunset');
      expect(request.data.parameters.size).toBe('1024*768');
    });

    test('温度值应该被限制在 0-2 范围内', () => {
      const request1 = adapter.transformRequest(
        { prompt: '测试', temperature: -1 },
        { apiKey: 'test', apiType: 'text-generation' }
      );
      expect(request1.data.temperature).toBe(0);

      const request2 = adapter.transformRequest(
        { prompt: '测试', temperature: 3 },
        { apiKey: 'test', apiType: 'text-generation' }
      );
      expect(request2.data.temperature).toBe(2);
    });

    test('maxTokens 应该被限制在 1-8000 范围内', () => {
      const request1 = adapter.transformRequest(
        { prompt: '测试', maxTokens: -100 },
        { apiKey: 'test', apiType: 'text-generation' }
      );
      expect(request1.data.max_tokens).toBe(1);

      const request2 = adapter.transformRequest(
        { prompt: '测试', maxTokens: 10000 },
        { apiKey: 'test', apiType: 'text-generation' }
      );
      expect(request2.data.max_tokens).toBe(8000);
    });
  });

  describe('transformResponse()', () => {
    test('文本生成响应应该转换正确', () => {
      const apiResponse = {
        model: 'qwen-turbo',
        choices: [
          {
            message: {
              content: '这是一首关于春天的诗'
            }
          }
        ],
        usage: {
          input_tokens: 10,
          output_tokens: 50
        }
      };

      const result = adapter.transformResponse(apiResponse, 'text-generation');

      expect(result.success).toBe(true);
      expect(result.content.text).toBe('这是一首关于春天的诗');
      expect(result.content.model).toBe('qwen-turbo');
      expect(result.content.usage).toBeDefined();
      expect(result.raw).toBe(apiResponse);
    });

    test('TTS 响应应该转换正确', () => {
      const apiResponse = {
        model: 'cosyvoice-v1',
        output: {
          audio_url: 'https://example.com/audio.mp3'
        }
      };

      const result = adapter.transformResponse(apiResponse, 'tts');

      expect(result.success).toBe(true);
      expect(result.content.audioUrl).toBe('https://example.com/audio.mp3');
      expect(result.content.model).toBe('cosyvoice-v1');
    });

    test('文生图响应（同步）应该转换正确', () => {
      const apiResponse = {
        model: 'flux-pro',
        output: {
          task_id: 'task-123',
          results: [
            { url: 'https://example.com/image1.jpg' },
            { url: 'https://example.com/image2.jpg' }
          ]
        }
      };

      const result = adapter.transformResponse(apiResponse, 'text2image');

      expect(result.success).toBe(true);
      expect(result.content.imageUrls).toBeDefined();
      expect(Array.isArray(result.content.imageUrls)).toBe(true);
      expect(result.content.imageUrls.length).toBe(2);
      expect(result.content.taskId).toBe('task-123');
    });

    test('文生图异步响应应该返回任务 ID', () => {
      const apiResponse = {
        model: 'flux-pro',
        output: {
          task_id: 'task-456',
          task_status: 'PENDING'
        }
      };

      const result = adapter.transformResponse(apiResponse, 'text2image');

      expect(result.success).toBe(true);
      expect(result.content.taskId).toBe('task-456');
      expect(result.content.taskStatus).toBe('PENDING');
    });

    test('无效响应应该返回失败', () => {
      const apiResponse = {
        error: 'Some error'
      };

      const result = adapter.transformResponse(apiResponse, 'text-generation');

      expect(result.success).toBe(false);
      expect(result.content.error).toBeDefined();
      expect(result.raw).toBe(apiResponse);
    });

    test('空响应应该返回失败', () => {
      const result = adapter.transformResponse(null);

      expect(result.success).toBe(false);
      expect(result.content.error).toBe('空响应');
    });
  });

  describe('handleError()', () => {
    test('应该处理 API 401 错误', () => {
      const error = new Error('Unauthorized');
      error.response = {
        status: 401,
        statusText: 'Unauthorized',
        data: { message: 'Invalid API Key' }
      };

      const result = adapter.handleError(error);

      expect(result.message).toContain('Invalid API Key');
      expect(result.code).toBe(401);
      expect(result.details).toBeDefined();
    });

    test('应该处理网络超时错误', () => {
      const error = new Error('timeout');
      error.code = 'ECONNABORTED';

      const result = adapter.handleError(error);

      expect(result.message).toContain('超时');
      expect(result.code).toBe('TIMEOUT');
    });

    test('应该处理连接错误', () => {
      const error = new Error('ENOTFOUND');
      error.message = 'getaddrinfo ENOTFOUND example.com';

      const result = adapter.handleError(error);

      // 不是所有错误都会别另处理，部分只是传递原始错误信息
      expect(result).toBeDefined();
      expect(result.message).toBeDefined();
      expect(result.code).toBeDefined();
    });

    test('应该处理未知错误', () => {
      const error = new Error('Some random error');

      const result = adapter.handleError(error);

      expect(result.message).toBe('Some random error');
      expect(result.code).toBe('UNKNOWN_ERROR');
    });
  });
});
