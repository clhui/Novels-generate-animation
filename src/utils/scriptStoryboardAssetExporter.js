/**
 * 剧本与分镜头资产导出器
 * 负责为第四步（视觉设计）生成标准化的资产包
 */

const ScriptStoryboardDAO = require('../db/scriptStoryboardDAO');
const { AdaptationStrategyDAO } = require('../db/adaptationDAO');
const { NovelDAO } = require('../db/dao');

class ScriptStoryboardAssetExporter {
  /**
   * 生成第三步的完整资产包
   * 提供给第四步（视觉设计）使用
   */
  static generateAssetPackage(novelId) {
    console.log(`📦 为小说 ${novelId} 生成第三步资产包...`);

    try {
      const scriptStoryboard = ScriptStoryboardDAO.findByNovelId(novelId);
      if (!scriptStoryboard) {
        throw new Error('未找到脚本分镜头数据');
      }

      const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
      if (!strategy) {
        throw new Error('未找到改编策略');
      }

      const novel = NovelDAO.findById(novelId);
      if (!novel) {
        throw new Error('未找到小说');
      }

      // 安全的JSON解析
      const parseJSON = (str, defaultValue = {}) => {
        if (!str) return defaultValue;
        try {
          return JSON.parse(str);
        } catch (e) {
          console.warn('JSON解析失败:', e.message);
          return defaultValue;
        }
      };

      // 构建资产包
      const assetPackage = {
        // ============ 元数据 ============
        metadata: {
          id: scriptStoryboard.id,
          novelId: novelId,
          projectName: novel.title,
          sourcePhase: 3,
          targetPhase: 4,
          createdAt: scriptStoryboard.created_at,
          updatedAt: scriptStoryboard.updated_at,
          createdBy: strategy.created_by,
          status: scriptStoryboard.status,
          isComplete: scriptStoryboard.completed === 1
        },

        // ============ 剧本与分镜数据 ============
        scriptAndStoryboardData: {
          // 剧本数据
          script: {
            content: parseJSON(scriptStoryboard.script_content, {}),
            outline: parseJSON(scriptStoryboard.script_content, {})?.outline || '',
            notes: parseJSON(scriptStoryboard.script_content, {})?.notes || ''
          },

          // 分镜头数据
          storyboard: {
            data: parseJSON(scriptStoryboard.storyboard_data, {}),
            sceneCount: parseJSON(scriptStoryboard.storyboard_data, {})?.sceneCount || 0,
            scenes: parseJSON(scriptStoryboard.storyboard_data, {})?.scenes || []
          },

          // 时间节奏
          timing: {
            pacingNotes: scriptStoryboard.pacing_notes || '',
            episodeSummaries: parseJSON(scriptStoryboard.episode_summaries, []),
            sceneBreakdown: parseJSON(scriptStoryboard.scene_breakdown, [])
          },

          // 视觉和声音指导
          guidance: {
            visualReferences: parseJSON(scriptStoryboard.visual_references, []),
            dialogueRequirements: parseJSON(scriptStoryboard.dialogue_requirements, {})
          }
        },

        // ============ 关键决策摘要 ============
        decisionSummary: {
          // 从改编策略继承的关键信息
          mediumType: strategy.medium_type,
          targetAudience: strategy.target_audience,

          // 脚本相关的决策
          scriptDecision: {
            outline: parseJSON(scriptStoryboard.script_content, {})?.outline || '未提供',
            totalScenes: parseJSON(scriptStoryboard.storyboard_data, {})?.sceneCount || 0,
            pacingStyle: scriptStoryboard.pacing_notes ? '自定义' : '待定'
          },

          // 分镜相关的决策
          storyboardDecision: {
            detailLevel: parseJSON(scriptStoryboard.storyboard_data, {})?.scenes?.length > 50 ? '详细' : '标准',
            hasVisualReferences: parseJSON(scriptStoryboard.visual_references, []).length > 0,
            dialogueAnnotated: !!scriptStoryboard.dialogue_requirements
          }
        },

        // ============ 后续步骤的输入规范 ============
        inputForNextPhases: {
          // 第四步（视觉设计）需要的信息
          forPhase4_visualDesign: {
            requirements: [
              '根据分镜头设计进行场景和角色的视觉设计',
              `遵守 ${strategy.medium_type} 的视觉规范`,
              '参考提供的视觉参考资料',
              `目标观众: ${strategy.target_audience}`
            ],
            inputs: {
              storyboardData: parseJSON(scriptStoryboard.storyboard_data, {}),
              sceneCount: parseJSON(scriptStoryboard.storyboard_data, {})?.sceneCount || 0,
              visualReferences: parseJSON(scriptStoryboard.visual_references, []),
              dialogueRequirements: parseJSON(scriptStoryboard.dialogue_requirements, {}),
              scriptContent: parseJSON(scriptStoryboard.script_content, {})
            }
          },

          // 第五步（动画生成）需要的信息
          forPhase5_animation: {
            requirements: [
              '按照分镜头和脚本进行动画制作',
              `应用 ${strategy.medium_type} 的动画规范`,
              '遵守时间节奏和场景转换要求',
              '实现所有对话和音效的同步'
            ],
            inputs: {
              scriptContent: parseJSON(scriptStoryboard.script_content, {}),
              storyboardData: parseJSON(scriptStoryboard.storyboard_data, {}),
              pacingNotes: scriptStoryboard.pacing_notes || '',
              dialogueGuide: parseJSON(scriptStoryboard.dialogue_requirements, {}),
              sceneBreakdown: parseJSON(scriptStoryboard.scene_breakdown, [])
            }
          }
        },

        // ============ 验证和完整性检查 ============
        validation: {
          isValid: this._validateAssetPackage(scriptStoryboard),
          completionStatus: {
            scriptContent: parseJSON(scriptStoryboard.script_content, {})?.content ? '✓ 已完成' : '⚠️ 未完成',
            storyboardData: parseJSON(scriptStoryboard.storyboard_data, {})?.scenes?.length > 0 ? '✓ 已完成' : '⚠️ 未完成',
            visualReferences: parseJSON(scriptStoryboard.visual_references, []).length > 0 ? '✓ 已完成' : '⚠️ 缺少参考',
            dialogueRequirements: parseJSON(scriptStoryboard.dialogue_requirements, {})?.characterGuide ? '✓ 已完成' : '⚠️ 未完成'
          },
          issues: this._validateAssetPackageDetailed(scriptStoryboard)
        }
      };

      console.log(`✅ 第三步资产包生成成功: ${assetPackage.metadata.id}`);
      return assetPackage;
    } catch (error) {
      console.error(`❌ 资产包生成失败: ${error.message}`);
      return {
        metadata: { isComplete: false },
        validation: { isValid: false, issues: [`生成失败: ${error.message}`] }
      };
    }
  }

  /**
   * 验证资产包的有效性
   */
  static _validateAssetPackage(scriptStoryboard) {
    const issues = this._validateAssetPackageDetailed(scriptStoryboard);
    return issues.length === 0 && scriptStoryboard.completed === 1;
  }

  /**
   * 详细验证资产包，返回问题列表
   */
  static _validateAssetPackageDetailed(scriptStoryboard) {
    const issues = [];

    // 验证脚本内容
    if (!scriptStoryboard.script_content || scriptStoryboard.script_content === '{}') {
      issues.push('❌ 脚本内容为空');
    }

    // 验证分镜头数据
    if (!scriptStoryboard.storyboard_data || scriptStoryboard.storyboard_data === '{}') {
      issues.push('❌ 分镜头数据为空');
    } else {
      try {
        const storyboardData = JSON.parse(scriptStoryboard.storyboard_data);
        if (!storyboardData.scenes || storyboardData.scenes.length === 0) {
          issues.push('⚠️ 分镜头列表为空');
        }
      } catch (e) {
        issues.push('❌ 分镜头数据格式错误');
      }
    }

    // 验证视觉参考
    if (!scriptStoryboard.visual_references || scriptStoryboard.visual_references === '[]') {
      issues.push('⚠️ 缺少视觉参考资料');
    }

    // 验证对话要求
    if (!scriptStoryboard.dialogue_requirements || scriptStoryboard.dialogue_requirements === '{}') {
      issues.push('⚠️ 缺少对话指导');
    }

    // 验证完成状态
    if (scriptStoryboard.completed !== 1) {
      issues.push('⚠️ 第三步尚未标记为完成');
    }

    return issues;
  }

  /**
   * 为第四步生成简化的输入包
   */
  static generatePhase4InputPackage(novelId) {
    const fullPackage = this.generateAssetPackage(novelId);

    return {
      metadata: fullPackage.metadata,
      storyboardInput: fullPackage.scriptAndStoryboardData.storyboard,
      scriptInput: fullPackage.scriptAndStoryboardData.script,
      timingInput: fullPackage.scriptAndStoryboardData.timing,
      guidanceInput: fullPackage.scriptAndStoryboardData.guidance,
      requirements: fullPackage.inputForNextPhases.forPhase4_visualDesign.requirements,
      issues: fullPackage.validation.issues
    };
  }

  /**
   * 为第五步生成简化的输入包
   */
  static generatePhase5InputPackage(novelId) {
    const fullPackage = this.generateAssetPackage(novelId);

    return {
      metadata: fullPackage.metadata,
      scriptForAnimation: fullPackage.scriptAndStoryboardData.script,
      storyboardForAnimation: fullPackage.scriptAndStoryboardData.storyboard,
      timingForAnimation: fullPackage.scriptAndStoryboardData.timing,
      guidanceForAnimation: fullPackage.scriptAndStoryboardData.guidance,
      requirements: fullPackage.inputForNextPhases.forPhase5_animation.requirements,
      issues: fullPackage.validation.issues
    };
  }
}

module.exports = ScriptStoryboardAssetExporter;
