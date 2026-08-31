/**
 * 内置工作流种子
 * 从 comfyui_workflows/workflows.json 元数据 + 各 *.json 文件导入 DB workflows 表
 * 幂等：已存在则更新元数据，workflow_json 默认不覆盖（force 参数控制）
 */
const fs = require('fs');
const path = require('path');
const { db } = require('../db');

// studio/ 位于仓库根目录下，内置工作流在仓库根/comfyui_workflows/
const PROJECT_ROOT = path.resolve(__dirname, '..', '..', '..');
const WORKFLOWS_DIR = path.join(PROJECT_ROOT, 'comfyui_workflows');
const META_FILE = path.join(WORKFLOWS_DIR, 'workflows.json');

/** 从 API 格式工作流推导节点数 */
function countNodes(wf) {
  if (Array.isArray(wf)) return wf.length;
  if (wf && typeof wf === 'object') {
    return Object.keys(wf).filter((k) => wf[k] && (wf[k].class_type || wf[k].type)).length;
  }
  return 0;
}

/** 归一化工作流 JSON 为 API 格式节点 map（兼容图表格式 {nodes:[...]} / 数组 / 已是 API 格式） */
function normalizeWorkflow(raw, baseUrl) {
  let wf = raw;
  if (typeof wf === 'string') wf = JSON.parse(wf);

  // 已是 API 格式（节点 map，inputs 为对象）→ 直接使用；否则交给转换器
  if (wf && typeof wf === 'object' && !Array.isArray(wf) && !Array.isArray(wf.nodes)) {
    const hasApiInputs = Object.values(wf).some(
      (n) => n && typeof n === 'object' && !Array.isArray(n) && n.inputs && typeof n.inputs === 'object' && !Array.isArray(n.inputs)
    );
    if (hasApiInputs || !Array.isArray(wf.links)) return wf;
  }

  const { convertToApiFormat } = require('./workflowConverter');
  return convertToApiFormat(wf, baseUrl);
}

/** 解析标签（JSON 字符串或数组） */
function parseTags(tags) {
  if (Array.isArray(tags)) return tags;
  if (typeof tags === 'string') { try { return JSON.parse(tags); } catch { return []; } }
  return [];
}

/**
 * 导入内置工作流（幂等 upsert）
 * @param {boolean} force 是否覆盖已存在的 workflow_json
 * @returns {{imported: number, updated: number}}
 */
async function seedBuiltinWorkflows({ force = false } = {}) {
  if (!fs.existsSync(META_FILE)) {
    console.warn('[Seed] 内置工作流元数据不存在:', META_FILE);
    return { imported: 0, updated: 0 };
  }
  const meta = JSON.parse(fs.readFileSync(META_FILE, 'utf-8'));
  let imported = 0;
  let updated = 0;

  const upsert = db.prepare(`
    SELECT id FROM workflows WHERE id = ?
  `);
  const insert = db.prepare(`
    INSERT INTO workflows (id, name, scenario_type, workflow_json, node_mapping, node_count, mapped_params, description, source, tags, enabled)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'builtin', ?, 1)
  `);
  const updateMeta = db.prepare(`
    UPDATE workflows SET name = ?, scenario_type = ?, description = ?, source = 'builtin', tags = ?, updated_at = datetime('now','localtime')
    WHERE id = ?
  `);
  const updateJson = db.prepare(`
    UPDATE workflows SET workflow_json = ?, node_count = ?, updated_at = datetime('now','localtime')
    WHERE id = ?
  `);

  for (const w of meta) {
    const file = path.join(WORKFLOWS_DIR, w.filename);
    if (!fs.existsSync(file)) {
      console.warn('[Seed] 内置工作流文件缺失:', w.filename);
      continue;
    }
    let wf;
    try {
      wf = await normalizeWorkflow(JSON.parse(fs.readFileSync(file, 'utf-8')));
    } catch (e) {
      console.warn('[Seed] 解析工作流失败:', w.filename, e.message);
      continue;
    }
    const nodeCount = countNodes(wf);
    const jsonStr = JSON.stringify(wf);
    const tags = parseTags(w.tags);
    const scenarioType = w.category || w.scenario_type || 'text2image';

    const existing = upsert.get(w.id);
    if (existing) {
      updateMeta.run(w.name, scenarioType, w.description || '', JSON.stringify(tags), w.id);
      if (force) updateJson.run(jsonStr, nodeCount, w.id);
      updated++;
    } else {
      insert.run(w.id, w.name, scenarioType, jsonStr, '{}', nodeCount, '["prompt","negativePrompt"]', w.description || '', JSON.stringify(tags));
      imported++;
    }
  }

  console.log(`[Seed] 内置工作流: 新增 ${imported} 条, 更新 ${updated} 条`);
  return { imported, updated };
}

module.exports = { seedBuiltinWorkflows, normalizeWorkflow, countNodes };
