/**
 * 改编策略资产导出器
 * 负责生成可被后续步骤使用的资产
 * 核心职责：资产完整性 + 格式规范 + 可追溯性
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

class AdaptationAssetExporter {
  /**
   * 生成完整的改编战略资产包
   * 这个包将被第三步及后续步骤使用
   */
  static generateAssetPackage(novelId) {
    console.log(`📦 为小说 ${novelId} 生成改编战略资产包...`);

    try {
      const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
      if (!strategy) {
        throw new Error('未找到改编策略');
      }

      const novel = NovelDAO.findById(novelId);
      if (!novel) {
        throw new Error('未找到小说');
      }

      // 获取所有模块数据
      const modules = {
        capacity: CapacityPlanningDAO.findByStrategyId(strategy.id),
        narrative: NarrativeRestructuringDAO.findByStrategyId(strategy.id),
        medium: MediumAdaptationDAO.findByStrategyId(strategy.id),
        worldbuilding: WorldbuildingDefinitionDAO.findByStrategyId(strategy.id),
        style: AnimationStyleDefinitionDAO.findByStrategyId(strategy.id),
        plot: PlotStructureDefinitionDAO.findByStrategyId(strategy.id),
        theme: ThemeAndCoreDAO.findByStrategyId(strategy.id)
      };

      // 构建资产包
      const assetPackage = {
        // ============ 元数据 ============
        metadata: {
          id: strategy.id,
          novelId: novelId,
          projectName: novel.title,
          createdAt: strategy.created_at,
          updatedAt: strategy.updated_at,
          createdBy: strategy.created_by,
          status: strategy.status,
          
          // 完整性检查
          completionStatus: {
            module1_capacity: strategy.module1_capacity_completed === 1,
            module2_narrative: strategy.module2_narrative_completed === 1,
            module3_medium: strategy.module3_medium_completed === 1,
            module4_worldbuilding: strategy.module4_worldbuilding_completed === 1,
            module5_style: strategy.module5_style_completed === 1,
            module6_plot: strategy.module6_plot_completed === 1,
            module7_theme: strategy.module7_theme_completed === 1
          },
          isComplete: (
            strategy.module1_capacity_completed === 1 &&
            strategy.module2_narrative_completed === 1 &&
            strategy.module3_medium_completed === 1 &&
            strategy.module4_worldbuilding_completed === 1 &&
            strategy.module5_style_completed === 1 &&
            strategy.module6_plot_completed === 1 &&
            strategy.module7_theme_completed === 1
          )
        },

        // ============ 关键决策摘要 ============
        decisionSummary: {
          mediumType: strategy.medium_type, // 动画载体
          targetAudience: strategy.target_audience, // 目标观众
          
          // 容量决策
          capacity: {
            medium: strategy.medium_type,
            selectedChapters: this._parseJSON(modules.capacity?.selectedChapters, []),
            usedScreenTime: modules.capacity?.used_screen_time,
            remainingScreenTime: modules.capacity?.remaining_screen_time,
            utilizationRate: modules.capacity?.utilization_rate
          },

          // 叙事决策
          narrative: {
            mainPOV: modules.narrative?.main_pov,
            openingStrategy: this._parseJSON(modules.narrative?.opening_strategy, {}),
            pacingStyle: '待生成'
          },

          // 风格决策
          animationStyle: {
            technical: this._parseJSON(modules.style?.style_dimensions, {})?.technical,
            aesthetic: this._parseJSON(modules.style?.style_dimensions, {})?.aesthetic,
            colorTone: this._parseJSON(modules.style?.color_palette, {})
          },

          // 情节决策
          plot: {
            mainlineGoal: this._parseJSON(modules.plot?.mainline, {})?.characterGoal || null,
            subplotCount: (this._parseJSON(modules.plot?.subplots, []) || []).length
          },

          // 主题决策
          theme: {
            coreTheme: modules.theme?.core_theme,
            ethicsStatus: '待评估'
          }
        },

        // ============ 详细数据（供后续步骤使用） ============
        detailedData: {
          worldbuilding: {
            rules: this._parseJSON(modules.worldbuilding?.rules, []),
            locations: this._parseJSON(modules.worldbuilding?.locations, []),
            timeline: this._parseJSON(modules.worldbuilding?.timeline, {}),
            factionStructure: this._parseJSON(modules.worldbuilding?.faction_structure, {}),
            presentationStrategy: this._parseJSON(modules.worldbuilding?.presentation_strategy, {})
          },

          animationStyle: {
            styleDimensions: this._parseJSON(modules.style?.style_dimensions, {}),
            styleProposals: this._parseJSON(modules.style?.style_proposals, []),
            colorPalette: this._parseJSON(modules.style?.color_palette, {}),
            soundDesignDirection: modules.style?.sound_design_direction,
            musicGenre: this._parseJSON(modules.style?.music_genre, [])
          },

          plotStructure: {
            mainline: this._parseJSON(modules.plot?.mainline, {}),
            subplots: this._parseJSON(modules.plot?.subplots, []),
            interweaving: this._parseJSON(modules.plot?.interweaving, {})
          },

          theme: {
            coreTheme: modules.theme?.core_theme,
            themeDescription: modules.theme?.theme_description,
            themeToContent: this._parseJSON(modules.theme?.theme_to_content, []),
            valueSystem: this._parseJSON(modules.theme?.value_system, {}),
            ethicsAssessment: this._parseJSON(modules.theme?.ethics_assessment, {})
          }
        },

        // ============ 后续步骤的输入规范 ============
        inputForNextPhases: {
          // 第三步（剧本与分镜）需要的信息
          forPhase3_scriptAndStoryboard: {
            structureGuideline: this._generatePhase3Inputs(modules),
            requirements: [
              `按照主线情节结构编写剧本`,
              `遵守 ${strategy.medium_type} 的容量限制`,
              `使用 ${modules.narrative?.main_pov} 作为主视角`,
              `应用 ${this._parseJSON(modules.style?.style_dimensions, {})?.aesthetic} 风格指导`
            ],
            assets: {
              mainlineRef: modules.plot?.mainline,
              styleGuidance: modules.style?.style_dimensions,
              worldbuildingData: modules.worldbuilding?.rules
            }
          },

          // 第四步（视觉设计）需要的信息
          forPhase4_visualDesign: {
            requirements: [
              `应用 ${this._parseJSON(modules.style?.style_dimensions, {})?.technical} 技术方案`,
              `使用推荐的美术风格`,
              `遵守色彩基调: ${this._parseJSON(modules.style?.color_palette, {})?.primary}`
            ],
            assets: {
              styleProposals: modules.style?.style_proposals,
              colorPalette: modules.style?.color_palette,
              visualElements: modules.medium?.visual_elements
            }
          },

          // 第五步（动画生成）需要的信息
          forPhase5_animation: {
            requirements: [
              `使用 ${this._parseJSON(modules.style?.style_dimensions, {})?.motionStyle} 运动风格`,
              `应用 ${modules.style?.sound_design_direction} 音效方向`,
              `遵守分镜头和剧本的设计`
            ],
            assets: {
              styleGuidance: modules.style?.style_dimensions,
              highlightScenes: modules.medium?.highlight_scenes
            }
          }
        },

      // ============ 决策追踪 ============
      decisionLog: AdaptationDecisionLogDAO.findByStrategyId(strategy.id),

      // ============ 验证和健康检查 ============
      validation: this._performValidation(strategy, modules)
    };

    return assetPackage;
  } catch (error) {
    console.error(`\u274c \u8d44\u4ea7\u5305\u751f\u6210\u5931\u8d25: ${error.message}`);
    // \u8fd4\u56de\u4e00\u4e2a\u7a7a\u7684\u4f46\u6709\u6548\u7684\u8d44\u4ea7\u5305\u7ed3\u6784
    return {
      metadata: { isComplete: false },
      decisionSummary: {},
      detailedData: {},
      inputForNextPhases: {},
      validation: {
        isValid: false,
        issueCount: 1,
        issues: [{ level: 'error', message: `\u8d44\u4ea7\u5305\u751f\u6210\u5931\u8d25: ${error.message}` }]
      }
    };
  }
}

  /**
   * 为第三步生成输入
   */
  static _generatePhase3Inputs(modules) {
    const plot = this._parseJSON(modules.plot?.mainline, {});
    const narrative = modules.narrative;

    return {
      oneSentencePitch: plot.oneSentencePitch || '待提取',
      mainlineGoal: plot.characterGoal,
      coreConflict: plot.coreConflict,
      growthArc: plot.growthArc,
      mainPOV: narrative?.main_pov,
      openingApproach: narrative?.opening_strategy
    };
  }

  /**
   * 执行数据验证
   */
  static _performValidation(strategy, modules) {
    const issues = [];

    // 检查必要字段
    if (!strategy.medium_type) {
      issues.push({ level: 'error', message: '未设置动画载体类型' });
    }
    if (!strategy.target_audience) {
      issues.push({ level: 'warning', message: '未设置目标观众' });
    }

    // 检查模块完整性
    const completedCount = [
      strategy.module1_capacity_completed,
      strategy.module2_narrative_completed,
      strategy.module3_medium_completed,
      strategy.module4_worldbuilding_completed,
      strategy.module5_style_completed,
      strategy.module6_plot_completed,
      strategy.module7_theme_completed
    ].filter(v => v === 1).length;

    if (completedCount < 7) {
      issues.push({
        level: 'warning',
        message: `仅完成了 ${completedCount}/7 个模块，建议完成所有模块`
      });
    }

    // 检查关键数据完整性
    const mainline = this._parseJSON(modules.plot?.mainline, {});
    if (!mainline.oneSentencePitch) {
      issues.push({ level: 'warning', message: '主线一句话梗概未设置' });
    }

    // 检查世界观完整性
    const worldbuildingRules = this._parseJSON(modules.worldbuilding?.rules, []);
    if (worldbuildingRules.length === 0) {
      issues.push({ level: 'warning', message: '世界观规则未设置' });
    }

    return {
      isValid: issues.filter(i => i.level === 'error').length === 0,
      issueCount: issues.length,
      issues: issues
    };
  }

  /**
   * 辅助函数：安全解析JSON
   */
  static _parseJSON(str, defaultValue = {}) {
    if (!str) return defaultValue;
    try {
      return JSON.parse(str);
    } catch (e) {
      console.warn('JSON解析失败:', e.message);
      return defaultValue;
    }
  }

  /**
   * 导出为JSON文档
   */
  static exportAsJSON(novelId) {
    const assetPackage = this.generateAssetPackage(novelId);
    return JSON.stringify(assetPackage, null, 2);
  }

  /**
   * 生成可读的摘要报告
   */
  static generateSummaryReport(novelId) {
    const assetPackage = this.generateAssetPackage(novelId);
    const meta = assetPackage.metadata;
    const decision = assetPackage.decisionSummary;

    let report = `
╔════════════════════════════════════════════╗
║        改编策略总结报告                     ║
╚════════════════════════════════════════════╝

📋 项目信息
├─ 项目名称: ${meta.projectName}
├─ 创建时间: ${meta.createdAt}
├─ 状态: ${meta.status}
└─ 完整性: ${meta.isComplete ? '✅ 完整' : '⚠️ 未完成'}

🎬 核心决策
├─ 动画载体: ${decision.mediumType}
├─ 目标观众: ${decision.targetAudience}
├─ 美术风格: ${decision.animationStyle.aesthetic}
└─ 主题: ${decision.theme.coreTheme}

📊 模块完成状态
├─ 容量规划: ${meta.completionStatus.module1_capacity ? '✅' : '❌'}
├─ 叙事重构: ${meta.completionStatus.module2_narrative ? '✅' : '❌'}
├─ 载体适配: ${meta.completionStatus.module3_medium ? '✅' : '❌'}
├─ 世界观: ${meta.completionStatus.module4_worldbuilding ? '✅' : '❌'}
├─ 风格: ${meta.completionStatus.module5_style ? '✅' : '❌'}
├─ 情节: ${meta.completionStatus.module6_plot ? '✅' : '❌'}
└─ 主题: ${meta.completionStatus.module7_theme ? '✅' : '❌'}

⚠️  验证结果
├─ 有效性: ${assetPackage.validation.isValid ? '✅ 有效' : '❌ 存在错误'}
├─ 问题数: ${assetPackage.validation.issueCount}
${assetPackage.validation.issues.length > 0 ? '└─ 问题:' : ''}
${assetPackage.validation.issues.map(i => `   ├─ [${i.level.toUpperCase()}] ${i.message}`).join('\n')}

🔗 资产完整性
├─ 世界观数据: ${Object.keys(assetPackage.detailedData.worldbuilding).length} 项
├─ 风格定义: ${Object.keys(assetPackage.detailedData.animationStyle).length} 项
├─ 情节结构: 主线 + ${assetPackage.detailedData.plotStructure.subplots.length} 支线
└─ 主题数据: ${Object.keys(assetPackage.detailedData.theme).length} 项

═════════════════════════════════════════════
`;

    return report;
  }
}

module.exports = AdaptationAssetExporter;
