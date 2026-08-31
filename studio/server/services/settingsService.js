/**
 * 全局设置服务
 * settings 表：key-value 全局配置（如 ComfyUI 全局地址）
 */
const { db } = require('../db');

function get(key, fallback = '') {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

function set(key, value) {
  const existing = db.prepare('SELECT key FROM settings WHERE key = ?').get(key);
  if (existing) {
    db.prepare("UPDATE settings SET value = ?, updated_at = datetime('now','localtime') WHERE key = ?").run(String(value ?? ''), key);
  } else {
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run(key, String(value ?? ''));
  }
  return get(key);
}

function getAll() {
  return db.prepare('SELECT key, value FROM settings').all();
}

module.exports = { get, set, getAll };
