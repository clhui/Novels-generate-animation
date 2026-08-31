/**
 * 全局设置路由
 * GET/PUT /api/settings/:key
 */
const { Router } = require('express');
const settingsService = require('../services/settingsService');

const router = Router();

// 获取单个设置
router.get('/:key', (req, res) => {
  res.json({ key: req.params.key, value: settingsService.get(req.params.key) });
});

// 获取全部设置
router.get('/', (req, res) => {
  res.json(settingsService.getAll());
});

// 设置值
router.put('/:key', (req, res) => {
  const { value } = req.body || {};
  settingsService.set(req.params.key, value);
  res.json({ key: req.params.key, value: settingsService.get(req.params.key) });
});

module.exports = router;
