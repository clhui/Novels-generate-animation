/**
 * 任务服务：持久化生成任务到 tasks 表
 * 统一管理资产/配音/流水线/渲染等耗时操作的状态
 * - create: 创建任务记录（running）
 * - update: 更新进度 + 广播 WS
 * - complete/fail: 结束任务
 * - recoverInterrupted: 服务启动时恢复中断任务（避免永久卡 generating）
 */
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');

/** 创建任务记录 */
function create({ projectId = '', taskType = '', targetType = '', targetId = '', message = '' } = {}) {
  const id = uuidv4();
  db.prepare(`
    INSERT INTO tasks (id, project_id, task_type, target_type, target_id, status, progress, message)
    VALUES (?, ?, ?, ?, ?, 'running', 0, ?)
  `).run(id, projectId, taskType, targetType, targetId, message);
  return { id, projectId, taskType, targetType, targetId, status: 'running', progress: 0, message };
}

/** 更新进度（写库 + 返回任务信息供路由广播）。
 *  只更新 running/pending：用户手动结束后，慢在途的执行器不得再改写状态（防僵尸复活） */
function update(taskId, { progress, message } = {}) {
  if (!taskId) return null;
  if (progress !== undefined) {
    db.prepare("UPDATE tasks SET progress = ?, updated_at = datetime('now','localtime') WHERE id = ? AND status IN ('running','pending')").run(Math.max(0, Math.min(100, progress)), taskId);
  }
  if (message !== undefined) {
    db.prepare("UPDATE tasks SET message = ?, updated_at = datetime('now','localtime') WHERE id = ? AND status IN ('running','pending')").run(String(message), taskId);
  }
  return getById(taskId);
}

/** 标记完成（已失败/已取消的任务不再改写） */
function complete(taskId, { result = '' } = {}) {
  if (!taskId) return null;
  db.prepare(`
    UPDATE tasks SET status = 'done', progress = 100, result = ?, message = '完成',
      updated_at = datetime('now','localtime') WHERE id = ? AND status IN ('running','pending')
  `).run(typeof result === 'string' ? result : JSON.stringify(result), taskId);
  return getById(taskId);
}

/** 标记失败（幂等：只有 running/pending 会被标记，保留最早的失败原因） */
function fail(taskId, { error = '' } = {}) {
  if (!taskId) return null;
  db.prepare(`
    UPDATE tasks SET status = 'failed', error = ?, message = ?,
      updated_at = datetime('now','localtime') WHERE id = ? AND status IN ('running','pending')
  `).run(String(error).slice(0, 2000), String(error).slice(0, 200), taskId);
  return getById(taskId);
}

function getById(taskId) {
  return db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
}

function list({ projectId, status, limit = 50 } = {}) {
  let sql = 'SELECT * FROM tasks WHERE 1=1';
  const params = [];
  if (projectId) { sql += ' AND project_id = ?'; params.push(projectId); }
  if (status) { sql += ' AND status = ?'; params.push(status); }
  sql += ' ORDER BY created_at DESC LIMIT ?';
  params.push(Number(limit) || 50);
  return db.prepare(sql).all(...params);
}

/**
 * 服务启动时恢复中断任务：
 * - tasks 里 running/pending 的任务 → failed（进程已死，无法续跑）
 * - assets 里卡 generating 的资产 → pending（等待重新生成）
 * - scenes 里卡 failed/空 image 的分镜 → draft
 * 返回统计
 */
function recoverInterrupted() {
  const stats = { tasks: 0, assets: 0, scenes: 0 };
  const running = db.prepare("SELECT id FROM tasks WHERE status IN ('running','pending')").all();
  for (const t of running) {
    db.prepare("UPDATE tasks SET status = 'failed', error = '服务重启，任务中断', updated_at = datetime('now','localtime') WHERE id = ?").run(t.id);
    stats.tasks++;
  }
  const stuckAssets = db.prepare("SELECT id FROM assets WHERE status = 'generating'").all();
  for (const a of stuckAssets) {
    db.prepare("UPDATE assets SET status = 'pending', error = '', updated_at = datetime('now','localtime') WHERE id = ?").run(a.id);
    stats.assets++;
  }
  const stuckScenes = db.prepare("SELECT id FROM scenes WHERE status = 'failed' OR (status = 'draft' AND image_path = '')").all();
  for (const s of stuckScenes) {
    db.prepare("UPDATE scenes SET status = 'draft', updated_at = datetime('now','localtime') WHERE id = ?").run(s.id);
    stats.scenes++;
  }
  return stats;
}

module.exports = { create, update, complete, fail, getById, list, recoverInterrupted };
