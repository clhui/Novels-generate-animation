/**
 * WebSocket 进度推送
 */
const { WebSocketServer } = require('ws');

let wss = null;
const clients = new Set();

function setupWebSocket(server) {
  wss = new WebSocketServer({ server, path: '/ws-progress' });
  wss.on('connection', (ws) => {
    clients.add(ws);
    ws.on('close', () => clients.delete(ws));
    ws.on('error', () => clients.delete(ws));
  });
}

/**
 * 广播进度消息
 * @param {object} data { type, projectId, step, progress, message, ... }
 */
function broadcast(data) {
  const msg = JSON.stringify(data);
  for (const ws of clients) {
    if (ws.readyState === ws.OPEN) {
      try { ws.send(msg); } catch {}
    }
  }
}

module.exports = { setupWebSocket, broadcast };
