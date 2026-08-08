const express = require('express');
const http = require('http');
const path = require('path');
const { WebSocketServer } = require('ws');
const config = require('./config');
const routes = require('./routes');
const { errorHandler } = require('./middleware/error.middleware');
const { initDatabase } = require('./db/sqlite');
const { setupWebSocket } = require('./ws/progress.handler');
const upload = require('./middleware/upload.middleware');

// 确保上传/下载目录存在
const fs = require('fs');
[config.uploadDir, config.downloadDir].forEach((dir) => {
  const d = path.resolve(__dirname, dir);
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
});

const app = express();

// ── 中间件 ──────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// 静态文件
app.use(express.static(path.join(__dirname, config.publicDir)));
app.use('/uploads', express.static(path.join(__dirname, config.uploadDir)));

// CORS (开发环境)
if (process.env.NODE_ENV !== 'production') {
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    if (req.method === 'OPTIONS') return res.sendStatus(200);
    next();
  });
}

// ── 路由 ──────────────────────────────────────────
app.use('/api', routes);

// SPA 回退: 非 API 请求返回 index.html
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, config.publicDir, 'index.html'));
  }
});

// ── 错误处理 ──────────────────────────────────────────
app.use(errorHandler);

// ── HTTP 服务器 + WebSocket ──────────────────────────
const server = http.createServer(app);

// WebSocket 用于进度推送
const wss = new WebSocketServer({ server, path: '/ws-progress' });
setupWebSocket(wss);

// ── 数据库初始化 + 启动 ──────────────────────────
initDatabase();

server.listen(config.port, () => {
  console.log(`\n🚀 小说→动画 服务已启动`);
  console.log(`   HTTP:  http://localhost:${config.port}`);
  console.log(`   WS:    ws://localhost:${config.port}/ws-progress`);
  console.log(`   数据库: ${config.dbPath}\n`);
});

module.exports = { app, server, wss };
