const axios = require('axios');
const { db } = require('../db/sqlite');
const { broadcast } = require('../ws/progress.handler');

/**
 * ComfyUI 真实集成服务
 * 通过 ComfyUI API 提交 workflow，轮询结果，下载生成产物
 */
class ComfyUIRealService {
  constructor() {
    this.activeTasks = new Map();
  }

  /**
   * 获取 ComfyUI 服务器配置
   */
  getServerConfig() {
    const config = db.prepare("SELECT * FROM api_configs WHERE model_type = 'comfyui' AND status = 'active' LIMIT 1").get();
    if (!config) {
      // 使用环境变量兜底
      return {
        endpoint: process.env.COMFYUI_SERVER || 'http://127.0.0.1:8188',
        client_id: process.env.COMFYUI_CLIENT_ID || 'novel-animation-client',
      };
    }
    return {
      endpoint: config.endpoint || 'http://127.0.0.1:8188',
      client_id: config.client_id || 'novel-animation-client',
      apiKey: config.api_key,
    };
  }

  /**
   * 提交 workflow 并等待结果
   * @param {Object} workflow - ComfyUI workflow JSON
   * @param {Object} options - { projectId, stepKey, onProgress }
   * @returns {Promise<{images: string[], videos: string[], audio: string[]}>}
   */
  async submitAndWait(workflow, options = {}) {
    const server = this.getServerConfig();
    const taskId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    options.onProgress?.(5, '正在提交 ComfyUI workflow...');

    // Step 1: 提交 prompt
    const promptRes = await axios.post(`${server.endpoint}/prompt`, {
      prompt: workflow,
      client_id: server.client_id,
    }, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 30000,
    });

    const promptId = promptRes.data.prompt_id;
    if (!promptId) throw new Error('ComfyUI 返回无效 prompt_id');

    this.activeTasks.set(taskId, { promptId, status: 'running' });

    options.onProgress?.(15, `Workflow 已提交 (${promptId})，等待执行...`);

    // Step 2: 轮询执行状态
    const output = await this._pollExecution(server.endpoint, promptId, options.onProgress);
    this.activeTasks.delete(taskId);

    return output;
  }

  /**
   * 轮询 ComfyUI 执行状态
   */
  async _pollExecution(endpoint, promptId, onProgress) {
    const maxRetries = 300; // 最多 5 分钟
    let lastNode = '';

    for (let i = 0; i < maxRetries; i++) {
      await this._sleep(1000);

      try {
        const historyRes = await axios.get(`${endpoint}/history/${promptId}`, { timeout: 10000 });

        if (historyRes.data[promptId]) {
          const history = historyRes.data[promptId];

          if (history.status?.completed) {
            onProgress?.(90, '执行完成，正在下载产物...');
            return await this._extractOutputs(endpoint, history);
          }

          if (history.status?.status_str === 'error') {
            throw new Error('ComfyUI 执行出错: ' + (history.status?.messages?.[0]?.[1] || 'unknown'));
          }
        }

        // 获取当前队列状态
        try {
          const queueRes = await axios.get(`${endpoint}/queue`, { timeout: 5000 });
          const queueRemaining = queueRes.data?.queue_running?.[0]?.[1] || 0;
          if (i > 0 && i % 5 === 0) {
            onProgress?.(15 + Math.min(60, i / maxRetries * 60), `执行中... 队列剩余: ${queueRemaining}`);
          }
        } catch {}
      } catch (err) {
        if (i >= 10) {
          console.warn(`[ComfyUI] 轮询第 ${i} 次失败: ${err.message}`);
        }
      }
    }

    throw new Error('ComfyUI 执行超时');
  }

  /**
   * 从 ComfyUI history 提取产物
   */
  async _extractOutputs(endpoint, history) {
    const outputs = { images: [], videos: [], audio: [] };
    const fs = require('fs');
    const path = require('path');
    const config = require('../config');
    const outputDir = path.resolve(__dirname, '..', config.uploadDir);

    for (const [nodeId, nodeOutput] of Object.entries(history.outputs || {})) {
      // 提取图片
      if (nodeOutput.images) {
        for (const img of nodeOutput.images) {
          const imgUrl = `${endpoint}/view?filename=${img.filename}&subfolder=${img.subfolder || ''}&type=${img.type || 'output'}`;
          outputs.images.push(imgUrl);

          // 下载到本地
          try {
            const res = await axios.get(imgUrl, { responseType: 'arraybuffer', timeout: 60000 });
            const localPath = path.join(outputDir, `comfyui_${Date.now()}_${img.filename}`);
            fs.writeFileSync(localPath, res.data);
            outputs.images.push(localPath);
          } catch (e) {
            console.warn(`[ComfyUI] 图片下载失败: ${img.filename}`);
          }
        }
      }

      // 提取视频
      if (nodeOutput.videos) {
        for (const vid of nodeOutput.videos) {
          outputs.videos.push(`${endpoint}/view?filename=${vid.filename}&type=output`);
        }
      }

      // 提取音频
      if (nodeOutput.audio) {
        for (const aud of nodeOutput.audio) {
          outputs.audio.push(`${endpoint}/view?filename=${aud.filename}&type=output`);
        }
      }
    }

    return outputs;
  }

  /**
   * 获取可用 workflow 列表
   */
  async getWorkflowList() {
    try {
      const server = this.getServerConfig();
      // 尝试从本地 workflow 文件读取
      const fs = require('fs');
      const path = require('path');
      const workflowsPath = path.resolve(__dirname, '../../comfyui_workflows/workflows.json');
      if (fs.existsSync(workflowsPath)) {
        return JSON.parse(fs.readFileSync(workflowsPath, 'utf-8'));
      }
    } catch {}
    return [];
  }

  /**
   * 测试 ComfyUI 连接
   */
  async testConnection() {
    const server = this.getServerConfig();
    const start = Date.now();
    try {
      const res = await axios.get(`${server.endpoint}/system_stats`, { timeout: 10000 });
      return {
        success: true,
        latency: Date.now() - start,
        system: res.data?.system,
        devices: res.data?.devices,
      };
    } catch (err) {
      return { success: false, latency: Date.now() - start, error: err.message };
    }
  }

  _sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
}

module.exports = new ComfyUIRealService();
