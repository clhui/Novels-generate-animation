/**
 * ComfyUI WebSocket 进度监听使用示例
 * 这个示例展示如何在前端通过 WebSocket 实时接收 ComfyUI 工作流执行进度
 */

class ComfyUIProgressListener {
  constructor(options = {}) {
    // 获取固定的 clientId（与后端 API 提交任务时一致）
    const clientId = options.clientId || this.getFixedClientId();
    this.serverUrl = options.serverUrl || `ws://${window.location.host}/ws-progress?clientId=${clientId}`;
    this.clientId = clientId;
    this.ws = null;
    this.isConnected = false;
    this.listeners = new Map(); // { eventType: [callbacks] }
    this.taskTracking = new Map(); // 追踪任务状态
    this.autoReconnect = options.autoReconnect !== false;
    this.reconnectDelay = options.reconnectDelay || 3000;
    this.maxReconnectAttempts = options.maxReconnectAttempts || 5;
    this.reconnectAttempts = 0;
  }

  /**
   * 获取固定的 clientId
   * 从后端 API 获取或从 localStorage 缓存
   */
  getFixedClientId() {
    // 首先尝试从 localStorage 获取缓存的 clientId
    let clientId = localStorage.getItem('comfyui_client_id');
    if (!clientId) {
      // 如果没有缓存，从后端 API 获取
      try {
        fetch('/api/websocket/client-id')
          .then(res => res.json())
          .then(data => {
            if (data.success && data.clientId) {
              clientId = data.clientId;
              localStorage.setItem('comfyui_client_id', clientId);
            }
          })
          .catch(err => console.warn('无法从后端获取 clientId:', err));
      } catch (error) {
        console.warn('无法获取 clientId:', error);
      }
    }
    return clientId || 'comfyui-client-001';
  }

  /**
   * 连接到 WebSocket 服务器
   */
  connect() {
    console.log(`🔌 正在连接到 WebSocket: ${this.serverUrl}`);
    
    try {
      this.ws = new WebSocket(this.serverUrl);
      
      this.ws.onopen = () => {
        console.log('✅ WebSocket 连接成功');
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.emit('connected');
      };
      
      this.ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          this.handleMessage(message);
        } catch (error) {
          console.error('❌ 消息解析失败:', error);
        }
      };
      
      this.ws.onerror = (error) => {
        console.error('❌ WebSocket 错误:', error);
        console.error('   连接URL:', this.serverUrl);
        console.error('   WebSocket状态码:', this.ws?.readyState);
        this.emit('error', error);
      };
      
      this.ws.onclose = () => {
        console.log('⚠️  WebSocket 连接已关闭');
        this.isConnected = false;
        this.emit('disconnected');
        
        if (this.autoReconnect && this.reconnectAttempts < this.maxReconnectAttempts) {
          this.attemptReconnect();
        }
      };
    } catch (error) {
      console.error('❌ WebSocket 连接失败:', error);
      if (this.autoReconnect) {
        this.attemptReconnect();
      }
    }
  }

  /**
   * 尝试重新连接
   */
  attemptReconnect() {
    this.reconnectAttempts++;
    console.log(`🔄 ${this.reconnectAttempts}/${this.maxReconnectAttempts} 秒后尝试重新连接...`);
    setTimeout(() => {
      this.connect();
    }, this.reconnectDelay);
  }

  /**
   * 断开连接
   */
  disconnect() {
    if (this.ws) {
      // 禁用自动重连，防止断开连接后自动重连
      this.autoReconnect = false;
      this.ws.close();
      this.ws = null;
      this.isConnected = false;
    }
  }

  /**
   * 处理接收到的消息
   * 参考官方实现: https://github.com/comfyorg/ComfyUI/blob/master/web/scripts/app.js (L453-L576)
   */
  handleMessage(message) {
    const { type, promptId, data, timestamp } = message;

    // 调试: 打印接收到的消息类型（过滤crystools.monitor）
    if (!['crystools.monitor'].includes(type)) {
      console.log(`📨 接收消息:`, type, promptId);
    }

    // 更新任务追踪
    if (promptId) {
      if (!this.taskTracking.has(promptId)) {
        this.taskTracking.set(promptId, {});
      }
      
      const task = this.taskTracking.get(promptId);
      task.promptId = promptId;
      task.timestamp = timestamp;
    }

    // 触发事件监听器
    this.emit(type, {
      type,
      promptId,
      data,
      timestamp
    });

    // 根据消息类型处理
    switch (type) {
      case 'status':
        this.handleStatus(data);
        break;
      case 'execution_start':
        this.handleExecutionStart(promptId, data);
        break;
      case 'executing':
        this.handleExecuting(promptId, data);
        break;
      case 'progress':
        this.handleProgress(promptId, data);
        break;
      case 'progress_state':
        this.handleProgressState(promptId, data);
        break;
      case 'executed':
        this.handleExecuted(promptId, data);
        break;
      case 'execution_success':
        this.handleExecutionSuccess(promptId, data);
        break;
      case 'execution_error':
        this.handleExecutionError(promptId, data);
        break;
      case 'execution_cached':
        this.handleExecutionCached(promptId, data);
        break;
      case 'execution_interrupted':
        this.handleExecutionInterrupted(promptId, data);
        break;
      case 'graphChanged':
        this.handleGraphChanged(data);
        break;
      case 'promptQueued':
        this.handlePromptQueued(data);
        break;
      case 'logs':
        this.handleLogs(data);
        break;
      case 'progress_text':
        this.handleProgressText(promptId, data);
        break;
      case 'b_preview':
      case 'b_preview_with_metadata':
        this.handlePreview(type, data);
        break;
      case 'feature_flags':
        this.handleFeatureFlags(data);
        break;
      default:
        // 未处理的消息类型，只触发事件
        break;
    }
  }

  /**
   * 处理执行开始
   */
  handleExecutionStart(promptId, data) {
    console.log(`🎬 任务启动: ${promptId}`);
    const task = this.taskTracking.get(promptId);
    if (task) {
      task.status = 'started';
      task.startTime = Date.now();
    }
  }

  /**
   * 处理节点执行
   */
  handleExecuting(promptId, data) {
    console.log(`⚡ 执行节点: ${data?.node || '未知'}`);
    const task = this.taskTracking.get(promptId);
    if (task) {
      task.currentNode = data?.node;
      task.status = 'executing';
    }
  }

  /**
   * 处理进度更新（采样器步骤）
   */
  handleProgress(promptId, data) {
    const { value, max, percentage } = data;
    console.log(`📊 进度: ${value}/${max} (${percentage}%)`);
    
    const task = this.taskTracking.get(promptId);
    if (task) {
      task.currentStep = value;
      task.totalSteps = max;
      task.percentage = percentage;
      task.status = 'in_progress';
    }
  }

  /**
   * 处理执行成功
   */
  handleExecutionSuccess(promptId, data) {
    console.log(`✅ 任务成功: ${promptId}`);
    const task = this.taskTracking.get(promptId);
    if (task) {
      task.status = 'success';
      task.endTime = Date.now();
      task.duration = task.endTime - task.startTime;
    }
  }

  /**
   * 处理执行错误
   */
  handleExecutionError(promptId, data) {
    console.error(`❌ 任务错误: ${data?.error || '未知错误'}`);
    const task = this.taskTracking.get(promptId);
    if (task) {
      task.status = 'error';
      task.error = data?.error;
      task.endTime = Date.now();
      task.duration = task.endTime - task.startTime;
    }
  }

  /**
   * 处理服务器状态
   */
  handleStatus(data) {
    console.log(`🔰 服务器状态:`, data);
  }

  /**
   * 处理进度状态更新
   */
  handleProgressState(promptId, data) {
    console.log(`🔂 进度状态:`, data);
  }

  /**
   * 处理节点执行完成
   */
  handleExecuted(promptId, data) {
    console.log(`✅ 节点执行完成: ${data?.node || '未知'}`);
    const task = this.taskTracking.get(promptId);
    if (task) {
      task.lastExecutedNode = data?.node;
    }
  }

  /**
   * 处理执行缓存
   */
  handleExecutionCached(promptId, data) {
    console.log(`⚡ 使用缓存结果: ${promptId}`);
    const task = this.taskTracking.get(promptId);
    if (task) {
      task.status = 'cached';
    }
  }

  /**
   * 处理执行中断
   */
  handleExecutionInterrupted(promptId, data) {
    console.log(`⛔ 执行被中断: ${promptId}`);
    const task = this.taskTracking.get(promptId);
    if (task) {
      task.status = 'interrupted';
      task.endTime = Date.now();
      task.duration = task.endTime - task.startTime;
    }
  }

  /**
   * 处理工作流图变更
   */
  handleGraphChanged(data) {
    console.log(`📝 工作流图已更改`);
  }

  /**
   * 处理提示词队列更新
   */
  handlePromptQueued(data) {
    console.log(`📋 提示词队列更新`);
  }

  /**
   * 处理服务器日志
   */
  handleLogs(data) {
    if (data?.message) {
      console.log(`📋 服务器日志: ${data.message}`);
    }
  }

  /**
   * 处理进度文本（如采样器信息）
   */
  handleProgressText(promptId, data) {
    if (data?.nodeId && data?.text) {
      console.log(`📍 ${data.nodeId}: ${data.text}`);
    }
  }

  /**
   * 处理图像预览
   */
  handlePreview(type, data) {
    if (type === 'b_preview_with_metadata') {
      console.log(`🖼️  接收到带元数据的图像预览:`, data?.metadata);
    } else {
      console.log(`🖼️  接收到图像预览`);
    }
  }

  /**
   * 处理功能标志
   */
  handleFeatureFlags(data) {
    console.log(`🎉 接收到功能标志:`, data);
  }

  /**
   * 添加事件监听器
   */
  on(eventType, callback) {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, []);
    }
    this.listeners.get(eventType).push(callback);
  }

  /**
   * 移除事件监听器
   */
  off(eventType, callback) {
    if (this.listeners.has(eventType)) {
      const callbacks = this.listeners.get(eventType);
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  /**
   * 触发事件
   */
  emit(eventType, data) {
    if (this.listeners.has(eventType)) {
      this.listeners.get(eventType).forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`❌ 事件回调执行失败 (${eventType}):`, error);
        }
      });
    }
  }

  /**
   * 获取任务进度
   */
  getTaskProgress(promptId) {
    return this.taskTracking.get(promptId) || null;
  }

  /**
   * 获取所有任务
   */
  getAllTasks() {
    const tasks = {};
    for (const [promptId, task] of this.taskTracking) {
      tasks[promptId] = task;
    }
    return tasks;
  }

  /**
   * 清理已完成的任务
   */
  cleanupCompletedTasks() {
    for (const [promptId, task] of this.taskTracking) {
      if (['success', 'error'].includes(task.status)) {
        this.taskTracking.delete(promptId);
      }
    }
  }

  /**
   * 发送消息到 WebSocket 服务器
   */
  send(message) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      console.warn('⚠️  WebSocket 未连接，无法发送消息');
    }
  }

  /**
   * 请求连接到 ComfyUI
   */
  requestConnectComfyUI(comfyuiUrl) {
    this.send({
      type: 'connect_comfyui',
      comfyuiUrl: comfyuiUrl
    });
  }

  /**
   * 请求获取状态
   */
  requestStatus() {
    this.send({
      type: 'request_status'
    });
  }

  /**
   * 请求获取活跃任务
   */
  requestActiveTasks() {
    this.send({
      type: 'request_active_tasks'
    });
  }
}

// 导出到全局作用域以便在控制台使用
window.ComfyUIProgressListener = ComfyUIProgressListener;

// 示例使用
console.log(`
📡 ComfyUI WebSocket 进度监听示例

使用方法:
1. 创建实例: 
   const listener = new ComfyUIProgressListener();

2. 连接 WebSocket:
   listener.connect();

3. 监听事件:
   listener.on('execution_start', (data) => {
     console.log('任务启动:', data.promptId);
   });
   
   listener.on('progress', (data) => {
     console.log('进度:', data.data.percentage, '%');
   });

4. 请求连接 ComfyUI:
   listener.requestConnectComfyUI('http://localhost:8188');

5. 查看进度:
   listener.getTaskProgress('promptId');
`);
