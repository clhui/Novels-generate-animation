const express = require('express');
const router = express.Router();
const episodeController = require('../controllers/episodeController');

// 智能分割剧集
router.post('/split', episodeController.splitEpisodes);

// 创建剧集
router.post('/', episodeController.createEpisode);

// 获取单个剧集
router.get('/:id', episodeController.getEpisode);

// 获取剧集列表
router.get('/', episodeController.getEpisodes);

// 关联所需素材
router.post('/:id/assets', episodeController.linkRequiredAssets);

module.exports = router;