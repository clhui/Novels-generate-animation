const { db } = require('../db/sqlite');
const { v4: uuidv4 } = require('uuid');

module.exports = {
  list: (req, res) => {
    const { id } = req.params;
    const { type, category } = req.query;

    let sql = 'SELECT * FROM assets WHERE novel_id = ?';
    const params = [id];

    if (type) { sql += ' AND type = ?'; params.push(type); }
    if (category) { sql += ' AND category = ?'; params.push(category); }

    sql += ' ORDER BY created_at DESC';

    const assets = db.prepare(sql).all(...params).map(parseAsset);
    res.json(assets);
  },

  create: (req, res) => {
    const { id } = req.params;
    const {
      type, name, description, prompt, category, file_path, tags,
      sub_type, related_character_id,
      appearance_prompt, voice_prompt, personality_prompt, costume_prompt,
      scene_overview_prompt, scene_objects_prompt,
    } = req.body;

    if (!type || !name) {
      return res.status(400).json({ error: 'type 和 name 不能为空' });
    }

    const assetId = uuidv4();
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO assets (id, novel_id, type, category, name, description, prompt, file_path, tags,
        sub_type, related_character_id,
        appearance_prompt, voice_prompt, personality_prompt, costume_prompt,
        scene_overview_prompt, scene_objects_prompt,
        created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      assetId, id, type, category || '', name, description || '', prompt || '', file_path || '', JSON.stringify(tags || []),
      sub_type || null, related_character_id || null,
      appearance_prompt || null, voice_prompt || null, personality_prompt || null, costume_prompt || null,
      scene_overview_prompt || null, scene_objects_prompt || null,
      now, now
    );

    const asset = db.prepare('SELECT * FROM assets WHERE id = ?').get(assetId);
    res.status(201).json(parseAsset(asset));
  },

  update: (req, res) => {
    const { assetId } = req.params;
    const {
      name, description, prompt, category, file_path, tags,
      sub_type, related_character_id,
      appearance_prompt, voice_prompt, personality_prompt, costume_prompt,
      scene_overview_prompt, scene_objects_prompt,
    } = req.body;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE assets SET
        name = ?, description = ?, prompt = ?, category = ?, file_path = ?, tags = ?,
        sub_type = ?, related_character_id = ?,
        appearance_prompt = ?, voice_prompt = ?, personality_prompt = ?, costume_prompt = ?,
        scene_overview_prompt = ?, scene_objects_prompt = ?,
        updated_at = ?
      WHERE id = ?
    `).run(
      name || '', description || '', prompt || '', category || '', file_path || '', JSON.stringify(tags || []),
      sub_type || null, related_character_id || null,
      appearance_prompt || null, voice_prompt || null, personality_prompt || null, costume_prompt || null,
      scene_overview_prompt || null, scene_objects_prompt || null,
      now, assetId
    );

    const asset = db.prepare('SELECT * FROM assets WHERE id = ?').get(assetId);
    res.json(parseAsset(asset));
  },

  remove: (req, res) => {
    db.prepare('DELETE FROM assets WHERE id = ?').run(req.params.assetId);
    res.json({ success: true });
  },

  // 重新生成资产（基于已有 prompt 重新调用 AI）
  regenerate: async (req, res) => {
    const { id, assetId } = req.params;

    const asset = db.prepare('SELECT * FROM assets WHERE id = ? AND novel_id = ?').get(assetId, id);
    if (!asset) return res.status(404).json({ error: '资产未找到' });

    const prompt = asset.prompt || asset.description || '';
    if (!prompt) return res.status(400).json({ error: '资产没有 prompt，无法重新生成' });

    try {
      const orchestrator = require('../services/orchestrator');
      const assetType = asset.type;
      let result;

      if (assetType === 'character' || assetType === 'scene' || assetType === 'prop' || assetType === 'costume') {
        result = await orchestrator.callAIImage(
          orchestrator.getBestConfig('text2image') || {},
          prompt
        );
      } else if (assetType === 'audio') {
        result = await orchestrator.callAIAudio(
          orchestrator.getBestConfig('text2voice') || {},
          prompt
        );
      } else if (assetType === 'storyboard') {
        result = await orchestrator.callAIImage(
          orchestrator.getBestConfig('text2video') || orchestrator.getBestConfig('text2image') || {},
          prompt
        );
      } else {
        return res.status(400).json({ error: `不支持的资产类型: ${assetType}` });
      }

      if (result.path || result.url) {
        db.prepare('UPDATE assets SET file_path = ?, updated_at = ? WHERE id = ?')
          .run(result.path || result.url, new Date().toISOString(), assetId);
      }

      res.json({ success: true, path: result.path || result.url, message: '重新生成已提交' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },

  batch: (req, res) => {
    const { id } = req.params;
    const { action, ids } = req.body;

    if (!ids || !Array.isArray(ids)) {
      return res.status(400).json({ error: 'ids 必须是非空数组' });
    }

    if (action === 'delete') {
      const placeholders = ids.map(() => '?').join(',');
      db.prepare(`DELETE FROM assets WHERE id IN (${placeholders}) AND novel_id = ?`).run(...ids, id);
    } else if (action === 'export') {
      // 批量导出为 ZIP
      const assetsList = db.prepare(`SELECT * FROM assets WHERE id IN (${ids.map(() => '?').join(',')})`).all(...ids);
      const archiver = require('archiver');
      const fs = require('fs');
      const path = require('path');
      const zipName = `assets_${Date.now()}.zip`;
      const zipPath = path.join(require('../config').downloadDir, zipName);

      return new Promise((resolve) => {
        const output = fs.createWriteStream(zipPath);
        const archive = archiver('zip', { zlib: { level: 9 } });
        archive.pipe(output);

        assetsList.forEach((a) => {
          if (a.file_path && fs.existsSync(a.file_path)) {
            archive.file(a.file_path, { name: `${a.name || a.id}_${path.basename(a.file_path)}` });
          }
        });

        // 添加 JSON 索引
        archive.append(JSON.stringify(assetsList.map((a) => ({
          name: a.name, type: a.type, description: a.description, prompt: a.prompt,
        })), null, 2), { name: '_index.json' });

        output.on('close', () => res.json({ success: true, downloadUrl: `/downloads/${zipName}`, count: assetsList.length }));
        archive.finalize();
      });
    }

    res.json({ success: true, count: ids.length });
  },

  search: (req, res) => {
    const { id } = req.params;
    const { q, type } = req.query;

    let sql = 'SELECT * FROM assets WHERE novel_id = ?';
    const params = [id];

    if (q) {
      sql += ' AND (name LIKE ? OR description LIKE ? OR prompt LIKE ?)';
      const searchTerm = `%${q}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }
    if (type) { sql += ' AND type = ?'; params.push(type); }

    sql += ' ORDER BY created_at DESC LIMIT 50';
    const assets = db.prepare(sql).all(...params).map(parseAsset);
    res.json(assets);
  },
};

function parseAsset(asset) {
  if (!asset) return asset;
  if (asset.tags && typeof asset.tags === 'string') {
    try { asset.tags = JSON.parse(asset.tags); } catch { asset.tags = []; }
  }
  if (asset.metadata && typeof asset.metadata === 'string') {
    try { asset.metadata = JSON.parse(asset.metadata); } catch {}
  }
  return asset;
}
