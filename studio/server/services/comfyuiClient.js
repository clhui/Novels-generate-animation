/**
 * ComfyUI 客户端：真实提交工作流并取回生成结果
 * 支持:
 *  - checkAlive     健康检查
 *  - buildPrompt    占位符替换 + 节点覆盖
 *  - submitPrompt   提交 /prompt
 *  - pollHistory    轮询 /history/<prompt_id>
 *  - generate       一键文生图（提交 → 轮询 → 下载落盘）
 *
 * 工作流模板为 ComfyUI API 格式（节点 map + class_type），可直接 POST /prompt。
 * 模板中的 [TEXT_PROMPT] / [NEGATIVE_PROMPT] 占位符被替换为实际提示词。
 */
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const { saveBufferToUploads } = require('./fileStorage');

// studio/ 位于仓库根目录下，工作流模板在仓库根/comfyui_workflows/
const PROJECT_ROOT = path.resolve(__dirname, '..', '..', '..'); // 仓库根
const DEFAULT_WORKFLOW = 'comfyui_workflows/rtx3060_12g_text2image_optimized.json';

/**
 * 检查 ComfyUI 服务是否在线
 * @param {string} baseUrl
 * @returns {Promise<boolean>}
 */
async function checkAlive(baseUrl) {
  if (!baseUrl) throw new Error('ComfyUI 地址为空');
  const url = `${baseUrl.replace(/\/$/, '')}/system_stats`;
  try {
    const res = await axios.get(url, { timeout: 5000 });
    return res.status === 200 && !!res.data?.system;
  } catch (e) {
    return false;
  }
}

/**
 * 释放 ComfyUI 显存/内存：POST /free { unload_models, free_memory }
 * （unload_models 卸载常驻模型，free_memory 触发 torch empty_cache + gc）
 * 视频类工作流模型大（H3 等），每次执行后调用，防止下一次执行 OOM；图片工作流不需要。
 * 清理失败只告警不抛错——不能因清理失败让已成功的生成报错。
 * @param {string} baseUrl
 */
async function freeMemory(baseUrl) {
  const base = String(baseUrl || '').replace(/\/$/, '');
  if (!base) return;
  try {
    await axios.post(`${base}/free`, { unload_models: true, free_memory: true }, { timeout: 30000 });
    console.log('[ComfyUI] 已请求释放显存/内存（卸载模型）');
  } catch (e) {
    console.warn('[ComfyUI] 释放显存/内存失败（忽略）:', e.message);
  }
}

/**
 * 加载工作流模板 JSON
 * source 支持三种形式:
 *  - '' / 'saved' / undefined → 默认模板文件 DEFAULT_WORKFLOW
 *  - DB 工作流 ID（workflows 表主键）→ 从库加载 workflow_json
 *  - 文件路径（绝对 / 相对项目根）→ 从文件加载
 * @param {string} source
 * @returns {object} API 格式工作流
 */
function loadWorkflow(source) {
  if (source && !['saved', ''].includes(source)) {
    // 先尝试按 DB 工作流 ID 加载（旧库迁移来的 ID 是 mibaxxx 短串，新的是 uuid）
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(source);
    const isLikelyFile = /\.json$/i.test(source) || path.isAbsolute(source) || source.includes('/');
    if (!isLikelyFile || isUuid) {
      try {
        const { db } = require('../db');
        const row = db.prepare('SELECT workflow_json FROM workflows WHERE id = ?').get(source);
        if (row?.workflow_json) {
          return JSON.parse(row.workflow_json);
        }
      } catch (e) {
        console.warn('[ComfyUI] 从 DB 加载工作流失败:', e.message);
      }
      // DB 查不到且不是文件路径，抛错提示
      if (!isLikelyFile) throw new Error(`工作流不存在: ${source}`);
    }
  }

  let file = source || DEFAULT_WORKFLOW;
  if (!path.isAbsolute(file)) file = path.resolve(PROJECT_ROOT, file);
  if (!fs.existsSync(file)) throw new Error(`ComfyUI 工作流模板不存在: ${file}`);
  return JSON.parse(fs.readFileSync(file, 'utf-8'));
}

/**
 * 分辨率档位 → 像素表（'720P'/'1080P'/'1K'/'2K' 这类无 WxH 的档位串）
 */
const TIER_PIXELS = {
  '480P': [832, 480],
  '720P': [1280, 720],
  '1080P': [1920, 1080],
  '1K': [1024, 1024],
  '2K': [2048, 1152],
};

/** 核心包 comfy_extras/nodes_resolution.py ResolutionSelector 的 aspect_ratio 枚举原串。
 *  必须精确匹配：ComfyUI 对枚举校验失败的输出节点是「静默忽略」（日志 Output will be ignored），
 *  任务照样报 success → 后端只见「完成但无产物」。查实时枚举：GET /object_info/ResolutionSelector。 */
const ASPECT_RATIO_ENUM = [
  ['1:1 (Square)', 1],
  ['2:3 (Portrait Photo)', 2 / 3],
  ['3:2 (Photo)', 3 / 2],
  ['3:4 (Portrait Standard)', 3 / 4],
  ['4:3 (Standard)', 4 / 3],
  ['9:16 (Portrait Widescreen)', 9 / 16],
  ['16:9 (Widescreen)', 16 / 9],
  ['21:9 (Ultrawide)', 21 / 9],
];
/** 宽高 → 枚举里最近的宽高比原串（log 距离比较，竖屏/横屏对称） */
function aspectLabel(w, h) {
  const r = w / h;
  let best = ASPECT_RATIO_ENUM[0];
  for (const c of ASPECT_RATIO_ENUM) {
    if (Math.abs(Math.log(r / c[1])) < Math.abs(Math.log(r / best[1]))) best = c;
  }
  return best[0];
}

/**
 * 把 resolution（'WxH' / 'W*H' / 档位串）派生成工作流各尺寸范式需要的字段：
 * { width, height, megapixels, aspect_ratio }。解析失败返回 null。
 */
function deriveResolutionFields(resolution) {
  if (resolution == null || resolution === '') return null;
  const s = String(resolution).trim();
  const m = /^(\d+)\s*[x*×]\s*(\d+)$/i.exec(s);
  const [w, h] = m ? [Number(m[1]), Number(m[2])] : (TIER_PIXELS[s.toUpperCase()] || []);
  if (!w || !h) return null;
  return {
    width: w,
    height: h,
    megapixels: +((w * h) / (1024 * 1024)).toFixed(2),
    aspect_ratio: aspectLabel(w, h),
  };
}

/**
 * 提示词注入通道优先级（同字段后执行者覆盖先执行者，设计文档 §6）：
 *   1) 占位符 [TEXT_PROMPT]/[NEGATIVE_PROMPT]（本函数）
 *   2) 连线兜底 injectPromptByWiring（仅无占位符时，本函数）
 *   3) node_mapping 的 prompt 条目（beforeSubmit → applyScenarioMapping，精确覆盖 1/2）
 *   4) ref 家族 applyRef2vaPrompt（PrimitiveStringMultiline，H3 无 CLIPTextEncode 时）
 * 空 prompt 由调用方负责报错（调试路由已改为显式抛错，不再静默兜底）。
 * 替换占位符并应用节点覆盖 + 运行时参数注入
 * 占位符: [TEXT_PROMPT] / [NEGATIVE_PROMPT] / [STEPS]
 * overrides: { '8': { steps: 24, seed: 123, cfg: 6.5 }, '2': { width: 1024 } }
 * runParams: 运行时数值（如 { megapixels: 0.8 }），注入到任何含对应字段的节点（不依赖节点 id）
 * 尺寸源：width/height 数值对（注册表范式）；存量调用方仍传 resolution（'W*H'/档位串）时先解析成宽高。
 * @param {object} workflow
 * @param {{prompt: string, negativePrompt?: string, overrides?: object, runParams?: object}} opts
 * @returns {object} 深拷贝后的新工作流
 */
function buildPrompt(workflow, { prompt, negativePrompt, overrides = {}, runParams = {}, width, height, resolution, steps } = {}) {
  const wf = JSON.parse(JSON.stringify(workflow));
  // ComfyUI API 格式不允许顶层 comment 等非节点字段（会被当作节点校验报错）
  delete wf.comment;
  // 占位符替换：直接在节点 inputs 上替换，避免整串序列化时提示词里的换行/引号破坏 JSON
  const subs = {
    '[TEXT_PROMPT]': prompt || '',
    '[NEGATIVE_PROMPT]': negativePrompt || '',
    '[STEPS]': String(steps != null && steps !== '' ? steps : 24),
  };
  let promptWired = false;
  for (const node of Object.values(wf)) {
    if (!node || typeof node !== 'object' || !node.inputs) continue;
    for (const key of Object.keys(node.inputs)) {
      const v = node.inputs[key];
      if (typeof v !== 'string') continue;
      for (const [ph, repl] of Object.entries(subs)) {
        if (v.includes(ph)) {
          node.inputs[key] = v.split(ph).join(repl);
          if (ph === '[TEXT_PROMPT]') promptWired = true;
        }
      }
    }
  }

  // 工作流没有 [TEXT_PROMPT] 占位符时（如 qwen-image-edit 这类编辑模型，提示词节点是空 prompt 字段、无占位符），
  // buildPrompt 不会把提示词写进任何节点，模型实际按节点里硬编码的示例句在生成——提示词被静默丢弃。
  // 此时按 KSampler 的 positive / negative 连线反查「提示词编码」节点，把实际提示词注入进去。
  // 有占位符的正常工作流不受影响（promptWired=true 直接跳过）。
  if (!promptWired) {
    injectPromptByWiring(wf, prompt || '', negativePrompt || '');
  }

  for (const [nodeId, patch] of Object.entries(overrides || {})) {
    if (wf[nodeId]?.inputs) {
      wf[nodeId].inputs = { ...wf[nodeId].inputs, ...patch };
    }
  }

  // 尺寸统一扇出：工作流尺寸节点有两套范式——「宽×高」与「宽高比+兆像素」。
  // 以 width/height 数值对（注册表范式）为唯一输入源，按节点实际拥有的字段派生注入：
  // 有 width/height 写像素、有 megapixels 写 MP、有 aspect_ratio 写最近档位（ResolutionSelector 枚举原串）。
  // 兼容：存量调用方只传 resolution（'W*H'/档位串）时先解析成宽高；显式 runParams 其后注入，优先级更高。
  let w = width != null && width !== '' ? Number(width) : null;
  let h = height != null && height !== '' ? Number(height) : null;
  if ((!w || !h) && resolution) {
    const d = deriveResolutionFields(resolution);
    if (d) { w = w || d.width; h = h || d.height; }
  }
  if (w && h) {
    const derived = {
      width: w,
      height: h,
      megapixels: +((w * h) / (1024 * 1024)).toFixed(2),
      aspect_ratio: aspectLabel(w, h),
    };
    for (const node of Object.values(wf)) {
      if (!node?.inputs) continue;
      for (const [k, v] of Object.entries(derived)) {
        if (!(k in node.inputs)) continue;
        if (k === 'aspect_ratio') {
          if (typeof node.inputs[k] === 'string') node.inputs[k] = v;
        } else if (typeof node.inputs[k] === 'number') {
          node.inputs[k] = v;
        }
      }
    }
  }

  // 运行时数值注入（如 megapixels 0.1-1.0）：不依赖节点 id，注入到任何含该字段的节点
  //（兼容 ImageScaleToTotalPixels / ResolutionSelector 等带 megapixels 的节点）
  if (runParams && typeof runParams === 'object') {
    for (const node of Object.values(wf)) {
      if (!node?.inputs) continue;
      for (const [k, v] of Object.entries(runParams)) {
        if (v == null || v === '') continue;
        const num = typeof v === 'number' ? v : Number(v);
        if (!Number.isNaN(num) && k in node.inputs) node.inputs[k] = num;
      }
    }
  }
  return wf;
}

/**
 * 无占位符工作流的提示词兜底注入：沿线找到 KSampler 的 positive/negative 所连的提示词编码节点，
 * 把 prompt / negativePrompt 写入其文本字段（prompt/text/text_g/text_l 优先）。找不到可写字段则跳过（不报错）。
 */
function injectPromptByWiring(wf, prompt, negativePrompt) {
  const textFields = ['prompt', 'text', 'text_g', 'text_l'];
  const setTextField = (node, value) => {
    if (!node || typeof node !== 'object' || !node.inputs) return;
    for (const field of textFields) {
      if (typeof node.inputs[field] === 'string') {
        node.inputs[field] = value;
        return;
      }
    }
  };
  for (const node of Object.values(wf)) {
    if (!node || typeof node !== 'object' || !node.inputs) continue;
    if (!['KSampler', 'KSamplerAdvanced'].includes(node.class_type)) continue;
    const posRef = node.inputs.positive;
    const negRef = node.inputs.negative;
    if (Array.isArray(posRef) && wf[posRef[0]]) setTextField(wf[posRef[0]], prompt);
    if (Array.isArray(negRef) && wf[negRef[0]]) setTextField(wf[negRef[0]], negativePrompt);
  }
}

/**
 * 提交 prompt 到 ComfyUI
 * @param {string} baseUrl
 * @param {object} prompt API 格式工作流
 * @returns {Promise<string>} prompt_id
 */
/**
 * 底模自动修复：检查 CheckpointLoaderSimple 节点引用的 ckpt 是否在本机可用列表，
 * 不在则替换为合适的可用底模（避免模板硬编码底模与本机不符导致 400）。
 * 结果按 baseUrl+ckpt 缓存 60s，避免每次提交都拉 object_info。
 * @param {string} baseUrl
 * @param {object} prompt API 格式工作流（原地修改）
 */
const checkpointCache = new Map(); // baseUrl -> { list, fetchedAt }

async function repairCheckpoints(baseUrl, prompt) {
  const base = String(baseUrl || '').replace(/\/$/, '');
  if (!base) return;

  // 收集所有 CheckpointLoaderSimple 节点
  const ckptNodes = [];
  for (const [id, node] of Object.entries(prompt || {})) {
    if (node?.class_type === 'CheckpointLoaderSimple' && typeof node.inputs?.ckpt_name === 'string') {
      ckptNodes.push({ id, name: node.inputs.ckpt_name });
    }
  }
  if (ckptNodes.length === 0) return;

  // 从缓存取合法列表（60s）
  let list = null;
  const cached = checkpointCache.get(base);
  if (cached && Date.now() - cached.fetchedAt < 60000) list = cached.list;
  if (!list) {
    try {
      const r = await axios.get(`${base}/object_info/CheckpointLoaderSimple`, { timeout: 8000 });
      list = r.data?.CheckpointLoaderSimple?.input?.required?.ckpt_name?.[0] || null;
      checkpointCache.set(base, { list, fetchedAt: Date.now() });
    } catch (e) {
      return; // 拉取失败不阻塞提交，让 ComfyUI 自己报错
    }
  }
  if (!list || list.length === 0) return;

  // 偏好顺序：优先 SDXL 系（NoobAI/RealVis/juggernaut），其次 v1-5
  const preferOrder = ['NoobAI', 'RealVis', 'juggernaut', 'zavychroma', 'v1-5'];
  let fallback = null;
  for (const pref of preferOrder) {
    const hit = list.find((n) => n.includes(pref));
    if (hit) { fallback = hit; break; }
  }
  if (!fallback) fallback = list[0];

  for (const { id, name } of ckptNodes) {
    if (!list.includes(name)) {
      console.warn(`[ComfyUI] 底模 ${name} 不在本机列表，自动替换为 ${fallback}（节点 ${id}）`);
      prompt[id].inputs.ckpt_name = fallback;
    }
  }
}

async function submitPrompt(baseUrl, prompt) {
  await repairCheckpoints(baseUrl, prompt);
  const url = `${baseUrl.replace(/\/$/, '')}/prompt`;
  const res = await axios.post(url, { prompt }, { timeout: 30000 });
  const pid = res.data?.prompt_id;
  if (!pid) throw new Error(`ComfyUI 未返回 prompt_id: ${JSON.stringify(res.data).slice(0, 200)}`);
  return pid;
}

/**
 * 轮询任务结果
 * @param {Function} [opts.onPoll] (attempt) => void 每次轮询回调
 * @returns {Promise<object>} history 中该任务的记录 {outputs, status, ...}
 */
async function pollHistory(baseUrl, promptId, { interval = 2000, timeout = 300000, onPoll } = {}) {
  const url = `${baseUrl.replace(/\/$/, '')}/history/${promptId}`;
  const start = Date.now();
  let attempt = 0;
  while (Date.now() - start < timeout) {
    attempt++;
    onPoll?.(attempt);
    const res = await axios.get(url, { timeout: 30000 });
    const rec = res.data?.[promptId];
    if (rec) {
      if (rec.status?.status_str === 'error') {
        throw new Error(`ComfyUI 任务失败: ${rec.status?.messages?.map((m) => m?.[1]?.message || '').filter(Boolean).join('; ') || '未知错误'}`);
      }
      if (rec.outputs && Object.keys(rec.outputs).length > 0) {
        return rec;
      }
      // 某些版本 completed 为 false 表示还在执行
      if (rec.status?.completed === true && (!rec.outputs || Object.keys(rec.outputs).length === 0)) {
        throw new Error('ComfyUI 任务完成但无输出');
      }
    }
    await new Promise((r) => setTimeout(r, interval));
  }
  throw new Error('ComfyUI 任务轮询超时');
}

/**
 * 从 history outputs 提取图片信息
 * @returns {Array<{filename: string, subfolder: string, type: string}>}
 */
function extractImages(outputs) {
  const images = [];
  for (const node of Object.values(outputs || {})) {
    for (const img of node?.images || []) {
      images.push({ filename: img.filename, subfolder: img.subfolder || '', type: img.type || 'output' });
    }
  }
  return images;
}

/**
 * 从 history outputs 提取音频信息（音乐生成工作流 SaveAudioMP3 输出在 node.audio）
 * @returns {Array<{filename: string, subfolder: string, type: string}>}
 */
function extractAudio(outputs) {
  const audio = [];
  for (const node of Object.values(outputs || {})) {
    for (const a of node?.audio || []) {
      audio.push({ filename: a.filename, subfolder: a.subfolder || '', type: a.type || 'output' });
    }
  }
  return audio;
}

/**
 * 从 ComfyUI 下载图片并落盘到 uploads
 * @param {string} baseUrl
 * @param {{filename: string, subfolder: string, type: string}} img
 * @returns {Promise<string>} /uploads/xxx 路径
 */
async function downloadImage(baseUrl, img) {
  const url = `${baseUrl.replace(/\/$/, '')}/view?filename=${encodeURIComponent(img.filename)}&subfolder=${encodeURIComponent(img.subfolder || '')}&type=${encodeURIComponent(img.type || 'output')}`;
  const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 60000 });
  const ext = path.extname(img.filename).replace(/^\./, '') || 'png';
  const webPath = await saveBufferToUploads(Buffer.from(res.data), { ext, prefix: 'comfyui' });
  return webPath;
}

/**
 * 从 ComfyUI 下载音频并落盘到 uploads（AceStep 音乐生成）
 * @param {string} baseUrl
 * @param {{filename: string, subfolder: string, type: string}} audio
 * @returns {Promise<string>} /uploads/xxx 路径
 */
async function downloadAudio(baseUrl, audio) {
  const url = `${baseUrl.replace(/\/$/, '')}/view?filename=${encodeURIComponent(audio.filename)}&subfolder=${encodeURIComponent(audio.subfolder || '')}&type=${encodeURIComponent(audio.type || 'output')}`;
  const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 120000 });
  const ext = path.extname(audio.filename).replace(/^\./, '') || 'mp3';
  const webPath = await saveBufferToUploads(Buffer.from(res.data), { ext, prefix: 'comfyui' });
  return webPath;
}

/**
 * 从 history outputs 提取视频信息（参考生视频 VHS_VideoCombine 输出在 node.gifs，兼容 node.video）
 * @returns {Array<{filename: string, subfolder: string, type: string}>}
 */
function extractVideo(outputs) {
  const vids = [];
  for (const node of Object.values(outputs || {})) {
    for (const g of node?.gifs || []) {
      vids.push({ filename: g.filename, subfolder: g.subfolder || '', type: g.type || 'output' });
    }
    for (const v of node?.video || []) {
      vids.push({ filename: v.filename, subfolder: v.subfolder || '', type: v.type || 'output' });
    }
  }
  return vids;
}

/**
 * 从 ComfyUI 下载视频并落盘到 uploads（参考生视频输出）
 * @param {string} baseUrl
 * @param {{filename: string, subfolder: string, type: string}} video
 * @returns {Promise<string>} /uploads/xxx.mp4 路径
 */
async function downloadVideo(baseUrl, video) {
  const url = `${baseUrl.replace(/\/$/, '')}/view?filename=${encodeURIComponent(video.filename)}&subfolder=${encodeURIComponent(video.subfolder || '')}&type=${encodeURIComponent(video.type || 'output')}`;
  const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 180000 });
  const ext = path.extname(video.filename).replace(/^\./, '') || 'mp4';
  const webPath = await saveBufferToUploads(Buffer.from(res.data), { ext, prefix: 'comfyui' });
  return webPath;
}

/**
 * 服务端流式上传本地媒体文件到 ComfyUI input 目录
 * 走 {base}/upload/image 端点（文件类型无关，VHS LoadVideo/LoadAudio 都从 input 目录读）。
 * 用 fs.createReadStream 流式传输，绕开 multer 内存上限与 Express 中转。
 * @param {string} baseUrl
 * @param {{filePath: string, filename: string, subfolder?: string, type?: string, overwrite?: boolean}} opts
 * @returns {Promise<{name: string, subfolder: string, type: string}>} ComfyUI 侧的文件标识
 */
async function uploadMedia(baseUrl, { filePath, filename, subfolder = '', type = 'input', overwrite = false } = {}) {
  if (!filePath || !fs.existsSync(filePath)) throw new Error(`媒体文件不存在: ${filePath || '(空)'}`);
  const FormData = require('form-data');
  const form = new FormData();
  form.append('image', fs.createReadStream(filePath), { filename });
  form.append('type', type);
  if (subfolder) form.append('subfolder', subfolder);
  form.append('overwrite', String(overwrite));
  const r = await axios.post(`${baseUrl.replace(/\/$/, '')}/upload/image`, form, {
    headers: { ...form.getHeaders() },
    timeout: 120000,
    maxBodyLength: 500 * 1024 * 1024,
    maxContentLength: 500 * 1024 * 1024,
  });
  return {
    name: r.data?.name || filename,
    subfolder: r.data?.subfolder || subfolder,
    type: r.data?.type || type,
  };
}

/**
 * 一键文生图：提交 → 轮询 → 下载落盘
 * @param {string} baseUrl ComfyUI 地址
 * @param {{prompt: string, negativePrompt?: string, workflowSource?: string, overrides?: object, onProgress?: Function}} opts
 * @returns {Promise<{provider: 'comfyui', url: string, images: string[]}>}
 */
async function generate(baseUrl, { prompt, negativePrompt, workflowSource, overrides, onProgress, runParams, width, height, resolution, steps, beforeSubmit } = {}) {
  if (!baseUrl) throw new Error('未配置 ComfyUI 地址，请先编辑 API 配置');
  onProgress?.(20, '加载工作流...');
  const workflow = loadWorkflow(workflowSource);
  const promptObj = buildPrompt(workflow, { prompt, negativePrompt, overrides, runParams, width, height, resolution, steps });
  beforeSubmit?.(promptObj); // 提交前最后一次修改 promptObj（node_mapping 注入等）

  onProgress?.(35, '提交任务...');
  const promptId = await submitPrompt(baseUrl, promptObj);
  onProgress?.(50, '任务已提交，等待生成...');

  const rec = await pollHistory(baseUrl, promptId, {
    onPoll: (attempt) => onProgress?.(50 + Math.min(attempt * 3, 40), `采样中...`),
  });

  const images = extractImages(rec.outputs);
  if (images.length === 0) throw new Error('ComfyUI 完成但未找到输出图片');

  onProgress?.(92, '下载生成结果...');
  const urls = [];
  for (const img of images) {
    urls.push(await downloadImage(baseUrl, img));
  }
  onProgress?.(100, '完成');
  return { provider: 'comfyui', url: urls[0] || '', images: urls };
}

/**
 * 一键文生音乐（AceStep）：提交 → 轮询 → 下载音频落盘
 * @param {string} baseUrl ComfyUI 地址
 * @param {{prompt: string, workflowSource?: string, overrides?: object, onProgress?: Function}} opts
 * @returns {Promise<{provider: 'comfyui', url: string, audio: string[]}>}
 */
async function generateAudio(baseUrl, { prompt, workflowSource, overrides, onProgress, beforeSubmit, pollTimeout } = {}) {
  if (!baseUrl) throw new Error('未配置 ComfyUI 地址，请先编辑 API 配置');
  onProgress?.(20, '加载音乐工作流...');
  const workflow = loadWorkflow(workflowSource);
  const promptObj = buildPrompt(workflow, { prompt, overrides });
  // AceStep 音乐/歌曲工作流的提示词在 TextEncodeAceStepAudio(.1.5) 节点的 tags 字段（无 [TEXT_PROMPT] 占位符），
  // 生成前直接替换为实际 prompt，避免始终生成模板默认音乐。1.5 类名带后缀，用前缀正则命中。
  for (const node of Object.values(promptObj)) {
    if (/^TextEncodeAceStepAudio/i.test(String(node?.class_type || '')) && typeof node.inputs?.tags === 'string') {
      node.inputs.tags = prompt || '';
    }
  }
  beforeSubmit?.(promptObj); // 提交前最后一次修改 promptObj（node_mapping / 字段扫描注入）

  onProgress?.(35, '提交任务...');
  const promptId = await submitPrompt(baseUrl, promptObj);
  onProgress?.(50, '任务已提交，等待生成音乐...');

  // ACE-Step 歌曲/音乐模型大、采样久（60s@50步可达 15 分钟+），默认 5 分钟轮询上限不够，交给调用方放宽
  const rec = await pollHistory(baseUrl, promptId, {
    interval: 2000,
    timeout: pollTimeout || 300000,
    onPoll: (attempt) => onProgress?.(50 + Math.min(attempt * 1.5, 40), `采样中...`),
  });

  const audio = extractAudio(rec.outputs);
  if (audio.length === 0) throw new Error('ComfyUI 完成但未找到输出音频');

  onProgress?.(92, '下载生成结果...');
  const urls = [];
  for (const a of audio) {
    urls.push(await downloadAudio(baseUrl, a));
  }
  onProgress?.(100, '完成');
  return { provider: 'comfyui', url: urls[0] || '', audio: urls };
}

module.exports = {
  checkAlive,
  freeMemory,
  loadWorkflow,
  buildPrompt,
  deriveResolutionFields,
  submitPrompt,
  pollHistory,
  extractImages,
  extractAudio,
  extractVideo,
  downloadImage,
  downloadAudio,
  downloadVideo,
  uploadMedia,
  generate,
  generateAudio,
  DEFAULT_WORKFLOW,
};
