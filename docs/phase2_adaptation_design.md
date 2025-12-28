# 第二步：IP改编策略系统 - 详细设计文档

## 1. 系统架构概览

```
前端: project-adaptation.html (7个模块的联动界面)
  ↓
后端API: /api/novels/:id/adaptation/*
  ↓
数据库: SQLite (adaptationStrategy 及相关表)
  ↓
资产输出: 改编战略文档 (JSON/PDF) → 供第三步使用
```

---

## 2. 核心数据模型

### 2.1 主表：adaptationStrategy

```javascript
{
  id: TEXT PRIMARY KEY,
  novelId: TEXT FOREIGN KEY,
  
  // 基础信息
  mediumType: TEXT, // "movie" | "short" | "series12" | "series24" | "series52"
  targetAudience: TEXT, // "children" | "teen" | "adult" | "all"
  status: TEXT, // "draft" | "in_progress" | "review" | "finalized"
  
  // 各模块的状态
  module1_capacity_completed: BOOLEAN,
  module2_narrative_completed: BOOLEAN,
  module3_medium_completed: BOOLEAN,
  module4_worldbuilding_completed: BOOLEAN,
  module5_style_completed: BOOLEAN,
  module6_plot_completed: BOOLEAN,
  module7_theme_completed: BOOLEAN,
  
  // 最终输出
  finalDocumentPath: TEXT, // 生成的文档路径
  exportedAt: DATETIME,
  
  createdAt: DATETIME,
  updatedAt: DATETIME,
  createdBy: TEXT // 创作者
}
```

### 2.2 模块1：容量规划

**表：capacityPlanning**

```javascript
{
  id: TEXT PRIMARY KEY,
  adaptationStrategyId: TEXT FOREIGN KEY,
  
  mediumType: TEXT,
  estimatedDuration: INTEGER, // 分钟数
  totalScenes: INTEGER, // 预计总场景数
  
  // 章节取舍
  selectedChapters: JSON, // 
    [
      {
        chapterNumber: INTEGER,
        chapterTitle: TEXT,
        novelDuration: REAL, // 在原小说中的"权重"(0-1)
        importance: TEXT, // "must" | "important" | "optional"
        function: TEXT, // "worldbuilding" | "plot" | "character" | "highlight"
        merged_with: INTEGER, // 如果合并，与哪章合并
        deletedReason: TEXT,
        screenTime: INTEGER, // 分配的屏幕时间(秒)
      }
    ]
  
  // 容量统计
  usedScreenTime: INTEGER,
  remainingScreenTime: INTEGER,
  utilizationRate: REAL, // 0-1
  
  createdAt: DATETIME,
  updatedAt: DATETIME
}
```

### 2.3 模块2：叙事重构

**表：narrativeRestructuring**

```javascript
{
  id: TEXT PRIMARY KEY,
  adaptationStrategyId: TEXT FOREIGN KEY,
  
  // POV策略
  mainPOV: TEXT, // 主视角角色名或ID
  otherPOVs: JSON,
    [
      {
        character: TEXT,
        integrationMethod: TEXT, // "dialogue" | "voiceover" | "flashback" | "observation"
        screenTime: INTEGER
      }
    ]
  
  // 节奏设计
  pacingCurve: JSON, // 时间戳 → 张力值
    [
      {
        timePoint: INTEGER, // 秒数或集数
        tensionLevel: INTEGER, // 0-100
        eventDescription: TEXT,
        pacingType: TEXT // "slow_buildup" | "fast_action" | "climax" | "denouement"
      }
    ]
  
  openingStrategy: JSON, // 开场改编方案
    {
      originalContent: TEXT, // 小说原文片段
      proposals: [
        {
          id: INTEGER,
          approach: TEXT, // "in_medias_res" | "hook_first" | "world_reveal"
          description: TEXT,
          estimatedDuration: INTEGER,
          userSelected: BOOLEAN
        }
      ]
    }
  
  // 心理描写转化
  monologueTransformations: JSON,
    [
      {
        originalMonologue: TEXT,
        character: TEXT,
        transformation: {
          asAction: TEXT, // 转化为肢体动作
          asDialogue: TEXT, // 转化为对白
          asVisual: TEXT, // 转化为象征画面
          asVoiceover: TEXT // 保留为旁白
        },
        userChoice: TEXT // 用户选择的转化方式
      }
    ]
  
  // 情节增删
  plotAdjustments: JSON,
    [
      {
        type: TEXT, // "add" | "delete" | "modify"
        description: TEXT,
        reason: TEXT,
        impact: TEXT, // 对故事的影响
        approved: BOOLEAN
      }
    ]
  
  createdAt: DATETIME,
  updatedAt: DATETIME
}
```

### 2.4 模块3：载体适配

**表：mediumAdaptation**

```javascript
{
  id: TEXT PRIMARY KEY,
  adaptationStrategyId: TEXT FOREIGN KEY,
  
  // 视觉化清单
  visualElements: JSON,
    [
      {
        id: TEXT,
        description: TEXT,
        category: TEXT, // "exaggeration" | "creature" | "magic" | "abstract" | "scope"
        sceneReference: INTEGER, // 关联的场景编号
        priority: TEXT, // "must" | "high" | "medium" | "low"
        productionDifficulty: INTEGER, // 1-5
        artDirection: TEXT,
        estimatedBudget: INTEGER
      }
    ]
  
  // 美术风格
  selectedArtStyle: JSON,
    {
      technicalApproach: TEXT, // "2D" | "3D" | "hybrid"
      aestheticStyle: TEXT, // "cyberpunk" | "watercolor" | "healing" | "dark" | "luxurious" | "minimalist"
      expressionMethod: TEXT, // "realistic" | "comic" | "cartoon" | "abstract"
      colorTone: JSON, // { primary, secondary, accent }
      lineStyle: TEXT, // "fine" | "rough" | "simple" | "complex"
      motionStyle: TEXT, // "smooth" | "stiff" | "exaggerated" | "realistic" | "dreamlike"
      
      compatibilityScore: REAL, // 与故事的契合度(0-1)
      productionComplexity: INTEGER, // 1-5
      budget: TEXT, // "low" | "medium" | "high"
      referenceLinks: ARRAY // 参考案例链接
    }
  
  // 参考图库
  styleReferences: JSON,
    [
      {
        id: TEXT,
        type: TEXT, // "image" | "video" | "animation"
        url: TEXT,
        description: TEXT,
        applicableAreas: ARRAY // 适用的设计领域
      }
    ]
  
  // 高光场景强化
  highlightScenes: JSON,
    [
      {
        sceneNumber: INTEGER,
        originalDescription: TEXT,
        enhancementStrategy: TEXT, // 如何在动画中升级
        visualEffects: ARRAY,
        cameraLanguage: ARRAY, // 镜头语言建议
        soundDesign: TEXT
      }
    ]
  
  createdAt: DATETIME,
  updatedAt: DATETIME
}
```

### 2.5 模块4：世界观确立

**表：worldbuildingDefinition**

```javascript
{
  id: TEXT PRIMARY KEY,
  adaptationStrategyId: TEXT FOREIGN KEY,
  
  // 规则库
  rules: JSON,
    [
      {
        id: TEXT,
        category: TEXT, // "physics" | "magic" | "social" | "history"
        description: TEXT,
        importance: TEXT, // "must" | "secondary" | "background"
        displayMethod: TEXT, // "dialogue" | "visual" | "voiceover" | "implication"
        productionDifficulty: INTEGER,
        
        // 冲突检测
        potentialConflicts: ARRAY,
        resolvedStatus: TEXT // "no_conflict" | "resolved" | "intentional"
      }
    ]
  
  // 地理与地点
  locations: JSON,
    [
      {
        id: TEXT,
        name: TEXT,
        type: TEXT, // "city" | "building" | "landmark" | "natural"
        description: TEXT,
        importance: TEXT,
        visualStyle: TEXT,
        scenes: ARRAY // 涉及的场景编号
      }
    ]
  
  locationMap: JSON, // 地理位置关系
    {
      mapImagePath: TEXT,
      travelRoutes: ARRAY, // 角色的移动轨迹
      distances: JSON // 地点之间的距离关系
    }
  
  // 时间线与历史
  timeline: JSON,
    {
      currentTimePoint: TEXT, // 故事现在的时间点
      pastEvents: ARRAY, // 过去发生的关键历史事件
      futureProjection: ARRAY, // 可能的未来走向
      
      events: [
        {
          timePoint: TEXT,
          description: TEXT,
          impact: TEXT, // 对当前故事的影响
          needsFlashback: BOOLEAN
        }
      ]
    }
  
  // 势力/阶级结构
  factionStructure: JSON,
    {
      structureType: TEXT, // "power_hierarchy" | "faction_alliance" | "class_system"
      structure: ARRAY, // 树形结构或图结构
      relationships: ARRAY, // 势力间的关系
      conflictPoints: ARRAY // 潜在的冲突点
    }
  
  // 世界观展现策略
  presentationStrategy: JSON,
    {
      firstEpisodeExposition: TEXT, // 第一集如何建立世界观
      visualIndicators: ARRAY, // 哪些视觉元素能直观传达世界观
      characterExposure: TEXT, // 通过哪个角色的视角讲解
      pacing: TEXT // 建立世界观的节奏
    }
  
  createdAt: DATETIME,
  updatedAt: DATETIME
}
```

### 2.6 模块5：动画风格定位

**表：animationStyleDefinition**

```javascript
{
  id: TEXT PRIMARY KEY,
  adaptationStrategyId: TEXT FOREIGN KEY,
  
  // 多维度风格定义
  styleDimensions: JSON,
    {
      technical: TEXT, // "2D" | "3D" | "hybrid" | "hand-drawn" | "CG"
      aesthetic: TEXT, // "cyberpunk" | "watercolor" | "healing" | "dark" | "luxurious" | "minimalist"
      expression: TEXT, // "realistic" | "comic" | "cartoon" | "abstract" | "expressionism"
      colorTone: TEXT, // "cold" | "warm" | "high_contrast" | "soft" | "monochrome"
      lineStyle: TEXT, // "fine" | "rough" | "simple" | "complex" | "flowing"
      motionStyle: TEXT // "smooth" | "stiff" | "exaggerated" | "realistic" | "dreamlike"
    }
  
  // 风格匹配矩阵
  styleProposals: JSON,
    [
      {
        proposalId: INTEGER,
        name: TEXT,
        description: TEXT,
        dimensions: JSON, // 与 styleDimensions 相同的结构
        
        // 评估指标
        themeAlignment: REAL, // 0-1，与故事主题的契合度
        audienceAlignment: REAL, // 0-1，与目标观众的契合度
        productionComplexity: INTEGER, // 1-5
        estimatedBudget: TEXT,
        timelineRequirement: TEXT,
        
        // 参考案例
        referenceWorks: ARRAY,
        
        userSelected: BOOLEAN
      }
    ]
  
  // 详细的视觉参考
  colorPalette: JSON,
    {
      primary: ARRAY, // RGB
      secondary: ARRAY,
      accent: ARRAY,
      reference_images: ARRAY
    }
  
  typographyStyle: TEXT, // 字体风格描述
  
  soundDesignDirection: TEXT, // 音效方向
  musicGenre: ARRAY, // 音乐类型建议
  
  // 风格一致性清单
  consistencyChecklist: JSON,
    [
      {
        element: TEXT, // "character_design" | "background" | "effects" | "cinematography"
        requirementDescription: TEXT,
        verificationMethod: TEXT,
        status: TEXT // "pending" | "verified" | "warning"
      }
    ]
  
  // 风格演变（如果有）
  styleEvolution: JSON,
    {
      hasEvolution: BOOLEAN,
      evolutionPoints: ARRAY,
      [
        {
          timePoint: TEXT, // 故事进度
          fromStyle: TEXT,
          toStyle: TEXT,
          transitionMethod: TEXT, // "gradual" | "sudden" | "episodic"
          reason: TEXT
        }
      ]
    }
  
  createdAt: DATETIME,
  updatedAt: DATETIME
}
```

### 2.7 模块6：主线与支线管理

**表：plotStructureDefinition**

```javascript
{
  id: TEXT PRIMARY KEY,
  adaptationStrategyId: TEXT FOREIGN KEY,
  
  // 主线定义
  mainline: JSON,
    {
      oneSentencePitch: TEXT, // 一句话梗概
      
      characterGoal: JSON,
        {
          initial: TEXT, // 主角起始目标
          final: TEXT, // 主角最终目标
          evolution: ARRAY // 目标如何演变
        }
      
      coreConflict: JSON,
        {
          externalConflict: TEXT, // 外部对抗是什么
          internalConflict: TEXT, // 内部对抗是什么
          thematicConflict: TEXT // 主题层面的矛盾
        }
      
      growthArc: JSON,
        {
          initialState: TEXT, // 起始心态/性格
          finalState: TEXT, // 结束心态/性格
          keyTurningPoints: ARRAY, // 关键转折
          transformationMechanism: TEXT // 如何被改变的
        }
      
      screenTime: INTEGER, // 预计屏幕时间
      priority: TEXT // "critical" | "essential" | "important"
    }
  
  // 支线清单
  subplots: JSON,
    [
      {
        id: TEXT,
        name: TEXT,
        relatedCharacter: TEXT, // 关联的角色
        description: TEXT,
        
        importance: TEXT, // "must_keep" | "important" | "optional"
        relationToMainline: TEXT, // "drives" | "character_building" | "world_detail" | "pure_enrichment"
        estimatedScreenTime: INTEGER,
        estimatedEpisodes: REAL,
        
        // 容量决策
        status: TEXT, // "keep" | "delete" | "merge" | "compress"
        deleteReason: TEXT,
        mergeTo: TEXT, // 如果合并，合并到哪个支线
        impactIfDeleted: JSON,
          {
            impactOnMainline: REAL, // 0-1
            impactOnCharacter: REAL,
            lostExperience: ARRAY // 失去的观众体验类型
          }
        
        userDecision: TEXT,
        userReasoning: TEXT
      }
    ]
  
  // 主支线交织
  interweaving: JSON,
    {
      visualizationData: JSON, // 用于前端可视化
        [
          {
            timePoint: INTEGER,
            mainlineEvent: TEXT,
            subplotEvents: ARRAY,
            interactionPoints: ARRAY // 交织点
          }
        ],
      
      parallelPlots: ARRAY, // 哪些支线可以并行处理
      sequentialConstraints: ARRAY, // 哪些支线必须串行
      overlapWarnings: ARRAY // 重复或冗余的地方
    }
  
  // 支线融合方案
  mergingProposals: JSON,
    [
      {
        proposalId: INTEGER,
        description: TEXT,
        mergedSubplots: ARRAY,
        resultingPlot: TEXT,
        benefits: TEXT,
        risks: TEXT,
        userApproved: BOOLEAN
      }
    ]
  
  createdAt: DATETIME,
  updatedAt: DATETIME
}
```

### 2.8 模块7：主题与内核

**表：themeAndCore**

```javascript
{
  id: TEXT PRIMARY KEY,
  adaptationStrategyId: TEXT FOREIGN KEY,
  
  // 核心主题
  coreTheme: TEXT, // 故事的核心主题
  themeDescription: TEXT, // 详细描述
  
  // 主题与内容的映射
  themeToContent: JSON,
    [
      {
        contentType: TEXT, // "scene" | "dialogue" | "action" | "character_moment"
        sceneNumber: INTEGER,
        description: TEXT,
        howItExpresses: TEXT, // 如何体现主题
        importance: TEXT, // 对主题表现的重要度
        retentionDecision: TEXT // "keep" | "delete" | "enhance"
      }
    ]
  
  // 主题离散检测
  themeCoherence: JSON,
    {
      coherenceScore: REAL, // 0-1，主题的凝聚度
      fragmentedElements: ARRAY, // 偏离主题的情节
      recommendations: ARRAY // 加强主题的建议
    }
  
  // 价值观体系
  valueSystem: JSON,
    {
      coreValues: ARRAY, // 故事传达的核心价值观
      valueConflicts: ARRAY, // 不同价值观的冲突
      messageAfterAdaptation: TEXT // 改编后传达的信息
    }
  
  // 伦理评估
  ethicsAssessment: JSON,
    {
      reviewDate: DATETIME,
      reviewedBy: TEXT,
      
      potentialIssues: ARRAY,
        [
          {
            issue: TEXT,
            severity: TEXT, // "low" | "medium" | "high"
            scenes: ARRAY,
            recommendations: TEXT
          }
        ],
      
      targetAudienceFit: TEXT, // 是否适合目标观众
      potentialControversies: ARRAY,
      mitigationStrategies: ARRAY
    }
  
  createdAt: DATETIME,
  updatedAt: DATETIME
}
```

### 2.9 改编决策日志

**表：adaptationDecisionLog**

```javascript
{
  id: TEXT PRIMARY KEY,
  adaptationStrategyId: TEXT FOREIGN KEY,
  
  module: INTEGER, // 1-7
  moduleTitle: TEXT,
  
  decisionPoint: TEXT, // 决策的具体内容
  aiSuggestion: TEXT, // AI的建议
  userDecision: TEXT, // 用户的最终决定
  userReasoning: TEXT, // 用户的理由
  
  impactLevel: TEXT, // "high" | "medium" | "low"
  impactDescription: TEXT,
  
  alternativeOptions: JSON, // 其他选项
  
  createdAt: DATETIME,
  decidedAt: DATETIME,
  decidedBy: TEXT
}
```

---

## 3. API 接口设计

### 3.1 改编策略主接口

```
POST   /api/novels/:novelId/adaptation
GET    /api/novels/:novelId/adaptation
PUT    /api/novels/:novelId/adaptation
DELETE /api/novels/:novelId/adaptation
```

### 3.2 各模块API

```
# 模块1：容量规划
POST   /api/novels/:novelId/adaptation/capacity/plan
GET    /api/novels/:novelId/adaptation/capacity/chapters
PUT    /api/novels/:novelId/adaptation/capacity/chapters/:chapterId
POST   /api/novels/:novelId/adaptation/capacity/analysis

# 模块2：叙事重构
POST   /api/novels/:novelId/adaptation/narrative/pov
POST   /api/novels/:novelId/adaptation/narrative/pacing-curve
POST   /api/novels/:novelId/adaptation/narrative/opening-suggestions
POST   /api/novels/:novelId/adaptation/narrative/monologue-transform
POST   /api/novels/:novelId/adaptation/narrative/plot-adjustments

# 模块3：载体适配
GET    /api/novels/:novelId/adaptation/medium/visual-elements
POST   /api/novels/:novelId/adaptation/medium/visual-elements
POST   /api/novels/:novelId/adaptation/medium/style-match
POST   /api/novels/:novelId/adaptation/medium/highlight-scenes

# 模块4：世界观
POST   /api/novels/:novelId/adaptation/worldbuilding/rules
GET    /api/novels/:novelId/adaptation/worldbuilding/rules
POST   /api/novels/:novelId/adaptation/worldbuilding/locations
POST   /api/novels/:novelId/adaptation/worldbuilding/timeline
POST   /api/novels/:novelId/adaptation/worldbuilding/factions

# 模块5：风格
POST   /api/novels/:novelId/adaptation/style/dimensions
POST   /api/novels/:novelId/adaptation/style/proposals
GET    /api/novels/:novelId/adaptation/style/selected
POST   /api/novels/:novelId/adaptation/style/consistency-check

# 模块6：主支线
POST   /api/novels/:novelId/adaptation/plot/mainline
POST   /api/novels/:novelId/adaptation/plot/subplots
GET    /api/novels/:novelId/adaptation/plot/interweaving
POST   /api/novels/:novelId/adaptation/plot/merge-proposals

# 模块7：主题
POST   /api/novels/:novelId/adaptation/theme/define
POST   /api/novels/:novelId/adaptation/theme/mapping
POST   /api/novels/:novelId/adaptation/theme/ethics-review

# 导出
POST   /api/novels/:novelId/adaptation/export-strategy
GET    /api/novels/:novelId/adaptation/export-download
```

---

## 4. 资产输出格式

### 4.1 改编战略文档结构 (JSON)

```javascript
{
  metadata: {
    projectName: TEXT,
    originalWork: TEXT,
    adaptationType: TEXT, // "movie" | "series" | etc
    createdAt: DATETIME,
    createdBy: TEXT,
    version: TEXT
  },
  
  sections: {
    partOne_basicInfo: { ... },
    partTwo_worldbuilding: { ... },
    partThree_animationStyle: { ... },
    partFour_storyStructure: { ... },
    partFive_themeAndValues: { ... },
    partSix_decisionLog: { ... },
    partSeven_executionChecklist: { ... }
  },
  
  assets: {
    characterRefs: ARRAY, // 指向第一步的角色数据
    sceneRefs: ARRAY, // 关键场景
    visualRefs: ARRAY, // 视觉参考
    styleGuidelines: OBJECT,
    worldbuildingData: OBJECT
  }
}
```

### 4.2 可导出格式
- JSON (用于程序处理)
- PDF (用于演示和存档)
- HTML (用于在线查看)
- Word (用于编辑)

---

## 5. 数据流与资产继承

```
第一步生成:
├── novelAnalysis
│   ├── characters
│   ├── keyScenes
│   ├── adaptedScript
│   └── summary

    ↓ (作为输入)

第二步改编策略:
├── adaptationStrategy
│   ├── selectedChapters (过滤和重组)
│   ├── mainline & subplots (从adaptedScript提取)
│   ├── worldbuildingDefinition (整合来自第一步的世界观)
│   ├── animationStyle (新生成)
│   └── 其他决策数据

    ↓ (作为输出资产)

第三步脚本与剧本:
├── usesAdaptationStrategy
│   ├── 按照mainline制作剧本结构
│   ├── 按照subplots安排故事线
│   ├── 按照animationStyle指导视觉表现
│   └── 按照worldbuildingDefinition构建场景

资产的关键链路:
adaptationStrategy.id → episode.adaptationStrategyId → scene.adaptationStrategyId
```

---

## 6. 实现优先级

1. **Phase 2.1 - 数据模型 (这个文档)**
   - ✅ 所有表结构定义
   - ✅ 字段说明和关系

2. **Phase 2.2 - 后端API**
   - 实现7个模块的CRUD操作
   - 实现AI辅助分析接口
   - 实现资产导出接口

3. **Phase 2.3 - 前端交互**
   - project-adaptation.html 7个模块UI
   - 各模块间的数据联动
   - 实时预览和建议

4. **Phase 2.4 - 资产输出**
   - 策略文档生成
   - PDF导出
   - 验证资产可被第三步使用

---

## 7. 关键设计原则

1. **模块独立，整体联动**
   - 每个模块可独立完成，但数据相互关联
   - 修改某个模块的决策会影响其他模块

2. **保持第一步的数据完整**
   - 不修改分析结果，只在此基础上进行改编决策
   - 形成"改编轨迹"，可回溯和对比

3. **AI辅助，人类决策**
   - AI提供建议，用户做最终决定
   - 记录所有决策和理由，形成"改编日志"

4. **资产清晰继承**
   - 每个决策都对应到后续步骤的需求
   - 导出的资产包含所有必要的元信息


