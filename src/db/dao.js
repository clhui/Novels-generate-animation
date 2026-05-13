const db = require('./sqlite');

class NovelDAO {
  // 创建小说
  static create(novelData) {
    const stmt = db.prepare(`
      INSERT INTO novels (id, title, content, author, genre, status, version)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    
    const id = Date.now().toString();
    const info = stmt.run(
      id,
      novelData.title,
      novelData.content || '',
      novelData.author || '',
      novelData.genre || '',
      novelData.status || 'draft',
      1
    );
    
    return this.findById(id);
  }

  
  // 查找所有小说
  static findAll(filters = {}) {
    let query = 'SELECT * FROM novels';
    const conditions = [];
    const values = [];
    
    if (filters.status) {
      conditions.push('status = ?');
      values.push(filters.status);
    }
    
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    
    // 添加排序
    const sortBy = filters.sortBy || 'updated_at';
    const order = filters.order === 'asc' ? 'ASC' : 'DESC';
    query += ` ORDER BY ${sortBy} ${order}`;
    
    const stmt = db.prepare(query);
    const novels = stmt.all(...values);
    return novels.map(novel => this._formatNovel(novel));
  }

  // 根据ID查找
  static findById(id) {
    const stmt = db.prepare('SELECT * FROM novels WHERE id = ?');
    const novel = stmt.get(id);
    return novel ? this._formatNovel(novel) : null;
  }
  
  // 格式化小说数据
  static _formatNovel(novel) {
    const formatted = {
      ...novel,
      _id: novel.id,  // 为前端提供 _id 字段
      createdAt: novel.created_at,
      updatedAt: novel.updated_at,
      currentStep: novel.current_step || 1
    };
    
    // 解析 analysis_data JSON
    if (novel.analysis_data) {
      try {
        formatted.analysis = JSON.parse(novel.analysis_data);
      } catch (e) {
        formatted.analysis = {};
      }
    }
    
    return formatted;
  }

  // 更新小说
  static update(id, novelData) {
    const fields = [];
    const values = [];
    
    if (novelData.title !== undefined) {
      fields.push('title = ?');
      values.push(novelData.title);
    }
    if (novelData.content !== undefined) {
      fields.push('content = ?');
      values.push(novelData.content);
    }
    if (novelData.author !== undefined) {
      fields.push('author = ?');
      values.push(novelData.author);
    }
    if (novelData.genre !== undefined) {
      fields.push('genre = ?');
      values.push(novelData.genre);
    }
    if (novelData.status !== undefined) {
      fields.push('status = ?');
      values.push(novelData.status);
    }
    if (novelData.currentStep !== undefined) {
      fields.push('current_step = ?');
      values.push(novelData.currentStep);
    }
    if (novelData.analysis !== undefined) {
      fields.push('analysis_data = ?');
      values.push(JSON.stringify(novelData.analysis));
    }
    // 🆕 新增：支持 original_content 字段
    if (novelData.original_content !== undefined) {
      fields.push('original_content = ?');
      values.push(novelData.original_content);
    }
    // 🆕 新增：支持 adapted_script 字段
    if (novelData.adapted_script !== undefined) {
      fields.push('adapted_script = ?');
      values.push(novelData.adapted_script);
    }
    // 🆕 新增：支持 adaptation_type 字段
    if (novelData.adaptation_type !== undefined) {
      fields.push('adaptation_type = ?');
      values.push(novelData.adaptation_type);
    }
    // 🆕 新增：支持小说分析相关字段
    if (novelData.adaptation_analysis !== undefined) {
      fields.push('adaptation_analysis = ?');
      values.push(typeof novelData.adaptation_analysis === 'string' ? novelData.adaptation_analysis : JSON.stringify(novelData.adaptation_analysis));
    }
    if (novelData.worldbuilding_data !== undefined) {
      fields.push('worldbuilding_data = ?');
      values.push(typeof novelData.worldbuilding_data === 'string' ? novelData.worldbuilding_data : JSON.stringify(novelData.worldbuilding_data));
    }
    if (novelData.art_style_data !== undefined) {
      fields.push('art_style_data = ?');
      values.push(typeof novelData.art_style_data === 'string' ? novelData.art_style_data : JSON.stringify(novelData.art_style_data));
    }
    if (novelData.plot_summary_data !== undefined) {
      fields.push('plot_summary_data = ?');
      values.push(typeof novelData.plot_summary_data === 'string' ? novelData.plot_summary_data : JSON.stringify(novelData.plot_summary_data));
    }
    
    fields.push('updated_at = CURRENT_TIMESTAMP');
    // 递增版本号
    fields.push('version = version + 1');
    values.push(id);
    
    console.log(`✅ 更新小说 ${id}:`, Object.keys(novelData).filter(k => novelData[k] !== undefined));
    
    const stmt = db.prepare(`
      UPDATE novels 
      SET ${fields.join(', ')}
      WHERE id = ?
    `);
    
    stmt.run(...values);
    return this.findById(id);
  }

  // 删除小说
  static delete(id) {
    const stmt = db.prepare('DELETE FROM novels WHERE id = ?');
    const info = stmt.run(id);
    return info.changes > 0;
  }

  // 更新版本
  static incrementVersion(id) {
    const stmt = db.prepare('UPDATE novels SET version = version + 1 WHERE id = ?');
    stmt.run(id);
    return this.findById(id);
  }
}

class AssetDAO {
  // 创建素材
  static create(assetData) {
    const stmt = db.prepare(`
      INSERT INTO assets (
        id, novel_id, type, category, name, description, prompt, file_path, metadata,
        appearance_prompt, voice_prompt, personality_prompt, costume_prompt,
        scene_overview_prompt, scene_objects_prompt
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const id = Date.now().toString();
    // type 字段默认为 'asset'（如果前端没有提供）
    const type = assetData.type || 'asset';
    
    stmt.run(
      id,
      assetData.novelId || assetData.novel_id,  // 支持两种命名方式
      type,
      assetData.category || '',
      assetData.name,
      assetData.description || '',
      assetData.prompt || '',
      assetData.filePath || '',
      JSON.stringify(assetData.metadata || {}),
      assetData.appearance_prompt || assetData.appearancePrompt || null,
      assetData.voice_prompt || assetData.voicePrompt || null,
      assetData.personality_prompt || assetData.personalityPrompt || null,
      assetData.costume_prompt || assetData.costumePrompt || null,
      assetData.scene_overview_prompt || assetData.sceneOverviewPrompt || null,
      assetData.scene_objects_prompt || assetData.sceneObjectsPrompt || null
    );
    
    return this.findById(id);
  }

  // 查找素材
  static findAll() {
    const stmt = db.prepare('SELECT * FROM assets ORDER BY created_at DESC');
    const assets = stmt.all();
    return assets.map(asset => ({
      ...asset,
      filePath: asset.file_path,
      metadata: JSON.parse(asset.metadata || '{}'),
      createdAt: asset.created_at,
      updatedAt: asset.updated_at
    }));
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM assets WHERE id = ?');
    const asset = stmt.get(id);
    if (asset) {
      return {
        ...asset,
        filePath: asset.file_path,
        metadata: JSON.parse(asset.metadata || '{}'),
        createdAt: asset.created_at,
        updatedAt: asset.updated_at
      };
    }
    return null;
  }

  static findByNovelId(novelId) {
    const stmt = db.prepare('SELECT * FROM assets WHERE novel_id = ?');
    const assets = stmt.all(novelId);
    return assets.map(asset => ({
      ...asset,
      filePath: asset.file_path,
      metadata: JSON.parse(asset.metadata || '{}'),
      createdAt: asset.created_at,
      updatedAt: asset.updated_at
    }));
  }

  // 更新素材
  static update(id, assetData) {
    const fields = [];
    const values = [];
    
    if (assetData.name !== undefined) {
      fields.push('name = ?');
      values.push(assetData.name);
    }
    if (assetData.category !== undefined) {
      fields.push('category = ?');
      values.push(assetData.category);
    }
    if (assetData.description !== undefined) {
      fields.push('description = ?');
      values.push(assetData.description);
    }
    if (assetData.prompt !== undefined) {
      fields.push('prompt = ?');
      values.push(assetData.prompt);
    }
    if (assetData.type !== undefined) {
      fields.push('type = ?');
      values.push(assetData.type);
    }
    if (assetData.filePath !== undefined) {
      fields.push('file_path = ?');
      values.push(assetData.filePath);
    }
    if (assetData.metadata !== undefined) {
      fields.push('metadata = ?');
      values.push(JSON.stringify(assetData.metadata));
    }
    
    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);
    
    const stmt = db.prepare(`
      UPDATE assets 
      SET ${fields.join(', ')}
      WHERE id = ?
    `);
    
    stmt.run(...values);
    return this.findById(id);
  }

  static delete(id) {
    const stmt = db.prepare('DELETE FROM assets WHERE id = ?');
    const info = stmt.run(id);
    return info.changes > 0;
  }
}

class EpisodeDAO {
  // 创建剧集
  static create(episodeData) {
    const stmt = db.prepare(`
      INSERT INTO episodes (id, novel_id, episode_number, title, content, summary, duration, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const id = Date.now().toString();
    stmt.run(
      id,
      episodeData.novelId,
      episodeData.episodeNumber,
      episodeData.title || '',
      episodeData.content || '',
      episodeData.summary || '',
      episodeData.duration || 0,
      episodeData.status || 'pending'
    );
    
    return this.findById(id);
  }

  static findAll() {
    const stmt = db.prepare('SELECT * FROM episodes ORDER BY episode_number');
    const episodes = stmt.all();
    return episodes.map(episode => ({
      ...episode,
      createdAt: episode.created_at,
      updatedAt: episode.updated_at
    }));
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM episodes WHERE id = ?');
    const episode = stmt.get(id);
    if (episode) {
      return {
        ...episode,
        createdAt: episode.created_at,
        updatedAt: episode.updated_at
      };
    }
    return null;
  }

  static findByNovelId(novelId) {
    const stmt = db.prepare('SELECT * FROM episodes WHERE novel_id = ? ORDER BY episode_number');
    const episodes = stmt.all(novelId);
    return episodes.map(episode => ({
      ...episode,
      createdAt: episode.created_at,
      updatedAt: episode.updated_at
    }));
  }

  static update(id, episodeData) {
    const fields = [];
    const values = [];
    
    console.log('\n[EpisodeDAO.update] 开始更新');
    console.log('ID:', id);
    console.log('更新数据:', JSON.stringify(episodeData, null, 2));
    
    if (episodeData.title !== undefined) {
      fields.push('title = ?');
      values.push(episodeData.title);
    }
    if (episodeData.content !== undefined) {
      fields.push('content = ?');
      values.push(episodeData.content);
    }
    if (episodeData.summary !== undefined) {
      fields.push('summary = ?');
      values.push(episodeData.summary);
    }
    if (episodeData.status !== undefined) {
      fields.push('status = ?');
      values.push(episodeData.status);
    }
    
    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);
    
    console.log('构造的 fields:', fields);
    console.log('构造的 values 长度:', values.length);
    
    const sql = `
      UPDATE episodes 
      SET ${fields.join(', ')}
      WHERE id = ?
    `;
    
    console.log('SQL:', sql.replace(/\n/g, ' ').replace(/\s+/g, ' '));
    console.log('[EpisodeDAO.update] 完成\n');
    
    const stmt = db.prepare(sql);
    stmt.run(...values);
    return this.findById(id);
  }

  static delete(id) {
    const stmt = db.prepare('DELETE FROM episodes WHERE id = ?');
    const info = stmt.run(id);
    return info.changes > 0;
  }
}

class SceneDAO {
  // 用于生成唯一ID的计数器
  static _idCounter = 0;
  
  // 生成唯一ID
  static _generateId() {
    const timestamp = Date.now();
    SceneDAO._idCounter = (SceneDAO._idCounter + 1) % 10000;
    return `${timestamp}_${SceneDAO._idCounter}`;
  }
  
  // 创建分镜
  static create(sceneData) {
    const stmt = db.prepare(`
      INSERT INTO scenes (
        id, episode_id, scene_number, description, prompt, first_frame_prompt, duration, assets, video_path, status,
        original_text, dialogue_text, camera_movement, sound_effect, character_name, costume_name, location_name,
        continuation_of
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const id = SceneDAO._generateId();
    stmt.run(
      id,
      sceneData.episodeId || sceneData.episode_id,
      sceneData.sceneNumber || sceneData.scene_number,
      sceneData.description || '',
      sceneData.prompt || '',
      sceneData.firstFramePrompt || sceneData.first_frame_prompt || '',
      sceneData.duration || 0,
      JSON.stringify(sceneData.assets || []),
      sceneData.videoPath || sceneData.video_path || '',
      sceneData.status || 'pending',
      sceneData.originalText || sceneData.original_text || null,
      sceneData.dialogueText || sceneData.dialogue_text || sceneData.dialogue || null,
      sceneData.cameraMovement || sceneData.camera_movement || null,
      sceneData.soundEffect || sceneData.sound_effect || null,
      sceneData.characterName || sceneData.character_name || null,
      sceneData.costumeName || sceneData.costume_name || null,
      sceneData.locationName || sceneData.location_name || null,
      sceneData.continuationOf || sceneData.continuation_of || null
    );
    
    return this.findById(id);
  }

  static findAll() {
    const stmt = db.prepare('SELECT * FROM scenes ORDER BY scene_number');
    const scenes = stmt.all();
    return scenes.map(scene => ({
      ...scene,
      assets: JSON.parse(scene.assets || '[]'),
      createdAt: scene.created_at,
      updatedAt: scene.updated_at
    }));
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM scenes WHERE id = ?');
    const scene = stmt.get(id);
    if (scene) {
      return {
        ...scene,
        assets: JSON.parse(scene.assets || '[]'),
        createdAt: scene.created_at,
        updatedAt: scene.updated_at
      };
    }
    return null;
  }

  static findByEpisodeId(episodeId) {
    const stmt = db.prepare('SELECT * FROM scenes WHERE episode_id = ? ORDER BY scene_number');
    const scenes = stmt.all(episodeId);
    return scenes.map(scene => ({
      ...scene,
      assets: JSON.parse(scene.assets || '[]'),
      createdAt: scene.created_at,
      updatedAt: scene.updated_at
    }));
  }

  static delete(id) {
    const stmt = db.prepare('DELETE FROM scenes WHERE id = ?');
    const info = stmt.run(id);
    return info.changes > 0;
  }
}

class IntermediateProductDAO {
  // 创建中间产物
  static create(productData) {
    const stmt = db.prepare(`
      INSERT INTO intermediate_products (id, source_id, source_type, product_type, data, metadata)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    
    const id = Date.now().toString();
    stmt.run(
      id,
      productData.sourceId,
      productData.sourceType,
      productData.productType,
      JSON.stringify(productData.data),
      JSON.stringify(productData.metadata || {})
    );
    
    return this.findById(id);
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM intermediate_products WHERE id = ?');
    const product = stmt.get(id);
    if (product) {
      return {
        ...product,
        data: JSON.parse(product.data),
        metadata: JSON.parse(product.metadata || '{}'),
        createdAt: product.created_at
      };
    }
    return null;
  }

  static findBySource(sourceId, sourceType) {
    const stmt = db.prepare('SELECT * FROM intermediate_products WHERE source_id = ? AND source_type = ? ORDER BY created_at DESC');
    const products = stmt.all(sourceId, sourceType);
    return products.map(product => ({
      ...product,
      data: JSON.parse(product.data),
      metadata: JSON.parse(product.metadata || '{}'),
      createdAt: product.created_at
    }));
  }

  static delete(id) {
    const stmt = db.prepare('DELETE FROM intermediate_products WHERE id = ?');
    const info = stmt.run(id);
    return info.changes > 0;
  }
}

module.exports = {
  NovelDAO,
  AssetDAO,
  EpisodeDAO,
  SceneDAO,
  IntermediateProductDAO
};
