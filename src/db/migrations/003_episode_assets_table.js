const Database = require('better-sqlite3');
const path = require('path');

/**
 * 创建剧集素材关联表
 * 用于管理剧集与素材（角色、服装、地点）的关联关系
 */
function up() {
  const db = new Database(path.join(__dirname, '../../../data/novels.db'));
  
  try {
    // 创建剧集素材关联表
    db.exec(`
      CREATE TABLE IF NOT EXISTS episode_assets (
        id TEXT PRIMARY KEY,
        episode_id TEXT NOT NULL,
        asset_id TEXT NOT NULL,
        asset_type TEXT NOT NULL,
        asset_name TEXT,
        sort_order INTEGER DEFAULT 0,
        is_main INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (episode_id) REFERENCES episodes(id) ON DELETE CASCADE
      )
    `);
    console.log('✅ 创建表: episode_assets');
    
    // 创建索引
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_episode_assets_episode ON episode_assets(episode_id);
      CREATE INDEX IF NOT EXISTS idx_episode_assets_asset ON episode_assets(asset_id);
      CREATE INDEX IF NOT EXISTS idx_episode_assets_type ON episode_assets(asset_type);
    `);
    console.log('✅ 创建索引: episode_assets');
    
    console.log('✅ 迁移成功: 003_episode_assets_table');
  } catch (error) {
    console.error('❌ 迁移失败:', error);
    throw error;
  } finally {
    db.close();
  }
}

/**
 * 回滚迁移
 */
function down() {
  const db = new Database(path.join(__dirname, '../../../data/novels.db'));
  
  try {
    db.exec(`DROP TABLE IF EXISTS episode_assets`);
    console.log('✅ 回滚成功: 003_episode_assets_table');
  } catch (error) {
    console.error('❌ 回滚失败:', error);
    throw error;
  } finally {
    db.close();
  }
}

module.exports = { up, down };
