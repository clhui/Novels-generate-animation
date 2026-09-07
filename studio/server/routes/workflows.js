/**
 * ComfyUI 工作流管理路由
 * workflows 表：ComfyUI API 格式模板（内置 builtin / 自定义 custom）
 * 内置工作流只读（不可删/不可改 JSON），可复制为自定义
 */
const { Router } = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const { seedBuiltinWorkflows, normalizeWorkflow, countNodes } = require('../services/seedBuiltin');
const { injectionCoverage } = require('../services/workflowCoverage');

const router = Router();

function parseJson(str, fallback) {
  try { return JSON.parse(str); } catch { return fallback; }
}

/**
 * 缺必填参数注入目标 → 400 阻断保存（强制体检：不要跑起来才发现参数进不了工作流）。
 * cov 为 null（非 workflow_scenario 能力）或解析失败时放行，不拦正常保存。
 */
function blockOnMissingCoverage(res, wf, mapping, capKey) {
  if (!capKey) return true;
  try {
    const cov = injectionCoverage(wf, mapping, capKey);
    if (!cov || cov.missing.length === 0) return true;
    const items = cov.required.filter((r) => !r.ok).map((r) => `${r.label}（${r.key}）`);
    res.status(400).json({
      error: `工作流缺少以下必填参数的注入目标：${items.join('、')}。请补全参数映射，或改用含相应节点/占位符的工作流。`,
      missing: cov.missing,
      coverage: cov,
    });
    return false;
  } catch {
    return true;
  }
}

/** 归一化工作流 JSON 为节点 map，并自动注入 [TEXT_PROMPT]/[NEGATIVE_PROMPT] 占位符 */
async function normalizeWithPlaceholders(raw, baseUrl) {
  let wf = await normalizeWorkflow(raw, baseUrl);
  if (!wf || typeof wf !== 'object') throw new Error('无效的工作流 JSON');

  // 扫描 CLIPTextEncode 节点，自动注入占位符
  let positiveNode = null;
  let negativeNode = null;
  const nodes = Object.entries(wf);
  for (const [id, node] of nodes) {
    if (node?.class_type === 'CLIPTextEncode' && node?.inputs?.text) {
      if (!positiveNode) positiveNode = { id, node };
      else if (!negativeNode) negativeNode = { id, node };
    }
  }
  if (positiveNode && typeof positiveNode.node.inputs.text === 'string' && !positiveNode.node.inputs.text.includes('[TEXT_PROMPT]')) {
    positiveNode.node.inputs.text = '[TEXT_PROMPT]';
  }
  if (negativeNode && typeof negativeNode.node.inputs.text === 'string' && !negativeNode.node.inputs.text.includes('[NEGATIVE_PROMPT]')) {
    negativeNode.node.inputs.text = '[NEGATIVE_PROMPT]';
  }

  // 推导 node_mapping
  const mapping = {};
  if (positiveNode) mapping.prompt = { nodeId: positiveNode.id, fieldName: 'text', classType: 'CLIPTextEncode', paramLabel: '正向提示词' };
  if (negativeNode) mapping.negativePrompt = { nodeId: negativeNode.id, fieldName: 'text', classType: 'CLIPTextEncode', paramLabel: '反向提示词' };

  return { wf, nodeCount: countNodes(wf), nodeMapping: mapping };
}

// 工作流列表
router.get('/', (req, res) => {
  const { scenario_type, source } = req.query;
  const params = [];
  let where = '';
  if (scenario_type) { where += ' AND w.scenario_type = ?'; params.push(scenario_type); }
  if (source) { where += ' AND w.source = ?'; params.push(source); }
  const rows = db.prepare(`
    SELECT w.id, w.name, w.scenario_type, w.node_count, w.mapped_params, w.description,
           w.enabled, w.source, w.tags, w.created_at, w.updated_at,
           (SELECT COUNT(*) FROM workflow_presets p WHERE p.workflow_id = w.id) AS preset_count
    FROM workflows w
    WHERE 1=1 ${where}
    ORDER BY w.enabled DESC, w.source ASC, w.created_at DESC
  `).all(...params);
  res.json(rows);
});

// ============ 从 ComfyUI 历史记录拉取工作流（必须在 /:id 之前） ============

/**
 * 从 ComfyUI history 提取工作流（API 格式节点 map）
 * prompt 数组约定: [number, promptId, nodeMap, extraData, ...]
 *  - prompt[1] = node map（API 格式 {nodeId: {class_type, inputs}}）
 *  - prompt[2] = node map（部分版本）
 *  - prompt[3].extra_pnginfo.workflow = UI 工作流（nodes 数组，完整）
 */
function extractWorkflowFromHistory(record) {
  const p = record?.prompt;
  if (!Array.isArray(p)) return null;
  // 优先级 1: UI workflow（nodes 数组，最完整）
  if (p[3]?.extra_pnginfo?.workflow) return { format: 'ui', wf: p[3].extra_pnginfo.workflow };
  // 优先级 2: API 节点 map
  for (const idx of [1, 2]) {
    if (p[idx] && typeof p[idx] === 'object') {
      const keys = Object.keys(p[idx]);
      if (keys.some((k) => p[idx][k]?.class_type || p[idx][k]?.type)) {
        return { format: 'api', wf: p[idx] };
      }
    }
  }
  return null;
}

// 列出 ComfyUI 历史记录（最近运行的工作流）
router.get('/history', async (req, res) => {
  const settings = require('../services/settingsService');
  const globalEndpoint = settings.get('comfyui_endpoint', '');
  const endpoint = req.query.endpoint || req.headers['x-comfyui-endpoint'] || globalEndpoint || 'http://127.0.0.1:8188';
  const axios = require('axios');
  try {
    const base = endpoint.replace(/\/$/, '');
    const resp = await axios.get(`${base}/history`, { timeout: 15000 });
    const entries = [];
    for (const [promptId, r] of Object.entries(resp.data || {})) {
      const ext = extractWorkflowFromHistory(r);
      if (!ext) continue;
      const p = r.prompt || [];
      let nodeCount = 0;
      if (ext.format === 'ui' && Array.isArray(ext.wf.nodes)) nodeCount = ext.wf.nodes.length;
      else if (ext.format === 'api') nodeCount = Object.keys(ext.wf).filter((k) => ext.wf[k]?.class_type || ext.wf[k]?.type).length;
      // 时间戳：ComfyUI create_time 可能是秒或毫秒
      let ts = p[3]?.create_time;
      let timeStr = '';
      if (typeof ts === 'number') {
        // 13 位是毫秒，10 位是秒
        const ms = ts > 1e12 ? ts : ts * 1000;
        const d = new Date(ms);
        timeStr = isNaN(d.getTime()) ? '' : d.toLocaleString('zh-CN', { hour12: false });
      }
      entries.push({
        promptId,
        status: r.status?.status_str || 'unknown',
        nodeCount,
        time: timeStr,
        format: ext.format,
      });
    }
    // 按时间倒序（无时间的放前面）
    entries.sort((a, b) => (b.time || '').localeCompare(a.time || ''));
    res.json({ success: true, entries: entries.slice(0, 30), endpoint: base });
  } catch (e) {
    res.status(500).json({ success: false, error: `无法连接 ComfyUI (${endpoint}): ${e.message}` });
  }
});

// 从历史记录导入指定 promptId 的工作流（导入到配置流程）
router.post('/history/:promptId/import', async (req, res) => {
  const settings = require('../services/settingsService');
  const globalEndpoint = settings.get('comfyui_endpoint', '');
  const endpoint = req.body?.endpoint || globalEndpoint || 'http://127.0.0.1:8188';
  const { name, scenario_type } = req.body || {};
  const axios = require('axios');
  try {
    const base = endpoint.replace(/\/$/, '');
    const resp = await axios.get(`${base}/history/${req.params.promptId}`, { timeout: 15000 });
    const record = resp.data?.[req.params.promptId];
    if (!record) return res.status(404).json({ success: false, error: '历史记录不存在' });
    const ext = extractWorkflowFromHistory(record);
    if (!ext) return res.status(400).json({ success: false, error: '历史记录中没有可提取的工作流' });

    // 归一化为节点 map 并注入占位符（传入 endpoint 让转换器拉取节点定义、保留 widget 值）
    let norm;
    try {
      norm = await normalizeWithPlaceholders(ext.wf, base);
    } catch (e) {
      return res.status(400).json({ success: false, error: `工作流转换失败: ${e.message}` });
    }

    const id = uuidv4();
    const displayName = name || `历史导入_${req.params.promptId.slice(0, 8)}`;
    const scenario = scenario_type || inferScenario(norm.wf);
    const mapping = norm.nodeMapping;
    db.prepare(`
      INSERT INTO workflows (id, name, scenario_type, workflow_json, node_mapping, node_count, mapped_params, description, source, tags, enabled)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'custom', '[]', 1)
    `).run(
      id, displayName, scenario, JSON.stringify(norm.wf), JSON.stringify(mapping), norm.nodeCount,
      JSON.stringify(Object.keys(mapping)), `从 ComfyUI 历史 ${req.params.promptId.slice(0, 12)} 导入`,
    );
    res.status(201).json({ success: true, workflow: db.prepare('SELECT * FROM workflows WHERE id = ?').get(id) });
  } catch (e) {
    res.status(500).json({ success: false, error: `导入失败: ${e.message}` });
  }
});

// 获取历史记录的工作流 JSON（不保存，供配置向导加载）
router.get('/history/:promptId/raw', async (req, res) => {
  const settings = require('../services/settingsService');
  const globalEndpoint = settings.get('comfyui_endpoint', '');
  const endpoint = req.query.endpoint || globalEndpoint || 'http://127.0.0.1:8188';
  const axios = require('axios');
  try {
    const base = endpoint.replace(/\/$/, '');
    const resp = await axios.get(`${base}/history/${req.params.promptId}`, { timeout: 15000 });
    const record = resp.data?.[req.params.promptId];
    if (!record) return res.status(404).json({ success: false, error: '历史记录不存在' });
    const ext = extractWorkflowFromHistory(record);
    if (!ext) return res.status(400).json({ success: false, error: '历史记录中没有可提取的工作流' });
    res.json({ success: true, workflow: ext.wf });
  } catch (e) {
    res.status(500).json({ success: false, error: `加载失败: ${e.message}` });
  }
});

// 获取 ComfyUI 节点定义（参数映射用：列出节点的输入字段）
router.get('/node-info/:nodeType', async (req, res) => {
  const settings = require('../services/settingsService');
  const globalEndpoint = settings.get('comfyui_endpoint', '');
  const endpoint = req.query.endpoint || globalEndpoint || 'http://127.0.0.1:8188';
  const axios = require('axios');
  try {
    const base = endpoint.replace(/\/$/, '');
    const resp = await axios.get(`${base}/object_info/${encodeURIComponent(req.params.nodeType)}`, { timeout: 15000 });
    const nodeDef = resp.data?.[req.params.nodeType];
    if (!nodeDef) return res.status(404).json({ success: false, error: `节点 ${req.params.nodeType} 未找到` });
    const inputNames = Object.keys(nodeDef.input?.required || {}).concat(Object.keys(nodeDef.input?.optional || {}));
    const inputs = { ...nodeDef.input?.required, ...nodeDef.input?.optional };
    res.json({ success: true, nodeType: req.params.nodeType, inputNames, inputs });
  } catch (e) {
    res.status(500).json({ success: false, error: `获取节点定义失败: ${e.message}` });
  }
});

// ============ 从 ComfyUI 用户工作流目录读取模板 ============

/**
 * 返回「当前生效」的那个 ComfyUI 安装的用户工作流目录（单元素数组）：
 *  1. 显式设置 comfyui_user_dir 最高优先
 *  2. 与 comfyui_endpoint 端口匹配的安装（用户实际在用的 ComfyUI，按 user/comfyui_<port>.log 识别）
 *  3. 以上都没有 → 第一个发现的安装
 * 只返回一个，不合并多个安装——这样在 ComfyUI 里删除用户工作流能立即反映。
 */
function findComfyUIUserDirs() {
  const fs = require('fs');
  const path = require('path');
  const settings = require('../services/settingsService');

  // 1) 显式指定（最高优先）
  const configured = settings.get('comfyui_user_dir', '');
  if (configured && fs.existsSync(configured)) {
    const wf = [`${configured}/default/workflows`, `${configured}/workflows`].find((p) => fs.existsSync(p)) || `${configured}/default/workflows`;
    return [{ userDir: configured, workflowsDir: wf, install: '自定义' }];
  }

  // 当前 ComfyUI 端口（如 comfyui_endpoint=http://127.0.0.1:8191 → 8191）
  let endpointPort = '';
  try { endpointPort = new URL(settings.get('comfyui_endpoint', '')).port || ''; } catch {}

  // 2) 扫描 I:/PycharmProjects 下的 ComfyUI* 安装，匹配当前端口的排最前
  const candidates = [];
  const scanRoot = 'I:/PycharmProjects';
  if (fs.existsSync(scanRoot)) {
    for (const entry of fs.readdirSync(scanRoot)) {
      if (!/^ComfyUI/i.test(entry)) continue;
      const userDir = `${scanRoot}/${entry}/user`;
      if (!fs.existsSync(userDir)) continue;
      const workflowsDir = [`${userDir}/default/workflows`, `${userDir}/workflows`].find((p) => fs.existsSync(p));
      const hasLog = endpointPort ? fs.existsSync(path.join(userDir, `comfyui_${endpointPort}.log`)) : false;
      candidates.push({ userDir, workflowsDir, install: entry, matchesEndpoint: hasLog });
    }
  }
  candidates.sort((a, b) => (b.matchesEndpoint ? 1 : 0) - (a.matchesEndpoint ? 1 : 0));
  const chosen = candidates[0];
  if (!chosen) return [];
  return [{
    userDir: chosen.userDir,
    workflowsDir: chosen.workflowsDir || `${chosen.userDir}/default/workflows`,
    install: chosen.install,
  }];
}

// 列出 ComfyUI 用户保存的工作流模板（用 ComfyUI API 列，与前端一致、能反映删除；内容从本地读）
router.get('/user-templates', async (req, res) => {
  const fs = require('fs');
  const path = require('path');
  const axios = require('axios');
  const settings = require('../services/settingsService');
  const dirs = findComfyUIUserDirs();
  if (dirs.length === 0) return res.status(404).json({ success: false, error: '未找到 ComfyUI 用户目录' });
  const d = dirs[0];
  // 用 ComfyUI API 列用户工作流（用户实际在用的那个 ComfyUI），失败回退目录扫描
  const base = (settings.get('comfyui_endpoint', '') || '').replace(/\/$/, '');
  let files;
  try {
    const r = await axios.get(`${base}/userdata`, { params: { dir: 'workflows' }, timeout: 8000 });
    files = (Array.isArray(r.data) ? r.data : []).filter((f) => String(f).endsWith('.json'));
  } catch (e) {
    try { files = fs.readdirSync(d.workflowsDir).filter((f) => f.endsWith('.json')); } catch { files = []; }
  }
  const templates = files.map((f) => {
    const full = path.join(d.workflowsDir, f);
    let stat;
    try { stat = fs.statSync(full); } catch { stat = { size: 0, mtime: new Date(0) }; }
    let nodeCount = 0;
    let name = f.replace(/\.json$/i, '').replace(/\.app$/i, '');
    try {
      const raw = JSON.parse(fs.readFileSync(full, 'utf-8'));
      if (Array.isArray(raw.nodes)) nodeCount = raw.nodes.length;
      else if (raw && typeof raw === 'object') nodeCount = Object.keys(raw).filter((k) => raw[k]?.class_type || raw[k]?.type).length;
      if (raw.name) name = raw.name;
    } catch {}
    return { filename: f, name, nodeCount, isApp: f.endsWith('.app.json'), size: stat.size, mtime: stat.mtime.toISOString(), install: d.install };
  });
  res.json({ success: true, templates, workflowsDir: d.workflowsDir, userDir: d.userDir, installs: [{ install: d.install, userDir: d.userDir, workflowsDir: d.workflowsDir }] });
});

// 获取用户保存的某个工作流 JSON（跨安装搜索，找不到再 404）
router.get('/user-templates/:filename', (req, res) => {
  const fs = require('fs');
  const path = require('path');
  const dirs = findComfyUIUserDirs();
  if (dirs.length === 0) return res.status(404).json({ success: false, error: '未找到 ComfyUI 用户目录' });
  for (const d of dirs) {
    const file = path.join(d.workflowsDir, req.params.filename);
    if (!fs.existsSync(file)) continue;
    try {
      const raw = JSON.parse(fs.readFileSync(file, 'utf-8'));
      return res.json({ success: true, workflow: raw, filename: req.params.filename, install: d.install });
    } catch (e) {
      return res.status(500).json({ success: false, error: `解析失败: ${e.message}` });
    }
  }
  return res.status(404).json({ success: false, error: '工作流文件不存在' });
});

/** 从工作流节点推断场景类型（按 class_type 特征） */
function inferScenario(wf) {
  const types = Object.values(wf || {}).map((n) => n?.class_type || '');
  const has = (re) => types.some((t) => re.test(t));
  // 参考生视频优先判定：MiniMax H3 / Sonic Ref2VA 等参考视频生成工作流含 LoadImage，
  // 必须先于 image2image 的 LoadImage 判定，否则被误判为图生图
  if (has(/MiniMaxH3|Ref2VA|RefVideo|VideoToVideo|V2V/i)) return 'ref2va';
  if (has(/TextEncodeQwenImageEdit|LoadImage|ImageScale/i)) return 'image2image';
  if (has(/SaveAudio|Audio/i) && !has(/SaveImage/)) return 'text2music';
  if (has(/SonicT|LipSync/i)) return 'lip2video';
  if (has(/SaveVideo|VideoCombine/i)) return 'text2video';
  return 'text2image';
}

// 体检：能力必填参数在工作流里是否有注入目标（向导保存前预检 / 生成弹窗、调试页联动）
router.post('/coverage', (req, res) => {
  const { workflow_json, node_mapping, cap } = req.body || {};
  if (!cap) return res.status(400).json({ error: 'cap 不能为空' });
  try {
    const cov = injectionCoverage(workflow_json || {}, node_mapping || {}, cap);
    if (!cov) return res.json({ success: true, supported: false, required: [], optional: [], missing: [] });
    res.json({ success: true, ...cov });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// 按已保存工作流体检
router.get('/:id/coverage', (req, res) => {
  const cap = req.query.cap;
  if (!cap) return res.status(400).json({ error: 'cap 不能为空' });
  try {
    const cov = require('../services/workflowCoverage').coverageForWorkflow(req.params.id, cap);
    if (!cov) return res.json({ success: true, supported: false, required: [], optional: [], missing: [] });
    res.json({ success: true, ...cov });
  } catch (e) {
    res.status(e.message === '工作流不存在' ? 404 : 400).json({ error: e.message });
  }
});

// 工作流详情（含完整 JSON）
router.get('/:id', (req, res) => {
  const wf = db.prepare('SELECT * FROM workflows WHERE id = ?').get(req.params.id);
  if (!wf) return res.status(404).json({ error: '工作流不存在' });
  res.json({
    ...wf,
    workflow_json: parseJson(wf.workflow_json, {}),
    node_mapping: parseJson(wf.node_mapping, {}),
    tags: parseJson(wf.tags, []),
    extra_meta: parseJson(wf.extra_meta, {}),
  });
});

// 新建工作流（自定义/上传）
router.post('/', async (req, res) => {
  const { name, scenario_type, workflow_json, node_mapping, description, enabled, tags, comfyui_endpoint } = req.body || {};
  if (!name) return res.status(400).json({ error: 'name 不能为空' });

  // 归一化用到的 ComfyUI 地址：body 显式指定 > 全局设置 > 默认（widget 值保留依赖节点定义）
  let baseUrl = '';
  try {
    const settings = require('../services/settingsService');
    baseUrl = comfyui_endpoint || settings.get('comfyui_endpoint', '') || 'http://127.0.0.1:8188';
  } catch { baseUrl = ''; }

  let wf;
  let nodeCount;
  let autoMapping = {};
  try {
    const norm = await normalizeWithPlaceholders(workflow_json, baseUrl);
    wf = norm.wf;
    nodeCount = norm.nodeCount;
    autoMapping = norm.nodeMapping;
  } catch (e) {
    return res.status(400).json({ error: `工作流 JSON 无效: ${e.message}` });
  }

  const id = uuidv4();
  const mapping = typeof node_mapping === 'object' && node_mapping && Object.keys(node_mapping).length
    ? node_mapping
    : autoMapping;

  if (!blockOnMissingCoverage(res, wf, mapping, scenario_type || 'text2image')) return;

  db.prepare(`
    INSERT INTO workflows (id, name, scenario_type, workflow_json, node_mapping, node_count, mapped_params, description, source, tags, enabled)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'custom', ?, ?)
  `).run(
    id, name, scenario_type || 'text2image', JSON.stringify(wf), JSON.stringify(mapping), nodeCount,
    JSON.stringify(Object.keys(mapping)), description || '',
    JSON.stringify(Array.isArray(tags) ? tags : []),
    enabled === 0 ? 0 : 1
  );
  res.status(201).json(db.prepare('SELECT * FROM workflows WHERE id = ?').get(id));
});

// 更新工作流（自定义可全改；内置仅允许 enabled/description）
router.put('/:id', async (req, res) => {
  const { name, scenario_type, workflow_json, node_mapping, description, enabled } = req.body || {};
  const existing = db.prepare('SELECT * FROM workflows WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: '工作流不存在' });

  const isBuiltin = existing.source === 'builtin';
  const sets = [];
  const vals = [];

  if (isBuiltin) {
    // 内置：只允许改 enabled / description
    if (description !== undefined) { sets.push('description = ?'); vals.push(description); }
    if (enabled !== undefined) { sets.push('enabled = ?'); vals.push(enabled === 0 ? 0 : 1); }
    if (sets.length === 0) return res.json(existing);
    sets.push('updated_at = datetime(\'now\',\'localtime\')');
    vals.push(req.params.id);
    db.prepare(`UPDATE workflows SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
    return res.json(db.prepare('SELECT * FROM workflows WHERE id = ?').get(req.params.id));
  }

  // 自定义：全字段可改（pending* 记录本次实际变更，供保存前体检取最终态）
  let pendingWf = null;
  let pendingAutoMapping = null;
  let pendingMapping = null;
  if (name !== undefined) { sets.push('name = ?'); vals.push(name); }
  if (scenario_type !== undefined) { sets.push('scenario_type = ?'); vals.push(scenario_type); }
  if (description !== undefined) { sets.push('description = ?'); vals.push(description); }
  if (enabled !== undefined) { sets.push('enabled = ?'); vals.push(enabled === 0 ? 0 : 1); }
  if (workflow_json !== undefined) {
    try {
      const norm = await normalizeWithPlaceholders(workflow_json);
      pendingWf = norm.wf;
      pendingAutoMapping = norm.nodeMapping;
      sets.push('workflow_json = ?'); vals.push(JSON.stringify(norm.wf));
      sets.push('node_count = ?'); vals.push(norm.nodeCount);
      if (node_mapping === undefined && Object.keys(norm.nodeMapping).length) {
        sets.push('node_mapping = ?'); vals.push(JSON.stringify(norm.nodeMapping));
        sets.push('mapped_params = ?'); vals.push(JSON.stringify(Object.keys(norm.nodeMapping)));
      }
    } catch (e) {
      return res.status(400).json({ error: `工作流 JSON 无效: ${e.message}` });
    }
  }
  if (node_mapping !== undefined && typeof node_mapping === 'object') {
    pendingMapping = node_mapping;
    sets.push('node_mapping = ?'); vals.push(JSON.stringify(node_mapping));
    sets.push('mapped_params = ?'); vals.push(JSON.stringify(Object.keys(node_mapping)));
  }
  if (sets.length === 0) return res.json(existing);

  // 保存前体检：最终态（新 JSON/新映射/沿用存量）必须有全部必填参数的注入目标
  if (pendingWf || pendingMapping) {
    const wfForCov = pendingWf || parseJson(existing.workflow_json, {});
    let mapForCov;
    if (pendingMapping) mapForCov = pendingMapping;
    else if (pendingWf && pendingAutoMapping && Object.keys(pendingAutoMapping).length) mapForCov = pendingAutoMapping;
    else mapForCov = parseJson(existing.node_mapping, {});
    if (!blockOnMissingCoverage(res, wfForCov, mapForCov, scenario_type !== undefined ? scenario_type : existing.scenario_type)) return;
  }

  sets.push('updated_at = datetime(\'now\',\'localtime\')');
  vals.push(req.params.id);
  db.prepare(`UPDATE workflows SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
  res.json(db.prepare('SELECT * FROM workflows WHERE id = ?').get(req.params.id));
});

// 删除工作流（内置只读）
router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT source FROM workflows WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: '工作流不存在' });
  if (existing.source === 'builtin') return res.status(403).json({ error: '内置工作流只读，不能删除（可复制为自定义）' });
  db.prepare('DELETE FROM workflows WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// 复制内置为自定义
router.post('/:id/duplicate', (req, res) => {
  const existing = db.prepare('SELECT * FROM workflows WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: '工作流不存在' });
  const id = uuidv4();
  db.prepare(`
    INSERT INTO workflows (id, name, scenario_type, workflow_json, node_mapping, node_count, mapped_params, description, source, tags, enabled)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'custom', ?, 1)
  `).run(
    id, `${existing.name} (副本)`, existing.scenario_type, existing.workflow_json,
    existing.node_mapping, existing.node_count, existing.mapped_params, existing.description,
    existing.tags
  );
  res.status(201).json(db.prepare('SELECT * FROM workflows WHERE id = ?').get(id));
});

// 同步内置工作流（从 comfyui_workflows/ 重新导入/重置）
router.post('/import-builtin', async (req, res) => {
  const { force } = req.body || {};
  const result = await seedBuiltinWorkflows({ force: !!force });
  res.json({ success: true, ...result });
});

module.exports = router;
