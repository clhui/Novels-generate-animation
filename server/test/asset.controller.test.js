/**
 * 资产控制器单元测试
 */
jest.mock('../db/sqlite', () => ({
  db: {
    prepare: jest.fn(() => ({
      all: jest.fn(() => []),
      get: jest.fn(() => null),
      run: jest.fn(() => ({ changes: 1 })),
    })),
  },
}));

jest.mock('uuid', () => ({ v4: () => 'test-asset-uuid' }));

const assetController = require('../controllers/asset.controller');

describe('AssetController', () => {
  let req, res;

  beforeEach(() => {
    req = { params: {}, body: {}, query: {} };
    res = {
      json: jest.fn(),
      status: jest.fn(() => res),
    };
    jest.clearAllMocks();
  });

  describe('list', () => {
    it('应返回项目资产列表', () => {
      req.params.id = 'project-1';
      const mockAssets = [
        { id: 'a1', name: '叶文洁', type: 'character' },
        { id: 'a2', name: '红岸基地', type: 'scene' },
      ];
      const { db } = require('../db/sqlite');
      db.prepare.mockReturnValue({ all: jest.fn(() => mockAssets) });

      assetController.list(req, res);

      expect(res.json).toHaveBeenCalled();
      const args = res.json.mock.calls[0][0];
      expect(args.length).toBe(2);
    });

    it('应按类型过滤', () => {
      req.params.id = 'project-1';
      req.query.type = 'character';
      assetController.list(req, res);

      const { db } = require('../db/sqlite');
      const prep = db.prepare;
      expect(prep).toHaveBeenCalled();
      const sql = prep.mock.calls[0][0];
      expect(sql).toContain('type = ?');
    });
  });

  describe('create', () => {
    it('缺少必填字段应返回 400', () => {
      req.params.id = 'project-1';
      req.body = { name: '只有名字' };
      assetController.create(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('应创建角色资产并返回 201', () => {
      req.params.id = 'project-1';
      req.body = {
        type: 'character',
        name: '叶文洁',
        description: '女主角',
        appearance_prompt: '中年女性，短发',
        personality_prompt: '冷静理性',
      };

      const { db } = require('../db/sqlite');
      db.prepare.mockReturnValue({
        run: jest.fn(),
        get: jest.fn(() => ({ id: 'test-asset-uuid', ...req.body })),
      });

      assetController.create(req, res);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalled();
    });
  });

  describe('batch', () => {
    it('ids 参数无效应返回 400', () => {
      req.params.id = 'project-1';
      req.body = { action: 'delete', ids: null };
      assetController.batch(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('批量删除应成功', () => {
      req.params.id = 'project-1';
      req.body = { action: 'delete', ids: ['a1', 'a2'] };
      const { db } = require('../db/sqlite');
      db.prepare.mockReturnValue({ run: jest.fn() });

      assetController.batch(req, res);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: true })
      );
    });
  });
});
