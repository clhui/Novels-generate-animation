/**
 * API 集成测试
 * 测试完整的请求-响应流程
 */
const request = require('supertest');
const express = require('express');

// Mock 数据库层
jest.mock('../db/sqlite', () => {
  const original = jest.requireActual('../db/sqlite');
  return {
    db: {
      prepare: jest.fn(() => ({
        all: jest.fn(() => []),
        get: jest.fn(() => ({
          id: 'test-123',
          title: '测试项目',
          status: 'draft',
          current_step: 1,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })),
        run: jest.fn(() => ({ changes: 1, lastInsertRowid: 1 })),
      })),
      exec: jest.fn(),
      pragma: jest.fn(),
    },
  };
});

jest.mock('../ws/progress.handler', () => ({
  setupWebSocket: jest.fn(),
  broadcast: jest.fn(),
}));

const routes = require('../routes');

// 创建测试 app
function createTestApp() {
  const app = express();
  app.use(express.json());
  app.use('/api', routes);
  return app;
}

describe('API Integration', () => {
  let app;

  beforeAll(() => {
    app = createTestApp();
  });

  describe('GET /api/health', () => {
    it('应返回健康状态', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
    });
  });

  describe('Projects API', () => {
    it('GET /api/projects 应返回项目列表', async () => {
      const res = await request(app).get('/api/projects');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('GET /api/projects/:id 应返回项目详情', async () => {
      const res = await request(app).get('/api/projects/test-123');
      expect(res.status).toBe(200);
      expect(res.body.title).toBe('测试项目');
    });

    it('POST /api/projects 缺少 title 应返回 400', async () => {
      const res = await request(app).post('/api/projects').send({});
      expect(res.status).toBe(400);
    });
  });

  describe('Assets API', () => {
    it('GET /api/projects/:id/assets 应返回资产列表', async () => {
      const res = await request(app).get('/api/projects/test-123/assets');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('POST /api/projects/:id/assets 缺少必填字段应返回 400', async () => {
      const res = await request(app)
        .post('/api/projects/test-123/assets')
        .send({ name: '无类型' });
      expect(res.status).toBe(400);
    });
  });

  describe('Pipeline API', () => {
    it('GET /api/projects/:id/pipeline 应返回流水线状态', async () => {
      const res = await request(app).get('/api/projects/test-123/pipeline');
      expect(res.status).toBe(200);
      expect(res.body.pipeline).toBeDefined();
      expect(res.body.pipeline.length).toBe(7);
    });
  });

  describe('Adapters API', () => {
    it('GET /api/api-configs 应返回配置列表', async () => {
      const res = await request(app).get('/api/api-configs');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('GET /api/adapters/openai/capabilities 应返回能力列表', async () => {
      const res = await request(app).get('/api/adapters/openai/capabilities');
      expect(res.status).toBe(200);
      expect(res.body.capabilities).toBeDefined();
    });
  });

  describe('404 处理', () => {
    it('未匹配路由应返回 404', async () => {
      const res = await request(app).get('/api/non-existent-route');
      expect(res.status).toBe(404);
    });
  });
});
