/**
 * 项目路由
 */
const { Router } = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const projectService = require('../services/projectService');
const config = require('../config');

const router = Router();
const upload = multer({ dest: path.join(config.uploadDir, 'tmp') });

// 项目列表
router.get('/', (req, res) => {
  res.json(projectService.list());
});

// 项目详情
router.get('/:id', (req, res) => {
  const project = projectService.getById(req.params.id);
  if (!project) return res.status(404).json({ error: '项目不存在' });
  res.json(project);
});

// 创建项目
router.post('/', (req, res) => {
  try {
    const project = projectService.create(req.body || {});
    res.status(201).json(project);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// 上传小说文件
router.post('/upload', upload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: '请选择文件' });
    const content = fs.readFileSync(req.file.path, 'utf-8');
    const title = req.body.title || path.basename(req.file.originalname, path.extname(req.file.originalname));
    const project = projectService.create({ title, content, genre: req.body.genre || '' });
    // 清理临时文件
    try { fs.unlinkSync(req.file.path); } catch {}
    res.status(201).json(project);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// 上传图片（AI 分析参考图 / 通用），存 uploads 返回 /uploads/xxx
router.post('/upload-image', upload.single('image'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: '请选择图片' });
    const dest = path.join(config.uploadDir, `${uuidv4()}${path.extname(req.file.originalname) || '.img'}`);
    fs.renameSync(req.file.path, dest);
    res.status(201).json({ url: `/uploads/${path.basename(dest)}` });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// 上传任意媒体（图片/视频/音频），存 uploads 返回 /uploads/xxx（API 调试用）
router.post('/upload-media', upload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: '请选择文件' });
    const ALLOWED = /\.(png|jpe?g|gif|webp|bmp|mp4|mov|webm|mkv|avi|wav|mp3|ogg|m4a)$/i;
    const ext = path.extname(req.file.originalname);
    if (!ALLOWED.test(ext)) return res.status(400).json({ error: `不支持的文件类型 ${ext || '(无扩展名)'}` });
    const dest = path.join(config.uploadDir, `${uuidv4()}${ext || '.bin'}`);
    fs.renameSync(req.file.path, dest);
    res.status(201).json({ url: `/uploads/${path.basename(dest)}` });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// 更新项目
router.put('/:id', (req, res) => {
  const project = projectService.update(req.params.id, req.body || {});
  if (!project) return res.status(404).json({ error: '项目不存在' });
  res.json(project);
});

// 各 AI 步骤系统提示词（默认值 + 自定义覆盖项），供前端查看/调整
router.get('/:id/prompts', (req, res) => {
  const project = projectService.getById(req.params.id);
  if (!project) return res.status(404).json({ error: '项目不存在' });
  res.json({
    defaults: projectService.PROMPT_DEFAULTS,
    overrides: projectService.getPrompts(req.params.id),
  });
});

// 更新系统提示词覆盖项（key ∈ PROMPT_DEFAULTS：analysis/adaptation/strategy；空字符串恢复默认）
router.put('/:id/prompts', (req, res) => {
  const project = projectService.updatePrompts(req.params.id, req.body || {});
  if (!project) return res.status(404).json({ error: '项目不存在' });
  res.json({ defaults: projectService.PROMPT_DEFAULTS, overrides: projectService.getPrompts(req.params.id) });
});

// 项目设置（浅合并）：如 { use_editing_principles: true } 分镜生成注入剪辑原则开关
router.put('/:id/settings', (req, res) => {
  try {
    const project = projectService.updateSettings(req.params.id, req.body || {});
    if (!project) return res.status(404).json({ error: '项目不存在' });
    res.json({ success: true, settings: projectService.getSettings(req.params.id) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// 删除项目
router.delete('/:id', (req, res) => {
  projectService.remove(req.params.id);
  res.json({ success: true });
});

// AI 分析小说
router.post('/:id/analyze', async (req, res) => {
  try {
    const project = await projectService.analyzeNovel(req.params.id);
    res.json(project);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 生成改编稿
router.post('/:id/adaptation', async (req, res) => {
  try {
    const project = await projectService.generateAdaptation(req.params.id);
    res.json(project);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 改编稿最新版本元信息
router.get('/:id/adaptation-meta', (req, res) => {
  try {
    res.json(projectService.adaptationMeta(req.params.id));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 改编稿历史版本列表（最新在前）
router.get('/:id/adaptation-history', (req, res) => {
  try {
    res.json(projectService.adaptationHistory(req.params.id));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 恢复历史版本改编稿
router.post('/:id/adaptation/restore', (req, res) => {
  try {
    const { versionId } = req.body || {};
    if (!versionId) return res.status(400).json({ error: '缺少 versionId' });
    const project = projectService.restoreAdaptation(req.params.id, versionId);
    res.json(project);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 剧集列表
router.get('/:id/episodes', (req, res) => {
  const { db } = require('../db');
  const rows = db.prepare(
    'SELECT * FROM episodes WHERE project_id = ? ORDER BY episode_number'
  ).all(req.params.id);
  res.json(rows);
});

// 分镜列表（按剧集分组，含画面状态）
router.get('/:id/scenes', (req, res) => {
  const { db } = require('../db');
  const rows = db.prepare(
    `SELECT s.*, e.title AS episode_title, e.episode_number
     FROM scenes s LEFT JOIN episodes e ON s.episode_id = e.id
     WHERE s.project_id = ? ORDER BY e.episode_number, s.scene_number`
  ).all(req.params.id);
  res.json(rows);
});

module.exports = router;
