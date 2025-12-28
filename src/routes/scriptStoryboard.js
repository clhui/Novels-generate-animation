/**
 * 剧本与分镜头路由 (Script & Storyboard Routes)
 * 处理第三步的所有API端点
 */

const express = require('express');
const router = express.Router();
const scriptStoryboardController = require('../controllers/scriptStoryboardController');

// 获取脚本与分镜头信息
router.get('/novels/:novelId/script-storyboard', scriptStoryboardController.getScriptStoryboard);

// 创建脚本与分镜头
router.post('/novels/:novelId/script-storyboard', scriptStoryboardController.createScriptStoryboard);

// 更新脚本内容
router.put('/novels/:novelId/script-storyboard/script', scriptStoryboardController.updateScriptContent);

// 更新分镜头数据
router.put('/novels/:novelId/script-storyboard/storyboard', scriptStoryboardController.updateStoryboardData);

// 完成第三步
router.post('/novels/:novelId/script-storyboard/complete', scriptStoryboardController.completePhase3);

// 验证第三步输出
router.post('/novels/:novelId/script-storyboard/validate', scriptStoryboardController.validatePhase3Output);

// 为第四步生成资产包
router.post('/novels/:novelId/script-storyboard/generate-phase4-assets', scriptStoryboardController.generatePhase4Assets);

module.exports = router;
