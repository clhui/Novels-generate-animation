# 小说→动画 系统 v2.0 — 入门指南

## 环境要求

- **Node.js** >= 16.x
- **npm** >= 8.x
- **FFmpeg** (视频导出功能需要)
  - Windows: `winget install FFmpeg` 或从 [ffmpeg.org](https://ffmpeg.org) 下载
  - Mac: `brew install ffmpeg`
  - Linux: `sudo apt install ffmpeg`
- **ComfyUI** (可选，本地 AI 图像/视频生成)
  - 安装 [ComfyUI](https://github.com/comfyanonymous/ComfyUI)
  - 启动后默认地址 `http://127.0.0.1:8188`

## 快速开始

```bash
# 1. 安装所有依赖 (根目录 + client + server)
cd D:\Projects\QoderProjects\小说生成动画片
npm run install:all

# 2. 配置环境变量
cp server/.env.example server/.env
# 编辑 server/.env 填入你的 AI API Key:
#   OPENAI_API_KEY=sk-...
#   ALIBABA_API_KEY=...
#   ANTHROPIC_API_KEY=...
#   DEEPSEEK_API_KEY=...

# 3. 启动后端 (端口 3002)
npm start

# 4. 启动前端开发服务器 (端口 5173)
npm run dev:client

# 5. 打开浏览器访问 http://localhost:5173
```

## 新架构概览

```
client/     → React SPA 前端 (Vite + Ant Design + Zustand)
server/     → Express 模块化后端 (路由/控制器/服务/DAO 分层)
public/     → 旧版静态页面 (逐步迁移中)
src/        → 遗留代码 (适配器/工具仍在复用)
```

## 目录结构

```
client/
├── src/
│   ├── App.jsx                 # 路由配置
│   ├── stores/                 # Zustand 状态管理
│   │   ├── projectStore.js
│   │   ├── assetStore.js
│   │   └── pipelineStore.js
│   ├── pages/                  # 页面组件
│   │   ├── Dashboard.jsx       # 项目列表
│   │   ├── ProjectWorkspace.jsx # 流水线面板
│   │   ├── AssetCenter.jsx     # 资产管理中心
│   │   ├── ApiConfig.jsx       # API 配置
│   │   └── VideoEditor.jsx     # 视频编辑器
│   ├── components/
│   │   └── Layout/AppLayout.jsx # 全局布局
│   ├── hooks/
│   │   └── useWebSocket.js     # WebSocket 钩子
│   └── services/
│       └── api.js              # Axios 实例

server/
├── app.js                      # Express 入口
├── config/index.js             # 环境配置
├── routes/index.js             # 路由汇总
├── controllers/                # 请求处理
│   ├── project.controller.js
│   ├── asset.controller.js
│   ├── pipeline.controller.js
│   ├── adapter.controller.js
│   └── video.controller.js
├── services/                   # 业务逻辑
│   ├── orchestrator.js         # AI 调用编排
│   └── pipeline.service.js     # 流水线执行
├── db/sqlite.js                # SQLite 初始化
└── ws/progress.handler.js      # WebSocket 进度
```

## 新旧系统并行

旧版 `server-simple.js` 和 `public/` 下的页面仍然可用：

```bash
npm run start:legacy   # 启动旧版服务
```

新版 SPA 与旧版共享同一 SQLite 数据库（`data/novels.db`），可同时运行。
旧页面将逐步迁移完成后废弃。

## API 端点

| 端点 | 用途 |
|------|------|
| `GET /api/projects` | 项目列表 |
| `POST /api/projects` | 创建项目 |
| `GET /api/projects/:id` | 项目详情 |
| `GET /api/projects/:id/assets` | 资产列表 |
| `POST /api/projects/:id/pipeline/step` | 执行流水线步骤 |
| `POST /api/adapters/test` | 测试 API 连接 |
| `POST /api/video/compose` | AI 自动合成 |
| `POST /api/video/render` | FFmpeg 渲染 |
| `WS /ws-progress` | 实时进度推送 |
