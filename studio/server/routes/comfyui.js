/**
 * ComfyUI 运行时管理路由
 * 对本地 ComfyUI 做 REST 管理：中断 / 释放显存 / 上传参考图 / 队列查看与清空 / 节点定义校验
 * 地址来源：请求体 endpoint 优先，否则取 api_configs 里启用的 ComfyUI 配置
 */
const { Router } = require('express');
const axios = require('axios');
const FormData = require('form-data');
const multer = require('multer');
const { db } = require('../db');

const router = Router();

// 上传图片用 multer 内存存储（app 未全局挂 multer）
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

/** 从请求体或 DB 解析 ComfyUI 地址 */
function resolveBaseUrl(endpoint) {
  if (endpoint) return String(endpoint).replace(/\/$/, '');
  const rows = db.prepare('SELECT * FROM api_configs WHERE enabled = 1').all();
  for (const cfg of rows) {
    if (String(cfg.model_type || '').toLowerCase() === 'comfyui' && cfg.endpoint) {
      return cfg.endpoint.replace(/\/$/, '');
    }
  }
  return null;
}

/** axios 错误转可读信息 */
function describeError(e) {
  let msg = e.message || String(e);
  const d = e.response?.data;
  if (typeof d === 'string' && d.trim()) msg = `${msg}（${d.trim().slice(0, 300)}）`;
  else if (d?.error?.message) msg = `${msg}（${d.error.message.slice(0, 300)}）`;
  else if (d?.message) msg = `${msg}（${d.message.slice(0, 300)}）`;
  return msg;
}

// 中断当前/指定任务
// POST /api/comfyui/interrupt  { endpoint?, promptId? }
router.post('/interrupt', async (req, res) => {
  const base = resolveBaseUrl(req.body?.endpoint);
  if (!base) return res.status(400).json({ success: false, error: '未配置 ComfyUI 地址' });
  try {
    const { promptId } = req.body || {};
    await axios.post(`${base}/interrupt`, promptId ? { prompt_id: promptId } : {}, { timeout: 10000 });
    res.json({ success: true, message: '已发送中断请求' });
  } catch (e) {
    res.status(500).json({ success: false, error: describeError(e) });
  }
});

// 释放显存（free model memory）
// POST /api/comfyui/free-memory  { endpoint?, unload_models? }
router.post('/free-memory', async (req, res) => {
  const base = resolveBaseUrl(req.body?.endpoint);
  if (!base) return res.status(400).json({ success: false, error: '未配置 ComfyUI 地址' });
  try {
    const { unload_models = true, free_memory = true } = req.body || {};
    await axios.post(`${base}/free`, { unload_models, free_memory }, { timeout: 10000 });
    res.json({ success: true, message: '已请求释放显存' });
  } catch (e) {
    res.status(500).json({ success: false, error: describeError(e) });
  }
});

// 查看队列
// GET /api/comfyui/queue?endpoint=
router.get('/queue', async (req, res) => {
  const base = resolveBaseUrl(req.query?.endpoint);
  if (!base) return res.status(400).json({ success: false, error: '未配置 ComfyUI 地址' });
  try {
    const r = await axios.get(`${base}/queue`, { timeout: 10000 });
    const queue = r.data || {};
    res.json({
      success: true,
      running: Array.isArray(queue.queue_running) ? queue.queue_running : [],
      pending: Array.isArray(queue.queue_pending) ? queue.queue_pending : [],
      runningCount: (queue.queue_running || []).length,
      pendingCount: (queue.queue_pending || []).length,
    });
  } catch (e) {
    res.status(500).json({ success: false, error: describeError(e) });
  }
});

// 清空队列
// POST /api/comfyui/queue/clear  { endpoint? }
router.post('/queue/clear', async (req, res) => {
  const base = resolveBaseUrl(req.body?.endpoint);
  if (!base) return res.status(400).json({ success: false, error: '未配置 ComfyUI 地址' });
  try {
    await axios.post(`${base}/queue`, { clear: true }, { timeout: 10000 });
    res.json({ success: true, message: '队列已清空' });
  } catch (e) {
    res.status(500).json({ success: false, error: describeError(e) });
  }
});

// 上传参考图（image2image / 角色一致性参考图）
// POST /api/comfyui/upload-image  multipart: image  { endpoint?, subfolder?, overwrite? }
router.post('/upload-image', upload.single('image'), async (req, res) => {
  const base = resolveBaseUrl(req.body?.endpoint);
  if (!base) return res.status(400).json({ success: false, error: '未配置 ComfyUI 地址' });

  if (!req.file?.buffer) {
    return res.status(400).json({ success: false, error: '缺少图片文件（字段名 image）' });
  }

  try {
    const form = new FormData();
    const origName = req.file.originalname || `ref_${Date.now()}.png`;
    form.append('image', req.file.buffer, { filename: origName, contentType: req.file.mimetype || 'image/png' });
    form.append('type', 'input');
    if (req.body?.subfolder) form.append('subfolder', req.body.subfolder);
    if (req.body?.overwrite) form.append('overwrite', String(req.body.overwrite));

    const r = await axios.post(`${base}/upload/image`, form, {
      headers: { ...form.getHeaders() },
      timeout: 30000,
      maxBodyLength: 50 * 1024 * 1024,
      maxContentLength: 50 * 1024 * 1024,
    });
    res.json({ success: true, data: r.data || {}, message: `已上传 ${r.data?.name || '图片'}` });
  } catch (e) {
    res.status(500).json({ success: false, error: describeError(e) });
  }
});

// 节点定义校验（工作流导入前检查 class 是否存在）
// GET /api/comfyui/object-info/:class  { endpoint? }
router.get('/object-info/:class', async (req, res) => {
  const base = resolveBaseUrl(req.query?.endpoint);
  if (!base) return res.status(400).json({ success: false, error: '未配置 ComfyUI 地址' });
  try {
    const cls = req.params.class;
    const r = await axios.get(`${base}/object_info/${encodeURIComponent(cls)}`, { timeout: 10000 });
    res.json({ success: true, data: r.data || {} });
  } catch (e) {
    res.status(500).json({ success: false, error: describeError(e) });
  }
});

module.exports = router;
