/**
 * 数据库连接与初始化
 */
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const config = require('../config');

// 确保目录存在
fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
fs.mkdirSync(config.uploadDir, { recursive: true });
fs.mkdirSync(config.downloadDir, { recursive: true });

const db = new Database(config.dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function initSchema() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
  db.exec(schema);
  migrate();
}

/**
 * 幂等迁移：为旧库补缺失列 / 建新表
 */
function migrate() {
  // workflows 补列
  const wfCols = db.prepare('PRAGMA table_info(workflows)').all().map((c) => c.name);
  const addCol = (table, name, ddl) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
    if (!cols.includes(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${ddl}`);
  };
  addCol('workflows', 'source', "TEXT DEFAULT 'custom'");
  addCol('workflows', 'tags', "TEXT DEFAULT '[]'");
  addCol('workflows', 'extra_meta', "TEXT DEFAULT '{}'");

  // scenes 补 camera_pos_id
  addCol('scenes', 'camera_pos_id', "TEXT DEFAULT ''");
  // 镜头级资产绑定（分镜→角色/服装/场景 + 表情）
  addCol('scenes', 'character_id', "TEXT DEFAULT ''");
  addCol('scenes', 'costume_id', "TEXT DEFAULT ''");
  addCol('scenes', 'scene_asset_id', "TEXT DEFAULT ''");
  addCol('scenes', 'expression', "TEXT DEFAULT ''");
  // H3 参考生视频（Ref2VA）分镜提示词
  addCol('scenes', 'h3_prompt', "TEXT DEFAULT ''");
  // 分镜情绪（每镜主导心境 + 相对上一镜的变化）
  addCol('scenes', 'mood', "TEXT DEFAULT ''");
  addCol('scenes', 'emotion_change', "TEXT DEFAULT ''");
  // 分镜连续性参考：是否参考同机位上一镜结束帧 / 下一镜起始帧
  addCol('scenes', 'ref_prev_end', "TEXT DEFAULT ''");
  addCol('scenes', 'ref_next_start', "TEXT DEFAULT ''");

  // projects 补 改编战略企划书 JSON 列
  addCol('projects', 'strategy_data', "TEXT DEFAULT '{}'");

  // episodes 补 集尾伏笔/钩子
  addCol('episodes', 'hook', "TEXT DEFAULT ''");

  // projects 补 各步骤自定义系统提示词 JSON 列
  addCol('projects', 'prompts', "TEXT DEFAULT '{}'");
  // projects 补 项目设置 JSON 列（如 use_editing_principles 分镜剪辑原则注入开关）
  addCol('projects', 'settings', "TEXT DEFAULT '{}'");
  // generation_logs 补 ComfyUI 底模 / 工作流可读名
  addCol('generation_logs', 'ckpt_name', "TEXT DEFAULT ''");
  addCol('generation_logs', 'workflow_name', "TEXT DEFAULT ''");
  // projects 补 全篇情绪弧线（改编稿时提炼，JSON 数组 [{segment,mood,shift}]）
  addCol('projects', 'emotion_arc', "TEXT DEFAULT '[]'");

  // camera_positions 表
  try { db.exec(`
    CREATE TABLE IF NOT EXISTS camera_positions (
      id            TEXT PRIMARY KEY,
      project_id    TEXT NOT NULL,
      name          TEXT NOT NULL,
      description   TEXT DEFAULT '',
      color         TEXT DEFAULT '#1677ff',
      order_index   INTEGER DEFAULT 0,
      created_at    TEXT DEFAULT (datetime('now','localtime')),
      updated_at    TEXT DEFAULT (datetime('now','localtime'))
    )
  `); } catch (_) {}
  try { db.exec(`CREATE INDEX IF NOT EXISTS idx_camera_pos_project ON camera_positions(project_id, order_index)`); } catch (_) {}

  // generation_logs 表（统一生成历史 / 版本载体）
  try { db.exec(`
    CREATE TABLE IF NOT EXISTS generation_logs (
      id            TEXT PRIMARY KEY,
      project_id    TEXT DEFAULT '',
      content_type  TEXT NOT NULL,
      target_type   TEXT DEFAULT '',
      target_id     TEXT DEFAULT '',
      task_id       TEXT DEFAULT '',
      provider      TEXT DEFAULT '',
      model         TEXT DEFAULT '',
      endpoint      TEXT DEFAULT '',
      config_name   TEXT DEFAULT '',
      config_id     TEXT DEFAULT '',
      prompt        TEXT DEFAULT '',
      params        TEXT DEFAULT '{}',
      result_path   TEXT DEFAULT '',
      summary       TEXT DEFAULT '',
      status        TEXT DEFAULT 'done',
      error         TEXT DEFAULT '',
      version       INTEGER DEFAULT 1,
      created_at    TEXT DEFAULT (datetime('now','localtime'))
    )
  `); } catch (_) {}
  try { db.exec(`CREATE INDEX IF NOT EXISTS idx_genlogs_project ON generation_logs(project_id, content_type)`); } catch (_) {}
  try { db.exec(`CREATE INDEX IF NOT EXISTS idx_genlogs_target ON generation_logs(target_type, target_id, created_at)`); } catch (_) {}

  // strategy_decisions 表（改编战略决策日志：AI 建议 vs 人工拍板）
  try { db.exec(`
    CREATE TABLE IF NOT EXISTS strategy_decisions (
      id                  TEXT PRIMARY KEY,
      project_id          TEXT NOT NULL,
      strategy_version    INTEGER DEFAULT 1,
      module_key          TEXT NOT NULL,
      module_title        TEXT DEFAULT '',
      decision_point      TEXT NOT NULL,
      field               TEXT DEFAULT '',
      ai_suggestion       TEXT DEFAULT '',
      status              TEXT DEFAULT 'suggested',
      user_decision       TEXT DEFAULT '',
      user_reasoning      TEXT DEFAULT '',
      impact_level        TEXT DEFAULT 'medium',
      impact_description  TEXT DEFAULT '',
      alternative_options TEXT DEFAULT '[]',
      decided_by          TEXT DEFAULT '',
      decided_at          TEXT DEFAULT '',
      created_at          TEXT DEFAULT (datetime('now','localtime'))
    )
  `); } catch (_) {}
  try { db.exec(`CREATE INDEX IF NOT EXISTS idx_strategy_decisions_project ON strategy_decisions(project_id, module_key, status)`); } catch (_) {}

  // 资产内容快照表：每次资产的文字设定（name/description/prompt/..._prompt）发生变化，先归档旧值。
  // 目的是让「自动提取替换 / AI 优化 / 手动编辑 / 合并」覆盖内容后，仍可回滚到任意历史版本。
  try { db.exec(`
    CREATE TABLE IF NOT EXISTS asset_content_history (
      id            TEXT PRIMARY KEY,
      asset_id      TEXT NOT NULL,            -- assets.id
      project_id    TEXT DEFAULT '',
      content       TEXT DEFAULT '{}',        -- JSON 快照：{name, description, prompt, appearance_prompt, ...}
      change_type   TEXT DEFAULT 'update',    -- created / manual / auto_extract / auto_prompt / merge / rollback
      version       INTEGER DEFAULT 1,        -- 同 asset 递增
      created_at    TEXT DEFAULT (datetime('now','localtime'))
    )
  `); } catch (_) {}
  try { db.exec(`CREATE INDEX IF NOT EXISTS idx_acont_history_asset ON asset_content_history(asset_id, version)`); } catch (_) {}

  // 改编稿全文版本快照表：每次 generateAdaptation 落一条全文快照，保留可回滚/可追溯的历史版本。
  // 与 asset_content_history 同理，覆盖写也保留旧版本。
  try { db.exec(`
    CREATE TABLE IF NOT EXISTS adaptation_versions (
      id          TEXT PRIMARY KEY,
      project_id  TEXT NOT NULL,
      version     INTEGER DEFAULT 1,
      script      TEXT DEFAULT '',        -- 全文快照
      config_id   TEXT DEFAULT '',
      config_name TEXT DEFAULT '',
      model       TEXT DEFAULT '',
      provider    TEXT DEFAULT '',
      endpoint    TEXT DEFAULT '',
      temperature TEXT DEFAULT '',
      system      TEXT DEFAULT '',
      content_len INTEGER DEFAULT 0,
      summary     TEXT DEFAULT '',
      created_at  TEXT DEFAULT (datetime('now','localtime')),
      UNIQUE(project_id, version)
    )
  `); } catch (_) {}
  try { db.exec(`CREATE INDEX IF NOT EXISTS idx_adap_versions_project ON adaptation_versions(project_id, version)`); } catch (_) {}

  // 一次性回填：为已有 adaptation genLog 的项目补版本行（幂等，重启不重复）。
  // 旧 genLog 无全文，script=''，content_len 取 summary 长度。
  try {
    const backfill = db.prepare(`
      SELECT id, project_id, version, provider, model, endpoint,
             COALESCE(config_name, '') AS config_name,
             COALESCE(config_id, '') AS config_id,
             summary, created_at
      FROM generation_logs
      WHERE content_type = 'adaptation'
    `).all();
    const insert = db.prepare(`
      INSERT OR IGNORE INTO adaptation_versions
        (id, project_id, version, script, config_id, config_name, model, provider,
         endpoint, temperature, system, content_len, summary, created_at)
      VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, '', '', ?, ?, ?)
    `);
    for (const g of backfill) {
      insert.run(
        g.id, g.project_id, g.version, g.config_id, g.config_name,
        g.model, g.provider, g.endpoint,
        (g.summary || '').length, g.summary || '', g.created_at
      );
    }
  } catch (e) { console.warn('[migrate] adaptation_versions 回填失败:', e.message); }
}

module.exports = { db, initSchema };
