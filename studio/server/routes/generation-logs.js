/**
 * 生成历史记录路由
 */
const { Router } = require('express');
const fs = require('fs');
const { db } = require('../db');
const genLog = require('../services/generationLogService');
const { fsPathFromWeb } = require('../services/fileStorage');
const config = require('../config');

const router = Router();

// 生成日志列表（可按 project/content_type/target 过滤）
router.get('/', (req, res) => {
  const { project_id, content_type, target_type, target_id, limit } = req.query || {};
  res.json(genLog.list({ project_id, content_type, target_type, target_id, limit }));
});

// 某目标（asset/scene/episode）的全部历史版本；?content_type= 按产物类型分域（image/audio）
router.get('/history/:targetType/:targetId', (req, res) => {
  res.json(genLog.history(req.params.targetType, req.params.targetId, req.query.content_type));
});

// 把某历史版本设为当前（asset 更新 file_path / scene 更新 image_path），并刷新 metadata.generatedBy
router.post('/:id/apply', (req, res) => {
  const log = db.prepare('SELECT * FROM generation_logs WHERE id = ?').get(req.params.id);
  if (!log) return res.status(404).json({ error: '记录不存在' });
  // 无产物文件的历史版本不能设为当前（避免把空路径写进 scene/asset）
  if (!log.result_path) return res.status(400).json({ error: '该版本无产物文件，不能设为当前' });

  let updated = null;
  if (log.target_type === 'asset') {
    const asset = db.prepare('SELECT * FROM assets WHERE id = ?').get(log.target_id);
    if (!asset) return res.status(404).json({ error: '资产不存在' });
    let meta = {};
    try { meta = JSON.parse(asset.metadata || '{}'); } catch {}
    meta.generatedBy = { provider: log.provider, model: log.model, endpoint: log.endpoint, name: log.config_name };
    db.prepare(
      `UPDATE assets SET file_path = ?, thumb_path = ?, metadata = ?, status = 'completed', error = '', updated_at = datetime('now','localtime') WHERE id = ?`
    ).run(log.result_path, log.result_path, JSON.stringify(meta), log.target_id);
    updated = { target_type: 'asset', id: log.target_id, url: log.result_path };
  } else if (log.target_type === 'scene') {
    const scene = db.prepare('SELECT * FROM scenes WHERE id = ?').get(log.target_id);
    if (!scene) return res.status(404).json({ error: '分镜不存在' });
    let meta = {};
    try { meta = JSON.parse(scene.metadata || '{}'); } catch {}
    meta.generatedBy = { provider: log.provider, model: log.model, endpoint: log.endpoint, name: log.config_name };
    db.prepare(
      `UPDATE scenes SET image_path = ?, status = 'completed', metadata = ?, updated_at = datetime('now','localtime') WHERE id = ?`
    ).run(log.result_path, JSON.stringify(meta), log.target_id);
    // 同步 frame 资产指向回退版本（幂等 upsert）
    try {
      const { registerFrame } = require('../services/assetAutoCreator');
      const frameAssetId = registerFrame({
        projectId: scene.project_id, sceneId: scene.id, sceneNumber: scene.scene_number,
        title: scene.title, url: log.result_path,
      });
      updated = { target_type: 'scene', id: log.target_id, url: log.result_path, frameAssetId };
    } catch (e) {
      console.warn('[AutoAsset] apply 同步 frame 失败:', e.message);
      updated = { target_type: 'scene', id: log.target_id, url: log.result_path };
    }
  } else {
    return res.status(400).json({ error: `目标类型 ${log.target_type} 不支持设为当前` });
  }
  res.json({ success: true, ...updated });
});

// 仅保留当前版本：清理某目标的旧版本日志 + 本地文件
router.post('/cleanup/:targetType/:targetId', (req, res) => {
  const { targetType, targetId } = req.params;
  if (!['asset', 'scene'].includes(targetType)) {
    return res.status(400).json({ error: '仅支持 asset / scene 目标' });
  }
  try {
    const result = genLog.cleanupOldVersions(targetType, targetId, { fs, fsPathFromWeb, config }, req.query.content_type);
    res.json({ success: true, removed: result.removed, files: result.files.length });
  } catch (e) {
    res.status(500).json({ error: e.message || String(e) });
  }
});

module.exports = router;
