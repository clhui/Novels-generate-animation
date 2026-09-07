/**
 * 参数注册表路由：GET /api/param-registry
 * 返回合并后的完整能力×参数注册表（能力元信息 + 每能力参数规格 + 别名表），前端所有面数据驱动渲染。
 * 数据来源唯一：server/services/paramRegistry.js（settings 定制层覆盖合并）。
 */
const { Router } = require('express');
const { getRegistry, OUTPUT_TYPES, MOCK_PROMPTS } = require('../services/paramRegistry');

const router = Router();

router.get('/', (req, res) => {
  try {
    res.json({ success: true, version: 1, outputTypes: OUTPUT_TYPES, mockPrompts: MOCK_PROMPTS, ...getRegistry() });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

module.exports = { router };
