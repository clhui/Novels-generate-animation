# API 适配器 - 实现代码示例

## 📂 目录结构

```
src/
  utils/
    adapters/
      ├── APIAdapter.js          # 基础适配器类
      ├── AdapterFactory.js      # 适配器工厂
      ├── AlibabaAdapter.js      # 阿里云适配器
      ├── OpenAIAdapter.js       # OpenAI适配器
      ├── AnthropicAdapter.js    # Claude适配器
      ├── DeepSeekAdapter.js     # DeepSeek适配器
      └── ComfyUIAdapter.js      # ComfyUI适配器
```

---

## 1️⃣ 基础适配器类 (APIAdapter.js)

```javascript
/**
 * 所有 API 适配器的基类
 * 定义统一的接口标准
 */
class APIAdapter {
  /**
   * 验证 API 连接
   * @param {Object} config - API 配置 { endpoint, apiKey, adapterConfig }
   * @returns {Promise<Object>} { success, message, data }
   */
  async validateConnection(config) {
    throw new Error('validateConnection must be implemented');
  }

  /**
   * 转换用户输入为 API 请求
   * @param {Object} userInput - 用户提供的输入
   * @param {Object} adapterConfig - 适配器特定的配置
   * @returns {Object} { method, url, headers, data, timeout }
   */
  transformRequest(userInput, adapterConfig) {
    throw new Error('transformRequest must be implemented');
  }

  /**
   * 转换 API 响应为统一格式
   * @param {Object} apiResponse - 原始 API 响应
   * @returns {Object} { success, content, raw }
   */
  transformResponse(apiResponse) {
    throw new Error('transformResponse must be implemented');
  }

  /**
   * 获取此适配器的配置 Schema
   * 用于前端动态生成配置表单
   * @returns {Array} 配置字段定义数组
   */
  getConfigSchema() {
    throw new Error('getConfigSchema must be implemented');
  }

  /**
   * 获取适配器的基本信息
   * @returns {Object} { name, version, description, supportedApiTypes }
   */
  getAdapterInfo() {
    throw new Error('getAdapterInfo must be implemented');
  }
}

module.exports = APIAdapter;
```

---

## 2️⃣ 适配器工厂 (AdapterFactory.js)

```javascript
const AlibabaAdapter = require('./AlibabaAdapter');
const OpenAIAdapter = require('./OpenAIAdapter');
const AnthropicAdapter = require('./AnthropicAdapter');
const DeepSeekAdapter = require('./DeepSeekAdapter');
const ComfyUIAdapter = require('./ComfyUIAdapter');

/**
 * API 适配器工厂
 * 负责创建和管理各类型的 API 适配器
 */
class AdapterFactory {
  static adapters = {
    'alibaba': AlibabaAdapter,
    'openai': OpenAIAdapter,
    'anthropic': AnthropicAdapter,
    'deepseek': DeepSeekAdapter,
    'comfyui': ComfyUIAdapter
  };

  /**
   * 根据模型类型获取适配器实例
   * @param {string} modelType - 模型类型 (alibaba, openai, comfyui 等)
   * @returns {APIAdapter} 适配器实例
   */
  static getAdapter(modelType) {
    const AdapterClass = this.adapters[modelType];
    
    if (!AdapterClass) {
      throw new Error(`Unknown model type: ${modelType}`);
    }
    
    return new AdapterClass();
  }

  /**
   * 获取指定模型类型的配置 Schema
   * @param {string} modelType - 模型类型
   * @returns {Array} 配置字段定义
   */
  static getSchema(modelType) {
    const adapter = this.getAdapter(modelType);
    return adapter.getConfigSchema();
  }

  /**
   * 获取所有已支持的模型类型
   * @returns {Array} 模型类型列表
   */
  static getSupportedTypes() {
    return Object.keys(this.adapters);
  }

  /**
   * 获取所有适配器的信息
   * @returns {Object} 适配器信息映射
   */
  static getAllAdapterInfo() {
    const info = {};
    
    for (const [type, AdapterClass] of Object.entries(this.adapters)) {
      const adapter = new AdapterClass();
      info[type] = adapter.getAdapterInfo();
    }
    
    return info;
  }

  /**
   * 注册新的适配器
   * @param {string} type - 适配器类型
   * @param {Class} AdapterClass - 适配器类
   */
  static registerAdapter(type, AdapterClass) {
    this.adapters[type] = AdapterClass;
  }
}

module.exports = AdapterFactory;
```

---

## 3️⃣ 阿里云适配器 (AlibabaAdapter.js)

```javascript
const APIAdapter = require('./APIAdapter');
const axios = require('axios');

/**
 * 阿里云 API 适配器
 * 支持: Qwen 系列模型、文生图、文生语音等
 */
class AlibabaAdapter extends APIAdapter {
  getAdapterInfo() {
    return {
      name: 'Alibaba Cloud',
      version: '1.0',
      description: 'DashScope API 适配器，支持 Qwen、文生图、TTS 等服务',
      supportedApiTypes: ['text2text', 'text2image', 'text2voice']
    };
  }

  async validateConnection(config) {
    try {
      const { endpoint, apiKey, adapterConfig } = config;
      
      // 根据不同的 API 类型进行验证
      if (endpoint.includes('multimodal-generation')) {
        // TTS 验证
        return await this.validateTTS(endpoint, apiKey);
      } else if (endpoint.includes('text2image')) {
        // 文生图验证
        return await this.validateText2Image(endpoint, apiKey);
      } else {
        // 文本生成验证
        return await this.validateTextGeneration(endpoint, apiKey, adapterConfig);
      }
    } catch (error) {
      return {
        success: false,
        message: `❌ 阿里云 API 验证失败: ${error.message}`
      };
    }
  }

  async validateTTS(endpoint, apiKey) {
    const response = await axios.post(endpoint, {
      model: 'qwen3-tts-flash',
      input: { text: '你好，这是一条测试文本。' }
    }, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      timeout: 15000
    });

    if (response.data?.output?.audio?.url) {
      return {
        success: true,
        message: '✅ 阿里云 Qwen TTS API 验证成功',
        data: response.data
      };
    }

    throw new Error('TTS API 返回格式异常');
  }

  async validateText2Image(endpoint, apiKey) {
    // 异步文生图验证 (创建任务 → 轮询查询)
    // ... 详细实现见前面的文档
    
    const response = await axios.post(endpoint, {
      model: 'wan2.5-t2i-preview',
      input: { prompt: '测试图片生成' },
      parameters: { size: '512*512', n: 1 }
    }, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'X-DashScope-Async': 'enable'
      },
      timeout: 10000
    });

    const taskId = response.data?.output?.task_id;
    
    if (taskId) {
      // 轮询等待任务完成
      for (let i = 0; i < 60; i++) {
        if (i > 0) await new Promise(r => setTimeout(r, 10000));
        
        const queryResponse = await axios.get(
          endpoint.replace('/image-synthesis', '') + `/tasks/${taskId}`,
          {
            headers: { 'Authorization': `Bearer ${apiKey}` },
            timeout: 10000
          }
        );

        if (queryResponse.data?.output?.task_status === 'SUCCEEDED') {
          return {
            success: true,
            message: '✅ 阿里云文生图 API 验证成功',
            data: queryResponse.data
          };
        }
      }
    }

    throw new Error('文生图任务未完成');
  }

  async validateTextGeneration(endpoint, apiKey, adapterConfig) {
    const params = adapterConfig?.params || {};
    
    const response = await axios.post(endpoint, {
      model: params.model || 'qwen-turbo',
      input: {
        messages: [{ role: 'user', content: '你好' }]
      },
      parameters: {
        temperature: params.temperature || 0.5
      }
    }, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    if (response.data?.output?.text) {
      return {
        success: true,
        message: '✅ 阿里云文本生成 API 验证成功',
        data: response.data
      };
    }

    throw new Error('文本生成 API 返回格式异常');
  }

  transformRequest(userInput, adapterConfig) {
    const params = adapterConfig?.params || {};

    return {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: {
        model: params.model || 'qwen-turbo',
        input: {
          messages: [
            {
              role: 'system',
              content: userInput.systemPrompt || '你是一个有用的助手'
            },
            {
              role: 'user',
              content: userInput.prompt
            }
          ]
        },
        parameters: {
          temperature: params.temperature || 0.5,
          max_tokens: params.maxTokens || 2000,
          seed: params.seed
        }
      },
      timeout: 60000
    };
  }

  transformResponse(apiResponse) {
    const text = apiResponse.data?.output?.text || '';
    const usage = apiResponse.data?.usage || {};

    return {
      success: true,
      content: {
        text: text,
        usage: usage,
        requestId: apiResponse.data?.request_id
      },
      raw: apiResponse.data
    };
  }

  getConfigSchema() {
    return [
      {
        name: 'model',
        label: '模型名称',
        type: 'select',
        options: [
          'qwen-turbo',
          'qwen-plus',
          'qwen-standard',
          'qwen-longcontext-turbo'
        ],
        required: true,
        default: 'qwen-turbo',
        description: '选择要使用的 Qwen 模型'
      },
      {
        name: 'temperature',
        label: '温度 (创意度)',
        type: 'slider',
        min: 0,
        max: 2,
        step: 0.1,
        default: 0.5,
        description: '值越高越创意，越低越稳定。建议 0.3-0.7'
      },
      {
        name: 'maxTokens',
        label: '最大 Token 数',
        type: 'number',
        min: 1,
        max: 8000,
        default: 2000,
        description: '限制生成内容的最大长度'
      },
      {
        name: 'seed',
        label: '随机种子 (可选)',
        type: 'number',
        description: '设置此值以获得可重复的结果'
      }
    ];
  }
}

module.exports = AlibabaAdapter;
```

---

## 4️⃣ ComfyUI 适配器 (ComfyUIAdapter.js)

```javascript
const APIAdapter = require('./APIAdapter');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

/**
 * ComfyUI 本地 API 适配器
 * 支持本地 ComfyUI 服务，调用工作流生成内容
 */
class ComfyUIAdapter extends APIAdapter {
  constructor() {
    super();
    this.workflowDir = path.join(__dirname, '../../comfyui_workflows');
  }

  getAdapterInfo() {
    return {
      name: 'ComfyUI',
      version: '1.0',
      description: '本地 ComfyUI 工作流适配器',
      supportedApiTypes: ['text2image', 'text2video', 'text2voice']
    };
  }

  async validateConnection(config) {
    try {
      const { endpoint } = config;
      
      // 1. 检查服务是否在线
      const sysResponse = await axios.get(`${endpoint}/api/system/info`, {
        timeout: 5000
      });

      if (!sysResponse.data?.system_stats) {
        throw new Error('ComfyUI 响应格式异常');
      }

      // 2. 检查工作流文件是否存在
      const workflowFile = config.adapterConfig?.workflow?.filename;
      const workflowPath = path.join(this.workflowDir, workflowFile);

      if (!fs.existsSync(workflowPath)) {
        throw new Error(`工作流文件不存在: ${workflowFile}`);
      }

      // 3. 检查工作流是否有效
      const workflow = JSON.parse(
        fs.readFileSync(workflowPath, 'utf-8')
      );
      const nodeCount = Object.keys(workflow).length;

      return {
        success: true,
        message: `✅ ComfyUI 服务连接成功 (${nodeCount} 个节点)`,
        data: {
          systemInfo: sysResponse.data,
          workflowNodes: nodeCount
        }
      };
    } catch (error) {
      return {
        success: false,
        message: `❌ ComfyUI 连接失败: ${error.message}`
      };
    }
  }

  transformRequest(userInput, adapterConfig) {
    // 1. 加载工作流模板
    const workflowFile = adapterConfig.workflow.filename;
    const workflowPath = path.join(this.workflowDir, workflowFile);
    const workflow = JSON.parse(
      fs.readFileSync(workflowPath, 'utf-8')
    );

    // 2. 获取节点映射
    const nodes = adapterConfig.workflow.nodes;

    // 3. 修改工作流中的输入节点
    if (nodes.promptPositive && workflow[nodes.promptPositive]) {
      workflow[nodes.promptPositive].inputs.text = userInput.prompt;
    }

    if (nodes.promptNegative && workflow[nodes.promptNegative]) {
      workflow[nodes.promptNegative].inputs.text = 
        userInput.negativePrompt || '';
    }

    if (nodes.seed && workflow[nodes.seed]) {
      workflow[nodes.seed].inputs.seed = 
        userInput.seed || Math.floor(Math.random() * 1000000);
    }

    if (nodes.steps && workflow[nodes.steps]) {
      workflow[nodes.steps].inputs.steps = userInput.steps || 20;
    }

    if (nodes.cfg && workflow[nodes.cfg]) {
      workflow[nodes.cfg].inputs.cfg = userInput.cfg || 7.5;
    }

    return {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: { prompt: workflow },
      timeout: 300000 // ComfyUI 处理可能很慢，给足 5 分钟
    };
  }

  transformResponse(apiResponse) {
    // ComfyUI 的响应格式
    const taskId = Object.keys(apiResponse.data)[0];
    
    if (!taskId) {
      throw new Error('无法从 ComfyUI 响应中提取任务 ID');
    }

    const taskData = apiResponse.data[taskId];

    return {
      success: true,
      content: {
        taskId: taskId,
        outputs: taskData.outputs || {},
        status: 'queued'
      },
      raw: apiResponse.data
    };
  }

  getConfigSchema() {
    // 列出所有可用的工作流文件
    const workflowFiles = fs.existsSync(this.workflowDir)
      ? fs.readdirSync(this.workflowDir)
          .filter(f => f.endsWith('.json') && !f.startsWith('workflows.json'))
          .map(f => ({ label: f, value: f }))
      : [];

    return [
      {
        name: 'serverUrl',
        label: 'ComfyUI 服务器地址',
        type: 'text',
        placeholder: '例: 127.0.0.1:8188',
        required: true,
        description: 'ComfyUI 运行的服务器地址和端口'
      },
      {
        name: 'workflowFile',
        label: '工作流文件',
        type: 'select',
        options: workflowFiles,
        required: true,
        description: '选择要使用的工作流模板'
      },
      {
        name: 'nodeMapping',
        label: '节点映射',
        type: 'advanced',
        description: '指定工作流中各功能节点的 ID',
        fields: [
          {
            name: 'promptPositiveNodeId',
            label: '正向提示词节点 ID',
            type: 'number',
            required: true,
            help: '接收用户提示词的节点 ID'
          },
          {
            name: 'promptNegativeNodeId',
            label: '反向提示词节点 ID',
            type: 'number',
            help: '不希望出现的内容节点 ID'
          },
          {
            name: 'seedNodeId',
            label: '种子节点 ID',
            type: 'number',
            help: '控制随机性的节点 ID'
          },
          {
            name: 'stepsNodeId',
            label: '步数节点 ID',
            type: 'number',
            help: '控制生成步数的节点 ID'
          },
          {
            name: 'cfgNodeId',
            label: 'CFG 缩放节点 ID',
            type: 'number',
            help: '控制提示词遵循程度的节点 ID'
          }
        ]
      }
    ];
  }
}

module.exports = ComfyUIAdapter;
```

---

## 🔗 后端路由集成 (server-simple.js 修改)

```javascript
const AdapterFactory = require('./src/utils/adapters/AdapterFactory');

// 1. 获取适配器 Schema 端点
app.get('/api/adapter-schema/:modelType', (req, res) => {
  try {
    const schema = AdapterFactory.getSchema(req.params.modelType);
    res.json({ 
      success: true, 
      type: req.params.modelType,
      fields: schema 
    });
  } catch (error) {
    res.status(400).json({ 
      success: false, 
      message: error.message 
    });
  }
});

// 2. 获取所有支持的适配器信息
app.get('/api/adapters', (req, res) => {
  try {
    const adapterInfo = AdapterFactory.getAllAdapterInfo();
    res.json({ 
      success: true, 
      adapters: adapterInfo,
      supported: AdapterFactory.getSupportedTypes()
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

// 3. 验证 API 配置端点
app.post('/api/validate-config', async (req, res) => {
  try {
    const { modelType, endpoint, apiKey, adapterConfig } = req.body;
    
    const adapter = AdapterFactory.getAdapter(modelType);
    const result = await adapter.validateConnection({
      endpoint, 
      apiKey, 
      adapterConfig
    });
    
    res.json(result);
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
});

// 4. 统一的生成接口
app.post('/api/generate', async (req, res) => {
  try {
    const { configId, userInput } = req.body;
    
    // 1. 获取 API 配置
    const config = getAPIConfig(configId);
    
    // 2. 获取对应的适配器
    const adapter = AdapterFactory.getAdapter(config.modelType);
    
    // 3. 转换请求
    const requestData = adapter.transformRequest(
      userInput, 
      config.adapterConfig
    );
    
    // 4. 调用实际 API
    const apiResponse = await axios({
      method: requestData.method,
      url: config.endpoint,
      headers: {
        ...requestData.headers,
        'Authorization': `Bearer ${config.apiKey}`
      },
      data: requestData.data,
      timeout: requestData.timeout || 60000
    });
    
    // 5. 转换响应
    const result = adapter.transformResponse(apiResponse);
    
    res.json({
      success: true,
      message: `✅ 生成成功`,
      data: result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});
```

---

## 📝 总结

这个适配器架构的优势：

✅ **灵活性** - 轻松支持新的 API 类型，只需继承 APIAdapter
✅ **可维护性** - 每种 API 的逻辑完全独立
✅ **可扩展性** - 动态 Schema 支持任意配置字段
✅ **统一接口** - 前端和后端都有清晰的接口标准
✅ **易于测试** - 每个适配器可独立测试

下一步可以实现具体的前端表单渲染逻辑！
