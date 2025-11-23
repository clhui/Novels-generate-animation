/**
 * 适配器集成测试
 * 测试适配器在实际场景中的工作情况
 */

const AdapterFactory = require('../../src/utils/adapters/AdapterFactory');

describe('适配器集成测试', () => {
  beforeEach(() => {
    AdapterFactory.initialize();
  });

  describe('完整工作流测试', () => {
    test('应该能够完成完整的阿里云文本生成流程', () => {
      // 1. 获取适配器
      const adapter = AdapterFactory.getAdapter('alibaba');
      expect(adapter).toBeDefined();

      // 2. 验证适配器信息
      const info = adapter.getAdapterInfo();
      expect(info.name).toContain('Alibaba');
      expect(info.supportedApiTypes).toContain('text-generation');

      // 3. 获取配置 Schema
      const schema = adapter.getConfigSchema();
      expect(schema.length).toBeGreaterThan(0);
      expect(schema.find(f => f.name === 'apiKey')).toBeDefined();

      // 4. 验证用户输入
      const userInput = {
        prompt: '写一个关于春天的短故事',
        temperature: 0.8,
        maxTokens: 1000
      };
      
      const validation = adapter.validateUserInput(userInput);
      expect(validation.valid).toBe(true);

      // 5. 转换请求格式
      const adapterConfig = {
        apiKey: 'sk-test-key',
        model: 'qwen-turbo',
        apiType: 'text-generation'
      };

      const request = adapter.transformRequest(userInput, adapterConfig);
      expect(request).toHaveProperty('method', 'POST');
      expect(request).toHaveProperty('url');
      expect(request).toHaveProperty('headers');
      expect(request).toHaveProperty('data');

      // 6. 模拟转换响应
      const mockApiResponse = {
        model: 'qwen-turbo',
        choices: [
          {
            message: {
              content: '这是一个春天的故事...'
            }
          }
        ],
        usage: {
          input_tokens: 10,
          output_tokens: 50
        }
      };

      const response = adapter.transformResponse(mockApiResponse, 'text-generation');
      expect(response.success).toBe(true);
      expect(response.content.text).toBeDefined();
      expect(response.content.text).toContain('春天');
    });

    test('应该能够完成阿里云 TTS 工作流', () => {
      const adapter = AdapterFactory.getAdapter('alibaba');

      const userInput = {
        prompt: '你好，这是一条测试文本',
        voice: 'longxiaochun',
        apiType: 'tts'
      };

      const validation = adapter.validateUserInput(userInput);
      expect(validation.valid).toBe(true);

      const adapterConfig = {
        apiKey: 'sk-test-key',
        model: 'cosyvoice-v1',
        apiType: 'tts'
      };

      const request = adapter.transformRequest(userInput, adapterConfig);
      expect(request.data.input.text).toBe(userInput.prompt);
      expect(request.data.parameters.voice).toBe('longxiaochun');

      // 模拟 TTS 响应
      const mockResponse = {
        model: 'cosyvoice-v1',
        output: {
          audio_url: 'https://example.com/audio.mp3'
        }
      };

      const transformed = adapter.transformResponse(mockResponse, 'tts');
      expect(transformed.success).toBe(true);
      expect(transformed.content.audioUrl).toBe('https://example.com/audio.mp3');
    });

    test('应该能够完成阿里云文生图工作流', () => {
      const adapter = AdapterFactory.getAdapter('alibaba');

      const userInput = {
        prompt: 'a beautiful sunset',
        negativePrompt: 'ugly, bad quality',
        size: '1024*768',
        imageCount: 1,
        apiType: 'text2image'
      };

      const validation = adapter.validateUserInput(userInput);
      expect(validation.valid).toBe(true);

      const adapterConfig = {
        apiKey: 'sk-test-key',
        model: 'flux-pro',
        apiType: 'text2image'
      };

      const request = adapter.transformRequest(userInput, adapterConfig);
      expect(request.headers['X-DashScope-Async']).toBe('enable');
      expect(request.data.input.prompt).toBe(userInput.prompt);

      // 模拟异步任务响应
      const mockAsyncResponse = {
        model: 'flux-pro',
        output: {
          task_id: 'task-12345',
          task_status: 'PENDING'
        }
      };

      const asyncTransformed = adapter.transformResponse(mockAsyncResponse, 'text2image');
      expect(asyncTransformed.success).toBe(true);
      expect(asyncTransformed.content.taskId).toBe('task-12345');

      // 模拟完成响应
      const mockCompletedResponse = {
        model: 'flux-pro',
        output: {
          task_id: 'task-12345',
          results: [
            { url: 'https://example.com/image1.jpg' },
            { url: 'https://example.com/image2.jpg' }
          ]
        }
      };

      const completedTransformed = adapter.transformResponse(mockCompletedResponse, 'text2image');
      expect(completedTransformed.success).toBe(true);
      expect(completedTransformed.content.imageUrls).toHaveLength(2);
    });
  });

  describe('多适配器管理', () => {
    test('工厂应该能够管理多个适配器', () => {
      const supportedTypes = AdapterFactory.getSupportedTypes();
      expect(supportedTypes).toContain('alibaba');

      // 应该能够获取所有适配器的信息
      const allInfo = AdapterFactory.getAllAdapterInfo();
      expect(allInfo['alibaba']).toBeDefined();

      // 应该能够检查支持情况
      expect(AdapterFactory.isSupported('alibaba')).toBe(true);
      expect(AdapterFactory.isSupported('unknown')).toBe(false);
    });

    test('应该能够获取不同适配器的 Schema', () => {
      const alibabaSchema = AdapterFactory.getSchema('alibaba');
      expect(alibabaSchema).toBeDefined();
      expect(Array.isArray(alibabaSchema)).toBe(true);

      // 应该对不存在的适配器抛出错误
      expect(() => {
        AdapterFactory.getSchema('nonexistent');
      }).toThrow();
    });
  });

  describe('错误处理', () => {
    test('应该正确处理无效的 API Key', () => {
      const adapter = AdapterFactory.getAdapter('alibaba');

      const error = new Error('API Key 无效');
      error.response = {
        status: 401,
        statusText: 'Unauthorized',
        data: { message: 'Invalid API Key' }
      };

      const handled = adapter.handleError(error);
      expect(handled.code).toBe(401);
      expect(handled.message).toContain('API');
    });

    test('应该正确处理网络超时', () => {
      const adapter = AdapterFactory.getAdapter('alibaba');

      const error = new Error('timeout');
      error.code = 'ECONNABORTED';

      const handled = adapter.handleError(error);
      expect(handled.code).toBe('TIMEOUT');
      expect(handled.message).toContain('超时');
    });
  });
});
