/**
 * ComfyUI 进度广播服务
 * 监听 ComfyUI WebSocket 消息，并将其转发给所有连接的前端客户端
 */

const WebSocket = require('ws');
const EventEmitter = require('events');

class ComfyUIProgressBroadcaster extends EventEmitter {
  constructor() {
    super();
    this.comfyuiWs = null;
    this.clientConnections = new Map(); // 存储所有前端客户端连接
    this.comfyuiUrl = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 3000;
    this.taskTracking = new Map(); // 追踪任务的执行状态
    this.comfyuiFeatureFlags = {}; // 存储 ComfyUI 服务器的功能标志
    this.promptCache = new Map(); // 缓存 prompt 信息，key: promptId, value: { prompt, totalNodeCount, allNodes }
  }

  /**
   * 连接到 ComfyUI WebSocket
   * 参考官方实现: https://github.com/comfyorg/ComfyUI/blob/master/web/scripts/app.js (L411-L452)
   * @param {string} comfyuiUrl - ComfyUI 服务地址（如 http://localhost:8188）
   */
  connectToComfyUI(comfyuiUrl) {
    if (this.comfyuiWs && this.comfyuiWs.readyState === WebSocket.OPEN) {
      console.log('✅ 已连接到 ComfyUI WebSocket');
      return;
    }

    this.comfyuiUrl = comfyuiUrl;
    
    // 获取固定的 clientId（用于任务追踪）
    const { getWSMiddleware } = require('../middleware/wsMiddleware');
    const wsMiddleware = getWSMiddleware();
    const clientId = wsMiddleware.getFixedClientId();
    
    // 构建 WebSocket URL，托自动从 HTTP 地址转换为 WebSocket 地址
    const wsUrl = comfyuiUrl.replace(/^http/, 'ws') + `/ws?clientId=${clientId}`;

    console.log(`📡 正在连接到 ComfyUI WebSocket: ${wsUrl}`);

    try {
      this.comfyuiWs = new WebSocket(wsUrl);
      // 设置二进制消息类型为 ArrayBuffer，以支持图像预览等二进制数据
      this.comfyuiWs.binaryType = 'arraybuffer';

      this.comfyuiWs.on('open', () => {
        console.log('✅ ComfyUI WebSocket 连接成功：${this.comfyuiWs}', this.comfyuiWs);
        this.reconnectAttempts = 0;
        // 连接成功后，发送 feature_flags 告诉 ComfyUI 服务器我们支持的功能
        // 参考官方客户端的握手方式
        this.sendFeatureFlags();
        this.emit('connected');
      });

      this.comfyuiWs.on('message', (data) => {
        try {
          // 处理二进制消息（图像预览等）
          if (data instanceof ArrayBuffer) {
            this.handleBinaryMessage(data);
          } else {
            // 处理 JSON 文本消息
            try {
              const message = JSON.parse(data);
              this.handleComfyUIMessage(message);
            } catch (parseError) {
              console.warn(`⚠️  ComfyUI 消息 JSON 解析失败: ${parseError.message}`);
            }
          }
        } catch (error) {
          console.error('❌ ComfyUI 消息处理异常:', error.message);
        }
      });

      this.comfyuiWs.on('error', (error) => {
        console.error('❌ ComfyUI WebSocket 错误:', error.message);
        this.emit('error', error);
      });

      this.comfyuiWs.on('close', () => {
        console.log('⚠️  ComfyUI WebSocket 连接已关闭');
        this.comfyuiWs = null;
        // 自动重连，延迟后重新连接
        this.attemptReconnect();
      });
    } catch (error) {
      console.error('❌ 连接 ComfyUI 失败:', error.message);
      this.attemptReconnect();
    }
  }

  /**
   * 发送功能标志给 ComfyUI
   * 功能标志是两个端点的握手协议。客户端需要在连接成功后立即发送，
   * 告诉服务器自己支持什么功能
   * 参考官方客户端: https://github.com/comfyorg/ComfyUI/blob/master/web/scripts/app.js (L424-L429)
   */
  sendFeatureFlags() {
    if (this.comfyuiWs && this.comfyuiWs.readyState === WebSocket.OPEN) {
      try {
        this.comfyuiWs.send(JSON.stringify({
          type: 'feature_flags',
          data: {
            // 后端支持的功能标志
            supports_preview_metadata: true,  // 支持带元数据的预览
            supports_manager_v4_ui: false      // 是否支持管理器 v4 UI
          }
        }));
        console.log('📡 已向 ComfyUI 发送功能标志:', {
          supports_preview_metadata: true,
          supports_manager_v4_ui: false
        });
      } catch (error) {
        console.error('❌ 发送功能标志失败:', error.message);
      }
    }
  }

  /**
   * 尝试重新连接
   */
  attemptReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      console.log(`🔄 ${this.reconnectAttempts}/${this.maxReconnectAttempts} 秒后尝试重新连接...`);
      setTimeout(() => {
        if (this.comfyuiUrl) {
          this.connectToComfyUI(this.comfyuiUrl);
        }
      }, this.reconnectDelay);
    } else {
      console.error('❌ ComfyUI WebSocket 连接失败次数过多，停止尝试');
      this.emit('reconnect_failed');
    }
  }

  /**
   * 处理来自 ComfyUI 的二进制消息（如图像预览）
   * 参考官方实现: https://github.com/comfyorg/ComfyUI/blob/master/web/scripts/app.js
   * @param {ArrayBuffer} data - 二进制数据
   */
  handleBinaryMessage(data) {
    try {
      const view = new DataView(data);
      const eventType = view.getUint32(0);

      switch (eventType) {
        case 1: {
          // 图像预览消息
          const imageType = view.getUint32(4);
          const imageData = data.slice(8);
          let imageMime = 'image/jpeg';
          
          if (imageType === 2) {
            imageMime = 'image/png';
          }
          
          this.broadcastToClients({
            type: 'b_preview',
            data: {
              blob: imageData,
              mimeType: imageMime
            },
            timestamp: Date.now()
          });
          break;
        }
        case 3: {
          // 进度文本消息
          const decoder = new TextDecoder();
          const textData = data.slice(4);
          const nodeIdLength = view.getUint32(4);
          const nodeId = decoder.decode(textData.slice(4, 4 + nodeIdLength));
          const text = decoder.decode(textData.slice(4 + nodeIdLength));
          
          this.broadcastToClients({
            type: 'progress_text',
            data: {
              nodeId: nodeId,
              text: text
            },
            timestamp: Date.now()
          });
          break;
        }
        case 4: {
          // 带元数据的图像预览
          const decoder = new TextDecoder();
          const metadataLength = view.getUint32(4);
          const metadataBytes = data.slice(8, 8 + metadataLength);
          const metadata = JSON.parse(decoder.decode(metadataBytes));
          const imageData = data.slice(8 + metadataLength);
          
          const imageMime = metadata.image_type || 'image/jpeg';
          
          this.broadcastToClients({
            type: 'b_preview_with_metadata',
            data: {
              blob: imageData,
              mimeType: imageMime,
              metadata: {
                node_id: metadata.node_id,
                display_node_id: metadata.display_node_id,
                parent_node_id: metadata.parent_node_id,
                real_node_id: metadata.real_node_id,
                prompt_id: metadata.prompt_id
              }
            },
            timestamp: Date.now()
          });
          break;
        }
        default:
          console.warn(`⚠️  未知的二进制消息类型: ${eventType}`);
      }
    } catch (error) {
      console.error('❌ 处理二进制消息失败:', error.message);
    }
  }

  /**
   * 处理来自 ComfyUI 的消息
   * 参考官方实现监听的所有消息类型
   * @param {Object} message - WebSocket 消息
   */
  handleComfyUIMessage(message) {
    if (!message.type) return;

    // 过滤掉监控数据以减少日志
    if (!['crystools.monitor'].includes(message.type)) {
      console.log(`📨 ComfyUI 消息:`, message.type);
    }

    // 追踪任务状态
    const promptId = message.prompt_id || message.data?.prompt_id;

    switch (message.type) {
      case 'status':
        // 服务器状态消息（sid、status等）
        this.broadcastToClients({
          type: 'status',
          promptId: promptId,
          data: message,
          timestamp: Date.now()
        });
        break;
      case 'execution_start':
        this.trackTaskStart(promptId, message);
        this.broadcastToClients({
          type: 'execution_start',
          promptId: promptId,
          data: message,
          timestamp: Date.now()
        });
        break;
      case 'executing':
        this.trackNodeExecution(promptId, message);
        this.broadcastToClients({
          type: 'executing',
          promptId: promptId,
          node: message.node || message.data?.node,
          data: message,
          timestamp: Date.now()
        });
        break;
      case 'progress':
        this.trackProgress(promptId, message);
        this.broadcastToClients({
          type: 'progress',
          promptId: promptId,
          data: message,
          timestamp: Date.now()
        });
        break;
      case 'progress_state':
        // 进度状态更新 - 从 ComfyUI history 读取总节点数
        // message 的结构: { type, data: { prompt_id, nodes, ... } }
        const progressStateData = message.data || message;
        this.enrichProgressStateWithTotalNodes(promptId, progressStateData)
          .then(enrichedMessage => {
            this.broadcastToClients(enrichedMessage);
          })
          .catch(error => {
            console.error(`❌ 无法获取总节点数: ${error.message}`);
            // 即使出错，也转发原始消息
            this.broadcastToClients({
              type: 'progress_state',
              promptId: promptId,
              data: progressStateData,
              timestamp: Date.now()
            });
          });
        break;
      case 'execution_success':
        this.trackTaskSuccess(promptId, message);
        this.broadcastToClients({
          type: 'execution_success',
          promptId: promptId,
          data: message,
          timestamp: Date.now()
        });
        break;
      case 'execution_error':
        this.trackTaskError(promptId, message);
        this.broadcastToClients({
          type: 'execution_error',
          promptId: promptId,
          data: message,
          timestamp: Date.now()
        });
        break;
      case 'execution_interrupted':
        this.trackTaskInterrupted(promptId, message);
        this.broadcastToClients({
          type: 'execution_interrupted',
          promptId: promptId,
          data: message,
          timestamp: Date.now()
        });
        break;
      case 'executed':
        // 节点执行完成
        this.broadcastToClients({
          type: 'executed',
          promptId: promptId,
          data: message,
          timestamp: Date.now()
        });
        break;
      case 'execution_cached':
        // 使用缓存的执行结果
        this.broadcastToClients({
          type: 'execution_cached',
          promptId: promptId,
          data: message,
          timestamp: Date.now()
        });
        break;
      case 'graphChanged':
        // 工作流图变更
        this.broadcastToClients({
          type: 'graphChanged',
          data: message,
          timestamp: Date.now()
        });
        break;
      case 'promptQueued':
        // 提示词队列更新 - 保存完整的工作流信息
        this.storePromptInfo(promptId, message);
        this.broadcastToClients({
          type: 'promptQueued',
          data: message,
          timestamp: Date.now()
        });
        break;
      case 'logs':
        // 服务器日志
        this.broadcastToClients({
          type: 'logs',
          data: message,
          timestamp: Date.now()
        });
        break;
      case 'b_preview':
        // 二进制预览（通常通过二进制消息处理，但这里也处理以防）
        this.broadcastToClients({
          type: 'b_preview',
          data: message,
          timestamp: Date.now()
        });
        break;
      case 'feature_flags':
        // 服务器功能标志（来自 ComfyUI 的关于其支持的功能信息）
        this.comfyuiFeatureFlags = message.data || {};
        console.log('🎉 ComfyUI 功能标志:', this.comfyuiFeatureFlags);
        // 也转发给前端，以便前端理解服务器的功能
        this.broadcastToClients({
          type: 'feature_flags',
          data: this.comfyuiFeatureFlags,
          timestamp: Date.now()
        });
        break;
      case 'crystools.monitor':
        // 系统监控数据（CPU、内存、GPU等）
        // 仅转发监控数据需要包含有效信息
        // 从 message.data 中提取实际的监控数据
        const monitorData = message.data || message;
        if (monitorData && Object.keys(monitorData).length > 0) {
          this.broadcastToClients({
            type: 'crystools.monitor',
            data: monitorData,
            timestamp: Date.now()
          });
        }
        break;
      default:
        // 其他消息类型直接转发（如监控信息或自定义消息）
        this.broadcastToClients({
          type: message.type,
          promptId: promptId,
          data: message,
          timestamp: Date.now()
        });
    }
  }

  /**
   * 获取 ComfyUI 的功能标志
   */
  getComfyUIFeatureFlags() {
    return this.comfyuiFeatureFlags;
  }

  /**
   * 追踪任务启动
   */
  trackTaskStart(promptId, message) {
    if (!promptId) return;
    
    // 保存提示词信息
    const prompt = message.prompt || message.data?.prompt || {};
    
    this.taskTracking.set(promptId, {
      promptId,
      status: 'started',
      startTime: Date.now(),
      currentNode: null,
      currentStep: 0,
      totalSteps: 0,
      prompt: prompt,  // 存储提示词信息
      executedNodes: []  // 追踪执行节点
    });
    
    // 异步获取并缓存该任务的 prompt 信息（总节点数和节点ID数组）
    this.cachePromptInfo(promptId);
  }

  /**
   * 追踪节点执行
   */
  trackNodeExecution(promptId, message) {
    if (!promptId) return;
    const task = this.taskTracking.get(promptId);
    if (task) {
      task.currentNode = message.node || message.data?.node;
      task.status = 'executing';
    }
  }

  /**
   * 追踪进度（采样器步骤）
   */
  trackProgress(promptId, message) {
    if (!promptId) return;
    const task = this.taskTracking.get(promptId);
    if (task) {
      task.currentStep = message.value || 0;
      task.totalSteps = message.max || 0;
      task.status = 'in_progress';
    }
  }

  /**
   * 追踪任务成功
   */
  trackTaskSuccess(promptId, message) {
    if (!promptId) return;
    const task = this.taskTracking.get(promptId);
    if (task) {
      task.status = 'success';
      task.endTime = Date.now();
      task.duration = task.endTime - task.startTime;
    }
  }

  /**
   * 追踪任务错误
   */
  trackTaskError(promptId, message) {
    if (!promptId) return;
    const task = this.taskTracking.get(promptId);
    if (task) {
      task.status = 'error';
      task.error = message.exception_message;
      task.endTime = Date.now();
      task.duration = task.endTime - task.startTime;
    }
  }

  /**
   * 追踪任务中断
   */
  trackTaskInterrupted(promptId, message) {
    if (!promptId) return;
    const task = this.taskTracking.get(promptId);
    if (task) {
      task.status = 'interrupted';
      task.endTime = Date.now();
      task.duration = task.endTime - task.startTime;
    }
  }

  /**
   * 保存 Prompt 信息
   * 当接收到 promptQueued 消息时存储完整的工作流信息
   */
  storePromptInfo(promptId, message) {
    if (!promptId) return;
    
    const task = this.taskTracking.get(promptId);
    if (task) {
      // 提取工作流数据 - promptQueued 消息的结构是 { "prompt": {...}, "number": xxx }
      const promptData = message.prompt || message.data?.prompt || {};
      task.prompt = promptData;
      task.nodeCount = Object.keys(promptData).length;
      console.log(`💾 已保存 Prompt 信息 - ID: ${promptId}, 节点数: ${task.nodeCount}`);
    }
  }

  /**
   * 获取保存的 Prompt 信息
   */
  getPromptInfo(promptId) {
    const task = this.taskTracking.get(promptId);
    if (task && task.prompt) {
      return {
        success: true,
        prompt: task.prompt,
        nodeCount: task.nodeCount,
        message: '获取成功'
      };
    }
    return {
      success: false,
      message: '任务或提示词信息不存在'
    };
  }

  /**
   * 获取任务追踪信息
   */
  getTaskInfo(promptId) {
    return this.taskTracking.get(promptId) || null;
  }

  /**
   * 通过队列获取 prompt 信息
   * 类似 /api/queue 接口，返回正在执行的 prompt
   * @param {string} promptId - 任务ID
   * @returns {object} { totalNodeCount, allNodes } 或 null
   */
  async getPromptFromQueue(promptId) {
    if (!promptId || !this.comfyuiUrl) {
      return null;
    }

    try {
      const ComfyUIManager = require('./comfyUIManager');
      const manager = new ComfyUIManager(this.comfyuiUrl);
      
      console.log(`💾 从队列获取 prompt 信息: ${promptId}`);
      
      const result = await manager.getQueue();
      
      if (!result.success) {
        console.warn(`⚠️  获取队列失败: ${result.message}`);
        return null;
      }
      
      const queueData = result.data;
      if (!queueData || !queueData.queue_running) {
        console.warn(`⚠️  队列数据格式不正确`);
        return null;
      }
      
      // queue_running 是数组，每个元素是 [num, promptId, prompt_dict, extra_data]
      // 查找匹配指定 promptId 的任务
      for (const queueItem of queueData.queue_running) {
        if (queueItem[1] === promptId) {
          const promptDict = queueItem[2];
          
          if (promptDict && typeof promptDict === 'object') {
            const nodeIds = Object.keys(promptDict);
            const totalNodes = nodeIds.length;
            
            console.log(`📚 从队列获取节点数: ${totalNodes}`);
            
            return {
              totalNodeCount: totalNodes,
              allNodes: nodeIds
            };
          }
        }
      }
      
      console.warn(`⚠️  没有在队列中找到 promptId: ${promptId}`);
      return null;
    } catch (error) {
      console.warn(`⚠️  从队列获取 prompt 失败: ${error.message}`);
      return null;
    }
  }

  /**
   * 异步缓存 prompt 信息（总节点数和节点ID数组）
   * 在 execution_start 时调用，提前获取并缓存，避免后续 progress_state 时频繁查询
   * 优先策略：队列 > history
   */
  async cachePromptInfo(promptId) {
    if (!promptId || !this.comfyuiUrl) {
      console.warn(`⚠️  无法缓存 prompt 信息: promptId=${promptId}, comfyuiUrl=${this.comfyuiUrl}`);
      return;
    }

    try {
      // 如果已经缓存过，不重复查询
      if (this.promptCache.has(promptId)) {
        console.log(`✅ 该 promptId 已缓存: ${promptId}`);
        return;
      }

      console.log(`📦 正在缓存 prompt 信息: ${promptId}`);
      
      // 优先业务：查找队列中的 prompt（更快，不需要等待 history 写入）
      const queuePromptInfo = await this.getPromptFromQueue(promptId);
      if (queuePromptInfo) {
        this.promptCache.set(promptId, {
          ...queuePromptInfo,
          cachedAt: Date.now(),
          source: 'queue'
        });
        console.log(`📦 已从队列缓存 prompt 信息: promptId=${promptId}, totalNodes=${queuePromptInfo.totalNodeCount}`);
        return;
      }
      
      // 队列中找不到，尝试从 history 查询（通常用于已完成的任务）
      console.log(`📦 队列中找不到，尝试从 history 查询...`);
      const ComfyUIManager = require('./comfyUIManager');
      const manager = new ComfyUIManager(this.comfyuiUrl);
      
      const result = await manager.getPromptHistory(promptId);
      
      if (!result.success) {
        console.warn(`⚠️  也不在 history 中: ${result.message}`);
        return;
      }
      
      const historyData = result.data;
      if (!historyData || !historyData.prompt || !Array.isArray(historyData.prompt)) {
        console.warn(`⚠️  history 数据格式不正确，无法缓存`);
        return;
      }

      const promptArray = historyData.prompt;
      if (promptArray.length >= 3) {
        const workflowNodes = promptArray[2];
        const nodeIds = Object.keys(workflowNodes);
        const totalNodes = nodeIds.length;
        
        // 缓存该 promptId 的节点信息
        this.promptCache.set(promptId, {
          totalNodeCount: totalNodes,
          allNodes: nodeIds,
          cachedAt: Date.now(),
          source: 'history'
        });
        
        console.log(`📦 已从 history 缓存 prompt 信息: promptId=${promptId}, totalNodes=${totalNodes}`);
      } else {
        console.warn(`⚠️  prompt 数组长度不足: ${promptArray.length} < 3`);
      }
    } catch (error) {
      console.warn(`⚠️  缓存 prompt 失败: ${error.message}`);
    }
  }

  /**
   * 增强 progress_state 消息 - 添加总节点数和节点数组
   * 优先从缓存读取，如果缓存没有再从 ComfyUI history 接口读取
   */
  async enrichProgressStateWithTotalNodes(promptId, message) {
    if (!promptId || !this.comfyuiUrl) {
      // 无法获取总节点数，返回原始消息
      return {
        type: 'progress_state',
        promptId: message.prompt_id,
        data: message,
        timestamp: Date.now()
      };
    }

    // 优先从缓存读取
    if (this.promptCache.has(promptId)) {
      const cachedInfo = this.promptCache.get(promptId);
      console.log(`📚 从缓存读取 prompt 信息: promptId=${promptId}, totalNodes=${cachedInfo.totalNodeCount}`);
      
      const enrichedData = {
        prompt_id: message.prompt_id,
        nodes: message.nodes,
        totalNodeCount: cachedInfo.totalNodeCount,
        allNodes: cachedInfo.allNodes
      };
      
      if (message.execution_start !== undefined) enrichedData.execution_start = message.execution_start;
      if (message.execution_cached !== undefined) enrichedData.execution_cached = message.execution_cached;
      
      return {
        type: 'progress_state',
        promptId: enrichedData.prompt_id,
        data: enrichedData,
        timestamp: Date.now()
      };
    }

    // 缓存中没有，尝试从 history 查询（通常会失败，因为 execution_start 很快就来，history 还没有写入）
    try {
      const ComfyUIManager = require('./comfyUIManager');
      const manager = new ComfyUIManager(this.comfyuiUrl);
      
      console.log(`📚 从 ComfyUI history 读取节点信息: ${promptId}`);
      
      const result = await manager.getPromptHistory(promptId);
      
      if (!result.success) {
        throw new Error(result.message);
      }
      
      const historyData = result.data;
      if (!historyData || !historyData.prompt || !Array.isArray(historyData.prompt)) {
        throw new Error('Invalid history format');
      }

      const promptArray = historyData.prompt;
      if (promptArray.length >= 3) {
        const workflowNodes = promptArray[2];
        const nodeIds = Object.keys(workflowNodes);
        const totalNodes = nodeIds.length;
        
        console.log(`📊 从 history 获取节点数: ${totalNodes}`);
        
        // 缓存起来，以便下一次使用
        this.promptCache.set(promptId, {
          totalNodeCount: totalNodes,
          allNodes: nodeIds,
          cachedAt: Date.now()
        });
        
        const enrichedData = {
          prompt_id: message.prompt_id,
          nodes: message.nodes,
          totalNodeCount: totalNodes,
          allNodes: nodeIds
        };
        
        if (message.execution_start !== undefined) enrichedData.execution_start = message.execution_start;
        if (message.execution_cached !== undefined) enrichedData.execution_cached = message.execution_cached;
        
        console.log(`📡 增强后的 data 对象: totalNodeCount=${enrichedData.totalNodeCount}`);
        
        return {
          type: 'progress_state',
          promptId: enrichedData.prompt_id,
          data: enrichedData,
          timestamp: Date.now()
        };
      } else {
        throw new Error(`prompt array length ${promptArray.length} < 3`);
      }
    } catch (error) {
      console.warn(`⚠️  从 history 获取节点信息失败: ${error.message}`);
    }

    // 获取失败时返回原始消息
    return {
      type: 'progress_state',
      promptId: message.prompt_id,
      data: message,
      timestamp: Date.now()
    };
  }

  /**
   * 获取所有活跃任务
   */
  getActiveTasks() {
    const activeTasks = {};
    for (const [promptId, task] of this.taskTracking) {
      if (['started', 'executing', 'in_progress'].includes(task.status)) {
        activeTasks[promptId] = task;
      }
    }
    return activeTasks;
  }

  /**
   * 清理已完成的任务（保留最多100个历史记录）
   */
  cleanupTaskHistory() {
    if (this.taskTracking.size > 100) {
      const completedTasks = Array.from(this.taskTracking.entries())
        .filter(([_, task]) => ['success', 'error', 'interrupted'].includes(task.status))
        .sort((a, b) => a[1].endTime - b[1].endTime)
        .slice(0, this.taskTracking.size - 100);

      for (const [promptId] of completedTasks) {
        this.taskTracking.delete(promptId);
      }
    }
  }

  /**
   * 广播消息给所有前端客户端
   */
  broadcastToClients(message) {
    let closedConnections = [];

    // 调试: 显示当前连接的客户端数量
    if (message.type !== 'crystools.monitor') {
      console.log(`\ud83d\udce1 广播消息给 ${this.clientConnections.size} 个客户端 (${JSON.stringify(message)})`);
    } else {
      // 监控数据稍于中简显示（每100次显示一次）
      if (Math.random() < 0.01) {
        // console.log(`\ud83d\udcc8 监控数据结构:`, JSON.stringify(message.data).substring(0, 200));
      }
    }

    for (const [clientId, ws] of this.clientConnections) {
      if (ws && ws.readyState === WebSocket.OPEN) {
        try {
          const messageStr = JSON.stringify(message);
          ws.send(messageStr);
          if (message.type !== 'crystools.monitor') {
          console.log(`\ud83d\udce1 向客户端 ${clientId} 广播消息 (${messageStr})`);
        //   console.log(`\ud83d\udce1 向客户端 ${clientId} 广播消息 (${JSON.stringify(messageStr)})`);
          }
        } catch (error) {
          console.error(`❌ 向客户端 ${clientId} 发送消息失败:`, error.message);
          closedConnections.push(clientId);
        }
      } else {
        closedConnections.push(clientId);
      }
    }

    // 清理已断开的连接
    for (const clientId of closedConnections) {
      this.clientConnections.delete(clientId);
    }

    // 定期清理任务历史
    if (this.taskTracking.size % 10 === 0) {
      this.cleanupTaskHistory();
    }
  }

  /**
   * 向所有前端客户端发送消息
   */
  sendToClients(message) {
    this.broadcastToClients(message);
  }

  /**
   * 注册前端客户端连接
   */
  registerClient(clientId, ws) {
    this.clientConnections.set(clientId, ws);
    console.log(`✅ 前端客户端已连接: ${clientId}`);

    // 发送初始化消息
    ws.send(JSON.stringify({
      type: 'initialized',
      message: 'ComfyUI 进度监听服务已初始化',
      timestamp: Date.now(),
      activeTasks: this.getActiveTasks()
    }));
  }

  /**
   * 注销前端客户端连接
   */
  unregisterClient(clientId) {
    this.clientConnections.delete(clientId);
    console.log(`⚠️  前端客户端已断开: ${clientId}`);
  }

  /**
   * 断开 ComfyUI 连接
   */
  disconnect() {
    if (this.comfyuiWs) {
      this.comfyuiWs.close();
      this.comfyuiWs = null;
    }
    // 保持客户端连接，继续服务
  }

  /**
   * 获取连接状态
   */
  getStatus() {
    return {
      comfyuiConnected: this.comfyuiWs && this.comfyuiWs.readyState === WebSocket.OPEN,
      comfyuiUrl: this.comfyuiUrl,
      connectedClients: this.clientConnections.size,
      activeTasks: this.getActiveTasks(),
      totalTasks: this.taskTracking.size
    };
  }
}

module.exports = ComfyUIProgressBroadcaster;
