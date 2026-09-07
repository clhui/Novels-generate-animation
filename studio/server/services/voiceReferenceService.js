/**
 * 参考音色（音色克隆参考音频）服务
 * 音频放在 ComfyUI 的 input/exampleAudio 目录下；本服务读取目录清单，
 * 并合并每个音频的音色介绍（data/voice-reference-intros.json，key = 不含扩展名的文件名）。
 * 目录位置：settings 表 comfyui_input_dir > 环境变量 COMFYUI_INPUT_DIR > 内置默认值。
 */
const fs = require('fs');
const path = require('path');
const settingsService = require('./settingsService');
const { db } = require('../db');

const AUDIO_EXTS = ['.wav', '.mp3', '.flac', '.m4a', '.ogg', '.aac'];
const DEFAULT_INPUT_DIR = 'I:\\PycharmProjects\\ComfyUI-aki-v1.4-torch2.9\\input';

/** ComfyUI input 根目录（可配置） */
function inputDir() {
  return settingsService.get('comfyui_input_dir') || process.env.COMFYUI_INPUT_DIR || DEFAULT_INPUT_DIR;
}

/** 参考音色目录（ComfyUI input 下的 exampleAudio） */
function exampleAudioDir() {
  return path.join(inputDir(), 'exampleAudio');
}

/** 音色介绍目录（key = 文件名不含扩展名；含 _readme 说明键） */
function loadCatalog() {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'voice-reference-intros.json'), 'utf8'));
  } catch {
    return {};
  }
}

function fallbackIntro(file) {
  return `参考音色：${String(file).replace(/\.[^.]+$/, '')}`;
}

/** 按目录实况列出参考音色（每次现读，放入新文件刷新即见） */
function listVoiceReferences() {
  const dir = exampleAudioDir();
  let files = [];
  let exists = false;
  try {
    files = fs.readdirSync(dir).filter((f) => {
      if (!AUDIO_EXTS.includes(path.extname(f).toLowerCase())) return false;
      try { return fs.statSync(path.join(dir, f)).isFile(); } catch { return false; }
    });
    exists = true;
  } catch {
    exists = false; // 目录不存在：返回空清单，由前端提示如何创建
  }
  const catalog = loadCatalog();
  const items = files.map((f) => {
    const stem = f.replace(/\.[^.]+$/, '');
    const intro = catalog[f] || catalog[stem] || fallbackIntro(f);
    return { file: f, name: stem, intro };
  });
  items.sort((a, b) => a.file.localeCompare(b.file, 'zh-Hans-CN'));
  return { exists, inputDir: inputDir(), exampleDir: dir, items };
}

/** 把请求里的文件名安全解析为目录内的绝对路径（防目录穿越）；无效/不存在返回 null */
function resolveVoiceFile(file) {
  const name = path.basename(String(file || ''));
  if (!name || !AUDIO_EXTS.includes(path.extname(name).toLowerCase())) return null;
  const abs = path.join(exampleAudioDir(), name);
  try {
    if (!fs.statSync(abs).isFile()) return null;
  } catch {
    return null;
  }
  return abs;
}

/** 按文件名解析参考音色库文件，可不含扩展名（【参考音色】行可能存的是主名）；命中返回绝对路径，否则 null */
function resolveVoiceFileLoose(name) {
  const base = path.basename(String(name || '').trim());
  if (!base) return null;
  const direct = resolveVoiceFile(base);
  if (direct) return direct;
  // 无扩展名（或带扩展名但没命中）→ 逐个补扩展名重试；带扩展名时多出的尝试必然落空，无害
  const stem = base.replace(/\.[^.]+$/, '');
  if (!stem) return null;
  for (const ext of AUDIO_EXTS) {
    const hit = resolveVoiceFile(stem + ext);
    if (hit) return hit;
  }
  return null;
}

/** 音频文件的 Content-Type */
function contentTypeOf(file) {
  const ext = path.extname(file).toLowerCase();
  return { '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.aac': 'audio/aac' }[ext] || 'application/octet-stream';
}

/** 已启用的 ComfyUI 服务地址（取 api_configs 里启用的 ComfyUI 配置；供 /view 等 API 使用） */
function comfyBaseUrl() {
  const rows = db.prepare('SELECT endpoint, model_type FROM api_configs WHERE enabled = 1').all();
  for (const cfg of rows) {
    if (String(cfg.model_type || '').toLowerCase() === 'comfyui' && cfg.endpoint) {
      return cfg.endpoint.replace(/\/$/, '');
    }
  }
  return null;
}

module.exports = { listVoiceReferences, resolveVoiceFile, resolveVoiceFileLoose, contentTypeOf, exampleAudioDir, inputDir, comfyBaseUrl };
