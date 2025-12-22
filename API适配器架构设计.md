# API 适配器架构设计

## 📋 概述

针对不同厂商 API 的完全不同的入参和出参结构，设计一个统一的适配器架构，通过**配置驱动**的方式支持灵活扩展。

---

## 🏗️ 架构设计图

```
┌─────────────────────────────────────────────┐
│          前端 API 配置页面                   │
│  ┌──────────────────────────────────────┐  │
│  │ 选择厂商 → 动态显示对应的配置字段   │  │
│  │ (云端API vs 本地ComfyUI)            │  │
│  └──────────────────────────────────────┘  │
└──────────────┬──────────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────────┐
│      API 配置数据库存储                     │
│  {                                          │
│    type: "alibaba|openai|comfyui",        │
│    config: {...},                          │
│    adapterConfig: {...}                    │
│  }                                          │
└──────────────┬──────────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────────┐
│    后端 API 适配器层 (AdapterFactory)       │
│  ┌──────────────────────────────────────┐  │
│  │ 根据 API 类型返回对应的适配器实例  │  │
│  └──────────────────────────────────────┘  │
└──────────────┬──────────────────────────────┘
               │
        ┌──────┴──────┬──────────┐
        ▼             ▼          ▼
   阿里云适配器  OpenAI适配器  ComfyUI适配器
   (云端API)    (云端API)     (本地API)
   - 模型参数    - 消息格式    - 工作流JSON
   - 温度等     - Token限制   - 节点映射
```

---

## 🔌 适配器接口定义

### 基础接口（所有适配器必须实现）

```javascript
class APIAdapter {
  // 1. 验证 API 连接
  async validateConnection(config) {
    // 返回: { success: boolean, message: string, data?: any }
  }
  
  // 2. 转换用户输入 → API 请求
  transformRequest(userInput, adapterConfig) {
    // 入参: 用户提供的通用输入
    // 出参: API 所需的具体请求格式
    // 返回: { method, url, headers, data }
  }
  
  // 3. 转换 API 响应 → 统一格式
  transformResponse(apiResponse) {
    // 入参: 原始 API 响应
    // 出参: 统一的结果格式
    // 返回: { success: boolean, content: {...}, raw: {...} }
  }
  
  // 4. 获取适配器配置的 UI 字段定义
  getConfigSchema() {
    // 返回: 前端需要展示的配置字段列表
    // [
    //   { name: 'model', type: 'select', options: [...] },
    //   { name: 'temperature', type: 'slider', min: 0, max: 1 }
    // ]
  }
}
```

---

## 🎨 前端交互设计

### 1. API 类型选择阶段

```html
<!-- 当用户选择"阿里云"厂商时 -->
┌─────────────────────────────────┐
│ API 类型: [阿里云 ▼]            │
│ 场景: [文生图 ▼]                │
└─────────────────────────────────┘
       ↓
       显示阿里云特有的字段:
       - 模型名称: [qwen-turbo ▼]
       - 温度: [0.5 ━━●]
       - 最大Token: [2000]

<!-- 当用户选择"ComfyUI"厂商时 -->
┌─────────────────────────────────┐
│ API 类型: [ComfyUI ▼]           │
│ 场景: [文生图 ▼]                │
└─────────────────────────────────┘
       ↓
       显示ComfyUI特有的字段:
       - 服务器地址: [127.0.0.1:8188]
       - 工作流文件: [text2image.json ▼]
       - 输入节点映射:
         * 正向提示词节点ID: [6]
         * 反向提示词节点ID: [7]
         * 种子节点ID: [3]
```

### 2. 配置保存时的数据结构

```javascript
// 云端 API (阿里云/OpenAI) 配置
{
  id: "config-123",
  name: "Qwen Text Generation",
  apiType: "text2text",
  modelType: "alibaba",
  endpoint: "https://dashscope.aliyuncs.com/...",
  apiKey: "sk-xxxxx",
  
  // 统一的适配器配置
  adapterConfig: {
    type: "alibaba",
    params: {
      model: "qwen-turbo",
      temperature: 0.5,
      maxTokens: 2000
    }
  }
}

// 本地 API (ComfyUI) 配置
{
  id: "config-456",
  name: "ComfyUI Text2Image",
  apiType: "text2image",
  modelType: "ComfyUI",
  endpoint: "http://127.0.0.1:8188",
  
  // ComfyUI 特有的适配器配置
  adapterConfig: {
    type: "comfyui",
    workflow: {
      filename: "text2image_anime.json",
      nodes: {
        promptPositive: 6,
        promptNegative: 7,
        seed: 3,
        steps: 20,
        cfg: 7.5
      }
    },
    inputNodeMapping: {
      "text": { nodeId: 6, fieldName: "text" },
      "seed": { nodeId: 3, fieldName: "seed" }
    }
  }
}
```

### 3. 前端动态字段加载

```javascript
// 1. 选择厂商后，前端调用后端获取该厂商的字段定义
async function loadAdapterSchema(modelType) {
  const response = await fetch(`/api/adapter-schema/${modelType}`);
  const schema = await response.json();
  
  // 2. 根据 schema 动态生成表单字段
  renderFormFields(schema);
}

// schema 响应格式:
{
  type: "alibaba",
  fields: [
    {
      name: "model",
      label: "模型名称",
      type: "select",
      options: ["qwen-turbo", "qwen-plus", "qwen-standard"],
      required: true
    },
    {
      name: "temperature",
      label: "温度",
      type: "slider",
      min: 0,
      max: 2,
      step: 0.1,
      default: 0.5,
      description: "控制输出的随机性"
    },
    {
      name: "maxTokens",
      label: "最大 Token 数",
      type: "number",
      min: 1,
      max: 8000,
      default: 2000
    }
  ]
}
```

---

## 🔄 后端适配器实现

### 1. 适配器工厂

```javascript
// src/utils/adapters/AdapterFactory.js
class AdapterFactory {
  static getAdapter(modelType) {
    switch (modelType) {
      case 'alibaba':
        return new AlibabaAdapter();
      case 'openai':
        return new OpenAIAdapter();
      case 'anthropic':
        return new AnthropicAdapter();
      case 'deepseek':
        return new DeepSeekAdapter();
      case 'comfyui':
        return new ComfyUIAdapter();
      default:
        throw new Error(`Unknown model type: ${modelType}`);
    }
  }
  
  static getSchema(modelType) {
    const adapter = this.getAdapter(modelType);
    return adapter.getConfigSchema();
  }
}
```

### 2. 阿里云适配器

```javascript
// src/utils/adapters/AlibabaAdapter.js
class AlibabaAdapter extends APIAdapter {
  async validateConnection(config) {
    // 调用阿里云 API 验证
    try {
      const response = await axios.post(config.endpoint, {
        model: config.adapterConfig.params.model || 'qwen-turbo',
        input: { messages: [{ role: 'user', content: '测试' }] }
      }, {
        headers: { 'Authorization': `Bearer ${config.apiKey}` }
      });
      
      return {
        success: true,
        message: '✅ 阿里云 API 验证成功',
        data: response.data
      };
    } catch (error) {
      return {
        success: false,
        message: `❌ 验证失败: ${error.message}`
      };
    }
  }
  
  transformRequest(userInput, adapterConfig) {
    const params = adapterConfig.params || {};
    
    return {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: {
        model: params.model || 'qwen-turbo',
        input: {
          messages: [
            {
              role: 'system',
              content: userInput.systemPrompt || '你是一个助手'
            },
            {
              role: 'user',
              content: userInput.prompt
            }
          ]
        },
        parameters: {
          temperature: params.temperature || 0.5,
          max_tokens: params.maxTokens || 2000
        }
      }
    };
  }
  
  transformResponse(apiResponse) {
    const text = apiResponse.data?.output?.text || '';
    
    return {
      success: true,
      content: {
        text: text,
        usage: apiResponse.data?.usage || {}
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
        options: ['qwen-turbo', 'qwen-plus', 'qwen-standard'],
        required: true,
        default: 'qwen-turbo'
      },
      {
        name: 'temperature',
        label: '温度 (创意度)',
        type: 'slider',
        min: 0,
        max: 2,
        step: 0.1,
        default: 0.5,
        description: '值越高越创意，值越低越稳定'
      },
      {
        name: 'maxTokens',
        label: '最大 Token 数',
        type: 'number',
        min: 1,
        max: 8000,
        default: 2000,
        description: '限制生成文本的长度'
      }
    ];
  }
}
```

### 3. ComfyUI 适配器

```javascript
// src/utils/adapters/ComfyUIAdapter.js
class ComfyUIAdapter extends APIAdapter {
  async validateConnection(config) {
    try {
      // 检查 ComfyUI 服务是否在线
      const response = await axios.get(`${config.endpoint}/api/system/info`);
      
      return {
        success: true,
        message: '✅ ComfyUI 服务连接成功',
        data: response.data
      };
    } catch (error) {
      return {
        success: false,
        message: `❌ 无法连接到 ComfyUI: ${error.message}`
      };
    }
  }
  
  transformRequest(userInput, adapterConfig) {
    const workflow = require(adapterConfig.workflow.filename);
    const nodes = adapterConfig.workflow.nodes;
    
    // 修改工作流中的输入节点
    if (nodes.promptPositive) {
      workflow[nodes.promptPositive].inputs.text = userInput.prompt;
    }
    if (nodes.promptNegative) {
      workflow[nodes.promptNegative].inputs.text = userInput.negativePrompt || '';
    }
    if (nodes.seed) {
      workflow[nodes.seed].inputs.seed = userInput.seed || Math.random() * 1000000;
    }
    
    return {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: { prompt: workflow }
    };
  }
  
  transformResponse(apiResponse) {
    // ComfyUI 的响应格式
    const taskId = Object.keys(apiResponse.data)[0];
    const outputs = apiResponse.data[taskId].outputs;
    
    return {
      success: true,
      content: {
        taskId: taskId,
        outputs: outputs
      },
      raw: apiResponse.data
    };
  }
  
  getConfigSchema() {
    return [
      {
        name: 'serverUrl',
        label: 'ComfyUI 服务器地址',
        type: 'text',
        placeholder: '127.0.0.1:8188',
        required: true
      },
      {
        name: 'workflowFile',
        label: '工作流文件',
        type: 'select',
        options: ['text2image.json', 'text2image_anime.json', 'text2video.json'],
        required: true,
        description: '选择要使用的工作流模板'
      },
      {
        name: 'nodeIdMapping',
        label: '节点 ID 映射',
        type: 'advanced',
        fields: [
          {
            name: 'promptPositiveNodeId',
            label: '正向提示词节点ID',
            type: 'number',
            default: 6
          },
          {
            name: 'promptNegativeNodeId',
            label: '反向提示词节点ID',
            type: 'number',
            default: 7
          },
          {
            name: 'seedNodeId',
            label: '种子节点ID',
            type: 'number',
            default: 3
          }
        ],
        description: '指定工作流中各功能节点的 ID'
      }
    ];
  }
}
```

---

## 🔗 API 端点设计

### 1. 获取适配器配置 Schema

```javascript
// GET /api/adapter-schema/{modelType}
// 返回该厂商的配置字段定义，前端用此动态生成表单

app.get('/api/adapter-schema/:modelType', (req, res) => {
  const schema = AdapterFactory.getSchema(req.params.modelType);
  res.json(schema);
});
```

### 2. 验证 API 配置

```javascript
// POST /api/validate-config
// 使用对应的适配器验证 API 配置

app.post('/api/validate-config', async (req, res) => {
  const { modelType, adapterConfig, endpoint, apiKey } = req.body;
  
  const adapter = AdapterFactory.getAdapter(modelType);
  const result = await adapter.validateConnection({
    endpoint, apiKey, adapterConfig
  });
  
  res.json(result);
});
```

### 3. 调用 API 生成内容

```javascript
// POST /api/generate
// 统一的生成接口，支持所有 API 类型

app.post('/api/generate', async (req, res) => {
  const { configId, userInput } = req.body;
  
  // 1. 获取 API 配置
  const config = getAPIConfig(configId);
  
  // 2. 获取对应的适配器
  const adapter = AdapterFactory.getAdapter(config.modelType);
  
  // 3. 转换请求
  const requestData = adapter.transformRequest(userInput, config.adapterConfig);
  
  // 4. 调用实际 API
  const apiResponse = await axios({
    method: requestData.method,
    url: config.endpoint,
    headers: {
      ...requestData.headers,
      'Authorization': `Bearer ${config.apiKey}`
    },
    data: requestData.data
  });
  
  // 5. 转换响应
  const result = adapter.transformResponse(apiResponse);
  
  res.json(result);
});
```

---

## 🎯 前端实现流程

### 1. 页面初始化

```javascript
// 1. 用户选择厂商
document.getElementById('modelType').addEventListener('change', async (e) => {
  const modelType = e.target.value;
  
  // 2. 获取该厂商的配置字段 Schema
  const schema = await fetch(`/api/adapter-schema/${modelType}`)
    .then(r => r.json());
  
  // 3. 动态生成表单字段
  renderDynamicForm(schema);
});
```

### 2. 表单渲染引擎

```javascript
function renderDynamicForm(schema) {
  const formContainer = document.getElementById('adapterConfigForm');
  formContainer.innerHTML = '';
  
  schema.forEach(field => {
    const fieldHTML = createFormField(field);
    formContainer.appendChild(fieldHTML);
  });
}

function createFormField(field) {
  switch (field.type) {
    case 'select':
      return createSelectField(field);
    case 'slider':
      return createSliderField(field);
    case 'number':
      return createNumberField(field);
    case 'text':
      return createTextField(field);
    case 'advanced':
      return createAdvancedField(field);
  }
}
```

### 3. 配置保存

```javascript
async function saveAPIConfig(formData) {
  // 1. 收集表单数据
  const adapterConfig = {
    type: formData.modelType,
    params: {} // 根据 schema 动态收集参数
  };
  
  // 2. 保存配置
  const config = {
    name: formData.configName,
    modelType: formData.modelType,
    endpoint: formData.endpoint,
    apiKey: formData.apiKey,
    adapterConfig: adapterConfig
  };
  
  // 3. 提交到后端
  const response = await fetch('/api/api-configs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config)
  });
  
  return response.json();
}
```

---

## 📊 对比示例

### 场景：生成文本内容

#### 阿里云 API 流程
```
用户输入: { prompt: "写一个故事" }
  ↓
适配器转换:
{
  model: "qwen-turbo",
  input: { messages: [{role: "user", content: "写一个故事"}] },
  parameters: { temperature: 0.5, max_tokens: 2000 }
}
  ↓
API 响应: { output: { text: "从前有个..." } }
  ↓
适配器转换回:
{
  success: true,
  content: { text: "从前有个..." }
}
```

#### ComfyUI 流程
```
用户输入: { prompt: "写一个故事" }
  ↓
适配器转换:
{
  prompt: {
    6: { inputs: { text: "写一个故事" } },
    7: { inputs: { text: "" } },
    ...
  }
}
  ↓
API 响应: { task_id: "xxx", outputs: {...} }
  ↓
适配器转换回:
{
  success: true,
  content: { taskId: "xxx", outputs: {...} }
}
```

---

## ✅ 优势总结

| 方面 | 优势 |
|------|------|
| **灵活性** | 轻松添加新的 API 类型，只需实现 APIAdapter 接口 |
| **可维护性** | 每种 API 类型的逻辑独立，互不影响 |
| **可扩展性** | 前端自动适应不同 API 的配置需求 |
| **用户体验** | 统一的配置和调用界面，隐藏底层复杂性 |
| **代码质量** | 明确的接口定义，便于测试和维护 |

---

## 🚀 实现优先级

1. **第一步**：实现 AdapterFactory 和基础接口
2. **第二步**：为现有 API（阿里云、OpenAI等）实现适配器
3. **第三步**：实现 ComfyUI 适配器
4. **第四步**：优化前端动态表单渲染
5. **第五步**：添加高级功能（批量配置、导入导出等）
