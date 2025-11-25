/**
 * ComfyUI 任务进度监听模块
 * 支持实时监听任务执行进度，通过定时轮询或 WebSocket 获取更新
 */

class TaskProgressMonitor {
  constructor(options = {}) {
    this.tasks = new Map(); // taskId -> taskData
    this.pollIntervals = new Map(); // taskId -> intervalId
    this.pollInterval = options.pollInterval || 5000; // 默认 5 秒轮询一次
    this.progressUpdateCallbacks = new Map(); // taskId -> callback[]
    this.webSocketConnections = new Map(); // taskId -> WebSocket
    this.nodeHistories = new Map(); // taskId -> 节点执行历史数组
    this.listeners = {
      onProgressUpdate: options.onProgressUpdate,
      onStatusChange: options.onStatusChange,
      onComplete: options.onComplete,
      onError: options.onError,
      onNodeChange: options.onNodeChange  // 新增：节点变化回调
    };
    
    // API 端点基础 URL
    this.apiBaseUrl = options.apiBaseUrl || '/api/comfyui';
    // 是否启用 WebSocket 节点追踪
    this.useWebSocket = options.useWebSocket !== false;
  }

  /**
   * 开始监听任务进度
   * @param {string} taskId - 任务 ID
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {Function} onProgress - 进度更新回调（可选，会覆盖全局回调）
   * @param {Object} workflowTemplate - 工作流模板（可选，用于节点映射）
   */
  monitorTask(taskId, comfyuiUrl, onProgress, workflowTemplate) {
    console.log(`🎯 开始监听任务进度: ${taskId}`);
    
    // 存储任务信息
    this.tasks.set(taskId, {
      taskId,
      comfyuiUrl,
      status: 'unknown',
      progress: 0,
      currentNode: null,
      currentNodeName: null,
      nodeHistory: [],  // 记录节点执行历史
      workflowTemplate: workflowTemplate,  // 保存工作流模板
      startTime: Date.now(),
      lastUpdateTime: Date.now(),
      error: null
    });

    // 初始化节点历史
    this.nodeHistories.set(taskId, []);

    // 如果提供了单独的回调，覆盖全局回调
    if (onProgress) {
      this.progressUpdateCallbacks.set(taskId, onProgress);
    }

    // 立即进行一次查询
    this.queryProgress(taskId);

    // 设置定时轮询
    if (this.pollIntervals.has(taskId)) {
      clearInterval(this.pollIntervals.get(taskId));
    }

    const intervalId = setInterval(() => {
      this.queryProgress(taskId);
    }, this.pollInterval);

    this.pollIntervals.set(taskId, intervalId);

    // 如果启用 WebSocket，连接以获取实时节点信息
    if (this.useWebSocket) {
      this.connectWebSocket(taskId, comfyuiUrl);
    }
  }

  /**
   * 查询单次进度
   * @private
   */
  async queryProgress(taskId) {
    const taskData = this.tasks.get(taskId);
    if (!taskData) {
      console.warn(`⚠️ 任务 ${taskId} 不在监听列表中`);
      return;
    }

    try {
      const { comfyuiUrl } = taskData;
      const url = `${this.apiBaseUrl}/task/progress/${taskId}?comfyuiUrl=${encodeURIComponent(comfyuiUrl)}`;

      const response = await fetch(url);
      const result = await response.json();

      if (result.success && result.data) {
        this.handleProgressUpdate(taskId, result.data);
      } else {
        console.warn(`⚠️ 查询任务进度失败: ${result.message}`);
      }
    } catch (error) {
      console.error(`❌ 查询任务 ${taskId} 的进度失败:`, error.message);
      this.handleError(taskId, error.message);
    }
  }

  /**
   * 处理进度更新
   * @private
   */
  handleProgressUpdate(taskId, progressData) {
    const taskData = this.tasks.get(taskId);
    if (!taskData) return;

    const oldStatus = taskData.status;
    const oldNode = taskData.currentNode;
    
    // 更新任务数据
    Object.assign(taskData, {
      status: progressData.status,
      progress: progressData.progress,
      currentNode: progressData.currentNode,
      outputs: progressData.outputs,
      error: progressData.error,
      lastUpdateTime: Date.now()
    });

    // 如果节点发生变化，获取节点名称并记录历史
    if (oldNode !== progressData.currentNode && progressData.currentNode) {
      const nodeName = this.getNodeName(taskData.workflowTemplate, progressData.currentNode);
      taskData.currentNodeName = nodeName;
      this.recordNodeChange(taskId, progressData.currentNode, nodeName);
      this.handleNodeChange(taskId, progressData.currentNode, nodeName);
    }

    // 状态变化时触发状态变化回调
    if (oldStatus !== progressData.status) {
      console.log(`📊 任务 ${taskId} 状态变化: ${oldStatus} → ${progressData.status}`);
      this.handleStatusChange(taskId, progressData.status);
    }

    // 触发进度更新回调
    this.triggerCallback(taskId, 'progress', taskData);

    // 如果任务已完成，清理轮询
    if (progressData.status === 'completed') {
      console.log(`✅ 任务 ${taskId} 已完成`);
      this.handleComplete(taskId);
      this.stopMonitoring(taskId);
    }
    // 如果任务出错，也清理轮询
    else if (progressData.status === 'error') {
      console.error(`❌ 任务 ${taskId} 执行出错: ${progressData.error}`);
      this.handleError(taskId, progressData.error);
      this.stopMonitoring(taskId);
    }
  }

  /**
   * 处理状态变化
   * @private
   */
  handleStatusChange(taskId, newStatus) {
    const taskData = this.tasks.get(taskId);
    if (!taskData) return;

    // 触发状态变化回调
    const statusMap = {
      'queued': '队列中',
      'executing': '执行中',
      'completed': '已完成',
      'error': '出错',
      'unknown': '未知'
    };

    const statusText = statusMap[newStatus] || newStatus;
    this.triggerCallback(taskId, 'statusChange', {
      taskId,
      status: newStatus,
      statusText,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * 处理完成
   * @private
   */
  handleComplete(taskId) {
    const taskData = this.tasks.get(taskId);
    if (!taskData) return;

    const duration = Date.now() - taskData.startTime;
    const durationStr = (duration / 1000).toFixed(2);

    console.log(`✨ 任务 ${taskId} 完成，耗时 ${durationStr} 秒`);

    this.triggerCallback(taskId, 'complete', {
      taskId,
      outputs: taskData.outputs,
      duration: duration,
      durationStr: `${durationStr}s`,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * 处理错误
   * @private
   */
  handleError(taskId, errorMessage) {
    const taskData = this.tasks.get(taskId);
    if (!taskData) return;

    console.error(`⚠️ 任务 ${taskId} 错误: ${errorMessage}`);

    this.triggerCallback(taskId, 'error', {
      taskId,
      error: errorMessage,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * 处理节点变化
   * @private
   */
  handleNodeChange(taskId, nodeId, nodeName) {
    console.log(`📍 任务 ${taskId} 节点变化: [${nodeId}] ${nodeName}`);
    
    this.triggerCallback(taskId, 'nodeChange', {
      taskId,
      nodeId,
      nodeName,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * 记录节点执行历史
   * @private
   */
  recordNodeChange(taskId, nodeId, nodeName) {
    const taskData = this.tasks.get(taskId);
    if (!taskData) return;

    const nodeHistory = {
      nodeId,
      nodeName,
      timestamp: Date.now(),
      timeStr: new Date().toLocaleTimeString('zh-CN')
    };

    taskData.nodeHistory = taskData.nodeHistory || [];
    taskData.nodeHistory.push(nodeHistory);

    // 记录到全局历史
    const allHistory = this.nodeHistories.get(taskId) || [];
    allHistory.push(nodeHistory);
    this.nodeHistories.set(taskId, allHistory);
  }

  /**
   * 获取节点名称（从工作流模板中）
   * @private
   */
  getNodeName(workflowTemplate, nodeId) {
    if (!workflowTemplate || !workflowTemplate.nodes) {
      return nodeId;
    }

    const node = workflowTemplate.nodes.find(n => n.id == nodeId || String(n.id) === String(nodeId));
    if (node) {
      return node.title || node.class_type || `节点 ${nodeId}`;
    }

    return nodeId;
  }

  /**
   * 连接 ComfyUI WebSocket 获取实时节点信息
   * @private
   */
  connectWebSocket(taskId, comfyuiUrl) {
    try {
      // 将 http:// 转换为 ws://
      const wsUrl = comfyuiUrl
        .replace('http://', 'ws://')
        .replace('https://', 'wss://');
      
      const ws = new WebSocket(`${wsUrl}/ws`);
      this.webSocketConnections.set(taskId, ws);

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          
          // 监听 executing 消息以获取当前执行的节点
          if (message.type === 'executing' && message.data && message.data.node) {
            const nodeId = message.data.node;
            const taskData = this.tasks.get(taskId);
            
            if (taskData && taskData.currentNode !== nodeId) {
              const nodeName = this.getNodeName(taskData.workflowTemplate, nodeId);
              taskData.currentNode = nodeId;
              taskData.currentNodeName = nodeName;
              this.recordNodeChange(taskId, nodeId, nodeName);
              this.handleNodeChange(taskId, nodeId, nodeName);
            }
          }
        } catch (error) {
          console.error(`❌ WebSocket 消息处理失败:`, error);
        }
      };

      ws.onerror = (error) => {
        console.warn(`⚠️ WebSocket 连接错误，将继续使用轮询:`, error);
      };

      ws.onclose = () => {
        this.webSocketConnections.delete(taskId);
      };
    } catch (error) {
      console.warn(`⚠️ WebSocket 连接失败，将继续使用轮询:`, error);
    }
  }

  /**
   * 触发回调
   * @private
   */
  triggerCallback(taskId, type, data) {
    // 触发单个任务的特定回调
    const callbacks = this.progressUpdateCallbacks.get(taskId);
    if (callbacks && typeof callbacks === 'function') {
      try {
        callbacks({ type, ...data });
      } catch (error) {
        console.error(`❌ 回调执行失败:`, error);
      }
    }

    // 触发全局回调
    const globalCallback = this.listeners[`on${type.charAt(0).toUpperCase()}${type.slice(1)}`];
    if (globalCallback && typeof globalCallback === 'function') {
      try {
        globalCallback({ taskId, type, ...data });
      } catch (error) {
        console.error(`❌ 全局回调执行失败:`, error);
      }
    }
  }

  /**
   * 停止监听任务
   * @param {string} taskId - 任务 ID
   */
  stopMonitoring(taskId) {
    console.log(`⏹️ 停止监听任务: ${taskId}`);
    
    // 清理轮询
    if (this.pollIntervals.has(taskId)) {
      clearInterval(this.pollIntervals.get(taskId));
      this.pollIntervals.delete(taskId);
    }

    // 清理回调
    this.progressUpdateCallbacks.delete(taskId);

    // 关闭 WebSocket 连接
    if (this.webSocketConnections.has(taskId)) {
      const ws = this.webSocketConnections.get(taskId);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
      this.webSocketConnections.delete(taskId);
    }
  }

  /**
   * 获取任务进度数据
   * @param {string} taskId - 任务 ID
   * @returns {Object|null} 任务数据或 null
   */
  getTaskData(taskId) {
    return this.tasks.get(taskId) || null;
  }

  /**
   * 获取节点执行历史
   * @param {string} taskId - 任务 ID
   * @returns {Array} 节点历史数组
   */
  getNodeHistory(taskId) {
    return this.nodeHistories.get(taskId) || [];
  }

  /**
   * 获取当前执行的节点信息
   * @param {string} taskId - 任务 ID
   * @returns {Object|null} 节点信息 {nodeId, nodeName} 或 null
   */
  getCurrentNode(taskId) {
    const taskData = this.getTaskData(taskId);
    if (!taskData) return null;

    return {
      nodeId: taskData.currentNode,
      nodeName: taskData.currentNodeName,
      timestamp: taskData.lastUpdateTime
    };
  }

  /**
   * 获取节点执行统计信息
   * @param {string} taskId - 任务 ID
   * @returns {Object} 统计信息
   */
  getNodeStats(taskId) {
    const history = this.getNodeHistory(taskId);
    const stats = {
      totalNodes: new Set(history.map(h => h.nodeId)).size,
      executedNodes: history.length,
      nodeList: history,
      timeSpent: {}
    };

    // 计算每个节点的耗时
    for (let i = 0; i < history.length - 1; i++) {
      const nodeId = history[i].nodeId;
      const duration = history[i + 1].timestamp - history[i].timestamp;
      
      if (!stats.timeSpent[nodeId]) {
        stats.timeSpent[nodeId] = { count: 0, total: 0, avg: 0 };
      }
      stats.timeSpent[nodeId].count++;
      stats.timeSpent[nodeId].total += duration;
      stats.timeSpent[nodeId].avg = stats.timeSpent[nodeId].total / stats.timeSpent[nodeId].count;
    }

    return stats;
  }

  /**
   * 获取所有监听中的任务
   * @returns {Map} 所有任务数据
   */
  getAllTasks() {
    return new Map(this.tasks);
  }

  /**
   * 清理所有监听
   */
  clearAll() {
    console.log(`🧹 清理所有任务监听`);
    for (const taskId of this.tasks.keys()) {
      this.stopMonitoring(taskId);
    }
    this.tasks.clear();
    this.nodeHistories.clear();
  }

  /**
   * 打印任务的节点执行历史
   * @param {string} taskId - 任务 ID
   */
  printNodeHistory(taskId) {
    const history = this.getNodeHistory(taskId);
    const stats = this.getNodeStats(taskId);

    console.log(`\n═══════════════════════════════════════`);
    console.log(`📊 任务 ${taskId} 节点执行历史`);
    console.log(`═══════════════════════════════════════`);
    console.log(`总节点数: ${stats.totalNodes}`);
    console.log(`已执行: ${stats.executedNodes}\n`);

    history.forEach((node, index) => {
      console.log(`${index + 1}. [${node.nodeId}] ${node.nodeName} - ${node.timeStr}`);
    });

    console.log(`\n⏱️  节点耗时统计:`);
    for (const [nodeId, timeData] of Object.entries(stats.timeSpent)) {
      const avg = (timeData.avg / 1000).toFixed(2);
      console.log(`   [${nodeId}] 平均耗时: ${avg}s (执行 ${timeData.count} 次)`);
    }
    console.log(`═══════════════════════════════════════\n`);
  }

  /**
   * 格式化进度显示文本
   * @param {Object} taskData - 任务数据
   * @returns {string} 进度文本
   */
  static formatProgressText(taskData) {
    const statusMap = {
      'queued': '📋 队列中',
      'executing': '⚙️ 执行中',
      'completed': '✅ 已完成',
      'error': '❌ 出错',
      'unknown': '❓ 未知'
    };

    const statusText = statusMap[taskData.status] || taskData.status;
    return `${statusText} ${taskData.progress}%`;
  }

  /**
   * 创建进度条 HTML
   * @param {Object} taskData - 任务数据
   * @returns {string} 进度条 HTML
   */
  static createProgressBar(taskData) {
    const progress = taskData.progress || 0;
    const statusText = TaskProgressMonitor.formatProgressText(taskData);

    return `
      <div style="margin: 10px 0;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
          <span>${statusText}</span>
          <span>${progress}%</span>
        </div>
        <div style="
          width: 100%;
          height: 8px;
          background: #e0e0e0;
          border-radius: 4px;
          overflow: hidden;
        ">
          <div style="
            width: ${progress}%;
            height: 100%;
            background: linear-gradient(90deg, #667eea, #764ba2);
            transition: width 0.3s ease;
          "></div>
        </div>
      </div>
    `;
  }
}

// 导出为全局对象（如果在浏览器环境）
if (typeof window !== 'undefined') {
  window.TaskProgressMonitor = TaskProgressMonitor;
}
