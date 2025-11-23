# 📁 项目结构说明

小说生成动画片系统的完整项目结构和文件组织。

## 🎯 总体结构

```
小说生成动画片/
├── 📚 docs/                    # 📌 所有文档 (整理后)
│   ├── 00_INDEX.md            # ⭐ 文档索引和导航
│   ├── README.md              # 项目说明
│   ├── ARCHITECTURE.md         # 系统架构
│   ├── API*.md                # API相关文档
│   ├── ComfyUI*.md            # ComfyUI相关
│   ├── WORKFLOW*.md           # 工作流相关
│   └── ... (27个其他文档)
│
├── 🔧 scripts/                 # 脚本和工具 (新创建)
│   ├── README.md              # 脚本说明
│   ├── tests/                 # 测试脚本
│   │   ├── test-api-*.js
│   │   ├── test-polish-*.js
│   │   └── test-workflow-*.js
│   ├── debug/                 # 调试脚本
│   │   └── debug-api-validation.js
│   └── setup/                 # 初始化脚本
│       ├── init-test-data.js
│       └── add-more-configs.js
│
├── 🎨 public/                 # 前端资源
│   ├── index.html             # 主页
│   ├── work-detail.html       # 作品详情页
│   ├── api-config.html        # API配置页面 (已优化)
│   ├── workflow-selector.html # 工作流选择页面
│   ├── editor.html            # 小说编辑器
│   ├── assets.html            # 素材管理
│   ├── works.html             # 作品列表
│   └── assets/                # 静态资源
│       └── ... (生成的图片/视频)
│
├── 🏗️ src/                     # 后端源代码
│   ├── controllers/           # 控制器层
│   │   ├── novelController.js
│   │   ├── assetController.js
│   │   ├── episodeController.js
│   │   ├── sceneController.js
│   │   └── intermediateProductController.js
│   ├── models/                # 数据模型
│   │   ├── Novel.js
│   │   ├── Asset.js
│   │   ├── Episode.js
│   │   ├── Scene.js
│   │   └── ... (其他模型)
│   ├── routes/                # 路由定义
│   │   ├── novels.js
│   │   ├── assets.js
│   │   ├── apiConfig.js       # API配置路由 (已优化)
│   │   ├── apiSelector.js     # API选择路由
│   │   ├── workflows.js       # 工作流路由
│   │   └── ... (其他路由)
│   ├── modules/               # 业务逻辑模块 (核心)
│   │   ├── novelContentManager.js
│   │   ├── assetManager.js
│   │   ├── apiSelector.js     # API选择逻辑
│   │   ├── episodeManager.js
│   │   ├── sceneManager.js
│   │   ├── intermediateProductManager.js
│   │   └── ... (测试模块)
│   ├── db/                    # 数据库层
│   │   ├── apiConfig.js       # API配置DAO (已完整CRUD)
│   │   ├── dao.js             # 通用DAO
│   │   └── sqlite.js          # SQLite初始化
│   └── utils/                 # 工具函数
│       ├── aiService.js       # AI服务调用 (支持多厂商)
│       └── comfyUIAudioService.js  # ComfyUI音频服务
│
├── 🎬 comfyui_workflows/      # ComfyUI工作流
│   ├── workflows.json         # 工作流列表
│   ├── voice_generation.json  # TTS工作流
│   ├── voice_generation_indextts.json  # IndexTTS工作流
│   ├── music_generation.json  # 音乐生成工作流
│   ├── sound_generation.json  # 音效生成工作流
│   └── sdxl_base.json         # 图像生成工作流
│
├── 💾 data/                   # 数据目录
│   └── novels.db              # SQLite数据库
│
├── 📦 node_modules/           # NPM依赖 (自动生成)
│
├── ⚙️ 核心文件
│   ├── server-simple.js       # ⭐ 简化服务器 (推荐开发用)
│   ├── server.js              # 标准服务器 (MongoDB版本)
│   ├── package.json           # NPM配置
│   ├── package-lock.json      # 依赖锁定
│   └── testMongoDB.js         # MongoDB测试
│
└── 📄 配置文件
    ├── .env.example           # 环境变量示例
    ├── .gitignore             # Git忽略配置
    └── PROJECT_STRUCTURE.md   # 本文件
```

## 🎯 关键文件说明

### 启动文件

- **server-simple.js** (43.4KB) ⭐ 推荐使用
  - 使用SQLite数据库(轻量级)
  - 包含所有API路由
  - 运行在端口 3002
  - 无需MongoDB,零配置

- **server.js** (1.6KB)
  - 标准服务器(使用MongoDB)
  - 用于生产环境
  - 需要MongoDB配置

### 数据库配置

- **src/db/sqlite.js** - SQLite初始化
- **src/db/dao.js** - 通用数据访问对象
- **src/db/apiConfig.js** - API配置数据层

### API配置

- **src/routes/apiConfig.js** - API配置相关路由
  - POST /api/configs - 创建配置
  - GET /api/configs - 获取配置列表
  - GET /api/configs/:id - 获取单个配置
  - PUT /api/configs/:id - 更新配置
  - DELETE /api/configs/:id - 删除配置
  - POST /api/validate-config - 验证配置

- **public/api-config.html** - API配置管理页面
  - ✅ ComfyUI工作流选择优化
  - ✅ 支持多厂商(阿里云、OpenAI等)
  - ✅ API验证功能

### 工作流管理

- **src/routes/workflows.js** - 工作流路由
- **src/routes/apiSelector.js** - API选择路由
- **public/workflow-selector.html** - 工作流选择页面

## 📊 文件统计

| 类型 | 文件数 | 大小 |
|------|--------|------|
| 文档 (docs/) | 30 | ~180KB |
| 脚本 (scripts/) | 12 | ~50KB |
| 前端 (public/) | 9 | ~200KB |
| 后端源码 (src/) | 35+ | ~150KB |
| 工作流 | 6 | ~100KB |

## 🚀 快速导航

### 我想...

**运行系统**
```bash
npm start  # 或 node server-simple.js
```

**查看文档**
→ 访问 `docs/00_INDEX.md` 查看完整索引

**运行测试**
→ 查看 `scripts/README.md` 了解所有可用测试

**配置API**
→ 访问 `http://localhost:3002/api-config.html`

**修改前端**
→ 编辑 `public/*.html` 文件

**修改后端**
→ 编辑 `src/` 目录下的文件

**添加新功能**
→ 参考 `docs/ARCHITECTURE.md` 了解设计模式

## 🔄 开发流程

### 1. 启动开发服务器
```bash
npm start
# 或
node server-simple.js
```

### 2. 访问应用
```
http://localhost:3002
```

### 3. 修改代码
- 前端: 修改 `public/*.html`
- 后端: 修改 `src/` 中的文件
- 服务器会自动检测变更

### 4. 运行测试
```bash
node scripts/tests/test-api-validation.js
```

### 5. 提交代码
```bash
git add .
git commit -m "描述你的更改"
git push
```

## 📚 相关文档

- **[docs/00_INDEX.md](docs/00_INDEX.md)** - 文档索引 (必读)
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** - 系统架构
- **[docs/README.md](docs/README.md)** - 项目概述
- **[scripts/README.md](scripts/README.md)** - 脚本说明

## 🎁 最后更新

- **日期**: 2025-10-26
- **改动**: 
  - ✅ 创建 `/docs/` 目录,整理29个文档
  - ✅ 创建 `/scripts/` 目录,组织12个脚本
  - ✅ 创建文档索引和脚本说明
  - ✅ 本项目结构文档

## 💡 建议

1. **始终从 docs/00_INDEX.md 开始** - 这是最好的导航点
2. **定期查看 docs/UPDATE_LOG.md** - 了解最新更新
3. **遇到问题先查文档** - 大多数问题都有解决方案记录

---

**项目总大小**: ~630KB (包含node_modules)  
**核心代码**: ~500KB  
**文档**: ~180KB  
**脚本**: ~50KB
