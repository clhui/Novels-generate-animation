# API 适配器快速参考

## 📊 不同 API 厂商的入参和出参对比

### 1️⃣ 阿里云 (Alibaba Cloud)

#### 入参结构

```javascript
// 文本生成
{
  method: 'POST',
  url: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
  headers: {
    'Authorization': 'Bearer sk-xxxxx',
    'Content-Type': 'application/json'
  },
  data: {
    model: 'qwen-turbo',
    input: {
      messages: [
        { role: 'system', content: 'You are helpful...' },
        { role: 'user', content: 'User input...' }
      ]
    },
    parameters: {
      temperature: 0.5,
      max_tokens: 2000
    }
  }
}

// TTS (文生语音)
{
  method: 'POST',
  url: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
  headers: {
    'Authorization': 'Bearer sk-xxxxx',
    'Content-Type': 'application/json'
  },
  data: {
    model: 'qwen3-tts-flash',
    input: {
      text: 'The text to synthesize'
    }
  }
}

// 文生图 (异步)
{
  method: 'POST',
  url: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
  headers: {
    'Authorization': 'Bearer sk-xxxxx',
    'Content-Type': 'application/json',
    'X-DashScope-Async': 'enable'  // 关键！
  },
  data: {
    model: 'wan2.5-t2i-preview',
    input: {
      prompt: 'A beautiful landscape...'
    },
    parameters: {
      size: '1024*1024',
      n: 1
    }
  }
}
```

#### 出参结构

```javascript
// 文本生成响应
{
  output: {
    text: 'Generated text...',
    finish_reason: 'stop'
  },
  usage: {
    input_tokens: 10,
    output_tokens: 50
  },
  request_id: 'xxxxx'
}

// TTS 响应
{
  output: {
    audio: {
      url: 'https://dashscope-result-bj.oss-cn-beijing.aliyuncs.com/...',
      data: '',
      expires_at: 1761577811,
      id: 'audio_xxx'
    },
    finish_reason: 'stop'
  },
  usage: {
    characters: 10
  }
}

// 文生图响应 (Step 1 - 创建任务)
{
  output: {
    task_id: '123456789',
    task_status: 'PENDING'
  },
  request_id: 'xxxxx'
}

// 文生图响应 (Step 2 - 轮询查询)
{
  output: {
    task_id: '123456789',
    task_status: 'SUCCEEDED',
    results: [
      {
        url: 'https://dashscope-result-bj.oss-cn-beijing.aliyuncs.com/...',
        actual_prompt: 'Original prompt...',
        revised_prompt: 'AI optimized prompt...'
      }
    ]
  },
  request_id: 'xxxxx'
}
```

#### 适配器配置参数

```javascript
{
  type: 'alibaba',
  params: {
    model: 'qwen-turbo',
    temperature: 0.5,
    maxTokens: 2000,
    seed: undefined
  }
}
```

---

### 2️⃣ OpenAI

#### 入参结构

```javascript
{
  method: 'POST',
  url: 'https://api.openai.com/v1/chat/completions',
  headers: {
    'Authorization': 'Bearer sk-xxxxx',
    'Content-Type': 'application/json'
  },
  data: {
    model: 'gpt-3.5-turbo',
    messages: [
      { role: 'system', content: 'You are helpful...' },
      { role: 'user', content: 'User input...' }
    ],
    temperature: 0.7,
    max_tokens: 2000,
    top_p: 1.0
  }
}
```

#### 出参结构

```javascript
{
  id: 'chatcmpl-xxxxx',
  object: 'chat.completion',
  created: 1234567890,
  model: 'gpt-3.5-turbo-0125',
  choices: [
    {
      index: 0,
      message: {
        role: 'assistant',
        content: 'Generated text...'
      },
      finish_reason: 'stop'
    }
  ],
  usage: {
    prompt_tokens: 10,
    completion_tokens: 50,
    total_tokens: 60
  }
}
```

#### 适配器配置参数

```javascript
{
  type: 'openai',
  params: {
    model: 'gpt-3.5-turbo',
    temperature: 0.7,
    maxTokens: 2000,
    topP: 1.0
  }
}
```

---

### 3️⃣ Anthropic (Claude)

#### 入参结构

```javascript
{
  method: 'POST',
  url: 'https://api.anthropic.com/v1/messages',
  headers: {
    'x-api-key': 'sk-xxxxx',
    'Content-Type': 'application/json',
    'anthropic-version': '2023-06-01'
  },
  data: {
    model: 'claude-3-sonnet-20240229',
    max_tokens: 2000,
    messages: [
      { role: 'user', content: 'User input...' }
    ],
    system: 'You are helpful...'
  }
}
```

#### 出参结构

```javascript
{
  id: 'msg_xxxxx',
  type: 'message',
  role: 'assistant',
  content: [
    {
      type: 'text',
      text: 'Generated text...'
    }
  ],
  model: 'claude-3-sonnet-20240229',
  stop_reason: 'end_turn',
  usage: {
    input_tokens: 10,
    output_tokens: 50
  }
}
```

#### 适配器配置参数

```javascript
{
  type: 'anthropic',
  params: {
    model: 'claude-3-sonnet-20240229',
    maxTokens: 2000,
    temperature: 1.0
  }
}
```

---

### 4️⃣ ComfyUI (本地)

#### 入参结构

```javascript
{
  method: 'POST',
  url: 'http://127.0.0.1:8188/prompt',
  headers: {
    'Content-Type': 'application/json'
  },
  data: {
    // 工作流 JSON - 直接发送修改后的工作流对象
    prompt: {
      // 节点 ID 映射到具体的节点配置
      1: {
        inputs: { ckpt_name: 'model.safetensors' },
        class_type: 'CheckpointLoader'
      },
      3: {
        inputs: { seed: 12345 },
        class_type: 'PrimitiveNode'
      },
      6: {
        inputs: {
          text: 'User prompt...',
          clip: ['4', 0]
        },
        class_type: 'CLIPTextEncode'
      },
      // ... 更多节点配置
      8: {
        inputs: { images: ['7', 0] },
        class_type: 'VHS_VideoCombine'
      }
    }
  }
}
```

#### 出参结构

```javascript
{
  // 响应的 key 是任务 ID，value 是输出信息
  '123e4567-e89b-12d3-a456-426614174000': {
    outputs: {
      // 节点 ID -> 输出内容
      '8': {
        images: [
          {
            filename: 'ComfyUI_00001_00001.png',
            subfolder: '',
            type: 'output'
          }
        ]
      },
      '9': {
        audio: [
          {
            filename: 'audio_001.wav',
            subfolder: '',
            type: 'output'
          }
        ]
      }
    }
  }
}
```

#### 适配器配置参数

```javascript
{
  type: 'comfyui',
  workflow: {
    filename: 'text2image_anime.json',
    nodes: {
      promptPositive: 6,        // 正向提示词节点 ID
      promptNegative: 7,        // 反向提示词节点 ID
      seed: 3,                  // 种子节点 ID
      steps: 20,                // 步数节点 ID
      cfg: 7.5                  // CFG 缩放节点 ID
    }
  },
  inputNodeMapping: {
    'text': { nodeId: 6, fieldName: 'text' },
    'seed': { nodeId: 3, fieldName: 'seed' }
  }
}
```

---

## 🔄 适配器转换过程

### 用户输入统一格式

```javascript
const userInput = {
  // 通用字段
  prompt: 'Generate a beautiful landscape',
  
  // 可选字段
  systemPrompt: 'You are a creative assistant',
  temperature: 0.7,
  maxTokens: 2000,
  
  // ComfyUI 特定
  negativePrompt: 'blurry, low quality',
  seed: 42,
  steps: 30,
  cfg: 7.5
};
```

### 适配器转换流程

```
┌─────────────────────────────────┐
│ 用户输入 (统一格式)              │
└────────────┬────────────────────┘
             │
        ┌────▼─────────────────────┐
        │ AdapterFactory.getAdapter()│
        │  → 返回对应的适配器实例   │
        └────┬─────────────────────┘
             │
        ┌────▼─────────────────────┐
        │ adapter.transformRequest()│
        │  → 转换为具体 API 的格式  │
        └────┬─────────────────────┘
             │
        ┌────▼─────────────────────┐
        │ axios.post(url, data)    │
        │ → 调用真实的 API          │
        └────┬─────────────────────┘
             │
        ┌────▼─────────────────────┐
        │ adapter.transformResponse()
        │ → 转换回统一格式          │
        └────┬─────────────────────┘
             │
        ┌────▼─────────────────────┐
        │ 返回统一的结果格式        │
        │ {                         │
        │   success: true,          │
        │   content: {...},         │
        │   raw: {...}              │
        │ }                         │
        └────────────────────────┘
```

---

## 📋 配置字段对比表

| 字段类型 | 阿里云 | OpenAI | Anthropic | ComfyUI |
|---------|--------|--------|----------|---------|
| **端点** | `https://dashscope.aliyuncs.com/...` | `https://api.openai.com/v1/...` | `https://api.anthropic.com/...` | `http://127.0.0.1:8188` |
| **认证** | API Key (Bearer) | API Key (Bearer) | API Key (header) | 无需 |
| **模型选择** | 下拉选择 | 下拉选择 | 下拉选择 | 无（使用工作流） |
| **温度控制** | 0-2 | 0-2 | 0-1 | 不支持 |
| **Token 限制** | 支持 | 支持 | 支持 | 不支持 |
| **异步处理** | 部分 (文生图) | 否 | 否 | 是 (全部) |
| **工作流** | 否 | 否 | 否 | 是 |
| **节点映射** | 否 | 否 | 否 | 是 |

---

## 🎯 前端显示的字段定义

### 阿里云 Schema

```javascript
[
  {
    name: 'model',
    label: '模型名称',
    type: 'select',
    options: ['qwen-turbo', 'qwen-plus', 'qwen-standard'],
    default: 'qwen-turbo'
  },
  {
    name: 'temperature',
    label: '温度 (创意度)',
    type: 'slider',
    min: 0,
    max: 2,
    step: 0.1,
    default: 0.5
  },
  {
    name: 'maxTokens',
    label: '最大 Token 数',
    type: 'number',
    min: 1,
    max: 8000,
    default: 2000
  }
]
```

### OpenAI Schema

```javascript
[
  {
    name: 'model',
    label: '模型名称',
    type: 'select',
    options: ['gpt-4', 'gpt-3.5-turbo', 'gpt-4-turbo'],
    default: 'gpt-3.5-turbo'
  },
  {
    name: 'temperature',
    label: '温度 (创意度)',
    type: 'slider',
    min: 0,
    max: 2,
    step: 0.1,
    default: 0.7
  },
  {
    name: 'maxTokens',
    label: '最大 Token 数',
    type: 'number',
    min: 1,
    max: 4096,
    default: 2000
  },
  {
    name: 'topP',
    label: 'Top P',
    type: 'slider',
    min: 0,
    max: 1,
    step: 0.01,
    default: 1.0
  }
]
```

### ComfyUI Schema

```javascript
[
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
    required: true
  },
  {
    name: 'nodeMapping',
    label: '节点映射',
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
    ]
  }
]
```

---

## 🔑 关键要点

### ✅ 阿里云的优势
- 模型多样，功能完整
- API 稳定，响应快速
- 支持中文优化模型
- 云端处理，无需本地资源

### ✅ OpenAI 的优势
- 模型能力最强 (GPT-4)
- API 标准化程度高
- 广泛的集成生态
- 企业级的可靠性

### ✅ Anthropic 的优势
- Claude 模型独特的思维能力
- API 设计简洁
- 安全性关注更多
- 适合内容创作

### ✅ ComfyUI 的优势
- 完全本地化，隐私有保障
- 工作流灵活可定制
- 无 API 调用成本
- 支持高度定制的功能

---

## 💡 使用建议

### 文本生成场景
**推荐:** OpenAI (GPT-4) > Anthropic (Claude-3) > 阿里云 (Qwen-turbo)

### 图像生成场景
**推荐:** 阿里云 (文生图 v2) > Stable Diffusion (ComfyUI) > DALL-E (OpenAI)

### 语音生成场景
**推荐:** 阿里云 (Qwen TTS) > OpenAI (TTS-1/TTS-1-hd) > ComfyUI (TTS)

### 成本优先
**推荐:** ComfyUI (本地) > 阿里云 (按量付费) > OpenAI > Anthropic

### 质量优先
**推荐:** OpenAI (GPT-4) > Anthropic (Claude-3) > 阿里云 (Qwen) > ComfyUI
