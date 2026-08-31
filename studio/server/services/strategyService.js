/**
 * 改编战略服务：AI 生成 7 模块企划书 → 人工逐条拍板（采纳/修改/拒绝）→ 决策日志留痕。
 *
 * 数据模型：
 * - projects.strategy_data（JSON）：企划书正文 + 7 模块 data + 顶层 mediumType/targetAudience
 * - strategy_decisions（表）：每个决策点一行，AI 建议 vs 人工拍板（status 状态机）
 *
 * 约定：日志/DB 辅助操作 try/catch + console.warn 不抛异常中断主流程（同 genLog）。
 * AI 主调用失败照常 throw 给路由（前端 message 兜底）。
 */
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const ai = require('./aiClient');
const projectService = require('./projectService');
const genLog = require('./generationLogService');

// ============ 7 模块定义（唯一事实源） ============

const MODULES = [
  { key: 'capacity',      title: '容量规划' },
  { key: 'narrative',     title: '叙事重构' },
  { key: 'medium',        title: '载体适配' },
  { key: 'worldbuilding', title: '世界观确立' },
  { key: 'style',         title: '动画风格定位' },
  { key: 'plot',          title: '主线与支线管理' },
  { key: 'theme',         title: '主题与内核' },
];

// 各模块 data 默认结构（AI 输出在此之上合并；field 点路径以此为基准）
const MODULE_DATA_DEFAULTS = {
  capacity: {
    estimatedDuration: 0, episodesCount: 0, perEpisodeMinutes: 0,
    chapterSelection: { kept: [], dropped: [], reasoning: '' },
  },
  narrative: {
    mainPOV: '', openingStrategy: '', pacingCurve: '',
    monologueTransformations: [], plotAdjustments: [],
  },
  medium: {
    visualElements: [], selectedArtStyle: '', highlightScenes: [],
  },
  worldbuilding: {
    rules: '', locations: [], timeline: '', presentationStrategy: '',
  },
  style: {
    styleDirection: '', colorPalette: [], musicGenre: [], soundDesign: '', consistencyChecklist: [],
  },
  plot: {
    mainline: '', subplots: [], interweavingPlan: '',
  },
  theme: {
    coreTheme: '', themeDescription: '', valueSystem: '', ethicsAssessment: '',
  },
};

const MEDIUM_TYPES = ['movie', 'short', 'series12', 'series24', 'series52'];
const AUDIENCES = ['children', 'teen', 'adult', 'all'];
const TERMINAL = ['approved', 'modified', 'rejected'];

const SYSTEM = '你是一位资深的动画改编企划师。基于小说的 AI 分析，输出一份结构化的改编战略企划书。必须返回严格的 JSON，不要输出任何其他文字。';

// ============ 内部工具 ============

function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }

function deepMerge(base, extra) {
  const out = Array.isArray(base) ? base.slice() : { ...base };
  if (!extra || typeof extra !== 'object') return out;
  for (const k of Object.keys(extra)) {
    const bv = out[k];
    const ev = extra[k];
    if (isObj(bv) && isObj(ev)) out[k] = deepMerge(bv, ev);
    else out[k] = ev;
  }
  return out;
}

/** 点路径写回：setPath(obj, 'a.b.c', value) */
function setPath(obj, path, value) {
  const parts = String(path || '').split('.').filter(Boolean);
  if (parts.length === 0) return;
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i];
    if (!isObj(cur[k])) cur[k] = /^\d+$/.test(parts[i + 1]) ? [] : {};
    cur = cur[k];
  }
  cur[parts[parts.length - 1]] = value;
}

function emptyScaffold() {
  const modules = {};
  for (const m of MODULES) {
    modules[m.key] = { key: m.key, title: m.title, completed: false, summary: '', data: clone(MODULE_DATA_DEFAULTS[m.key]) };
  }
  return {
    version: 0, status: 'draft', mediumType: '', targetAudience: '', notes: '',
    modules, generatedAt: '', generatedBy: {},
  };
}

// ============ 读取 ============

function getStrategy(projectId) {
  const project = projectService.getById(projectId);
  if (!project) return null;
  const s = project.strategy_data;
  if (!s || typeof s !== 'object' || !s.modules) return emptyScaffold();
  const modules = {};
  for (const m of MODULES) {
    modules[m.key] = {
      key: m.key, title: m.title,
      completed: !!s.modules[m.key]?.completed,
      summary: s.modules[m.key]?.summary || '',
      data: deepMerge(clone(MODULE_DATA_DEFAULTS[m.key]), s.modules[m.key]?.data || {}),
    };
  }
  return {
    ...emptyScaffold(),
    ...s,
    modules,
    mediumType: MEDIUM_TYPES.includes(s.mediumType) ? s.mediumType : (s.mediumType || ''),
    targetAudience: AUDIENCES.includes(s.targetAudience) ? s.targetAudience : (s.targetAudience || ''),
  };
}

function listDecisions(projectId, { moduleKey, status } = {}) {
  const where = ['project_id = ?'];
  const params = [projectId];
  if (moduleKey) { where.push('module_key = ?'); params.push(moduleKey); }
  if (status) { where.push('status = ?'); params.push(status); }
  const rows = db.prepare(
    `SELECT * FROM strategy_decisions WHERE ${where.join(' AND ')} ORDER BY created_at ASC`
  ).all(...params);
  return rows.map((r) => ({ ...r, alternative_options: parseJson(r.alternative_options, []) }));
}

function parseJson(str, fallback) {
  if (!str) return fallback;
  try { return JSON.parse(str); } catch { return fallback; }
}

/**
 * 提取改编战略中「已拍板」的决策值，作为改编稿生成的约束依据。
 * 只取对剧本产出有直接约束力的终态值（载体形态/目标观众 + 各模块 data），
 * 未拍板（suggested/rejected/空）的字段不注入，避免稀释重点。
 * 返回精简中文片段；无战略则空串（调用方回退到只依赖原件+分析）。
 */
function adaptationInjectionOf(project) {
  const s = project?.strategy_data;
  if (!s || typeof s !== 'object') return '';
  const lines = [];
  if (s.mediumType) lines.push(`载体形态：${s.mediumType}`);
  if (s.targetAudience) lines.push(`目标观众：${s.targetAudience}`);
  for (const m of MODULES) {
    const data = s.modules?.[m.key]?.data;
    if (!data || typeof data !== 'object') continue;
    // 挑出非空、单值/数组/对象的关键字段，压成一行
    const parts = [];
    for (const [k, v] of Object.entries(data)) {
      if (v == null || v === '') continue;
      if (Array.isArray(v)) { if (v.length) parts.push(`${k}: ${v.join('、')}`); continue; }
      if (typeof v === 'object') { const t = JSON.stringify(v); if (t !== '{}') parts.push(`${k}: ${t}`); continue; }
      parts.push(`${k}: ${v}`);
    }
    if (parts.length) lines.push(`${m.key}: ${parts.join('；')}`);
  }
  return lines.join('\n');
}

function validateStrategy(strategy) {
  const issues = [];
  if (!strategy?.generatedAt) issues.push({ level: 'info', message: '尚未生成改编战略企划书，点击「生成改编战略」开始' });
  if (!strategy?.mediumType) issues.push({ level: 'warning', message: '未确定载体形态（容量规划模块拍板）' });
  if (!strategy?.targetAudience) issues.push({ level: 'warning', message: '未确定目标观众' });
  const completeCount = MODULES.filter((m) => strategy?.modules?.[m.key]?.completed).length;
  if (strategy?.generatedAt && completeCount < 7) issues.push({ level: 'warning', message: `仅完成 ${completeCount}/7 个模块，建议完成所有模块决策后定稿` });
  return {
    isValid: !issues.some((i) => i.level === 'error'),
    issueCount: issues.length,
    issues,
  };
}

function recomputeCompletion(strategy, decisions) {
  if (!strategy?.modules) return;
  for (const mod of Object.values(strategy.modules)) {
    const modDecisions = decisions.filter((d) => d.module_key === mod.key);
    if (modDecisions.length === 0) { mod.completed = false; continue; }
    const allTerminal = modDecisions.every((d) => TERMINAL.includes(d.status));
    const data = mod.data || {};
    const hasContent = Object.keys(data).length > 0 && JSON.stringify(data) !== '{}';
    mod.completed = allTerminal && hasContent;
  }
}

// ============ 决策写入 / 回写 ============

function insertDecision(projectId, version, dp) {
  const id = uuidv4();
  const impact = ['high', 'medium', 'low'].includes(dp.impact_level) ? dp.impact_level : 'medium';
  const alts = Array.isArray(dp.alternative_options)
    ? dp.alternative_options.slice(0, 5).map((a) => (isObj(a) ? { label: a.label || '', pros: a.pros || '', cons: a.cons || '' } : { label: String(a), pros: '', cons: '' }))
    : [];
  db.prepare(`
    INSERT INTO strategy_decisions
      (id, project_id, strategy_version, module_key, module_title, decision_point, field,
       ai_suggestion, status, impact_level, impact_description, alternative_options)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'suggested', ?, ?, ?)
  `).run(
    id, projectId, version, dp.moduleKey, dp.moduleTitle || '',
    String(dp.decision_point || '待定').slice(0, 200), dp.field || '',
    String(dp.ai_suggestion || '').slice(0, 2000),
    impact, String(dp.impact_description || '').slice(0, 500),
    JSON.stringify(alts),
  );
  return db.prepare('SELECT * FROM strategy_decisions WHERE id = ?').get(id);
}

function deleteSuggested(projectId, moduleKey) {
  if (moduleKey) {
    db.prepare("DELETE FROM strategy_decisions WHERE project_id = ? AND module_key = ? AND status = 'suggested'").run(projectId, moduleKey);
  } else {
    db.prepare("DELETE FROM strategy_decisions WHERE project_id = ? AND status = 'suggested'").run(projectId);
  }
}

/** 按决策状态把结论回写进模块 data；capacity 的 mediumType/targetAudience 镜像到顶层 */
function applyDecisionToModule(strategy, decision, status, value) {
  const mod = strategy?.modules?.[decision.module_key];
  if (!mod || !decision.field) return;
  if (status === 'rejected') setPath(mod.data, decision.field, '');
  else setPath(mod.data, decision.field, value);
  if (decision.module_key === 'capacity') {
    if (decision.field === 'mediumType') strategy.mediumType = value;
    if (decision.field === 'targetAudience') strategy.targetAudience = value;
  }
}

/** 单模块重生成时：把该模块历史终态（approved/modified/rejected）决策值写回新 data，保留导演意图 */
function reapplyFinalized(projectId, moduleKey, newData) {
  const terminal = db.prepare(
    `SELECT * FROM strategy_decisions WHERE project_id = ? AND module_key = ? AND status IN ('approved','modified')`
  ).all(projectId, moduleKey);
  for (const d of terminal) if (d.field) setPath(newData, d.field, d.user_decision || d.ai_suggestion || '');
  const rejected = db.prepare(
    `SELECT * FROM strategy_decisions WHERE project_id = ? AND module_key = ? AND status = 'rejected'`
  ).all(projectId, moduleKey);
  for (const d of rejected) if (d.field) setPath(newData, d.field, '');
}

/** 全量重生成：对每个模块应用其全部历史终态决策值到新 data（与 reapplyFinalized 同语义，逐模块执行） */
function reapplyAllFinalized(projectId, modules) {
  if (!modules || typeof modules !== 'object') return;
  for (const mod of Object.values(modules)) {
    reapplyFinalized(projectId, mod.key, mod.data || {});
  }
}

// ============ AI 生成 ============

const MODULE_SCHEMA_HINT = `
capacity: { "estimatedDuration": 240, "episodesCount": 12, "perEpisodeMinutes": 4, "chapterSelection": { "kept": ["保留章节"], "dropped": ["删减章节"], "reasoning": "取舍理由" } }
narrative: { "mainPOV": "主视角", "openingStrategy": "开场策略", "pacingCurve": "节奏曲线说明", "monologueTransformations": ["心理描写转画面"], "plotAdjustments": ["情节增删"] }
medium: { "visualElements": ["视觉化清单"], "selectedArtStyle": "美术风格", "highlightScenes": ["高光场景"] }
worldbuilding: { "rules": "世界观规则", "locations": ["地点"], "timeline": "时间线", "presentationStrategy": "世界观展现策略" }
style: { "styleDirection": "风格方向", "colorPalette": ["主色"], "musicGenre": ["音乐类型"], "soundDesign": "音效方向", "consistencyChecklist": ["一致性清单"] }
plot: { "mainline": "主线定义", "subplots": [{"name":"支线名","action":"keep|merge|cut","reason":"理由"}], "interweavingPlan": "主支线交织方案" }
theme: { "coreTheme": "核心主题", "themeDescription": "主题阐述", "valueSystem": "价值观体系", "ethicsAssessment": "伦理评估" }`;

const DECISION_POINT_CONTRACT = `
### 每个模块的 decisionPoints：2-4 个关键决策点，导演将逐条拍板（采纳/修改/拒绝）
每个决策点格式（field 必须精确对应上方 data 字段的点路径，否则回写失败）：
{ "decision_point": "要拍板的问题", "field": "data 内的点路径，如 mediumType / chapterSelection.kept / mainPOV",
  "ai_suggestion": "AI 给出的具体建议", "impact_level": "high|medium|low",
  "impact_description": "该决策的影响说明",
  "alternative_options": [{"label":"备选方案名","pros":"优点","cons":"缺点"}, ... 2-3 条具体可执行备选] }
约束：全部使用中文；alternative_options 必须具体可执行，不能空泛；impact_level 只允许 high|medium|low。`;

function analysisContext(project) {
  const analysis = project.analysis_data || {};
  const wb = analysis.worldbuilding || {};
  return [
    `故事梗概: ${analysis.summary || '（无）'}`,
    `三幕结构: ${analysis.structure?.threeAct || '（无）'}`,
    `高潮点: ${analysis.structure?.climax || '（无）'}`,
    `主题: ${Array.isArray(analysis.structure?.themes) ? analysis.structure.themes.join('、') : '（无）'}`,
    `角色: ${(analysis.characters || []).map((c) => `${c.name || ''}(${c.role || ''})`).join('、') || '（无）'}`,
    `世界观规则: ${wb.rules || '（无）'}`,
    `地点: ${(wb.locations || []).map((l) => l.name).join('、') || '（无）'}`,
    `时间线: ${wb.timeline || '（无）'}`,
    `艺术风格建议: ${analysis.artStyle || '（无）'}`,
  ].join('\n');
}

/** 组装 prompt。forModuleKey 有值时仅生成单模块（注入其余 6 模块现状保一致） */
function buildPrompt(project, forModuleKey) {
  const content = (projectService.workingTextOf(project) || '').slice(0, 12000);
  const base = `\n\n## 小说分析\n${analysisContext(project)}\n\n## 小说内容（前 ${content.length} 字）\n${content}`;

  if (forModuleKey) {
    const mod = MODULES.find((m) => m.key === forModuleKey);
    const otherDigest = MODULES.filter((m) => m.key !== forModuleKey).map((m) => {
      const data = project.strategy_data?.modules?.[m.key]?.data || {};
      return `## ${m.title}（当前）\n${JSON.stringify(data).slice(0, 500)}`;
    }).join('\n');
    return {
      system: SYSTEM,
      user: `${base}

## 任务
仅输出「${mod.title}」这一个模块的改编战略，返回 JSON：
{ "${forModuleKey}": { "summary": "一句话摘要", "data": {...上方对应 schema...}, "decisionPoints": [...] } }

## 其他模块当前状态（保持一致，不要推翻已定方案）
${otherDigest || '（暂无其他模块内容）'}
${DECISION_POINT_CONTRACT}`,
    };
  }

  return {
    system: SYSTEM,
    user: `${base}

## 任务
输出完整改编战略企划书，返回 JSON：
{ "mediumType": "series12", "targetAudience": "all",
  "modules": {
    "capacity": { "summary": "一句话", "data": {...}, "decisionPoints": [...] },
    "narrative": {...}, "medium": {...}, "worldbuilding": {...}, "style": {...}, "plot": {...}, "theme": {...}
  } }
mediumType 只允许 movie|short|series12|series24|series52；targetAudience 只允许 children|teen|adult|all。

## 各模块 data 字段（decisionPoints 的 field 必须用这些字段名）
${MODULE_SCHEMA_HINT}
${DECISION_POINT_CONTRACT}`,
  };
}

/** 归一化 AI 模块输出：合并默认结构、剥离 decisionPoints、校验兜底 */
function normalizeModules(aiModules) {
  const modules = {};
  const decisionPoints = [];
  const source = aiModules || {};
  for (const m of MODULES) {
    const raw = source[m.key] || {};
    const data = deepMerge(clone(MODULE_DATA_DEFAULTS[m.key]), isObj(raw.data) ? raw.data : {});
    modules[m.key] = {
      key: m.key, title: m.title, completed: false,
      summary: String(raw.summary || '').slice(0, 500),
      data,
    };
    const dps = Array.isArray(raw.decisionPoints) ? raw.decisionPoints : [];
    for (const dp of dps.slice(0, 6)) {
      if (!dp.decision_point && !dp.ai_suggestion && !dp.field) continue;
      decisionPoints.push({
        moduleKey: m.key, moduleTitle: m.title,
        decision_point: dp.decision_point, field: dp.field,
        ai_suggestion: dp.ai_suggestion, impact_level: dp.impact_level,
        impact_description: dp.impact_description, alternative_options: dp.alternative_options,
      });
    }
  }
  return { modules, decisionPoints };
}

/** 全量生成：一次 AI 出 7 模块，version+1，重建 suggested 决策，落 genLog */
async function generateStrategy(projectId) {
  const project = projectService.getById(projectId);
  if (!project) throw new Error('项目不存在');
  if (!project.analysis_data || typeof project.analysis_data !== 'object' || !project.analysis_data.structure) {
    throw new Error('请先完成 AI 分析，再生成改编战略');
  }

  const prompt = buildPrompt(project, null);
  const resp = await ai.chatWithInfoAuto({ system: prompt.system, user: prompt.user, temperature: 0.6 });
  const parsed = ai.extractJson(resp.text, {});
  const { modules, decisionPoints } = normalizeModules(parsed.modules || parsed);

  const prev = getStrategy(projectId) || emptyScaffold();
  const nextVersion = (prev.version || 0) + 1;

  deleteSuggested(projectId, null);
  for (const dp of decisionPoints) insertDecision(projectId, nextVersion, dp);

  // 全量重生成时，把上一版所有模块的历史终态决策值写回新 data，保留导演意图
  reapplyAllFinalized(projectId, modules);

  const mediumType = MEDIUM_TYPES.includes(parsed.mediumType) ? parsed.mediumType : (prev.mediumType || 'series12');
  const targetAudience = AUDIENCES.includes(parsed.targetAudience) ? parsed.targetAudience : (prev.targetAudience || 'all');

  const strategy = {
    ...emptyScaffold(),
    ...prev,
    version: nextVersion,
    status: prev.status || 'draft',
    mediumType, targetAudience,
    notes: prev.notes || '',
    modules,
    generatedAt: new Date().toISOString(),
    generatedBy: resp.configInfo || {},
  };
  projectService.update(projectId, { strategy_data: strategy });

  try {
    genLog.log({
      project_id: projectId, content_type: 'strategy', target_type: 'project', target_id: projectId,
      configInfo: resp.configInfo, prompt: prompt.user, summary: `生成改编战略企划书 v${nextVersion}：${decisionPoints.length} 个决策点`,
    });
  } catch (e) { console.warn('[GenLog] 战略生成记录失败:', e.message); }

  return getStrategySummary(projectId);
}

/** 单模块重生成：以其余模块现状为上下文，保留该模块历史终态决策，替换 suggested 决策 */
async function regenerateModule(projectId, moduleKey) {
  const mod = MODULES.find((m) => m.key === moduleKey);
  if (!mod) throw new Error(`未知模块: ${moduleKey}`);
  const project = projectService.getById(projectId);
  if (!project) throw new Error('项目不存在');
  const strategy = getStrategy(projectId);
  if (!strategy?.generatedAt) throw new Error('尚未生成改编战略，请先「生成改编战略」');

  const prompt = buildPrompt(project, moduleKey);
  const resp = await ai.chatWithInfoAuto({ system: prompt.system, user: prompt.user, temperature: 0.6 });
  const parsed = ai.extractJson(resp.text, {});
  const modRaw = parsed.modules?.[moduleKey] || parsed[moduleKey] || {};
  const data = deepMerge(clone(MODULE_DATA_DEFAULTS[moduleKey]), isObj(modRaw.data) ? modRaw.data : {});
  if (!modRaw.summary && Object.keys(data).length === 0) {
    throw new Error('AI 未返回有效的模块内容，请重试');
  }

  // 历史终态决策值写回新 data（保留导演意图），再替换 suggested
  reapplyFinalized(projectId, moduleKey, data);
  deleteSuggested(projectId, moduleKey);
  const dps = Array.isArray(modRaw.decisionPoints) ? modRaw.decisionPoints : [];
  for (const dp of dps.slice(0, 6)) {
    if (!dp.decision_point && !dp.ai_suggestion && !dp.field) continue;
    insertDecision(projectId, strategy.version || 1, {
      moduleKey, moduleTitle: mod.title,
      decision_point: dp.decision_point, field: dp.field, ai_suggestion: dp.ai_suggestion,
      impact_level: dp.impact_level, impact_description: dp.impact_description,
      alternative_options: dp.alternative_options,
    });
  }

  strategy.modules[moduleKey] = {
    key: moduleKey, title: mod.title, completed: false,
    summary: String(modRaw.summary || strategy.modules[moduleKey]?.summary || '').slice(0, 500),
    data,
  };
  strategy.generatedAt = new Date().toISOString();
  strategy.generatedBy = resp.configInfo || strategy.generatedBy || {};
  projectService.update(projectId, { strategy_data: strategy });

  try {
    genLog.log({
      project_id: projectId, content_type: 'strategy', target_type: 'project', target_id: projectId,
      configInfo: resp.configInfo, prompt: prompt.user, summary: `重生成模块「${mod.title}」`,
    });
  } catch (e) { console.warn('[GenLog] 模块重生成记录失败:', e.message); }

  return getStrategySummary(projectId);
}

/** 拍板：状态机 + 回写 module.data + 重算完成度。已终态决策再拍板 = 覆盖（不分裂版本） */
async function decide(projectId, body = {}) {
  const { decisionId, status, userDecision, userReasoning, decidedBy } = body;
  if (!decisionId) throw new Error('缺少 decisionId');
  if (!TERMINAL.includes(status)) throw new Error('无效决策状态，必须是 approved / modified / rejected');

  const decision = db.prepare('SELECT * FROM strategy_decisions WHERE id = ? AND project_id = ?').get(decisionId, projectId);
  if (!decision) throw new Error('决策记录不存在');

  let finalDecision = (userDecision !== undefined ? String(userDecision) : '');
  if (status === 'approved') {
    if (!finalDecision.trim()) finalDecision = decision.ai_suggestion || '';
  } else if (status === 'modified') {
    if (!finalDecision.trim()) throw new Error('「修改」必须填写人工结论 user_decision');
  } else if (status === 'rejected') {
    finalDecision = '';
  }
  const reasoning = userReasoning || '';

  db.prepare(`
    UPDATE strategy_decisions
    SET status = ?, user_decision = ?, user_reasoning = ?, decided_by = ?,
        decided_at = datetime('now','localtime')
    WHERE id = ?
  `).run(status, finalDecision, reasoning, decidedBy || 'director', decisionId);

  const strategy = getStrategy(projectId) || emptyScaffold();
  applyDecisionToModule(strategy, decision, status, finalDecision);
  recomputeCompletion(strategy, listDecisions(projectId, {}));
  projectService.update(projectId, { strategy_data: strategy });

  try {
    genLog.log({
      project_id: projectId, content_type: 'strategy', target_type: 'project', target_id: projectId,
      summary: `决策拍板（${status}）：${String(decision.decision_point || '').slice(0, 60)}`,
    });
  } catch (e) { console.warn('[GenLog] 决策拍板记录失败:', e.message); }

  return getStrategySummary(projectId);
}

// ============ 元信息 / 导出 ============

function updateMeta(projectId, fields = {}) {
  const strategy = getStrategy(projectId) || emptyScaffold();
  if (fields.mediumType !== undefined && MEDIUM_TYPES.includes(fields.mediumType)) strategy.mediumType = fields.mediumType;
  if (fields.targetAudience !== undefined && AUDIENCES.includes(fields.targetAudience)) strategy.targetAudience = fields.targetAudience;
  if (fields.status !== undefined) strategy.status = fields.status;
  if (fields.notes !== undefined) strategy.notes = String(fields.notes);
  projectService.update(projectId, { strategy_data: strategy });
  return getStrategySummary(projectId);
}

function toMarkdown(summary) {
  const s = summary;
  const lines = [];
  lines.push(`# 改编战略企划书\n`);
  lines.push(`- 载体形态：**${s.mediumType || '（未定）'}**`);
  lines.push(`- 目标观众：**${s.targetAudience || '（未定）'}**`);
  lines.push(`- 状态：${s.status || 'draft'}${s.version ? `（v${s.version}）` : ''}`);
  lines.push(`- 完成度：${Object.values(s.completionStatus || {}).filter(Boolean).length}/7\n`);
  for (const m of MODULES) {
    const mod = s.modules?.[m.key];
    lines.push(`## ${m.title} ${mod?.completed ? '✅' : ''}\n`);
    if (mod?.summary) lines.push(`> ${mod.summary}\n`);
    if (mod?.data) lines.push('```json\n' + JSON.stringify(mod.data, null, 2) + '\n```\n');
    const modDecisions = (s.decisions || []).filter((d) => d.module_key === m.key);
    if (modDecisions.length) {
      lines.push(`**决策（${modDecisions.length}）**`);
      for (const d of modDecisions) {
        lines.push(`- [${d.status}] ${d.decision_point}：${d.ai_suggestion}${d.user_decision ? ` → 拍板：${d.user_decision}` : ''}${d.user_reasoning ? `（理由：${d.user_reasoning}）` : ''}`);
      }
      lines.push('');
    }
  }
  return lines.join('\n');
}

function exportSummary(projectId, format = 'json') {
  const summary = getStrategySummary(projectId);
  if (format === 'markdown') return { format: 'markdown', text: toMarkdown(summary) };
  return { format: 'json', data: summary };
}

// ============ 汇总 ============

function getStrategySummary(projectId) {
  const strategy = getStrategy(projectId) || emptyScaffold();
  const decisions = listDecisions(projectId, {});
  recomputeCompletion(strategy, decisions);
  const completionStatus = {};
  for (const m of MODULES) completionStatus[m.key] = !!strategy.modules[m.key]?.completed;
  const isComplete = MODULES.every((m) => completionStatus[m.key]);
  // 当前生效的 text2text 配置（降级链第一档），供前端展示/切换
  const eff = (ai.getEffectiveConfigs ? ai.getEffectiveConfigs() : []).find((e) => e.api_type === 'text2text');
  return {
    ...strategy,
    decisions,
    completionStatus,
    isComplete,
    validation: validateStrategy(strategy),
    effectiveModel: eff
      ? { apiType: eff.api_type, label: eff.label, config: { id: eff.config?.id, name: eff.config?.name, modelType: eff.config?.model_type, endpoint: eff.config?.endpoint, isDefault: eff.config?.is_default === 1 } }
      : null,
  };
}

module.exports = {
  MODULES,
  getStrategy,
  getStrategySummary,
  generateStrategy,
  regenerateModule,
  decide,
  listDecisions,
  updateMeta,
  adaptationInjectionOf,
  exportSummary,
};
