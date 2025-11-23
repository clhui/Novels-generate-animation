/**
 * ComfyUI 统一管理器
 * 根据官方文档实现的完整 ComfyUI API 集成
 * 支持：文生图、图生图、文生语音、文生音乐、文生音效等场景
 */

const axios = require('axios');
const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');

class ComfyUIManager extends EventEmitter {
  constructor(endpoint = 'http://127.0.0.1:8188') {
    super();
    this.endpoint = endpoint;
    this.baseUrl = endpoint.replace(/\/$/, ''); // 移除末尾斜杠
    this.apiBaseUrl = `${this.baseUrl}/api`;
    this.timeout = 300000; // 5分钟超时
    this.pollInterval = 2000; // 2秒轮询间隔
    this.maxRetries = 3;
    this.workflowsCache = null;
    this.modelsCache = null;
  }

  /**
   * 健康检查 - 验证 ComfyUI 服务是否运行
   */
  async healthCheck() {
    try {
      const response = await axios.get(`${this.baseUrl}/`, {
        timeout: 5000,
        validateStatus: () => true // 接受任何状态码
      });

      // 简单检查：如果返回200，服务在线
      return {
        success: response.status === 200,
        status: response.status,
        message: response.status === 200 ? 'ComfyUI 服务正常运行' : 'ComfyUI 服务离线'
      };
    } catch (error) {
      return {
        success: false,
        message: `无法连接到 ComfyUI: ${error.message}`
      };
    }
  }

  /**
   * 获取系统信息
   */
  async getSystemInfo() {
    try {
      const response = await axios.get(`${this.apiBaseUrl}/system_stats`, {
        timeout: 10000
      });

      return {
        success: true,
        data: response.data
      };
    } catch (error) {
      return {
        success: false,
        message: `获取系统信息失败: ${error.message}`
      };
    }
  }

  /**
   * 获取所有可用模型信息
   */
  async getModels() {
    if (this.modelsCache) {
      return this.modelsCache;
    }

    try {
      const response = await axios.get(`${this.apiBaseUrl}/models`, {
        timeout: 10000
      });

      this.modelsCache = response.data;
      return {
        success: true,
        data: response.data
      };
    } catch (error) {
      return {
        success: false,
        message: `获取模型列表失败: ${error.message}`
      };
    }
  }

  /**
   * 获取特定文件夹中的模型
   */
  async getModelsInFolder(folder) {
    try {
      const response = await axios.get(`${this.apiBaseUrl}/models/${folder}`, {
        timeout: 10000
      });

      return {
        success: true,
        data: response.data
      };
    } catch (error) {
      return {
        success: false,
        message: `获取 ${folder} 模型失败: ${error.message}`
      };
    }
  }

  /**
   * 获取所有节点类型信息（用于工作流验证）
   */
  async getObjectInfo() {
    try {
      const response = await axios.get(`${this.apiBaseUrl}/object_info`, {
        timeout: 10000
      });

      return {
        success: true,
        data: response.data
      };
    } catch (error) {
      return {
        success: false,
        message: `获取节点信息失败: ${error.message}`
      };
    }
  }

  /**
   * 获取特定节点类型的信息
   */
  async getObjectInfo(nodeClass) {
    try {
      const response = await axios.get(`${this.apiBaseUrl}/object_info/${nodeClass}`, {
        timeout: 10000
      });

      return {
        success: true,
        data: response.data
      };
    } catch (error) {
      return {
        success: false,
        message: `获取节点 ${nodeClass} 信息失败: ${error.message}`
      };
    }
  }

  /**
   * 提交工作流到队列
   * 根据官方文档 /prompt POST 端点
   */
  async submitPrompt(workflow, clientId = null) {
    try {
      if (!clientId) {
        clientId = `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      }

      console.log(`📤 向 ComfyUI 提交工作流...`);
      console.log(`   Client ID: ${clientId}`);

      const response = await axios.post(
        `${this.baseUrl}/prompt`,
        {
          prompt: workflow,
          client_id: clientId
        },
        {
          timeout: this.timeout,
          headers: {
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.data.error) {
        throw new Error(`工作流验证失败: ${response.data.error}`);
      }

      const promptId = response.data.prompt_id;
      console.log(`✅ 任务已提交`);
      console.log(`   Prompt ID: ${promptId}`);
      console.log(`   Queue Position: ${response.data.number}`);

      return {
        success: true,
        promptId: promptId,
        clientId: clientId,
        queuePosition: response.data.number,
        raw: response.data
      };
    } catch (error) {
      console.error(`❌ 提交工作流失败: ${error.message}`);
      return {
        success: false,
        message: error.message,
        error: error.response?.data || null
      };
    }
  }

  /**
   * 获取队列状态
   */
  async getQueue() {
    try {
      const response = await axios.get(`${this.baseUrl}/queue`, {
        timeout: 10000
      });

      return {
        success: true,
        data: response.data
      };
    } catch (error) {
      return {
        success: false,
        message: `获取队列状态失败: ${error.message}`
      };
    }
  }

  /**
   * 获取历史记录
   */
  async getHistory() {
    try {
      const response = await axios.get(`${this.baseUrl}/history`, {
        timeout: 10000
      });

      return {
        success: true,
        data: response.data
      };
    } catch (error) {
      return {
        success: false,
        message: `获取历史记录失败: ${error.message}`
      };
    }
  }

  /**
   * 获取特定提示的历史记录
   */
  async getPromptHistory(promptId) {
    try {
      const response = await axios.get(`${this.baseUrl}/history/${promptId}`, {
        timeout: 10000
      });

      if (!response.data[promptId]) {
        return {
          success: false,
          message: `未找到提示 ${promptId} 的历史记录`
        };
      }

      return {
        success: true,
        data: response.data[promptId]
      };
    } catch (error) {
      return {
        success: false,
        message: `获取提示历史记录失败: ${error.message}`
      };
    }
  }

  /**
   * 轮询获取任务执行结果
   * 支持实时进度回调
   */
  async pollResult(promptId, onProgress = null, maxWaitTime = 300) {
    const startTime = Date.now();
    let lastProgress = null;

    const poll = async () => {
      try {
        const historyResponse = await axios.get(`${this.baseUrl}/history/${promptId}`, {
          timeout: 10000
        });

        const history = historyResponse.data[promptId];

        if (!history) {
          // 还在队列中，继续轮询
          const elapsed = Math.floor((Date.now() - startTime) / 1000);
          if (elapsed > maxWaitTime) {
            throw new Error(`任务超时 (>${maxWaitTime}秒)`);
          }

          // 触发进度回调
          if (onProgress) {
            onProgress({
              status: 'queued',
              elapsed: elapsed,
              maxWaitTime: maxWaitTime
            });
          }

          // 延迟后重试
          await new Promise(resolve => setTimeout(resolve, this.pollInterval));
          return poll();
        }

        // 任务已完成，返回结果
        if (history.outputs) {
          return {
            success: true,
            promptId: promptId,
            outputs: history.outputs,
            status: 'completed'
          };
        }

        // 检查是否有错误
        if (history.status === 'error') {
          throw new Error(`工作流执行错误: ${history.error}`);
        }

        throw new Error('未知的执行状态');
      } catch (error) {
        if (error.response?.status === 404) {
          // 404 表示任务还在处理，继续轮询
          const elapsed = Math.floor((Date.now() - startTime) / 1000);
          if (elapsed > maxWaitTime) {
            throw new Error(`任务超时 (>${maxWaitTime}秒)`);
          }

          if (onProgress) {
            onProgress({
              status: 'processing',
              elapsed: elapsed,
              maxWaitTime: maxWaitTime
            });
          }

          await new Promise(resolve => setTimeout(resolve, this.pollInterval));
          return poll();
        }

        throw error;
      }
    };

    try {
      const result = await poll();
      return {
        success: true,
        ...result
      };
    } catch (error) {
      return {
        success: false,
        message: error.message
      };
    }
  }

  /**
   * 中断任务执行
   */
  async interrupt() {
    try {
      const response = await axios.post(`${this.baseUrl}/interrupt`, {}, {
        timeout: 10000
      });

      return {
        success: true,
        message: '任务已中断'
      };
    } catch (error) {
      return {
        success: false,
        message: `中断任务失败: ${error.message}`
      };
    }
  }

  /**
   * 清理内存 - 卸载指定模型
   */
  async freeMemory(modelName) {
    try {
      const response = await axios.post(
        `${this.baseUrl}/free`,
        { model_name: modelName },
        { timeout: 10000 }
      );

      return {
        success: true,
        message: `已卸载模型: ${modelName}`
      };
    } catch (error) {
      return {
        success: false,
        message: `卸载模型失败: ${error.message}`
      };
    }
  }

  /**
   * 上传图片
   */
  async uploadImage(filePath, subfolder = null) {
    try {
      const fileContent = fs.readFileSync(filePath);
      const fileName = path.basename(filePath);

      const formData = new FormData();
      formData.append('image', new Blob([fileContent]), fileName);
      if (subfolder) {
        formData.append('subfolder', subfolder);
      }

      const response = await axios.post(
        `${this.baseUrl}/upload/image`,
        formData,
        {
          timeout: 30000,
          headers: {
            'Content-Type': 'multipart/form-data'
          }
        }
      );

      return {
        success: true,
        data: response.data
      };
    } catch (error) {
      return {
        success: false,
        message: `上传图片失败: ${error.message}`
      };
    }
  }

  /**
   * 查看图片
   */
  getImageUrl(filename, subfolder = null, type = 'output') {
    let url = `${this.baseUrl}/view?filename=${filename}&type=${type}`;
    if (subfolder) {
      url += `&subfolder=${subfolder}`;
    }
    return url;
  }

  /**
   * 获取工作流模板
   */
  getWorkflow(workflowPath) {
    try {
      const fullPath = path.join(
        process.cwd(),
        'comfyui_workflows',
        workflowPath
      );

      if (!fs.existsSync(fullPath)) {
        throw new Error(`工作流文件不存在: ${workflowPath}`);
      }

      const content = fs.readFileSync(fullPath, 'utf-8');
      const workflow = JSON.parse(content);

      return {
        success: true,
        workflow: workflow,
        nodeCount: Object.keys(workflow).length
      };
    } catch (error) {
      return {
        success: false,
        message: error.message
      };
    }
  }

  /**
   * 完整的提示词执行流程
   * 1. 提交工作流
   * 2. 轮询结果
   * 3. 处理输出
   */
  async executeWorkflow(workflow, onProgress = null) {
    console.log('\n========== ComfyUI 工作流执行 =========');

    // 步骤 1: 提交工作流
    const submitResult = await this.submitPrompt(workflow);
    if (!submitResult.success) {
      return {
        success: false,
        message: submitResult.message,
        error: submitResult.error
      };
    }

    const promptId = submitResult.promptId;

    // 步骤 2: 轮询结果
    console.log(`⏳ 正在等待执行结果...`);
    const pollResult = await this.pollResult(promptId, onProgress);
    if (!pollResult.success) {
      return {
        success: false,
        message: pollResult.message
      };
    }

    // 步骤 3: 处理输出
    console.log(`✅ 工作流执行完成`);
    console.log(`========== 执行完成 =========\n`);

    return {
      success: true,
      promptId: promptId,
      outputs: pollResult.outputs
    };
  }
}

module.exports = ComfyUIManager;
