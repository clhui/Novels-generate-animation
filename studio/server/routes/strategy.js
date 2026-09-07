/**
 * 改编战略路由（项目级企划工具）
 * 与 projects.js 的 analyze/adaptation 同款同步 await 模式（前端 loading 自管）。
 */
const { Router } = require('express');
const projectService = require('../services/projectService');
const strategyService = require('../services/strategyService');

const router = Router();

function requireProject(req, res, next) {
  const project = projectService.getById(req.params.projectId);
  if (!project) return res.status(404).json({ error: '项目不存在' });
  req.project = project;
  next();
}

// 企划书 + 决策 + 完成度 + 软校验
router.get('/:projectId', requireProject, (req, res) => {
  res.json(strategyService.getStrategySummary(req.params.projectId));
});

// 全量 AI 生成 7 模块
router.post('/:projectId/generate', requireProject, async (req, res) => {
  try {
    res.json(await strategyService.generateStrategy(req.params.projectId, req.body || {}));
  } catch (e) {
    res.status(500).json({ error: e.message || '生成改编战略失败' });
  }
});

// 单模块重生成
router.post('/:projectId/modules/:moduleKey/regenerate', requireProject, async (req, res) => {
  try {
    res.json(await strategyService.regenerateModule(req.params.projectId, req.params.moduleKey, req.body || {}));
  } catch (e) {
    res.status(500).json({ error: e.message || '重生成模块失败' });
  }
});

// 决策日志查询
router.get('/:projectId/decisions', requireProject, (req, res) => {
  res.json(strategyService.listDecisions(req.params.projectId, req.query || {}));
});

// 下游产物过期检测（改编稿/拆分/资产提示词/分镜 是否早于战略最后修订时间）
router.get('/:projectId/downstream-staleness', requireProject, (req, res) => {
  res.json(strategyService.downstreamStaleness(req.params.projectId));
});

// 决策拍板（采纳/修改/拒绝）
router.post('/:projectId/decisions', requireProject, async (req, res) => {
  try {
    res.json(await strategyService.decide(req.params.projectId, req.body || {}));
  } catch (e) {
    res.status(400).json({ error: e.message || '决策拍板失败' });
  }
});

// 顶层元信息（载体/观众/状态/备注，含定稿）
router.put('/:projectId/meta', requireProject, (req, res) => {
  res.json(strategyService.updateMeta(req.params.projectId, req.body || {}));
});

// 导出企划书（json / markdown）
router.post('/:projectId/export', requireProject, (req, res) => {
  res.json(strategyService.exportSummary(req.params.projectId, req.body?.format || 'json'));
});

module.exports = router;
