const Database = require('better-sqlite3');
const path = require('path');

// 创建或连接数据库
const db = new Database(path.join(__dirname, '../../data/novels.db'), { verbose: console.log });

// 初始化数据库（添加新字段）
const initDatabase = () => {
  // 小说表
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
  
  // 添加 adaptation_analysis 列（如果不存在）
  try {
    db.exec(`ALTER TABLE novels ADD COLUMN adaptation_analysis TEXT`);
    console.log('✅ 已添加 adaptation_analysis 列');
  } catch (e) {
    // 列已存在，忽略错误
  }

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
      sub_type TEXT,
      related_character_id TEXT,
      appearance_prompt TEXT,
      voice_prompt TEXT,
      personality_prompt TEXT,
      costume_prompt TEXT,
      scene_overview_prompt TEXT,
      scene_objects_prompt TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (novel_id) REFERENCES novels(id) ON DELETE CASCADE
    )
  `);
  
  // 添加 voice_sample_path 列（如果不存在）
  try {
    db.exec(`ALTER TABLE assets ADD COLUMN voice_sample_path TEXT`);
    console.log('✅ 已添加 voice_sample_path 列');
  } catch (e) {
    // 列已存在，忽略错误
  }
  
  // 添加 main_voice_sample_id 列（如果不存在）
  try {
    db.exec(`ALTER TABLE assets ADD COLUMN main_voice_sample_id TEXT`);
    console.log('✅ 已添加 main_voice_sample_id 列');
  } catch (e) {
    // 列已存在，忽略错误
  }
  
  // 添加 continuation_of 列（如果不存在）
  try {
    db.exec(`ALTER TABLE scenes ADD COLUMN continuation_of INTEGER`);
    console.log('✅ 已添加 continuation_of 列到 scenes 表');
  } catch (e) {
    // 列已存在，忽略错误
  }
  
  // 添加 camera_movement 列（如果不存在）
  try {
    db.exec(`ALTER TABLE scenes ADD COLUMN camera_movement TEXT`);
    console.log('✅ 已添加 camera_movement 列到 scenes 表');
  } catch (e) {
    // 列已存在，忽略错误
  }
  
  // 添加 sound_effect 列（如果不存在）
  try {
    db.exec(`ALTER TABLE scenes ADD COLUMN sound_effect TEXT`);
    console.log('✅ 已添加 sound_effect 列到 scenes 表');
  } catch (e) {
    // 列已存在，忽略错误
  }
  
  // 添加 character_name 列（如果不存在）
  try {
    db.exec(`ALTER TABLE scenes ADD COLUMN character_name TEXT`);
    console.log('✅ 已添加 character_name 列到 scenes 表');
  } catch (e) {
    // 列已存在，忽略错误
  }
  
  // 添加 costume_name 列（如果不存在）
  try {
    db.exec(`ALTER TABLE scenes ADD COLUMN costume_name TEXT`);
    console.log('✅ 已添加 costume_name 列到 scenes 表');
  } catch (e) {
    // 列已存在，忽略错误
  }
  
  // 添加 location_name 列（如果不存在）
  try {
    db.exec(`ALTER TABLE scenes ADD COLUMN location_name TEXT`);
    console.log('✅ 已添加 location_name 列到 scenes 表');
  } catch (e) {
    // 列已存在，忽略错误
  }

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
      cliffhanger TEXT,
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
      original_text TEXT,
      dialogue_text TEXT,
      emotion_prompt TEXT,
      visual_prompt TEXT,
      selected_character_id TEXT,
      character_expression TEXT,
      character_action TEXT,
      selected_costume_id TEXT,
      selected_scene_id TEXT,
      scene_objects TEXT,
      lighting_style TEXT,
      first_frame_image TEXT,
      video_clip_path TEXT,
      voice_audio_path TEXT,
      composed_video_path TEXT,
      continuation_of INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (episode_id) REFERENCES episodes(id) ON DELETE CASCADE
    )
  `);

  // 剧本与分镜头表 - 第三步
  db.exec(`
    CREATE TABLE IF NOT EXISTS script_storyboard (
      id TEXT PRIMARY KEY,
      adaptation_strategy_id TEXT NOT NULL,
      novel_id TEXT NOT NULL,
      script_content TEXT,
      storyboard_data TEXT,
      episode_summaries TEXT,
      scene_breakdown TEXT,
      visual_references TEXT,
      dialogue_requirements TEXT,
      pacing_notes TEXT,
      status TEXT DEFAULT 'draft',
      completed INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (adaptation_strategy_id) REFERENCES adaptation_strategies(id) ON DELETE CASCADE,
      FOREIGN KEY (novel_id) REFERENCES novels(id) ON DELETE CASCADE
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

  // 工作流配置表
  db.exec(`
    CREATE TABLE IF NOT EXISTS workflow_configs (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      scenario_type TEXT,
      workflow_json TEXT NOT NULL,
      node_mapping TEXT,
      node_count INTEGER,
      mapped_params TEXT DEFAULT '[]',
      description TEXT,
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

  // 全局资产版本表 - 追踪资产的版本历史
  db.exec(`
    CREATE TABLE IF NOT EXISTS asset_versions (
      id TEXT PRIMARY KEY,
      asset_id TEXT NOT NULL,
      version_number INTEGER NOT NULL,
      novel_id TEXT,
      step_number INTEGER NOT NULL,
      source_type TEXT,
      content_hash TEXT,
      metadata TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_by TEXT,
      FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE,
      FOREIGN KEY (novel_id) REFERENCES novels(id) ON DELETE CASCADE,
      UNIQUE(asset_id, version_number)
    )
  `);

  // 资产依赖表 - 追踪资产之间的依赖关系
  db.exec(`
    CREATE TABLE IF NOT EXISTS asset_dependencies (
      id TEXT PRIMARY KEY,
      dependent_asset_id TEXT NOT NULL,
      dependency_asset_id TEXT NOT NULL,
      dependency_type TEXT,
      novel_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (dependent_asset_id) REFERENCES assets(id) ON DELETE CASCADE,
      FOREIGN KEY (dependency_asset_id) REFERENCES assets(id) ON DELETE CASCADE,
      FOREIGN KEY (novel_id) REFERENCES novels(id) ON DELETE CASCADE,
      UNIQUE(dependent_asset_id, dependency_asset_id)
    )
  `);

  // 资产选择记录表 - 记录用户的手动选择和AI自选
  db.exec(`
    CREATE TABLE IF NOT EXISTS asset_selections (
      id TEXT PRIMARY KEY,
      novel_id TEXT NOT NULL,
      step_number INTEGER NOT NULL,
      asset_id TEXT NOT NULL,
      asset_version_id TEXT,
      selection_type TEXT NOT NULL,
      selector_type TEXT,
      selected_by TEXT,
      confidence_score REAL,
      metadata TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (novel_id) REFERENCES novels(id) ON DELETE CASCADE,
      FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE,
      FOREIGN KEY (asset_version_id) REFERENCES asset_versions(id) ON DELETE SET NULL
    )
  `);

  // 服装表（独立管理）
  db.exec(`
    CREATE TABLE IF NOT EXISTS costumes (
      id TEXT PRIMARY KEY,
      character_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      occasions TEXT,
      color_scheme TEXT,
      material TEXT,
      prompt TEXT,
      source TEXT DEFAULT 'manual',
      front_image TEXT,
      side_image TEXT,
      back_image TEXT,
      detail_images TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (character_id) REFERENCES assets(id) ON DELETE CASCADE
    )
  `);

  // 角色肖像表（多角度、多表情）
  db.exec(`
    CREATE TABLE IF NOT EXISTS character_portraits (
      id TEXT PRIMARY KEY,
      character_id TEXT NOT NULL,
      angle TEXT NOT NULL,
      expression TEXT,
      image_path TEXT,
      prompt_used TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (character_id) REFERENCES assets(id) ON DELETE CASCADE
    )
  `);

  // 角色语音样例表
  db.exec(`
    CREATE TABLE IF NOT EXISTS character_voice_samples (
      id TEXT PRIMARY KEY,
      character_id TEXT NOT NULL,
      sample_type TEXT,
      text_content TEXT,
      audio_path TEXT,
      voice_prompt_used TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (character_id) REFERENCES assets(id) ON DELETE CASCADE
    )
  `);

  // 服装图像表（生成历史）
  db.exec(`
    CREATE TABLE IF NOT EXISTS costume_images (
      id TEXT PRIMARY KEY,
      costume_id TEXT NOT NULL,
      image_path TEXT NOT NULL,
      prompt TEXT,
      seed INTEGER,
      api_config_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (costume_id) REFERENCES assets(id) ON DELETE CASCADE
    )
  `);

  // 场景样例图片表（多角度）
  db.exec(`
    CREATE TABLE IF NOT EXISTS scene_reference_images (
      id TEXT PRIMARY KEY,
      scene_id TEXT NOT NULL,
      angle TEXT,
      description TEXT,
      image_path TEXT,
      prompt_used TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (scene_id) REFERENCES assets(id) ON DELETE CASCADE
    )
  `);

  console.log('✅ SQLite数据库表创建完成');
  
  // 添加新字段（如果不存在）- 必须在创建索引之前执行
  try {
    // 检查 novels 表字段
    const novelsTableInfo = db.prepare("PRAGMA table_info(novels)").all();
    const novelsColumns = novelsTableInfo.map(col => col.name);
    
    if (!novelsColumns.includes('current_step')) {
      console.log('➡️ 添加 novels.current_step 字段...');
      db.exec('ALTER TABLE novels ADD COLUMN current_step INTEGER DEFAULT 1');
    }
    
    if (!novelsColumns.includes('analysis_data')) {
      console.log('➡️ 添加 novels.analysis_data 字段...');
      db.exec('ALTER TABLE novels ADD COLUMN analysis_data TEXT');
    }
    
    if (!novelsColumns.includes('worldbuilding_data')) {
      console.log('➡️ 添加 novels.worldbuilding_data 字段...');
      db.exec('ALTER TABLE novels ADD COLUMN worldbuilding_data TEXT');
    }
    
    if (!novelsColumns.includes('art_style_data')) {
      console.log('➡️ 添加 novels.art_style_data 字段...');
      db.exec('ALTER TABLE novels ADD COLUMN art_style_data TEXT');
    }
    
    if (!novelsColumns.includes('plot_summary_data')) {
      console.log('➡️ 添加 novels.plot_summary_data 字段...');
      db.exec('ALTER TABLE novels ADD COLUMN plot_summary_data TEXT');
    }
    
    // 检查 assets 表字段
    const assetsTableInfo = db.prepare("PRAGMA table_info(assets)").all();
    const assetsColumns = assetsTableInfo.map(col => col.name);
    
    const assetsNewFields = [
      'sub_type', 'related_character_id', 'appearance_prompt', 
      'voice_prompt', 'personality_prompt', 'costume_prompt',
      'scene_overview_prompt', 'scene_objects_prompt'
    ];
    
    for (const field of assetsNewFields) {
      if (!assetsColumns.includes(field)) {
        console.log(`➡️ 添加 assets.${field} 字段...`);
        db.exec(`ALTER TABLE assets ADD COLUMN ${field} TEXT`);
      }
    }
    
    // 检查 episodes 表字段
    const episodesTableInfo = db.prepare("PRAGMA table_info(episodes)").all();
    const episodesColumns = episodesTableInfo.map(col => col.name);
    
    const episodesNewFields = ['cliffhanger', 'main_characters', 'main_scenes', 'main_costumes'];
    
    for (const field of episodesNewFields) {
      if (!episodesColumns.includes(field)) {
        console.log(`➡️ 添加 episodes.${field} 字段...`);
        db.exec(`ALTER TABLE episodes ADD COLUMN ${field} TEXT`);
      }
    }
    
    // 检查 scenes 表字段
    const scenesTableInfo = db.prepare("PRAGMA table_info(scenes)").all();
    const scenesColumns = scenesTableInfo.map(col => col.name);
    
    const scenesNewFields = [
      'original_text', 'dialogue_text', 'emotion_prompt', 'visual_prompt',
      'selected_character_id', 'character_expression', 'character_action',
      'selected_costume_id', 'selected_scene_id', 'scene_objects', 'lighting_style',
      'first_frame_image', 'video_clip_path', 'voice_audio_path', 'composed_video_path'
    ];
    
    for (const field of scenesNewFields) {
      if (!scenesColumns.includes(field)) {
        console.log(`➡️ 添加 scenes.${field} 字段...`);
        db.exec(`ALTER TABLE scenes ADD COLUMN ${field} TEXT`);
      }
    }
    
    console.log('✅ 数据库字段迁移完成');
  } catch (error) {
    console.error('⚠️ 数据库迁移错误:', error.message);
  }

  // 创建索引（必须在字段添加之后）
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
    
    -- 全局资产流转索引
    CREATE INDEX IF NOT EXISTS idx_asset_versions_asset ON asset_versions(asset_id);
    CREATE INDEX IF NOT EXISTS idx_asset_versions_step ON asset_versions(step_number);
    CREATE INDEX IF NOT EXISTS idx_asset_versions_novel ON asset_versions(novel_id);
    CREATE INDEX IF NOT EXISTS idx_asset_dependencies_dependent ON asset_dependencies(dependent_asset_id);
    CREATE INDEX IF NOT EXISTS idx_asset_dependencies_dependency ON asset_dependencies(dependency_asset_id);
    CREATE INDEX IF NOT EXISTS idx_asset_selections_novel_step ON asset_selections(novel_id, step_number);
    CREATE INDEX IF NOT EXISTS idx_asset_selections_asset ON asset_selections(asset_id);
    
    -- 新增索引（第二步素材管理）
    CREATE INDEX IF NOT EXISTS idx_costumes_character ON costumes(character_id);
    CREATE INDEX IF NOT EXISTS idx_portraits_character ON character_portraits(character_id);
    CREATE INDEX IF NOT EXISTS idx_voice_samples_character ON character_voice_samples(character_id);
    CREATE INDEX IF NOT EXISTS idx_scene_images_scene ON scene_reference_images(scene_id);
    
    -- 新增索引（第三步镜头资产选择）
    CREATE INDEX IF NOT EXISTS idx_scenes_character ON scenes(selected_character_id);
    CREATE INDEX IF NOT EXISTS idx_scenes_costume ON scenes(selected_costume_id);
    CREATE INDEX IF NOT EXISTS idx_scenes_scene ON scenes(selected_scene_id);
  `);

  console.log('✅ SQLite数据库初始化完成');
  
  // 数据库迁移：为已有表添加新字段
  try {
    // 检查 novels 表是否存在 original_content 字段
    const checkColumn = db.prepare("PRAGMA table_info(novels)").all();
    const hasOriginalContent = checkColumn.some(col => col.name === 'original_content');
    const hasAdaptedScript = checkColumn.some(col => col.name === 'adapted_script');
    const hasAdaptationType = checkColumn.some(col => col.name === 'adaptation_type');
    
    if (!hasOriginalContent) {
      db.exec('ALTER TABLE novels ADD COLUMN original_content TEXT');
      console.log('✅ 已添加 novels.original_content 字段');
    }
    
    if (!hasAdaptedScript) {
      db.exec('ALTER TABLE novels ADD COLUMN adapted_script TEXT');
      console.log('✅ 已添加 novels.adapted_script 字段');
    }
    
    if (!hasAdaptationType) {
      db.exec('ALTER TABLE novels ADD COLUMN adaptation_type TEXT');
      console.log('✅ 已添加 novels.adaptation_type 字段');
    }
  } catch (error) {
    console.error('⚠️  数据库迁移失败:', error.message);
  }
};

// 初始化数据库
initDatabase();

module.exports = db;
