const express = require('express');
const router = express.Router();
const assetController = require('../controllers/assetController');
const AssetDAO = require('../db/dao/AssetDAO');

// 基本CRUD操作
router.get('/', async (req, res) => {
  try {
    const { novelId, type } = req.query;
    let assets;
    
    if (novelId && type) {
      assets = AssetDAO.findByNovelAndType(novelId, type);
    } else if (novelId) {
      assets = AssetDAO.findByNovelId(novelId);
    } else {
      assets = AssetDAO.findAll();
    }
    
    res.json({ success: true, assets });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const asset = AssetDAO.findById(req.params.id);
    if (!asset) {
      return res.status(404).json({ success: false, error: 'Asset not found' });
    }
    res.json({ success: true, asset });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const asset = AssetDAO.create(req.body);
    res.json({ success: true, asset });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const asset = AssetDAO.update(req.params.id, req.body);
    res.json({ success: true, asset });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    AssetDAO.delete(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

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

// 生成角色提示词
router.post('/generate-prompts', assetController.generateCharacterPrompts);

module.exports = router;