/**
 * 工作流参数预设路由
 * workflow_presets 表：从工作流创建的 seed/steps/cfg 等参数组合
 * 入参/返回用 camelCase，DB 存 snake_case 列
 */
const { Router } = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const { canonicalKey } = require('../services/paramRegistry');

const router = Router();

function parseJson(str, fallback) {
  try { return JSON.parse(str); } catch { return fallback; }
}

// parameters 键归一为 snake_case 规范键（camelCase 别名命中即转，未知键原样保留）；入参可为对象或 JSON 字符串
function canonParams(v) {
  const raw = typeof v === 'string' ? parseJson(v, {}) : (v && typeof v === 'object' ? v : {});
  return Object.fromEntries(Object.entries(raw).map(([k, val]) => [canonicalKey(k), val]));
}

function normalize(p) {
  if (!p) return null;
  return {
    id: p.id,
    name: p.name,
    workflowId: p.workflow_id,
    workflowName: p.workflow_name || '',
    scenarioType: p.scenario_type || '',   // 预设关联工作流的能力场景（text2image/ref2va/...）
    description: p.description,
    parameters: canonParams(p.parameters),
    loraConfig: parseJson(p.lora_config, {}),
    controlNetConfig: parseJson(p.control_net_config, {}),
    nodeMapping: parseJson(p.node_mapping, {}),
    tags: parseJson(p.tags, []),
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  };
}

// 预设列表（可按工作流 / 能力场景过滤）
router.get('/', (req, res) => {
  const { workflow_id, scenario } = req.query;
  const params = [];
  let where = '';
  if (workflow_id) { where = 'WHERE p.workflow_id = ?'; params.push(workflow_id); }
  if (scenario) {
    // 按能力场景过滤：预设关联的工作流 scenario_type 匹配（空 scenario 传 '' 时也按空过滤）
    where = where ? `${where} AND w.scenario_type = ?` : 'WHERE w.scenario_type = ?';
    params.push(String(scenario));
  }
  const rows = db.prepare(`
    SELECT p.*, w.name AS workflow_name, w.scenario_type
    FROM workflow_presets p LEFT JOIN workflows w ON p.workflow_id = w.id
    ${where}
    ORDER BY p.created_at DESC
  `).all(...params);
  res.json(rows.map(normalize));
});

// 预设统计
router.get('/stats', (req, res) => {
  const total = db.prepare('SELECT COUNT(*) c FROM workflow_presets').get().c;
  const byWorkflow = db.prepare(`
    SELECT p.workflow_id AS id, w.name AS name, COUNT(*) AS count
    FROM workflow_presets p LEFT JOIN workflows w ON p.workflow_id = w.id
    GROUP BY p.workflow_id
  `).all();
  // 标签统计
  const allTags = db.prepare('SELECT tags FROM workflow_presets').all().map((r) => parseJson(r.tags, []));
  const tagCount = {};
  allTags.flat().forEach((t) => { tagCount[t] = (tagCount[t] || 0) + 1; });
  const byTag = Object.entries(tagCount).map(([name, count]) => ({ name, count }));
  res.json({ totalPresets: total, byWorkflow, byTag, totalWorkflows: byWorkflow.length });
});

// 预设详情
router.get('/:id', (req, res) => {
  const p = db.prepare(`
    SELECT p.*, w.name AS workflow_name FROM workflow_presets p
    LEFT JOIN workflows w ON p.workflow_id = w.id WHERE p.id = ?
  `).get(req.params.id);
  if (!p) return res.status(404).json({ error: '预设不存在' });
  res.json(normalize(p));
});

// 新建预设
router.post('/', (req, res) => {
  const { name, workflowId, description, parameters, loraConfig, controlNetConfig, nodeMapping, tags } = req.body || {};
  if (!name) return res.status(400).json({ error: '预设名称不能为空' });
  if (!workflowId) return res.status(400).json({ error: '工作流 ID 不能为空' });

  const id = uuidv4();
  db.prepare(`
    INSERT INTO workflow_presets (id, name, workflow_id, description, parameters, lora_config, control_net_config, node_mapping, tags)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, name, workflowId, description || '',
    JSON.stringify(canonParams(parameters)), JSON.stringify(loraConfig || {}),
    JSON.stringify(controlNetConfig || {}), JSON.stringify(nodeMapping || {}),
    JSON.stringify(Array.isArray(tags) ? tags : [])
  );
  const row = db.prepare('SELECT * FROM workflow_presets WHERE id = ?').get(id);
  res.status(201).json(normalize({ ...row, workflow_name: '' }));
});

// 更新预设
router.put('/:id', (req, res) => {
  const { name, workflowId, description, parameters, loraConfig, controlNetConfig, nodeMapping, tags } = req.body || {};
  const existing = db.prepare('SELECT * FROM workflow_presets WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: '预设不存在' });

  const sets = [];
  const vals = [];
  if (name !== undefined) { sets.push('name = ?'); vals.push(name); }
  if (workflowId !== undefined) { sets.push('workflow_id = ?'); vals.push(workflowId); }
  if (description !== undefined) { sets.push('description = ?'); vals.push(description); }
  if (parameters !== undefined) { sets.push('parameters = ?'); vals.push(JSON.stringify(canonParams(parameters))); }
  if (loraConfig !== undefined) { sets.push('lora_config = ?'); vals.push(JSON.stringify(loraConfig)); }
  if (controlNetConfig !== undefined) { sets.push('control_net_config = ?'); vals.push(JSON.stringify(controlNetConfig)); }
  if (nodeMapping !== undefined) { sets.push('node_mapping = ?'); vals.push(JSON.stringify(nodeMapping)); }
  if (tags !== undefined) { sets.push('tags = ?'); vals.push(JSON.stringify(Array.isArray(tags) ? tags : [])); }
  if (sets.length === 0) return res.json(existing);
  sets.push('updated_at = datetime(\'now\',\'localtime\')');
  vals.push(req.params.id);
  db.prepare(`UPDATE workflow_presets SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
  const row = db.prepare(`
    SELECT p.*, w.name AS workflow_name FROM workflow_presets p
    LEFT JOIN workflows w ON p.workflow_id = w.id WHERE p.id = ?
  `).get(req.params.id);
  res.json(normalize(row));
});

// 删除预设
router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM workflow_presets WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
