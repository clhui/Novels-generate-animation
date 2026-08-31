/**
 * 任务路由
 */
const { Router } = require('express');
const taskService = require('../services/taskService');

const router = Router();

// 任务列表（可按项目/状态过滤）
router.get('/', (req, res) => {
  const { projectId, status, limit } = req.query;
  res.json(taskService.list({ projectId, status, limit }));
});

// 任务详情
router.get('/:id', (req, res) => {
  const task = taskService.getById(req.params.id);
  if (!task) return res.status(404).json({ error: '任务不存在' });
  res.json(task);
});

module.exports = router;
