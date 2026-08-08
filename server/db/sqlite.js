const Database = require('better-sqlite3');
const path = require('path');
const config = require('../config');

const dbPath = path.resolve(__dirname, '..', config.dbPath);
const db = new Database(dbPath);

function initDatabase() {
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  // 项目表
  db.exec(`
    CREATE TABLE IF NOT EXISTS novels (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT,
      original_content TEXT,
      adapted_script TEXT,
      adaptation_type TEXT,
      author TEXT,
      genre TEXT,
      status TEXT DEFAULT 'draft',
      current_step INTEGER DEFAULT 1,
      analysis_data TEXT,
      adaptation_analysis TEXT,
      worldbuilding_data TEXT,
      art_style_data TEXT,
      plot_summary_data TEXT,
      version INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 资产表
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
      sub_type TEXT,
      related_character_id TEXT,
      appearance_prompt TEXT,
      voice_prompt TEXT,
      personality_prompt TEXT,
      costume_prompt TEXT,
      scene_overview_prompt TEXT,
      scene_objects_prompt TEXT,
      voice_sample_path TEXT,
      main_voice_sample_id TEXT,
      tags TEXT DEFAULT '[]',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 分集表
  db.exec(`
    CREATE TABLE IF NOT EXISTS episodes (
      id TEXT PRIMARY KEY,
      novel_id TEXT NOT NULL,
      episode_number INTEGER NOT NULL,
      title TEXT,
      summary TEXT,
      content TEXT,
      status TEXT DEFAULT 'draft',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 分镜表
  db.exec(`
    CREATE TABLE IF NOT EXISTS scenes (
      id TEXT PRIMARY KEY,
      novel_id TEXT NOT NULL,
      episode_id TEXT,
      scene_number INTEGER,
      title TEXT,
      description TEXT,
      script TEXT,
      prompt TEXT,
      image_path TEXT,
      animation_path TEXT,
      status TEXT DEFAULT 'draft',
      camera_angle TEXT,
      duration REAL DEFAULT 5.0,
      metadata TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // API 配置表
  db.exec(`
    CREATE TABLE IF NOT EXISTS api_configs (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      model_type TEXT NOT NULL,
      api_key TEXT,
      endpoint TEXT,
      model TEXT,
      capabilities TEXT DEFAULT '[]',
      is_default INTEGER DEFAULT 0,
      status TEXT DEFAULT 'active',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  console.log('✅ 数据库初始化完成');
}

module.exports = { db, initDatabase };
