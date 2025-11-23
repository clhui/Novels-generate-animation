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

module.exports = db;
