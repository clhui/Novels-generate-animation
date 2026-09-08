/**
 * 流水线路由
 */
const { Router } = require('express');
const pipelineService = require('../services/pipelineService');
const taskService = require('../services/taskService');
const { db } = require('../db');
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

  // message 在首轮进度推送前暂存 step key：前端断线重连后靠 /api/tasks?status=running 重建 running 状态（见 projectStore.syncRunningFromServer）
  const task = taskService.create({ projectId: req.params.projectId, taskType: 'pipeline', targetType: 'project', targetId: req.params.projectId, message: step });
  res.json({ success: true, message: '步骤已开始执行', step, taskId: task.id });

  // push 带可选 error 标记：失败事件要能让前端把 running 状态清掉（否则按钮永远转圈）
  const push = (progress, message, error) => {
    taskService.update(task.id, { progress, message });
    broadcast({ type: 'pipeline-progress', projectId: req.params.projectId, step, taskId: task.id, progress, message, ...(error ? { error: true } : {}) });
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
    push(0, e.message, true);
  }
});

// 仅为单集生成分镜（每集各自的「生成本集分镜」按钮；不动其他集的分镜）
router.post('/project/:projectId/episode/:episodeId/storyboard', async (req, res) => {
  const project = db.prepare('SELECT id FROM projects WHERE id = ?').get(req.params.projectId);
  if (!project) return res.status(404).json({ error: '项目不存在' });
  const task = taskService.create({ projectId: req.params.projectId, taskType: 'pipeline', targetType: 'episode', targetId: req.params.episodeId });
  res.json({ success: true, message: '本集分镜生成已开始', taskId: task.id });
  const push = (progress, message, error) => {
    taskService.update(task.id, { progress, message });
    broadcast({ type: 'pipeline-progress', projectId: req.params.projectId, step: 'storyboard', taskId: task.id, progress, message, ...(error ? { error: true } : {}) });
  };
  try {
    push(10, '生成本集分镜...');
    const total = await pipelineService.generateStoryboards(project, push, {
      episodeId: req.params.episodeId,
      configId: req.body?.configId,
      temperature: req.body?.temperature,
    });
    taskService.complete(task.id);
    push(100, `本集分镜完成（${total} 个）`);
  } catch (e) {
    taskService.fail(task.id, { error: e.message });
    push(0, e.message, true);
  }
});

// 重新提炼机位：删掉项目现有机位，按当前分镜内容重新归纳 3-8 个机位并逐镜绑定（force 重跑，不破坏分镜）
router.post('/project/:projectId/reposition', async (req, res) => {
  const project = db.prepare('SELECT id FROM projects WHERE id = ?').get(req.params.projectId);
  if (!project) return res.status(404).json({ error: '项目不存在' });
  const scenes = db.prepare('SELECT COUNT(*) c FROM scenes WHERE project_id = ?').get(req.params.projectId).c;
  if (!scenes) return res.status(400).json({ error: '当前项目还没有分镜，先生成分镜再提炼机位' });
  const task = taskService.create({ projectId: req.params.projectId, taskType: 'pipeline', targetType: 'project', targetId: req.params.projectId, message: 'reposition' });
  res.json({ success: true, message: '机位提炼已开始', taskId: task.id });
  const push = (progress, message, error) => {
    taskService.update(task.id, { progress, message });
    broadcast({ type: 'pipeline-progress', projectId: req.params.projectId, step: 'storyboard', taskId: task.id, progress, message, ...(error ? { error: true } : {}) });
  };
  try {
    const n = await pipelineService.deriveAndBindCameraPositions(project, push, { force: true, configId: req.body?.configId, temperature: req.body?.temperature });
    taskService.complete(task.id);
    push(100, `机位提炼完成（${n} 个机位，逐镜绑定）`);
  } catch (e) {
    taskService.fail(task.id, { error: e.message });
    push(0, e.message, true);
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
    const filled = await pipelineService.generateStoryboardH3(req.params.projectId, req.body?.params || {});
    taskService.complete(task.id);
    push(100, `完成：${filled} 个分镜已生成 H3 提示词`);
  } catch (e) {
    taskService.fail(task.id, { error: e.message });
    push(0, e.message);
  }
});

// H3 弹窗「自动挂载参考图 + 提示词引用对账」预览（与生成注入同源，只读无副作用）
router.get('/scene/:sceneId/h3-refs', (req, res) => {
  try {
    res.json(pipelineService.sceneH3RefsPreview(req.params.sceneId));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// 基于当前镜头脚本重生成单分镜 H3 提示词（对齐参考媒体编号）
router.post('/scene/:sceneId/h3-prompt', async (req, res) => {
  const sc = db.prepare('SELECT project_id FROM scenes WHERE id = ?').get(req.params.sceneId);
  const projectId = sc?.project_id || '';
  const task = taskService.create({ projectId, taskType: 'pipeline', targetType: 'scene', targetId: req.params.sceneId });
  res.json({ success: true, message: 'H3 提示词重生成已开始', taskId: task.id });
  const push = (progress, message) => {
    taskService.update(task.id, { progress, message });
    broadcast({ type: 'pipeline-progress', projectId, step: 'storyboard', taskId: task.id, progress, message });
  };
  try {
    push(10, '重生成 H3 分镜提示词...');
    const r = await pipelineService.regenerateSceneH3Prompt(req.params.sceneId, req.body?.params || {});
    taskService.complete(task.id);
    push(100, `完成：镜头 ${r.index + 1} H3 提示词已重生成`);
  } catch (e) {
    taskService.fail(task.id, { error: e.message });
    push(0, e.message);
  }
});

// 用分镜的 H3 提示词 + 参考图生成 H3 参考生视频（结果写 scenes.video_path）
router.post('/scene/:sceneId/h3-video', async (req, res) => {
  // WS 进度按 project 过滤（前端 latestFor(projectId)），此处补齐分镜所属项目
  const sc = db.prepare('SELECT project_id FROM scenes WHERE id = ?').get(req.params.sceneId);
  const projectId = sc?.project_id || '';
  const task = taskService.create({ projectId, taskType: 'pipeline', targetType: 'scene', targetId: req.params.sceneId });
  res.json({ success: true, message: 'H3 视频生成已开始', taskId: task.id });
  const push = (progress, message) => {
    taskService.update(task.id, { progress, message });
    broadcast({ type: 'pipeline-progress', projectId, step: 'generation', taskId: task.id, progress, message });
  };
  try {
    push(10, '生成 H3 参考生视频...');
    const url = await pipelineService.generateSceneH3Video(req.params.sceneId, req.body?.params || {});
    taskService.complete(task.id);
    push(100, 'H3 视频生成完成');
  } catch (e) {
    taskService.fail(task.id, { error: e.message });
    push(0, e.message);
  }
});

// 单镜画面生成：为指定分镜生成「分镜画面」图（scenes.image_path，自动入库分镜帧资产）
router.post('/scene/:sceneId/image', async (req, res) => {
  const sc = db.prepare('SELECT project_id FROM scenes WHERE id = ?').get(req.params.sceneId);
  const projectId = sc?.project_id || '';
  const task = taskService.create({ projectId, taskType: 'pipeline', targetType: 'scene', targetId: req.params.sceneId });
  res.json({ success: true, message: '分镜画面生成已开始', taskId: task.id });
  const push = (progress, message) => {
    taskService.update(task.id, { progress, message });
    broadcast({ type: 'pipeline-progress', projectId, step: 'generation', taskId: task.id, progress, message });
  };
  try {
    push(10, '生成分镜画面...');
    const r = await pipelineService.generateSceneImage(req.params.sceneId, req.body?.params || {});
    taskService.complete(task.id);
    push(100, '分镜画面生成完成');
  } catch (e) {
    taskService.fail(task.id, { error: e.message });
    push(0, e.message, true);
  }
});

module.exports = router;
