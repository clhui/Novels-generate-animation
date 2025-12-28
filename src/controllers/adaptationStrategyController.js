/**
 * 改编策略控制器
 * 处理所有与IP改编策略相关的业务逻辑
 */

const { NovelDAO } = require('../db/dao');
const {
  AdaptationStrategyDAO,
  CapacityPlanningDAO,
  NarrativeRestructuringDAO,
  MediumAdaptationDAO,
  WorldbuildingDefinitionDAO,
  AnimationStyleDefinitionDAO,
  PlotStructureDefinitionDAO,
  ThemeAndCoreDAO,
  AdaptationDecisionLogDAO
} = require('../db/adaptationDAO');
const AdaptationAssetExporter = require('../utils/adaptationAssetExporter');

// ==================== 改编策略主接口 ====================

/**
 * 创建改编策略
 * POST /api/novels/:novelId/adaptation
 */
exports.createAdaptationStrategy = async (req, res) => {
  try {
    const { novelId } = req.params;
    const { mediumType, targetAudience, createdBy } = req.body;

    // 验证小说存在
    const novel = NovelDAO.findById(novelId);
    if (!novel) {
      return res.status(404).json({ message: '小说不存在' });
    }

    // 检查是否已存在改编策略
    let strategy = AdaptationStrategyDAO.findByNovelId(novelId);
    if (strategy) {
      return res.status(400).json({ message: '该小说已有改编策略，请使用更新接口' });
    }

    // 创建改编策略
    strategy = AdaptationStrategyDAO.create(novelId, {
      mediumType,
      targetAudience,
      createdBy
    });

    // 初始化各模块
    CapacityPlanningDAO.create(strategy.id, { mediumType });
    NarrativeRestructuringDAO.create(strategy.id);
    MediumAdaptationDAO.create(strategy.id);
    WorldbuildingDefinitionDAO.create(strategy.id);
    AnimationStyleDefinitionDAO.create(strategy.id);
    PlotStructureDefinitionDAO.create(strategy.id);
    ThemeAndCoreDAO.create(strategy.id);

    console.log(`✅ 为小说 ${novelId} 创建改编策略`);

    res.status(201).json({
      success: true,
      data: strategy,
      message: '改编策略创建成功'
    });

  } catch (error) {
    console.error('❌ 创建改编策略失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

/**
 * 获取改编策略
 * GET /api/novels/:novelId/adaptation
 */
exports.getAdaptationStrategy = async (req, res) => {
  try {
    const { novelId } = req.params;

    const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
    if (!strategy) {
      return res.status(404).json({ message: '未找到改编策略' });
    }

    // 加载所有模块数据
    const strategy_with_modules = {
      ...strategy,
      modules: {
        capacity: CapacityPlanningDAO.findByStrategyId(strategy.id),
        narrative: NarrativeRestructuringDAO.findByStrategyId(strategy.id),
        medium: MediumAdaptationDAO.findByStrategyId(strategy.id),
        worldbuilding: WorldbuildingDefinitionDAO.findByStrategyId(strategy.id),
        style: AnimationStyleDefinitionDAO.findByStrategyId(strategy.id),
        plot: PlotStructureDefinitionDAO.findByStrategyId(strategy.id),
        theme: ThemeAndCoreDAO.findByStrategyId(strategy.id)
      }
    };

    res.json(strategy_with_modules);

  } catch (error) {
    console.error('❌ 获取改编策略失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

/**
 * 更新改编策略
 * PUT /api/novels/:novelId/adaptation
 */
exports.updateAdaptationStrategy = async (req, res) => {
  try {
    const { novelId } = req.params;
    const { mediumType, targetAudience, status } = req.body;

    const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
    if (!strategy) {
      return res.status(404).json({ message: '未找到改编策略' });
    }

    const updated = AdaptationStrategyDAO.update(strategy.id, {
      mediumType,
      targetAudience,
      status
    });

    res.json({
      success: true,
      data: updated,
      message: '改编策略已更新'
    });

  } catch (error) {
    console.error('❌ 更新改编策略失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// ==================== 模块1：容量规划 ====================

/**
 * 更新容量规划
 * PUT /api/novels/:novelId/adaptation/capacity
 */
exports.updateCapacityPlanning = async (req, res) => {
  try {
    const { novelId } = req.params;
    const { capacity_planning, medium_type, target_audience } = req.body;

    const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
    if (!strategy) {
      return res.status(404).json({ message: '未找到改编策略' });
    }

    const capacity = CapacityPlanningDAO.findByStrategyId(strategy.id);

    // 接受前端的数据格式
    const updateData = {
      selectedChapters: capacity_planning?.selectedChapters || [],
      usedScreenTime: capacity_planning?.usedScreenTime || 0,
      remainingScreenTime: capacity_planning?.remainingScreenTime || 0,
      utilizationRate: capacity_planning?.utilizationRate || 0,
      estimatedDuration: capacity_planning?.estimated_duration || 0,
      notes: capacity_planning?.notes || ''
    };

    const updated = CapacityPlanningDAO.update(capacity.id, updateData);

    // 同时更新策略的基本信息
    if (medium_type || target_audience) {
      AdaptationStrategyDAO.update(strategy.id, {
        mediumType: medium_type,
        targetAudience: target_audience,
        module1_completed: true
      });
    } else {
      AdaptationStrategyDAO.update(strategy.id, { module1_completed: true });
    }

    res.json({
      success: true,
      data: updated,
      message: '容量规划已更新'
    });

  } catch (error) {
    console.error('❌ 更新容量规划失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// ==================== 模块2：叙事重构 ====================

/**
 * 更新叙事重构
 * PUT /api/novels/:novelId/adaptation/narrative
 */
exports.updateNarrativeRestructuring = async (req, res) => {
  try {
    const { novelId } = req.params;
    const { narrative_restructuring } = req.body;

    const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
    if (!strategy) {
      return res.status(404).json({ message: '未找到改编策略' });
    }

    const narrative = NarrativeRestructuringDAO.findByStrategyId(strategy.id);

    const updateData = {
      mainPOV: narrative_restructuring?.main_pov || '',
      otherPOVs: narrative_restructuring?.other_povs || [],
      pacingCurve: narrative_restructuring?.pacing_curve || '',
      openingStrategy: narrative_restructuring?.opening_strategy || '',
      monologueTransformations: narrative_restructuring?.monologue_transformations || '',
      plotAdjustments: narrative_restructuring?.plot_adjustments || ''
    };

    const updated = NarrativeRestructuringDAO.update(narrative.id, updateData);

    // 标记模块为完成
    AdaptationStrategyDAO.update(strategy.id, { module2_completed: true });

    res.json({
      success: true,
      data: updated,
      message: '叙事重构已更新'
    });

  } catch (error) {
    console.error('❌ 更新叙事重构失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// ==================== 模块3：载体适配 ====================

/**
 * 更新载体适配
 * PUT /api/novels/:novelId/adaptation/medium
 */
exports.updateMediumAdaptation = async (req, res) => {
  try {
    const { novelId } = req.params;
    const { medium_adaptation } = req.body;

    const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
    if (!strategy) {
      return res.status(404).json({ message: '未找到改编策略' });
    }

    const medium = MediumAdaptationDAO.findByStrategyId(strategy.id);

    const updateData = {
      visualElements: medium_adaptation?.visual_elements || [],
      selectedArtStyle: medium_adaptation?.selected_art_style || {},
      styleReferences: medium_adaptation?.style_references || [],
      highlightScenes: medium_adaptation?.highlight_scenes || []
    };

    const updated = MediumAdaptationDAO.update(medium.id, updateData);

    // 标记模块为完成
    AdaptationStrategyDAO.update(strategy.id, { module3_completed: true });

    res.json({
      success: true,
      data: updated,
      message: '载体适配已更新'
    });

  } catch (error) {
    console.error('❌ 更新载体适配失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// ==================== 模块4：世界观 ====================

/**
 * 更新世界观定义
 * PUT /api/novels/:novelId/adaptation/worldbuilding
 */
exports.updateWorldbuildingDefinition = async (req, res) => {
  try {
    const { novelId } = req.params;
    const { worldbuilding_definition } = req.body;

    const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
    if (!strategy) {
      return res.status(404).json({ message: '未找到改编策略' });
    }

    const worldbuilding = WorldbuildingDefinitionDAO.findByStrategyId(strategy.id);

    const updateData = {
      rules: worldbuilding_definition?.world_rules || '',
      locations: worldbuilding_definition?.locations || '',
      locationMap: worldbuilding_definition?.location_map || {},
      timeline: worldbuilding_definition?.timeline || '',
      factionStructure: worldbuilding_definition?.faction_structure || [],
      presentationStrategy: worldbuilding_definition?.presentation_strategy || ''
    };

    const updated = WorldbuildingDefinitionDAO.update(worldbuilding.id, updateData);

    // 标记模块为完成
    AdaptationStrategyDAO.update(strategy.id, { module4_completed: true });

    res.json({
      success: true,
      data: updated,
      message: '世界观已更新'
    });

  } catch (error) {
    console.error('❌ 更新世界观失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// ==================== 模块5：动画风格 ====================

/**
 * 更新动画风格定义
 * PUT /api/novels/:novelId/adaptation/style
 */
exports.updateAnimationStyleDefinition = async (req, res) => {
  try {
    const { novelId } = req.params;
    const { animation_style_definition } = req.body;

    const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
    if (!strategy) {
      return res.status(404).json({ message: '未找到改编策略' });
    }

    const style = AnimationStyleDefinitionDAO.findByStrategyId(strategy.id);

    const updateData = {
      styleDimensions: animation_style_definition?.style_dimensions || {},
      styleProposals: animation_style_definition?.style_proposals || [],
      colorPalette: animation_style_definition?.color_palette || {},
      typographyStyle: animation_style_definition?.typography_style || '',
      soundDesignDirection: animation_style_definition?.sound_design_direction || '',
      musicGenre: animation_style_definition?.music_genre || [],
      consistencyChecklist: animation_style_definition?.consistency_checklist || {},
      styleEvolution: animation_style_definition?.style_evolution || {}
    };

    const updated = AnimationStyleDefinitionDAO.update(style.id, updateData);

    // 标记模块为完成
    AdaptationStrategyDAO.update(strategy.id, { module5_completed: true });

    res.json({
      success: true,
      data: updated,
      message: '动画风格已更新'
    });

  } catch (error) {
    console.error('❌ 更新动画风格失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// ==================== 模块6：情节结构 ====================

/**
 * 更新情节结构定义
 * PUT /api/novels/:novelId/adaptation/plot
 */
exports.updatePlotStructureDefinition = async (req, res) => {
  try {
    const { novelId } = req.params;
    const { plot_structure_definition } = req.body;

    const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
    if (!strategy) {
      return res.status(404).json({ message: '未找到改编策略' });
    }

    const plot = PlotStructureDefinitionDAO.findByStrategyId(strategy.id);

    const updateData = {
      mainline: plot_structure_definition?.mainline || {},
      subplots: plot_structure_definition?.subplots || [],
      interweaving: plot_structure_definition?.interweaving_plan || '',
      mergingProposals: plot_structure_definition?.merging_proposals || []
    };

    const updated = PlotStructureDefinitionDAO.update(plot.id, updateData);

    // 标记模块为完成
    AdaptationStrategyDAO.update(strategy.id, { module6_completed: true });

    res.json({
      success: true,
      data: updated,
      message: '情节结构已更新'
    });

  } catch (error) {
    console.error('❌ 更新情节结构失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// ==================== 模块7：主题与内核 ====================

/**
 * 更新主题与内核
 * PUT /api/novels/:novelId/adaptation/theme
 */
exports.updateThemeAndCore = async (req, res) => {
  try {
    const { novelId } = req.params;
    const { theme_and_core } = req.body;

    const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
    if (!strategy) {
      return res.status(404).json({ message: '未找到改编策略' });
    }

    const theme = ThemeAndCoreDAO.findByStrategyId(strategy.id);

    const updateData = {
      coreTheme: theme_and_core?.core_theme || '',
      themeDescription: theme_and_core?.theme_description || '',
      themeToContent: theme_and_core?.theme_to_content || {},
      themeCoherence: theme_and_core?.theme_coherence || {},
      valueSystem: theme_and_core?.value_system || {},
      ethicsAssessment: theme_and_core?.ethics_assessment || {}
    };

    const updated = ThemeAndCoreDAO.update(theme.id, updateData);

    // 标记模块为完成
    AdaptationStrategyDAO.update(strategy.id, { module7_completed: true });

    res.json({
      success: true,
      data: updated,
      message: '主题与内核已更新'
    });

  } catch (error) {
    console.error('❌ 更新主题与内核失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// ==================== 决策日志 ====================

/**
 * 记录改编决策
 * POST /api/novels/:novelId/adaptation/decision-log
 */
exports.logAdaptationDecision = async (req, res) => {
  try {
    const { novelId } = req.params;
    const {
      module,
      moduleTitle,
      decisionPoint,
      aiSuggestion,
      userDecision,
      userReasoning,
      impactLevel,
      impactDescription,
      decidedBy
    } = req.body;

    const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
    if (!strategy) {
      return res.status(404).json({ message: '未找到改编策略' });
    }

    const log = AdaptationDecisionLogDAO.create(strategy.id, {
      module,
      moduleTitle,
      decisionPoint,
      aiSuggestion,
      userDecision,
      userReasoning,
      impactLevel,
      impactDescription,
      decidedBy
    });

    res.status(201).json({
      success: true,
      data: log,
      message: '决策已记录'
    });

  } catch (error) {
    console.error('❌ 记录决策失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

/**
 * 获取决策日志
 * GET /api/novels/:novelId/adaptation/decision-log
 */
exports.getAdaptationDecisionLog = async (req, res) => {
  try {
    const { novelId } = req.params;

    const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
    if (!strategy) {
      return res.status(404).json({ message: '未找到改编策略' });
    }

    const logs = AdaptationDecisionLogDAO.findByStrategyId(strategy.id);

    res.json({
      success: true,
      data: logs,
      count: logs.length
    });

  } catch (error) {
    console.error('❌ 获取决策日志失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

/**
 * 导出改编战略文档
 * POST /api/novels/:novelId/adaptation/export
 */
exports.exportAdaptationStrategy = async (req, res) => {
  try {
    const { novelId } = req.params;
    const { format = 'json' } = req.body; // json | summary

    const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
    if (!strategy) {
      return res.status(404).json({ message: '未找到改编策略' });
    }

    if (format === 'summary') {
      // 生成摘要报告
      const report = AdaptationAssetExporter.generateSummaryReport(novelId);
      res.json({
        success: true,
        format: 'summary',
        data: report
      });
    } else if (format === 'json') {
      // 生成完整资产包
      const assetPackage = AdaptationAssetExporter.generateAssetPackage(novelId);
      res.json({
        success: true,
        format: 'json',
        data: assetPackage
      });
    } else if (format === 'validation') {
      // 验证资产完整性
      const assetPackage = AdaptationAssetExporter.generateAssetPackage(novelId);
      res.json({
        success: true,
        format: 'validation',
        data: assetPackage.validation
      });
    } else {
      res.status(400).json({
        message: `不支持的格式: ${format}。支持的格式: json, summary, validation`
      });
    }

  } catch (error) {
    console.error('❌ 导出改编战略失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

/**
 * 验证改编策略资产完整性
 * GET /api/novels/:novelId/adaptation/validate
 */
exports.validateAdaptationStrategy = async (req, res) => {
  try {
    const { novelId } = req.params;

    const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
    if (!strategy) {
      return res.status(404).json({ message: '未找到改编策略' });
    }

    const assetPackage = AdaptationAssetExporter.generateAssetPackage(novelId);
    const validation = assetPackage.validation;

    res.json({
      success: true,
      isValid: validation.isValid,
      issueCount: validation.issueCount,
      issues: validation.issues,
      completionStatus: assetPackage.metadata.completionStatus
    });

  } catch (error) {
    console.error('❌ 验证改编策略失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

/**
 * 获取资产包用于下一步
 * GET /api/novels/:novelId/adaptation/asset-package
 */
exports.getAssetPackageForNextPhase = async (req, res) => {
  try {
    const { novelId } = req.params;
    const { phase } = req.query; // phase=3, 4, 5 等

    const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
    if (!strategy) {
      return res.status(404).json({ message: '未找到改编策略' });
    }

    const assetPackage = AdaptationAssetExporter.generateAssetPackage(novelId);

    // 根据phase返回相应的输入
    let phaseInput = {};
    if (phase === '3') {
      phaseInput = assetPackage.inputForNextPhases.forPhase3_scriptAndStoryboard;
    } else if (phase === '4') {
      phaseInput = assetPackage.inputForNextPhases.forPhase4_visualDesign;
    } else if (phase === '5') {
      phaseInput = assetPackage.inputForNextPhases.forPhase5_animation;
    } else {
      return res.status(400).json({ message: '无效的phase参数' });
    }

    res.json({
      success: true,
      phase: phase,
      assetPackage: phaseInput,
      validation: assetPackage.validation
    });

  } catch (error) {
    console.error('❌ 获取资产包失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// ==================== 旧的导出接口（保留兼容性）====================
