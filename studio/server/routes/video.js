/**
 * 视频合成路由
 */
const { Router } = require('express');
const videoService = require('../services/videoService');
const taskService = require('../services/taskService');
const { broadcast } = require('../ws');

const router = Router();

// AI 自动编排时间轴（透传可选 transitionDuration）
router.post('/compose', (req, res) => {
  const { projectId } = req.body || {};
  if (!projectId) return res.status(400).json({ error: '缺少 projectId' });
  const { transitionDuration } = req.body || {};
  res.json(videoService.composeTimeline(projectId, { transitionDuration }));
});

// 渲染导出（异步：立即返回 taskId，ffmpeg 后台跑，进度走 video-progress WS）
router.post('/render', (req, res) => {
  const { projectId, clips, audioClips, subtitleClips, transitionDuration } = req.body || {};

  const task = taskService.create({ projectId: projectId || '', taskType: 'video', targetType: 'project', targetId: projectId || '' });

  const push = (progress, message) => {
    taskService.update(task.id, { progress, message });
    if (projectId) broadcast({ type: 'video-progress', projectId, taskId: task.id, progress, message });
  };

  // 立即返回 taskId，后台渲染（不阻塞）
  res.json({ taskId: task.id, status: 'running', progress: 0 });

  (async () => {
    try {
      push(5, '开始渲染...');
      const result = await videoService.render({
        projectId, clips, audioClips, subtitleClips, transitionDuration,
        onProgress: (p, m) => push(p, m),
      });
      taskService.complete(task.id, { result: result.downloadUrl });
      push(100, '渲染完成');
    } catch (e) {
      taskService.fail(task.id, { error: e.message });
      push(0, e.message);
    }
  })();
});

// 渲染状态查询（兼容旧版 VideoEditor 轮询 + 前端完成兜底）
router.get('/render/:taskId', (req, res) => {
  const task = taskService.getById(req.params.taskId);
  if (!task) return res.status(404).json({ error: '任务不存在' });
  res.json({ ...task, downloadUrl: task.result || '' });
});

module.exports = router;
