const db = require('../sqlite');

class AssetDAO {
  static findAll() {
    const stmt = db.prepare('SELECT * FROM assets ORDER BY created_at DESC');
    return stmt.all();
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM assets WHERE id = ?');
    return stmt.get(id);
  }

  static findByNovelId(novelId) {
    const stmt = db.prepare('SELECT * FROM assets WHERE novel_id = ? ORDER BY created_at DESC');
    return stmt.all(novelId);
  }

  static findByNovelAndType(novelId, type) {
    const stmt = db.prepare('SELECT * FROM assets WHERE novel_id = ? AND type = ? ORDER BY created_at DESC');
    return stmt.all(novelId, type);
  }

  static create(assetData) {
    const id = Date.now().toString();
    const now = new Date().toISOString();
    
    const stmt = db.prepare(`
      INSERT INTO assets (
        id, novel_id, type, category, name, description, prompt, file_path, metadata,
        sub_type, related_character_id, appearance_prompt, voice_prompt, personality_prompt,
        costume_prompt, scene_overview_prompt, scene_objects_prompt, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      assetData.novelId || assetData.novel_id || null,
      assetData.type,
      assetData.category || null,
      assetData.name,
      assetData.description || null,
      assetData.prompt || null,
      assetData.file_path || assetData.filePath || null,
      assetData.metadata ? JSON.stringify(assetData.metadata) : null,
      assetData.sub_type || assetData.subType || null,
      assetData.related_character_id || assetData.relatedCharacterId || null,
      assetData.appearance_prompt || assetData.appearancePrompt || null,
      assetData.voice_prompt || assetData.voicePrompt || null,
      assetData.personality_prompt || assetData.personalityPrompt || null,
      assetData.costume_prompt || assetData.costumePrompt || null,
      assetData.scene_overview_prompt || assetData.sceneOverviewPrompt || null,
      assetData.scene_objects_prompt || assetData.sceneObjectsPrompt || null,
      now,
      now
    );

    return this.findById(id);
  }

  static update(id, updates) {
    const fields = [];
    const values = [];

    const fieldMap = {
      novelId: 'novel_id',
      novel_id: 'novel_id',
      type: 'type',
      category: 'category',
      name: 'name',
      description: 'description',
      prompt: 'prompt',
      filePath: 'file_path',
      file_path: 'file_path',
      metadata: 'metadata',
      subType: 'sub_type',
      sub_type: 'sub_type',
      relatedCharacterId: 'related_character_id',
      related_character_id: 'related_character_id',
      appearancePrompt: 'appearance_prompt',
      appearance_prompt: 'appearance_prompt',
      voicePrompt: 'voice_prompt',
      voice_prompt: 'voice_prompt',
      personalityPrompt: 'personality_prompt',
      personality_prompt: 'personality_prompt',
      costumePrompt: 'costume_prompt',
      costume_prompt: 'costume_prompt',
      sceneOverviewPrompt: 'scene_overview_prompt',
      scene_overview_prompt: 'scene_overview_prompt',
      sceneObjectsPrompt: 'scene_objects_prompt',
      scene_objects_prompt: 'scene_objects_prompt'
    };

    for (const [key, value] of Object.entries(updates)) {
      const dbField = fieldMap[key];
      if (dbField) {
        fields.push(`${dbField} = ?`);
        if (key === 'metadata' && typeof value === 'object') {
          values.push(JSON.stringify(value));
        } else {
          values.push(value);
        }
      }
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);

    const stmt = db.prepare(`UPDATE assets SET ${fields.join(', ')} WHERE id = ?`);
    stmt.run(...values);

    return this.findById(id);
  }

  static delete(id) {
    const stmt = db.prepare('DELETE FROM assets WHERE id = ?');
    return stmt.run(id);
  }
}

module.exports = AssetDAO;
