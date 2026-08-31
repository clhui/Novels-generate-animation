/**
 * AI 统一调用客户端
 * 从 api_configs 表读取配置，按 api_type 路由到对应供应商
 * 支持: text2text / text2image / text2video / image2video / text2voice / text2music / voiceClone / lip2video
 */
const axios = require('axios');
const { db } = require('../db');
const { saveRemoteToUploads } = require('./fileStorage');
const comfyuiClient = require('./comfyuiClient');
const { buildInjectableParams, normalizeMapping, resolveSeed } = require('./paramRegistry');

/**
 * 获取某场景可用的配置（优先 enabled + is_default）
 */
function getConfig(apiType) {
  const rows = db.prepare(
    'SELECT * FROM api_configs WHERE api_type = ? AND enabled = 1 ORDER BY is_default DESC, created_at ASC'
  ).all(apiType);
  return rows[0] || null;
}

/**
 * 降级链：某场景所有 enabled 配置，is_default 优先，其次创建先后。
 * 供 withFailover 逐条尝试：第一条（默认）失败自动切下一条。
 */
function getConfigChain(apiType) {
  return db.prepare(
    'SELECT * FROM api_configs WHERE api_type = ? AND enabled = 1 ORDER BY is_default DESC, created_at ASC'
  ).all(apiType);
}

/**
 * 生成结果有效性判定（处理 alibaba 等「失败不抛错、静默返回空」的分支）：
 * 有 url/taskId/id/buffer/audioUrl 之一才算成功，否则判为失败触发降级。
 */
function hasMedia(result) {
  return !!(result && (result.url || result.taskId || result.id || result.buffer || result.audioUrl));
}

/**
 * 单配置路由包装器：只认该能力「默认档」（is_default=1 优先，否则最早创建的一条 enabled 配置），
 * 失败即抛错，绝不跨档 / 跨供应商兜底。避免互相兜底导致用户不知道实际调用了谁。
 * - 结果附 result.config = 实际使用的配置（调用方 pollTask 必须用它，不能用默认配置轮询）
 * - 报错信息里明确写出实际尝试的配置名，方便用户判断该去修哪条配置
 */
function withFailover(apiType, fn, opts = {}) {
  return async (...args) => {
    const chain = getConfigChain(apiType);
    if (chain.length === 0) throw new Error(`未配置可用的${apiType}模型，请先在「API 配置」中添加`);
    const config = chain[0];
    const extra = parseExtra(config);
    const who = `${config.name || config.model_type}${extra.model ? '(' + extra.model + ')' : ''}`;
    try {
      const result = await fn(config, ...args);
      if (opts.isUsable && !opts.isUsable(result)) {
        throw new Error('生成未返回可用结果（空结果）');
      }
      result.config = config;
      result.configInfo = { ...result.configInfo, failoverChain: [] };
      return result;
    } catch (e) {
      throw new Error(`${apiType} 默认配置「${who}」调用失败：${e.message}（已禁用自动兜底，请检查该配置）`);
    }
  };
}

/**
 * 显式指定配置 + 单配置路由包装：调用方传 explicit.configId 时用那条配置、失败即报错（不降级）；
 * 未指定时走 withFailover（只认默认档）。签名 (mainArg, params, explicit) 兼容既有 1/2 参调用。
 */
function withFailoverEx(apiType, fn, opts = {}) {
  const auto = withFailover(apiType, fn, opts);
  return async (mainArg, params, explicit) => {
    if (explicit && explicit.configId) {
      const cfg = db.prepare('SELECT * FROM api_configs WHERE id = ? AND enabled = 1').get(explicit.configId);
      if (!cfg) throw new Error('指定配置不存在或未启用，请检查 API 配置');
      const result = await fn(cfg, mainArg, params);
      result.config = cfg;
      result.configInfo = { ...result.configInfo, failoverChain: [] };
      return result;
    }
    return auto(mainArg, params);
  };
}

function getAllConfigs() {
  return db.prepare('SELECT * FROM api_configs ORDER BY created_at DESC').all();
}

/**
 * 各能力当前「生效」配置：优先 is_default=1，否则取 enabled=1 的最新。
 * 返回 [{ api_type, config, label }]，label 为可读描述（ComfyUI 带工作流名 + 底模）。
 */
function getEffectiveConfigs() {
  const all = db.prepare('SELECT * FROM api_configs ORDER BY created_at DESC').all();
  const byType = {};
  for (const cfg of all) {
    if (cfg.enabled !== 1) continue;
    const list = (byType[cfg.api_type] = byType[cfg.api_type] || []);
    list.push(cfg);
  }
  const out = [];
  for (const [apiType, list] of Object.entries(byType)) {
    const cfg = list.find((c) => c.is_default === 1) || list[0];
    out.push({ api_type: apiType, config: cfg, label: describeConfig(cfg) });
  }
  return out;
}

/** 可读模型描述：ComfyUI → 工作流名 + ckpt；其他 → 供应商 + extra.model */
function describeConfig(cfg) {
  if (!cfg) return '';
  const extra = parseExtra(cfg);
  if ((cfg.model_type || '').toLowerCase() === 'comfyui') {
    let ws = extra.workflow_source;
    if (ws && ws !== 'saved') {
      const wf = db.prepare('SELECT name FROM workflows WHERE id = ?').get(ws);
      if (wf) ws = wf.name;
    }
    const parts = [];
    if (ws && ws !== 'saved') parts.push(String(ws));
    if (extra.ckpt_name) parts.push(extra.ckpt_name);
    return parts.join(' · ') || `ComfyUI (${cfg.endpoint || '本地'})`;
  }
  return extra.model || cfg.model_type || cfg.name || '';
}

function parseExtra(config) {
  try { return JSON.parse(config.extra_config || '{}'); } catch { return {}; }
}

/**
 * 校验 api_key 可用作 HTTP header 值（axios 对 header 里的非 ASCII 字符会抛
 * "Invalid character in header content"，占位 key 如「请填入 Agnes API Key」会炸）
 */
function assertBearerKey(apiKey, label) {
  if (!apiKey) throw new Error(`${label}未配置 API Key，请先在「API 配置」中填写`);
  if (!/^[\x20-\x7e]+$/.test(apiKey)) throw new Error(`${label}的 API Key 疑似是占位符（含非 ASCII 字符），请填入真实 Key 后再试`);
}

/**
 * Agnes 的 WIDTHxHEIGHT 分辨率用字母 x（如 1024x1024），
 * 兼容 UI / DashScope 常用的 1024*1024 写法，统一转成 Agnes 规范。
 * 1K/2K/3K/4K 这类档位原样透传。
 */
function normalizeAgnesSize(size) {
  const s = String(size || '').trim();
  if (/^\d+\*\d+$/.test(s)) return s.replace('*', 'x');
  return s || undefined;
}

// 生成默认 seed：未指定时用同一个固定值（可复现），用户填了才用填的值
const DEFAULT_SEED = 42;

/**
 * 解析 ComfyUI 实际执行地址：
 * 优先用配置的 endpoint；若配置地址不可达（对应 ComfyUI 没启动 / 换端口），
 * 降级为全局 comfyui_endpoint 设置（用户实际在用的 ComfyUI）。
 * 不可达判定带 15s 短缓存，避免每次生成都等 checkAlive 超时。
 */
const deadComfyCache = new Map(); // url -> 到期时间戳
async function resolveComfyUIBase(config) {
  const settings = require('./settingsService');
  const configured = (config.endpoint || '').replace(/\/$/, '');
  const globalUrl = (settings.get('comfyui_endpoint', '') || '').replace(/\/$/, '');
  if (!configured) return globalUrl || '';
  if (configured === globalUrl) return configured;
  if ((deadComfyCache.get(configured) || 0) > Date.now()) return globalUrl || configured;
  const alive = await comfyuiClient.checkAlive(configured);
  if (!alive) {
    if (globalUrl) {
      console.warn(`[ComfyUI] 配置地址 ${configured} 不可达，降级为全局地址 ${globalUrl}`);
      deadComfyCache.set(configured, Date.now() + 15000);
      return globalUrl;
    }
    console.warn(`[ComfyUI] ${configured} 不可达，且无全局 comfyui_endpoint 可降级`);
  }
  return configured;
}

/**
 * 构建「这张图/视频/音频用什么配置生成的」可读信息。
 * 随生成结果返回，调用方写入 metadata 用于追溯。
 */
function buildConfigInfo(config, extra = {}) {
  if (!config) return {};
  const info = {
    provider: config.model_type || '',
    endpoint: config.endpoint || '',
    model: extra.model || '',
    name: config.name || '',
    at: new Date().toISOString(),
  };
  // ComfyUI 额外记录底模 / 工作流（工作流名解析 DB 工作流 id）
  if (String(config.model_type || '').toLowerCase() === 'comfyui') {
    if (extra.ckpt_name) info.ckpt_name = extra.ckpt_name;
    if (extra.workflow_source) info.workflow_source = extra.workflow_source;
    info.workflow_name = comfyWorkflowLabel(extra.workflow_source);
  }
  return info;
}

/**
 * ComfyUI 工作流可读名：saved/空 → 默认模板；DB 工作流 id → 工作流名；否则原样（文件路径）。
 */
function comfyWorkflowLabel(source) {
  if (!source || source === 'saved') return '默认工作流';
  const wf = db.prepare('SELECT name FROM workflows WHERE id = ?').get(source);
  if (wf) return wf.name;
  return String(source);
}

/**
 * 通用文本对话调用（OpenAI 兼容格式）
 * 供应商: openai / deepseek / alibaba(兼容模式) / anthropic
 * 返回字符串（文本内容）。
 */
async function chat(config, { system, user, temperature = 0.7, maxTokens = 4096, images = [] } = {}) {
  return (await chatWithInfo(config, { system, user, temperature, maxTokens, images })).text;
}

/**
 * 对话 + 生成来源信息。供「记录用什么生成的」落库点调用：
 * 返回 { text, configInfo }，configInfo 为 buildConfigInfo 结果。
 */
async function chatWithInfo(config, { system, user, temperature = 0.7, maxTokens = 4096, images = [] } = {}) {
  if (!config) throw new Error('未配置可用的文本模型，请先在「API 配置」中添加');
  const extra = parseExtra(config);
  const model = extra.model || config.model_type || 'qwen-max';
  const imagesNorm = await normalizeImages(images);

  // API 规范选择：extra.api_style 显式指定（responses / anthropic / chat / dashscope）优先，否则按供应商推断
  // 'auto' 视为未指定，不覆盖推断
  const explicitStyle = ((extra.api_style || '').toLowerCase() === 'auto') ? '' : (extra.api_style || '').toLowerCase();
  const style = explicitStyle
    || (config.model_type === 'anthropic' ? 'anthropic'
      : ((config.endpoint || '').includes('/services/aigc/text-generation/generation') ? 'dashscope' : 'chat'));

  let text = '';

  if (style === 'anthropic') {
    // Anthropic Messages API：content 用 image 块（多模态）
    const url = (config.endpoint || 'https://api.anthropic.com/v1').replace(/\/$/, '') + '/messages';
    const res = await axios.post(
      url,
      { model, max_tokens: maxTokens, system, messages: [{ role: 'user', content: buildAnthropicContent(user, imagesNorm) }] },
      { headers: { 'x-api-key': config.api_key, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' }, timeout: 180000 }
    );
    text = res.data.content?.[0]?.text || '';
  } else if (style === 'responses') {
    // OpenAI / DeepSeek 兼容的 Responses API（POST /responses）：input_text + input_image 块
    const ep = (config.endpoint || 'https://api.openai.com/v1').replace(/\/$/, '').replace(/\/chat\/completions$/i, '');
    const url = ep.endsWith('/responses') ? ep : `${ep}/responses`;
    const res = await axios.post(url, {
      model,
      input: [{ role: 'user', content: buildResponsesContent(user, imagesNorm) }],
      ...(system ? { instructions: system } : {}),
      max_output_tokens: maxTokens,
    }, {
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.api_key}` },
      timeout: 180000,
    });
    text = extractResponsesText(res.data);
  } else if (style === 'dashscope') {
    // DashScope 原生文本生成端点：独立请求/响应格式（多模态 content 数组）
    const url = config.endpoint.replace(/\/$/, '');
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${config.api_key}` };
    try {
      const res = await axios.post(url, {
        model,
        input: {
          messages: [
            ...(system ? [{ role: 'system', content: system }] : []),
            { role: 'user', content: buildDashScopeContent(user, imagesNorm) },
          ],
        },
        parameters: { result_format: 'message', temperature, max_tokens: maxTokens },
      }, { headers, timeout: 180000 });
      text = res.data?.output?.choices?.[0]?.message?.content || res.data?.output?.text || '';
    } catch (e) {
      // 原生端点可能不支持该模型（如 qwen3.8-max 等新模型只走兼容模式，原生报误导性的 url error），
      // 400 时降级到 compatible-mode（OpenAI 兼容）重试一次，同一 key 通用
      if (e.response?.status !== 400) throw e;
      const compatBase = url.replace(/\/api\/v1\/services\/.*$/, '/compatible-mode/v1');
      const res = await axios.post(`${compatBase}/chat/completions`, {
        model,
        messages: [
          ...(system ? [{ role: 'system', content: system }] : []),
          { role: 'user', content: buildChatContent(user, imagesNorm) },
        ],
        temperature,
        max_tokens: maxTokens,
      }, { headers, timeout: 180000 });
      text = res.data.choices?.[0]?.message?.content || '';
    }
  } else {
    // OpenAI 兼容 Chat Completions（DeepSeek/OpenAI/兼容模式）：有图时 content 用 image_url 块数组
    let url;
    const ep = (config.endpoint || '').replace(/\/$/, '');
    if (ep) {
      url = ep.endsWith('/chat/completions') ? ep : `${ep}/chat/completions`;
    } else {
      const base = {
        openai: 'https://api.openai.com/v1',
        deepseek: 'https://api.deepseek.com/v1',
        alibaba: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      }[config.model_type] || '';
      url = `${base}/chat/completions`;
    }
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${config.api_key}` };
    const res = await axios.post(url, {
      model,
      messages: [
        ...(system ? [{ role: 'system', content: system }] : []),
        { role: 'user', content: buildChatContent(user, imagesNorm) },
      ],
      temperature,
      max_tokens: maxTokens,
    }, { headers, timeout: 180000 });
    text = res.data.choices?.[0]?.message?.content || '';
  }

  return { text, configInfo: buildConfigInfo(config, extra) };
}

/** 图片 MIME 推断（本地文件转 data URI 用） */
function mimeOf(p) {
  const ext = (String(p || '').match(/\.([a-zA-Z0-9]+)$/) || [])[1]?.toLowerCase();
  return { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp' }[ext] || 'image/png';
}

/**
 * 图片输入归一化：data:URI / http(s) URL 原样透传；
 * 本地路径（/uploads/xxx 或绝对路径）转 base64 data URI（供多模态 / 视觉模型）。
 */
async function normalizeImages(images = []) {
  const fs = require('fs');
  const out = [];
  for (const img of images) {
    if (!img) continue;
    const s = String(img);
    if (s.startsWith('data:') || /^https?:\/\//i.test(s)) { out.push(s); continue; }
    let p = s;
    if (s.startsWith('/uploads/') || s.startsWith('/downloads/') || s.startsWith('/assets/')) {
      const { fsPathFromWeb } = require('./fileStorage');
      p = fsPathFromWeb(s);
    }
    if (fs.existsSync(p)) out.push(`data:${mimeOf(p)};base64,${fs.readFileSync(p).toString('base64')}`);
    else out.push(s); // 非本地路径原样透传，让上游报错
  }
  return out;
}

/** Chat Completions：无图返回字符串；有图返回块数组（DeepSeek 视觉要求 content 必须是数组） */
function buildChatContent(user, images) {
  if (!images || images.length === 0) return String(user);
  return [{ type: 'text', text: String(user) }, ...images.map((img) => ({ type: 'image_url', image_url: { url: img } }))];
}

/** Anthropic Messages：image 块（本地 data URI → base64 source；URL → url source） */
function buildAnthropicContent(user, images) {
  const blocks = [{ type: 'text', text: String(user) }];
  for (const img of images || []) {
    if (img.startsWith('data:')) {
      const m = /^data:([^;]+);base64,(.*)$/s.exec(img);
      blocks.push({ type: 'image', source: { type: 'base64', media_type: m?.[1] || 'image/png', data: m?.[2] || '' } });
    } else {
      blocks.push({ type: 'image', source: { type: 'url', url: img } });
    }
  }
  return blocks;
}

/** Responses API（OpenAI 兼容）：input_text + input_image 块 */
function buildResponsesContent(user, images) {
  const blocks = [{ type: 'input_text', text: String(user) }];
  for (const img of images || []) blocks.push({ type: 'input_image', image_url: img });
  return blocks;
}

/** DashScope 原生：content 数组 [{text}, {image}] */
function buildDashScopeContent(user, images) {
  if (!images || images.length === 0) return String(user);
  return [{ text: String(user) }, ...images.map((img) => ({ image: img }))];
}

/** Responses API 响应：output[].content[] 里取 output_text */
function extractResponsesText(data) {
  for (const o of (data?.output || [])) {
    if (o?.type === 'message' && Array.isArray(o.content)) {
      for (const c of o.content) {
        if (c?.type === 'output_text' && c.text) return c.text;
      }
    }
  }
  return '';
}

/**
 * 提取 JSON（兼容 markdown 代码块包裹）
 */
function extractJson(text, fallback) {
  if (!text) return fallback;
  try {
    const cleaned = text.replace(/```(?:json)?/g, '').replace(/```/g, '').trim();
    const start = cleaned.indexOf('{');
    const arrStart = cleaned.indexOf('[');
    let jsonStr = null;
    if (start !== -1 && (arrStart === -1 || start < arrStart)) {
      jsonStr = cleaned.slice(start);
      // 找到匹配的闭合括号
      let depth = 0;
      for (let i = 0; i < jsonStr.length; i++) {
        if (jsonStr[i] === '{') depth++;
        else if (jsonStr[i] === '}') { depth--; if (depth === 0) { jsonStr = jsonStr.slice(0, i + 1); break; } }
      }
    } else if (arrStart !== -1) {
      jsonStr = cleaned.slice(arrStart);
      let depth = 0;
      for (let i = 0; i < jsonStr.length; i++) {
        if (jsonStr[i] === '[') depth++;
        else if (jsonStr[i] === ']') { depth--; if (depth === 0) { jsonStr = jsonStr.slice(0, i + 1); break; } }
      }
    }
    if (jsonStr) return JSON.parse(jsonStr);
  } catch (e) {
    console.warn('[AI] JSON 解析失败，使用 fallback:', e.message);
  }
  return fallback;
}

/**
 * 文生图（阿里 DashScope wanx / OpenAI images / ComfyUI）
 */
async function textToImage(config, prompt, params = {}) {
  if (!config) throw new Error('未配置可用的文生图模型');
  const extra = parseExtra(config);
  const model = extra.model || 'wanx2.1-t2i-turbo';

  // ComfyUI 真实对接（model_type 兼容大小写：DB 存 'ComfyUI'）
  if ((config.model_type || '').toLowerCase() === 'comfyui') {
    const baseUrl = await resolveComfyUIBase(config);
    // 工作流来源：extra.workflow_source 显式指定优先；空/saved 自动选最新启用 text2image 工作流
    const workflowSource = pickWorkflowSource(extra, 'text2image');
    // overrides：由 comfyuiOverrides 统一构建（兼容旧配置无 overrides 的 '1'/'8' 逻辑 + seed 随机化）
    const { buildOverrides } = require('./comfyuiOverrides');
    const overrides = buildOverrides(extra, params);
    let mappingApplied = [];
    const result = await comfyuiClient.generate(baseUrl, {
      prompt,
      negativePrompt: params.negativePrompt || params.negative_prompt || '',
      workflowSource,
      overrides,
      onProgress: params.onProgress,
      runParams: { megapixels: params.megapixels },
      beforeSubmit: (promptObj) => {
        // node_mapping 精确映射优先（text2image 无媒体槽位，注入标量：steps/seed/cfg/resolution 等）
        const r = applyWorkflowParams(promptObj, { workflowSource, capKey: 'text2image', params, placeholders: PLACEHOLDER_FILES });
        mappingApplied = r.applied;
      },
    });
    return { provider: 'comfyui', url: result.url, configInfo: buildConfigInfo(config, extra), mappingApplied };
  }

  // Agnes（https://www.agnes-ai.com）——同步返回 url 或 b64_json
  if ((config.model_type || '').toLowerCase() === 'agnes') {
    assertBearerKey(config.api_key, 'Agnes 文生图');
    const base = (config.endpoint || 'https://apihub.agnes-ai.com/v1').replace(/\/$/, '');
    const res = await axios.post(`${base}/images/generations`, {
      model: extra.model || 'agnes-image-2.1-flash',
      prompt,
      size: normalizeAgnesSize(params.resolution || params.size || extra.size || '1K'),
      ratio: params.ratio || extra.ratio || undefined,
      seed: params.seed != null ? params.seed : DEFAULT_SEED,
    }, {
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.api_key}` },
      timeout: 180000,
    });
    const d = res.data?.data?.[0] || {};
    let url = d.url || '';
    if (!url && d.b64_json) {
      // Base64 输出 → 直接落盘
      const { saveBufferToUploads } = require('./fileStorage');
      url = await saveBufferToUploads(Buffer.from(d.b64_json, 'base64'), { ext: 'png', prefix: 'agnes' });
    }
    if (!url) throw new Error('Agnes 未返回图片结果');
    let localUrl = url;
    if (url.startsWith('http')) {
      try { localUrl = await saveRemoteToUploads(url, { prefix: 'agnes' }); } catch (e) { localUrl = url; }
    }
    return { provider: 'agnes', url: localUrl, id: res.data?.id || '', configInfo: buildConfigInfo(config, extra) };
  }

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${config.api_key}`,
  };
  const url = (config.endpoint || 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis').replace(/\/$/, '');

  const res = await axios.post(url, {
    model,
    input: { prompt, negative_prompt: params.negativePrompt || params.negative_prompt || '' },
    parameters: { size: params.resolution || params.size || '1024*1024', n: params.n || 1, seed: params.seed != null ? params.seed : DEFAULT_SEED },
  }, { headers, timeout: 180000 });

  const results = res.data?.output?.results || [];
  const remoteUrl = results[0]?.url || '';
  // 下载到本地 uploads，避免 OSS 临时 URL 过期
  let localUrl = '';
  if (remoteUrl) {
    try {
      localUrl = await saveRemoteToUploads(remoteUrl, { prefix: 'wanx' });
    } catch (e) {
      console.warn('[AI] wanx 图片落盘失败，保留原 URL:', e.message);
      localUrl = remoteUrl;
    }
  }
  return { provider: 'alibaba', url: localUrl, id: res.data?.output?.task_id || '', configInfo: buildConfigInfo(config, extra) };
}

/**
 * 文生视频（阿里 DashScope / Agnes）
 */
async function textToVideo(config, prompt, params = {}) {
  if (!config) throw new Error('未配置可用的文生视频模型');
  const extra = parseExtra(config);
  const model = extra.model || 'wan2.1-t2v-turbo';

  // ComfyUI 本地工作流（文生视频，如 Minimax H3 t2v）
  if ((config.model_type || '').toLowerCase() === 'comfyui') {
    const baseUrl = await resolveComfyUIBase(config);
    if (!baseUrl) throw new Error('未配置 ComfyUI 地址，请先编辑 API 配置');
    const onProgress = params.onProgress || (() => {});

    // 工作流来源：extra.workflow_source 优先；未指定（saved/空）自动取 text2video 启用工作流
    const workflowSource = pickWorkflowSource(extra, 'text2video');

    // 占位符 + overrides + 运行时参数 + 提示词注入
    onProgress(10, '加载工作流...');
    const { buildOverrides } = require('./comfyuiOverrides');
    const overrides = buildOverrides(extra, params);
    const workflow = comfyuiClient.loadWorkflow(workflowSource);
    const promptObj = comfyuiClient.buildPrompt(workflow, {
      prompt,
      negativePrompt: params.negativePrompt || params.negative_prompt || '',
      overrides,
      runParams: { megapixels: params.megapixels },
    });
    const { applied, touched } = applyWorkflowParams(promptObj, { workflowSource, capKey: 'text2video', params, placeholders: PLACEHOLDER_FILES });
    applyRef2vaParams(promptObj, params, touched); // resolution/duration/steps → H3 生成节点
    applyRef2vaPrompt(promptObj, prompt, touched); // H3 无 CLIPTextEncode，prompt 走 PrimitiveStringMultiline

    const result = await runComfyuiVideoJob(config, baseUrl, promptObj, onProgress);
    result.mappingApplied = applied;
    return result;
  }

  // Agnes（https://www.agnes-ai.com）——异步任务，独立查询端点
  if ((config.model_type || '').toLowerCase() === 'agnes') {
    assertBearerKey(config.api_key, 'Agnes 文生视频');
    const base = (config.endpoint || 'https://apihub.agnes-ai.com/v1').replace(/\/$/, '');
    const seconds = params.duration || extra.duration || '5';
    const res = await axios.post(`${base}/videos`, {
      model,
      prompt,
      mode: 'text',
      seconds: String(seconds),
      size: normalizeAgnesSize(params.resolution || extra.size || '720P'),
      aspect_ratio: params.aspect_ratio || params.aspectRatio || extra.aspect_ratio || '16:9',
    }, {
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.api_key}` },
      timeout: 180000,
    });
    // 异步任务：返回 video_id（推荐查询用），也有 id / task_id
    const taskId = res.data?.video_id || res.data?.task_id || res.data?.id || '';
    if (!taskId) throw new Error('Agnes 未返回任务 ID');
    return { taskId, provider: 'agnes', configInfo: buildConfigInfo(config, extra) };
  }

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${config.api_key}`,
  };
  const url = (config.endpoint || 'https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis').replace(/\/$/, '');

  const res = await axios.post(url, {
    model,
    input: { prompt },
    parameters: { duration: params.duration || 5, resolution: params.resolution || '1280*720' },
  }, { headers, timeout: 180000 });

  return { taskId: res.data?.output?.task_id || '', provider: 'alibaba', configInfo: buildConfigInfo(config, extra) };
}

/** 归一化为数组：数组原样，逗号/换行分隔字符串拆开，空值剔除 */
function asArray(v) {
  if (Array.isArray(v)) return v.filter((x) => x != null && String(x).trim() !== '');
  if (v == null || v === '') return [];
  return String(v).split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
}

/**
 * 工作流来源统一选择：extra.workflow_source 显式指定（DB 工作流 id / 文件路径）优先；
 * 空/saved 时按 scenario_type 取最新一条启用工作流；仍无则返回 ''（loadWorkflow 回退默认模板文件）。
 * 收口 text2image/text2video/image2image/image2video/text2music/ref2va 六个分支的重复块。
 */
function pickWorkflowSource(extra, scenarioType) {
  const source = extra.workflow_source || '';
  if (source && source !== 'saved') return source;
  try {
    const row = db.prepare(
      `SELECT id FROM workflows WHERE scenario_type = ? AND enabled = 1 ORDER BY created_at DESC LIMIT 1`
    ).get(scenarioType);
    if (row?.id) return row.id;
  } catch (e) {
    console.warn(`[AI] 自动选择 ${scenarioType} 工作流失败:`, e.message);
  }
  return source; // '' → 默认模板文件
}

/**
 * 媒体 staging 统一编排：图片/视频/音频 引用（data:URI / /uploads / /downloads / http / 资产 id）
 * 上传到 ComfyUI input 目录，返回 { images, videos, audios }（每项 {name, subfolder, asset?}）。
 * - strictImages=true（ref2va）：图片资产必须属于 REF2VA_IMAGE_TYPES，否则报错；
 * - strictImages=false（img2img/img2video）：任意来源形态宽松放行，不做资产类型校验。
 * 想要 >0 且全部失败时抛错（不静默跳过），单项失败告警忽略。
 */
async function stageMedia({ baseUrl, images = [], videos = [], audios = [], subfolder, strictImages = true } = {}) {
  const { getById } = require('./assetService');
  const { fsPathFromWeb } = require('./fileStorage');
  const roleCheck = { image: REF2VA_IMAGE_TYPES, video: ['video'], audio: ['audio'] };
  const roleLabel = { image: '图片', video: '视频', audio: '音频' };
  const extOf = (p) => { const m = /\.([a-zA-Z0-9]+)$/.exec(p || ''); return (m?.[1] || 'bin').toLowerCase(); };

  const uploadOne = async (item, role, idx) => {
    const s = String(item).trim();
    if (!s) return null;
    try {
      if (/^(data:|\/uploads\/|\/downloads\/|https?:\/\/)/i.test(s)) {
        const local = await mediaRefToLocal(s);
        if (!local) throw new Error(`参考${roleLabel[role]}文件不可用: ${s}`);
        const filename = `${role}_${idx}.${/[?]/.test(s) ? 'bin' : extOf(s)}`;
        const r = await comfyuiClient.uploadMedia(baseUrl, { filePath: local, filename, subfolder });
        return { name: r.name, subfolder: r.subfolder };
      }
      const asset = getById(s);
      if (!asset) throw new Error(`参考${roleLabel[role]}资产不存在: ${s}`);
      if (role === 'image') {
        if (strictImages && !roleCheck.image.includes(asset.type)) {
          throw new Error(`资产「${asset.name}」类型 ${asset.type} 不是图片（期望 ${roleCheck.image.join('/')}）`);
        }
      } else if (!roleCheck[role].includes(asset.type)) {
        throw new Error(`资产「${asset.name}」类型 ${asset.type} 不是${roleLabel[role]}（期望 ${roleCheck[role].join('/')}）`);
      }
      if (!asset.file_path) throw new Error(`资产「${asset.name}」无文件（未生成完成）`);
      const local = fsPathFromWeb(asset.file_path);
      const filename = `${role}_${idx}.${extOf(asset.file_path)}`;
      const r = await comfyuiClient.uploadMedia(baseUrl, { filePath: local, filename, subfolder });
      return { name: r.name, subfolder: r.subfolder, asset };
    } catch (e) {
      console.warn(`[AI] 参考${roleLabel[role]}第${idx}项上传失败(忽略):`, e.message);
      return null;
    }
  };

  const run = async (list, role) => {
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const r = await uploadOne(list[i], role, i + 1);
      if (r) out.push(r);
    }
    return out;
  };

  const imgs = await run(images, 'image');
  const vids = await run(videos, 'video');
  const auds = await run(audios, 'audio');

  const wanted = images.length + videos.length + audios.length;
  const got = imgs.length + vids.length + auds.length;
  if (wanted > 0 && got === 0) {
    throw new Error('参考媒体全部无法上传到 ComfyUI（请检查资产文件是否存在、类型是否正确）');
  }
  return { images: imgs, videos: vids, audios: auds };
}

/**
 * 把媒体引用转成本地文件路径：
 * - /uploads/xxx、/downloads/xxx → fsPathFromWeb
 * - http(s) URL → 先下载到 uploads
 * - data:URI（base64 图）→ 落盘到 uploads
 * 非上述形式（资产 id）返回 null，交由调用方按资产处理。
 */
async function mediaRefToLocal(ref) {
  const { fsPathFromWeb, saveRemoteToUploads, saveBufferToUploads } = require('./fileStorage');
  if (ref.startsWith('/uploads/')) return fsPathFromWeb(ref.replace(/\/$/, ''));
  if (ref.startsWith('/downloads/')) return fsPathFromWeb(ref.replace(/\/$/, ''));
  if (ref.startsWith('data:')) {
    const b64 = ref.split(',')[1] || '';
    const mime = (/^data:([^;]+)/.exec(ref) || [])[1] || 'image/png';
    const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'audio/mpeg': 'mp3' }[mime] || 'png';
    const web = await saveBufferToUploads(Buffer.from(b64, 'base64'), { ext, prefix: 'refmedia' });
    return fsPathFromWeb(web);
  }
  if (ref.startsWith('http')) {
    const web = await saveRemoteToUploads(ref, { prefix: 'refmedia' });
    return web.startsWith('/uploads/') ? fsPathFromWeb(web) : web;
  }
  return null;
}

/**
 * node_mapping 精确注入统一编排（所有 ComfyUI 能力复用）。
 * loadNodeMapping → normalizeMapping（键归一）→ buildInjectableParams（值侧 camel/snake 双写）→
 * applyScenarioMapping（媒体槽位 + 标量注入）。返回 { applied, touched, injectable }。
 */
function applyWorkflowParams(promptObj, { workflowSource, capKey, params, staged = {}, placeholders = {} }) {
  const { loadNodeMapping, applyScenarioMapping } = require('./scenarioParams');
  const raw = loadNodeMapping(workflowSource);
  const mapping = raw ? normalizeMapping(raw) : null;
  const injectable = buildInjectableParams(capKey, params);
  if (mapping) {
    const r = applyScenarioMapping(promptObj, mapping, { params: injectable, staged, placeholders });
    if (r.applied.length) {
      console.log(`[AI] node_mapping 注入 ${r.applied.length} 项参数:`,
        r.applied.map((a) => `${a.param}→#${a.nodeId}.${a.fieldName}`).join(', '));
    }
    return { applied: r.applied, touched: r.touched, injectable };
  }
  return { applied: [], touched: new Set(), injectable };
}

/**
 * 文生音乐参数字段扫描注入（去硬编码节点 id）：
 * - duration → seconds 字段（AceStep/EmptyLatentAudio/AudioLatent 类名优先，兜底任意未 touched 的 seconds）
 * - steps/cfg/seed → 任意含同名字段的节点
 * touched 为 node_mapping 已精确注入的节点 id 集合，跳过避免覆盖。
 */
function applyMusicParams(promptObj, params, touched = null) {
  if (params.duration != null) {
    const secs = Number(params.duration);
    let applied = false;
    for (const [id, node] of Object.entries(promptObj)) {
      if (!node?.inputs || touched?.has(id)) continue;
      if (/AceStep|EmptyLatentAudio|AudioLatent/i.test(String(node.class_type || '')) && 'seconds' in node.inputs) {
        node.inputs.seconds = secs;
        applied = true;
      }
    }
    if (!applied) {
      for (const [id, node] of Object.entries(promptObj)) {
        if (!node?.inputs || touched?.has(id)) continue;
        if ('seconds' in node.inputs) node.inputs.seconds = secs;
      }
    }
  }
  if (params.steps != null) {
    for (const node of Object.values(promptObj)) {
      if (node?.inputs && 'steps' in node.inputs) node.inputs.steps = Number(params.steps);
    }
  }
  if (params.cfg != null) {
    for (const node of Object.values(promptObj)) {
      if (node?.inputs && 'cfg' in node.inputs) node.inputs.cfg = Number(params.cfg);
    }
  }
  if (params.seed != null) {
    for (const node of Object.values(promptObj)) {
      if (node?.inputs && 'seed' in node.inputs) node.inputs.seed = Number(params.seed);
    }
  }
}

/**
 * 图生图 staging：把参考图上传到 ComfyUI input 目录（薄封装，统一走 stageMedia）。
 * 任何形态都不再静默跳过——一张都没传上去就直接报错，避免「提示词生效、参考图没生效」的静默回退。
 * @returns {Promise<Array<{subfolder:string, name:string}>>}
 */
async function stageImgFiles(baseUrl, refs, subfolder) {
  const staged = await stageMedia({ baseUrl, images: refs, subfolder, strictImages: false });
  return staged.images;
}

/**
 * 把 staged 参考图按顺序注入工作流的图片加载节点（img2img），返回注入张数。
 * 匹配 class_type 含 LoadImage 的加载器（LoadImage / EasyLoadImage / LayerMask: LoadImage 等）及 LoadAndResizeImage；
 * 仅动 inputs.image 为字符串的节点（真图片加载器），超出节点数的参考图忽略。
 */
function injectImgRefs(promptObj, staged, touched = null) {
  let idx = 0;
  for (const [id, node] of Object.entries(promptObj)) {
    if (!node?.inputs || typeof node.inputs.image !== 'string') continue;
    if (touched?.has(id)) continue; // node_mapping 已精确注入，跳过避免覆盖
    if (idx >= staged.length) break;
    const cls = String(node.class_type || '');
    if (/LoadImage/i.test(cls) || /^LoadAndResizeImage$/i.test(cls)) {
      node.inputs.image = staged[idx].subfolder ? `${staged[idx].subfolder}/${staged[idx].name}` : staged[idx].name;
      idx++;
    }
  }
  return idx;
}

/**
 * 图生图（以参考图为输入生成新图）
 * Agnes：与文生图同端点，extra_body.image 传参考图 URL 数组
 */
async function imageToImage(config, prompt, params = {}) {
  if (!config) throw new Error('未配置可用的图生图模型');
  const extra = parseExtra(config);
  const model = extra.model || 'agnes-image-2.1-flash';
  const refImages = asArray(params.refImages || params.images || params.image_input);

  // ComfyUI 真·图生图：把参考图（立绘/场景图）staged 进工作流的 LoadImage 节点
  if ((config.model_type || '').toLowerCase() === 'comfyui') {
    if (refImages.length === 0) return textToImage(config, prompt, params); // 无参考图回退文生图
    const baseUrl = await resolveComfyUIBase(config);
    // 工作流来源：extra.workflow_source 优先；saved/空 自动选 image2image 场景的工作流
    const workflowSource = pickWorkflowSource(extra, 'image2image');
    const { buildOverrides } = require('./comfyuiOverrides');
    const overrides = buildOverrides(extra, params);
    const workflow = comfyuiClient.loadWorkflow(workflowSource);
    const promptObj = comfyuiClient.buildPrompt(workflow, {
      prompt,
      negativePrompt: params.negativePrompt || params.negative_prompt || '',
      overrides,
      runParams: { megapixels: params.megapixels },
    });
    // 上传参考图到 ComfyUI input，并注入图片加载节点（LoadImage 等）
    const sub = `studio/img2img/${require('uuid').v4()}`;
    const staged = await stageMedia({ baseUrl, images: refImages, subfolder: sub, strictImages: false });
    // node_mapping 精确映射优先（image_input 槽位 → LoadImage 节点），启发式 injectImgRefs 兜底剩余槽位
    const { touched, applied } = applyWorkflowParams(promptObj, { workflowSource, capKey: 'image2image', params, staged, placeholders: PLACEHOLDER_FILES });
    const injected = injectImgRefs(promptObj, staged.images, touched);
    const mediaApplied = applied.filter((a) => a.kind === 'media').length;
    const total = mediaApplied + injected;
    if (total === 0) {
      throw new Error(`已上传 ${staged.images.length} 张参考图，但工作流「${extra.workflow_source || '自动选择的 image2image 工作流'}」中没有图片输入节点（LoadImage / LoadAndResizeImage），参考图无法注入——请为图生图配置带图片输入的工作流`);
    }
    if (total < staged.images.length) {
      console.warn(`[AI] 图生图参考图 ${staged.images.length} 张仅注入 ${total} 张（图片输入节点不足，多余忽略）`);
    }
    params.onProgress?.(35, '提交图生图任务...');
    const promptId = await comfyuiClient.submitPrompt(baseUrl, promptObj);
    const rec = await comfyuiClient.pollHistory(baseUrl, promptId, {
      timeout: 300000,
      onPoll: (attempt) => params.onProgress?.(40 + Math.min(attempt * 4, 45), `图生图采样中...`),
    });
    const imgs = comfyuiClient.extractImages(rec.outputs);
    if (!imgs.length) throw new Error('ComfyUI 图生图未返回图片');
    params.onProgress?.(95, '下载生成结果...');
    const url = await comfyuiClient.downloadImage(baseUrl, imgs[0]);
    return { provider: 'comfyui', url, configInfo: buildConfigInfo(config, extra), mappingApplied: applied };
  }

  // Agnes（https://www.agnes-ai.com）——同步返回 url 或 b64_json
  if ((config.model_type || '').toLowerCase() === 'agnes') {
    assertBearerKey(config.api_key, 'Agnes 图生图');
    if (refImages.length === 0) throw new Error('图生图需要至少一张参考图（refImages）');
    const base = (config.endpoint || 'https://apihub.agnes-ai.com/v1').replace(/\/$/, '');
    const res = await axios.post(`${base}/images/generations`, {
      model,
      prompt,
      size: normalizeAgnesSize(params.resolution || params.size || extra.size || '1K'),
      ratio: params.ratio || extra.ratio || undefined,
      seed: params.seed != null ? params.seed : DEFAULT_SEED,
      extra_body: { image: refImages, response_format: 'url' },
    }, {
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.api_key}` },
      timeout: 180000,
    });
    const d = res.data?.data?.[0] || {};
    let url = d.url || '';
    if (!url && d.b64_json) {
      const { saveBufferToUploads } = require('./fileStorage');
      url = await saveBufferToUploads(Buffer.from(d.b64_json, 'base64'), { ext: 'png', prefix: 'agnes' });
    }
    if (!url) throw new Error('Agnes 图生图未返回图片结果');
    let localUrl = url;
    if (url.startsWith('http')) {
      try { localUrl = await saveRemoteToUploads(url, { prefix: 'agnes' }); } catch (e) { localUrl = url; }
    }
    return { provider: 'agnes', url: localUrl, configInfo: buildConfigInfo(config, extra) };
  }

  // 其他供应商图生图：暂回退到文生图（阿里 image-synthesis 不支持输入图）
  return textToImage(config, prompt, params);
}

/**
 * 参考生视频 / 图生视频（以参考图生成动态视频）
 * Agnes：与文生视频同端点，mode='reference'，images 传参考图 URL 数组
 */
async function imageToVideo(config, prompt, params = {}) {
  if (!config) throw new Error('未配置可用的图生视频模型');
  const extra = parseExtra(config);
  const model = extra.model || 'agnes-video-2.5-flash';
  const refImages = asArray(params.refImages || params.images || params.image_input);
  const refVideos = asArray(params.reference_video || params.referenceVideos);

  // ComfyUI 真·图生视频：复用 ref2va 注入链（参考图 + 可选参考视频 → 动态视频）
  if ((config.model_type || '').toLowerCase() === 'comfyui') {
    if (refImages.length === 0) throw new Error('图生视频需要至少一张参考图');
    const baseUrl = await resolveComfyUIBase(config);
    const onProgress = params.onProgress || (() => {});
    const workflowSource = pickWorkflowSource(extra, 'image2video');

    onProgress(15, '上传参考媒体...');
    await ensureRef2vaPlaceholders(baseUrl);
    const staged = await stageMedia({
      baseUrl,
      images: refImages,
      videos: refVideos,
      subfolder: `studio/img2video/${require('uuid').v4()}`,
      strictImages: false, // 图生视频宽松：任意来源形态
    });

    const { buildOverrides } = require('./comfyuiOverrides');
    const overrides = buildOverrides(extra, params);
    const workflow = comfyuiClient.loadWorkflow(workflowSource);
    const promptObj = comfyuiClient.buildPrompt(workflow, {
      prompt,
      negativePrompt: params.negativePrompt || params.negative_prompt || '',
      overrides,
      runParams: { megapixels: params.megapixels },
    });

    // node_mapping 精确映射优先（image_input / reference_video 槽位），启发式 injectRefMedia 兜底
    const { applied, touched } = applyWorkflowParams(promptObj, { workflowSource, capKey: 'image2video', params, staged, placeholders: PLACEHOLDER_FILES });
    injectRefMedia(promptObj, staged, touched);
    applyRef2vaParams(promptObj, params, touched);
    applyRef2vaPrompt(promptObj, prompt, touched);

    const result = await runComfyuiVideoJob(config, baseUrl, promptObj, onProgress);
    result.mappingApplied = applied;
    return result;
  }

  if ((config.model_type || '').toLowerCase() === 'agnes') {
    assertBearerKey(config.api_key, 'Agnes 图生视频');
    if (refImages.length === 0) throw new Error('图生视频需要至少一张参考图（refImages）');
    const base = (config.endpoint || 'https://apihub.agnes-ai.com/v1').replace(/\/$/, '');
    const seconds = params.duration || extra.duration || '5';
    const res = await axios.post(`${base}/videos`, {
      model,
      prompt,
      mode: 'reference',
      seconds: String(seconds),
      size: normalizeAgnesSize(params.resolution || extra.size || '720P'),
      aspect_ratio: params.aspect_ratio || params.aspectRatio || extra.aspect_ratio || '16:9',
      seed: params.seed != null ? params.seed : DEFAULT_SEED,
      images: refImages,
    }, {
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.api_key}` },
      timeout: 180000,
    });
    const taskId = res.data?.video_id || res.data?.task_id || res.data?.id || '';
    if (!taskId) throw new Error('Agnes 图生视频未返回任务 ID');
    return { taskId, provider: 'agnes', configInfo: buildConfigInfo(config, extra) };
  }

  // 其他供应商图生视频：暂回退到文生视频（阿里 image-video-generation 未接入）
  return textToVideo(config, prompt, params);
}

/**
 * 文生音乐（ComfyUI AceStep 音乐生成工作流）
 * 工作流来源：extra.workflow_source 指定 DB 工作流 / 文件；未指定（saved/空）时自动取
 * scenario_type='text2music' 的第一条启用工作流，保证音乐生成开箱即用。
 * 节点覆盖：EmptyAceStepLatentAudio 时长 + KSampler seed/steps。
 */
async function textToMusic(config, prompt, params = {}) {
  if (!config) throw new Error('未配置可用的文生音乐模型');
  if (String(config.model_type || '').toLowerCase() !== 'comfyui') {
    throw new Error('音乐生成目前仅支持 ComfyUI（AceStep）');
  }
  const extra = parseExtra(config);
  const baseUrl = await resolveComfyUIBase(config);

  // workflow_source: 'saved' / '' → 自动选 text2music 的 AceStep 工作流（否则默认模板是文生图，会报错）
  const workflowSource = pickWorkflowSource(extra, 'text2music');

  // 参数规范键 + 默认值（params 优先，extra 兜底；seed 固定 42 可复现）
  const canonical = buildInjectableParams('text2music', params);
  canonical.duration = canonical.duration != null ? canonical.duration : (extra.duration || 30);
  canonical.seed = resolveSeed(canonical.seed, 42);
  canonical.steps = canonical.steps != null ? canonical.steps : (extra.steps || 50);
  canonical.cfg = canonical.cfg != null ? canonical.cfg : (extra.cfg_scale || 5);

  // 用户自定义 extra.overrides（若配置）保留，不做文本图 '1'/'8' 硬编码兜底
  const overrides = extra.overrides && typeof extra.overrides === 'object'
    ? JSON.parse(JSON.stringify(extra.overrides))
    : {};

  const { generateAudio } = require('./comfyuiClient');
  let result;
  let mappingApplied = [];
  try {
    result = await generateAudio(baseUrl, {
      prompt,
      workflowSource,
      overrides,
      onProgress: params.onProgress,
      beforeSubmit: (promptObj) => {
        const { applied, touched } = applyWorkflowParams(promptObj, { workflowSource, capKey: 'text2music', params: canonical, placeholders: PLACEHOLDER_FILES });
        mappingApplied = applied;
        applyMusicParams(promptObj, canonical, touched);
      },
    });
  } finally {
    // 音乐工作流模型大，执行后（成功或失败）卸载模型清显存，防下一次 OOM
    await comfyuiClient.freeMemory(baseUrl);
  }
  return { provider: 'comfyui', url: result.url, configInfo: buildConfigInfo(config, extra), mappingApplied };
}

/**
 * 提交 ComfyUI 视频工作流并取回结果（submit → poll → 下载 mp4 → 释放显存）。
 * 文生视频 / 图生视频 / 参考生视频共用的执行尾段。
 * 视频工作流模型大（H3 等），执行后（成功或失败）都卸载模型清显存，防止下一次执行 OOM；
 * 图片工作流不走这里，无需清理。
 * @param {object} config 生成配置
 * @param {string} baseUrl ComfyUI 地址
 * @param {object} promptObj API 格式工作流
 * @param {Function} onProgress
 * @returns {Promise<{provider:'comfyui', url:string, configInfo:object}>}
 */
async function runComfyuiVideoJob(config, baseUrl, promptObj, onProgress) {
  onProgress(35, '提交任务...');
  try {
    const promptId = await comfyuiClient.submitPrompt(baseUrl, promptObj);
    onProgress(50, '任务已提交，等待生成...');
    const rec = await comfyuiClient.pollHistory(baseUrl, promptId, {
      timeout: 1500000, // H3 视频 12G 卡实测 ~13.5 分钟，留足余量
      onPoll: (attempt) => onProgress(50 + Math.min(attempt * 3, 40), `生成中...`),
    });
    const videos = comfyuiClient.extractVideo(rec.outputs);
    if (videos.length === 0) throw new Error('ComfyUI 完成但未找到输出视频');
    onProgress(95, '下载生成结果...');
    const url = await comfyuiClient.downloadVideo(baseUrl, videos[0]);
    onProgress(100, '完成');
    return { provider: 'comfyui', url, configInfo: buildConfigInfo(config, parseExtra(config)) };
  } finally {
    // 视频工作流模型大（H3 等），执行后卸载模型 + 清显存/内存，
    // 防止第二次执行 OOM（成功或失败都要清，失败的任务同样占显存）。图片工作流不需要。
    await comfyuiClient.freeMemory(baseUrl);
  }
}

/**
 * 参考生视频（ComfyUI 工作流）：参考图/参考视频/参考音频 + 文本 → 带音频视频
 * 工作流来源：extra.workflow_source 优先；未指定（saved/空）时自动取
 * scenario_type='ref2va' 的第一条启用工作流（同 textToMusic 自动选工作流模式）。
 * 媒体资产按 class_type 注入（LoadImage/LoadVideo/LoadAudio 顺序），不写死节点 id。
 * @param {object} config
 * @param {string} prompt 正向提示词
 * @param {{imageAssetIds?: string[], videoAssetIds?: string[], audioAssetIds?: string[],
 *          negativePrompt?: string, resolution?: string, duration?: number, steps?: number,
 *          seed?: number, onProgress?: Function}} params
 * @returns {Promise<{provider: 'comfyui', url: string, configInfo: object}>}
 */
async function referenceToVideo(config, prompt, params = {}) {
  if (!config) throw new Error('未配置可用的参考生视频模型');
  if (String(config.model_type || '').toLowerCase() !== 'comfyui') {
    throw new Error('参考生视频目前仅支持 ComfyUI（参考视频生成工作流）');
  }
  const extra = parseExtra(config);
  const baseUrl = await resolveComfyUIBase(config);
  const onProgress = params.onProgress || (() => {});

  // 1) 工作流来源：extra.workflow_source 优先；未指定 → 自动选 ref2va 工作流
  const workflowSource = pickWorkflowSource(extra, 'ref2va');

  // 2) 资产 → ComfyUI input 就位
  onProgress(15, '上传参考媒体...');
  await ensureRef2vaPlaceholders(baseUrl);
  const staged = await stageMedia({
    baseUrl,
    images: params.imageAssetIds || [],
    videos: params.videoAssetIds || [],
    audios: params.audioAssetIds || [],
    subfolder: `studio/ref2va/${require('uuid').v4()}`,
    strictImages: true, // ref2va 严格图片资产类型校验
  });

  // 3) 占位符 + overrides
  const { buildOverrides } = require('./comfyuiOverrides');
  const overrides = buildOverrides(extra, params);
  const workflow = comfyuiClient.loadWorkflow(workflowSource);
  const promptObj = comfyuiClient.buildPrompt(workflow, {
    prompt,
    negativePrompt: params.negativePrompt || '',
    overrides,
  });

  // 4) node_mapping 精确映射优先（配置向导显式指定的 参数→节点.字段）
  //    映射缺失（默认模板/文件路径/无 node_mapping）时跳过，启发式兜底。
  //    经 buildInjectableParams 双写 camel/snake 键，向导 snake 键与管理器 camel 键都命中。
  const { applied, touched } = applyWorkflowParams(promptObj, {
    workflowSource, capKey: 'ref2va', params, staged, placeholders: PLACEHOLDER_FILES,
  });

  // 5) class_type 启发式兜底（跳过 node_mapping 已精确注入的节点，不覆盖用户映射）
  injectRefMedia(promptObj, staged, touched);
  applyRef2vaParams(promptObj, params, touched);
  applyRef2vaPrompt(promptObj, prompt, touched);

  // 6) 提交 → 轮询 → 提取 mp4 → 落盘（runComfyuiVideoJob 负责执行 + 释放显存）
  const result = await runComfyuiVideoJob(config, baseUrl, promptObj, onProgress);
  result.mappingApplied = applied;
  return result;
}

/** 图片资产允许的类型（frame 为分镜帧，character/scene/prop/costume 手动资产） */
const REF2VA_IMAGE_TYPES = ['character', 'scene', 'prop', 'costume', 'frame'];

/**
 * ref2va 空槽位占位文件（相对 ComfyUI input 根）。
 * 未使用的参考 Loader 槽位不能留模板里的旧媒体（会成为采样 token 打爆显存），
 * 指向极小占位：8x8 灰 PNG / 0.5s 24fps 黑帧 mp4 / 0.2s 静音 wav。
 * 首次使用时生成到 ComfyUI input/studio/ref2va_placeholders/（就地幂等）。
 */
const PLACEHOLDER_FILES = { image: '', video: '', audio: '' };
async function ensureRef2vaPlaceholders(baseUrl) {
  if (PLACEHOLDER_FILES.image) return;
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { execFileSync } = require('child_process');
  const sub = 'studio/ref2va_placeholders';
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ref2va-ph-'));
  try {
    const imgPng = path.join(tmp, 'ph_img.png');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=gray:s=64x64', '-frames:v', '1', imgPng], { timeout: 30000 });
    const vidMp4 = path.join(tmp, 'ph_vid.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=64x64:d=0.5:r=24', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', vidMp4], { timeout: 30000 });
    const audWav = path.join(tmp, 'ph_aud.wav');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', '-t', '0.2', audWav], { timeout: 30000 });
    for (const [key, local] of [['image', imgPng], ['video', vidMp4], ['audio', audWav]]) {
      if (!fs.existsSync(local) || fs.statSync(local).size === 0) throw new Error(`占位文件生成失败: ${key}（需要 ffmpeg）`);
      const r = await comfyuiClient.uploadMedia(baseUrl, { filePath: local, filename: path.basename(local), subfolder: sub, overwrite: true });
      PLACEHOLDER_FILES[key] = r.subfolder ? `${r.subfolder}/${r.name}` : r.name;
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/**
 * 资产 id → ComfyUI input 上传编排（薄封装，统一走 stageMedia，严格图片类型校验）。
 * @returns {Promise<{images: Array, videos: Array, audios: Array}>}
 */
async function stageRefMedia({ images = [], videos = [], audios = [], baseUrl, subfolder }) {
  return stageMedia({ baseUrl, images, videos, audios, subfolder, strictImages: true });
}

/**
 * 按 class_type 把 staged 媒体注入对应 Load 节点（不依赖节点 id）。
 * 同时处理真实 H3 工作的 autogrow 槽位：MiniMaxH3ReferenceToVideo 的
 * ref_images.ref_image_N / ref_videos.ref_video_N / ref_audios.ref_audio_N
 * 是到 Loader 节点的「链接」，注入 Loader 的 filename 即可驱动生成。
 * ComfyUI 文件标识约定：subfolder 必须嵌入 filename（如 studio/ref2va/xxx/img_1.png），
 * 不能作为独立输入字段（实测独立 subfolder 字段会被校验忽略）。
 * LoadVideo 的字段是 file（非 video），LoadAndResizeImage 的字段是 image。
 *
 * 槽位数 > 实给媒体数时，多余的 Loader 指向极小占位文件（placeholder 图/视频/音频），
 * 覆盖源模板里可能残留的旧测试媒体——残留参考会变成 H3 采样 token，实测 12G 卡 OOM。
 * 占位文件随服务首次使用时生成到 uploads（图片 8x8 灰 PNG / 视频 0.5s 黑帧 / 音频 0.2s 静音）。
 */
function injectRefMedia(promptObj, staged, touched = null) {
  let imgIdx = 0, vidIdx = 0, audIdx = 0;
  for (const [id, node] of Object.entries(promptObj)) {
    if (!node || typeof node !== 'object' || !node.inputs) continue;
    if (touched?.has(id)) continue; // node_mapping 已精确注入，跳过避免覆盖
    const cls = String(node.class_type || '');
    // 图片 Loader：LoadImage / LoadAndResizeImage（H3 用后者）
    if (/^LoadImage$/i.test(cls) || /^LoadAndResizeImage$/i.test(cls)) {
      const im = staged.images[imgIdx++];
      if (im) node.inputs.image = im.subfolder ? `${im.subfolder}/${im.name}` : im.name;
      else node.inputs.image = PLACEHOLDER_FILES.image;
    } else if (/^LoadVideo$/i.test(cls) || /^VHS_LoadVideo$/i.test(cls) || /^LoadVideosFromFolder$/i.test(cls)) {
      const vd = staged.videos[vidIdx++];
      if (vd) node.inputs.file = vd.subfolder ? `${vd.subfolder}/${vd.name}` : vd.name;
      else node.inputs.file = PLACEHOLDER_FILES.video;
    } else if (/^LoadAudio$/i.test(cls)) {
      const ad = staged.audios[audIdx++];
      if (ad) node.inputs.audio = ad.subfolder ? `${ad.subfolder}/${ad.name}` : ad.name;
      else node.inputs.audio = PLACEHOLDER_FILES.audio;
    }
  }
}

/** 生成节点匹配（参考视频生成类节点，含 MiniMax H3 / Sonic / V2V 系列） */
const REF2VA_NODE_RE = /MiniMaxH3|Ref2VA|RefVideo|VideoToVideo|V2V/i;

/** H3 length 帧数对齐：124 ≈ 5s，frame_count 向上对齐到 %17==5 */
function alignFrameCount(seconds) {
  let n = Math.max(5, Math.round(Number(seconds) * 24));
  while (n % 17 !== 5) n += 1;
  return n;
}

/**
 * 运行时参数注入（适配真实 H3 工作流）：
 * - resolution '1280*720' → 含 width/height 的节点（ResolutionSelector 的宽高来自 ComfyMathExpression/EmptyLatentImage，直接改 width/height 节点即可）
 * - duration（秒）→ H3 节点 length（帧数，124≈5s）；兼容 seconds/audio_duration/duration
 * - steps → 任意含 steps 字段的节点（BasicScheduler 等）
 */
function applyRef2vaParams(promptObj, params, touched = null) {
  // 0) H3 已知字段修复：转换器对 autogrow 节点（ref_images 等）的 widget 下标会错位，
  //    ref_image_size 可能被置空/错值，修复为合法默认（match）——安全网，始终执行
  for (const node of Object.values(promptObj)) {
    if (!node?.inputs || !/MiniMaxH3/i.test(String(node.class_type || ''))) continue;
    const ris = node.inputs.ref_image_size;
    if (ris === undefined || ris === null || ris === '' || (typeof ris === 'string' && !['match', 'max'].includes(ris))) {
      node.inputs.ref_image_size = 'match';
    }
  }
  if (params.resolution) {
    const m = String(params.resolution).match(/(\d+)\s*[x*×]\s*(\d+)/i);
    if (m) {
      const w = +m[1], h = +m[2];
      // 只注入 H3 生成节点（宽高本链到 ResolutionSelector，直接覆盖为 widget 值）。
      // 不能全图扫 width/height：LoadAndResizeImage/ImageResizeKJv2 的 512×512 是
      // 参考图/参考帧重采样尺寸，误改会暴增参考 token 导致 12G 卡 OOM（实测）。
      for (const [id, node] of Object.entries(promptObj)) {
        const cls = String(node?.class_type || '');
        if (REF2VA_NODE_RE.test(cls) && node.inputs && !touched?.has(id)) {
          if ('width' in node.inputs) node.inputs.width = w;
          if ('height' in node.inputs) node.inputs.height = h;
        }
      }
    }
  }
  if (params.duration != null) {
    const secs = +params.duration;
    const frames = alignFrameCount(secs);
    for (const [id, node] of Object.entries(promptObj)) {
      if (!node?.inputs || touched?.has(id)) continue;
      const cls = String(node.class_type || '');
      if (REF2VA_NODE_RE.test(cls)) {
        // H3 生成节点：length = 帧数（124≈5s）
        if ('length' in node.inputs) node.inputs.length = frames;
        for (const f of ['audio_duration', 'seconds', 'duration']) {
          if (f in node.inputs) node.inputs[f] = secs;
        }
      }
    }
  }
  if (params.steps != null) {
    for (const [id, node] of Object.entries(promptObj)) {
      if (node?.inputs && 'steps' in node.inputs && !touched?.has(id)) {
        node.inputs.steps = +params.steps;
      }
    }
  }
}

/** 提示词注入：PrimitiveStringMultiline（H3 无 CLIPTextEncode，prompt 走该节点） */
function applyRef2vaPrompt(promptObj, prompt, touched = null) {
  if (!prompt) return;
  for (const [id, node] of Object.entries(promptObj)) {
    if (!node?.inputs || touched?.has(id)) continue;
    if (/^PrimitiveStringMultiline$/i.test(String(node.class_type || ''))) {
      node.inputs.value = String(prompt);
    }
  }
}

/**
 * TTS 语音合成（阿里 DashScope CosyVoice / OpenAI TTS）
 */
async function textToVoice(config, text, params = {}) {
  if (!config) throw new Error('未配置可用的语音合成模型');
  const extra = parseExtra(config);
  const model = extra.model || 'cosyvoice-v1';

  if (String(config.model_type || '').toLowerCase() === 'openai') {
    const url = (config.endpoint || 'https://api.openai.com/v1').replace(/\/$/, '') + '/audio/speech';
    const res = await axios.post(url, {
      model: extra.model || 'tts-1',
      input: text,
      voice: params.voice || extra.voice || 'alloy',
      response_format: 'mp3',
    }, {
      headers: { Authorization: `Bearer ${config.api_key}`, 'Content-Type': 'application/json' },
      timeout: 120000,
      responseType: 'arraybuffer',
    });
    return { buffer: Buffer.from(res.data), provider: 'openai', format: 'mp3', configInfo: buildConfigInfo(config, extra) };
  }

  // 阿里 CosyVoice/qwen3-tts 异步任务（部分模型同步返回）
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${config.api_key}`,
  };
  const url = (config.endpoint || 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation').replace(/\/$/, '');
  // CosyVoice 支持描述式音色：voiceHint/voice_hint（如角色 voice_prompt）传给 parameters，缺省不传
  const parameters = { voice: params.voice || extra.voice || 'Cherry' };
  if (params.voiceHint || params.voice_hint) parameters.timbre = params.voiceHint || params.voice_hint;
  const res = await axios.post(url, {
    model,
    input: { text },
    parameters,
  }, { headers, timeout: 120000 });

  // qwen3-tts-flash 等模型同步返回 output.audio.url
  const audioUrl = res.data?.output?.audio?.url || '';
  if (audioUrl) {
    return { audioUrl, provider: 'alibaba', configInfo: buildConfigInfo(config, extra) };
  }
  return { taskId: res.data?.output?.task_id || '', provider: 'alibaba', configInfo: buildConfigInfo(config, extra) };
}

/**
 * 轮询异步任务结果（DashScope 通用 / Agnes 独立查询端点）
 */
async function pollTask(config, taskId, { interval = 3000, timeout = 180000 } = {}) {
  const headers = { Authorization: `Bearer ${config.api_key}` };

  // Agnes：GET <origin>/agnesapi?video_id=<taskId>&model_name=<model>（/agnesapi 在根路径，不带 /v1）
  if ((config.model_type || '').toLowerCase() === 'agnes') {
    const extra = parseExtra(config);
    const endpoint = (config.endpoint || 'https://apihub.agnes-ai.com/v1').replace(/\/$/, '');
    const origin = new URL(endpoint).origin;
    const model = extra.model || 'agnes-video-2.5-flash';
    const start = Date.now();
    // Agnes 状态查询有短时间窗限流（实测 ~10 次/窗口），3s 轮询会撞 429。
    // 基础间隔 8s（≈7.5 次/分钟，在限流内），撞限流时翻倍退避重试而不是整体失败。
    let delay = Math.max(interval, 8000);
    while (Date.now() - start < timeout) {
      let res;
      try {
        res = await axios.get(`${origin}/agnesapi`, {
          params: { video_id: taskId, model_name: model },
          headers,
          timeout: 30000,
        });
      } catch (e) {
        // 429 限流 / 网络抖动：退避后重试，不当作失败
        if (e.response?.status === 429 || !e.response) {
          delay = Math.min(delay * 2, 15000);
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
        throw e;
      }
      delay = Math.max(interval, 8000); // 成功后恢复基础轮询节奏
      const d = res.data || {};
      const status = String(d.status || d.task_status || d.state || '').toLowerCase();
      if (status === 'completed' || status === 'succeeded' || status === 'success' || d.result) {
        return d;
      }
      if (status === 'failed' || status === 'error' || status === 'cancelled') {
        throw new Error(`任务失败: ${d.message || d.error || d.fail_reason || '未知错误'}`);
      }
      await new Promise((r) => setTimeout(r, delay));
    }
    throw new Error('Agnes 任务轮询超时');
  }

  const url = (config.endpoint || 'https://dashscope.aliyuncs.com/api/v1/tasks').replace(/\/$/, '') + `/${taskId}`;
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const res = await axios.get(url, { headers, timeout: 30000 });
    const status = res.data?.output?.task_status;
    if (status === 'SUCCEEDED') {
      return res.data.output;
    }
    if (status === 'FAILED') {
      throw new Error(`任务失败: ${res.data.output?.message || '未知错误'}`);
    }
    await new Promise((r) => setTimeout(r, interval));
  }
  throw new Error('任务轮询超时');
}

/**
 * 文生文降级链包装：调用方可传 explicit.configId 指定用某条配置（跳过降级链）；
 * 未指定时走原 withFailover 链（默认优先）。configId 配置不存在/未启用时抛错，不降级——用户显式选择不能被旁路。
 */
async function chatWithInfoAutoEx(opts, explicit) {
  const auto = withFailover('text2text', chatWithInfo, { isUsable: (r) => !!r.text });
  if (explicit && explicit.configId) {
    const { db } = require('../db');
    const cfg = db.prepare('SELECT * FROM api_configs WHERE id = ? AND enabled = 1').get(explicit.configId);
    if (!cfg) throw new Error('指定配置不存在或未启用，请检查 API 配置');
    const result = await chatWithInfo(cfg, opts);
    result.config = cfg;
    result.configInfo = { ...result.configInfo, failoverChain: [] };
    return result;
  }
  return auto(opts);
}

module.exports = {
  getConfig,
  getConfigChain,
  getAllConfigs,
  getEffectiveConfigs,
  describeConfig,
  chat,
  chatWithInfo,
  extractJson,
  textToImage,
  textToVideo,
  imageToImage,
  imageToVideo,
  textToMusic,
  textToVoice,
  referenceToVideo,
  pollTask,
  parseExtra,
  stageImgFiles, // ComfyUI 图生图参考图 staging（调试/链路验证复用）
  injectImgRefs,
  // 多供应商失败降级链（生产生成链路调用这些，debug 路由继续用原始单配置方法）
  textToImageAuto: withFailoverEx('text2image', textToImage, { isUsable: hasMedia }),
  textToVoiceAuto: withFailoverEx('text2voice', textToVoice, { isUsable: hasMedia }),
  textToMusicAuto: withFailoverEx('text2music', textToMusic, { isUsable: hasMedia }),
  imageToImageAuto: withFailoverEx('image2image', imageToImage, { isUsable: hasMedia }),
  textToVideoAuto: withFailoverEx('text2video', textToVideo, { isUsable: hasMedia }),
  imageToVideoAuto: withFailoverEx('image2video', imageToVideo, { isUsable: hasMedia }),
  referenceToVideoAuto: withFailoverEx('ref2va', referenceToVideo, { isUsable: hasMedia }),
  chatWithInfoAuto: chatWithInfoAutoEx,
  withFailover,
  withFailoverEx,
};
