/**
 * 场景参数规则路由
 * 定义每个场景类型（text2image 等）的必填/可选参数 + 参数中文标签
 * 存 settings 表（key: scenario_rules / param_labels），可覆盖，默认值内置
 *
 * 默认值来源：server/services/paramRegistry.js（唯一注册表），本页不再自行维护 DEFAULT_RULES/DEFAULT_LABELS，
 * 两套 API（/api/param-registry 与 /api/scenario-rules）永远一致，不再漂移。
 */
const { Router } = require('express');
const settingsService = require('../services/settingsService');
const { DEFAULT_RULES, DEFAULT_LABELS, canonicalKey } = require('../services/paramRegistry');

const router = Router();

// 键侧归一存量的 old camelCase（negativePrompt→negative_prompt），下次保存自然归一
function normalizeRule(r) {
  if (!r || typeof r !== 'object') return r;
  const norm = (arr) => (Array.isArray(arr) ? arr.map(canonicalKey) : arr);
  return { ...r, required: norm(r.required), optional: norm(r.optional) };
}

function parseStored(key, fallback) {
  const raw = settingsService.get(key, '');
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
}

// 获取全部规则（默认 + 自定义合并）
router.get('/', (req, res) => {
  const storedRules = parseStored('scenario_rules', {});
  const storedLabels = parseStored('param_labels', {});
  // 合并：默认 + 自定义覆盖
  const rules = { ...DEFAULT_RULES };
  for (const [k, v] of Object.entries(storedRules)) {
    if (v && typeof v === 'object') rules[k] = { ...(rules[k] || {}), ...v, name: v.name || rules[k]?.name || k };
  }
  // 自定义新增的场景类型也保留
  for (const [k, v] of Object.entries(storedRules)) {
    if (!DEFAULT_RULES[k] && v) rules[k] = v;
  }
  res.json({ success: true, rules, labels: { ...DEFAULT_LABELS, ...storedLabels } });
});

// 保存规则（整体覆盖，PUT 前键归一）
router.put('/', (req, res) => {
  const { rules, labels } = req.body || {};
  if (rules && typeof rules === 'object') {
    const stored = {};
    for (const [k, v] of Object.entries(rules)) stored[k] = normalizeRule(v);
    settingsService.set('scenario_rules', JSON.stringify(stored));
  }
  if (labels && typeof labels === 'object') settingsService.set('param_labels', JSON.stringify(labels));
  // 返回合并结果
  const storedRules = parseStored('scenario_rules', {});
  const storedLabels = parseStored('param_labels', {});
  res.json({ success: true, rules: { ...DEFAULT_RULES, ...storedRules }, labels: { ...DEFAULT_LABELS, ...storedLabels } });
});

// 重置为默认
router.delete('/', (req, res) => {
  settingsService.set('scenario_rules', '');
  settingsService.set('param_labels', '');
  res.json({ success: true, rules: DEFAULT_RULES, labels: DEFAULT_LABELS });
});

module.exports = { router, DEFAULT_RULES, DEFAULT_LABELS };
