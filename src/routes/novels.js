const express = require('express');
const router = express.Router();
const novelController = require('../controllers/novelController');

// 创建小说
router.post('/', novelController.createNovel);

// AI润色内容 (必须在 /:id 之前)
router.post('/polish', novelController.polishContent);

// 获取AI建议 (必须在 /:id 之前)
router.post('/suggestions', novelController.getSuggestions);

// 获取小说
router.get('/:id', novelController.getNovel);

// 更新小说
router.put('/:id', novelController.updateNovel);

module.exports = router;