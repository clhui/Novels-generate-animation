const express = require('express');
const router = express.Router();
const GlobalAssetService = require('../utils/globalAssetService');
const GlobalAssetDAO = require('../db/globalAssetDAO');

/**
 * 全局资产管理API路由
 */

/**
 * GET /api/assets/available/:novelId/:stepNumber
 * 获取某步骤可用的资产列表
 */
router.get('/available/:novelId/:stepNumber', (req, res) => {
  try {
    const { novelId, stepNumber } = req.params;
    const assets = GlobalAssetDAO.getAvailableAssetsForStep(novelId, parseInt(stepNumber));

    res.json({
      success: true,
      data: assets,
      message: `成功获取第${stepNumber}步的可用资产${assets.length}个`
    });
  } catch (error) {
    console.error('❌ 获取可用资产失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/assets/recommended/:novelId/:stepNumber
 * 获取某步骤的推荐资产
 */
router.get('/recommended/:novelId/:stepNumber', (req, res) => {
  try {
    const { novelId, stepNumber } = req.params;
    const { category, limit } = req.query;

    const criteria = {
      category: category || null,
      limit: parseInt(limit) || 20
    };

    const recommended = GlobalAssetService.getRecommendedAssets(
      novelId,
      parseInt(stepNumber),
      criteria
    );

    res.json({
      success: true,
      data: recommended,
      message: `成功推荐${recommended.length}个资产`
    });
  } catch (error) {
    console.error('❌ 推荐资产失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/assets/select
 * 用户手动选择资产
 */
router.post('/select', (req, res) => {
  try {
    const { novelId, stepNumber, assetId, reason } = req.body;

    if (!novelId || !stepNumber || !assetId) {
      return res.status(400).json({
        success: false,
        message: '缺少必填参数: novelId, stepNumber, assetId'
      });
    }

    const selection = GlobalAssetService.selectAssetForStep(
      novelId,
      parseInt(stepNumber),
      assetId,
      { reason }
    );

    res.json({
      success: true,
      data: selection,
      message: '资产选择成功'
    });
  } catch (error) {
    console.error('❌ 资产选择失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/assets/auto-select
 * AI自动选择资产
 */
router.post('/auto-select', async (req, res) => {
  try {
    const { novelId, stepNumber, criteria } = req.body;

    if (!novelId || !stepNumber) {
      return res.status(400).json({
        success: false,
        message: '缺少必填参数: novelId, stepNumber'
      });
    }

    const selections = await GlobalAssetService.autoSelectAssets(
      novelId,
      parseInt(stepNumber),
      criteria || {}
    );

    res.json({
      success: true,
      data: selections,
      message: `AI自动选择${selections.length}个资产`
    });
  } catch (error) {
    console.error('❌ AI自动选择失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/assets/step-summary/:novelId/:stepNumber
 * 获取某步骤的资产选择摘要
 */
router.get('/step-summary/:novelId/:stepNumber', (req, res) => {
  try {
    const { novelId, stepNumber } = req.params;

    const summary = GlobalAssetService.getStepAssetSummary(
      novelId,
      parseInt(stepNumber)
    );

    res.json({
      success: true,
      data: summary,
      message: '步骤资产摘要获取成功'
    });
  } catch (error) {
    console.error('❌ 获取资产摘要失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/assets/lifecycle/:assetId/:novelId
 * 获取资产的生命周期
 */
router.get('/lifecycle/:assetId/:novelId', (req, res) => {
  try {
    const { assetId, novelId } = req.params;

    const lifecycle = GlobalAssetService.getAssetLifecycle(assetId, novelId);

    res.json({
      success: true,
      data: lifecycle,
      message: '资产生命周期获取成功'
    });
  } catch (error) {
    console.error('❌ 获取资产生命周期失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/assets/versions/:assetId/:novelId
 * 获取资产的所有版本
 */
router.get('/versions/:assetId/:novelId', (req, res) => {
  try {
    const { assetId, novelId } = req.params;

    const versions = GlobalAssetDAO.getAssetVersions(assetId, novelId);

    res.json({
      success: true,
      data: versions,
      message: `成功获取${versions.length}个版本`
    });
  } catch (error) {
    console.error('❌ 获取资产版本失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/assets/dependency
 * 创建资产依赖关系
 */
router.post('/dependency', (req, res) => {
  try {
    const { novelId, sourceAssetId, targetAssetId, dependencyType } = req.body;

    if (!sourceAssetId || !targetAssetId) {
      return res.status(400).json({
        success: false,
        message: '缺少必填参数: sourceAssetId, targetAssetId'
      });
    }

    const dependency = GlobalAssetService.linkAssetDependency(
      novelId,
      sourceAssetId,
      targetAssetId,
      dependencyType || 'related'
    );

    res.json({
      success: true,
      data: dependency,
      message: '依赖关系创建成功'
    });
  } catch (error) {
    console.error('❌ 创建依赖关系失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/assets/dependencies/:assetId/:novelId
 * 获取资产的依赖关系
 */
router.get('/dependencies/:assetId/:novelId', (req, res) => {
  try {
    const { assetId, novelId } = req.params;

    const dependencies = GlobalAssetDAO.getAssetDependencies(assetId, novelId);

    res.json({
      success: true,
      data: dependencies,
      message: `成功获取${dependencies.length}个依赖关系`
    });
  } catch (error) {
    console.error('❌ 获取依赖关系失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/assets/consistency/:novelId/:stepNumber
 * 验证资产一致性
 */
router.get('/consistency/:novelId/:stepNumber', (req, res) => {
  try {
    const { novelId, stepNumber } = req.params;

    const validation = GlobalAssetService.validateAssetConsistency(
      novelId,
      parseInt(stepNumber)
    );

    res.json({
      success: true,
      data: validation,
      message: validation.allValid ? '所有资产一致性良好' : '存在资产一致性问题'
    });
  } catch (error) {
    console.error('❌ 资产一致性验证失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/assets/flow-report/:novelId
 * 获取资产流转报告
 */
router.get('/flow-report/:novelId', (req, res) => {
  try {
    const { novelId } = req.params;

    const report = GlobalAssetService.getAssetFlowReport(novelId);

    res.json({
      success: true,
      data: report,
      message: '资产流转报告生成成功'
    });
  } catch (error) {
    console.error('❌ 生成资产报告失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * DELETE /api/assets/selection/:selectionId
 * 删除资产选择记录
 */
router.delete('/selection/:selectionId', (req, res) => {
  try {
    const { selectionId } = req.params;

    const deleted = GlobalAssetDAO.deleteSelection(selectionId);

    res.json({
      success: deleted,
      message: deleted ? '选择记录已删除' : '选择记录不存在'
    });
  } catch (error) {
    console.error('❌ 删除选择记录失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/assets/cleanup/:novelId
 * 清理过期的资产版本
 */
router.post('/cleanup/:novelId', (req, res) => {
  try {
    const { novelId } = req.params;

    const cleanedCount = GlobalAssetService.cleanupAssetVersions(novelId);

    res.json({
      success: true,
      data: { cleanedCount },
      message: `已清理${cleanedCount}个过期版本`
    });
  } catch (error) {
    console.error('❌ 清理版本失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;
