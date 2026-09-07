/**
 * 小说→动画 导演工作台 v3 服务入口
 */
const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const config = require('./config');
const { initSchema } = require('./db');
const routes = require('./routes');
const { setupWebSocket } = require('./ws');

const app = express();

// ── 中间件 ──
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// CORS
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

// 请求日志：每个 API 请求落一行（方法 路径 状态 耗时），排障「前端请求到底发没发」用
app.use((req, res, next) => {
  if (!req.path.startsWith('/api')) return next();
  const t0 = Date.now();
  res.on('finish', () => {
    console.log(`[HTTP] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - t0}ms)`);
  });
  next();
});

// 静态资源
app.use('/downloads', express.static(config.downloadDir));
app.use('/uploads', express.static(config.uploadDir));

// 前端构建产物（如存在）
if (fs.existsSync(config.clientDistDir)) {
  // index.html 不缓存：确保刷新总能拿到最新 bundle（JS/CSS 带 hash 可正常缓存）
  app.use(express.static(config.clientDistDir, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache, max-age=0, must-revalidate');
    },
  }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(config.clientDistDir, 'index.html'));
  });
}

// API 路由
app.use('/api', routes);

// 错误处理
app.use((err, req, res, next) => {
  console.error('[Server Error]', err);
  res.status(500).json({ error: err.message || '服务器内部错误' });
});

// ── 启动 ──
initSchema();
const { seedBuiltinWorkflows } = require('./services/seedBuiltin');
seedBuiltinWorkflows().catch((e) => console.warn('[启动] 内置工作流导入失败:', e.message));
const taskService = require('./services/taskService');
const recovered = taskService.recoverInterrupted();
if (recovered.tasks || recovered.assets || recovered.scenes) {
  console.log(`   [恢复] 中断任务: ${recovered.tasks} 个任务、${recovered.assets} 个资产、${recovered.scenes} 个分镜已重置`);
}

const server = http.createServer(app);
setupWebSocket(server);

// ComfyUI 上游 WS 实时监控（进度/队列 → /ws-progress 转发）
try {
  const { init: initComfyUIMonitor } = require('./services/comfyuiMonitor');
  initComfyUIMonitor();
} catch (e) {
  console.warn('[启动] ComfyUI 监控启动失败:', e.message);
}

server.listen(config.port, () => {
  console.log(`\n🎬 小说→动画 导演工作台 v3 已启动`);
  console.log(`   HTTP:  http://localhost:${config.port}`);
  console.log(`   WS:    ws://localhost:${config.port}/ws-progress`);
  console.log(`   数据库: ${config.dbPath}\n`);
});

module.exports = { app, server };
