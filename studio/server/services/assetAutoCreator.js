/**
 * 流水线产物自动入库：把中间产物注册为 assets 行（完全资产化）
 * - frame（分镜画面）：每 scene 一帧，按 metadata.sourceSceneId 幂等 upsert
 * - video（成片视频）：每次渲染 = 新行
 * 仅依赖 uuid + db（不 import assetService，避免循环依赖）。
 * 所有函数内部 try/catch 包裹，失败只 console.warn，不抛异常中断主流程（与 genLog.log 同款约定）。
 */
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');

/**
 * 注册/同步一个分镜画面资产（frame）。
 * 幂等：同一 scene 命中既有 frame 行 → UPDATE 指向最新 url；否则 INSERT。
 * @param {{projectId: string, sceneId: string, sceneNumber: number, title?: string,
 *          url: string, prompt?: string, configInfo?: object}} input
 * @returns {string|null} frame 资产 id
 */
function registerFrame({ projectId, sceneId, sceneNumber = 0, title = '', url, prompt = '', configInfo = {} }) {
  try {
    if (!projectId || !sceneId || !url) return null;

    const existing = db.prepare(
      `SELECT id FROM assets
       WHERE project_id = ? AND type = 'frame'
         AND json_extract(metadata, '$.sourceSceneId') = ?`
    ).get(projectId, sceneId);

    const metadata = {
      autoCreated: true,
      category: 'shot',
      sourceSceneId: sceneId,
      sceneNumber,
      title: title || '',
      tags: ['分镜', 'auto'],
      generatedBy: configInfo || {},
    };
    const name = `分镜画面 ${sceneNumber}${title ? ` · ${title}` : ''}`;
    const description = `分镜 ${sceneNumber}${title ? ` · ${title}` : ''}`;

    if (existing) {
      db.prepare(`
        UPDATE assets
        SET file_path = ?, thumb_path = ?, prompt = ?, description = ?, metadata = ?,
            status = 'completed', error = '', updated_at = datetime('now','localtime')
        WHERE id = ?
      `).run(url, url, prompt, description, JSON.stringify(metadata), existing.id);
      return existing.id;
    }

    const id = uuidv4();
    db.prepare(`
      INSERT INTO assets (id, project_id, type, name, description, prompt,
        file_path, thumb_path, related_asset_id, metadata, status, error)
      VALUES (?, ?, 'frame', ?, ?, ?, ?, ?, '', ?, 'completed', '')
    `).run(id, projectId, name, description, prompt, url, url, JSON.stringify(metadata));
    return id;
  } catch (e) {
    console.warn(`[AutoAsset] 分镜画面入库失败 (${sceneId}): ${e.message}`);
    return null;
  }
}

/**
 * 注册一条成片视频资产（video）。每次渲染 = 新产物 → 始终 INSERT。
 * 无缩略图（thumb_path=''）；metadata 带 summary/taskId。
 * @param {{projectId: string, url: string, summary?: string, taskId?: string}} input
 * @returns {string|null} video 资产 id
 */
function registerFinalVideo({ projectId, url, summary = '', taskId = '' }) {
  try {
    // video 路由允许 projectId 为空 → 无法归属资产，只留 genLog
    if (!projectId || !url) return null;

    const id = uuidv4();
    const ts = new Date().toLocaleString('zh-CN', { hour12: false });
    const metadata = {
      autoCreated: true,
      category: 'final_render',
      tags: ['成片', 'auto'],
      generatedBy: { provider: 'ffmpeg', model: 'FFmpeg 合成' },
      summary,
      taskId,
    };
    db.prepare(`
      INSERT INTO assets (id, project_id, type, name, description, file_path,
        thumb_path, related_asset_id, metadata, status, error)
      VALUES (?, ?, 'video', ?, ?, ?, '', '', ?, 'completed', '')
    `).run(id, projectId, `成片 · ${ts}`, summary, url, JSON.stringify(metadata));
    return id;
  } catch (e) {
    console.warn(`[AutoAsset] 成片入库失败: ${e.message}`);
    return null;
  }
}

module.exports = { registerFrame, registerFinalVideo };
