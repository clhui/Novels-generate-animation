/**
 * 流水线路由
 */
const { Router } = require('express');
const pipelineService = require('../services/pipelineService');
const taskService = require('../services/taskService');
const { broadcast } = require('../ws');

const router = Router();

// 获取流水线状态
router.get('/project/:projectId', (req, res) => {
  res.json(pipelineService.getPipeline(req.params.projectId));
});

// 执行步骤（异步执行 + WS 进度 + tasks 持久化）
router.post('/project/:projectId/step', async (req, res) => {
  const { step, force, params, saveAsDefault } = req.body || {};
  if (!step) return res.status(400).json({ error: '缺少步骤参数' });

  const task = taskService.create({ projectId: req.params.projectId, taskType: 'pipeline', targetType: 'project', targetId: req.params.projectId });
  res.json({ success: true, message: '步骤已开始执行', step, taskId: task.id });

  const push = (progress, message) => {
    taskService.update(task.id, { progress, message });
    broadcast({ type: 'pipeline-progress', projectId: req.params.projectId, step, taskId: task.id, progress, message });
  };

  try {
    await pipelineService.executeStep(req.params.projectId, step, push, {
      force: !!force,
      params: params || {},
      saveAsDefault: !!saveAsDefault,
    });
    taskService.complete(task.id);
    push(100, '步骤完成');
  } catch (e) {
    taskService.fail(task.id, { error: e.message });
    push(0, e.message);
  }
});

// 仅重刷所有分镜的 H3（Ref2VA）提示词，不动分镜本身
router.post('/project/:projectId/storyboard-h3', async (req, res) => {
  const task = taskService.create({ projectId: req.params.projectId, taskType: 'pipeline', targetType: 'project', targetId: req.params.projectId });
  res.json({ success: true, message: 'H3 提示词生成已开始', taskId: task.id });
  const push = (progress, message) => {
    taskService.update(task.id, { progress, message });
    broadcast({ type: 'pipeline-progress', projectId: req.params.projectId, step: 'storyboard', taskId: task.id, progress, message });
  };
  try {
    push(10, '生成 H3 分镜提示词...');
    const filled = await pipelineService.generateStoryboardH3(req.params.projectId);
    taskService.complete(task.id);
    push(100, `完成：${filled} 个分镜已生成 H3 提示词`);
  } catch (e) {
    taskService.fail(task.id, { error: e.message });
    push(0, e.message);
  }
});

// 用分镜的 H3 提示词 + 参考图生成 H3 参考生视频（结果写 scenes.video_path）
router.post('/scene/:sceneId/h3-video', async (req, res) => {
  const task = taskService.create({ taskType: 'pipeline', targetType: 'scene', targetId: req.params.sceneId });
  res.json({ success: true, message: 'H3 视频生成已开始', taskId: task.id });
  const push = (progress, message) => {
    taskService.update(task.id, { progress, message });
    broadcast({ type: 'pipeline-progress', projectId: req.params.projectId || '', step: 'generation', taskId: task.id, progress, message });
  };
  try {
    push(10, '生成 H3 参考生视频...');
    const url = await pipelineService.generateSceneH3Video(req.params.sceneId);
    taskService.complete(task.id);
    push(100, 'H3 视频生成完成');
  } catch (e) {
    taskService.fail(task.id, { error: e.message });
    push(0, e.message);
  }
});

module.exports = router;
