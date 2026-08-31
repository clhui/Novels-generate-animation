/**
 * 项目服务：小说导入、AI 分析、改编稿生成
 */
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const ai = require('./aiClient');
const genLog = require('./generationLogService');

// ============ CRUD ============

function list() {
  return db.prepare('SELECT * FROM projects ORDER BY updated_at DESC').all().map((p) => {
    ['analysis_data', 'worldbuilding', 'strategy_data', 'prompts'].forEach((f) => {
      if (p[f] && typeof p[f] === 'string') {
        try { p[f] = JSON.parse(p[f]); } catch { p[f] = {}; }
      }
    });
    return p;
  });
}

function getById(id) {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  if (!project) return null;
  // 反序列化 JSON 字段
  ['analysis_data', 'worldbuilding', 'strategy_data', 'prompts'].forEach((f) => {
    if (project[f] && typeof project[f] === 'string') {
      try { project[f] = JSON.parse(project[f]); } catch { project[f] = {}; }
    }
  });
  return project;
}

function create({ title, author = '', genre = '', content = '', description = '' }) {
  const id = uuidv4();
  db.prepare(`
    INSERT INTO projects (id, title, author, genre, description, content, status, current_step)
    VALUES (?, ?, ?, ?, ?, ?, 'draft', 1)
  `).run(id, title, author, genre, description, content);
  return getById(id);
}

function update(id, fields) {
  const allowed = ['title', 'author', 'genre', 'description', 'content', 'adapted_script', 'art_style', 'status', 'current_step', 'analysis_data', 'worldbuilding', 'strategy_data', 'prompts', 'emotion_arc'];
  const sets = [];
  const vals = [];
  for (const k of allowed) {
    if (fields[k] !== undefined) {
      sets.push(`${k} = ?`);
      vals.push(typeof fields[k] === 'object' ? JSON.stringify(fields[k]) : fields[k]);
    }
  }
  if (sets.length === 0) return getById(id);
  sets.push('updated_at = datetime(\'now\',\'localtime\')');
  vals.push(id);
  db.prepare(`UPDATE projects SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
  return getById(id);
}

function remove(id) {
  ['assets', 'episodes', 'scenes', 'tasks', 'strategy_decisions'].forEach((t) => {
    db.prepare(`DELETE FROM ${t} WHERE project_id = ?`).run(id);
  });
  genLog.removeByProject(id);
  db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  return { success: true };
}

// ============ AI 分析 ============

/**
 * 下游「需要全文」步骤的文本源：优先用改编稿，无则回退原小说。
 * 原小说仅在导入/生成改编稿时作为依据（generateAdaptation），不再直接驱动后续流程。
 */
function workingTextOf(project) {
  const adapted = (project.adapted_script || '').trim();
  const content = (project.content || '').trim();
  return adapted || content;
}

/**
 * 从 AI 分析结果推导「改编稿必须保留」的关键细节清单。
 * 改编稿是后续所有步骤的基线，若省略这些，角色/场景/风格全链路都会失真。
 * 只取分析里明确识别出的实体与设定，作为 prompt 的「必须保留」硬约束。
 */
function buildMustKeepList(analysis = {}) {
  const lines = [];
  const chars = (analysis.characters || []).filter((c) => c.name);
  if (chars.length) {
    lines.push('角色（姓名、外貌、性格、声音、人物关系均须保留）：' + chars.map((c) =>
      `${c.name}${c.appearance ? '（外貌:' + c.appearance + '）' : ''}${c.personality ? '（性格:' + c.personality + '）' : ''}${c.voice ? '（声音:' + c.voice + '）' : ''}${c.relationship ? '（关系:' + c.relationship + '）' : ''}`
    ).join('；'));
  }
  const wb = analysis.worldbuilding || {};
  if (wb.rules) lines.push(`世界观规则（必须保留）：${wb.rules}`);
  const locs = (wb.locations || []).filter((l) => l.name);
  if (locs.length) lines.push('场景地点（必须保留）：' + locs.map((l) => `${l.name}${l.description ? '（' + l.description + '）' : ''}`).join('；'));
  if (wb.timeline) lines.push(`时间线：${wb.timeline}`);
  if (analysis.structure?.climax) lines.push(`高潮点（必须完整保留）：${analysis.structure.climax}`);
  if (analysis.artStyle) lines.push(`艺术风格：${analysis.artStyle}`);
  return lines.join('\n');
}

/** 各 AI 步骤默认系统提示词；用户在 UI 上可查看/调整（存入 projects.prompts 覆盖） */
const PROMPT_DEFAULTS = {
  analysis: '你是一位资深的动画电影编剧和制片人。请对小说内容进行专业分析，为动画改编做准备。必须返回严格的 JSON，不要输出任何其他文字。',
  adaptation: '你是一位专业的影视编剧。请将小说改编为动画剧集剧本，保留核心情节，优化对白和画面感。',
};

/** 读取某项目已自定义的系统提示词（覆盖项），无则 {} */
function getPrompts(projectId) {
  const project = getById(projectId);
  if (!project) return {};
  const p = project.prompts;
  return (p && typeof p === 'object' && !Array.isArray(p)) ? p : {};
}

/** 合并更新系统提示词覆盖项（key ∈ {analysis, adaptation}；空字符串视为恢复默认） */
function updatePrompts(projectId, overrides = {}) {
  const project = getById(projectId);
  if (!project) return null;
  const merged = { ...(project.prompts || {}) };
  for (const key of Object.keys(PROMPT_DEFAULTS)) {
    if (overrides[key] !== undefined) {
      const v = String(overrides[key] || '').trim();
      if (v) merged[key] = v;
      else delete merged[key]; // 空 → 恢复默认
    }
  }
  return update(projectId, { prompts: merged });
}

/**
 * 分析小说：结构/角色/世界观/风格
 * @param {object} opts {configId?, temperature?, contentOverride?, images?}
 *   configId 指定 text2text 配置（跳过降级链）；contentOverride 覆盖待分析文本（留空用全文）；
 *   images 参考图（URL / data URI / /uploads 路径），传给多模态模型做视觉分析
 */
async function analyzeNovel(projectId, opts = {}) {
  const project = getById(projectId);
  if (!project) throw new Error('项目不存在');
  const content = String(opts.contentOverride != null && String(opts.contentOverride).trim()
    ? opts.contentOverride
    : workingTextOf(project)).slice(0, 12000);
  if (!content.trim()) throw new Error('项目没有小说内容，请先导入小说');

  const system = getPrompts(projectId).analysis || PROMPT_DEFAULTS.analysis;
  const prompt = `请分析以下小说内容，返回 JSON：
{
  "structure": {"threeAct": "三幕结构概述", "climax": "高潮点", "themes": ["主题1"]},
  "characters": [{"name": "角色名", "role": "主角/配角", "personality": "性格", "appearance": "外貌描述", "voice": "声音特征", "relationship": "与其他角色的关系"}],
  "worldbuilding": {"rules": "世界观规则", "locations": [{"name": "地点名", "description": "描述"}], "timeline": "时间线"},
  "artStyle": "适合的动画艺术风格建议",
  "summary": "200字以内的故事梗概"
}

小说内容：
${content}`;

  const { configId, temperature, images } = opts || {};
  const temp = temperature != null ? Number(temperature) : 0.4;
  const callOpts = configId ? { configId } : {};
  const imagesArr = Array.isArray(images) ? images.filter(Boolean) : [];
  const resp = await ai.chatWithInfoAuto(
    { system, user: prompt, temperature: temp, images: imagesArr },
    callOpts
  );
  const raw = resp.text;
  const result = ai.extractJson(raw, {
    structure: {}, characters: [], worldbuilding: { locations: [] }, artStyle: '', summary: '',
  });

  // 记录「用什么生成的」
  try {
    genLog.log({
      project_id: projectId, content_type: 'analysis', target_type: 'project', target_id: projectId,
      configInfo: resp.configInfo, prompt, params: { system, temperature: temp, images: imagesArr.length },
      summary: String(result.summary || '').slice(0, 200),
    });
  } catch (e) { console.warn('[GenLog] 分析记录失败:', e.message); }

  // 保存分析结果
  update(projectId, {
    analysis_data: result,
    worldbuilding: result.worldbuilding || {},
    art_style: result.artStyle || '',
  });

  // 自动创建角色资产（不生成图片，只建立基础档案）
  for (const ch of (result.characters || [])) {
    if (!ch.name) continue;
    const existing = db.prepare(
      "SELECT id FROM assets WHERE project_id = ? AND type = 'character' AND name = ?"
    ).get(projectId, ch.name);
    if (existing) continue;
    const id = uuidv4();
    db.prepare(`
      INSERT INTO assets (id, project_id, type, name, description, appearance_prompt,
        personality_prompt, voice_prompt, status)
      VALUES (?, ?, 'character', ?, ?, ?, ?, ?, 'pending')
    `).run(
      id, projectId, ch.name,
      ch.personality ? `${ch.personality}${ch.relationship ? '。关系：' + ch.relationship : ''}` : '',
      ch.appearance || '',
      ch.personality || '',
      ch.voice || ''
    );
  }

  // 自动创建场景资产
  for (const loc of ((result.worldbuilding || {}).locations || [])) {
    if (!loc.name) continue;
    const existing = db.prepare(
      "SELECT id FROM assets WHERE project_id = ? AND type = 'scene' AND name = ?"
    ).get(projectId, loc.name);
    if (existing) continue;
    const id = uuidv4();
    db.prepare(`
      INSERT INTO assets (id, project_id, type, name, description, status)
      VALUES (?, ?, 'scene', ?, ?, 'pending')
    `).run(id, projectId, loc.name, loc.description || '');
  }

  return getById(projectId);
}

/**
 * 生成影视化改编稿
 * 依据：原小说 + AI 分析 + 改编战略已拍板决策（硬前提，未拍板则拒绝生成）。
 * 战略拍板值作为剧本约束注入。
 */
async function generateAdaptation(projectId) {
  const project = getById(projectId);
  if (!project) throw new Error('项目不存在');
  const content = (project.content || '').slice(0, 12000);
  const analysis = typeof project.analysis_data === 'string' ? JSON.parse(project.analysis_data || '{}') : (project.analysis_data || {});

  // 改编战略已拍板决策是改编稿的硬前提（延迟 require 规避 strategyService→projectService 循环依赖）
  let strategyInjection = '';
  try {
    const strategyService = require('./strategyService');
    strategyInjection = strategyService.adaptationInjectionOf(project);
  } catch (e) { throw new Error('改编战略读取失败: ' + e.message); }
  if (!strategyInjection) {
    throw new Error('请先在「改编战略」步骤完成企划书与模块拍板，再生成改编稿');
  }

  const system = getPrompts(projectId).adaptation || PROMPT_DEFAULTS.adaptation;
  const mustKeep = buildMustKeepList(analysis);
  const prompt = `请基于以下小说内容、结构分析和改编战略决策，生成动画改编稿（分场次，带镜头提示）。

【最高原则】完整保留原小说必须保留的细节，细节保真优先于一切，绝不为压缩字数而省略关键信息。

${mustKeep ? `【必须保留清单】以下内容在改编稿中必须逐项完整呈现，不得省略：
${mustKeep}\n` : ''}
【结构分析】
${JSON.stringify(analysis.structure || {})}
【角色】
${JSON.stringify((analysis.characters || []).map(c => c.name))}
${strategyInjection ? `【改编战略决策（必须遵循）】
${strategyInjection}` : ''}
【小说内容】
${content}

【改编稿要求】
- 分幕分场，每场标注【场景】【角色】【镜头】提示
- 必须保留原小说里所有关键细节：人名、人物外貌/性格关系、世界观规则、核心场景、时间线、高潮情节、关键台词
- 只把生硬叙述改写为可拍摄画面，不得删减关键剧情与伏笔
- 遵循改编战略的载体形态、风格、叙事等已拍板约束
- 篇幅由内容完整度决定：需完整覆盖以上内容，输出字数不设上限，交给模型按需展开，不以字数衡量质量`;

  const resp = await ai.chatWithInfoAuto({ system, user: prompt, temperature: 0.7 });
  const raw = resp.text;

  // 记录「用什么生成的」
  try {
    genLog.log({
      project_id: projectId, content_type: 'adaptation', target_type: 'project', target_id: projectId,
      configInfo: resp.configInfo, prompt, params: { system, temperature: 0.7 },
      summary: String(raw).slice(0, 200),
    });
  } catch (e) { console.warn('[GenLog] 改编记录失败:', e.message); }

  return update(projectId, { adapted_script: raw.trim() });
}

/**
 * 从改编稿提炼全篇「情绪弧线」（每个情绪节段的 主导情绪 + 心境转变），写回 projects.emotion_arc。
 * 供后续剧集/分镜按情绪弧线给每个镜头落情绪，并让 H3 提示词的运镜/焦点去呼应。
 */
async function deriveEmotionArc(projectId) {
  const project = getById(projectId);
  if (!project) throw new Error('项目不存在');
  const script = (project.adapted_script || '').trim();
  if (!script) throw new Error('请先生成改编稿，再提炼情绪弧线');
  const system = '你是动画编剧。分析改编稿，提炼全篇「情绪弧线」：按剧情推进输出每个情绪节段的主导情绪与到下一段的心境转变。必须返回严格的 JSON 数组。';
  const user = `改编稿如下。请按剧情推进提炼 4-8 个情绪节段（如 开场/发展/冲突/高潮/收尾），每段给出主导情绪与到下一段的心境转变。情绪词要能服务于镜头语言（运镜/焦点）选择。

改编稿（节选前 6000 字）：
${script.slice(0, 6000)}

输出 JSON 数组（字段：segment/mood/shift）：
[{"segment":"开场","mood":"压抑","shift":"→ 悬疑"}]
要求：segment 用中文短标签（如 开场/发展/冲突/高潮/收尾）；mood 用 2-4 字情绪词（压抑/紧张/温馨/悲伤/决绝等）；shift 写「→ 下一情绪」；mood 用于驱动运镜/焦点手法选择。`;
  const resp = await ai.chatWithInfoAuto({ system, user, temperature: 0.5 });
  const arr = ai.extractJson(resp.text, []);
  const arc = Array.isArray(arr) ? arr.filter((b) => b && b.mood).slice(0, 8) : [];
  try {
    genLog.log({
      project_id: projectId, content_type: 'emotion_arc', target_type: 'project', target_id: projectId,
      configInfo: resp.configInfo, prompt: user, summary: `情绪弧线 ${arc.length} 段`,
    });
  } catch (e) { console.warn('[GenLog] 情绪弧线记录失败:', e.message); }
  return update(projectId, { emotion_arc: JSON.stringify(arc) });
}

module.exports = { list, getById, create, update, remove, analyzeNovel, generateAdaptation, deriveEmotionArc, PROMPT_DEFAULTS, getPrompts, updatePrompts, workingTextOf, buildMustKeepList };
