const AdapterFactory = require('../../src/utils/adapters/AdapterFactory');
const APIAdapter = require('../../src/utils/adapters/APIAdapter');

describe('AdapterFactory', () => {
  beforeEach(() => {
    // 重置工厂状态
    AdapterFactory.adapters = {};
  });

  describe('initialize()', () => {
    test('应该初始化工厂并注册至少阿里云适配器', () => {
      AdapterFactory.initialize();

      // 至少应该有阿里云适配器
      expect(AdapterFactory.adapters['alibaba']).toBeDefined();
    });
  });

  describe('getAdapter()', () => {
    beforeEach(() => {
      AdapterFactory.initialize();
    });

    test('应该返回有效的阿里云适配器实例', () => {
      const adapter = AdapterFactory.getAdapter('alibaba');

      expect(adapter).toBeDefined();
      expect(adapter instanceof APIAdapter).toBe(true);
    });

    test('大小写不敏感', () => {
      const adapter1 = AdapterFactory.getAdapter('ALIBABA');
      const adapter2 = AdapterFactory.getAdapter('alibaba');

      expect(adapter1.getAdapterInfo().name).toBe(adapter2.getAdapterInfo().name);
    });

    test('不支持的模型类型应该抛出错误', () => {
      expect(() => {
        AdapterFactory.getAdapter('unknown-model');
      }).toThrow();
    });
  });

  describe('getSchema()', () => {
    beforeEach(() => {
      AdapterFactory.initialize();
    });

    test('应该返回阿里云的正确 Schema', () => {
      const schema = AdapterFactory.getSchema('alibaba');

      expect(Array.isArray(schema)).toBe(true);
      expect(schema.length).toBeGreaterThan(0);
    });

    test('Schema 应该包含必需的字段', () => {
      const schema = AdapterFactory.getSchema('alibaba');
      const fieldNames = schema.map(f => f.name);

      expect(fieldNames).toContain('apiKey');
      expect(fieldNames).toContain('endpoint');
    });
  });

  describe('getSupportedTypes()', () => {
    beforeEach(() => {
      AdapterFactory.initialize();
    });

    test('应该返回支持的模型类型列表', () => {
      const types = AdapterFactory.getSupportedTypes();

      expect(Array.isArray(types)).toBe(true);
      expect(types.length).toBeGreaterThan(0);
    });

    test('应该包含阿里云适配器类型', () => {
      const types = AdapterFactory.getSupportedTypes();

      expect(types).toContain('alibaba');
    });
  });

  describe('getAllAdapterInfo()', () => {
    beforeEach(() => {
      AdapterFactory.initialize();
    });

    test('应该返回所有适配器的信息', () => {
      const info = AdapterFactory.getAllAdapterInfo();

      expect(info).toBeDefined();
      expect(typeof info).toBe('object');
    });

    test('应该包含阿里云适配器信息', () => {
      const info = AdapterFactory.getAllAdapterInfo();

      expect(info['alibaba']).toBeDefined();
      expect(info['alibaba'].name).toContain('Alibaba');
    });

    test('每个适配器信息应该有基本字段', () => {
      const info = AdapterFactory.getAllAdapterInfo();

      for (const [type, adapterInfo] of Object.entries(info)) {
        expect(adapterInfo).toHaveProperty('name');
        expect(adapterInfo).toHaveProperty('version');
      }
    });
  });

  describe('registerAdapter()', () => {
    test('应该注册新的适配器', () => {
      // 创建一个虚拟适配器类
      class TestAdapter extends APIAdapter {
        getAdapterInfo() {
          return { name: 'Test', version: '1.0' };
        }
        async validateConnection() {}
        transformRequest() {}
        transformResponse() {}
        getConfigSchema() {
          return [];
        }
      }

      AdapterFactory.registerAdapter('test', TestAdapter);

      expect(AdapterFactory.adapters['test']).toBe(TestAdapter);
    });

    test('不应该重复注册同一类型的适配器', () => {
      class TestAdapter extends APIAdapter {
        getAdapterInfo() {
          return { name: 'Test', version: '1.0' };
        }
        async validateConnection() {}
        transformRequest() {}
        transformResponse() {}
        getConfigSchema() {
          return [];
        }
      }

      AdapterFactory.registerAdapter('test2', TestAdapter);

      expect(() => {
        AdapterFactory.registerAdapter('test2', TestAdapter);
      }).toThrow();
    });

    test('应该验证适配器有必需的方法', () => {
      // 创建一个不完整的适配器类
      class InvalidAdapter {
        // 缺少 getConfigSchema
      }

      expect(() => {
        AdapterFactory.registerAdapter('invalid', InvalidAdapter);
      }).toThrow();
    });
  });

  describe('unregisterAdapter()', () => {
    test('应该注销已注册的适配器', () => {
      AdapterFactory.initialize();

      // 先检查是否有适配器
      if (AdapterFactory.adapters['alibaba']) {
        const success = AdapterFactory.unregisterAdapter('alibaba');

        expect(success).toBe(true);
        expect(AdapterFactory.adapters['alibaba']).toBeUndefined();
      }
    });

    test('注销不存在的适配器应该返回 false', () => {
      const success = AdapterFactory.unregisterAdapter('nonexistent');

      expect(success).toBe(false);
    });
  });

  describe('isSupported()', () => {
    beforeEach(() => {
      AdapterFactory.initialize();
    });

    test('应该支持已注册的模型类型', () => {
      expect(AdapterFactory.isSupported('alibaba')).toBe(true);
    });

    test('不应该支持未注册的模型类型', () => {
      expect(AdapterFactory.isSupported('unknown')).toBe(false);
    });

    test('应该大小写不敏感', () => {
      expect(AdapterFactory.isSupported('ALIBABA')).toBe(true);
    });
  });

  describe('getStatus()', () => {
    beforeEach(() => {
      AdapterFactory.initialize();
    });

    test('应该返回工厂状态信息', () => {
      const status = AdapterFactory.getStatus();

      expect(status).toHaveProperty('initialized');
      expect(status).toHaveProperty('supportedCount');
      expect(status).toHaveProperty('supported');
      expect(status).toHaveProperty('info');
    });

    test('初始化后 initialized 应该为 true', () => {
      const status = AdapterFactory.getStatus();

      expect(status.initialized).toBe(true);
    });

    test('supportedCount 应该至少是 1', () => {
      const status = AdapterFactory.getStatus();

      expect(status.supportedCount).toBeGreaterThanOrEqual(1);
    });

    test('supported 应该包含阿里云', () => {
      const status = AdapterFactory.getStatus();

      expect(status.supported).toContain('alibaba');
    });
  });
});
