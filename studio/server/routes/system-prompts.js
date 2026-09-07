/**
 * 系统提示词展示端点：把「各 AI 步骤实际使用的系统提示词」一次性下发，供确认弹窗展示。
 * 各步骤都是用户可覆盖项（projects.prompts 覆盖 + PROMPT_DEFAULTS 默认）：传 projectId 时取覆盖值，
 * 否则取默认；覆盖值只存项目里需要偏移的部分。
 */
const { Router } = require('express');
const projectService = require('../services/projectService');
const { BASE_PROMPTS } = require('../services/systemPrompts');

const router = Router();

router.get('/', (req, res) => {
  const overrides = req.query.projectId ? projectService.getPrompts(req.query.projectId) : {};
  const defaults = projectService.PROMPT_DEFAULTS || {};
  const keys = new Set([...Object.keys(BASE_PROMPTS), ...Object.keys(defaults)]);
  const prompts = {};
  for (const k of keys) prompts[k] = overrides[k] || defaults[k] || BASE_PROMPTS[k] || '';
  res.json({ success: true, prompts });
});

module.exports = router;
