const WebSocket = require('ws');
const ComfyUIConfigManager = require('./comfyUIConfigManager');

let comfyManager = null;
let comfyWSConnection = null; // ComfyUI WebSocket连接缓存

/**
 * 初始化 ComfyUI 管理器
 */
async function initializeComfyUI() {
  if (!comfyManager) {
    comfyManager = new ComfyUIConfigManager();
    await comfyManager.initialize();
  }
  return comfyManager;
}

/**
 * 连接到ComfyUI服务器的WebSocket以接收实时事件
 */
async function getComfyUIWebSocket() {
  if (comfyWSConnection && comfyWSConnection.readyState === 1) {
    return comfyWSConnection;
  }

  try {
    const manager = await initializeComfyUI();
    const config = manager.config || {};
    const comfyUIUrl = config.serverUrl || 'http://127.0.0.1:8188';
    const wsUrl = comfyUIUrl.replace(/^http/, 'ws');
    
    // 生成唯一的clientId以接收所有任务消息
    const clientId = generateClientId();
    const wsFullUrl = `${wsUrl}/ws?clientId=${clientId}`;

    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsFullUrl);
      let timeout = setTimeout(() => {
        ws.close();
        reject(new Error('ComfyUI WebSocket连接超时'));
      }, 5000);

      ws.on('open', () => {
        clearTimeout(timeout);
        comfyWSConnection = ws;
        console.log(`✅ 已连接到ComfyUI WebSocket (clientId: ${clientId})`);
        resolve(ws);
      });

      ws.on('error', (error) => {
        clearTimeout(timeout);
        console.error('❌ ComfyUI WebSocket错误:', error.message);
        reject(error);
      });
    });
  } catch (error) {
    console.error('❌ 无法连接到ComfyUI WebSocket:', error.message);
    return null;
  }
}

/**
 * 生成唯一的clientId
 */
function generateClientId() {
  // 格式: 12个16进制字符 + '-' + 4个16进制字符 + '-' + 4个16进制字符 + '-' + 4个16进制字符 + '-' + 12个16进制字符
  const hex = () => Math.floor(Math.random() * 16).toString(16);
  const group = (count) => Array(count).fill(0).map(hex).join('');
  return `${group(8)}-${group(4)}-${group(4)}-${group(4)}-${group(12)}`.substring(0, 36);
}

/**
 * ComfyUI WebSocket 实时进度推送服务
 */
class ComfyUIWebSocketService {
  constructor() {
    this.clients = new Map(); // { promptId: Set(ws连接) }
    this.progressTimers = new Map(); // { promptId: intervalId }
    this.comfyUIConnected = false; // ComfyUI WebSocket连接状态
  }

  /**
   * 初始化WebSocket服务器
   */
  initialize(httpServer) {
    // 使用/ws路径，与进度广播服务的/ws-progress区分开
    this.wss = new WebSocket.Server({ server: httpServer, path: '/ws' });
    
    this.wss.on('connection', (ws, req) => {
      console.log('🔌 WebSocket客户端已连接，客户端IP:', req.socket.remoteAddress);
      
      ws.on('message', async (message) => {
        try {
          const data = JSON.parse(message);
          console.log('📩 收到客户端消息:', data);
          
          if (data.type === 'subscribe') {
            // 订阅特定任务的进度
            await this.subscribeToProgress(data.promptId, ws);
          } else if (data.type === 'unsubscribe') {
            // 取消订阅
            this.unsubscribeFromProgress(data.promptId, ws);
          } else if (data.type === 'ping') {
            // 心跳检测
            ws.send(JSON.stringify({ type: 'pong' }));
          }
        } catch (error) {
          console.error('❌ WebSocket消息处理出错:', error);
          ws.send(JSON.stringify({
            type: 'error',
            message: error.message
          }));
        }
      });
      
      ws.on('close', () => {
        console.log('🔌 WebSocket客户端已断开连接');
        // 清理该客户端的订阅
        this.cleanupClient(ws);
      });
      
      ws.on('error', (error) => {
        console.error('❌ WebSocket错误:', error.message);
      });
    });

    console.log('✅ WebSocket服务已初始化');
    
    // 启动时连接到ComfyUI WebSocket
    this.connectToComfyUIOnStartup();
  }

  /**
   * 启动时连接ComfyUI
   */
  async connectToComfyUIOnStartup() {
    console.log('🚀 正在连接ComfyUI WebSocket...');
    
    try {
      const comfyWS = await getComfyUIWebSocket();
      if (comfyWS) {
        this.comfyUIConnected = true;
        console.log('✅ 已成功连接到ComfyUI WebSocket');
        
        // 监听ComfyUI事件
        this.setupComfyUIEventListeners(comfyWS);
      } else {
        console.warn('⚠️ 无法连接到ComfyUI，将在客户端轮询时依赖REST API');
        this.comfyUIConnected = false;
      }
    } catch (error) {
      console.error('❌ 启动时连接ComfyUI失败:', error.message);
      this.comfyUIConnected = false;
    }
  }

  /**
   * 设置ComfyUI WebSocket事件监听
   */
  setupComfyUIEventListeners(comfyWS) {
    console.log('🔌 设置ComfyUI WebSocket事件监听');
    
    comfyWS.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        // 转发所有消息给所有关联的前端客户端（需要订阅类的消息）
        this.broadcastComfyUIMessageToClients(message);
        
        // 调试日志: 过滤掉监控消息，只打印任务相关的重要报文
        if (message.type !== 'crystools.monitor') {
          // 根据消息类型输出不同的日志格式
          if (message.type === 'status') {
            // status消息输出为单行
            const queueRemaining = message.data?.status?.exec_info?.queue_remaining || 0;
            console.log(`📈 系统状态: 队列剩余=${queueRemaining}`);
          } else {
            // 其他重要消息输出为格式化JSON
            console.log('📨 [ComfyUI WebSocket] 接收报文:');
            console.log('━'.repeat(80));
            console.log(JSON.stringify(message, null, 2));
            console.log('━'.repeat(80));
          }
        }
        
        // 根据消息类型处理
        if (message.type === 'executing') {
          // 节点执行中
          console.log('⚡ 节点执行中:', message.node, 'prompt_id:', message.prompt_id);
          // 这里可以计算进度并转发给订阅的客户端
        } else if (message.type === 'progress') {
          // 进度更新
          console.log('📊 进度更新:', message.data);
          this.broadcastComfyUIProgress(message.prompt_id, message.data);
        } else if (message.type === 'executed') {
          // 节点执行完成
          console.log('✅ 节点执行完成:', message.node, 'prompt_id:', message.prompt_id);
        } else if (message.type === 'execution_start') {
          // 执行开始
          console.log('🎬 执行开始:', message.prompt_id);
        } else if (message.type === 'execution_error') {
          // 执行错误
          console.error('❌ 执行错误:', message.prompt_id, message.node_id);
        } else if (message.type === 'status') {
          // 系统状态
          console.log('📈 系统状态更新');
        } else if (message.type === 'crystools.monitor') {
          // 监控信息（CPU、内存、GPU等）- 仅在需要时打印
          // console.log('🖥️ 系统监控信息');
        } else {
          // 其他消息类型
          console.log('ℹ️  其他消息类型:', message.type);
        }
      } catch (error) {
        console.error('❌ 处理ComfyUI消息出错:', error);
        console.error('原始数据:', data.toString());
      }
    });
    
    comfyWS.on('close', () => {
      console.log('🔌 ComfyUI WebSocket已断开连接');
      this.comfyUIConnected = false;
    });
    
    comfyWS.on('error', (error) => {
      console.error('❌ ComfyUI WebSocket错误:', error.message);
      this.comfyUIConnected = false;
    });
  }

  /**
   * 转发ComfyUI消息给所有危鄙的前端客户端
   */
  broadcastComfyUIMessageToClients(message) {
    // 转发所有类型的消息给所有单个客户端（方批量接收消息）
    if (this.wss && this.wss.clients) {
      const messageStr = JSON.stringify(message);
      let successCount = 0;
      this.wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(messageStr);
          successCount++;
        }
      });
      
      // 过滤掉监控消息，只打印其他重要消息的转发日志
      if (successCount > 0 && message.type !== 'status' && message.type !== 'crystools.monitor') {
        console.log(`📤 转发ComfyUI消息给${successCount}个客户端: ${message.type}`);
      }
    }
  }

  /**
   * 转发ComfyUI进度给订阅的客户端
   */
  broadcastComfyUIProgress(promptId, progressData) {
    if (!promptId || !this.clients.has(promptId)) {
      return;
    }
    
    const clients = this.clients.get(promptId);
    const message = JSON.stringify({
      type: 'progress',
      prompt_id: promptId,
      data: progressData,
      source: 'comfyui', // 标识来源是ComfyUI直接推送
      timestamp: new Date().toISOString()
    });
    
    let successCount = 0;
    clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
        successCount++;
      }
    });
    
    if (successCount > 0) {
      console.log(`📤 转发ComfyUI进度给${successCount}个客户端: ${promptId}`);
    }
  }

  /**
   * 订阅任务进度
   */
  async subscribeToProgress(promptId, ws) {
    console.log(`📡 订阅任务进度: ${promptId}`);
    
    // 添加到客户端集合
    if (!this.clients.has(promptId)) {
      this.clients.set(promptId, new Set());
    }
    this.clients.get(promptId).add(ws);
    
    // 如果还没有该任务的轮询，创建一个
    if (!this.progressTimers.has(promptId)) {
      this.startProgressPolling(promptId);
    }
    
    // 立即发送一次当前进度
    await this.checkAndBroadcastProgress(promptId);
  }

  /**
   * 取消订阅
   */
  unsubscribeFromProgress(promptId, ws) {
    if (this.clients.has(promptId)) {
      this.clients.get(promptId).delete(ws);
      
      // 如果没有客户端了，停止轮询
      if (this.clients.get(promptId).size === 0) {
        this.stopProgressPolling(promptId);
      }
    }
  }

  /**
   * 清理断开连接的客户端
   */
  cleanupClient(ws) {
    for (const [promptId, clients] of this.clients.entries()) {
      if (clients.has(ws)) {
        clients.delete(ws);
        if (clients.size === 0) {
          this.stopProgressPolling(promptId);
        }
      }
    }
  }

  /**
   * 启动进度轮询
   */
  startProgressPolling(promptId) {
    console.log(`🔄 启动进度轮询: ${promptId}`);
    
    // 首先尝试监听ComfyUI WebSocket事件
    this.listenToComfyUIEvents(promptId);
    
    // 作为镜像，也启动本地轮询（以便 ComfyUI 不或无法传输事件时作为备份）
    const intervalId = setInterval(async () => {
      await this.checkAndBroadcastProgress(promptId);
    }, 5000); // 每5秒检查一次
    
    this.progressTimers.set(promptId, intervalId);
  }

  /**
   * 监听ComfyUI WebSocket事件
   * 根据文档，ComfyUI成功连接后会发送以下事件类型：
   * - executing - 节点执行期间的更新
   * - progress - 长时间运行操作的进度更新
   * - executed - 节点完成执行时
   */
  async listenToComfyUIEvents(promptId) {
    try {
      const comfyWS = await getComfyUIWebSocket();
      if (!comfyWS) {
        console.warn('⚠️ 没有成功连接到ComfyUI WebSocket，将仅使用轮询');
        return;
      }
      
      console.log(`🔌 开始监听ComfyUI WebSocket事件: ${promptId}`);
      
      // 注意：我们的WebSocket是为前端客户端服务的
      // ComfyUI的WebSocket是为其自身前端推送的
      // 这里我们通过REST API轮询来获取进度，作为更可靠的方案
    } catch (error) {
      console.warn(`⚠️ 监听ComfyUI WebSocket事件失败: ${error.message}`);
    }
  }

  /**
   * 停止进度轮询
   */
  stopProgressPolling(promptId) {
    if (this.progressTimers.has(promptId)) {
      clearInterval(this.progressTimers.get(promptId));
      this.progressTimers.delete(promptId);
      this.clients.delete(promptId);
      console.log(`⏹️ 停止进度轮询: ${promptId}`);
    }
  }

  /**
   * 检查进度并广播给所有客户端
   */
  async checkAndBroadcastProgress(promptId) {
    try {
      const manager = await initializeComfyUI();
      
      // 检查队列状态
      const queue = await manager.manager.getQueue();
      let queueStatus = 'unknown';
      let percentage = 0;
      
      if (queue.success) {
        const executing = queue.data.queue_running?.some(q => q?.[1] === promptId);
        const pending = queue.data.queue_pending?.some(q => q?.[1] === promptId);
        
        if (executing) {
          queueStatus = 'executing';
          percentage = 50; // 执行中估计50%
        } else if (pending) {
          queueStatus = 'queued';
          percentage = 10; // 队列中估计10%
        } else {
          queueStatus = 'finished';
          percentage = 100;
        }
      }
      
      // 查询历史记录获取详细信息
      const history = await manager.manager.getPromptHistory(promptId);
      
      const progressData = {
        type: 'progress',
        prompt_id: promptId,
        status: queueStatus,
        percentage: percentage,
        completed: queueStatus === 'finished' || (history.success && history.data.status?.completed),
        timestamp: new Date().toISOString()
      };
      
      // 广播给所有订阅的客户端
      if (this.clients.has(promptId)) {
        const clients = this.clients.get(promptId);
        const message = JSON.stringify(progressData);
        
        let successCount = 0;
        clients.forEach(client => {
          if (client.readyState === WebSocket.OPEN) {
            client.send(message);
            successCount++;
          }
        });
        
        if (successCount > 0) {
          console.log(`📤 广播进度给 ${successCount} 个客户端: ${promptId} - ${percentage}%`);
        }
      }
      
      // 如果任务完成，停止轮询
      if (progressData.completed) {
        this.stopProgressPolling(promptId);
      }
    } catch (error) {
      console.error(`❌ 检查进度失败 (${promptId}):`, error.message);
    }
  }
}

// 导出单例
module.exports = new ComfyUIWebSocketService();
