/**
 * 统一文件落盘服务
 * 所有 AI 生成的产物（图片/音频/视频）一律保存到本地 uploads 目录，
 * 数据库只存 /uploads/xxx.web 相对路径（由 app.js 静态托管），
 * 避免 OSS 临时签名 URL 过期问题。
 */
const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const { v4: uuidv4 } = require('uuid');
const config = require('../config');

/**
 * 下载网络文件到本地文件
 * @param {string} url
 * @param {string} destPath 目标绝对路径
 * @returns {Promise<string>} destPath
 */
function downloadToFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const proto = /^https:/i.test(url) ? https : http;
    const req = proto.get(url, { timeout: 60000 }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`下载失败 HTTP ${res.statusCode}: ${url.slice(0, 80)}`));
      }
      const ws = fs.createWriteStream(destPath);
      res.pipe(ws);
      ws.on('finish', () => { ws.close(() => resolve(destPath)); });
      ws.on('error', reject);
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('下载超时')));
  });
}

/**
 * 判断 URL 是否已是本服务托管的相对路径
 */
function isLocalWebPath(url) {
  return typeof url === 'string' && /^\/(uploads|downloads)\//.test(url);
}

/**
 * 将远程 URL 下载到 uploads 目录，返回 /uploads/<uuid>.<ext>
 * 已是本地相对路径则原样返回
 * @param {string} url
 * @param {{ext?: string, prefix?: string}} opts
 * @returns {Promise<string>} web 路径
 */
async function saveRemoteToUploads(url, { ext, prefix = 'asset' } = {}) {
  if (!url) return '';
  if (isLocalWebPath(url)) return url;
  const urlExt = ext || path.extname(new URL(url).pathname).replace(/^\./, '') || 'img';
  const filename = `${prefix}_${uuidv4()}.${urlExt}`;
  const dest = path.join(config.uploadDir, filename);
  await downloadToFile(url, dest);
  return `/uploads/${filename}`;
}

/**
 * 将 Buffer 保存到 uploads 目录，返回 /uploads/<uuid>.<ext>
 * @param {Buffer} buffer
 * @param {{ext?: string, prefix?: string}} opts
 * @returns {Promise<string>} web 路径
 */
async function saveBufferToUploads(buffer, { ext = 'mp3', prefix = 'audio' } = {}) {
  if (!buffer) return '';
  const filename = `${prefix}_${uuidv4()}.${ext}`;
  const dest = path.join(config.uploadDir, filename);
  fs.writeFileSync(dest, buffer);
  return `/uploads/${filename}`;
}

/**
 * 将 web 相对路径转换为本地 fs 绝对路径（ffmpeg 等用）
 * @param {string} webPath /uploads/xxx 或 /downloads/xxx
 * @returns {string} 绝对路径
 */
function fsPathFromWeb(webPath) {
  if (!webPath) return '';
  if (/^https?:\/\//i.test(webPath)) return webPath;
  if (webPath.startsWith('/uploads/')) return path.join(config.uploadDir, webPath.slice('/uploads/'.length));
  if (webPath.startsWith('/downloads/')) return path.join(config.downloadDir, webPath.slice('/downloads/'.length));
  if (webPath.startsWith('/assets/')) {
    // /assets/x 是 v2 时代路径：文件实际在仓库根 public/assets/x（studio/publicDir 不存在）；
    // 兜底找存在的那份，避免双位置漂移
    const rel = webPath.slice(1);
    for (const base of [config.publicDir, path.resolve(__dirname, '..', '..', '..', 'public')]) {
      const p = path.join(base, rel);
      if (fs.existsSync(p)) return p;
    }
    return path.join(config.publicDir, rel);
  }
  return webPath;
}

/**
 * 将媒体源（网络 URL 或本地相对路径）解析为本地可用文件
 * @returns {Promise<{path: string, cleanup: boolean}>}
 */
async function ensureLocalFile(src, destDir) {
  if (!src) return { path: '', cleanup: false };
  if (/^https?:\/\//i.test(src)) {
    const ext = path.extname(new URL(src).pathname) || '.img';
    const local = path.join(destDir, `dl_${uuidv4()}${ext}`);
    await downloadToFile(src, local);
    return { path: local, cleanup: true };
  }
  // 本地相对路径（/uploads/xxx）→ 绝对路径
  return { path: fsPathFromWeb(src), cleanup: false };
}

module.exports = {
  downloadToFile,
  saveRemoteToUploads,
  saveBufferToUploads,
  fsPathFromWeb,
  ensureLocalFile,
  isLocalWebPath,
};
