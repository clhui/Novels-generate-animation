/**
 * 旧库数据迁移脚本
 * 从 data/novels.db（旧版 27 表结构）迁移核心数据到 studio/data/studio.db（新版精简结构）
 * 用法: node studio/scripts/migrate.js [--dry-run]
 */
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const ROOT = path.resolve(__dirname, '../..');
const LEGACY_DB = path.join(ROOT, 'data/novels.db');
const NEW_DB = path.join(ROOT, 'studio/data/studio.db');
const DRY_RUN = process.argv.includes('--dry-run');

if (!fs.existsSync(LEGACY_DB)) {
  console.error(`❌ 旧库不存在: ${LEGACY_DB}`);
  process.exit(1);
}

// 确保新库目录存在
fs.mkdirSync(path.dirname(NEW_DB), { recursive: true });

const legacy = new Database(LEGACY_DB, { readonly: true });
const fresh = !fs.existsSync(NEW_DB) || DRY_RUN;

if (DRY_RUN) {
  console.log('🧪 干跑模式：只统计，不写入');
} else {
  // 备份旧库（防止迁移破坏；失败仅警告，源库只读打开不会损坏）
  try {
    const backup = path.join(ROOT, 'data/backups', `novels_${Date.now()}.db`);
    fs.mkdirSync(path.dirname(backup), { recursive: true });
    fs.copyFileSync(LEGACY_DB, backup);
    console.log(`📦 旧库已备份: ${backup}`);
  } catch (e) {
    console.warn(`⚠️ 旧库备份失败（不影响迁移）: ${e.message}`);
  }
}

const stats = { projects: 0, assets: 0, episodes: 0, scenes: 0, api_configs: 0, workflows: 0, tasks: 0 };

function hasTable(db, name) {
  return db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name) != null;
}

function migrateProjects(src, dst) {
  if (!hasTable(src, 'novels')) return;
  const rows = src.prepare('SELECT * FROM novels').all();
  const insert = dst.prepare(`
    INSERT OR REPLACE INTO projects (id, title, author, genre, description, content, adapted_script,
      analysis_data, worldbuilding, art_style, status, current_step, created_at, updated_at)
    VALUES (@id, @title, @author, @genre, @description, @content, @adapted_script,
      @analysis_data, @worldbuilding, @art_style, @status, @current_step, @created_at, @updated_at)
  `);
  for (const n of rows) {
    insert.run({
      id: n.id,
      title: n.title || '未命名项目',
      author: n.author || '',
      genre: n.genre || '',
      description: n.description || '',
      content: n.content || n.original_content || '',
      adapted_script: n.adapted_script || '',
      analysis_data: n.analysis_data || n.adaptation_analysis || '{}',
      worldbuilding: n.worldbuilding_data || '{}',
      art_style: n.art_style_data || '',
      status: n.status || 'draft',
      current_step: n.current_step || 1,
      created_at: n.created_at,
      updated_at: n.updated_at,
    });
    stats.projects++;
  }
  console.log(`✅ 项目: ${rows.length} 条`);
}

function migrateAssets(src, dst) {
  if (!hasTable(src, 'assets')) return;
  const rows = src.prepare('SELECT * FROM assets').all();
  const insert = dst.prepare(`
    INSERT OR REPLACE INTO assets (id, project_id, type, name, description, prompt,
      appearance_prompt, voice_prompt, personality_prompt, costume_prompt,
      scene_overview_prompt, scene_objects_prompt, file_path, thumb_path,
      related_asset_id, metadata, status, error, created_at, updated_at)
    VALUES (@id, @project_id, @type, @name, @description, @prompt,
      @appearance_prompt, @voice_prompt, @personality_prompt, @costume_prompt,
      @scene_overview_prompt, @scene_objects_prompt, @file_path, @thumb_path,
      @related_asset_id, @metadata, @status, @error, @created_at, @updated_at)
  `);
  for (const a of rows) {
    insert.run({
      id: a.id,
      project_id: a.novel_id || '',
      type: normalizeAssetType(a.type, a.category),
      name: a.name || '未命名资产',
      description: a.description || '',
      prompt: a.prompt || '',
      appearance_prompt: a.appearance_prompt || '',
      voice_prompt: a.voice_prompt || '',
      personality_prompt: a.personality_prompt || '',
      costume_prompt: a.costume_prompt || '',
      scene_overview_prompt: a.scene_overview_prompt || '',
      scene_objects_prompt: a.scene_objects_prompt || '',
      file_path: a.file_path || '',
      thumb_path: '',
      related_asset_id: a.related_character_id || '',
      metadata: a.metadata || '{}',
      status: a.file_path ? 'completed' : 'pending',
      error: '',
      created_at: a.created_at,
      updated_at: a.updated_at,
    });
    stats.assets++;
  }
  console.log(`✅ 资产: ${rows.length} 条`);
}

function normalizeAssetType(type, category) {
  const t = (type || '').toLowerCase();
  if (['character', 'scene', 'prop', 'costume', 'audio'].includes(t)) return t;
  if (t === 'asset') {
    const c = (category || '').toLowerCase();
    if (['sound', 'voice', 'audio', 'music'].includes(c)) return 'audio';
    if (['character', 'scene', 'prop', 'costume'].includes(c)) return c;
    return 'prop';
  }
  if (['sound', 'voice', 'music'].includes(t)) return 'audio';
  return 'prop';
}

function migrateEpisodes(src, dst) {
  if (!hasTable(src, 'episodes')) return;
  const rows = src.prepare('SELECT * FROM episodes').all();
  const insert = dst.prepare(`
    INSERT OR REPLACE INTO episodes (id, project_id, episode_number, title, summary, content, status, created_at, updated_at)
    VALUES (@id, @project_id, @episode_number, @title, @summary, @content, @status, @created_at, @updated_at)
  `);
  for (const e of rows) {
    insert.run({
      id: e.id,
      project_id: e.novel_id || '',
      episode_number: e.episode_number || 0,
      title: e.title || `第${e.episode_number}集`,
      summary: e.summary || '',
      content: e.content || '',
      status: e.status || 'draft',
      created_at: e.created_at,
      updated_at: e.updated_at,
    });
    stats.episodes++;
  }
  console.log(`✅ 剧集: ${rows.length} 条`);
}

function migrateScenes(src, dst) {
  if (!hasTable(src, 'scenes')) return;
  const rows = src.prepare('SELECT * FROM scenes').all();
  const insert = dst.prepare(`
    INSERT OR REPLACE INTO scenes (id, project_id, episode_id, scene_number, title, description,
      dialogue, camera, duration, prompt, image_path, video_path, audio_path, status, metadata, created_at, updated_at)
    VALUES (@id, @project_id, @episode_id, @scene_number, @title, @description,
      @dialogue, @camera, @duration, @prompt, @image_path, @video_path, @audio_path, @status, @metadata, @created_at, @updated_at)
  `);
  for (const s of rows) {
    insert.run({
      id: s.id,
      project_id: s.novel_id || '',
      episode_id: s.episode_id || '',
      scene_number: s.scene_number || 0,
      title: s.title || `分镜 ${s.scene_number || ''}`.trim(),
      description: s.description || '',
      dialogue: s.dialogue_text || s.original_text || '',
      camera: s.camera_movement || '',
      duration: s.duration || 5,
      prompt: s.visual_prompt || s.prompt || '',
      image_path: s.first_frame_image || '',
      video_path: s.video_clip_path || s.composed_video_path || '',
      audio_path: s.voice_audio_path || '',
      status: s.status || 'draft',
      metadata: JSON.stringify({ emotion: s.emotion_prompt || '', character: s.character_name || '', location: s.location_name || '', costume: s.costume_name || '' }),
      created_at: s.created_at,
      updated_at: s.updated_at,
    });
    stats.scenes++;
  }
  console.log(`✅ 场景/分镜: ${rows.length} 条`);
}

function migrateApiConfigs(src, dst) {
  if (!hasTable(src, 'api_configs')) return;
  const rows = src.prepare('SELECT * FROM api_configs').all();
  const insert = dst.prepare(`
    INSERT OR REPLACE INTO api_configs (id, name, api_type, model_type, endpoint, api_key, secret_key,
      extra_config, enabled, is_default, created_at, updated_at)
    VALUES (@id, @name, @api_type, @model_type, @endpoint, @api_key, @secret_key,
      @extra_config, @enabled, @is_default, @created_at, @updated_at)
  `);
  for (const c of rows) {
    insert.run({
      id: c.id,
      name: c.name || '未命名配置',
      api_type: c.api_type || 'text2text',
      model_type: c.model_type || 'openai',
      endpoint: c.endpoint || '',
      api_key: c.api_key || '',
      secret_key: c.secret_key || '',
      extra_config: c.extra_config || '{}',
      enabled: c.enabled === 0 ? 0 : 1,
      is_default: 0,
      created_at: c.created_at,
      updated_at: c.updated_at,
    });
    stats.api_configs++;
  }
  console.log(`✅ API 配置: ${rows.length} 条`);
}

function migrateWorkflows(src, dst) {
  if (!hasTable(src, 'workflow_configs')) return;
  const rows = src.prepare('SELECT * FROM workflow_configs').all();
  const insert = dst.prepare(`
    INSERT OR REPLACE INTO workflows (id, name, scenario_type, workflow_json, node_mapping,
      node_count, mapped_params, description, enabled, created_at, updated_at)
    VALUES (@id, @name, @scenario_type, @workflow_json, @node_mapping,
      @node_count, @mapped_params, @description, @enabled, @created_at, @updated_at)
  `);
  for (const w of rows) {
    insert.run({
      id: w.id,
      name: w.name || '未命名工作流',
      scenario_type: w.scenario_type || '',
      workflow_json: w.workflow_json || '{}',
      node_mapping: w.node_mapping || '{}',
      node_count: w.node_count || 0,
      mapped_params: w.mapped_params || '[]',
      description: w.description || '',
      enabled: w.enabled === 0 ? 0 : 1,
      created_at: w.created_at,
      updated_at: w.updated_at,
    });
    stats.workflows++;
  }
  console.log(`✅ 工作流: ${rows.length} 条`);
}

// ============ 执行 ============
console.log('🔄 开始迁移旧库数据...');
console.log(`  旧库: ${LEGACY_DB}`);
console.log(`  新库: ${NEW_DB}\n`);

if (!DRY_RUN) {
  // 初始化新库 schema
  const schema = fs.readFileSync(path.join(__dirname, '../server/db/schema.sql'), 'utf-8');
  const db = new Database(NEW_DB);
  db.exec(schema);

  migrateProjects(legacy, db);
  migrateAssets(legacy, db);
  migrateEpisodes(legacy, db);
  migrateScenes(legacy, db);
  migrateApiConfigs(legacy, db);
  migrateWorkflows(legacy, db);

  db.close();
  console.log('\n🎉 迁移完成！统计:', JSON.stringify(stats));
} else {
  // 干跑模式：只统计不写入
  const tmp = new Database(':memory:');
  const schema = fs.readFileSync(path.join(__dirname, '../server/db/schema.sql'), 'utf-8');
  tmp.exec(schema);
  migrateProjects(legacy, tmp);
  migrateAssets(legacy, tmp);
  migrateEpisodes(legacy, tmp);
  migrateScenes(legacy, tmp);
  migrateApiConfigs(legacy, tmp);
  migrateWorkflows(legacy, tmp);
  tmp.close();
  console.log('\n🧪 干跑统计:', JSON.stringify(stats));
}

legacy.close();
