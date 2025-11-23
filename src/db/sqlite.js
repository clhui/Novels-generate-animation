const Database = require('better-sqlite3');
const path = require('path');

// 创建或连接数据库
const db = new Database(path.join(__dirname, '../../data/novels.db'), { verbose: console.log });

// 创建表结构
const initDatabase = () => {
  // 小说表
  db.exec(`
    CREATE TABLE IF NOT EXISTS novels (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT,
      author TEXT,
      genre TEXT,
      status TEXT DEFAULT 'draft',
      version INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 素材表
  db.exec(`
    CREATE TABLE IF NOT EXISTS assets (
      id TEXT PRIMARY KEY,
      novel_id TEXT,
      type TEXT NOT NULL,
      category TEXT,
      name TEXT NOT NULL,
      description TEXT,
      prompt TEXT,
      file_path TEXT,
      metadata TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (novel_id) REFERENCES novels(id) ON DELETE CASCADE
    )
  `);

  // 剧集表
  db.exec(`
    CREATE TABLE IF NOT EXISTS episodes (
      id TEXT PRIMARY KEY,
      novel_id TEXT,
      episode_number INTEGER NOT NULL,
      title TEXT,
      content TEXT,
      summary TEXT,
      duration INTEGER,
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (novel_id) REFERENCES novels(id) ON DELETE CASCADE
    )
  `);

  // 分镜表
  db.exec(`
    CREATE TABLE IF NOT EXISTS scenes (
      id TEXT PRIMARY KEY,
      episode_id TEXT,
      scene_number INTEGER NOT NULL,
      description TEXT,
      prompt TEXT,
      first_frame_prompt TEXT,
      duration INTEGER,
      assets TEXT,
      video_path TEXT,
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (episode_id) REFERENCES episodes(id) ON DELETE CASCADE
    )
  `);

  // 中间产物表
  db.exec(`
    CREATE TABLE IF NOT EXISTS intermediate_products (
      id TEXT PRIMARY KEY,
      source_id TEXT NOT NULL,
      source_type TEXT NOT NULL,
      product_type TEXT NOT NULL,
      data TEXT NOT NULL,
      metadata TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // API配置表
  db.exec(`
    CREATE TABLE IF NOT EXISTS api_configs (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      api_type TEXT NOT NULL,
      model_type TEXT NOT NULL,
      endpoint TEXT NOT NULL,
      api_key TEXT NOT NULL,
      secret_key TEXT,
      extra_config TEXT,
      enabled INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 自定义工作流表 - 合并了 workflow_configs 和 custom_workflows
  db.exec(`
    CREATE TABLE IF NOT EXISTS custom_workflows (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      api_type TEXT,
      description TEXT,
      tags TEXT,
      author TEXT DEFAULT 'anonymous',
      version TEXT DEFAULT '1.0.0',
      workflow_json TEXT NOT NULL,
      node_count INTEGER,
      enabled INTEGER DEFAULT 1,
      
      -- workflow_configs 字段（用于保存工作流配置）
      scenario_type TEXT,  -- 场景类型
      node_mapping TEXT,   -- 节点映射配置 JSON
      mapped_params TEXT,  -- 已映射的参数 JSON
      
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 创建索引
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_assets_novel ON assets(novel_id);
    CREATE INDEX IF NOT EXISTS idx_episodes_novel ON episodes(novel_id);
    CREATE INDEX IF NOT EXISTS idx_scenes_episode ON scenes(episode_id);
    CREATE INDEX IF NOT EXISTS idx_intermediate_source ON intermediate_products(source_id, source_type);
    CREATE INDEX IF NOT EXISTS idx_api_type ON api_configs(api_type);
    CREATE INDEX IF NOT EXISTS idx_model_type ON api_configs(model_type);
    CREATE INDEX IF NOT EXISTS idx_workflow_scenario ON workflow_configs(scenario_type);
    CREATE INDEX IF NOT EXISTS idx_custom_workflow_category ON custom_workflows(category);
    CREATE INDEX IF NOT EXISTS idx_custom_workflow_name ON custom_workflows(name);
  `);

  console.log('✅ SQLite数据库初始化完成');
};

// 迁移 workflow_configs 到 custom_workflows
const migrateWorkflowConfigs = () => {
  try {
    // 首先，检查 custom_workflows 表是否已有新列
    const tableInfo = db.pragma('table_info(custom_workflows)');
    const hasScenarioType = tableInfo.some(col => col.name === 'scenario_type');
    
    if (!hasScenarioType) {
      // 添加缺失的列
      console.log('添加缺失的列到 custom_workflows 表...');
      db.exec(`
        ALTER TABLE custom_workflows ADD COLUMN scenario_type TEXT;
        ALTER TABLE custom_workflows ADD COLUMN node_mapping TEXT;
        ALTER TABLE custom_workflows ADD COLUMN mapped_params TEXT;
      `);
      console.log('✅ 列添加成功');
    }

    // 检查 workflow_configs 表是否有数据
    const checkStmt = db.prepare('SELECT COUNT(*) as count FROM workflow_configs');
    const result = checkStmt.get();
    
    if (result.count === 0) {
      console.log('ℹ️ workflow_configs 表为空，无需迁移');
      return;
    }

    console.log(`开始迁移 ${result.count} 条工作流配置...`);

    // 读取 workflow_configs 表的所有数据
    const configs = db.prepare('SELECT * FROM workflow_configs').all();
    
    for (const config of configs) {
      try {
        // 检查该数据是否已经在 custom_workflows 中
        const existing = db.prepare('SELECT id FROM custom_workflows WHERE id = ?').get(config.id);
        if (existing) {
          console.log(`⏭️ 跳过已存在的配置: ${config.id}`);
          continue;
        }

        // 插入到 custom_workflows 表
        const insertStmt = db.prepare(`
          INSERT INTO custom_workflows (
            id, name, category, api_type, description, tags, 
            author, version, workflow_json, node_count, enabled, 
            scenario_type, node_mapping, mapped_params,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        insertStmt.run(
          config.id,
          config.name,
          config.scenario_type || 'uncategorized',
          config.scenario_type || 'uncategorized',
          config.description || '',
          JSON.stringify([]),  // tags
          'system',
          '1.0.0',
          config.workflow_json,
          config.node_count || 0,
          config.enabled !== undefined ? config.enabled : 1,
          config.scenario_type,  // 保留场景类型
          config.node_mapping || '',  // 保留节点映射
          config.mapped_params || '',  // 保留参数映射
          config.created_at,
          config.updated_at
        );

        console.log(`✅ 迁移成功: ${config.name} (${config.id})`);
      } catch (err) {
        console.warn(`⚠️ 迁移失败: ${config.id}, ${err.message}`);
      }
    }

    console.log('✅ workflow_configs 迁移完成');
  } catch (error) {
    console.warn(`⚠️ 迁移过程出错: ${error.message}`);
  }
};

// 初始化数据库
initDatabase();

// 执行迁移
migrateWorkflowConfigs();

module.exports = db;
