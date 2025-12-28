const GlobalAssetDAO = require('../db/globalAssetDAO');
const { NovelDAO } = require('../db/dao');

/**
 * 全局资产服务
 * 负责跨步骤的资产管理、版本控制、依赖追踪
 */
class GlobalAssetService {
  /**
   * 提取并记录步骤的资产
   * @param {string} novelId - 小说ID
   * @param {number} stepNumber - 步骤号（1-7）
   * @param {Array} assets - 提取的资产列表
   * @param {object} options - 选项
   */
  static async recordStepAssets(novelId, stepNumber, assets, options = {}) {
    try {
      console.log(`📦 记录第${stepNumber}步的资产，共${assets.length}个`);

      const versionedAssets = [];

      for (const asset of assets) {
        try {
          // 为每个资产创建版本记录
          const version = GlobalAssetDAO.createAssetVersion(
            asset.id,
            novelId,
            stepNumber,
            {
              sourceType: options.sourceType || 'extracted',
              metadata: {
                originalName: asset.name,
                category: asset.category,
                prompt: asset.prompt,
                description: asset.description,
                ...options.metadata
              },
              createdBy: options.createdBy || 'system'
            }
          );

          versionedAssets.push({
            ...asset,
            version: version
          });

          console.log(`  ✅ 记录资产版本: ${asset.name} (v${version.versionNumber})`);
        } catch (err) {
          console.warn(`  ⚠️ 资产${asset.name}版本记录失败: ${err.message}`);
        }
      }

      return versionedAssets;
    } catch (error) {
      console.error('❌ 记录步骤资产失败:', error.message);
      throw error;
    }
  }

  /**
   * 推荐可用的资产
   * 基于资产类型、前置步骤、依赖关系等进行推荐
   */
  static getRecommendedAssets(novelId, stepNumber, criteria = {}) {
    try {
      console.log(`🎯 为第${stepNumber}步推荐资产`);

      // 获取所有前置步骤的资产
      const availableAssets = GlobalAssetDAO.getAvailableAssetsForStep(novelId, stepNumber);

      // 按条件筛选
      let recommended = availableAssets;

      // 按类别筛选
      if (criteria.category) {
        recommended = recommended.filter(a => a.category === criteria.category);
      }

      // 按生成步骤筛选（优先使用最接近的步骤生成的资产）
      if (criteria.preferredStep) {
        recommended.sort((a, b) => {
          const aDiff = Math.abs(a.generated_at_step - criteria.preferredStep);
          const bDiff = Math.abs(b.generated_at_step - criteria.preferredStep);
          return aDiff - bDiff;
        });
      } else {
        // 默认按最新的资产排序
        recommended.sort((a, b) => new Date(b.last_updated) - new Date(a.last_updated));
      }

      // 限制返回数量
      const limit = criteria.limit || 20;
      return recommended.slice(0, limit).map(asset => ({
        ...asset,
        confidence: this._calculateAssetRelevance(asset, stepNumber, criteria)
      }));
    } catch (error) {
      console.error('❌ 推荐资产失败:', error.message);
      throw error;
    }
  }

  /**
   * 用户手动选择资产
   */
  static selectAssetForStep(novelId, stepNumber, assetId, selectionData = {}) {
    try {
      console.log(`👤 用户为第${stepNumber}步选择资产: ${assetId}`);

      const selection = GlobalAssetDAO.recordAssetSelection(
        novelId,
        stepNumber,
        assetId,
        {
          ...selectionData,
          selectionType: 'manual',
          selectorType: 'user',
          confidenceScore: 1.0
        }
      );

      console.log(`✅ 资产选择已记录: ${selection.id}`);
      return selection;
    } catch (error) {
      console.error('❌ 资产选择失败:', error.message);
      throw error;
    }
  }

  /**
   * AI自动选择资产
   */
  static async autoSelectAssets(novelId, stepNumber, criteria = {}) {
    try {
      console.log(`🤖 AI为第${stepNumber}步自动选择资产`);

      const recommended = this.getRecommendedAssets(novelId, stepNumber, criteria);

      const selections = [];
      for (const asset of recommended) {
        // 只选择信心度高的资产
        if (asset.confidence >= 0.7) {
          const selection = GlobalAssetDAO.recordAssetSelection(
            novelId,
            stepNumber,
            asset.asset_id,
            {
              selectionType: 'auto',
              selectorType: 'ai',
              confidenceScore: asset.confidence,
              metadata: {
                selectedReason: '自动推荐',
                criteria: criteria
              }
            }
          );
          selections.push(selection);
          console.log(`  ✅ AI选择: ${asset.name} (信心度: ${asset.confidence.toFixed(2)})`);
        }
      }

      return selections;
    } catch (error) {
      console.error('❌ AI自动选择失败:', error.message);
      throw error;
    }
  }

  /**
   * 获取步骤的资产选择摘要
   */
  static getStepAssetSummary(novelId, stepNumber) {
    try {
      const selections = GlobalAssetDAO.getStepSelections(novelId, stepNumber);

      const summary = {
        stepNumber,
        totalSelections: selections.length,
        byType: {},
        byCategory: {},
        bySelector: {},
        selections: selections
      };

      // 分类统计
      for (const sel of selections) {
        // 按选择类型
        if (!summary.byType[sel.selectionType]) {
          summary.byType[sel.selectionType] = [];
        }
        summary.byType[sel.selectionType].push(sel);

        // 按资产类别
        if (!summary.byCategory[sel.assetCategory]) {
          summary.byCategory[sel.assetCategory] = [];
        }
        summary.byCategory[sel.assetCategory].push(sel);

        // 按选择器类型
        if (!summary.bySelectorType[sel.selectorType]) {
          summary.bySelectorType[sel.selectorType] = [];
        }
        summary.bySelectorType[sel.selectorType].push(sel);
      }

      return summary;
    } catch (error) {
      console.error('❌ 获取资产摘要失败:', error.message);
      throw error;
    }
  }

  /**
   * 记录资产之间的依赖关系
   * 用于追踪哪些资产相关、哪些资产互相依赖
   */
  static linkAssetDependency(novelId, sourceAssetId, targetAssetId, dependencyType = 'related') {
    try {
      console.log(`🔗 建立资产依赖: ${sourceAssetId} -> ${targetAssetId}`);

      const dependency = GlobalAssetDAO.createDependency(
        sourceAssetId,
        targetAssetId,
        dependencyType,
        novelId
      );

      return dependency;
    } catch (error) {
      console.error('❌ 建立依赖关系失败:', error.message);
      throw error;
    }
  }

  /**
   * 获取资产的完整依赖树
   */
  static getAssetDependencyTree(assetId, novelId, depth = 0, maxDepth = 3) {
    try {
      if (depth > maxDepth) {
        return null;
      }

      const dependencies = GlobalAssetDAO.getAssetDependencies(assetId, novelId);

      return {
        assetId,
        dependencies: dependencies.map(dep => ({
          ...dep,
          dependencyTree: this.getAssetDependencyTree(
            dep.dependency_asset_id,
            novelId,
            depth + 1,
            maxDepth
          )
        }))
      };
    } catch (error) {
      console.error('❌ 获取依赖树失败:', error.message);
      return null;
    }
  }

  /**
   * 获取资产的生命周期
   * 显示资产从生成到使用的完整过程
   */
  static getAssetLifecycle(assetId, novelId) {
    try {
      const chain = GlobalAssetDAO.getAssetChain(assetId, novelId);

      // 整理成不同阶段
      const lifecycle = {
        assetId,
        generations: [],
        usages: [],
        timeline: chain
      };

      for (const event of chain) {
        if (event.action === 'generated') {
          lifecycle.generations.push({
            stepNumber: event.step_number,
            versionNumber: event.version_number,
            timestamp: event.created_at
          });
        } else if (event.action === 'used') {
          lifecycle.usages.push({
            stepNumber: event.step_number,
            timestamp: event.created_at
          });
        }
      }

      return lifecycle;
    } catch (error) {
      console.error('❌ 获取资产生命周期失败:', error.message);
      throw error;
    }
  }

  /**
   * 计算资产的相关性评分
   * 用于推荐系统
   */
  static _calculateAssetRelevance(asset, currentStep, criteria = {}) {
    let score = 0.5; // 基础分

    // 按生成步骤的接近度加分
    if (asset.generated_at_step) {
      const stepDiff = currentStep - asset.generated_at_step;
      if (stepDiff >= 1 && stepDiff <= 2) {
        score += 0.3; // 前1-2步生成的资产，相关性高
      } else if (stepDiff > 2) {
        score -= (stepDiff - 2) * 0.05; // 差距越大，分数越低
      }
    }

    // 按类别匹配加分
    if (criteria.category && asset.category === criteria.category) {
      score += 0.2;
    }

    // 按新鲜度加分
    const ageInDays = (Date.now() - new Date(asset.last_updated)) / (1000 * 60 * 60 * 24);
    if (ageInDays < 1) {
      score += 0.1;
    }

    return Math.min(score, 1.0);
  }

  /**
   * 验证资产一致性
   * 检查某步骤使用的资产是否与前置步骤生成的资产一致
   */
  static validateAssetConsistency(novelId, stepNumber) {
    try {
      console.log(`✓ 验证第${stepNumber}步的资产一致性`);

      const selections = GlobalAssetDAO.getStepSelections(novelId, stepNumber);
      const validations = [];

      for (const selection of selections) {
        const asset = {
          id: selection.assetId,
          name: selection.assetName,
          category: selection.assetCategory
        };

        // 检查资产是否来自前置步骤
        const versions = GlobalAssetDAO.getAssetVersions(selection.assetId, novelId);
        const generatedVersion = versions.find(v => v.stepNumber < stepNumber);

        validations.push({
          asset,
          selection: selection.selectionType,
          isValid: !!generatedVersion,
          generatedAt: generatedVersion?.stepNumber,
          message: generatedVersion 
            ? `资产来自第${generatedVersion.stepNumber}步，版本${generatedVersion.versionNumber}`
            : '资产来源异常'
        });
      }

      const allValid = validations.every(v => v.isValid);
      console.log(`${allValid ? '✅' : '⚠️'} 资产一致性检查完成: ${validations.length}个资产`);

      return {
        stepNumber,
        allValid,
        validations,
        inconsistencies: validations.filter(v => !v.isValid)
      };
    } catch (error) {
      console.error('❌ 资产一致性验证失败:', error.message);
      throw error;
    }
  }

  /**
   * 获取小说的资产流转报告
   * 展示整个7步流程中的资产使用情况
   */
  static getAssetFlowReport(novelId) {
    try {
      const report = {
        novelId,
        steps: []
      };

      // 遍历7个步骤
      for (let step = 1; step <= 7; step++) {
        const summary = this.getStepAssetSummary(novelId, step);
        report.steps.push({
          stepNumber: step,
          assetCount: summary.totalSelections,
          bySelector: summary.bySelector,
          summary
        });
      }

      return report;
    } catch (error) {
      console.error('❌ 获取资产流转报告失败:', error.message);
      throw error;
    }
  }

  /**
   * 清理过期的资产版本
   */
  static cleanupAssetVersions(novelId) {
    try {
      console.log(`🧹 清理${novelId}的过期资产版本`);

      // 获取该小说的所有资产
      const allVersions = GlobalAssetDAO.getAssetsByStep(novelId, 7); // 假设最大步骤是7
      
      let cleanedCount = 0;
      const uniqueAssets = [...new Set(allVersions.map(v => v.asset_id))];

      for (const assetId of uniqueAssets) {
        const deletedCount = GlobalAssetDAO.cleanupOldVersions(assetId, 3); // 保留最新的3个版本
        cleanedCount += deletedCount;
      }

      console.log(`✅ 已清理${cleanedCount}个过期版本`);
      return cleanedCount;
    } catch (error) {
      console.error('❌ 清理版本失败:', error.message);
      throw error;
    }
  }
}

module.exports = GlobalAssetService;
