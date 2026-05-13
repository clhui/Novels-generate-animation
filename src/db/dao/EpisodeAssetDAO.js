const db = require('../sqlite');

/**
 * 剧集素材关联DAO
 * 管理剧集与素材（角色、服装、地点）的关联关系
 */
class EpisodeAssetDAO {
  /**
   * 添加素材关联
   */
  static create(data) {
    const stmt = db.prepare(`
      INSERT INTO episode_assets (id, episode_id, asset_id, asset_type, asset_name, sort_order, is_main)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    
    const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);
    stmt.run(
      id,
      data.episodeId,
      data.assetId,
      data.assetType,
      data.assetName || null,
      data.sortOrder || 0,
      data.isMain !== undefined ? data.isMain : 1
    );
    
    return this.findById(id);
  }

  /**
   * 根据ID查找
   */
  static findById(id) {
    const stmt = db.prepare('SELECT * FROM episode_assets WHERE id = ?');
    const item = stmt.get(id);
    if (item) {
      return {
        ...item,
        isMain: Boolean(item.is_main),
        createdAt: item.created_at,
        updatedAt: item.updated_at
      };
    }
    return null;
  }

  /**
   * 根据剧集ID查找所有素材
   */
  static findByEpisodeId(episodeId) {
    const stmt = db.prepare(`
      SELECT * FROM episode_assets 
      WHERE episode_id = ? 
      ORDER BY asset_type, sort_order
    `);
    const items = stmt.all(episodeId);
    return items.map(item => ({
      ...item,
      isMain: Boolean(item.is_main),
      createdAt: item.created_at,
      updatedAt: item.updated_at
    }));
  }

  /**
   * 根据剧集ID和类型查找素材
   */
  static findByEpisodeIdAndType(episodeId, assetType) {
    const stmt = db.prepare(`
      SELECT * FROM episode_assets 
      WHERE episode_id = ? AND asset_type = ?
      ORDER BY sort_order
    `);
    const items = stmt.all(episodeId, assetType);
    return items.map(item => ({
      ...item,
      isMain: Boolean(item.is_main),
      createdAt: item.created_at,
      updatedAt: item.updated_at
    }));
  }

  /**
   * 批量添加素材
   */
  static batchCreate(episodeId, assets) {
    const stmt = db.prepare(`
      INSERT INTO episode_assets (id, episode_id, asset_id, asset_type, asset_name, sort_order, is_main)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    
    const transaction = db.transaction((items) => {
      items.forEach((asset, index) => {
        // 使用更可靠的 ID 生成策略，避免重复
        const timestamp = Date.now();
        const random = Math.random().toString(36).substr(2, 9);
        const id = `${timestamp}_${random}_${index}`;
        
        // 确保所有值都是 SQLite 支持的类型
        const isMain = asset.isMain !== undefined ? (asset.isMain ? 1 : 0) : 1;
        
        stmt.run(
          id,
          episodeId,
          asset.assetId,
          asset.assetType,
          asset.assetName || null,
          asset.sortOrder !== undefined ? asset.sortOrder : index,
          isMain
        );
      });
    });
    
    transaction(assets);
    return this.findByEpisodeId(episodeId);
  }

  /**
   * 替换某个类型的所有素材
   */
  static replaceByType(episodeId, assetType, assets) {
    // 开启事务
    const transaction = db.transaction(() => {
      // 删除旧的
      const deleteStmt = db.prepare('DELETE FROM episode_assets WHERE episode_id = ? AND asset_type = ?');
      deleteStmt.run(episodeId, assetType);
      
      // 插入新的
      if (assets && assets.length > 0) {
        const insertStmt = db.prepare(`
          INSERT INTO episode_assets (id, episode_id, asset_id, asset_type, asset_name, sort_order, is_main)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `);
        
        assets.forEach((asset, index) => {
          // 使用更可靠的 ID 生成策略，避免重复
          const timestamp = Date.now();
          const random = Math.random().toString(36).substr(2, 9);
          const id = `${timestamp}_${random}_${index}`;
          
          // 确保所有值都是 SQLite 支持的类型
          const assetId = asset.assetId || asset.asset_id || null;
          const assetName = asset.assetName || asset.asset_name || null;
          const sortOrder = asset.sortOrder !== undefined ? asset.sortOrder : 
                           (asset.sort_order !== undefined ? asset.sort_order : index);
          const isMain = asset.isMain !== undefined ? (asset.isMain ? 1 : 0) : 
                        (asset.is_main !== undefined ? (asset.is_main ? 1 : 0) : 1);
          
          insertStmt.run(
            id,
            episodeId,
            assetId,
            assetType,
            assetName,
            sortOrder,
            isMain
          );
        });
      }
    });
    
    transaction();
    return this.findByEpisodeIdAndType(episodeId, assetType);
  }

  /**
   * 删除素材关联
   */
  static delete(id) {
    const stmt = db.prepare('DELETE FROM episode_assets WHERE id = ?');
    const info = stmt.run(id);
    return info.changes > 0;
  }

  /**
   * 删除剧集的所有素材
   */
  static deleteByEpisodeId(episodeId) {
    const stmt = db.prepare('DELETE FROM episode_assets WHERE episode_id = ?');
    const info = stmt.run(episodeId);
    return info.changes;
  }

  /**
   * 删除剧集的某类型素材
   */
  static deleteByEpisodeIdAndType(episodeId, assetType) {
    const stmt = db.prepare('DELETE FROM episode_assets WHERE episode_id = ? AND asset_type = ?');
    const info = stmt.run(episodeId, assetType);
    return info.changes;
  }

  /**
   * 更新素材关联
   */
  static update(id, data) {
    const fields = [];
    const values = [];
    
    if (data.sortOrder !== undefined) {
      fields.push('sort_order = ?');
      values.push(data.sortOrder);
    }
    if (data.isMain !== undefined) {
      fields.push('is_main = ?');
      values.push(data.isMain ? 1 : 0);
    }
    if (data.assetName !== undefined) {
      fields.push('asset_name = ?');
      values.push(data.assetName);
    }
    
    if (fields.length === 0) {
      return this.findById(id);
    }
    
    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);
    
    const stmt = db.prepare(`
      UPDATE episode_assets 
      SET ${fields.join(', ')}
      WHERE id = ?
    `);
    
    stmt.run(...values);
    return this.findById(id);
  }
}

module.exports = EpisodeAssetDAO;
