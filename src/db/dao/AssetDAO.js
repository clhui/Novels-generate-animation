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
    console.log('\n========== [DAO] AssetDAO.update 开始 =========');
    console.log('[DAO] Step 1: 接收参数');
    console.log('[DAO] - id:', id);
    console.log('[DAO] - updates:', updates);
    console.log('[DAO] - updates 类型:', typeof updates);
    console.log('[DAO] - updates 字段数:', Object.keys(updates).length);
    
    console.log('\n[DAO] Step 2: 初始化 Map');
    // 使用 Map 来去重，避免多个字段映射到同一个数据库字段
    const fieldUpdates = new Map();
    console.log('[DAO] - 已创建 Map 对象');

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
      imageUrl: 'file_path',  // imageUrl 也映射到 file_path
      metadata: 'metadata',
      subType: 'sub_type',
      sub_type: 'sub_type',
      relatedCharacterId: 'related_character_id',
      related_character_id: 'related_character_id',
      appearancePrompt: 'appearance_prompt',
      appearance_prompt: 'appearance_prompt',
      voicePrompt: 'voice_prompt',
      voice_prompt: 'voice_prompt',
      voiceSamplePath: 'voice_sample_path',
      voice_sample_path: 'voice_sample_path',
      mainVoiceSampleId: 'main_voice_sample_id',
      main_voice_sample_id: 'main_voice_sample_id',
      personalityPrompt: 'personality_prompt',
      personality_prompt: 'personality_prompt',
      costumePrompt: 'costume_prompt',
      costume_prompt: 'costume_prompt',
      sceneOverviewPrompt: 'scene_overview_prompt',
      scene_overview_prompt: 'scene_overview_prompt',
      sceneObjectsPrompt: 'scene_objects_prompt',
      scene_objects_prompt: 'scene_objects_prompt'
    };

    console.log('\n[DAO] Step 3: 处理字段映射');
    let mappedCount = 0;
    let unknownCount = 0;
    
    for (const [key, value] of Object.entries(updates)) {
      const dbField = fieldMap[key];
      if (dbField) {
        let finalValue = value;
        if (key === 'metadata' && typeof value === 'object') {
          finalValue = JSON.stringify(value);
        }
        // 使用 Map 自动去重，后设置的值会覆盖前面的
        const alreadyExists = fieldUpdates.has(dbField);
        fieldUpdates.set(dbField, finalValue);
        console.log(`[DAO] - 映射 ${mappedCount + 1}: ${key} -> ${dbField} = ${finalValue}`);
        if (alreadyExists) {
          console.log(`[DAO]   ⚠️ 覆盖了之前的值`);
        }
        mappedCount++;
      } else {
        console.warn(`[DAO] - ⚠️ 未知字段: ${key}`);
        unknownCount++;
      }
    }
    
    console.log(`\n[DAO] Step 4: 字段映射统计`);
    console.log('[DAO] - 总字段数:', Object.keys(updates).length);
    console.log('[DAO] - 成功映射:', mappedCount);
    console.log('[DAO] - 未知字段:', unknownCount);
    console.log('[DAO] - Map 中的字段数:', fieldUpdates.size);

    if (fieldUpdates.size === 0) {
      console.log('[DAO] ⚠️ 没有字段需要更新，直接返回现有数据');
      console.log('========== [DAO] AssetDAO.update 结束 =========\n');
      return this.findById(id);
    }

    console.log('\n[DAO] Step 5: 构建 SQL');
    // 从 Map 构建 SQL
    const fields = [];
    const values = [];
    let fieldIndex = 0;
    for (const [dbField, value] of fieldUpdates.entries()) {
      fields.push(`${dbField} = ?`);
      values.push(value);
      console.log(`[DAO] - SQL字段 ${fieldIndex + 1}: ${dbField} = ?  (值: ${value})`);
      fieldIndex++;
    }

    fields.push('updated_at = ?');
    const now = new Date().toISOString();
    values.push(now);
    values.push(id);
    console.log(`[DAO] - SQL字段 ${fieldIndex + 1}: updated_at = ?  (值: ${now})`);

    const sql = `UPDATE assets SET ${fields.join(', ')} WHERE id = ?`;
    console.log('\n[DAO] Step 6: 执行 SQL');
    console.log('[DAO] - SQL语句:', sql);
    console.log('[DAO] - SQL参数:', values);
    
    const stmt = db.prepare(sql);
    const result = stmt.run(...values);
    
    console.log('\n[DAO] Step 7: SQL执行结果');
    console.log('[DAO] - changes:', result.changes);
    console.log('[DAO] - lastInsertRowid:', result.lastInsertRowid);

    console.log('\n[DAO] Step 8: 查询更新后的数据');
    const updatedAsset = this.findById(id);
    console.log('[DAO] - 查询结果类型:', typeof updatedAsset);
    if (updatedAsset) {
      console.log('[DAO] - updatedAsset.id:', updatedAsset.id);
      console.log('[DAO] - updatedAsset.name:', updatedAsset.name);
      console.log('[DAO] - updatedAsset.file_path:', updatedAsset.file_path);
      console.log('[DAO] - updatedAsset.updated_at:', updatedAsset.updated_at);
    } else {
      console.error('[DAO] ❌ 错误: 查询不到更新后的数据！');
    }
    
    console.log('\n[DAO] ✅ 更新完成');
    console.log('========== [DAO] AssetDAO.update 结束 =========\n');
    
    return updatedAsset;
  }

  static delete(id) {
    const stmt = db.prepare('DELETE FROM assets WHERE id = ?');
    return stmt.run(id);
  }
}

module.exports = AssetDAO;
