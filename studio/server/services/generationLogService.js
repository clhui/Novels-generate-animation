/**
 * 生成历史记录服务
 * 每次 AI 生成落一条 generation_logs；图片/视频的 result_path 即历史版本载体。
 * version 按 (project_id, content_type, target_id) 递增，标识同目标第几版。
 */
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');

/**
 * 写入一条生成日志
 * @param {object} input
 * @param {string} input.project_id
 * @param {string} input.content_type   analysis/adaptation/episodes/storyboard/image/video/audio
 * @param {string} [input.target_type]  project/asset/scene/episode
 * @param {string} [input.target_id]
 * @param {string} [input.task_id]
 * @param {object} [input.configInfo]   ai.* 返回的 {provider, model, endpoint, name, at, ckpt_name, workflow_source}
 * @param {string} [input.prompt]
 * @param {object} [input.params]       JSON 可序列化
 * @param {string} [input.result_path]  产物 web 路径
 * @param {string} [input.summary]      文本产物摘要
 * @param {string} [input.status]       done/failed
 * @param {string} [input.error]
 */
function log(input = {}) {
  const configInfo = input.configInfo || {};
  const maxVer = db.prepare(
    `SELECT COALESCE(MAX(version), 0) AS v FROM generation_logs
     WHERE project_id = ? AND content_type = ? AND target_id = ?`
  ).get(input.project_id || '', input.content_type || '', input.target_id || '');
  const id = uuidv4();
  db.prepare(`
    INSERT INTO generation_logs
      (id, project_id, content_type, target_type, target_id, task_id,
       provider, model, endpoint, config_name, config_id,
       ckpt_name, workflow_name,
       prompt, params, result_path, summary, status, error, version)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.project_id || '',
    input.content_type || '',
    input.target_type || '',
    input.target_id || '',
    input.task_id || '',
    configInfo.provider || '',
    configInfo.model || '',
    configInfo.endpoint || '',
    configInfo.name || configInfo.config_name || '',
    configInfo.config_id || '',
    configInfo.ckpt_name || '',
    configInfo.workflow_name || '',
    input.prompt || '',
    JSON.stringify(input.params || {}),
    input.result_path || '',
    input.summary || '',
    input.status || 'done',
    input.error || '',
    (maxVer?.v || 0) + 1
  );
  return db.prepare('SELECT * FROM generation_logs WHERE id = ?').get(id);
}

/**
 * 查询生成日志（DESC）
 */
function list({ project_id, content_type, target_type, target_id, limit } = {}) {
  const where = [];
  const params = [];
  if (project_id) { where.push('project_id = ?'); params.push(project_id); }
  if (content_type) { where.push('content_type = ?'); params.push(content_type); }
  if (target_type) { where.push('target_type = ?'); params.push(target_type); }
  if (target_id) { where.push('target_id = ?'); params.push(target_id); }
  const sql = `SELECT * FROM generation_logs
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY created_at DESC, version DESC
    ${limit ? 'LIMIT ' + Number(limit) : ''}`;
  return db.prepare(sql).all(...params);
}

/**
 * 某目标（asset/scene/episode）的全部版本
 * @param {string} targetType
 * @param {string} targetId
 * @param {string} [contentType] 按产物类型分域（image/audio），避免同一资产下图片与语音混在一个序列
 */
function history(targetType, targetId, contentType) {
  const where = ['target_type = ?', 'target_id = ?'];
  const params = [targetType, targetId];
  if (contentType) { where.push('content_type = ?'); params.push(contentType); }
  return db.prepare(
    `SELECT * FROM generation_logs WHERE ${where.join(' AND ')}
     ORDER BY version DESC`
  ).all(...params);
}

/** 项目删除时清理（projectService.remove 调用） */
function removeByProject(projectId) {
  db.prepare('DELETE FROM generation_logs WHERE project_id = ?').run(projectId);
  return { success: true };
}

/**
 * 清理某目标的旧版本：删除非当前版本日志 + 其对应本地文件，仅保留最新版。
 * 删除前做引用检查，避免误删仍被其他资产/分镜使用的文件。
 * @param {string} targetType asset / scene
 * @param {string} targetId
 * @param {object} deps { db, fs, fsPathFromWeb, config } 依赖注入便于复用
 * @param {string} [contentType] 按产物类型分域清理（image/audio），只清同一域
 * @returns {{removed: number, files: string[]}}
 */
function cleanupOldVersions(targetType, targetId, deps = {}, contentType) {
  const { fs, fsPathFromWeb, config } = deps;
  const rows = history(targetType, targetId, contentType);
  if (rows.length <= 1) return { removed: 0, files: [] }; // 无旧版本可清

  // 当前仍在使用（被资产/分镜引用）的文件集合
  const inUse = new Set();
  const safeCheck = (fn) => { try { fn(); } catch {} };
  if (targetType === 'asset') {
    safeCheck(() => {
      const cur = db.prepare('SELECT file_path FROM assets WHERE id = ?').get(targetId);
      if (cur?.file_path) inUse.add(cur.file_path);
    });
  } else if (targetType === 'scene') {
    safeCheck(() => {
      const cur = db.prepare('SELECT image_path, video_path, audio_path FROM scenes WHERE id = ?').get(targetId);
      if (cur) { if (cur.image_path) inUse.add(cur.image_path); if (cur.video_path) inUse.add(cur.video_path); if (cur.audio_path) inUse.add(cur.audio_path); }
    });
  }
  // 其他 generation_logs 引用的文件也视为在用（避免跨目标共享文件误删）。
  // 排除本目标自身的全部版本——它们正是要清理的对象。
  const referenced = db.prepare(
    `SELECT DISTINCT result_path FROM generation_logs
     WHERE NOT (target_type = ? AND target_id = ?) AND result_path != ''`
  ).all(targetType, targetId);
  referenced.forEach((r) => { if (r.result_path) inUse.add(r.result_path); });

  const removed = [];
  const files = [];
  const delLog = db.prepare('DELETE FROM generation_logs WHERE id = ?');
  const delFile = (p) => {
    if (!p || inUse.has(p)) return;
    const abs = fsPathFromWeb(p);
    if (abs && abs.startsWith(config.uploadDir) && fs.existsSync(abs)) {
      try { fs.unlinkSync(abs); files.push(abs); } catch {}
    }
  };
  for (const row of rows.slice(1)) { // 跳过最新版
    if (row.result_path) delFile(row.result_path);
    delLog.run(row.id);
    removed.push(row.id);
  }
  return { removed: removed.length, files };
}

module.exports = { log, list, history, removeByProject, cleanupOldVersions };
