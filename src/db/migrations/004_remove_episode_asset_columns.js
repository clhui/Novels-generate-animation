const Database = require('better-sqlite3');
const path = require('path');

/**
 * 移除 episodes 表中的旧素材字段
 * 这些字段已迁移到 episode_assets 表
 * 
 * ⚠️ 注意：此迁移只在表需要重建时执行一次
 */
function up() {
  const db = new Database(path.join(__dirname, '../../../data/novels.db'));
  
  try {
    // 检查表结构，看是否还有旧字段
    const tableInfo = db.prepare(`
      SELECT sql FROM sqlite_master 
      WHERE type='table' AND name='episodes'
    `).get();
    
    if (!tableInfo) {
      console.log('❌ episodes 表不存在，跳过迁移');
      return;
    }
    
    // 检查是否还有旧字段
    const hasOldColumns = tableInfo.sql.includes('main_characters') || 
                          tableInfo.sql.includes('main_costumes') || 
                          tableInfo.sql.includes('main_scenes');
    
    if (!hasOldColumns) {
      console.log('✅ episodes 表已是正确结构（无旧字段），跳过迁移');
      return;
    }
    
    console.log('⚠️ 检测到 episodes 表有旧字段，需要移除...');
    console.log('开始迁移：移除 episodes 表中的旧素材字段...');
    
    // ⚠️ 注意：这个操作会触发 episode_assets 的级联删除！
    // 需要先备份 episode_assets 数据
    const episodeAssetsBackup = db.prepare('SELECT * FROM episode_assets').all();
    console.log(`💾 备份 episode_assets 数据: ${episodeAssetsBackup.length} 条`);
    
    // SQLite 不支持直接删除列，需要重建表
    db.exec(`
      BEGIN TRANSACTION;
      
      -- 1. 创建新表（不包含旧字段）
      CREATE TABLE episodes_new (
        id TEXT PRIMARY KEY,
        novel_id TEXT,
        episode_number INTEGER NOT NULL,
        title TEXT,
        content TEXT,
        summary TEXT,
        duration INTEGER,
        status TEXT DEFAULT 'pending',
        cliffhanger TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (novel_id) REFERENCES novels(id) ON DELETE CASCADE
      );
      
      -- 2. 复制数据（排除旧字段）
      INSERT INTO episodes_new (
        id, novel_id, episode_number, title, content, summary, 
        duration, status, cliffhanger, created_at, updated_at
      )
      SELECT 
        id, novel_id, episode_number, title, content, summary, 
        duration, status, cliffhanger, created_at, updated_at
      FROM episodes;
      
      -- 3. 删除旧表（这会触发 episode_assets 的级联删除！）
      DROP TABLE episodes;
      
      -- 4. 重命名新表
      ALTER TABLE episodes_new RENAME TO episodes;
      
      COMMIT;
    `);
    
    // 恢复 episode_assets 数据
    if (episodeAssetsBackup.length > 0) {
      console.log(`🔄 恢复 episode_assets 数据...`);
      const insertStmt = db.prepare(`
        INSERT INTO episode_assets (
          id, episode_id, asset_id, asset_type, asset_name, 
          sort_order, is_main, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      for (const row of episodeAssetsBackup) {
        insertStmt.run(
          row.id, row.episode_id, row.asset_id, row.asset_type, row.asset_name,
          row.sort_order, row.is_main, row.created_at, row.updated_at
        );
      }
      
      console.log(`✅ 已恢复 ${episodeAssetsBackup.length} 条素材数据`);
    }
    
    console.log('✅ 已移除字段: main_characters, main_costumes, main_scenes');
    console.log('✅ 迁移成功: 004_remove_episode_asset_columns');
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
 * 回滚迁移（恢复旧字段）
 */
function down() {
  const db = new Database(path.join(__dirname, '../../../data/novels.db'));
  
  try {
    console.log('开始回滚：恢复 episodes 表的旧素材字段...');
    
    db.exec(`
      BEGIN TRANSACTION;
      
      -- 1. 创建带旧字段的表
      CREATE TABLE episodes_new (
        id TEXT PRIMARY KEY,
        novel_id TEXT,
        episode_number INTEGER NOT NULL,
        title TEXT,
        content TEXT,
        summary TEXT,
        duration INTEGER,
        status TEXT DEFAULT 'pending',
        cliffhanger TEXT,
        main_characters TEXT,
        main_scenes TEXT,
        main_costumes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (novel_id) REFERENCES novels(id) ON DELETE CASCADE
      );
      
      -- 2. 复制数据
      INSERT INTO episodes_new (
        id, novel_id, episode_number, title, content, summary, 
        duration, status, cliffhanger, created_at, updated_at
      )
      SELECT 
        id, novel_id, episode_number, title, content, summary, 
        duration, status, cliffhanger, created_at, updated_at
      FROM episodes;
      
      -- 3. 删除新表
      DROP TABLE episodes;
      
      -- 4. 重命名
      ALTER TABLE episodes_new RENAME TO episodes;
      
      COMMIT;
    `);
    
    console.log('✅ 回滚成功: 004_remove_episode_asset_columns');
  } catch (error) {
    console.error('❌ 回滚失败:', error);
    db.exec('ROLLBACK');
    throw error;
  } finally {
    db.close();
  }
}

module.exports = { up, down };
