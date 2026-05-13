const Database = require('better-sqlite3');
const path = require('path');

/**
 * 重建 episode_assets 表，移除 asset_id 的外键约束
 * 因为AI提取的素材ID可能是名称而不是真实ID，需要等用户配置后才关联
 * 
 * ⚠️ 注意：此迁移只在表需要重建时执行一次
 */
function up() {
  const db = new Database(path.join(__dirname, '../../../data/novels.db'));
  
  try {
    // 检查表是否存在以及是否有外键约束
    const tableInfo = db.prepare(`
      SELECT sql FROM sqlite_master 
      WHERE type='table' AND name='episode_assets'
    `).get();
    
    // 如果表不存在，直接创建新表
    if (!tableInfo) {
      console.log('episode_assets 表不存在，创建新表...');
      db.exec(`
        CREATE TABLE episode_assets (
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
        );
        
        CREATE INDEX IF NOT EXISTS idx_episode_assets_episode ON episode_assets(episode_id);
        CREATE INDEX IF NOT EXISTS idx_episode_assets_asset ON episode_assets(asset_id);
        CREATE INDEX IF NOT EXISTS idx_episode_assets_type ON episode_assets(asset_type);
      `);
      console.log('✅ episode_assets 表已创建（无 asset_id 外键约束）');
      return;
    }
    
    // 检查是否有 asset_id 的外键约束
    const hasAssetForeignKey = tableInfo.sql.includes('REFERENCES assets(id)');
    
    if (!hasAssetForeignKey) {
      console.log('✅ episode_assets 表已是正确结构（无 asset_id 外键约束），跳过迁移');
      return;
    }
    
    console.log('⚠️ 检测到 episode_assets 表有外键约束，需要重建...');
    
    db.exec(`
      BEGIN TRANSACTION;
      
      -- 1. 备份数据
      CREATE TEMPORARY TABLE episode_assets_backup AS SELECT * FROM episode_assets;
      
      -- 2. 删除旧表
      DROP TABLE episode_assets;
      
      -- 3. 创建新表（移除asset_id外键约束）
      CREATE TABLE episode_assets (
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
      );
      
      -- 4. 恢复数据
      INSERT INTO episode_assets SELECT * FROM episode_assets_backup;
      
      -- 5. 删除临时表
      DROP TABLE episode_assets_backup;
      
      -- 6. 创建索引
      CREATE INDEX IF NOT EXISTS idx_episode_assets_episode ON episode_assets(episode_id);
      CREATE INDEX IF NOT EXISTS idx_episode_assets_asset ON episode_assets(asset_id);
      CREATE INDEX IF NOT EXISTS idx_episode_assets_type ON episode_assets(asset_type);
      
      COMMIT;
    `);
    
    console.log('✅ episode_assets 表已重建（已移除 asset_id 外键约束，数据已保留）');
    console.log('✅ 迁移成功: 005_rebuild_episode_assets_no_fk');
  } catch (error) {
    console.error('❌ 迁移失败:', error);
    try {
      db.exec('ROLLBACK');
    } catch (e) {
      // 忽略回滚错误
    }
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
    console.log('开始回滚 episode_assets 表...');
    
    db.exec(`
      BEGIN TRANSACTION;
      
      -- 删除表
      DROP TABLE IF EXISTS episode_assets;
      
      -- 恢复带外键约束的表
      CREATE TABLE episode_assets (
        id TEXT PRIMARY KEY,
        episode_id TEXT NOT NULL,
        asset_id TEXT NOT NULL,
        asset_type TEXT NOT NULL,
        asset_name TEXT,
        sort_order INTEGER DEFAULT 0,
        is_main INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (episode_id) REFERENCES episodes(id) ON DELETE CASCADE,
        FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE
      );
      
      CREATE INDEX IF NOT EXISTS idx_episode_assets_episode ON episode_assets(episode_id);
      CREATE INDEX IF NOT EXISTS idx_episode_assets_asset ON episode_assets(asset_id);
      CREATE INDEX IF NOT EXISTS idx_episode_assets_type ON episode_assets(asset_type);
      
      COMMIT;
    `);
    
    console.log('✅ 回滚成功: 005_rebuild_episode_assets_no_fk');
  } catch (error) {
    console.error('❌ 回滚失败:', error);
    db.exec('ROLLBACK');
    throw error;
  } finally {
    db.close();
  }
}

module.exports = { up, down };
