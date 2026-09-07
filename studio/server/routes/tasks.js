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

// 手动结束执行中的任务：只改状态位，慢在途的执行器随后自行终止（update/complete 有状态守卫，不会复活）
// 用途：失败重试链太慢（如 DNS/401 每次等满超时）时，用户不必干等十几分钟全局锁
router.post('/:id/cancel', (req, res) => {
  const task = taskService.getById(req.params.id);
  if (!task) return res.status(404).json({ error: '任务不存在' });
  if (!['running', 'pending'].includes(task.status)) {
    return res.status(409).json({ error: `任务已是「${task.status}」状态，无需结束` });
  }
  taskService.fail(task.id, { error: '用户手动结束' });
  res.json({ success: true, message: '任务已结束' });
});

module.exports = router;
