/**
 * 项目服务：小说导入、AI 分析、改编稿生成
 */
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const ai = require('./aiClient');
const genLog = require('./generationLogService');
const { BASE_PROMPTS } = require('./systemPrompts');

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
  const allowed = ['title', 'author', 'genre', 'description', 'content', 'adapted_script', 'art_style', 'status', 'current_step', 'analysis_data', 'worldbuilding', 'strategy_data', 'prompts', 'emotion_arc', 'settings'];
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
  db.prepare('DELETE FROM adaptation_versions WHERE project_id = ?').run(id);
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

/** 各 AI 步骤默认系统提示词；用户在 UI 上可查看/调整（存入 projects.prompts 覆盖）。
 *  除 analysis/adaptation 外，各步骤默认值统一取自 systemPrompts.BASE_PROMPTS（单一来源）。 */
const PROMPT_DEFAULTS = {
  analysis: '你是一位资深的动画电影编剧和制片人。请对小说内容进行专业分析，为动画改编做准备。必须返回严格的 JSON，不要输出任何其他文字。',
  adaptation: '你是一位专业的影视编剧。请将小说改编为动画剧集剧本，保留核心情节，优化对白和画面感。',
  strategy: BASE_PROMPTS.strategy,
  episodes: BASE_PROMPTS.episodes,
  storyboard: BASE_PROMPTS.storyboard,
  h3: BASE_PROMPTS.h3,
  asset_extract: BASE_PROMPTS.asset_extract,
  asset_optimize: BASE_PROMPTS.asset_optimize,
};

/** 读取某项目已自定义的系统提示词（覆盖项），无则 {} */
function getPrompts(projectId) {
  const project = getById(projectId);
  if (!project) return {};
  const p = project.prompts;
  return (p && typeof p === 'object' && !Array.isArray(p)) ? p : {};
}

/** 某项目某步骤「实际生效」的系统提示词：项目覆盖 > PROMPT_DEFAULTS > BASE_PROMPTS。
 *  所有生成服务与 promptPreview 都走这里，保证「用户编辑的覆盖值 = 实际注入」，不再各自写死。 */
function systemPromptFor(projectId, key) {
  const override = getPrompts(projectId)[key];
  if (override) return override;
  return PROMPT_DEFAULTS[key] || BASE_PROMPTS[key] || '';
}

/** 项目设置（settings JSON）：目前含 use_editing_principles（分镜生成注入剪辑原则开关）。 */
function getSettings(projectId) {
  const project = getById(projectId);
  let s = {};
  try { s = JSON.parse(project?.settings || '{}') || {}; } catch { s = {}; }
  return (s && typeof s === 'object' && !Array.isArray(s)) ? s : {};
}

/** 合并更新项目设置（浅合并），返回更新后的项目行 */
function updateSettings(projectId, patch = {}) {
  const merged = { ...getSettings(projectId), ...patch };
  return update(projectId, { settings: merged });
}

/** 合并更新系统提示词覆盖项（key ∈ PROMPT_DEFAULTS：analysis/adaptation/strategy；空字符串视为恢复默认） */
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
  const temp = temperature != null ? Number(temperature) : 0.7;
  const callOpts = configId ? { configId } : {};
  const imagesArr = Array.isArray(images) ? images.filter(Boolean) : [];
  const resp = await ai.chatWithInfoAuto(
    { system, user: prompt, temperature: temp, images: imagesArr },
    callOpts
  );
  const raw = resp.text;
  if (!String(raw || '').trim()) {
    throw new Error('AI 分析结果为空（模型未返回内容）。请重试，或更换文生文模型。');
  }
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
 * 改编稿截断判定（与前端 AdaptationStepPanel.looksTruncated 同源）：
 * 结尾停在未收尾的标记 / 半句 / 分场，说明模型单次输出被 max_tokens 掐断。
 */
function looksTruncated(text) {
  const t = (text || '').trimEnd();
  if (!t) return false;
  const tail = t.slice(-32);
  if (/[，、；,;]$/.test(t)) return true;                        // 停在逗号/顿号/分号 = 半句（完整的中文文本不会这样收尾）
  if (/[一-鿿]$/.test(t) && !/[完终]$/.test(t)) return true;  // 停在一个汉字上 = 半字被掐断（如「然后——它咬住林」）；但「完/终」收尾是完结标记
  if (/[（(“『「]$/.test(t)) return true;                       // 停在未闭合括号/引号（直引号 " ' 开闭同形，不能判）
  if (/…{2,}/.test(tail)) return true;                          // 省略号收尾
  if (/未完待续|待续|（略）|\[略\]|此处省略/.test(tail)) return true;   // 显式"略"
  if (/#{1,6}\s*[^\n]*第[^\n]*[集幕][^\n]*$/.test(t)) return true;   // 正文戛然而止于分集/分场标题
  // 停在小节标签/标题行上（如「**【镜头2·中景】**」「### 【场景一】… · 日」）：标签后面必然还有正文。
  // 用户 v10 案例：结尾正是完整闭合的 **【镜头2·中景·林尘独行】**，成对 ** / 无标点异常，此前规则全部漏检。
  // 「【全剧终】【完】」这类完结标记是合法收尾，须排除。
  const lastLine = t.slice(t.lastIndexOf('\n') + 1);
  if (/^#{1,6}\s+\S/.test(lastLine) && !/完|终/.test(lastLine)) return true;
  const label = t.match(/(\*{0,2})【([^】]{0,30})】\1\s*$/) || t.match(/\*{0,2}\[([^\]\n]{1,30})\]\*{0,2}\s*$/);
  if (label && !/完|终|谢/.test(label[2] || label[3] || '')) return true;
  // 未闭合加粗：只看末尾 500 字。真实截断永远发生在输出末尾；正文中间残留的孤立 **（续写不会回头补闭合）
  // 若按全局计数会永久为奇数，导致截断误报永不消失
  if (((t.slice(-500).match(/\*\*/g) || []).length % 2) === 1) return true;
  if (/《[^》]*$/.test(t)) return true;                          // 未闭合书名号
  if (/[：—]$/.test(tail)) return true;                          // 停在未闭合冒号/破折号
  return false;
}

// 单次输出上限：默认 4096 tokens ≈ 5-6 千汉字，是改编稿写到一半被掐断的直接原因。
// 8192 为多数供应商兼容值；个别模型对过大 max_tokens 报 400 时自动降回 4096 重试。
const ADAPT_MAX_TOKENS = 8192;
// 截断续写轮数上限：每轮约 8-12k 汉字，24 轮封顶十几万~二十万字，足够覆盖「十几万字改编稿」目标
const ADAPT_MAX_CONTINUATIONS = 24;
// 续写时带给模型的已有内容上下文长度（末尾 N 字，足以接住剧情与格式）
const ADAPT_TAIL_CONTEXT = 2000;

/**
 * 生成影视化改编稿
 * 依据：原小说 + AI 分析 + 改编战略已拍板决策（硬前提，未拍板则拒绝生成）。
 * 战略拍板值作为剧本约束注入。
 */
async function generateAdaptation(projectId, opts = {}) {
  const project = getById(projectId);
  if (!project) throw new Error('项目不存在');
  const content = (opts.contentOverride && String(opts.contentOverride).trim()
    ? String(opts.contentOverride).trim()
    : (project.content || '')).slice(0, 12000);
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

  const temp = opts.temperature != null ? Number(opts.temperature) : 0.7;
  const imagesArr = Array.isArray(opts.images) ? opts.images.filter(Boolean) : [];
  const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : (() => {});
  const callKw = { system, temperature: temp, images: imagesArr };
  const explicit = opts.configId ? { configId: opts.configId } : undefined;

  // 单次调用；部分供应商对过大 max_tokens 直接 400，降回 4096 重试一次
  const callOnce = async (userText) => {
    try {
      return await ai.chatWithInfoAuto({ ...callKw, user: userText, maxTokens: ADAPT_MAX_TOKENS }, explicit);
    } catch (e) {
      const detail = `${e.message || ''} ${e.response?.data?.error?.message || e.response?.data?.message || ''}`;
      if (!/max_tokens|maximum|max tokens|too large|invalid value/i.test(detail)) throw e;
      console.warn('[Adaptation] max_tokens 可能超模型上限，降回 4096 重试:', detail.slice(0, 120));
      return ai.chatWithInfoAuto({ ...callKw, user: userText, maxTokens: 4096 }, explicit);
    }
  };

  // 首次生成
  onProgress(15, '正在生成改编稿...');
  let resp = await callOnce(prompt);
  let raw = String(resp.text || '');

  // 截断自动续写：单次输出被 max_tokens 掐断（停在半句/未闭合标记）时，带末尾上下文让模型无缝接着写，
  // 直到自然收尾或轮数上限（支撑十几万字级改编稿，单次调用任何模型都给不了这个量级）。
  // 续写条件按「最近一段输出是否被掐断」判定，而非全文全局判定：
  // 全文的未闭合标记计数一旦失衡就永远是失衡的（续写不会回头补早前的标记），全局检查会死循环拼垃圾。
  let rounds = 0;
  let prevAdd = '';
  let seg = raw; // 最近一段输出（首轮 = 首次生成的全文）
  while (rounds < ADAPT_MAX_CONTINUATIONS && looksTruncated(seg)) {
    rounds += 1;
    onProgress(Math.min(85, 20 + rounds * 3), `检测到输出被截断，第 ${rounds}/${ADAPT_MAX_CONTINUATIONS} 段续写中...`);
    let add = '';
    try {
      const tail = raw.slice(-ADAPT_TAIL_CONTEXT);
      const cont = await callOnce(`你正在撰写动画改编稿，上次输出在中途被截断。请从停笔处无缝续写：
- 先补完被截断的半句，再继续向下写
- 严禁重复/复述已有内容，严禁任何开场白、解释或总结
- 保持既有格式，场次编号顺延（【场景】【角色】【镜头】等标记照旧）
- 写到剧情自然完结处停笔；若内容仍未写完，可在段落边界停笔（系统会继续让你续写）
- 若上面已有内容其实已完整写完（没有半句被截断、没有未闭合标记），请只回复四个字：已完整

【改编稿已有内容（末尾片段）】
${tail}`);
      add = String(cont.text || '').trim();
      if (cont.configInfo) resp.configInfo = cont.configInfo;
    } catch (e) {
      // 续写失败不丢弃已有内容：带着当前稿完成入库，截断状态由前端提示
      console.warn('[Adaptation] 续写失败，使用已生成部分收尾:', e.message);
      break;
    }
    if (!add) break;
    // 逃生门：模型按约定回复「已完整」= 已有内容其实完整（裸汉字收尾等启发式的误报），直接收尾，不追加任何内容
    if (/^[（【\(\s]*已完整[】）\s]*$/.test(add)) break;
    add = add.replace(/^[（【]\s*已完整\s*[】）]\s*/, '');
    if (!add) break;
    // 防复述：若续写开头把发给它的末尾片段原样吐了回来，去掉重叠部分再拼接。
    // 比对上界到末尾上下文长度（模型可能整段复述 tail）；下限 1 字——半句被掐断时模型常只回吐几个字
    const maxK = Math.min(ADAPT_TAIL_CONTEXT, raw.length, add.length);
    for (let k = maxK; k >= 1; k -= 1) {
      if (raw.endsWith(add.slice(0, k))) { add = add.slice(k); break; }
    }
    if (!add.trim()) break; // 纯复述，无新内容
    // 防退化：与上一段完全相同 = 模型在原地打转，停止续写
    if (add === prevAdd) {
      console.warn('[Adaptation] 续写内容与上一段完全相同，视为模型退化，停止续写');
      break;
    }
    prevAdd = add;
    // 无缝拼接：去接缝空白，保留正文原样
    raw = raw.replace(/\s+$/, '') + add;
    seg = add;
  }
  if (rounds > 0) console.log(`[Adaptation] 截断续写完成：${rounds} 轮，最终 ${raw.length} 字`);

  // 模型返回空文本（未报错）时，绝不能拿空串覆盖已生成的改编稿——显式抛错，让调用方感知重试
  if (!String(raw || '').trim()) {
    const prevLen = (project.adapted_script || '').trim().length;
    throw new Error(
      `改编稿生成结果为空（模型未返回内容）。已保留现有改编稿${prevLen ? `（${prevLen} 字）` : ''}。请重试，或更换文生文模型。`
    );
  }

  // 记录「用什么生成的」
  try {
    genLog.log({
      project_id: projectId, content_type: 'adaptation', target_type: 'project', target_id: projectId,
      configInfo: resp.configInfo, prompt, params: { system, temperature: temp, continuations: rounds },
      summary: String(raw).slice(0, 200),
    });
  } catch (e) { console.warn('[GenLog] 改编记录失败:', e.message); }

  // 写入全文版本快照（失败不阻断主流程）
  try {
    const c = resp.configInfo || {};
    const script = raw.trim();
    db.prepare(`
      INSERT INTO adaptation_versions
        (id, project_id, version, script, config_id, config_name, model, provider,
         endpoint, temperature, system, content_len, summary, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now','localtime'))
    `).run(
      uuidv4(), projectId,
      (db.prepare('SELECT COALESCE(MAX(version),0) AS v FROM adaptation_versions WHERE project_id = ?').get(projectId)?.v || 0) + 1,
      script,
      c.config_id || '',
      c.name || c.config_name || '',
      c.model || '',
      c.provider || '',
      c.endpoint || '',
      String(temp),
      system,
      script.length,
      String(raw).slice(0, 200)
    );
  } catch (e) { console.warn('[Adaptation] 版本快照写入失败:', e.message); }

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

// ============ 改编稿版本快照 ============

/** 计算某项目改编稿的下一个版本号（现有 MAX+1） */
function nextAdaptationVersion(projectId) {
  const row = db.prepare('SELECT COALESCE(MAX(version),0) AS v FROM adaptation_versions WHERE project_id = ?').get(projectId);
  return (row?.v || 0) + 1;
}

/**
 * 最新版本改编稿元信息（不含全文，供列表/徽标展示）
 * @returns {{version, config_id, config_name, model, provider, endpoint, temperature, content_len, created_at, has_script}|null}
 *   无任何版本返回 null。
 */
function adaptationMeta(projectId) {
  const cur = db.prepare('SELECT adapted_script FROM projects WHERE id = ?').get(projectId)?.adapted_script || '';
  const rows = db.prepare(
    `SELECT version, config_id, config_name, model, provider, endpoint, temperature,
            content_len, created_at, script
     FROM adaptation_versions WHERE project_id = ? ORDER BY version DESC`
  ).all(projectId);
  if (!rows.length) return null;
  // 优先取与当前改编稿全文一致的版本（恢复旧版本后最新行 ≠ 当前展示的稿子）；
  // 对不上（如旧版无快照/手工改过）时退回最新有全文的行，再退回最新行
  const row = (cur && rows.find((r) => r.script === cur))
    || rows.find((r) => r.script && r.script.length)
    || rows[0];
  return {
    version: row.version,
    config_id: row.config_id,
    config_name: row.config_name,
    model: row.model,
    provider: row.provider,
    endpoint: row.endpoint,
    temperature: row.temperature,
    content_len: row.content_len,
    created_at: row.created_at,
    has_script: !!(row.script && row.script.length),
  };
}

/**
 * 全部改编稿历史版本，最新在前
 * @returns {Array<{id, version, config_name, model, provider, endpoint, temperature, content_len, summary, created_at, script}>}
 */
function adaptationHistory(projectId) {
  // 只列有全文快照的版本：空响应行（模型偶发回空，见 generateAdaptation 空文本守卫）没有可恢复内容，
  // 列出来只会是「0字 / 无全文」噪音
  return db.prepare(
    `SELECT id, version, config_name, model, provider, endpoint, temperature, content_len,
            summary, created_at, script
     FROM adaptation_versions
     WHERE project_id = ? AND length(COALESCE(script, '')) > 0
     ORDER BY version DESC`
  ).all(projectId);
}

/**
 * 恢复某历史版本：不删除原历史行，把该行 script 作为新的一条「当前版本」插入，
 * 并把 projects.adapted_script 更新为该 script。
 * @returns {object} 更新后的项目
 */
function restoreAdaptation(projectId, versionId) {
  const src = db.prepare('SELECT * FROM adaptation_versions WHERE id = ?').get(versionId);
  if (!src) throw new Error('版本不存在');
  const script = src.script || '';
  if (!script) throw new Error('该版本无全文快照，无法恢复');
  db.prepare(`
    INSERT INTO adaptation_versions
      (id, project_id, version, script, config_id, config_name, model, provider,
       endpoint, temperature, system, content_len, summary, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now','localtime'))
  `).run(
    uuidv4(), projectId, nextAdaptationVersion(projectId), script,
    src.config_id, src.config_name, src.model, src.provider, src.endpoint,
    src.temperature, src.system, script.length, src.summary
  );
  update(projectId, { adapted_script: script });
  return getById(projectId);
}

module.exports = { list, getById, create, update, remove, analyzeNovel, generateAdaptation, deriveEmotionArc, adaptationMeta, adaptationHistory, restoreAdaptation, PROMPT_DEFAULTS, getPrompts, systemPromptFor, updatePrompts, getSettings, updateSettings, workingTextOf, buildMustKeepList };
