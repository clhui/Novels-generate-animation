/**
 * WebSocket 进度推送模块
 * 管理所有客户端连接，广播进度更新
 */

const clients = new Set();

function setupWebSocket(wss) {
  wss.on('connection', (ws) => {
    clients.add(ws);
    console.log(`[WS] 客户端已连接 (当前 ${clients.size} 个)`);

    ws.on('close', () => {
      clients.delete(ws);
      console.log(`[WS] 客户端已断开 (剩余 ${clients.size} 个)`);
    });

    ws.on('error', (err) => {
      console.warn('[WS] 连接错误:', err.message);
      clients.delete(ws);
    });

    // 发送欢迎消息
    ws.send(JSON.stringify({ type: 'connected', message: 'WebSocket 已连接', timestamp: new Date().toISOString() }));
  });

  console.log('✅ WebSocket 服务已就绪 (/ws-progress)');
}

/**
 * 向所有客户端广播消息
 */
function broadcast(data) {
  const message = JSON.stringify(data);
  clients.forEach((ws) => {
    if (ws.readyState === 1) { // WebSocket.OPEN
      ws.send(message);
    }
  });
}

/**
 * 向特定项目广播
 */
function broadcastToProject(projectId, data) {
  broadcast({ ...data, projectId });
}

module.exports = { setupWebSocket, broadcast, broadcastToProject };
