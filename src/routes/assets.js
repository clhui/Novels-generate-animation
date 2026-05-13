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
    console.log('\n========== [后端-Router] 更新素材流程开始 =========');
    console.log('[后端-Router] Step 1: 接收请求');
    console.log('[后端-Router] - 素材ID:', req.params.id);
    console.log('[后端-Router] - 请求体:', JSON.stringify(req.body, null, 2));
    console.log('[后端-Router] - Content-Type:', req.headers['content-type']);
    
    console.log('\n[后端-Router] Step 2: 清除 AssetDAO 缓存');
    const assetDAOPath = require.resolve('../db/dao/AssetDAO');
    console.log('[后端-Router] - AssetDAO 路径:', assetDAOPath);
    const wasCached = !!require.cache[assetDAOPath];
    delete require.cache[assetDAOPath];
    console.log('[后端-Router] - 缓存状态:', wasCached ? '已清除' : '无缓存');
    
    console.log('\n[后端-Router] Step 3: 重新加载 AssetDAO');
    const FreshAssetDAO = require('../db/dao/AssetDAO');
    const funcSignature = FreshAssetDAO.update.toString();
    const hasMap = funcSignature.includes('Map');
    console.log('[后端-Router] - 是否使用 Map 去重:', hasMap ? '✅ 是' : '❌ 否');
    if (!hasMap) {
      console.warn('[后端-Router] ⚠️ 警告: AssetDAO.update 不包含 Map 逻辑！');
    }
    
    console.log('\n[后端-Router] Step 4: 调用 AssetDAO.update');
    const asset = FreshAssetDAO.update(req.params.id, req.body);
    
    console.log('\n[后端-Router] Step 5: 检查返回结果');
    console.log('[后端-Router] - 返回类型:', typeof asset);
    console.log('[后端-Router] - 是否为 null/undefined:', asset ? '否' : '是');
    if (asset) {
      console.log('[后端-Router] - asset.id:', asset.id);
      console.log('[后端-Router] - asset.name:', asset.name);
      console.log('[后端-Router] - asset.file_path:', asset.file_path);
      console.log('[后端-Router] - asset.updated_at:', asset.updated_at);
    }
    
    console.log('\n[后端-Router] Step 6: 构建响应');
    const responseData = { success: true, asset };
    console.log('[后端-Router] - 响应数据:', JSON.stringify(responseData, null, 2));
    
    console.log('[后端-Router] ✅ 更新成功');
    console.log('========== [后端-Router] 更新素材流程结束 =========\n');
    
    res.json(responseData);
  } catch (error) {
    console.error('\n========== [后端-Router] 错误 =========');
    console.error('[后端-Router] 错误信息:', error.message);
    console.error('[后端-Router] 错误堆栈:', error.stack);
    console.error('========== [后端-Router] 错误结束 =========\n');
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