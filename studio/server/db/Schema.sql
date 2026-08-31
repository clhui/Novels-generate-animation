-- ============================================================
-- 小说→动画 导演工作台 v3 数据库结构 (studio.db)
-- 设计目标：覆盖完整主链路，同时兼容旧库数据迁移
-- ============================================================

-- 项目（小说）
CREATE TABLE IF NOT EXISTS projects (
  id            TEXT PRIMARY KEY,
  title         TEXT NOT NULL,
  author        TEXT DEFAULT '',
  genre         TEXT DEFAULT '',
  description   TEXT DEFAULT '',
  content       TEXT DEFAULT '',          -- 小说原文
  adapted_script TEXT DEFAULT '',         -- 改编稿
  analysis_data TEXT DEFAULT '{}',        -- AI 分析结果 (JSON)
  worldbuilding TEXT DEFAULT '{}',        -- 世界观 (JSON)
  art_style     TEXT DEFAULT '',          -- 艺术风格
  strategy_data TEXT DEFAULT '{}',        -- 改编战略企划书 (JSON，7 模块 + 决策回写)
  prompts      TEXT DEFAULT '{}',        -- 各步骤自定义系统提示词 (JSON: {analysis, adaptation})
  status        TEXT DEFAULT 'draft',     -- draft / in_progress / completed
  current_step  INTEGER DEFAULT 1,        -- 当前流水线步骤 (1-8)
  created_at    TEXT DEFAULT (datetime('now','localtime')),
  updated_at    TEXT DEFAULT (datetime('now','localtime'))
);

-- 资产（角色/场景/道具/服装/音频）
CREATE TABLE IF NOT EXISTS assets (
  id            TEXT PRIMARY KEY,
  project_id    TEXT NOT NULL,
  type          TEXT NOT NULL,            -- character / scene / prop / costume / audio
  name          TEXT NOT NULL,
  description   TEXT DEFAULT '',
  prompt        TEXT DEFAULT '',
  appearance_prompt TEXT DEFAULT '',
  voice_prompt  TEXT DEFAULT '',
  personality_prompt TEXT DEFAULT '',
  costume_prompt TEXT DEFAULT '',
  scene_overview_prompt TEXT DEFAULT '',
  scene_objects_prompt TEXT DEFAULT '',
  file_path     TEXT DEFAULT '',          -- 生成产物路径（图片/音频）
  thumb_path    TEXT DEFAULT '',
  related_asset_id TEXT DEFAULT '',       -- 关联资产（如角色→服装）
  metadata      TEXT DEFAULT '{}',
  status        TEXT DEFAULT 'pending',   -- pending / generating / completed / failed
  error         TEXT DEFAULT '',
  created_at    TEXT DEFAULT (datetime('now','localtime')),
  updated_at    TEXT DEFAULT (datetime('now','localtime'))
);
CREATE INDEX IF NOT EXISTS idx_assets_project ON assets(project_id);
CREATE INDEX IF NOT EXISTS idx_assets_type ON assets(project_id, type);

-- 剧集
CREATE TABLE IF NOT EXISTS episodes (
  id            TEXT PRIMARY KEY,
  project_id    TEXT NOT NULL,
  episode_number INTEGER NOT NULL,
  title         TEXT DEFAULT '',
  summary       TEXT DEFAULT '',
  content       TEXT DEFAULT '',
  hook          TEXT DEFAULT '',
  status        TEXT DEFAULT 'draft',
  created_at    TEXT DEFAULT (datetime('now','localtime')),
  updated_at    TEXT DEFAULT (datetime('now','localtime'))
);
CREATE INDEX IF NOT EXISTS idx_episodes_project ON episodes(project_id, episode_number);

-- 场景（分镜）
CREATE TABLE IF NOT EXISTS scenes (
  id            TEXT PRIMARY KEY,
  project_id    TEXT NOT NULL,
  episode_id    TEXT DEFAULT '',
  scene_number  INTEGER DEFAULT 0,
  title         TEXT DEFAULT '',
  description   TEXT DEFAULT '',
  dialogue      TEXT DEFAULT '',
  camera        TEXT DEFAULT '',
  duration      REAL DEFAULT 5,
  prompt        TEXT DEFAULT '',
  camera_pos_id TEXT DEFAULT '',       -- 所属机位 id（同机位构图一致）
  character_id  TEXT DEFAULT '',       -- 绑定的角色资产 id（assets.id, type='character'）
  costume_id    TEXT DEFAULT '',       -- 绑定的服装资产 id（assets.id, type='costume'）
  scene_asset_id TEXT DEFAULT '',      -- 绑定的场景资产 id（assets.id, type='scene'）
  expression    TEXT DEFAULT '',       -- 角色表情（front 肖像组合里的 neutral/happy…）
  image_path    TEXT DEFAULT '',
  video_path    TEXT DEFAULT '',
  audio_path    TEXT DEFAULT '',
  status        TEXT DEFAULT 'draft',     -- draft / completed / failed
  metadata      TEXT DEFAULT '{}',
  created_at    TEXT DEFAULT (datetime('now','localtime')),
  updated_at    TEXT DEFAULT (datetime('now','localtime'))
);
CREATE INDEX IF NOT EXISTS idx_scenes_project ON scenes(project_id);
CREATE INDEX IF NOT EXISTS idx_scenes_episode ON scenes(episode_id);

-- API 配置
CREATE TABLE IF NOT EXISTS api_configs (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  api_type      TEXT NOT NULL,            -- text2text / text2image / text2video / image2video / text2voice / text2music / voiceClone / lip2video
  model_type    TEXT DEFAULT '',          -- 供应商：openai / deepseek / alibaba / anthropic / comfyui
  endpoint      TEXT DEFAULT '',
  api_key       TEXT DEFAULT '',
  secret_key    TEXT DEFAULT '',
  extra_config  TEXT DEFAULT '{}',        -- JSON：模型名、参数、工作流映射
  enabled       INTEGER DEFAULT 1,
  is_default    INTEGER DEFAULT 0,
  created_at    TEXT DEFAULT (datetime('now','localtime')),
  updated_at    TEXT DEFAULT (datetime('now','localtime'))
);

-- ComfyUI 工作流模板
CREATE TABLE IF NOT EXISTS workflows (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  scenario_type TEXT DEFAULT '',          -- text2image / text2video / ...
  workflow_json TEXT DEFAULT '{}',
  node_mapping  TEXT DEFAULT '{}',        -- prompt/negativePrompt 节点映射
  node_count    INTEGER DEFAULT 0,
  mapped_params TEXT DEFAULT '[]',
  description   TEXT DEFAULT '',
  source        TEXT DEFAULT 'custom',    -- builtin(内置) / custom(自定义)
  tags          TEXT DEFAULT '[]',        -- JSON 数组
  extra_meta    TEXT DEFAULT '{}',        -- JSON: 附加元信息
  enabled       INTEGER DEFAULT 1,
  created_at    TEXT DEFAULT (datetime('now','localtime')),
  updated_at    TEXT DEFAULT (datetime('now','localtime'))
);

-- 生成任务（进度追踪）
CREATE TABLE IF NOT EXISTS tasks (
  id            TEXT PRIMARY KEY,
  project_id    TEXT DEFAULT '',
  task_type     TEXT DEFAULT '',          -- analysis / character / scene / episode / storyboard / image / video / audio / compose
  target_type   TEXT DEFAULT '',          -- asset / scene / episode / project
  target_id     TEXT DEFAULT '',
  status        TEXT DEFAULT 'pending',   -- pending / running / done / failed
  progress      INTEGER DEFAULT 0,
  message       TEXT DEFAULT '',
  result        TEXT DEFAULT '',
  error         TEXT DEFAULT '',
  created_at    TEXT DEFAULT (datetime('now','localtime')),
  updated_at    TEXT DEFAULT (datetime('now','localtime'))
);
CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id, status);

-- 工作流参数预设（从工作流创建，含 seed/steps/cfg 等参数组合）
CREATE TABLE IF NOT EXISTS workflow_presets (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  workflow_id   TEXT NOT NULL,            -- 引用 workflows.id
  description   TEXT DEFAULT '',
  parameters    TEXT DEFAULT '{}',        -- {seed, steps, cfg, ...} 逻辑参数值
  lora_config   TEXT DEFAULT '{}',        -- {loraName, strength} 等
  control_net_config TEXT DEFAULT '{}',
  node_mapping  TEXT DEFAULT '{}',        -- {paramName: {nodeId, fieldName, paramLabel}}
  tags          TEXT DEFAULT '[]',
  created_at    TEXT DEFAULT (datetime('now','localtime')),
  updated_at    TEXT DEFAULT (datetime('now','localtime'))
);
CREATE INDEX IF NOT EXISTS idx_presets_workflow ON workflow_presets(workflow_id);

-- 机位（场景镜头分类，同机位的画面视觉连续性更强）
CREATE TABLE IF NOT EXISTS camera_positions (
  id            TEXT PRIMARY KEY,
  project_id    TEXT NOT NULL,
  name          TEXT NOT NULL,               -- 机位名：正面/侧面A/远景/过肩...
  description   TEXT DEFAULT '',
  color         TEXT DEFAULT '#1677ff',       -- 机位颜色标签
  order_index   INTEGER DEFAULT 0,
  created_at    TEXT DEFAULT (datetime('now','localtime')),
  updated_at    TEXT DEFAULT (datetime('now','localtime'))
);
CREATE INDEX IF NOT EXISTS idx_camera_pos_project ON camera_positions(project_id, order_index);

-- 全局设置（key-value）
CREATE TABLE IF NOT EXISTS settings (
  key           TEXT PRIMARY KEY,
  value         TEXT DEFAULT '',
  updated_at    TEXT DEFAULT (datetime('now','localtime'))
);

-- 生成历史记录（每次 AI 生成一条；图片/视频带 result_path = 版本载体）
CREATE TABLE IF NOT EXISTS generation_logs (
  id            TEXT PRIMARY KEY,
  project_id    TEXT DEFAULT '',
  content_type  TEXT NOT NULL,   -- analysis / adaptation / episodes / storyboard / image / video / audio
  target_type   TEXT DEFAULT '', -- project / asset / scene / episode
  target_id     TEXT DEFAULT '',
  task_id       TEXT DEFAULT '', -- 关联 tasks.id（若有）
  provider      TEXT DEFAULT '', -- comfyui / agnes / alibaba / openai / deepseek / ...
  model         TEXT DEFAULT '', -- 模型名 / 工作流名
  endpoint      TEXT DEFAULT '',
  config_name   TEXT DEFAULT '', -- api_configs.name
  config_id     TEXT DEFAULT '',
  ckpt_name     TEXT DEFAULT '', -- ComfyUI 底模（checkpoint）
  workflow_name TEXT DEFAULT '', -- ComfyUI 工作流可读名
  prompt        TEXT DEFAULT '',
  params        TEXT DEFAULT '{}',        -- JSON：size / seed / duration / ratio ...
  result_path   TEXT DEFAULT '',          -- 产物 web 路径 /uploads/... 或 /downloads/...mp4
  summary       TEXT DEFAULT '',          -- 文本产物摘要 或 图片 prompt 摘要
  status        TEXT DEFAULT 'done',      -- done / failed
  error         TEXT DEFAULT '',
  version       INTEGER DEFAULT 1,        -- 同 (project_id, content_type, target_id) 递增
  created_at    TEXT DEFAULT (datetime('now','localtime'))
);
CREATE INDEX IF NOT EXISTS idx_genlogs_project ON generation_logs(project_id, content_type);
CREATE INDEX IF NOT EXISTS idx_genlogs_target ON generation_logs(target_type, target_id, created_at);

-- 改编战略决策日志（AI 建议 vs 人工拍板；status 状态机：suggested→approved/modified/rejected）
CREATE TABLE IF NOT EXISTS strategy_decisions (
  id                  TEXT PRIMARY KEY,
  project_id          TEXT NOT NULL,
  strategy_version    INTEGER DEFAULT 1,
  module_key          TEXT NOT NULL,          -- capacity/narrative/medium/worldbuilding/style/plot/theme
  module_title        TEXT DEFAULT '',
  decision_point      TEXT NOT NULL,          -- 决策点：要拍板的问题
  field               TEXT DEFAULT '',        -- 回写点路径（相对 module.data，如 mediumType / chapterSelection.kept）
  ai_suggestion       TEXT DEFAULT '',        -- AI 建议
  status              TEXT DEFAULT 'suggested', -- suggested/approved/modified/rejected
  user_decision       TEXT DEFAULT '',        -- 人工结论（modify 时人工改写 / approve 时确认文案）
  user_reasoning      TEXT DEFAULT '',
  impact_level        TEXT DEFAULT 'medium',  -- high/medium/low
  impact_description  TEXT DEFAULT '',
  alternative_options TEXT DEFAULT '[]',      -- JSON 备选方案数组 [{label,pros,cons}]
  decided_by          TEXT DEFAULT '',
  decided_at          TEXT DEFAULT '',
  created_at          TEXT DEFAULT (datetime('now','localtime'))
);
CREATE INDEX IF NOT EXISTS idx_strategy_decisions_project ON strategy_decisions(project_id, module_key, status);
