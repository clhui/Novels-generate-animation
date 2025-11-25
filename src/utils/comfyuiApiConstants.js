/**
 * ComfyUI 接口常量定义
 * 统一管理所有 ComfyUI API 端点
 */

class ComfyUIApiConstants {
  /**
   * 获取完整的 API 端点 URL
   * @param {string} comfyuiUrl - ComfyUI 服务器地址（如 http://127.0.0.1:8188）
   * @param {string} endpoint - 端点路径（如 /api/object_info）
   * @returns {string} 完整的 API URL
   */
  static getApiUrl(comfyuiUrl, endpoint) {
    if (!comfyuiUrl) {
      throw new Error('ComfyUI 服务器地址不能为空');
    }
    // 确保 URL 不以 / 结尾
    const baseUrl = comfyuiUrl.endsWith('/') ? comfyuiUrl.slice(0, -1) : comfyuiUrl;
    return `${baseUrl}${endpoint}`;
  }

  // ==================== 信息查询接口 ====================

  /**
   * 获取节点定义信息
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {string} nodeClass - 节点类型（可选，如 KSampler）
   * @returns {string} API URL
   * 
   * 如果指定 nodeClass，返回单个节点定义：
   * {
   *   "input": {
   *     "required": {
   *       "seed": ["INT", {...}],
   *       "steps": ["INT", {...}],
   *       ...
   *     }
   *   },
   *   "input_order": {
   *     "required": ["model", "seed", "steps", "cfg", "sampler_name", ...]
   *   },
   *   "output": ["LATENT"],
   *   ...
   * }
   * 
   * 如果不指定 nodeClass，返回所有节点定义：
   * {
   *   "KSampler": {...},
   *   "CheckpointLoaderSimple": {...},
   *   ...
   * }
   */
  static getObjectInfoUrl(comfyuiUrl, nodeClass) {
    if (nodeClass) {
      return this.getApiUrl(comfyuiUrl, `/api/object_info/${nodeClass}`);
    }
    return this.getApiUrl(comfyuiUrl, '/api/object_info');
  }

  /**
   * 获取历史记录
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {string} taskId - 任务 ID
   * @returns {string} API URL
   * 
   * 返回格式：
   * {
   *   "taskId": {
   *     "prompt": [...],
   *     "outputs": {
   *       "nodeId": {
   *         "images": [{"filename": "...", "subfolder": "", "type": "output"}],
   *         ...
   *       }
   *     },
   *     "status": {...},
   *     "error": null
   *   }
   * }
   */
  static getHistoryUrl(comfyuiUrl, taskId) {
    return this.getApiUrl(comfyuiUrl, `/history/${taskId}`);
  }

  /**
   * 获取系统统计信息
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @returns {string} API URL
   * 
   * 返回格式：
   * {
   *   "ram": {
   *     "free": ...,
   *     "used": ...,
   *     "total": ...
   *   },
   *   "vram": {
   *     "free": ...,
   *     "used": ...,
   *     "total": ...
   *   }
   * }
   */
  static getSystemStatsUrl(comfyuiUrl) {
    return this.getApiUrl(comfyuiUrl, '/system_stats');
  }

  /**
   * 获取提示信息（可选，某些版本支持）
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @returns {string} API URL
   */
  static getPromptUrl(comfyuiUrl) {
    return this.getApiUrl(comfyuiUrl, '/prompt');
  }

  // ==================== 文件操作接口 ====================

  /**
   * 上传图片
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @returns {string} API URL
   * 
   * 方法：POST
   * 请求体：FormData，包含 image 字段（文件）
   * 
   * 返回格式：
   * {
   *   "name": "image_name.png",
   *   "subfolder": "",
   *   "type": "input"
   * }
   */
  static getUploadImageUrl(comfyuiUrl) {
    return this.getApiUrl(comfyuiUrl, '/upload/image');
  }

  /**
   * 上传掩码图
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @returns {string} API URL
   * 
   * 方法：POST
   * 请求体：FormData，包含 image 字段（文件）
   */
  static getUploadMaskUrl(comfyuiUrl) {
    return this.getApiUrl(comfyuiUrl, '/upload/mask');
  }

  /**
   * 获取图片文件
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {string} filename - 文件名
   * @param {string} subfolder - 子文件夹（可选）
   * @param {string} type - 文件类型（input, output 等，可选）
   * @returns {string} API URL
   * 
   * 方法：GET
   */
  static getImageUrl(comfyuiUrl, filename, subfolder = '', type = 'output') {
    let url = this.getApiUrl(comfyuiUrl, '/view');
    url += `?filename=${encodeURIComponent(filename)}`;
    if (subfolder) {
      url += `&subfolder=${encodeURIComponent(subfolder)}`;
    }
    if (type) {
      url += `&type=${encodeURIComponent(type)}`;
    }
    return url;
  }

  // ==================== 任务提交接口 ====================

  /**
   * 提交任务（执行工作流）
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @returns {string} API URL
   * 
   * 方法：POST
   * 请求体：
   * {
   *   "client_id": "unique_client_id",
   *   "prompt": {
   *     "nodeId": {
   *       "class_type": "NodeType",
   *       "inputs": {...}
   *     },
   *     ...
   *   }
   * }
   * 
   * 返回格式：
   * {
   *   "prompt_id": "task_uuid",
   *   "number": 1
   * }
   */
  static getPromptSubmitUrl(comfyuiUrl) {
    return this.getApiUrl(comfyuiUrl, '/prompt');
  }

  /**
   * 中断任务
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {string} taskId - 任务 ID
   * @returns {string} API URL
   * 
   * 方法：POST
   * 请求体：{ "prompt_id": "taskId" }
   */
  static getInterruptUrl(comfyuiUrl, taskId) {
    return this.getApiUrl(comfyuiUrl, `/interrupt/${taskId}`);
  }

  // ==================== 工作流接口 ====================

  /**
   * 保存工作流
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @returns {string} API URL
   * 
   * 方法：POST
   * 请求体：{ "workflow": {...} }
   */
  static getSaveWorkflowUrl(comfyuiUrl) {
    return this.getApiUrl(comfyuiUrl, '/workflows/save');
  }

  /**
   * 获取工作流
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {string} workflowId - 工作流 ID
   * @returns {string} API URL
   * 
   * 方法：GET
   * 返回格式：{ workflow: {...} }
   */
  static getWorkflowUrl(comfyuiUrl, workflowId) {
    return this.getApiUrl(comfyuiUrl, `/workflows/${workflowId}`);
  }

  /**
   * 获取工作流列表
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @returns {string} API URL
   * 
   * 方法：GET
   * 返回格式：{ "workflowId": {...}, ... }
   */
  static getWorkflowsListUrl(comfyuiUrl) {
    return this.getApiUrl(comfyuiUrl, '/workflows');
  }

  /**
   * 删除工作流
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {string} workflowId - 工作流 ID
   * @returns {string} API URL
   * 
   * 方法：DELETE
   */
  static getDeleteWorkflowUrl(comfyuiUrl, workflowId) {
    return this.getApiUrl(comfyuiUrl, `/workflows/${workflowId}`);
  }

  // ==================== WebSocket 接口 ====================

  /**
   * WebSocket 连接端点
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {string} clientId - 客户端 ID
   * @returns {string} WebSocket URL
   * 
   * 用途：实时监听任务进度
   * 消息格式：
   * {
   *   "type": "executing" | "executed" | "execution_error" | "progress" | "status",
   *   "data": {...}
   * }
   */
  static getWebSocketUrl(comfyuiUrl, clientId) {
    // 将 http/https 转换为 ws/wss
    let wsUrl = comfyuiUrl.replace(/^http/, 'ws');
    wsUrl = wsUrl.endsWith('/') ? wsUrl.slice(0, -1) : wsUrl;
    return `${wsUrl}/ws?clientId=${encodeURIComponent(clientId)}`;
  }

  // ==================== 配置接口（可选） ====================

  /**
   * 获取配置
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @returns {string} API URL
   */
  static getConfigUrl(comfyuiUrl) {
    return this.getApiUrl(comfyuiUrl, '/config');
  }

  /**
   * 获取扩展列表
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @returns {string} API URL
   */
  static getExtensionsUrl(comfyuiUrl) {
    return this.getApiUrl(comfyuiUrl, '/extensions');
  }

  /**
   * 刷新节点
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @returns {string} API URL
   * 
   * 方法：POST
   */
  static getRefreshNodesUrl(comfyuiUrl) {
    return this.getApiUrl(comfyuiUrl, '/refresh');
  }

  /**
   * 获取嵌入数据
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @returns {string} API URL
   * 
   * 返回格式：
   * {
   *   "clip": {
   *     "embedding_name": {...},
   *     ...
   *   }
   * }
   */
  static getEmbeddingsUrl(comfyuiUrl) {
    return this.getApiUrl(comfyuiUrl, '/embeddings');
  }

  // ==================== HTTP 操作方法 ====================

  /**
   * 获取节点定义（HTTP 请求）
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {string} nodeClass - 节点类型
   * @returns {Promise<Object>} 节点定义
   */
  static async getNodeDefinition(comfyuiUrl, nodeClass) {
    const axios = require('axios');
    const url = this.getObjectInfoUrl(comfyuiUrl, nodeClass);
    
    try {
      const response = await axios.get(url, { timeout: 5000 });
      if (response.data && Object.keys(response.data).length > 0) {
        // console.log(`✅ 节点定义获取成功`);
        // console.log(`   详情: ${JSON.stringify(response.data).substring(0, 100)}...`);
        return response.data;
      } else {
        console.error(`❌ 节点定义为empty`);
        console.error(`   URL: ${url}`);
        console.error(`   响应: ${JSON.stringify(response.data)}`);
        return null;
      }
    } catch (error) {
      console.error(`❌ 节点定义获取失败`);
      console.error(`   节点: ${nodeClass}`);
      console.error(`   URL: ${url}`);
      console.error(`   错误: ${error.message}`);
      if (error.response) {
        console.error(`   HTTP状态: ${error.response.status}`);
        console.error(`   响应体: ${JSON.stringify(error.response.data).substring(0, 100)}`);
      }
      return null;
    }
  }

  /**
   * 上传图片（HTTP 请求）
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {FormData} form - FormData 对象
   * @returns {Promise<Object>} 上传结果
   */
  static async uploadImage(comfyuiUrl, form) {
    const axios = require('axios');
    const url = this.getUploadImageUrl(comfyuiUrl);
    
    console.log(`📤 上传图片到 ComfyUI`);
    console.log(`   URL: ${url}`);
    
    try {
      const response = await axios.post(url, form, {
        headers: form.getHeaders(),
        timeout: 30000
      });
      
      console.log(`✅ 文件上传成功`);
      console.log(`   返回数据: ${JSON.stringify(response.data)}`);
      
      return response.data;
    } catch (error) {
      console.error(`❌ 文件上传失败`);
      console.error(`   URL: ${url}`);
      console.error(`   错误: ${error.message}`);
      if (error.response) {
        console.error(`   HTTP状态: ${error.response.status}`);
        console.error(`   响应体: ${JSON.stringify(error.response.data)}`);
      }
      throw error;
    }
  }

  /**
   * 上传掩码图（HTTP 请求）
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {FormData} form - FormData 对象
   * @returns {Promise<Object>} 上传结果
   */
  static async uploadMask(comfyuiUrl, form) {
    const axios = require('axios');
    const url = this.getUploadMaskUrl(comfyuiUrl);
    
    console.log(`📤 上传掩码图到 ComfyUI`);
    console.log(`   URL: ${url}`);
    
    try {
      const response = await axios.post(url, form, {
        headers: form.getHeaders(),
        timeout: 30000
      });
      
      console.log(`✅ 掩码图上传成功`);
      console.log(`   返回数据: ${JSON.stringify(response.data)}`);
      
      return response.data;
    } catch (error) {
      console.error(`❌ 掩码图上传失败`);
      console.error(`   URL: ${url}`);
      console.error(`   错误: ${error.message}`);
      if (error.response) {
        console.error(`   HTTP状态: ${error.response.status}`);
        console.error(`   响应体: ${JSON.stringify(error.response.data)}`);
      }
      throw error;
    }
  }

  /**
   * 提交任务到 ComfyUI（HTTP 请求）
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {Object} requestPayload - 请求体
   * @returns {Promise<string>} 任务 ID
   */
  static async submitPrompt(comfyuiUrl, requestPayload) {
    const axios = require('axios');
    const url = this.getPromptSubmitUrl(comfyuiUrl);
    
    console.log(`📮 提交任务到 ComfyUI`);
    console.log(`   URL: ${url}`);
    
    const fullRequest = JSON.stringify(requestPayload, null, 2);
    console.log(`   请求大小: ${fullRequest.length} 字节`);
    
    try {
      const response = await axios.post(url, requestPayload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 30000
      });

      const taskId = response.data.prompt_id;
      console.log(`\n✅ 任务提交成功`);
      console.log(`   任务ID: ${taskId}`);
      console.log(`   响应数据: ${JSON.stringify(response.data)}`);

      return taskId;
    } catch (error) {
      console.error(`\n❌ 任务提交失败`);
      console.error(`   URL: ${url}`);
      console.error(`   错误: ${error.message}`);
      if (error.response) {
        console.error(`   HTTP状态: ${error.response.status}`);
        console.error(`   响应体: ${JSON.stringify(error.response.data)}`);
      }
      throw error;
    }
  }

  /**
   * 查询任务历史记录（HTTP 请求）
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {string} taskId - 任务 ID
   * @returns {Promise<Object>} 历史记录
   */
  static async getHistory(comfyuiUrl, taskId) {
    const axios = require('axios');
    const url = this.getHistoryUrl(comfyuiUrl, taskId);
    
    console.log(`📄 查询任务结果`);
    console.log(`   URL: ${url}`);
    console.log(`   任务ID: ${taskId}`);
    
    try {
      const response = await axios.get(url, {
        timeout: 10000
      });

      console.log(`   响应数据: ${JSON.stringify(response.data).substring(0, 100)}...`);
      return response.data;
    } catch (error) {
      console.error(`❌ 查询任务结果失败`);
      console.error(`   任务ID: ${taskId}`);
      console.error(`   错误: ${error.message}`);
      // 将 error.response 附加到 error 对象上，以便调用方可以访问
      if (error.response) {
        error.statusCode = error.response.status;
      }
      throw error;
    }
  }
}

module.exports = ComfyUIApiConstants;
