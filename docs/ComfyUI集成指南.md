# 🎨 ComfyUI 与阿里云API集成指南

## 📋 场景说明

在文生图场景中，您可以选择两种不同的实现方式：

### 1️⃣ 阿里云服务API（云端）
- **提供商**: 阿里云、腾讯云、百度云等
- **特点**: 无需本地部署，按量付费，高质量输出
- **配置**: API Key + Endpoint + 模型参数

### 2️⃣ 本地ComfyUI API（本地）
- **提供商**: 自建ComfyUI服务
- **特点**: 本地运行，无额外费用，完全控制
- **配置**: Workflow JSON + 本地端点 + 节点参数

---

## ⚙️ 两种API的配置差异

### 阿里云文生图API配置示例

```json
{
  "name": "阿里通义万相",
  "apiType": "text2image",
  "modelType": "通义万相",
  "endpoint": "https://dashscope.aliyuncs.com/api/v1/services/aigc/image-generation/generation",
  "apiKey": "sk-your-api-key",
  "secretKey": "your-secret-key",
  "extraConfig": {
    "model": "wanx-v1",
    "size": "1024*1024",
    "style": "photo",
    "n": 1
  },
  "enabled": true
}
```

### ComfyUI文生图API配置示例

```json
{
  "name": "本地ComfyUI",
  "apiType": "text2image",
  "modelType": "ComfyUI",
  "endpoint": "http://localhost:8188/prompt",
  "apiKey": "",  // 通常不需要
  "secretKey": "",  // 通常不需要
  "extraConfig": {
    "workflow": "stable_diffusion_xl_base.json",
    "positive_prompt_node": "6",
    "negative_prompt_node": "7",
    "steps": 20,
    "cfg": 7.0,
    "sampler": "euler"
  },
  "enabled": true
}
```

---

## 🧩 ComfyUI集成关键信息管理

### 1️⃣ 基础配置信息

| 信息项 | 说明 | 示例 |
|-------|------|------|
| **Endpoint** | ComfyUI API端点 | `http://localhost:8188/prompt` |
| **Workflow** | 工作流文件名 | `sdxl_base.json` |
| **模型路径** | 本地模型存放路径 | `/models/checkpoints/sd_xl_base_1.0.safetensors` |

### 2️⃣ 工作流关键节点配置

```json
{
  "extraConfig": {
    "workflow_template": "sdxl_workflow.json",
    "nodes": {
      "positive_prompt": {
        "id": "6",
        "input_key": "text"
      },
      "negative_prompt": {
        "id": "7", 
        "input_key": "text"
      },
      "checkpoint_loader": {
        "id": "4",
        "input_key": "ckpt_name",
        "value": "sd_xl_base_1.0.safetensors"
      },
      "sampler": {
        "id": "3",
        "inputs": {
          "steps": 20,
          "cfg": 7.0,
          "sampler_name": "euler"
        }
      }
    }
  }
}
```

### 3️⃣ 调用参数映射

| 用户输入 | ComfyUI映射 | 说明 |
|---------|------------|------|
| 提示词 | `positive_prompt`节点 | 文本到图像的主要描述 |
| 反向提示词 | `negative_prompt`节点 | 不希望出现的内容 |
| 图像尺寸 | 工作流预设 | 通常在工作流中固定 |
| 采样步数 | `sampler`节点 | 影响生成质量和时间 |
| CFG值 | `sampler`节点 | 提示词遵循程度 |

---

## 🎯 ComfyUI API调用流程

### 1️⃣ 准备工作流

```json
{
  "6": {
    "inputs": {
      "text": "A beautiful landscape painting of mountains at sunset",
      "clip": ["4", 1]
    },
    "class_type": "CLIPTextEncode"
  },
  "7": {
    "inputs": {
      "text": "watermark, text, error, cropped, worst quality, low quality, normal quality, jpeg artifacts, signature, blurry",
      "clip": ["4", 1]
    },
    "class_type": "CLIPTextEncode"
  },
  "8": {
    "inputs": {
      "samples": ["3", 0],
      "vae": ["4", 2]
    },
    "class_type": "VAEDecode"
  }
}
```

### 2️⃣ API调用示例

```javascript
// 获取ComfyUI配置
const comfyConfig = ApiConfigDAO.findByModelType('ComfyUI')[0];

// 构建请求体
const requestBody = {
  prompt: {
    ...loadWorkflow(comfyConfig.extraConfig.workflow_template),
    [comfyConfig.extraConfig.nodes.positive_prompt.id]: {
      inputs: {
        text: userPrompt,
        clip: ["4", 1]
      },
      class_type: "CLIPTextEncode"
    }
  }
};

// 发送请求
const response = await fetch(comfyConfig.endpoint, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(requestBody)
});

// 获取结果
const result = await response.json();
const imageId = result.prompt_id;
```

### 3️⃣ 获取生成结果

```javascript
// 轮询获取结果
const getResult = async (promptId) => {
  const statusResponse = await fetch(`http://localhost:8188/history/${promptId}`);
  const status = await statusResponse.json();
  
  if (status[promptId]) {
    const outputs = status[promptId].outputs;
    // 返回生成的图像URL
    return `http://localhost:8188/view?filename=${outputs[Object.keys(outputs)[0]].images[0].filename}`;
  }
  return null;
};
```

---

## 🛠️ 页面管理信息设计

### 1️⃣ ComfyUI专用配置字段

在API管理页面中，为ComfyUI添加专用配置选项：

#### 基础信息
- **配置名称**: `本地ComfyUI服务`
- **API类型**: `text2image`
- **模型类型**: `ComfyUI`
- **API端点**: `http://localhost:8188/prompt`

#### 高级配置 (JSON格式)
```json
{
  "workflow_template": "sdxl_base.json",
  "positive_prompt_node_id": "6",
  "negative_prompt_node_id": "7",
  "checkpoint_loader_node_id": "4",
  "default_checkpoint": "sd_xl_base_1.0.safetensors",
  "default_steps": 20,
  "default_cfg": 7.0,
  "default_sampler": "euler",
  "output_node_id": "9"
}
```

### 2️⃣ 用户友好的配置界面

在前端添加ComfyUI专用配置表单：

```html
<!-- ComfyUI专用配置表单 -->
<div id="comfyui-config" style="display: none;">
  <div class="form-group">
    <label>工作流模板</label>
    <select id="workflowTemplate">
      <option value="sdxl_base.json">SDXL Base</option>
      <option value="sdxl_refiner.json">SDXL Refiner</option>
      <option value="custom.json">自定义工作流</option>
    </select>
  </div>
  
  <div class="form-group">
    <label>正向提示词节点ID</label>
    <input type="text" id="positivePromptNodeId" value="6">
  </div>
  
  <div class="form-group">
    <label>反向提示词节点ID</label>
    <input type="text" id="negativePromptNodeId" value="7">
  </div>
  
  <div class="form-group">
    <label>默认模型</label>
    <select id="defaultCheckpoint">
      <option value="sd_xl_base_1.0.safetensors">SDXL 1.0</option>
      <option value="realisticVisionV51_v51Bakedvae.safetensors">Realistic Vision</option>
    </select>
  </div>
</div>
```

---

## 🔧 ComfyUI服务端配置

### 1️⃣ 启用API模式

确保ComfyUI以API模式运行：

```bash
# 启动ComfyUI API服务
python main.py --listen 0.0.0.0 --port 8188
```

### 2️⃣ 工作流模板管理

在项目中创建专门的工作流模板目录：

```
project/
├── comfyui_workflows/
│   ├── sdxl_base.json
│   ├── sdxl_refiner.json
│   ├── anime_style.json
│   └── custom_workflow.json
└── public/
    └── api-config.html
```

### 3️⃣ 模型文件管理

确保模型文件正确放置：

```
ComfyUI/
├── models/
│   ├── checkpoints/
│   │   ├── sd_xl_base_1.0.safetensors
│   │   └── realisticVisionV51_v51Bakedvae.safetensors
│   ├── loras/
│   └── vae/
└── custom_nodes/
```

---

## 🔄 统一调用接口设计

### 1️⃣ 抽象层设计

```javascript
class TextToImageService {
  static async generate(config, prompt, options = {}) {
    if (config.modelType === 'ComfyUI') {
      return await this.generateWithComfyUI(config, prompt, options);
    } else {
      return await this.generateWithCloudAPI(config, prompt, options);
    }
  }
  
  static async generateWithComfyUI(config, prompt, options) {
    // ComfyUI调用逻辑
    const workflow = await this.prepareComfyUIWorkflow(config, prompt, options);
    const response = await fetch(config.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: workflow })
    });
    
    const result = await response.json();
    return await this.pollComfyUIResult(result.prompt_id);
  }
  
  static async generateWithCloudAPI(config, prompt, options) {
    // 云端API调用逻辑
    const requestBody = {
      model: config.extraConfig.model,
      prompt: prompt,
      ...options
    };
    
    const response = await fetch(config.endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });
    
    return await response.json();
  }
}
```

### 2️⃣ 配置选择策略

```javascript
// 根据需求选择合适的配置
const selectTextToImageConfig = (qualityPreference, costPreference) => {
  const configs = ApiConfigDAO.findByApiType('text2image')
    .filter(c => c.enabled);
  
  if (costPreference === 'low') {
    // 优先选择本地ComfyUI
    return configs.find(c => c.modelType === 'ComfyUI') || configs[0];
  } else if (qualityPreference === 'high') {
    // 优先选择云端高质量API
    return configs.find(c => c.modelType.includes('万相') || c.modelType.includes('DALL-E')) || configs[0];
  }
  
  return configs[0];
};
```

---

## 📊 成本与性能对比

| 对比项 | 阿里云API | ComfyUI本地 |
|-------|----------|------------|
| **初始成本** | 无 | 需要GPU硬件 |
| **运行成本** | 按量付费 | 电费+维护 |
| **生成速度** | 网络延迟 | 本地处理 |
| **图像质量** | 高 | 取决于模型 |
| **并发能力** | 高 | 受GPU限制 |
| **隐私安全** | 数据上传云端 | 本地处理 |
| **配置复杂度** | 简单 | 需要技术知识 |

---

## 🎯 最佳实践建议

### 1️⃣ 混合使用策略

```javascript
// 根据场景选择不同的API
const imageGenerationStrategy = {
  // 草图和概念图使用本地ComfyUI
  concept_art: { provider: 'ComfyUI', model: 'sdxl_base' },
  
  // 最终高质量图像使用云端API
  final_render: { provider: '阿里万相', model: 'wanx-v1' },
  
  // 批量生成使用本地以节省成本
  batch_generation: { provider: 'ComfyUI', model: 'sdxl_base' },
  
  // 特殊风格使用专门的云端模型
  anime_style: { provider: '阿里万相', model: 'anime_style' }
};
```

### 2️⃣ 故障转移机制

```javascript
const generateImageWithFallback = async (prompt, primaryConfig, fallbackConfigs) => {
  try {
    return await TextToImageService.generate(primaryConfig, prompt);
  } catch (error) {
    console.log(`主配置 ${primaryConfig.name} 失败，尝试备选配置`);
    
    for (const config of fallbackConfigs) {
      try {
        return await TextToImageService.generate(config, prompt);
      } catch (retryError) {
        console.log(`备选配置 ${config.name} 也失败`);
      }
    }
    
    throw new Error('所有图像生成配置都失败');
  }
};
```

### 3️⃣ 性能监控

```javascript
// 记录生成性能数据
const logGenerationPerformance = (config, prompt, startTime, endTime, success) => {
  const duration = endTime - startTime;
  console.log(`配置 ${config.name} 生成耗时: ${duration}ms, 结果: ${success ? '成功' : '失败'}`);
  
  // 可以存储到数据库用于分析
  // PerformanceDAO.log({ configId: config.id, duration, success, timestamp: new Date() });
};
```

---

## 📋 配置管理页面增强

### 1️⃣ 添加ComfyUI专用字段

在 [api-config.html](file://d:\Projects\QoderProjects\小说生成动画片\public\api-config.html) 中添加ComfyUI专用配置界面：

```javascript
// 根据模型类型显示不同的配置选项
function updateConfigFormByModelType() {
  const modelType = document.getElementById('modelType').value;
  const comfyuiConfig = document.getElementById('comfyuiConfigSection');
  const cloudConfig = document.getElementById('cloudConfigSection');
  
  if (modelType === 'ComfyUI') {
    comfyuiConfig.style.display = 'block';
    cloudConfig.style.display = 'none';
  } else {
    comfyuiConfig.style.display = 'none';
    cloudConfig.style.display = 'block';
  }
}
```

### 2️⃣ 工作流模板管理

添加工作流模板上传和管理功能：

```html
<div class="form-group">
  <label>工作流模板文件</label>
  <input type="file" id="workflowFile" accept=".json">
  <div id="existingWorkflows">
    <!-- 显示已有的工作流模板 -->
  </div>
</div>
```

---

## 🔐 安全考虑

### 1️⃣ 本地API安全

```javascript
// 限制ComfyUI API访问
const validateComfyUIRequest = (request) => {
  // 检查请求来源
  const origin = request.get('Origin');
  if (origin && !origin.includes('localhost:3002')) {
    throw new Error('Unauthorized access');
  }
  
  // 限制生成参数范围
  const prompt = request.body.prompt;
  if (prompt.steps > 50) {
    throw new Error('Steps too high');
  }
};
```

### 2️⃣ 模型文件安全

```javascript
// 验证模型文件路径
const validateModelPath = (modelPath) => {
  const allowedPaths = [
    '/models/checkpoints/',
    '/models/loras/',
    '/models/vae/'
  ];
  
  return allowedPaths.some(allowed => modelPath.startsWith(allowed));
};
```

---

## 🚀 部署建议

### 1️⃣ 本地开发环境

```
开发机器配置建议:
- GPU: NVIDIA RTX 3060 12GB 或更高
- 内存: 32GB RAM
- 存储: 1TB SSD (用于模型存储)
- 系统: Windows 10/11 或 Linux
```

### 2️⃣ 生产环境部署

```
生产部署选项:
1. 本地服务器 + 多GPU
2. 云GPU实例 (阿里云GPU型ECS)
3. 混合部署 (本地+云端)
```

---

## 📞 技术支持

遇到问题时的排查步骤：

1. **检查ComfyUI服务状态**
   ```bash
   curl http://localhost:8188/system_stats
   ```

2. **验证工作流文件**
   ```bash
   python validate_workflow.py sdxl_base.json
   ```

3. **检查模型文件**
   ```bash
   ls -la ComfyUI/models/checkpoints/
   ```

4. **查看API配置**
   ```bash
   curl http://localhost:3002/api/configs?type=text2image
   ```

---

**版本**: 1.0  
**最后更新**: 2025-10-25  
**维护人**: 小说生成动画片系统团队