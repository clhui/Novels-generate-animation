/**
 * ComfyUI 服务器配置管理
 * 用于配置和验证 ComfyUI 服务器连接
 */

const fs = require('fs');
const path = require('path');
const axios = require('axios');

class ComfyUIServerConfig {
  constructor() {
    this.configPath = path.join(process.cwd(), 'data', 'comfyui-server-config.json');
    this.defaultConfig = {
      serverUrl: 'http://127.0.0.1:8188',
      timeout: 10000,
      enabled: false,
      lastTestTime: null,
      lastTestResult: null
    };
    this.ensureDataDir();
    this.load();
  }

  /**
   * 确保数据目录存在
   */
  ensureDataDir() {
    const dataDir = path.dirname(this.configPath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  }

  /**
   * 从文件加载配置
   */
  load() {
    try {
      if (fs.existsSync(this.configPath)) {
        const data = fs.readFileSync(this.configPath, 'utf-8');
        this.config = JSON.parse(data);
      } else {
        this.config = { ...this.defaultConfig };
        this.save();
      }
    } catch (error) {
      console.error('加载 ComfyUI 配置失败:', error);
      this.config = { ...this.defaultConfig };
    }
  }

  /**
   * 保存配置到文件
   */
  save() {
    try {
      fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2), 'utf-8');
    } catch (error) {
      console.error('保存 ComfyUI 配置失败:', error);
      throw error;
    }
  }

  /**
   * 获取当前配置
   */
  getConfig() {
    return {
      ...this.config,
      configPath: this.configPath
    };
  }

  /**
   * 更新配置
   */
  updateConfig(updates) {
    this.config = {
      ...this.config,
      ...updates
    };
    this.save();
    return this.config;
  }

  /**
   * 测试 ComfyUI 服务器连通性
   */
  async testConnection(serverUrl = null) {
    const url = serverUrl || this.config.serverUrl;
    
    if (!url) {
      return {
        success: false,
        message: '服务器地址未配置'
      };
    }

    try {
      // 验证 URL 格式
      new URL(url);
    } catch (error) {
      return {
        success: false,
        message: `无效的 URL 格式: ${url}`,
        error: error.message
      };
    }

    const tests = [];

    // 测试 1: 基本连接性
    try {
      const response = await axios.get(url, {
        timeout: this.config.timeout || 10000,
        validateStatus: () => true
      });

      tests.push({
        name: '基本连接性',
        success: response.status === 200,
        status: response.status,
        message: response.status === 200 ? 'ComfyUI 服务正常运行' : `HTTP ${response.status}`
      });
    } catch (error) {
      tests.push({
        name: '基本连接性',
        success: false,
        message: error.message,
        details: error.code
      });
      
      // 基本连接失败，停止进一步测试
      const result = {
        success: false,
        message: '无法连接到 ComfyUI 服务器',
        serverUrl: url,
        tests: tests,
        timestamp: new Date().toISOString()
      };

      // 保存测试结果
      this.config.lastTestTime = result.timestamp;
      this.config.lastTestResult = result;
      this.save();

      return result;
    }

    // 测试 2: API 端点 - 系统信息
    try {
      const response = await axios.get(`${url.replace(/\/$/, '')}/api/system_stats`, {
        timeout: this.config.timeout || 10000
      });

      const systemInfo = response.data;
      tests.push({
        name: 'API 系统信息',
        success: true,
        message: '成功获取系统信息',
        data: {
          gpu_name: systemInfo.gpus?.[0]?.name || 'N/A',
          gpu_memory: systemInfo.gpus?.[0]?.vram_total ? `${Math.round(systemInfo.gpus[0].vram_total / 1024 / 1024 / 1024)}GB` : 'N/A',
          ram_total: systemInfo.ram_total ? `${Math.round(systemInfo.ram_total / 1024 / 1024 / 1024)}GB` : 'N/A'
        }
      });
    } catch (error) {
      tests.push({
        name: 'API 系统信息',
        success: false,
        message: '获取系统信息失败',
        details: error.message
      });
    }

    // 测试 3: 模型列表
    try {
      const response = await axios.get(`${url.replace(/\/$/, '')}/api/models`, {
        timeout: this.config.timeout || 10000
      });

      const modelCount = response.data && typeof response.data === 'object' ? Object.keys(response.data).length : 0;
      tests.push({
        name: '模型列表',
        success: true,
        message: `成功获取模型列表 (${modelCount} 个模型)`
      });
    } catch (error) {
      tests.push({
        name: '模型列表',
        success: false,
        message: '获取模型列表失败',
        details: error.message
      });
    }

    // 测试 4: 节点信息
    try {
      const response = await axios.get(`${url.replace(/\/$/, '')}/api/object_info`, {
        timeout: this.config.timeout || 10000
      });

      const nodeCount = response.data && typeof response.data === 'object' ? Object.keys(response.data).length : 0;
      tests.push({
        name: '节点类型',
        success: true,
        message: `成功获取节点信息 (${nodeCount} 个节点类型)`
      });
    } catch (error) {
      tests.push({
        name: '节点类型',
        success: false,
        message: '获取节点信息失败',
        details: error.message
      });
    }

    // 测试 5: 队列状态
    try {
      const response = await axios.get(`${url.replace(/\/$/, '')}/queue`, {
        timeout: this.config.timeout || 10000
      });

      tests.push({
        name: '队列状态',
        success: true,
        message: '成功获取队列状态'
      });
    } catch (error) {
      tests.push({
        name: '队列状态',
        success: false,
        message: '获取队列状态失败',
        details: error.message
      });
    }

    // 总体结果
    const passedTests = tests.filter(t => t.success).length;
    const totalTests = tests.length;

    const result = {
      success: passedTests >= 2, // 至少通过 2 个测试认为连接成功
      message: `连接成功 (${passedTests}/${totalTests} 项测试通过)`,
      serverUrl: url,
      passedTests: passedTests,
      totalTests: totalTests,
      tests: tests,
      timestamp: new Date().toISOString()
    };

    // 保存测试结果
    this.config.lastTestTime = result.timestamp;
    this.config.lastTestResult = result;
    this.save();

    return result;
  }

  /**
   * 获取最后的测试结果
   */
  getLastTestResult() {
    return {
      lastTestTime: this.config.lastTestTime,
      lastTestResult: this.config.lastTestResult
    };
  }

  /**
   * 验证工作流文件是否存在（使用已配置的服务器）
   */
  async verifyWorkflow(workflowId) {
    const result = {
      workflowId: workflowId,
      success: false,
      message: ''
    };

    try {
      // 首先从元数据中查找工作流的实际文件名
      const workflowMetaPath = path.join(process.cwd(), 'comfyui_workflows', 'workflows.json');
      let workflowFilename = `${workflowId}.json`; // 默认文件名
      
      if (fs.existsSync(workflowMetaPath)) {
        try {
          const workflows = JSON.parse(fs.readFileSync(workflowMetaPath, 'utf-8'));
          const workflowMeta = Array.isArray(workflows) 
            ? workflows.find(w => w.id === workflowId)
            : null;
          
          if (workflowMeta && workflowMeta.filename) {
            workflowFilename = workflowMeta.filename;
          }
        } catch (parseError) {
          // 如果元数据读取失败，使用默认文件名
          console.warn(`⚠️ 无法读取工作流元数据: ${parseError.message}`);
        }
      }
      
      // 检查本地工作流文件
      const workflowPath = path.join(process.cwd(), 'comfyui_workflows', workflowFilename);
      
      if (!fs.existsSync(workflowPath)) {
        result.message = `本地工作流文件不存在: ${workflowPath}`;
        return result;
      }

      // 读取并验证工作流 JSON 格式
      const workflowContent = fs.readFileSync(workflowPath, 'utf-8');
      let workflow;
      
      try {
        workflow = JSON.parse(workflowContent);
      } catch (parseError) {
        result.message = `工作流 JSON 格式错误: ${parseError.message}`;
        return result;
      }

      // 如果连接到了 ComfyUI，还可以验证节点是否有效
      if (this.config.enabled && this.config.serverUrl) {
        try {
          const nodeInfo = await axios.get(`${this.config.serverUrl.replace(/\/$/, '')}/api/object_info`, {
            timeout: 5000
          });

          const nodeTypes = nodeInfo.data || {};
          const workflowNodes = Object.values(workflow);
          
          let invalidNodes = [];
          for (const node of workflowNodes) {
            if (node && node.class_type && !nodeTypes[node.class_type]) {
              invalidNodes.push(node.class_type);
            }
          }

          if (invalidNodes.length > 0) {
            result.message = `工作流包含未知的节点类型: ${invalidNodes.join(', ')}`;
            return result;
          }
        } catch (error) {
          // 如果无法连接到服务器，仅返回本地验证结果
          result.success = true;
          result.message = '本地验证成功（无法连接到服务器，跳过节点验证）';
          return result;
        }
      }

      result.success = true;
      result.message = '工作流验证成功';
      result.nodeCount = Object.keys(workflow).length;
      
      return result;
    } catch (error) {
      result.message = error.message;
      return result;
    }
  }

  /**
   * 重置配置为默认值
   */
  resetToDefault() {
    this.config = { ...this.defaultConfig };
    this.save();
    return this.config;
  }

  /**
   * 从 ComfyUI 服务器读取已保存的工作流
   * 使用 ComfyUI 内置接口读取服务器上保存的工作流
   * @param {boolean} preferRemote - 是否优先从远程服务器读取（默认 true）
   */
  async fetchRemoteWorkflows(serverUrl = null, preferRemote = true) {
    const url = serverUrl || this.config.serverUrl;
    const baseUrl = url.replace(/\/$/, '');
    
    if (!url) {
      return {
        success: false,
        message: '服务器地址未配置',
        workflows: []
      };
    }

    // 当不需要優先远程时（默认行为），先从本地读取
    if (!preferRemote) {
      const localResult = this._loadLocalWorkflows();
      if (localResult.success && localResult.workflows.length > 0) {
        return localResult;
      }
    }

    try {
      // 方法1: 優先从 ComfyUI 服务器读取（当 preferRemote=true 时）
      if (preferRemote) {
        const serverResult = await this._loadRemoteWorkflows(baseUrl);
        if (serverResult.success && (serverResult.workflows.length > 0 || serverResult.serverOnline)) {
          return serverResult;
        }
        // 如果服务器读取失败，走降级方案
        console.warn('⚠️ 服务器正在操作，使用本地工作流...');
      }
      
      // 方法2: 降级方案 - 从本地元数据读取
      const localResult = this._loadLocalWorkflows();
      return localResult;
      
    } catch (error) {
      return {
        success: false,
        message: `读取远程工作流失败: ${error.message}`,
        workflows: [],
        error: error.message
      };
    }
  }

  /**
   * 从本地元数据文件读取工作流
   * 私有帮助方法
   */
  _loadLocalWorkflows() {
    const workflowMetaPath = path.join(__dirname, '../../comfyui_workflows/workflows.json');
    
    if (fs.existsSync(workflowMetaPath)) {
      try {
        const localWorkflows = JSON.parse(fs.readFileSync(workflowMetaPath, 'utf-8'));
        
        if (Array.isArray(localWorkflows) && localWorkflows.length > 0) {
          // 过滤有效的工作流
          const validWorkflows = localWorkflows.filter(w => 
            w.id && w.name && w.filename && w.filename.endsWith('.json')
          );
          
          if (validWorkflows.length > 0) {
            console.log(`✅ 从本地元数据文件读取了 ${validWorkflows.length} 个工作流`);
            return {
              success: true,
              message: `成功从本地加载 ${validWorkflows.length} 个工作流`,
              workflows: validWorkflows.map(w => ({
                id: w.id,
                name: w.name,
                filename: w.filename,
                category: w.category,
                description: w.description || '',
                type: 'builtin',
                source: 'local'
              })),
              source: 'local'
            };
          }
        }
      } catch (parseError) {
        console.warn(`⚠️ 本地元数据文件格式错误: ${parseError.message}`);
      }
    }
    
    return {
      success: false,
      message: '本地工作流元数据文件不存在或有效载体为空',
      workflows: []
    };
  }

  /**
   * 从 ComfyUI 服务器读取工作流
   * 私有帮助方法
   */
  async _loadRemoteWorkflows(baseUrl) {
    try {
      console.log(`📁 尝试从 ComfyUI 服务器读取工作流: ${baseUrl}`);
      
      // 先验证服务器连接
      const healthResponse = await axios.get(`${baseUrl}/`, {
        timeout: this.config.timeout || 10000,
        validateStatus: () => true
      });
      
      if (healthResponse.status !== 200) {
        throw new Error(`服务器返回状态码 ${healthResponse.status}`);
      }
      
      // 获取历史记录，查找已执行过的工作流
      const historyResponse = await axios.get(`${baseUrl}/history`, {
        timeout: this.config.timeout || 10000
      });
      
      const remoteWorkflows = [];
      const workflowSet = new Set();
      
      if (historyResponse.data && typeof historyResponse.data === 'object') {
        // 从历史记录中提取工作流信息
        for (const [promptId, history] of Object.entries(historyResponse.data)) {
          if (history && history.outputs && Object.keys(history.outputs).length > 0) {
            // 从输出中推断工作流信息
            const workflowName = `workflow_${promptId}`;
            if (!workflowSet.has(workflowName)) {
              workflowSet.add(workflowName);
              remoteWorkflows.push({
                id: promptId,
                name: workflowName,
                type: 'history',
                source: 'server'
              });
            }
          }
        }
      }
      
      if (remoteWorkflows.length > 0) {
        console.log(`✅ 从 ComfyUI 服务器历史记录读取了 ${remoteWorkflows.length} 个工作流`);
        return {
          success: true,
          message: `从 ComfyUI 服务器成功读取 ${remoteWorkflows.length} 个历史工作流`,
          workflows: remoteWorkflows,
          source: 'server'
        };
      }
      
      // 尝试获取服务器的节点类型信息
      const nodeResponse = await axios.get(`${baseUrl}/api/object_info`, {
        timeout: this.config.timeout || 10000
      });
      
      const nodeCount = nodeResponse.data && typeof nodeResponse.data === 'object' 
        ? Object.keys(nodeResponse.data).length 
        : 0;
      
      if (nodeCount > 0) {
        console.log(`✅ ComfyUI 服务器在线，已检测到 ${nodeCount} 个节点类型`);
        return {
          success: true,
          message: 'ComfyUI 服务器在线。正在加载本地工作流库。',
          workflows: [],
          serverOnline: true,
          nodeCount: nodeCount,
          source: 'server-validated'
        };
      }
      
      // 最后的降级方案 - 检查系统信息端点
      const sysResponse = await axios.get(`${baseUrl}/api/system_stats`, {
        timeout: this.config.timeout || 10000
      });
      
      console.log('✅ ComfyUI 服务器在线');
      return {
        success: true,
        message: 'ComfyUI 服务器在线。正在加载本地工作流库。',
        workflows: [],
        serverOnline: true,
        source: 'server-online'
      };
    } catch (error) {
      console.warn(`⚠️ 无法从 ComfyUI 服务器读取: ${error.message}`);
      return {
        success: false,
        message: `无法连接到 ComfyUI 服务器`,
        workflows: [],
        serverOnline: false
      };
    }
  }

  /**
   * 获取配置统计信息
   */
  getStatistics() {
    return {
      serverUrl: this.config.serverUrl,
      enabled: this.config.enabled,
      timeout: this.config.timeout,
      hasConfig: !!this.config.serverUrl,
      lastTestTime: this.config.lastTestTime,
      lastTestSuccess: this.config.lastTestResult?.success || false
    };
  }
}

module.exports = ComfyUIServerConfig;
