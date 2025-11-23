const APIAdapter = require('../../src/utils/adapters/APIAdapter');

describe('APIAdapter', () => {
  describe('抽象方法检查', () => {
    let adapter;

    beforeEach(() => {
      adapter = new APIAdapter();
    });

    test('getAdapterInfo() 应该抛出错误', () => {
      expect(() => {
        adapter.getAdapterInfo();
      }).toThrow('getAdapterInfo() must be implemented by subclass');
    });

    test('validateConnection() 应该抛出错误', async () => {
      await expect(adapter.validateConnection({})).rejects.toThrow('validateConnection() must be implemented by subclass');
    });

    test('transformRequest() 应该抛出错误', () => {
      expect(() => {
        adapter.transformRequest({}, {});
      }).toThrow('transformRequest() must be implemented by subclass');
    });

    test('transformResponse() 应该抛出错误', () => {
      expect(() => {
        adapter.transformResponse({});
      }).toThrow('transformResponse() must be implemented by subclass');
    });

    test('getConfigSchema() 应该抛出错误', () => {
      expect(() => {
        adapter.getConfigSchema();
      }).toThrow('getConfigSchema() must be implemented by subclass');
    });
  });

  describe('validateUserInput() 默认实现', () => {
    let adapter;

    beforeEach(() => {
      adapter = new APIAdapter();
    });

    test('空提示词应该返回无效', () => {
      const result = adapter.validateUserInput({ prompt: '' });

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('提示词不能为空');
    });

    test('空字符串提示词应该返回无效', () => {
      const result = adapter.validateUserInput({ prompt: '   ' });

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('提示词不能为空');
    });

    test('有效提示词应该返回有效', () => {
      const result = adapter.validateUserInput({ prompt: 'Hello world' });

      expect(result.valid).toBe(true);
      expect(result.errors).toBeUndefined();
    });

    test('没有 prompt 字段应该返回无效', () => {
      const result = adapter.validateUserInput({});

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('提示词不能为空');
    });
  });

  describe('handleError() 默认实现', () => {
    let adapter;

    beforeEach(() => {
      adapter = new APIAdapter();
    });

    test('应该处理 API 响应错误', () => {
      const error = new Error('API Error');
      error.response = {
        status: 400,
        statusText: 'Bad Request',
        data: { message: 'Invalid input' }
      };

      const result = adapter.handleError(error);

      expect(result.message).toContain('400');
      expect(result.code).toBe(400);
      expect(result.details).toEqual({ message: 'Invalid input' });
    });

    test('应该处理网络请求失败', () => {
      const error = new Error('Network Error');
      error.request = true;

      const result = adapter.handleError(error);

      expect(result.message).toContain('网络错误');
      expect(result.code).toBe('NETWORK_ERROR');
    });

    test('应该处理其他类型的错误', () => {
      const error = new Error('Some error');

      const result = adapter.handleError(error);

      expect(result.message).toBe('Some error');
      expect(result.code).toBe('UNKNOWN_ERROR');
    });
  });

  describe('具体实现测试', () => {
    let concreteAdapter;

    class ConcreteAdapter extends APIAdapter {
      getAdapterInfo() {
        return {
          name: 'Test Adapter',
          version: '1.0.0',
          description: 'A test adapter'
        };
      }

      async validateConnection(config) {
        if (!config.apiKey) {
          return { success: false, message: 'Missing API Key' };
        }
        return { success: true, message: 'Valid' };
      }

      transformRequest(userInput, adapterConfig) {
        return {
          method: 'POST',
          url: 'https://api.example.com/test',
          headers: {
            'Authorization': `Bearer ${adapterConfig.apiKey}`
          },
          data: {
            prompt: userInput.prompt
          }
        };
      }

      transformResponse(apiResponse) {
        return {
          success: true,
          content: {
            text: apiResponse.result
          },
          raw: apiResponse
        };
      }

      getConfigSchema() {
        return [
          {
            name: 'apiKey',
            label: 'API Key',
            type: 'text',
            required: true
          }
        ];
      }
    }

    beforeEach(() => {
      concreteAdapter = new ConcreteAdapter();
    });

    test('应该能够实现所有必需的方法', () => {
      const info = concreteAdapter.getAdapterInfo();
      expect(info.name).toBe('Test Adapter');

      const schema = concreteAdapter.getConfigSchema();
      expect(schema.length).toBeGreaterThan(0);

      const request = concreteAdapter.transformRequest(
        { prompt: 'test' },
        { apiKey: 'test-key' }
      );
      expect(request.method).toBe('POST');

      const response = concreteAdapter.transformResponse({ result: 'test result' });
      expect(response.success).toBe(true);
    });

    test('应该继承 validateUserInput 默认实现', () => {
      const result = concreteAdapter.validateUserInput({ prompt: 'test' });
      expect(result.valid).toBe(true);
    });

    test('应该继承 handleError 默认实现', () => {
      const error = new Error('Test error');
      const result = concreteAdapter.handleError(error);
      expect(result.message).toBe('Test error');
    });
  });
});
