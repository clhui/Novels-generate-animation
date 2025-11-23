# 系统更新日志

## 版本 1.1.0 (2025-10-25)

### 新增功能

#### 中间产物存储功能
- 添加了 [IntermediateProduct](file:///D:/Projects/QoderProjects/%E5%B0%8F%E8%AF%B4%E7%94%9F%E6%88%90%E5%8A%A8%E7%94%BB%E7%89%87/src/models/IntermediateProduct.js#L35-L35) 数据模型，用于存储创作过程中的中间产物
- 在所有核心业务模块中集成中间产物存储功能：
  - [NovelContentManager](file:///D:/Projects/QoderProjects/%E5%B0%8F%E8%AF%B4%E7%94%9F%E6%88%90%E5%8A%A8%E7%94%BB%E7%89%87/src/modules/novelContentManager.js#L3-L181) - 存储小说分析和版本更新的中间产物
  - [AssetManager](file:///D:/Projects/QoderProjects/%E5%B0%8F%E8%AF%B4%E7%94%9F%E6%88%90%E5%8A%A8%E7%94%BB%E7%89%87/src/modules/assetManager.js#L3-L185) - 存储素材提取和生成的中间产物
  - [EpisodeManager](file:///D:/Projects/QoderProjects/%E5%B0%8F%E8%AF%B4%E7%94%9F%E6%88%90%E5%8A%A8%E7%94%BB%E7%89%87/src/modules/episodeManager.js#L3-L223) - 存储剧集分割和关联的中间产物
  - [SceneManager](file:///D:/Projects/QoderProjects/%E5%B0%8F%E8%AF%B4%E7%94%9F%E6%88%90%E5%8A%A8%E7%94%BB%E7%89%87/src/modules/sceneManager.js#L3-L273) - 存储分镜头提取、提示词生成、素材匹配等中间产物

#### 中间产物管理模块
- 创建了 [IntermediateProductManager](file:///D:/Projects/QoderProjects/%E5%B0%8F%E8%AF%B4%E7%94%9F%E6%88%90%E5%8A%A8%E7%94%BB%E7%89%87/src/modules/intermediateProductManager.js#L3-L135) 模块，提供完整的中间产物管理功能
- 实现了中间产物的增删查改功能
- 支持按小说、剧集、分镜头、类型等维度查询中间产物

#### API接口扩展
- 新增中间产物管理API接口
- 提供RESTful接口用于管理中间产物

#### 测试和文档
- 添加了中间产物功能测试脚本
- 更新了README文档，包含中间产物功能说明

### 技术改进

#### 代码结构优化
- 修复了各模块管理器中的重复导出问题
- 统一了中间产物存储接口，便于维护和扩展

#### 功能增强
- 所有核心业务模块现在都会自动存储关键步骤的中间产物
- 提供了完整的中间产物查询和管理功能

### 文件变更列表

#### 新增文件
- [src/models/IntermediateProduct.js](file:///D:/Projects/QoderProjects/%E5%B0%8F%E8%AF%B4%E7%94%9F%E6%88%90%E5%8A%A8%E7%94%BB%E7%89%87/src/models/IntermediateProduct.js) - 中间产物数据模型
- [src/modules/intermediateProductManager.js](file:///D:/Projects/QoderProjects/%E5%B0%8F%E8%AF%B4%E7%94%9F%E6%88%90%E5%8A%A8%E7%94%BB%E7%89%87/src/modules/intermediateProductManager.js) - 中间产物管理模块
- [src/controllers/intermediateProductController.js](file:///D:/Projects/QoderProjects/%E5%B0%8F%E8%AF%B4%E7%94%9F%E6%88%90%E5%8A%A8%E7%94%BB%E7%89%87/src/controllers/intermediateProductController.js) - 中间产物控制器
- [src/routes/intermediateProducts.js](file:///D:/Projects/QoderProjects/%E5%B0%8F%E8%AF%B4%E7%94%9F%E6%88%90%E5%8A%A8%E7%94%BB%E7%89%87/src/routes/intermediateProducts.js) - 中间产物路由
- [src/modules/testIntermediateProducts.js](file:///D:/Projects/QoderProjects/%E5%B0%8F%E8%AF%B4%E7%94%9F%E6%88%90%E5%8A%A8%E7%94%BB%E7%89%87/src/modules/testIntermediateProducts.js) - 中间产物测试脚本
- [UPDATE_LOG.md](file:///D:/Projects/QoderProjects/%E5%B0%8F%E8%AF%B4%E7%94%9F%E6%88%90%E5%8A%A8%E7%94%BB%E7%89%87/UPDATE_LOG.md) - 更新日志

#### 修改文件
- [src/modules/novelContentManager.js](file:///D:/Projects/QoderProjects/%E5%B0%8F%E8%AF%B4%E7%94%9F%E6%88%90%E5%8A%A8%E7%94%BB%E7%89%87/src/modules/novelContentManager.js) - 添加中间产物存储功能
- [src/modules/assetManager.js](file:///D:/Projects/QoderProjects/%E5%B0%8F%E8%AF%B4%E7%94%9F%E6%88%90%E5%8A%A8%E7%94%BB%E7%89%87/src/modules/assetManager.js) - 添加中间产物存储功能
- [src/modules/episodeManager.js](file:///D:/Projects/QoderProjects/%E5%B0%8F%E8%AF%B4%E7%94%9F%E6%88%90%E5%8A%A8%E7%94%BB%E7%89%87/src/modules/episodeManager.js) - 添加中间产物存储功能
- [src/modules/sceneManager.js](file:///D:/Projects/QoderProjects/%E5%B0%8F%E8%AF%B4%E7%94%9F%E6%88%90%E5%8A%A8%E7%94%BB%E7%89%87/src/modules/sceneManager.js) - 添加中间产物存储功能
- [server.js](file:///D:/Projects/QoderProjects/%E5%B0%8F%E8%AF%B4%E7%94%9F%E6%88%90%E5%8A%A8%E7%94%BB%E7%89%87/server.js) - 添加中间产物路由
- [README.md](file:///D:/Projects/QoderProjects/%E5%B0%8F%E8%AF%B4%E7%94%9F%E6%88%90%E5%8A%A8%E7%94%BB%E7%89%87/README.md) - 更新功能说明和API文档

### 使用说明

系统现在会自动存储创作过程中的所有关键中间产物，包括：
- 小说分析结果
- 素材提取结果
- 剧集分割结果
- 分镜头提取结果
- 提示词生成结果
- 概念图生成结果
- 分镜头视频生成结果

用户可以通过API接口查询和管理这些中间产物，便于调试、回溯和优化创作流程。