/**
 * 步骤 prompt 预览：按引用来源分块返回某步骤实际会发送的内容组成
 * （系统提示词 + 可编辑正文 + 各注入上下文块），供确认弹窗展示。
 */
const { Router } = require('express');
const promptPreview = require('../services/promptPreview');

const router = Router();

router.get('/', (req, res) => {
  const { projectId, step, assetId, assetType, episodeId, sceneId } = req.query;
  if (!projectId || !step) return res.status(400).json({ error: '缺少 projectId 或 step 参数' });
  try {
    res.json(promptPreview.preview({ projectId, step, assetId, assetType, episodeId, sceneId }));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

module.exports = router;
