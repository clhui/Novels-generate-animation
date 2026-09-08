# 「小说→动画」导演工作台 v3 重构交接报告

> 生成时间：2026-08-16
> 交接对象：Claude Code（继续开发）
> 状态：**后端主链路已验证可用，前端页面已完成并构建，剩余完善项见文末清单**

---

## 一、项目背景与决策

### 1.1 项目是什么
把小说转成动画的**导演创作工作台**：导入小说 → AI 分析 → 角色/场景资产 → 剧集拆分 → 分镜 → 画面生成 → 合成导出视频。

### 1.2 用户决策（2026-08-16 已确认）
| 决策项 | 选择 |
|---|---|
| 技术路线 | **C. 从零重写精简版工作台** |
| 旧库数据 | **全部保留**（迁移到新库） |
| 首轮范围 | **跑通完整主链路**（创建→导入→分析→资产→分镜→生成→合成） |

### 1.3 目录方案
新系统独立在 `studio/` 目录，**旧系统（`server-simple.js` + `public/` + `src/`）完全保留不动**，可随时回退。新库 `studio/data/studio.db`，旧库 `data/novels.db` 保持原样（另在 `data/backups/` 有备份）。

---

## 二、旧系统诊断（为什么重写）

| 问题 | 详情 |
|---|---|
| 前端碎片化 | 30+ 独立 HTML 页面（`public/*.html`），跳转刷白、状态丢失 |
| 新版后端不可用 | 之前有人做过 React SPA（`client/`+`server/`），但 **schema 与旧库不兼容**：`assets` 表缺 `tags` 列、`scenes` 表缺 `novel_id` 列、`api_configs` 缺 `model` 列 → 资产创建 100% 报 500 |
| 流程缺失 | 新版流水线砍掉了"角色资产""场景设计"两个导演必做步骤 |
| 生成基础资料不完整 | `scenes` 表 0 行，分镜/场景从未生成过 |
| 仓库混杂 | `desktop-app/`（Codex 飞书工作台）是无关项目混入；`src/` 是旧版遗留（DAO/适配器，可参考） |

---

## 三、已完成工作

### 3.1 后端（`studio/server/`）— 已验证 ✅

```
studio/server/
├── app.js                    # Express 入口（端口 3100）
├── config.js                 # 端口/路径配置
├── db/
│   ├── schema.sql            # 新库 7 张表结构
│   └── index.js              # SQLite 连接（WAL）
├── routes/
│   ├── index.js              # 路由汇总
│   ├── projects.js           # 项目 CRUD + 上传 + AI 分析 + 改编稿
│   ├── assets.js             # 资产 CRUD + 生成
│   ├── pipeline.js           # 8 步流水线
│   ├── api-configs.js        # API 配置管理 + 测试连接
│   └── video.js              # 时间轴编排 + FFmpeg 渲染
├── services/
│   ├── aiClient.js           # 多供应商 AI 客户端（文本/图/视频/语音）
│   ├── projectService.js     # 小说分析/改编稿（自动建角色+场景资产）
│   ├── assetService.js       # 资产生成（提示词构造）
│   ├── pipelineService.js    # 8 步流水线执行器
│   └── videoService.js       # FFmpeg 合成
└── ws.js                     # WebSocket 进度推送（/ws-progress）
```

**8 步流水线**（`pipelineService.js`）：
1. `import` 导入小说 → 2. `analysis` AI 分析 → 3. `characters` 角色资产 → 4. `scenes` 场景设计 → 5. `episodes` 剧集拆分 → 6. `storyboard` 分镜脚本 → 7. `generation` 画面生成 → 8. `compose` 合成导出

### 3.2 数据迁移（`studio/scripts/migrate.js`）— 已验证 ✅

从旧库 `data/novels.db`（27 表）迁移到新库 `studio/data/studio.db`（7 表精简结构）：

| 表 | 迁移结果 |
|---|---|
| projects | 13 条（旧 novels） |
| assets | 71 条（角色 23 / 服装 18 / 场景 20 / 道具 5 / 音频 5，类型已归一化） |
| episodes | 17 条 |
| scenes | 0 条（旧库本来就没有） |
| api_configs | 16 条（含真实可用的阿里云/DashScope key） |
| workflows | 16 条（ComfyUI 模板） |

用法：`node studio/scripts/migrate.js`（自动备份旧库；`--dry-run` 只统计）。

### 3.3 前端（`studio/client/`）— 已完成并构建 ✅

> 注：前端由并行会话完成（16:14-16:27），已构建到 `studio/client-dist/`。

```
studio/client/src/
├── App.jsx                    # 路由：/ /project/:id /project/:id/assets /project/:id/episodes /project/:id/video /settings/api
├── pages/
│   ├── Dashboard.jsx          # 项目列表 + 新建（粘贴/上传 TXT）
│   ├── ProjectWorkspace.jsx   # 流水线 8 步 + AI 分析结果展示 + 改编稿
│   ├── AssetCenter.jsx        # 资产网格 + 生成按钮
│   ├── EpisodesPage.jsx       # 剧集列表
│   ├── VideoComposePage.jsx   # 时间轴编排 + 渲染导出 + 视频预览
│   └── ApiConfigPage.jsx      # API 配置管理 + 测试
├── services/studioApi.js      # 全部 API 封装
├── hooks/useWebSocket.js      # WS 进度订阅
└── components/Layout/AppLayout.jsx
```

技术栈：React 18 + Vite + Ant Design 5 + Zustand + axios。`client-dist/` 已有构建产物，server 启动时若存在会自动托管（`app.js` 中 `clientDistDir` 逻辑）。

---

## 四、已验证结果（实测记录）

| 测试 | 结果 |
|---|---|
| 后端启动 `node studio/server/app.js` | ✅ 端口 3100，WS /ws-progress |
| `GET /api/projects` | ✅ 13 项目 |
| 迁移脚本 | ✅ 13/71/17/0/16/16 条 |
| 真实 AI 调用（阿里云 qwen） | ✅ 3 秒返回"连接成功" |
| 端到端：创建项目→AI 分析 | ✅ 22 秒完成，自动建出角色（林远、苏晴）+场景（废弃量子实验室等） |
| 剧集拆分 | ✅ 4 集，内容完整 |
| FFmpeg 渲染 | ✅ `studio/data/downloads/` 已有成功 mp4（165KB） |
| 前端构建 | ✅ `client-dist/index.html + js + css` |

**测试项目**（保留供调试，可删除）：
- `d2c56c64-8dcf-4b8b-9304-f5be67786b79`（量子信使，step 6）
- `70cdb6c8-c8cb-4239-a1e2-af084217bc6f`（量子信使，step 8）

---

## 五、启动方式

```bash
# 1. 启动后端（含前端托管）
node studio/server/app.js
# 或 cd studio/server && npm start

# 2. 打开浏览器
http://localhost:3100

# 3. 前端开发模式（可选，需单独起 Vite）
cd studio/client && npm run dev   # 端口 5173，proxy 到 3100

# 4. 重新迁移旧库数据
node studio/scripts/migrate.js
```

---

## 六、遗留问题与风险（重要）

### 6.1 环境/进程
- ⚠️ 之前调试时杀过几次 node 进程，**确保没有残留占用 3100**（`Get-NetTCPConnection -LocalPort 3100` 检查）
- 根目录 `node_modules` 有 express/better-sqlite3/axios/ws 等（server 直接复用）；`studio/client/node_modules` 已安装
- `studio/data/downloads/` 有测试 mp4，可清可留

### 6.2 功能未完善
| 项 | 现状 | 建议 |
|---|---|---|
| 角色立绘/场景首帧图生成 | `assetService.generateAsset` 已实现（调 DashScope wanx），但**未实测**（没配文生图 key） | 配好 text2image API key 后实测；ComfyUI 场景（model_type=comfyui）只返回 workflow 名，**未真正对接 ComfyUI** |
| 配音/音频生成 | `aiClient.textToVoice` 已实现（CosyVoice/OpenAI TTS），**未实测** | 配 key 实测；`pipelineService` 的 audio 步骤不在 8 步内，靠资产库手动加 |
| 分镜画面生成 | `generation` 步骤会逐个调文生图，**未实测** | 实测并加失败重试 |
| 视频渲染 | 仅支持"图片→静态视频→拼接"，**无转场/字幕烧录/音频混流** | 扩展 FFmpeg 命令（drawtext、amix） |
| 视频编辑器 | 无时间轴拖拽 UI（旧版 `client/src/pages/VideoEditor.jsx` 是假数据壳，未迁移） | 可暂用 VideoComposePage 表格方案 |
| 任务持久化 | tasks 表存在但流水线进度只存在内存/DB current_step | 可接入 tasks 表记录生成任务 |
| 错误处理 | 路由层基本 try/catch，但 AI 失败时前端只弹 message | 加统一错误页/重试按钮 |

### 6.3 安全/配置
- `.env` 未在 studio 中使用（配置走 DB `api_configs` 表）——确认是否要支持环境变量注入
- 旧库备份在 `data/backups/`，若迁移脚本再跑会生成新备份
- `studio/data/studio.db` 含真实 API key（迁移自旧库）——**不要提交到 git**（检查 .gitignore）

### 6.4 数据一致性
- 两个测试项目（量子信使）与旧库 13 个测试项目混在一起，正式使用前建议清理 `title LIKE '%测试%'` 或 `__e2e__` 前缀项目
- `scenes` 表 0 行——旧库从未生成过分镜，新库需靠 storyboard 步骤补

---

## 七、下一步工作清单（建议 Claude Code 执行顺序）

### P0 稳定性（先做）
1. **实测文生图链路**：在 API 配置页添加 text2image 配置（DashScope wanx 或 ComfyUI），实测"角色资产→生成立绘""画面生成→分镜图"
2. **实测配音链路**：添加 text2voice 配置，实测音频资产生成
3. **补齐 ComfyUI 对接**：`aiClient.textToImage` 中 model_type=comfyui 分支目前只返回 workflow 名，需实现真实提交（参考 `comfyui_workflows/` 下的 json 模板 + 旧版 `src/utils/comfyuiTaskService.js` 的提交/轮询逻辑）
4. **视频渲染增强**：FFmpeg 命令支持字幕烧录（drawtext）、音频混流（amix）、转场（xfade）

### P1 体验完善
5. 角色资产页增加"一键生成立绘"（现在生成按钮可能没有显式暴露）
6. 场景设计步骤的"首帧图生成"入口（现在只建场景资产档案）
7. 流水线步骤间自动跳转（analysis 完成后自动提示下一步）
8. 任务进度持久化到 tasks 表，刷新页面不丢失

### P2 收尾
9. 清理测试项目、测试 mp4、`studio/_*.js` 临时脚本（`_health.js`、`_smoke.js`、`_e2e.js`、`_debug_step.js`、`_check_ep.js`、`_check_configs.js`、`_test_ai.js`、`_verify.js`）
10. 更新根目录 `README.md` 指向新系统；检查 `studio/.gitignore`
11. 数据清理 + 正式环境配置（API key 安全）

---

## 八、关键文件速查

| 文件 | 作用 |
|---|---|
| `studio/server/app.js` | 服务入口（3100，托管 client-dist） |
| `studio/server/db/schema.sql` | 新库表结构（7 表） |
| `studio/server/services/aiClient.js` | 多供应商 AI 调用核心 |
| `studio/server/services/pipelineService.js` | 8 步流水线 |
| `studio/server/services/projectService.js` | 小说分析（自动建资产） |
| `studio/server/services/videoService.js` | FFmpeg 合成 |
| `studio/scripts/migrate.js` | 旧库→新库迁移 |
| `studio/client/src/pages/` | 前端 6 个页面 |
| `studio/client/src/services/studioApi.js` | 前端 API 封装 |
| `studio/data/studio.db` | 新库（含迁移数据） |
| `data/novels.db` | 旧库（只读保留） |
| `comfyui_workflows/` | ComfyUI 工作流模板（对接参考） |
| `src/utils/` | 旧版适配器/任务服务（可参考复用） |

---

*报告完。有任何问题可查看上述文件或运行 `node studio/server/app.js` 实测。*
