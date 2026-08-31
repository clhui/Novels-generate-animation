/**
 * 机位管理路由
 * POST /api/camera-positions      创建
 * GET  /api/camera-positions/:projectId  列表（含各机位分镜数）
 * PUT  /api/camera-positions/:id    更新
 * DELETE /api/camera-positions/:id  删除
 * PATCH /api/camera-positions/:id/bind 绑定/解绑分镜到机位
 */
const { Router } = require('express');
const { db } = require('../db');
const router = Router();

// ── 参数归一化 ────────────────────────────────────────────
function camId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ── 列表（含各机位分镜数）──────────────────────────────────
router.get('/:projectId', (req, res) => {
  const positions = db.prepare(
    `SELECT cp.*,
            COUNT(s.id) AS scene_count
     FROM camera_positions cp
     LEFT JOIN scenes s ON s.camera_pos_id = cp.id
     WHERE cp.project_id = ?
     GROUP BY cp.id
     ORDER BY cp.order_index, cp.name`
  ).all(req.params.projectId);
  res.json(positions);
});

// ── 创建 ─────────────────────────────────────────────────
router.post('/', (req, res) => {
  const { project_id, name, description, color, order_index } = req.body;
  if (!project_id || !name) {
    return res.status(400).json({ error: 'project_id 和 name 必填' });
  }
  const id = camId();
  db.prepare(
    `INSERT INTO camera_positions (id, project_id, name, description, color, order_index)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, project_id, name, description || '', color || '#1677ff', order_index || 0);
  const row = db.prepare('SELECT * FROM camera_positions WHERE id = ?').get(id);
  res.status(201).json(row);
});

// ── 更新 ─────────────────────────────────────────────────
router.put('/:id', (req, res) => {
  const { name, description, color, order_index } = req.body;
  const existing = db.prepare('SELECT * FROM camera_positions WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: '机位不存在' });
  db.prepare(
    `UPDATE camera_positions SET
       name = COALESCE(?, name),
       description = COALESCE(?, description),
       color = COALESCE(?, color),
       order_index = COALESCE(?, order_index),
       updated_at = datetime('now','localtime')
     WHERE id = ?`
  ).run(name, description, color, order_index, req.params.id);
  const row = db.prepare('SELECT * FROM camera_positions WHERE id = ?').get(req.params.id);
  res.json(row);
});

// ── 删除 ─────────────────────────────────────────────────
router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM camera_positions WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: '机位不存在' });
  // 解绑所有关联分镜
  db.prepare("UPDATE scenes SET camera_pos_id = '' WHERE camera_pos_id = ?").run(req.params.id);
  db.prepare('DELETE FROM camera_positions WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ── 绑定/解绑分镜到机位 ──────────────────────────────────
router.patch('/:id/bind', (req, res) => {
  const { scene_id, action } = req.body;  // action: 'bind' | 'unbind'
  if (!scene_id || !action) return res.status(400).json({ error: 'scene_id 和 action 必填' });
  const pos = db.prepare('SELECT * FROM camera_positions WHERE id = ?').get(req.params.id);
  if (!pos) return res.status(404).json({ error: '机位不存在' });
  if (action === 'unbind') {
    db.prepare("UPDATE scenes SET camera_pos_id = '' WHERE id = ? AND camera_pos_id = ?").run(scene_id, req.params.id);
  } else {
    db.prepare("UPDATE scenes SET camera_pos_id = ? WHERE id = ?").run(req.params.id, scene_id);
  }
  res.json({ ok: true });
});

// ── 批量更新分镜机位 ──────────────────────────────────────
router.post('/:id/batch-bind', (req, res) => {
  const { scene_ids } = req.body;
  if (!Array.isArray(scene_ids)) return res.status(400).json({ error: 'scene_ids 必填数组' });
  const pos = db.prepare('SELECT * FROM camera_positions WHERE id = ?').get(req.params.id);
  if (!pos) return res.status(404).json({ error: '机位不存在' });
  const stmt = db.prepare("UPDATE scenes SET camera_pos_id = ? WHERE id IN (" + scene_ids.map(() => '?').join(',') + ")");
  stmt.run(req.params.id, ...scene_ids);
  res.json({ ok: true, updated: stmt.changes });
});

module.exports = router;
