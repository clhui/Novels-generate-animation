const express = require('express');
const router = express.Router();
const intermediateProductController = require('../controllers/intermediateProductController');

// 保存中间产物
router.post('/', intermediateProductController.saveIntermediateProduct);

// 获取中间产物
router.get('/', intermediateProductController.getIntermediateProducts);

// 根据ID获取中间产物
router.get('/:id', intermediateProductController.getIntermediateProductById);

// 删除中间产物
router.delete('/:id', intermediateProductController.deleteIntermediateProduct);

// 获取指定剧集的中间产物
router.get('/episode/:episodeId', intermediateProductController.getIntermediateProductsByEpisode);

// 获取指定分镜头的中间产物
router.get('/scene/:sceneId', intermediateProductController.getIntermediateProductsByScene);

// 获取指定类型的中间产物
router.get('/type/:type', intermediateProductController.getIntermediateProductsByType);

module.exports = router;