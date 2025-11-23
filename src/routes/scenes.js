const express = require('express');
const router = express.Router();
const sceneController = require('../controllers/sceneController');

// 提取分镜头
router.post('/extract', sceneController.extractScenes);

// 创建分镜头
router.post('/', sceneController.createScene);

// 获取分镜头列表
router.get('/', sceneController.getScenes);

// 生成分镜头提示词
router.post('/prompt', sceneController.generateScenePrompt);

// 匹配素材
router.post('/:id/assets', sceneController.matchAssets);

// 生成概念图
router.post('/concept-image', sceneController.generateConceptImage);

module.exports = router;