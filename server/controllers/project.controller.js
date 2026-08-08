const { db } = require('../db/sqlite');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

module.exports = {
  // 上传小说文件
  uploadFile: (req, res) => {
    if (!req.file) return res.status(400).json({ error: '请上传文件' });

    const file = req.file;
    let content = '';

    // 尝试读取文本内容
    if (file.mimetype === 'text/plain' || file.originalname.endsWith('.txt')) {
      try {
        content = fs.readFileSync(file.path, 'utf-8');
      } catch {
        // 二进制文件不读取内容
      }
    }

    const id = uuidv4();
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO novels (id, title, content, original_content, status, current_step, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'draft', 1, ?, ?)
    `).run(id, file.originalname, content, content, now, now);

    const project = db.prepare('SELECT * FROM novels WHERE id = ?').get(id);
    res.status(201).json(parseJsonFields(project));
  },

  list: (req, res) => {
    const stmt = db.prepare('SELECT * FROM novels ORDER BY updated_at DESC');
    const projects = stmt.all().map(parseJsonFields);
    res.json(projects);
  },

  create: (req, res) => {
    const { title, author, genre, content } = req.body;
    if (!title) return res.status(400).json({ error: '项目名称不能为空' });

    const id = uuidv4();
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO novels (id, title, author, genre, content, original_content, status, current_step, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'draft', 1, ?, ?)
    `).run(id, title, author || '', genre || '', content || '', content || '', now, now);

    const project = db.prepare('SELECT * FROM novels WHERE id = ?').get(id);
    res.status(201).json(parseJsonFields(project));
  },

  getById: (req, res) => {
    const project = db.prepare('SELECT * FROM novels WHERE id = ?').get(req.params.id);
    if (!project) return res.status(404).json({ error: '项目未找到' });
    res.json(parseJsonFields(project));
  },

  update: (req, res) => {
    const { title, author, genre, status, current_step } = req.body;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE novels SET title = ?, author = ?, genre = ?, status = ?, current_step = ?, updated_at = ?
      WHERE id = ?
    `).run(
      title || '',
      author || '',
      genre || '',
      status || 'draft',
      current_step || 1,
      now,
      req.params.id
    );

    const project = db.prepare('SELECT * FROM novels WHERE id = ?').get(req.params.id);
    res.json(parseJsonFields(project));
  },

  remove: (req, res) => {
    db.prepare('DELETE FROM assets WHERE novel_id = ?').run(req.params.id);
    db.prepare('DELETE FROM episodes WHERE novel_id = ?').run(req.params.id);
    db.prepare('DELETE FROM scenes WHERE novel_id = ?').run(req.params.id);
    db.prepare('DELETE FROM novels WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  },
};

// 辅助：解析 JSON 字段
function parseJsonFields(project) {
  if (!project) return project;
  const jsonFields = ['analysis_data', 'adaptation_analysis', 'worldbuilding_data', 'art_style_data', 'plot_summary_data'];
  jsonFields.forEach((f) => {
    if (project[f] && typeof project[f] === 'string') {
      try { project[f] = JSON.parse(project[f]); } catch {}
    }
  });
  return project;
}
