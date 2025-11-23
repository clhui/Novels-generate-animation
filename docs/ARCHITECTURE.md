# 小说生成动画片系统架构设计

## 系统概述

本系统旨在将小说内容自动转换为动画片，通过AI技术实现从文字到视觉内容的智能转换。系统包含四个核心模块：小说内容管理、素材管理、剧集管理和分镜头管理。

## 技术栈

- 后端框架：Node.js + Express
- 数据库：MongoDB
- AI服务：集成第三方AI API
- 部署：Docker容器化部署

## 系统架构图

```mermaid
graph TD
    A[用户界面] --> B[API网关]
    B --> C[小说内容管理模块]
    B --> D[素材管理模块]
    B --> E[剧集管理模块]
    B --> F[分镜头管理模块]
    B --> M[中间产物管理模块]
    
    C --> G[(MongoDB数据库)]
    D --> G
    E --> G
    F --> G
    M --> G
    
    D --> H[AI图像生成服务]
    D --> I[AI音频生成服务]
    C --> J[AI文本润色服务]
    E --> K[AI剧集分割服务]
    F --> L[AI分镜头生成服务]
    F --> H
```

## 模块设计

### 1. 小说内容管理模块

负责小说内容的创建、编辑、版本控制和AI润色功能。

#### 主要功能：
- 文本编辑器集成
- 版本管理
- AI内容润色
- 修改建议生成

#### 数据模型：
- Novel (小说)
- NovelVersion (小说版本)

### 2. 素材管理模块

智能分析小说内容并提取各种类型的素材，支持AI生成媒体文件。

#### 主要功能：
- 智能素材提取
- 多级分类系统
- AI媒体文件生成
- 素材关联管理

#### 数据模型：
- Asset (素材)
- AssetCategory (素材分类)

### 3. 剧集管理模块

将小说内容智能分割为多个剧集，并管理剧集相关信息。

#### 主要功能：
- AI剧集分割
- 剧集信息管理
- 素材关联
- 剧集结构化存储

#### 数据模型：
- Episode (剧集)

### 4. 分镜头管理模块

在剧集内部进一步细分为多个分镜头，生成具体的视觉内容。

#### 主要功能：
- 分镜头要素提取
- 提示词生成
- 素材匹配
- 概念图和视频生成

#### 数据模型：
- Scene (分镜头)

### 5. 中间产物管理模块

存储和管理创作过程中的所有中间产物，支持查询和回溯。

#### 主要功能：
- 中间产物自动存储
- 多维度查询支持
- 生命周期管理
- 版本控制

#### 数据模型：
- IntermediateProduct (中间产物)

## 数据库设计

### Novel Schema
- title: String
- content: String
- versions: [NovelVersion]
- createdAt: Date
- updatedAt: Date

### Asset Schema
- name: String
- type: String (image/audio/video/character/scene/item/music)
- description: String
- prompt: String
- filePath: String
- category: ObjectId -> AssetCategory
- metadata: Map
- createdAt: Date
- updatedAt: Date

### AssetCategory Schema
- name: String
- parent: ObjectId -> AssetCategory
- description: String
- createdAt: Date
- updatedAt: Date

### Episode Schema
- novelId: ObjectId -> Novel
- title: String
- content: String
- episodeNumber: Number
- assets: [ObjectId -> Asset]
- scenes: [ObjectId -> Scene]
- metadata: Map
- createdAt: Date
- updatedAt: Date

### Scene Schema
- episodeId: ObjectId -> Episode
- sceneNumber: Number
- title: String
- description: String
- prompt: String
- firstFramePrompt: String
- firstFrameImage: String
- videoPath: String
- assets: [ObjectId -> Asset]
- metadata: Map
- createdAt: Date
- updatedAt: Date

### IntermediateProduct Schema
- novelId: ObjectId -> Novel
- episodeId: ObjectId -> Episode (可选)
- sceneId: ObjectId -> Scene (可选)
- type: String (novel_analysis, asset_extraction, episode_split, scene_extraction, prompt_generation, concept_image, scene_video, final_animation, other)
- name: String
- description: String
- content: Mixed
- filePath: String
- fileType: String (json, image, audio, video, text, other)
- version: Number
- metadata: Map
- createdAt: Date
- updatedAt: Date

## API接口设计

### 小说管理接口
- POST /api/novels - 创建小说
- GET /api/novels/:id - 获取小说
- PUT /api/novels/:id - 更新小说
- POST /api/novels/polish - AI润色内容
- POST /api/novels/suggestions - 获取AI建议

### 素材管理接口
- POST /api/assets/extract - 提取素材
- POST /api/assets/categories - 创建分类
- GET /api/assets/categories - 获取所有分类
- GET /api/assets/categories/:categoryId - 根据分类获取素材
- POST /api/assets/generate - 生成媒体文件

### 剧集管理接口
- POST /api/episodes/split - 智能分割剧集
- POST /api/episodes - 创建剧集
- GET /api/episodes/:id - 获取单个剧集
- GET /api/episodes - 获取剧集列表
- POST /api/episodes/:id/assets - 关联所需素材

### 分镜头管理接口
- POST /api/scenes/extract - 提取分镜头
- POST /api/scenes - 创建分镜头
- GET /api/scenes - 获取分镜头列表
- POST /api/scenes/prompt - 生成分镜头提示词
- POST /api/scenes/:id/assets - 匹配素材
- POST /api/scenes/concept-image - 生成概念图

### 中间产物管理接口
- POST /api/intermediate-products - 保存中间产物
- GET /api/intermediate-products - 获取中间产物列表
- GET /api/intermediate-products/:id - 根据ID获取中间产物
- DELETE /api/intermediate-products/:id - 删除中间产物
- GET /api/intermediate-products/episode/:episodeId - 获取指定剧集的中间产物
- GET /api/intermediate-products/scene/:sceneId - 获取指定分镜头的中间产物
- GET /api/intermediate-products/type/:type - 获取指定类型的中间产物

## 工作流程

1. 用户导入或创建小说内容
2. 系统通过AI分析提取素材要素
3. 将小说智能分割为多个剧集
4. 为每个剧集生成分镜头
5. 通过AI生成对应的视觉和音频素材
6. 最终合成完整的动画片

## 部署方案

- 使用Docker容器化部署
- MongoDB作为主数据库
- Redis用于缓存
- Nginx作为反向代理
- 支持水平扩展