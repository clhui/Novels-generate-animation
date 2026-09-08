/**
 * 资产路由
 */
const { Router } = require('express');
const assetService = require('../services/assetService');
const taskService = require('../services/taskService');
const { broadcast } = require('../ws');
const { db } = require('../db');

const router = Router();

/**
 * 弹窗勾选「设为默认」：把所选配置设为对应能力默认；text2image 时把 width/height/steps/cfg、
 * text2voice 时把 voice 写回默认配置 extra_config。
 */
function applySaveAsDefault({ configId, apiType, params = {} } = {}) {
  if (!configId) return;
  db.prepare('UPDATE api_configs SET is_default = 0, updated_at = datetime(\'now\',\'localtime\') WHERE api_type = ? AND id != ?')
    .run(apiType, configId);
  db.prepare('UPDATE api_configs SET is_default = 1, enabled = 1, updated_at = datetime(\'now\',\'localtime\') WHERE id = ?')
    .run(configId);
  const defaults = {};
  if (apiType === 'text2image') {
    if (params.width != null) defaults.width = Number(params.width);
    if (params.height != null) defaults.height = Number(params.height);
    if (params.steps != null) defaults.steps = Number(params.steps);
    if (params.cfg != null) defaults.cfg_scale = Number(params.cfg); // 与 buildOverrides 的 extra.cfg_scale 读取约定一致
  } else if (apiType === 'text2voice' && params.voice) {
    defaults.voice = String(params.voice);
  }
  if (Object.keys(defaults).length > 0) {
    const cfg = db.prepare('SELECT * FROM api_configs WHERE id = ?').get(configId);
    let extra = {};
    try { extra = JSON.parse(cfg.extra_config || '{}'); } catch {}
    extra = { ...extra, ...defaults };
    db.prepare('UPDATE api_configs SET extra_config = ?, updated_at = datetime(\'now\',\'localtime\') WHERE id = ?')
      .run(JSON.stringify(extra), configId);
  }
}

// 项目资产列表
router.get('/project/:projectId', (req, res) => {
  const { type, q } = req.query;
  res.json(assetService.list(req.params.projectId, { type, q }));
});

// 资产详情
router.get('/:id', (req, res) => {
  const asset = assetService.getById(req.params.id);
  if (!asset) return res.status(404).json({ error: '资产不存在' });
  res.json(asset);
});

// 创建资产
router.post('/project/:projectId', (req, res) => {
  try {
    const asset = assetService.create(req.params.projectId, req.body || {});
    res.status(201).json(asset);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// 更新资产
router.put('/:id', (req, res) => {
  const asset = assetService.update(req.params.id, req.body || {});
  if (!asset) return res.status(404).json({ error: '资产不存在' });
  res.json(asset);
});

// 资产内容历史版本（文字设定快照，用于回滚；不含生成产物版本）
router.get('/:id/content-history', (req, res) => {
  const asset = assetService.getById(req.params.id);
  if (!asset) return res.status(404).json({ error: '资产不存在' });
  res.json(assetService.contentHistory(req.params.id));
});

// 把资产内容回滚到某个历史版本（保留 file_path/metadata/生成版本）
router.post('/:id/rollback', (req, res) => {
  try {
    const asset = assetService.getById(req.params.id);
    if (!asset) return res.status(404).json({ error: '资产不存在' });
    res.json(assetService.rollbackAsset(req.params.id, req.body?.historyId));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// 删除资产
router.delete('/:id', (req, res) => {
  assetService.remove(req.params.id);
  res.json({ success: true });
});

// 生成资产图片（异步，带 WS 进度 + tasks 持久化）
router.post('/:id/generate', async (req, res) => {
  const asset = assetService.getById(req.params.id);
  if (!asset) return res.status(404).json({ error: '资产不存在' });

  const task = taskService.create({ projectId: asset.project_id, taskType: 'image', targetType: 'asset', targetId: asset.id });
  res.json({ success: true, message: '生成任务已开始', assetId: asset.id, taskId: task.id });

  const push = (progress, message) => {
    taskService.update(task.id, { progress, message });
    broadcast({ type: 'asset-progress', assetId: asset.id, projectId: asset.project_id, taskId: task.id, progress, message });
  };

  try {
    await assetService.generateAsset(asset.id, {
      configId: req.body?.configId,
      params: { ...(req.body?.params || {}), ...(req.body?.customParams || {}) },
      promptOverride: req.body?.promptOverride,
      onProgress: push,
    });
    if (req.body?.saveAsDefault) applySaveAsDefault({ configId: req.body.configId, apiType: 'text2image', params: req.body?.params || {} });
    taskService.complete(task.id);
    push(100, '完成');
  } catch (e) {
    taskService.fail(task.id, { error: e.message });
    push(0, e.message);
  }
});

// 生成配音（音频资产，异步，带 WS 进度 + tasks 持久化）
router.post('/:id/generate-voice', async (req, res) => {
  const asset = assetService.getById(req.params.id);
  if (!asset) return res.status(404).json({ error: '资产不存在' });

  const task = taskService.create({ projectId: asset.project_id, taskType: 'audio', targetType: 'asset', targetId: asset.id });
  res.json({ success: true, message: '配音生成任务已开始', assetId: asset.id, taskId: task.id });

  const push = (progress, message) => {
    taskService.update(task.id, { progress, message });
    broadcast({ type: 'asset-progress', assetId: asset.id, projectId: asset.project_id, taskId: task.id, progress, message });
  };

  try {
    await assetService.generateVoice(asset.id, {
      text: req.body?.text,
      configId: req.body?.configId,
      params: { ...(req.body?.params || {}), ...(req.body?.customParams || {}) },
      promptOverride: req.body?.promptOverride,
      onProgress: push,
    });
    if (req.body?.saveAsDefault) applySaveAsDefault({ configId: req.body.configId, apiType: 'text2voice', params: { ...(req.body?.params || {}), ...(req.body?.customParams || {}) } });
    taskService.complete(task.id);
    push(100, '配音完成');
  } catch (e) {
    taskService.fail(task.id, { error: e.message });
    push(0, e.message);
  }
});

// 生成场景音乐（BGM）—— audio 类型资产（text2music，sub_type=bgm）
router.post('/:id/generate-music', async (req, res) => {
  const asset = assetService.getById(req.params.id);
  if (!asset) return res.status(404).json({ error: '资产不存在' });

  const task = taskService.create({ projectId: asset.project_id, taskType: 'audio', targetType: 'asset', targetId: asset.id });
  res.json({ success: true, message: '音乐生成任务已开始', assetId: asset.id, taskId: task.id });

  const push = (progress, message) => {
    taskService.update(task.id, { progress, message });
    broadcast({ type: 'asset-progress', assetId: asset.id, projectId: asset.project_id, taskId: task.id, progress, message });
  };

  try {
    await assetService.generateMusic(asset.id, {
      text: req.body?.text,
      configId: req.body?.configId,
      params: { ...(req.body?.params || {}), ...(req.body?.customParams || {}) },
      promptOverride: req.body?.promptOverride,
      onProgress: push,
    });
    if (req.body?.saveAsDefault) applySaveAsDefault({ configId: req.body.configId, apiType: 'text2music', params: { ...(req.body?.params || {}), ...(req.body?.customParams || {}) } });
    taskService.complete(task.id);
    push(100, '音乐完成');
  } catch (e) {
    taskService.fail(task.id, { error: e.message });
    push(0, e.message);
  }
});

// 角色/场景资产生成视频（images2video：多张参考图 → 视频）
router.post('/:id/generate-video', async (req, res) => {
  const asset = assetService.getById(req.params.id);
  if (!asset) return res.status(404).json({ error: '资产不存在' });

  const task = taskService.create({ projectId: asset.project_id, taskType: 'video', targetType: 'asset', targetId: asset.id });
  res.json({ success: true, message: '视频生成任务已开始', assetId: asset.id, taskId: task.id });

  const push = (progress, message) => {
    taskService.update(task.id, { progress, message });
    broadcast({ type: 'asset-progress', assetId: asset.id, projectId: asset.project_id, taskId: task.id, progress, message });
  };

  try {
    await assetService.generateVideo(asset.id, {
      configId: req.body?.configId,
      params: { ...(req.body?.params || {}), ...(req.body?.customParams || {}) },
      promptOverride: req.body?.promptOverride,
      onProgress: push,
    });
    taskService.complete(task.id);
    push(100, '视频生成完成');
  } catch (e) {
    taskService.fail(task.id, { error: e.message });
    push(0, e.message);
  }
});

// AI 优化单个资产的提示词描述（按类型生成/优化 appearance/scene 等字段）
router.post('/:id/auto-prompt', async (req, res) => {
  const asset = assetService.getById(req.params.id);
  if (!asset) return res.status(404).json({ error: '资产不存在' });
  const task = taskService.create({ projectId: asset.project_id, taskType: 'prompt', targetType: 'asset', targetId: asset.id });
  res.json({ success: true, message: '提示词优化已开始', assetId: asset.id, taskId: task.id });
  const push = (progress, message) => {
    taskService.update(task.id, { progress, message });
    broadcast({ type: 'asset-progress', assetId: asset.id, projectId: asset.project_id, taskId: task.id, progress, message });
  };
  try {
    const result = await assetService.autoPrompt(asset.id, { onProgress: push, ...(req.body?.params || {}) });
    taskService.complete(task.id);
    push(100, `提示词已优化（${(result.updated || []).length} 字段）`);
  } catch (e) {
    taskService.fail(task.id, { error: e.message });
    push(0, e.message);
  }
});

// AI 为角色从参考音色库匹配一个合适的音色并绑定（不生成新的语音文件；同步，直接返回结果）
router.post('/:id/match-voice', async (req, res) => {
  const asset = assetService.getById(req.params.id);
  if (!asset) return res.status(404).json({ error: '资产不存在' });
  try {
    const result = await assetService.matchVoice(asset.id, { ...(req.body?.params || {}) });
    res.json({ success: true, ...result });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});
router.post('/project/:projectId/auto-prompts', async (req, res) => {
  const task = taskService.create({ projectId: req.params.projectId, taskType: 'prompt', targetType: 'project', targetId: req.params.projectId });
  res.json({ success: true, message: '批量提示词优化已开始', taskId: task.id });
  const push = (progress, message) => {
    taskService.update(task.id, { progress, message });
    broadcast({ type: 'asset-progress', projectId: req.params.projectId, taskId: task.id, progress, message });
  };
  try {
    const done = await assetService.autoPromptProject(req.params.projectId, { onProgress: push, ...(req.body?.params || {}) });
    taskService.complete(task.id);
    push(100, `已优化 ${done} 个资产的提示词`);
  } catch (e) {
    taskService.fail(task.id, { error: e.message });
    push(0, e.message);
  }
});

// 批量给项目所有角色 AI 匹配音色（同步；单条失败不中断，返回成功数）
router.post('/project/:projectId/match-voices', async (req, res) => {
  try {
    const done = await assetService.matchAllCharacterVoices(req.params.projectId, { ...(req.body?.params || {}) });
    res.json({ success: true, done });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// 批量生成角色多视角/多表情肖像（异步，带 WS 进度 + tasks 持久化）
router.post('/:id/generate-portraits', async (req, res) => {
  const asset = assetService.getById(req.params.id);
  if (!asset) return res.status(404).json({ error: '资产不存在' });

  const task = taskService.create({ projectId: asset.project_id, taskType: 'image', targetType: 'asset', targetId: asset.id });
  res.json({ success: true, message: '批量肖像生成已开始', assetId: asset.id, taskId: task.id });

  const push = (progress, message) => {
    taskService.update(task.id, { progress, message });
    broadcast({ type: 'asset-progress', assetId: asset.id, projectId: asset.project_id, taskId: task.id, progress, message });
  };

  try {
    const result = await assetService.generatePortraitBatch(asset.id, {
      angles: req.body?.angles,
      expressions: req.body?.expressions,
      configId: req.body?.configId,
      params: { ...(req.body?.params || {}), ...(req.body?.customParams || {}) },
      promptOverride: req.body?.promptOverride,
      onProgress: push,
    });
    if (req.body?.saveAsDefault) applySaveAsDefault({ configId: req.body.configId, apiType: 'text2image', params: req.body?.params || {} });
    taskService.complete(task.id);
    push(100, `肖像生成完成（${result.okCount}/${result.total}）`);
  } catch (e) {
    taskService.fail(task.id, { error: e.message });
    push(0, e.message);
  }
});

// 批量生成角色语音样例（异步，带 WS 进度 + tasks 持久化）
router.post('/:id/generate-voice-samples', async (req, res) => {
  const asset = assetService.getById(req.params.id);
  if (!asset) return res.status(404).json({ error: '资产不存在' });

  const task = taskService.create({ projectId: asset.project_id, taskType: 'audio', targetType: 'asset', targetId: asset.id });
  res.json({ success: true, message: '语音样例生成已开始', assetId: asset.id, taskId: task.id });

  const push = (progress, message) => {
    taskService.update(task.id, { progress, message });
    broadcast({ type: 'asset-progress', assetId: asset.id, projectId: asset.project_id, taskId: task.id, progress, message });
  };

  try {
    const result = await assetService.generateVoiceSamples(asset.id, {
      types: req.body?.types,
      configId: req.body?.configId,
      params: { ...(req.body?.params || {}), ...(req.body?.customParams || {}) },
      promptOverride: req.body?.promptOverride,
      onProgress: push,
    });
    if (req.body?.saveAsDefault) applySaveAsDefault({ configId: req.body.configId, apiType: 'text2voice', params: { ...(req.body?.params || {}), ...(req.body?.customParams || {}) } });
    taskService.complete(task.id);
    push(100, `语音样例生成完成（${result.okCount}/${result.total}）`);
  } catch (e) {
    taskService.fail(task.id, { error: e.message });
    push(0, e.message);
  }
});

// 批量生成场景多角度参考图（异步，带 WS 进度 + tasks 持久化）
router.post('/:id/generate-scene-images', async (req, res) => {
  const asset = assetService.getById(req.params.id);
  if (!asset) return res.status(404).json({ error: '资产不存在' });

  const task = taskService.create({ projectId: asset.project_id, taskType: 'image', targetType: 'asset', targetId: asset.id });
  res.json({ success: true, message: '场景参考图生成已开始', assetId: asset.id, taskId: task.id });

  const push = (progress, message) => {
    taskService.update(task.id, { progress, message });
    broadcast({ type: 'asset-progress', assetId: asset.id, projectId: asset.project_id, taskId: task.id, progress, message });
  };

  try {
    const result = await assetService.generateSceneImages(asset.id, {
      angles: req.body?.angles,
      configId: req.body?.configId,
      params: { ...(req.body?.params || {}), ...(req.body?.customParams || {}) },
      promptOverride: req.body?.promptOverride,
      onProgress: push,
    });
    if (req.body?.saveAsDefault) applySaveAsDefault({ configId: req.body.configId, apiType: 'text2image', params: req.body?.params || {} });
    taskService.complete(task.id);
    push(100, `场景参考图生成完成（${result.okCount}/${result.total}）`);
  } catch (e) {
    taskService.fail(task.id, { error: e.message });
    push(0, e.message);
  }
});

// 只读扫描项目内重复资产（同 project_id + type + 名称去空格相同）。
// 不改数据，返回每组明细（保留哪条/删除哪几条），供前端弹窗预览确认。
router.get('/project/:projectId/scan-duplicates', (req, res) => {
  try {
    res.json(assetService.scanDuplicates(req.params.projectId));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// 合并项目内重复资产（同 project_id + type + 名称去空格相同）：保留内容最全/有历史的，其余迁移引用后删除。
// 破坏性操作，前端应先调 scan-duplicates 预览确认。
router.post('/project/:projectId/merge-duplicates', (req, res) => {
  try {
    res.json(assetService.mergeDuplicates(req.params.projectId));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// 资产生成前提示词预览（供前端弹窗展示/编辑）
router.get('/:id/prompt-preview', (req, res) => {
  try {
    res.json(assetService.promptPreview(req.params.id));
  } catch (e) {
    res.status(404).json({ error: e.message });
  }
});

// 从改编稿提取角色/场景/道具/服装/音频设定并自动建档
// 前端 await 该同步请求（extractLoading），无需 WS 推送进度
router.post('/project/:projectId/extract', async (req, res) => {
  try {
    const outcome = await assetService.extractFromScript(req.params.projectId, {
      configId: req.body?.configId,
      temperature: req.body?.temperature,
      contentOverride: req.body?.contentOverride,
    });
    if (req.body?.saveAsDefault) applySaveAsDefault({ configId: req.body.configId, apiType: 'text2text' });
    res.json({ success: true, ...outcome });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

module.exports = router;
