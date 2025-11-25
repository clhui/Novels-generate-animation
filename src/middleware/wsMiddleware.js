/**
 * WebSocket 中间件
 * 为 Express 服务器添加 WebSocket 支持，用于实時进度监听
 */

const WebSocket = require('ws');
const ComfyUIProgressBroadcaster = require('../utils/ComfyUIProgressBroadcaster');

class WebSocketMiddleware {
  constructor() {
    this.broadcaster = new ComfyUIProgressBroadcaster();
    this.wss = null;
    // 使用配置文件或环境变量中的固定客户端ID
    this.fixedClientId = process.env.COMFYUI_CLIENT_ID || 'comfyui-client-001';
  }

  /**
   * 初始化 WebSocket 服务器
   * @param {http.Server} server - Express HTTP 服务器
   */
  initialize(server) {
    // 使用不同的路径以不与comfyUIWebSocket冲突
    this.wss = new WebSocket.Server({ server, path: '/ws-progress' });
    console.log(`📡 WebSocket 进度广播服务初始化中（路径: /ws-progress, 默认clientId: ${this.fixedClientId}）`);

    this.wss.on('connection', (ws, req) => {
      // 从 URL 查询参数中提取 clientId，如果没有则使用固定的 clientId
      const url = new URL(req.url, `http://${req.headers.host}`);
      const clientId = url.searchParams.get('clientId') || this.fixedClientId;
      console.log(`\n📡 WebSocket 客户端已连接: ${clientId}`);

      // 注册客户端
      this.broadcaster.registerClient(clientId, ws);

      // 处理客户端消息
      ws.on('message', (data) => {
        try {
          const message = JSON.parse(data);
          this.handleClientMessage(clientId, message);
        } catch (error) {
          console.error(`❌ 处理客户端消息失败 ${clientId}:`, error.message);
        }
      });

      // 处理客户端错误
      ws.on('error', (error) => {
        console.error(`❌ WebSocket 错误 ${clientId}:`, error.message);
      });

      // 处理客户端断开连接
      ws.on('close', () => {
        console.log(`⚠️  客户端断开连接: ${clientId}`);
        this.broadcaster.unregisterClient(clientId);
      });
    });

    console.log('✅ WebSocket 服务器初始化完成');
    return this.wss;
  }

  /**
   * 处理客户端消息
   */
  handleClientMessage(clientId, message) {
    console.log(`📨 来自客户端 ${clientId} 的消息:`, message.type);

    switch (message.type) {
      case 'connect_comfyui':
        // 客户端请求连接 ComfyUI
        console.log(`\ud83d\udce1 接收到连接 ComfyUI 请求: ${message.comfyuiUrl}`);
        this.broadcaster.connectToComfyUI(message.comfyuiUrl);
        break;

      case 'request_status':
        // 客户端请求状态
        const status = this.broadcaster.getStatus();
        this.sendToClient(clientId, {
          type: 'status',
          data: status,
          timestamp: Date.now()
        });
        break;

      case 'request_task_info':
        // 客户端请求任务信息
        const taskInfo = this.broadcaster.getTaskInfo(message.promptId);
        this.sendToClient(clientId, {
          type: 'task_info',
          promptId: message.promptId,
          data: taskInfo,
          timestamp: Date.now()
        });
        break;

      case 'request_active_tasks':
        // 客户端请求所有活跃任务
        const activeTasks = this.broadcaster.getActiveTasks();
        this.sendToClient(clientId, {
          type: 'active_tasks',
          data: activeTasks,
          timestamp: Date.now()
        });
        break;

      default:
        console.log(`⚠️  未知的消息类型: ${message.type}`);
    }
  }

  /**
   * 向指定客户端发送消息
   */
  sendToClient(clientId, message) {
    const ws = this.broadcaster.clientConnections.get(clientId);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  /**
   * 向所有客户端广播消息
   */
  broadcast(message) {
    this.broadcaster.broadcastToClients(message);
  }

  /**
   * 获取广播器实例（供路由使用）
   */
  getBroadcaster() {
    return this.broadcaster;
  }

  /**
   * 获取程序预设的固定clientId
   */
  getFixedClientId() {
    return this.fixedClientId;
  }

  /**
   * 获取状态
   */
  getStatus() {
    return this.broadcaster.getStatus();
  }
}

// 创建单例
let wsMiddlewareInstance = null;

function getWSMiddleware() {
  if (!wsMiddlewareInstance) {
    wsMiddlewareInstance = new WebSocketMiddleware();
  }
  return wsMiddlewareInstance;
}

module.exports = {
  WebSocketMiddleware,
  getWSMiddleware
};
