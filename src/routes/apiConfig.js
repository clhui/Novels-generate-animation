const express = require('express');
const router = express.Router();
const { ApiConfigDAO } = require('../db/apiConfig');

// 获取所有API配置
router.get('/', (req, res) => {
  try {
    const configs = ApiConfigDAO.findAll();
    res.json(configs);
  } catch (error) {
    console.error('获取API配置失败:', error);
    res.status(500).json({ error: '获取API配置失败' });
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
