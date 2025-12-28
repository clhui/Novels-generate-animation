/**
 * 改编策略路由
 * 处理所有与IP改编策略相关的路由
 */

const express = require('express');
const router = express.Router();
const adaptationStrategyController = require('../controllers/adaptationStrategyController');

// ==================== 改编策略主接口 ====================

// 创建改编策略
router.post('/:novelId/adaptation', adaptationStrategyController.createAdaptationStrategy);

// 获取改编策略（包含所有模块）
router.get('/:novelId/adaptation', adaptationStrategyController.getAdaptationStrategy);

// 更新改编策略基本信息
router.put('/:novelId/adaptation', adaptationStrategyController.updateAdaptationStrategy);

// ==================== 各模块接口 ====================

// 模块1：容量规划
router.put('/:novelId/adaptation/capacity', adaptationStrategyController.updateCapacityPlanning);

// 模块2：叙事重构
router.put('/:novelId/adaptation/narrative', adaptationStrategyController.updateNarrativeRestructuring);

// 模块3：载体适配
router.put('/:novelId/adaptation/medium', adaptationStrategyController.updateMediumAdaptation);

// 模块4：世界观
router.put('/:novelId/adaptation/worldbuilding', adaptationStrategyController.updateWorldbuildingDefinition);

// 模块5：动画风格
router.put('/:novelId/adaptation/style', adaptationStrategyController.updateAnimationStyleDefinition);

// 模块6：情节结构
router.put('/:novelId/adaptation/plot', adaptationStrategyController.updatePlotStructureDefinition);

// 模块7：主题与内核
router.put('/:novelId/adaptation/theme', adaptationStrategyController.updateThemeAndCore);

// ==================== 决策日志 ====================

// 记录改编决策
router.post('/:novelId/adaptation/decision-log', adaptationStrategyController.logAdaptationDecision);

// 获取决策日志
router.get('/:novelId/adaptation/decision-log', adaptationStrategyController.getAdaptationDecisionLog);

// ==================== 导出 ====================

// 导出改编战略文档
router.post('/:novelId/adaptation/export', adaptationStrategyController.exportAdaptationStrategy);

// 验证改编策略
router.get('/:novelId/adaptation/validate', adaptationStrategyController.validateAdaptationStrategy);

// 获取资产包用于下一步
router.get('/:novelId/adaptation/asset-package', adaptationStrategyController.getAssetPackageForNextPhase);

module.exports = router;
