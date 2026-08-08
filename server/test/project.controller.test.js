/**
 * 项目控制器单元测试
 */
const { db } = require('../db/sqlite');

// Mock 数据库
jest.mock('../db/sqlite', () => ({
  db: {
    prepare: jest.fn(() => ({
      all: jest.fn(() => []),
      get: jest.fn(() => null),
      run: jest.fn(() => ({ changes: 1 })),
    })),
    exec: jest.fn(),
    pragma: jest.fn(),
  },
}));

jest.mock('uuid', () => ({ v4: () => 'test-uuid-123' }));

const projectController = require('../controllers/project.controller');

describe('ProjectController', () => {
  let req, res;

  beforeEach(() => {
    req = { params: {}, body: {} };
    res = {
      json: jest.fn(),
      status: jest.fn(() => res),
    };
  });

  describe('list', () => {
    it('应该返回项目列表', () => {
      const mockProjects = [
        { id: '1', title: '测试项目', status: 'draft', current_step: 1 },
      ];
      db.prepare.mockReturnValue({
        all: jest.fn(() => mockProjects),
      });

      projectController.list(req, res);

      expect(res.json).toHaveBeenCalled();
      const result = res.json.mock.calls[0][0];
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(1);
      expect(result[0].title).toBe('测试项目');
    });
  });

  describe('create', () => {
    it('缺少 title 应返回 400', () => {
      req.body = {};
      projectController.create(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('应创建项目并返回 201', () => {
      req.body = { title: '新项目', author: '测试', genre: '科幻', content: '正文...' };

      db.prepare.mockReturnValue({
        run: jest.fn(),
        get: jest.fn(() => ({
          id: 'test-uuid-123',
          title: '新项目',
          author: '测试',
          genre: '科幻',
          content: '正文...',
          status: 'draft',
          current_step: 1,
        })),
      });

      projectController.create(req, res);

      expect(res.status).toHaveBeenCalledWith(201);
      const result = res.json.mock.calls?.[0]?.[0] || res.status.mock.results?.[0]?.value?.json?.mock?.calls?.[0]?.[0];
      // 检查至少调用了 json
      expect(res.json).toHaveBeenCalled();
    });
  });

  describe('getById', () => {
    it('项目存在应返回项目', () => {
      req.params.id = 'test-1';
      const mockProject = { id: 'test-1', title: '测试', status: 'draft' };
      db.prepare.mockReturnValue({
        get: jest.fn(() => mockProject),
      });

      projectController.getById(req, res);

      expect(res.json).toHaveBeenCalled();
    });

    it('项目不存在应返回 404', () => {
      req.params.id = 'non-existent';
      db.prepare.mockReturnValue({
        get: jest.fn(() => null),
      });

      projectController.getById(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('remove', () => {
    it('应删除项目及相关数据', () => {
      req.params.id = 'test-1';
      const runMock = jest.fn();
      db.prepare.mockReturnValue({ run: runMock });

      projectController.remove(req, res);

      // 应删除 assets, episodes, scenes, novels
      expect(runMock).toHaveBeenCalledTimes(4);
      expect(res.json).toHaveBeenCalledWith({ success: true });
    });
  });
});
