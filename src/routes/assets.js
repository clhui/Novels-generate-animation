const express = require('express');
const router = express.Router();
const assetController = require('../controllers/assetController');

// 提取素材
router.post('/extract', assetController.extractAssets);

// 创建分类
router.post('/categories', assetController.createCategory);

// 获取所有分类
router.get('/categories', assetController.getCategories);

// 根据分类获取素材
router.get('/categories/:categoryId', assetController.getAssetsByCategory);

// 生成媒体文件
router.post('/generate', assetController.generateMedia);

module.exports = router;