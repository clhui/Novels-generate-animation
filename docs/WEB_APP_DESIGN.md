# 小说生成动画片 Web应用完整设计方案

## 📋 一、设计分析与改进

### 1.1 参考设计稿优点分析

**可借鉴的核心设计理念：**

1. ✅ **清晰的步骤流程** - 6步骤工作流让用户明确创作进度
2. ✅ **项目仪表盘概念** - 统一的项目管理入口
3. ✅ **侧边进度指示器** - 可视化当前步骤
4. ✅ **资产版本管理** - 保留多个生成版本供选择
5. ✅ **时间轴预览** - 直观的视频片段管理
6. ✅ **批量生成功能** - 提高工作效率
7. ✅ **实时任务队列** - WebSocket实时状态更新

**需要调整的部分：**

1. ❌ **用户系统** - 当前项目无用户体系,暂不实现
2. ❌ **积分订阅** - 非MVP核心功能
3. ⚠️ **数据模型差异** - 需要适配现有Novel/Episode/Scene模型

### 1.2 现有项目优势

**已实现的核心功能：**

1. ✅ **完整的数据模型** - Novel、Episode、Scene、Asset、IntermediateProduct
2. ✅ **ComfyUI集成** - 强大的AI生成能力
3. ✅ **工作流管理系统** - 灵活的工作流配置
4. ✅ **API适配器架构** - 支持多种AI服务
5. ✅ **任务进度追踪** - WebSocket实时更新
6. ✅ **中间产物管理** - 完整的生成过程记录

---

## 🏗️ 二、优化后的数据模型设计

### 2.1 核心数据结构扩展

```javascript
// Novel模型扩展
{
  title: String,
  content: String,
  status: String,  // 新增：'draft'|'analyzing'|'designing'|'generating'|'completed'
  currentStep: Number,  // 新增：当前步骤(1-6)
  analysis: {  // 新增：分析结果内嵌
    summary: String,
    characters: [{
      name: String,
      description: String,
      importance: Number,
      visualAssetId: ObjectId  // 关联生成的角色形象
    }],
    keyScenes: [String],
    adaptedScript: String
  },
  versions: [{...}],
  createdAt: Date,
  updatedAt: Date
}

// Asset模型扩展
{
  name: String,
  type: String,  // 'character'|'scene'|'prop'|'audio'|'video'
  description: String,
  prompt: String,
  seed: Number,  // 新增：生成种子值
  filePath: String,
  variants: [{  // 新增：变体版本
    variantId: String,
    filePath: String,
    seed: Number,
    createdAt: Date
  }],
  selectedVariant: String,  // 新增：选中的变体ID
  novelId: ObjectId,  // 新增：关联小说
  episodeId: ObjectId,  // 可选
  sceneId: ObjectId,  // 可选
  category: ObjectId,
  metadata: Map,
  createdAt: Date,
  updatedAt: Date
}

// Scene模型扩展
{
  episodeId: ObjectId,
  sceneNumber: Number,
  title: String,
  description: String,
  prompt: String,
  shotList: [{  // 新增：分镜列表
    shotId: String,
    description: String,
    prompt: String,
    duration: Number,
    cameraMotion: String,
    characterMotion: String
  }],
  firstFramePrompt: String,
  firstFrameImage: String,
  videoClips: [{  // 新增：视频片段
    clipId: String,
    videoPath: String,
    duration: Number,
    order: Number,
    status: String
  }],
  audioAssets: [{  // 新增：音频资产
    type: String,  // 'dialogue'|'narration'|'BGM'|'sfx'
    characterName: String,
    text: String,
    audioUrl: String,
    timing: Number
  }],
  videoPath: String,
  assets: [ObjectId],
  metadata: Map,
  createdAt: Date,
  updatedAt: Date
}

// GenerationTask模型（新增）
{
  novelId: ObjectId,
  episodeId: ObjectId,
  sceneId: ObjectId,
  type: String,  // 'image'|'video'|'audio'
  status: String,  // 'pending'|'processing'|'completed'|'failed'
  inputData: Mixed,
  outputData: Mixed,
  priority: Number,
  queuePosition: Number,
  estimatedTime: Number,
  createdAt: Date,
  completedAt: Date
}
```

---

## 🎨 三、页面结构设计

### 3.1 页面路由规划

```
/
├── / (首页 - 保持现有)
├── /projects (项目仪表盘 - 新增)
├── /project/:id (项目工作台 - 重构work-detail.html)
│   ├── /analysis (步骤1：小说分析与改编)
│   ├── /characters (步骤2：角色设计)
│   ├── /scenes (步骤3：场景设计)
│   ├── /storyboard (步骤4：分镜头设计)
│   ├── /animation (步骤5：动画生成)
│   ├── /audio (步骤6：配音音效)
│   └── /export (步骤7：合成导出)
├── /api-config.html (保持现有)
├── /workflow-manager.html (保持现有)
└── /comfyui-server-config.html (保持现有)
```

### 3.2 页面详细设计

#### 页面1：项目仪表盘 (/projects.html)

**布局结构：**
```
┌─────────────────────────────────────┐
│  Header: 我的项目                    │
│  [新建项目] [筛选] [排序]              │
├─────────────────────────────────────┤
│  ┌───────┐ ┌───────┐ ┌───────┐      │
│  │项目1  │ │项目2  │ │项目3  │      │
│  │封面图  │ │封面图  │ │封面图  │      │
│  │进度条  │ │进度条  │ │进度条  │      │
│  │步骤2/7│ │步骤5/7│ │完成   │      │
│  └───────┘ └───────┘ └───────┘      │
└─────────────────────────────────────┘
```

**核心功能：**
- 项目卡片展示（封面、标题、进度、最后修改时间）
- 筛选（全部/进行中/已完成）
- 新建项目（上传小说/粘贴文本）
- 删除/复制项目
- 点击进入项目工作台

#### 页面2：项目工作台统一布局

**布局结构：**
```
┌──────────┬──────────────────────────┐
│  侧边栏  │  主内容区                  │
│          │                            │
│ ● 1.分析 │  当前步骤内容              │
│ ○ 2.角色 │                            │
│ ○ 3.场景 │                            │
│ ○ 4.分镜 │                            │
│ ○ 5.动画 │                            │
│ ○ 6.配音 │                            │
│ ○ 7.导出 │  [上一步] [保存] [下一步]  │
└──────────┴──────────────────────────┘
```

#### 步骤1：小说分析与改编 (/project/:id/analysis)

**布局：**
```
┌─────────────────┬─────────────────┐
│  小说原文        │  AI分析结果      │
│  [上传TXT]      │                  │
│  [粘贴文本]     │  [摘要]          │
│  [开始分析]     │  [角色]          │
│                 │  [关键场景]      │
│  原文显示区域   │  [改编剧本]      │
│                 │                  │
└─────────────────┴─────────────────┘
```

**功能流程：**
1. 上传小说（拖拽TXT/粘贴文本）
2. 点击"开始分析"触发AI分析
3. 显示分析结果（摘要、角色列表、关键场景、改编剧本）
4. 用户可编辑调整各项结果
5. 保存并进入下一步

#### 步骤2：角色设计 (/project/:id/characters)

**布局：**
```
┌─────────────────────────────────────┐
│  角色列表: [角色1] [角色2] [角色3]   │
├───────────────┬─────────────────────┤
│  角色编辑器   │  生成控制面板        │
│               │                      │
│  角色名：     │  描述：[可编辑]      │
│  角色描述：   │  风格：[下拉选择]    │
│               │  [生成形象]          │
│  ┌─┬─┐       │                      │
│  │1│2│       │  提示词：            │
│  ├─┼─┤       │  [手动编辑]          │
│  │3│4│       │                      │
│  └─┴─┘       │  [生成变体]          │
│  4个备选图    │  [锁定形象]          │
└───────────────┴─────────────────────┘
```

**功能流程：**
1. 从分析结果导入角色列表
2. 选择角色进行形象设计
3. AI生成4张备选图片（2x2网格）
4. 选择喜欢的图片
5. 可生成变体/调整提示词再生成
6. 锁定形象保存seed值
7. 循环处理所有角色

#### 步骤3：场景设计 (/project/:id/scenes)

**布局：**
```
┌──────┬──────────────┬──────────┐
│场景  │  场景画布    │  提示词  │
│列表  │              │  编辑器  │
│      │  [当前场景]  │          │
│场景1 │              │  风格：  │
│场景2 │              │  光照：  │
│场景3 │              │  角度：  │
│      │              │          │
│      │              │ [生成]   │
├──────┴──────────────┴──────────┤
│  场景图库：[已生成的场景图]     │
└─────────────────────────────────┘
```

#### 步骤4：分镜头设计 (/project/:id/storyboard)

**布局：**
```
┌─────────────────────────────────────┐
│  时间轴预览：[镜头1][镜头2][镜头3]  │
├──────┬──────────────┬───────────────┤
│分镜  │  视频预览    │  动作参数设置 │
│列表  │              │               │
│      │  [播放器]    │  镜头运动：   │
│镜1   │              │  角色动作：   │
│镜2   │              │  时长：3秒    │
│镜3   │              │  风格：       │
│      │              │               │
│      │              │  [生成动画]   │
└──────┴──────────────┴───────────────┘
```

#### 步骤5：动画生成 (/project/:id/animation)

**布局：**
```
┌─────────────────────────────────────┐
│  时间轴（视频轨道）                  │
│  [片段1][片段2][片段3][片段4]       │
├─────────────────────────────────────┤
│  预览播放器                          │
│  [播放控制]                          │
├───────────┬─────────────────────────┤
│  片段列表 │  生成控制面板            │
│           │                          │
│  片段1    │  状态：等待生成          │
│  片段2    │  队列位置：3             │
│  片段3    │  预计时间：5分钟         │
│           │                          │
│           │  [批量生成] [单独生成]   │
└───────────┴─────────────────────────┘
```

#### 步骤6：配音音效 (/project/:id/audio)

**布局：**
```
┌─────────────────────────────────────┐
│  音轨时间轴                          │
│  ┌─ 视频轨 ──────────────────┐      │
│  ├─ 对白轨 ──────────────────┤      │
│  ├─ 音效轨 ──────────────────┤      │
│  └─ BGM轨 ───────────────────┘      │
├──────────┬──────────────────────────┤
│语音库    │  台词编辑器               │
│          │                           │
│角色1声音 │  台词文本：               │
│角色2声音 │  [编辑框]                 │
│旁白声音  │                           │
│          │  角色：[选择]             │
│音效库    │  语音：[试听] [选择]      │
│环境声    │                           │
│动作声    │  [生成语音]               │
└──────────┴──────────────────────────┘
```

#### 步骤7：合成导出 (/project/:id/export)

**布局：**
```
┌───────────┬──────────────┬──────────┐
│导出设置   │  最终预览    │  任务状态│
│           │              │          │
│分辨率：   │  [播放器]    │  合成中  │
│□ 720p     │              │  ████ 45%│
│✓ 1080p    │              │          │
│           │              │  预计剩余│
│帧率：     │              │  3分钟   │
│□ 24fps    │              │          │
│✓ 30fps    │              │          │
│           │              │          │
│格式：     │              │          │
│✓ MP4      │              │          │
│□ GIF      │              │          │
│           │              │          │
│[开始合成] │              │ [下载]   │
└───────────┴──────────────┴──────────┘
```

---

## 🚀 四、技术实现方案

### 4.1 后端API扩展

**新增API端点：**

```javascript
// 项目管理
GET    /api/projects                  // 获取项目列表
GET    /api/projects/:id              // 获取项目详情
POST   /api/projects                  // 创建项目
PUT    /api/projects/:id              // 更新项目
DELETE /api/projects/:id              // 删除项目
PUT    /api/projects/:id/step         // 更新项目步骤

// 小说分析
POST   /api/novels/:id/analyze        // 分析小说
GET    /api/novels/:id/analysis       // 获取分析结果
PUT    /api/novels/:id/analysis       // 更新分析结果

// 角色设计
GET    /api/novels/:id/characters     // 获取角色列表
POST   /api/characters/:id/generate   // 生成角色形象
POST   /api/characters/:id/variant    // 生成变体
PUT    /api/characters/:id/lock       // 锁定形象

// 场景设计
GET    /api/episodes/:id/scenes       // 获取场景列表
POST   /api/scenes/:id/generate       // 生成场景图
GET    /api/scenes/:id/gallery        // 获取场景图库

// 分镜头设计
GET    /api/scenes/:id/shots          // 获取分镜列表
POST   /api/shots/:id/generate        // 生成分镜动画

// 音频配音
GET    /api/scenes/:id/audio          // 获取音频列表
POST   /api/audio/dialogue            // 生成对白
POST   /api/audio/sfx                 // 添加音效
POST   /api/audio/bgm                 // 添加背景音乐

// 任务队列
GET    /api/tasks                     // 获取任务列表
GET    /api/tasks/:id                 // 获取任务状态
POST   /api/tasks                     // 创建任务
DELETE /api/tasks/:id                 // 取消任务

// 导出合成
POST   /api/projects/:id/export       // 开始导出
GET    /api/projects/:id/export/status // 获取导出状态
```

### 4.2 前端组件设计

**核心组件：**

```javascript
// 1. 项目卡片组件
ProjectCard
  - props: project, onEdit, onDelete, onClick
  - 显示封面、标题、进度、时间

// 2. 步骤进度组件
StepProgress
  - props: currentStep, totalSteps, steps
  - 侧边栏进度指示器

// 3. 资产选择器组件
AssetSelector
  - props: assets, selectedId, onSelect
  - 网格式资产展示和选择

// 4. 生成控制面板组件
GenerationPanel
  - props: type, onGenerate, params
  - 统一的生成控制界面

// 5. 时间轴组件
Timeline
  - props: clips, onReorder, onDelete
  - 拖拽排序的视频片段时间轴

// 6. 任务队列组件
TaskQueue
  - props: tasks
  - WebSocket实时更新任务状态

// 7. 预览播放器组件
MediaPlayer
  - props: src, type
  - 视频/音频预览播放
```

---

## 📊 五、实施计划

### 阶段1：数据模型扩展（1-2天）

**任务清单：**
- [ ] 扩展Novel模型（添加status、currentStep、analysis字段）
- [ ] 扩展Asset模型（添加seed、variants、selectedVariant字段）
- [ ] 扩展Scene模型（添加shotList、videoClips、audioAssets字段）
- [ ] 创建GenerationTask模型
- [ ] 编写数据迁移脚本

### 阶段2：后端API开发（3-4天）

**任务清单：**
- [ ] 实现项目管理API
- [ ] 实现小说分析API（集成现有AI服务）
- [ ] 实现角色设计API（集成ComfyUI文生图）
- [ ] 实现场景设计API
- [ ] 实现分镜头API
- [ ] 实现音频API
- [ ] 实现任务队列系统
- [ ] 实现导出合成API

### 阶段3：前端页面开发（5-7天）

**任务清单：**
- [ ] 创建项目仪表盘页面
- [ ] 重构项目工作台（统一布局）
- [ ] 实现步骤1：小说分析页面
- [ ] 实现步骤2：角色设计页面
- [ ] 实现步骤3：场景设计页面
- [ ] 实现步骤4：分镜头设计页面
- [ ] 实现步骤5：动画生成页面
- [ ] 实现步骤6：配音音效页面
- [ ] 实现步骤7：合成导出页面

### 阶段4：核心组件开发（2-3天）

**任务清单：**
- [ ] 开发项目卡片组件
- [ ] 开发步骤进度组件
- [ ] 开发资产选择器组件
- [ ] 开发生成控制面板组件
- [ ] 开发时间轴组件
- [ ] 开发任务队列组件
- [ ] 开发预览播放器组件

### 阶段5：集成测试与优化（2-3天）

**任务清单：**
- [ ] 端到端流程测试
- [ ] WebSocket实时更新测试
- [ ] 批量生成功能测试
- [ ] 性能优化
- [ ] UI/UX优化
- [ ] 错误处理完善

---

## 💡 六、MVP功能优先级

### P0（必须实现）
1. ✅ 项目仪表盘
2. ✅ 小说分析与改编
3. ✅ 角色形象生成（基础版）
4. ✅ 场景图生成（基础版）
5. ✅ 项目状态保存

### P1（重要功能）
1. ⭐ 分镜头设计
2. ⭐ 视频生成（单镜头）
3. ⭐ 任务队列系统
4. ⭐ 实时进度更新

### P2（增强功能）
1. 🔹 变体生成
2. 🔹 批量生成
3. 🔹 音频配音
4. 🔹 时间轴编辑

### P3（未来扩展）
1. 💭 协作功能
2. 💭 模板市场
3. 💭 高级提示词编辑器
4. 💭 社区分享

---

## 📝 七、设计亮点总结

### 相比参考设计的优化点

1. **保留现有优势**：充分利用已有的ComfyUI集成、工作流管理、任务追踪
2. **简化用户系统**：聚焦核心创作流程，暂不实现用户登录/积分
3. **适配现有数据模型**：最小化改动，扩展而非重构
4. **分阶段实施**：MVP优先，逐步迭代
5. **技术栈一致**：继续使用Node.js + Express + MongoDB + ComfyUI

### 核心创新点

1. **统一工作台设计**：侧边进度指示器 + 步骤式引导
2. **实时任务队列**：WebSocket + 队列管理
3. **资产版本管理**：seed值保存 + 变体生成
4. **时间轴编辑**：拖拽排序 + 可视化预览
5. **批量生成优化**：提高创作效率

---

## 🎯 八、下一步行动

**建议从以下任务开始：**

1. ✅ 审阅设计方案，确认需求
2. 🔨 扩展数据模型（Novel、Asset、Scene）
3. 🔨 创建GenerationTask模型
4. 🔨 开发项目仪表盘页面
5. 🔨 实现小说分析API和页面

是否开始实施？请确认优先级和调整意见。
