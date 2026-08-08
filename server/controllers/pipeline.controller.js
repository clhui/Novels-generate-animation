const { db } = require('../db/sqlite');
const { broadcast } = require('../ws/progress.handler');
const { executePipelineStep } = require('../services/pipeline.service');

module.exports = {
  // 获取流水线状态
  getStatus: (req, res) => {
    const project = db.prepare('SELECT id, title, current_step, status FROM novels WHERE id = ?').get(req.params.id);
    if (!project) return res.status(404).json({ error: '项目未找到' });

    const steps = ['upload', 'analysis', 'episode', 'storyboard', 'animation', 'audio', 'compose'];
    const pipeline = steps.map((key, idx) => ({
      key,
      step: idx + 1,
      status: project.current_step > idx + 1 ? 'done' : project.current_step === idx + 1 ? 'active' : 'pending',
    }));

    res.json({ project, pipeline });
  },

  // 执行某一步骤
  executeStep: async (req, res) => {
    const { id } = req.params;
    const { step } = req.body;

    const project = db.prepare('SELECT * FROM novels WHERE id = ?').get(id);
    if (!project) return res.status(404).json({ error: '项目未找到' });

    // 广播进度开始
    broadcast({ type: 'progress', step, progress: 0, message: '启动中...', projectId: id });

    try {
      const result = await executePipelineStep(project, step, (progress, message) => {
        broadcast({ type: 'progress', step, progress, message, projectId: id });
      });

      // 更新当前步骤
      const stepNum = ['upload', 'analysis', 'episode', 'storyboard', 'animation', 'audio', 'compose'].indexOf(step) + 1;
      db.prepare('UPDATE novels SET current_step = ?, updated_at = ? WHERE id = ?')
        .run(Math.max(project.current_step, stepNum + 1), new Date().toISOString(), id);

      broadcast({ type: 'progress', step, progress: 100, message: '完成', projectId: id });
      res.json({ success: true, result });
    } catch (err) {
      broadcast({ type: 'progress', step, progress: 0, message: err.message, projectId: id, error: true });
      res.status(500).json({ error: err.message });
    }
  },

  // 从某一步重置
  resetFromStep: async (req, res) => {
    const { id } = req.params;
    const { fromStep } = req.body;

    const stepNum = ['upload', 'analysis', 'episode', 'storyboard', 'animation', 'audio', 'compose'].indexOf(fromStep) + 1;

    if (stepNum < 1) return res.status(400).json({ error: '无效的步骤' });

    // 重置项目步骤
    db.prepare('UPDATE novels SET current_step = ?, updated_at = ? WHERE id = ?')
      .run(stepNum, new Date().toISOString(), id);

    // 清除该步骤及之后的场景/资产数据
    // (根据具体步骤清理相关数据，这里做简化处理)
    broadcast({ type: 'reset', fromStep, projectId: id, message: '流水线已重置' });

    res.json({ success: true, currentStep: stepNum });
  },
};
