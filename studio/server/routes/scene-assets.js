/**
 * 镜头级资产绑定路由
 * GET   /api/scene-assets/:projectId          项目资产（按类型分组，供分镜选择器用）
 * PATCH /api/scene-assets/:sceneId/bind        单角色绑定/解绑 { assetId, role }（role: character|costume|scene_asset）
 * PUT   /api/scene-assets/:sceneId             整组更新 { character_id, costume_id, scene_asset_id, expression }
 */
const { Router } = require('express');
const { db } = require('../db');
const router = Router();

// 允许的绑定角色 → scenes 列名 + assets 类型
const ROLE_MAP = {
  character: { col: 'character_id', assetType: 'character' },
  costume: { col: 'costume_id', assetType: 'costume' },
  scene_asset: { col: 'scene_asset_id', assetType: 'scene' },
};

function getScene(sceneId) {
  return db.prepare('SELECT * FROM scenes WHERE id = ?').get(sceneId);
}

// ── 项目资产（按类型分组）──────────────────────────────────
router.get('/:projectId', (req, res) => {
  const rows = db.prepare(
    `SELECT id, type, name, description, file_path, thumb_path, prompt,
            appearance_prompt, costume_prompt, scene_overview_prompt, scene_objects_prompt, metadata, status
     FROM assets WHERE project_id = ? ORDER BY type, created_at`
  ).all(req.params.projectId);
  const grouped = { character: [], scene: [], costume: [], prop: [], audio: [] };
  for (const r of rows) (grouped[r.type] = grouped[r.type] || []).push(r);
  res.json(grouped);
});

// ── 单角色绑定/解绑 ───────────────────────────────────────
router.patch('/:sceneId/bind', (req, res) => {
  const { assetId, role } = req.body || {};
  if (!role || !ROLE_MAP[role]) return res.status(400).json({ error: 'role 必填且须为 character/costume/scene_asset' });
  const scene = getScene(req.params.sceneId);
  if (!scene) return res.status(404).json({ error: '分镜不存在' });

  const { col, assetType } = ROLE_MAP[role];
  const value = assetId || '';
  if (value) {
    // 校验资产存在且类型匹配
    const asset = db.prepare('SELECT id, type FROM assets WHERE id = ?').get(value);
    if (!asset) return res.status(404).json({ error: '资产不存在' });
    if (asset.type !== assetType) return res.status(400).json({ error: `资产类型 ${asset.type} 与角色 ${role} 不匹配` });
  }
  db.prepare(`UPDATE scenes SET ${col} = ?, updated_at = datetime('now','localtime') WHERE id = ?`).run(value, req.params.sceneId);
  res.json({ ok: true, sceneId: req.params.sceneId, role, assetId: value });
});

// ── 整组更新（编辑弹窗保存）＋ 分镜连续性参考标志 ────────────────
router.put('/:sceneId', (req, res) => {
  const scene = getScene(req.params.sceneId);
  if (!scene) return res.status(404).json({ error: '分镜不存在' });
  const { character_id, costume_id, scene_asset_id, expression, ref_prev_end, ref_next_start } = req.body || {};

  // 逐个校验非空资产存在且类型匹配
  const typeCheck = [
    ['character_id', 'character'],
    ['costume_id', 'costume'],
    ['scene_asset_id', 'scene'],
  ];
  for (const [field, type] of typeCheck) {
    const v = req.body[field] || '';
    if (v) {
      const asset = db.prepare('SELECT id, type FROM assets WHERE id = ?').get(v);
      if (!asset) return res.status(404).json({ error: '资产不存在' });
      if (asset.type !== type) return res.status(400).json({ error: `字段 ${field} 资产类型 ${asset.type} 与期望 ${type} 不匹配` });
    }
  }

  db.prepare(
    `UPDATE scenes SET character_id = ?, costume_id = ?, scene_asset_id = ?, expression = ?,
       ref_prev_end = ?, ref_next_start = ?, updated_at = datetime('now','localtime') WHERE id = ?`
  ).run(character_id || '', costume_id || '', scene_asset_id || '', expression || '',
    ref_prev_end ? '1' : '', ref_next_start ? '1' : '', req.params.sceneId);
  res.json({ ok: true, sceneId: req.params.sceneId, character_id, costume_id, scene_asset_id, expression, ref_prev_end, ref_next_start });
});

module.exports = router;
