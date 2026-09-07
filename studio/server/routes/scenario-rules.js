/**
 * 场景参数规则路由
 * 定义每个场景类型（text2image 等）的必填/可选参数 + 参数中文标签
 * 存 settings 表（key: scenario_rules / param_labels），可覆盖，默认值内置
 *
 * 默认值来源：server/services/paramRegistry.js（唯一注册表，CAPABILITIES×PARAMS 派生）。
 * 合并走 paramRegistry.effectiveRules（单一实现）：存量快照带当前 RULES_SNAPSHOT_V 版本号
 * 才参与定制，否则一律回退注册表派生——保证工作流向导拿到的必填/选填参数清单
 * 永远来自最新场景参数注册表（旧快照里 style/sampler/checkpoint_loader 等
 * 已失效的参数键不会再泄漏进向导映射列表）。
 */
const { Router } = require('express');
const settingsService = require('../services/settingsService');
const { DEFAULT_RULES, DEFAULT_LABELS, RULES_SNAPSHOT_V, effectiveRules, canonicalKey } = require('../services/paramRegistry');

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

// 获取全部规则（注册表派生 + 带版本号的存量快照定制合并）
router.get('/', (req, res) => {
  const storedLabels = parseStored('param_labels', {});
  res.json({ success: true, rules: effectiveRules(), labels: { ...DEFAULT_LABELS, ...storedLabels } });
});

// 保存规则（整体覆盖，PUT 前键归一并打版本号；不带版本号的旧快照会被合并视图忽略）
router.put('/', (req, res) => {
  const { rules, labels } = req.body || {};
  if (rules && typeof rules === 'object') {
    const stored = {};
    for (const [k, v] of Object.entries(rules)) {
      stored[k] = { __v: RULES_SNAPSHOT_V, ...normalizeRule(v) };
    }
    settingsService.set('scenario_rules', JSON.stringify(stored));
  }
  if (labels && typeof labels === 'object') settingsService.set('param_labels', JSON.stringify(labels));
  res.json({ success: true, rules: effectiveRules(), labels: { ...DEFAULT_LABELS, ...parseStored('param_labels', {}) } });
});

// 重置为默认（清空存量快照与自定义标签）
router.delete('/', (req, res) => {
  settingsService.set('scenario_rules', '');
  settingsService.set('param_labels', '');
  res.json({ success: true, rules: DEFAULT_RULES, labels: DEFAULT_LABELS });
});

module.exports = { router, DEFAULT_RULES, DEFAULT_LABELS };
