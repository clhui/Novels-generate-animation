const express = require('express');
const router = express.Router();
const { ApiConfigDAO } = require('../db/apiConfig');

// 获取所有API配置（支持按 apiType 筛选）
router.get('/', (req, res) => {
  try {
    const apiType = req.query.apiType;
    console.log('🔍 [路由] 查询参数 apiType:', apiType);
    
    let configs;
    if (apiType) {
      console.log('📄 [路由] 按类型筛选...');
      configs = ApiConfigDAO.findByApiType(apiType);
    } else {
      console.log('📄 [路由] 获取所有配置...');
      configs = ApiConfigDAO.findAll();
    }
    
    console.log('📄 [路由] 查询结果数量:', configs?.length || 0);
    
    // ✨ 返回统一格式：{ success: true, data: [...] }
    res.json({
      success: true,
      data: configs
    });
  } catch (error) {
    console.error('获取API配置失败:', error);
    res.status(500).json({ 
      success: false,
      message: '获取API配置失败: ' + error.message 
    });
  }
});

// 🔧 调试接口：查看数据库中所有的 api_type 值
router.get('/debug/types', (req, res) => {
  try {
    const db = require('../db/sqlite');
    console.log('\n========== 数据库 API 类型统计 =========');
    const stmt = db.prepare(`
      SELECT DISTINCT api_type, COUNT(*) as count 
      FROM api_configs 
      GROUP BY api_type
    `);
    const apiTypes = stmt.all();
    
    console.log('各类型记录数:', apiTypes);
    console.log('=========================================\n');
    
    res.json({
      success: true,
      message: '数据库中的 API 类型',
      types: apiTypes
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// 根据ID获取单个配置
router.get('/:id', (req, res) => {
  try {
    const config = ApiConfigDAO.findById(req.params.id);
    if (!config) {
      return res.status(404).json({ error: '配置不存在' });
    }
    res.json(config);
  } catch (error) {
    console.error('获取API配置失败:', error);
    res.status(500).json({ error: '获取API配置失败' });
  }
});

// 创建新的API配置
router.post('/', (req, res) => {
  try {
    const { name, apiType, modelType, endpoint, apiKey, secretKey, extraConfig, enabled } = req.body;
    
    // 验证必填字段
    if (!name || !apiType || !modelType || !endpoint || !apiKey) {
      return res.status(400).json({ error: '缺少必填字段' });
    }

    const config = ApiConfigDAO.create({
      name,
      apiType,
      modelType,
      endpoint,
      apiKey,
      secretKey,
      extraConfig,
      enabled: enabled !== false
    });

    res.status(201).json(config);
  } catch (error) {
    console.error('创建API配置失败:', error);
    res.status(500).json({ error: '创建API配置失败' });
  }
});

// 更新API配置
router.put('/:id', (req, res) => {
  try {
    const config = ApiConfigDAO.update(req.params.id, req.body);
    if (!config) {
      return res.status(404).json({ error: '配置不存在' });
    }
    res.json(config);
  } catch (error) {
    console.error('更新API配置失败:', error);
    res.status(500).json({ error: '更新API配置失败' });
  }
});

// 删除API配置
router.delete('/:id', (req, res) => {
  try {
    const success = ApiConfigDAO.delete(req.params.id);
    if (!success) {
      return res.status(404).json({ error: '配置不存在' });
    }
    res.json({ message: '配置已删除', success: true });
  } catch (error) {
    console.error('删除API配置失败:', error);
    res.status(500).json({ error: '删除API配置失败' });
  }
});

module.exports = router;
