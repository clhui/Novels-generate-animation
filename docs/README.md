# 小说生成动画片系统

## 系统简介

小说生成动画片系统是一个基于AI技术的创作工具，能够将小说内容自动转换为动画片。系统通过智能分析小说内容，提取素材要素，自动生成剧集和分镜头，并调用AI模型生成相应的视觉和音频内容，最终合成完整的动画作品。

## 功能模块

### 1. 小说内容管理模块
- 提供专业的文本编辑器进行小说内容编辑
- 集成AI模型实现智能内容润色和修改建议
- 支持自动保存和版本管理功能

### 2. 素材管理模块
- 智能分析小说内容并自动提取素材要素：
  * 素材提示词（如：主角A的角色设定）
  * 详细素材描述（如：小明的秋天上衣、张三的语音示例）
  * 场景描述（如：村后龙王庙门口）
  * 音乐需求（如：主题音乐、悲伤的背景音乐）
- 实现多级素材分类系统
- 支持根据提示词调用AI生成对应媒体文件

### 3. 剧集管理模块
- 调用文本大模型实现智能剧集分割功能
- 自动识别并关联每集所需的原始素材
- 将剧集信息结构化存储至数据库

### 4. 分镜头管理模块
- 通过AI模型自动分析并提取分镜头要素
- 生成精准的分镜头提示词
- 智能匹配剧集素材库中的相关素材
- 生成第一帧画面详细提示词
- 生成完整分镜头描述
- 支持基于提示词自动生成第一帧概念图
- 实现从第一帧到完整分镜头视频的智能生成

### 5. 中间产物管理模块
- 自动存储创作过程中的所有中间产物
- 支持按类型、剧集、分镜头等维度查询中间产物
- 提供完整的中间产物生命周期管理
- 支持中间产物的持久化存储和版本管理

## 技术架构

- 后端框架：Node.js + Express
- 数据库：MongoDB
- AI服务：集成第三方AI API
- 部署：Docker容器化部署

## 安装和运行

### 环境要求
- Node.js >= 14.0.0
- MongoDB >= 4.0.0

### 安装步骤
1. 克隆项目代码
```bash
git clone <项目地址>
```

2. 安装依赖
```bash
npm install
```

3. 配置环境变量
```bash
# 复制环境变量模板
cp .env.example .env

# 编辑 .env 文件，填写相应的配置信息
```

4. 启动MongoDB服务

5. 启动应用
```bash
npm start
```

或者以开发模式启动：
```bash
npm run dev
```

## API接口说明

### 小说管理接口
- `POST /api/novels` - 创建小说
- `GET /api/novels/:id` - 获取小说
- `PUT /api/novels/:id` - 更新小说
- `POST /api/novels/polish` - AI润色内容
- `POST /api/novels/suggestions` - 获取AI建议

### 素材管理接口
- `POST /api/assets/extract` - 提取素材
- `POST /api/assets/categories` - 创建分类
- `GET /api/assets/categories` - 获取所有分类
- `GET /api/assets/categories/:categoryId` - 根据分类获取素材
- `POST /api/assets/generate` - 生成媒体文件

### 剧集管理接口
- `POST /api/episodes/split` - 智能分割剧集
- `POST /api/episodes` - 创建剧集
- `GET /api/episodes/:id` - 获取单个剧集
- `GET /api/episodes` - 获取剧集列表
- `POST /api/episodes/:id/assets` - 关联所需素材

### 分镜头管理接口
- `POST /api/scenes/extract` - 提取分镜头
- `POST /api/scenes` - 创建分镜头
- `GET /api/scenes` - 获取分镜头列表
- `POST /api/scenes/prompt` - 生成分镜头提示词
- `POST /api/scenes/:id/assets` - 匹配素材
- `POST /api/scenes/concept-image` - 生成概念图

### 中间产物管理接口
- `POST /api/intermediate-products` - 保存中间产物
- `GET /api/intermediate-products` - 获取中间产物列表
- `GET /api/intermediate-products/:id` - 根据ID获取中间产物
- `DELETE /api/intermediate-products/:id` - 删除中间产物
- `GET /api/intermediate-products/episode/:episodeId` - 获取指定剧集的中间产物
- `GET /api/intermediate-products/scene/:sceneId` - 获取指定分镜头的中间产物
- `GET /api/intermediate-products/type/:type` - 获取指定类型的中间产物

## 使用流程

1. **创建小说项目**
   - 使用小说内容管理模块创建新的小说项目
   - 编辑和完善小说内容
   - 使用AI润色功能优化内容质量

2. **素材提取和生成**
   - 系统自动分析小说内容并提取素材要素
   - 创建素材分类并组织素材
   - 根据需要调用AI生成媒体文件

3. **剧集分割**
   - 系统智能将小说分割为多个剧集
   - 查看和调整剧集划分
   - 关联每集所需的素材

4. **分镜头制作**
   - 为每个剧集生成分镜头
   - 生成分镜头提示词和描述
   - 匹配相关素材
   - 生成概念图和视频

5. **导出动画**
   - 将所有分镜头合成完整动画
   - 导出最终动画作品

## 开发指南

### 项目结构
```
src/
├── controllers/     # 控制器
├── models/          # 数据模型
├── modules/         # 核心业务模块
├── routes/          # 路由
├── middleware/      # 中间件
├── utils/           # 工具函数
└── config/          # 配置文件
```

### 核心模块说明

1. **NovelContentManager** - 小说内容管理模块
2. **AssetManager** - 素材管理模块
3. **EpisodeManager** - 剧集管理模块
4. **SceneManager** - 分镜头管理模块
5. **IntermediateProductManager** - 中间产物管理模块

### 数据模型

- Novel - 小说模型
- Asset - 素材模型
- AssetCategory - 素材分类模型
- Episode - 剧集模型
- Scene - 分镜头模型
- IntermediateProduct - 中间产物模型

## 贡献指南

欢迎提交Issue和Pull Request来改进本项目。

## 许可证

MIT License