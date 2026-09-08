# 导演工作台 v3（studio/）重构与交接报告

> 写给后续接手者（Claude Code / 其他 Agent）：本报告汇总当前系统状态、已完成工作、待办事项与已知问题。
> 生成时间：2026-08-16

---

## 1. 项目定位

**小说 → 动画 导演工作台 v3**：把小说内容转成动画生产素材的本地创作系统，位于仓库根目录 `studio/` 子目录，与旧版（根目录 `client/` + `server/`，端口 3002）**完全独立**。

- 后端：Node.js + Express + better-sqlite3 + WebSocket（端口 **3100**）
- 前端：Vite + React 18 + Ant Design 5（构建产物由后端静态托管）
- 数据库：SQLite（`studio/data/studio.db`），WAL 模式

---

## 2. 目录结构

```
studio/
├── server/                  # 后端
│   ├── app.js               # Express 入口（静态托管 client-dist + API）
│   ├── config.js            # 端口 3100 / 数据库路径 / 静态目录
│   ├── ws.js                # WebSocket 进度推送（/ws-progress）
│   ├── db/
│   │   ├── index.js         # better-sqlite3 连接 + schema 初始化
│   │   └── schema.sql       # 7 张表：projects/assets/episodes/scenes/api_configs/workflows/tasks
│   ├── routes/
│   │   ├── index.js         # 路由汇总
│   │   ├── projects.js      # 项目 CRUD + 上传 + AI 分析 + 改编稿 + 剧集/分镜列表
│   │   ├── assets.js        # 资产 CRUD + AI 生成（异步 + WS 进度）
│   │   ├── pipeline.js      # 8 步流水线状态 + 执行步骤
│   │   ├── api-configs.js   # AI 能力配置 CRUD + 测试连接
│   │   └── video.js         # 时间轴编排 + FFmpeg 渲染
│   └── services/
│       ├── aiClient.js      # 统一 AI 客户端（text2text/image/video/voice + 任务轮询）
│       ├── projectService.js# 项目服务 + analyzeNovel（自动建角色/场景资产）
│       ├── assetService.js  # 资产服务 + buildPrompt + generateAsset
│       ├── pipelineService.js # 8 步流水线核心
│       └── videoService.js  # composeTimeline + render（FFmpeg 合成）
├── client/                  # 前端源码（Vite + React + AntD）
│   ├── vite.config.js       # dev 端口 5174，代理 /api /ws-progress → 3100
│   └── src/
│       ├── App.jsx          # 路由：项目列表/流水线/资产/剧集/视频/API配置
│       ├── services/studioApi.js  # 全部 API 封装
│       ├── hooks/useWebSocket.js  # WS 进度订阅 hook
│       ├── components/Layout/AppLayout.jsx  # 侧边栏布局 + 连接状态
│       └── pages/           # 6 个页面
├── client-dist/             # 前端生产构建产物（已构建，由后端托管）
├── scripts/migrate.js       # 旧库 data/novels.db → studio.db 迁移
├── data/studio.db           # 数据库（含迁移数据 + e2e 测试项目）
└── _*.js                    # 调试/验证脚本（见 §7）
```

---

## 3. 后端 API 一览

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/health` | 健康检查 |
| GET/POST | `/api/projects` | 项目列表 / 创建 |
| GET/PUT/DELETE | `/api/projects/:id` | 项目详情 / 更新 / 删除 |
| POST | `/api/projects/upload` | 上传小说文件（multer） |
| POST | `/api/projects/:id/analyze` | AI 分析（结构/角色/世界观/风格，自动建资产） |
| POST | `/api/projects/:id/adaptation` | 生成改编稿 |
| GET | `/api/projects/:id/episodes` | 剧集列表（**本次新增**） |
| GET | `/api/projects/:id/scenes` | 分镜列表（左连剧集标题，**本次新增**） |
| GET/POST/PUT/DELETE | `/api/assets/...` | 资产 CRUD |
| POST | `/api/assets/:id/generate` | AI 生成资产图片（异步 + WS） |
| GET | `/api/pipeline/project/:id` | 流水线 8 步状态 |
| POST | `/api/pipeline/project/:id/step` | 执行某步骤（异步 + WS 进度） |
| GET/POST/PUT/DELETE | `/api/api-configs` | AI 配置 CRUD |
| GET | `/api/api-configs/capabilities` | 能力清单 |
| POST | `/api/api-configs/test` | 测试连接 |
| POST | `/api/video/compose` | 编排时间轴 |
| POST | `/api/video/render` | FFmpeg 渲染导出 |
| WS | `/ws-progress` | 推送 `pipeline-progress` / `asset-progress` |

### 流水线 8 步（pipelineService.STEPS）

`import` → `analysis` → `characters` → `scenes` → `episodes` → `storyboard` → `generation` → `compose`

执行步骤后 `current_step = max(旧值, stepIdx + 2)`；完成后前端会收到 WS 进度并自动刷新。

---

## 4. 本次会话完成的工作

### 4.1 修复的 Bug

1. **storyboard 步骤参数不匹配**（`Too many parameter values were provided`）
   - 位置：`server/services/pipelineService.js` 的 `generateStoryboards`
   - 原因：SQL 中 `status` 列已写死 `'draft'`，但 `insert.run()` 又传了第 11 个 `'draft'` 参数
   - 修复：删除 `run()` 中多余的 `'draft'` 参数
   - 验证：5 集生成 27 个分镜 ✅

2. **视频渲染 spawn EPERM**
   - 位置：`server/services/videoService.js`
   - 原因：原实现用 `exec()` 捕获 ffmpeg 管道输出，在受限环境（沙箱/CI）下 spawn 被拒
   - 修复：重构为 `spawn('ffmpeg', args, { stdio: 'ignore' })` + `runFfmpeg()` 辅助函数（错误通过 error 事件/退出码获取，不再捕获管道）
   - 附带收益：消除了 shell 注入面（原实现是字符串拼命令）

3. **ffmpeg 直读 HTTPS 图片卡死 + OSS 签名 URL 时效问题**
   - 位置：`server/services/videoService.js`
   - 原因：分镜图片是阿里 OSS 临时签名 URL，ffmpeg 直读 https 不稳定且 URL 会过期
   - 修复：新增 `downloadToFile()` / `ensureLocalFile()`，渲染前先下载到本地临时文件再喂 ffmpeg，用完清理
   - 验证：2 片段渲染成功（93s，165KB mp4 可下载）✅

### 4.2 增强的功能

1. **generation 步骤支持异步任务轮询**（`pipelineService.js`）
   - 原实现只处理 `result.url`，若 API 返回 `taskId` 会静默跳过
   - 现支持：有 url 直接保存；有 taskId/id 则 `pollTask()` 轮询取结果；无结果时警告
   - 配置查询移出循环（原来每分镜查一次库）

2. **后端新增剧集/分镜列表 API**（`routes/projects.js`）
   - `GET /api/projects/:id/episodes` — 剧集列表
   - `GET /api/projects/:id/scenes` — 分镜列表（LEFT JOIN 剧集标题/集数）

### 4.3 全新前端（studio/client/）

6 个页面，Ant Design 5 + React Router 6，Vite 构建（dev 端口 5174）：

| 页面 | 路由 | 功能 |
|---|---|---|
| 项目列表 Dashboard | `/` | 项目表格、新建（粘贴/上传）、删除、进入 |
| 制作流水线 ProjectWorkspace | `/project/:id` | 8 步卡片 + 步骤条 + WS 实时进度 + AI 分析展示（角色/世界观/风格）+ 改编稿 |
| 资产库 AssetCenter | `/project/:id/assets` | 角色/场景/道具/服装/音频 Tab、CRUD、AI 生成（带进度条）、详情抽屉 |
| 剧集分镜 EpisodesPage | `/project/:id/episodes` | 剧集折叠面板、分镜卡片（画面预览/对白/镜头/提示词）、拆分/生成按钮 |
| 视频合成 VideoComposePage | `/project/:id/video` | 时间轴编排、统计、片段表、字幕/音频轨、渲染导出+下载 |
| API 配置 ApiConfigPage | `/settings/api` | 配置 CRUD、能力清单、测试连接（带结果反馈） |

前端所有 API 封装在 `src/services/studioApi.js`，WS 进度在 `src/hooks/useWebSocket.js`（按 projectId 过滤消息）。

### 4.4 构建部署

- `cd studio/client && npm install && npm run build`
- 构建产物手动复制到 `studio/client-dist/`（后端 `app.js` 检测到该目录即托管 + SPA fallback）
- **注意**：`npm run build` 在受限沙箱下会因 esbuild spawn 报 EPERM，需要完整权限；构建完成后产物已就位，正常启动后端即可

---

## 5. 端到端验证结果（e2e 测试项目）

测试项目 `__e2e测试·量子信使__`（id: `70cdb6c8-c8cb-4239-a1e2-af084217bc6f`，科幻小说）完整跑通：

| 步骤 | 结果 |
|---|---|
| 创建项目 + AI 分析 | ✅ |
| episodes 剧集拆分 | ✅ 5 集（标题/摘要/内容） |
| storyboard 分镜脚本 | ✅ 27 个分镜（对白/镜头/英文绘画提示词） |
| generation 画面生成 | ✅ 27/27 图片（阿里万相 wan2.2-t2i-flash，同步返回 URL） |
| compose 时间轴 | ✅ 27 片段 / 138s / 27 字幕 |
| render 渲染 | ✅ 2 片段验证成功（mp4 下载正常） |
| WS 进度推送 | ✅ pipeline-progress 正常 |

数据库现状：15 个项目（含迁移的旧库数据）、79 资产、26 剧集、27 分镜（测试项目）、16 API 配置、16 工作流。

**已配置可用的 AI 能力**（data/studio.db api_configs，均有 key）：
- text2text：阿里通义千问、阿里文本、DeepSeek
- text2image：阿里通义万相 `wan2.2-t2i-flash`（唯一带 key 的，getConfig 会选中它）
- text2video / image2video / text2voice：阿里（有 key）
- ComfyUI 相关配置为占位（无 key，endpoint 127.0.0.1:8188）

---

## 6. 启动方式

```bash
# 后端 + 前端托管（推荐）
cd studio
node server/app.js          # → http://localhost:3100

# 前端开发模式（热更新，需后端同时在跑）
cd studio/client
npm run dev                 # → http://localhost:5174（代理到 3100）

# 数据迁移（旧库 → 新库）
node studio/scripts/migrate.js [--dry-run]
```

---

## 7. 待办事项 / 下一步建议

### 高优先级
1. **全量渲染验证**：目前只验证了 2 片段渲染，建议跑一次完整 27 分镜渲染（约 10-15 分钟）确认无批量问题
2. **音频链路**：`composeTimeline` 已编排音频轨，但资产库的 `audio` 类型资产只建档案、没有 TTS 生成接口对接；`textToVoice` 客户端已实现（OpenAI TTS / 阿里 CosyVoice），缺前端触发入口
3. **git 提交**：`studio/` 整个目录目前是 untracked（`?? studio/`），建议纳入版本管理；根目录有 `.claude/worktrees/` 多 worktree 残留可清理

### 中优先级
4. **字幕烧录**：render 只合成画面，`subtitleClips` 参数未实际用于 ffmpeg 字幕（ass/srt）烧录；对话多的动画需要字幕
5. **图片本地化**：generation 保存的是 OSS 临时 URL（会过期），建议生成后下载到 `data/uploads/` 落盘，前端走 `/uploads/` 静态路径
6. **任务表接入**：schema 有 `tasks` 表但流水线未写入；可考虑用 tasks 做持久化进度/失败重试
7. **前端代码分割**：构建有 >500KB chunk 警告（1.3MB 单包），可用 `React.lazy` 路由级分割
8. **ComfyUI 集成**：`aiClient.textToImage` 对 comfyui 仅返回占位 `{provider:'comfyui', workflow}`，未真正调 ComfyUI API；workflows 表有模板但无执行逻辑

### 低优先级
9. 视频合成页的片段拖拽排序（v2 有 dnd-kit 依赖，v3 未引入）
10. 角色→服装/道具的 `related_asset_id` 关联在 UI 上未展示
11. 上传文件类型校验（当前任意文件都读 utf-8）
12. `_check_ep.js` 等调试脚本依赖服务器在跑，部分已过时（引用的项目 id 还在，但脚本逻辑与新增 API 重复）

---

## 8. 已知问题 / 注意事项

1. **端口 3100**：config.js 用 `process.env.PORT || 3100`；与旧版（3002）、desktop-app（4100）不冲突
2. **沙箱限制**：受限环境下 `npm run build`（esbuild spawn）和 Node 捕获子进程输出会 EPERM；videoService 已规避（stdio ignore），构建需完整权限
3. **AI 调用耗时**：analysis 1-2 分钟、每分镜文生图 ~12s、storyboard 每集 ~30s；前端 axios 超时已设 5 分钟，WS 推送实时进度
4. **`_debug_*.js` 脚本**硬编码了测试项目 id `70cdb6c8-c8cb-4239-a1e2-af084217bc6f`，保留作为回归验证用，勿删测试项目否则脚本失效
5. **migrate.js** 只迁移 6 张表（不含 tasks），且旧库 `novels.db` 是只读打开不会损坏；备份在 `data/backups/`
6. **前端 dev 模式**需要后端 3100 同时在跑（vite proxy）；生产模式直接 `node server/app.js` 访问 3100 即可
7. 部分 ComfyUI 配置 `api_key` 为空但 `enabled=1`，`getConfig('text2image')` 按 `is_default DESC, created_at ASC` 排序，**阿里万相目前排第一**所以工作正常；若新增配置可能改变选中项，建议给默认配置设 `is_default=1`

---

## 9. 关键文件速查

| 需求 | 看哪里 |
|---|---|
| 加流水线步骤 | `server/services/pipelineService.js`（STEPS + runStep） |
| 加 API 配置能力 | `server/routes/api-configs.js` + `server/services/aiClient.js` |
| 加 AI 供应商 | `server/services/aiClient.js`（chat/textToImage/textToVideo/textToVoice） |
| 改数据库结构 | `server/db/schema.sql` + 重启（CREATE TABLE IF NOT EXISTS 幂等） |
| 加前端页面 | `client/src/pages/` + `client/src/App.jsx` 注册路由 |
| 加前端 API 调用 | `client/src/services/studioApi.js` |
| 处理 WS 消息 | `client/src/hooks/useWebSocket.js`（按 type/projectId 过滤） |
