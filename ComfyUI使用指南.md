# ComfyUI API 配置与使用指南

根据 ComfyUI 官方通信协议文档的完整实现，本系统提供了一个**顺滑的 ComfyUI 模型调用 API 配置管理体系**。

## 📋 系统架构

```
┌─────────────────────────────────────────────────────────┐
│ ComfyUI Manager (comfyUIManager.js)                     │
│ - 健康检查、系统信息获取、模型列表                      │
│ - 工作流提交（POST /prompt）                           │
│ - 结果轮询（GET /history/{promptId}）                  │
│ - 队列管理、中断任务、内存管理                         │
└─────────────────────────────────────────────────────────┘
                           ▲
                           │
┌─────────────────────────────────────────────────────────┐
│ ComfyUI Config Manager (comfyUIConfigManager.js)        │
│ - 地点管理（图片、图生图、语音、音乐、音效）          │
│ - 工作流模板加载与参数注入                             │
│ - 输出处理（图片 URL、音频 URL）                      │
└─────────────────────────────────────────────────────────┘
                           ▲
                           │
┌─────────────────────────────────────────────────────────┐
│ ComfyUI Unified Routes (src/routes/comfyui.js)         │
│ - POST /api/comfyui/generate/image                     │
│ - POST /api/comfyui/generate/image-from-image          │
│ - POST /api/comfyui/generate/voice                     │
│ - POST /api/comfyui/generate/music                     │
│ - POST /api/comfyui/generate/sound                     │
│ - GET  /api/comfyui/health                            │
│ - GET  /api/comfyui/system-info                       │
└─────────────────────────────────────────────────────────┘
```

## 🚀 快速开始

### 1. 配置 ComfyUI 端点

在 API 配置页面添加 ComfyUI 配置：

```json
{
  "name": "ComfyUI 本地部署",
  "apiType": "text2image",
  "vendor": "ComfyUI",
  "endpoint": "http://127.0.0.1:8188",
  "extraConfig": {
    "workflow": "text2image_sdxl_base.json"
  }
}
```

### 2. 验证连接

```bash
curl http://localhost:3002/api/comfyui/health

# 返回：
{
  "success": true,
  "message": "ComfyUI 服务正常运行",
  "status": 200
}
```

## 📊 支持的生成场景

### 文生图 (Text to Image)

**请求：**
```bash
curl -X POST http://localhost:3002/api/comfyui/generate/image \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "一个美丽的日落",
    "configId": "comfyui-config-id",
    "options": {
      "negativePrompt": "低质量，模糊",
      "steps": 20,
      "cfg": 7.5,
      "seed": 42,
      "sampler": "euler",
      "scheduler": "normal"
    }
  }'
```

**响应：**
```json
{
  "success": true,
  "message": "文生图成功",
  "images": [
    {
      "filename": "ComfyUI_00001.png",
      "url": "http://127.0.0.1:8188/view?filename=ComfyUI_00001.png&type=output"
    }
  ],
  "promptId": "abc123..."
}
```

### 图生图 (Image to Image)

**请求：**
```bash
curl -X POST http://localhost:3002/api/comfyui/generate/image-from-image \
  -H "Content-Type: application/json" \
  -d '{
    "imageInput": "path/to/input.png",
    "prompt": "转换成油画风格",
    "configId": "comfyui-config-id",
    "options": {
      "negativePrompt": "低质量",
      "strength": 0.7,
      "steps": 20,
      "cfg": 7.5,
      "seed": 42
    }
  }'
```

### 文生语音 (Text to Voice)

**请求：**
```bash
curl -X POST http://localhost:3002/api/comfyui/generate/voice \
  -H "Content-Type: application/json" \
  -d '{
    "text": "这是一段语音合成文本",
    "configId": "comfyui-voice-config-id",
    "options": {
      "voice": "nova",
      "speed": 1.0,
      "language": "zh"
    }
  }'
```

### 文生音乐 (Text to Music)

**请求：**
```bash
curl -X POST http://localhost:3002/api/comfyui/generate/music \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "舒缓的钢琴音乐",
    "configId": "comfyui-music-config-id",
    "options": {
      "duration": 30,
      "temperature": 0.7,
      "cfg": 7.5
    }
  }'
```

### 文生音效 (Text to Sound)

**请求：**
```bash
curl -X POST http://localhost:3002/api/comfyui/generate/sound \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "下雨声音",
    "configId": "comfyui-sound-config-id",
    "options": {
      "duration": 10,
      "quality": "high"
    }
  }'
```

## 🔧 配置管理

### API 配置字段说明

| 字段 | 类型 | 说明 | 示例 |
|------|------|------|------|
| `name` | string | 配置名称 | "ComfyUI 文生图" |
| `apiType` | string | API 场景 | text2image, text2voice, text2music |
| `vendor` | string | 厂商 | "ComfyUI" |
| `endpoint` | string | ComfyUI 服务地址 | http://127.0.0.1:8188 |
| `extraConfig` | object | 额外配置 | 见下表 |

### extraConfig 配置说明

#### 文生图工作流配置
```json
{
  "workflow": "text2image_sdxl_base.json"
}
```

#### 图生图工作流配置
```json
{
  "workflow": "image2image_sdxl.json"
}
```

#### 文生语音工作流配置
```json
{
  "workflow": "voice_generation.json",
  "voice_preset": "nova",
  "voice_speed": 1.0,
  "language": "zh"
}
```

#### 文生音乐工作流配置
```json
{
  "workflow": "music_generation.json",
  "default_duration": 30,
  "temperature": 0.7,
  "cfg": 7.5
}
```

#### 文生音效工作流配置
```json
{
  "workflow": "sound_generation.json",
  "default_duration": 10
}
```

## 📁 工作流文件结构

工作流文件位于 `comfyui_workflows/` 目录：

```
comfyui_workflows/
├── text2image_sdxl_base.json     # 文生图基础
├── text2image_lora.json          # 文生图（带 LoRA）
├── text2image_controlnet.json    # 文生图（带 ControlNet）
├── image2image_sdxl.json         # 图生图
├── voice_generation.json         # 文生语音
├── music_generation.json         # 文生音乐
└── sound_generation.json         # 文生音效
```

## 🎯 工作流参数注入规则

系统会根据节点类型自动注入参数：

| 节点类型 | 支持的参数 |
|---------|---------|
| CLIP 文本编码 | `positive_prompt`, `negative_prompt` |
| KSampler | `seed`, `steps`, `cfg`, `sampler_name`, `scheduler` |
| TTS 节点 | `text`, `voice_preset`, `voice_speed`, `language` |
| Stable Audio | `duration`, `temperature`, `cfg` |
| AudioLDM | `prompt`, `duration` |

## 🔍 监听执行进度

系统通过轮询 `/history/{promptId}` 端点获取执行进度。

**流程：**
1. 提交工作流 → 获取 `promptId`
2. 每 2 秒轮询一次历史记录
3. 检查任务状态：
   - `404` - 还在队列中
   - `outputs` 存在 - 任务完成
   - `error` 存在 - 任务失败

## 💾 输出处理

### 图片输出
图片 URL 格式：
```
http://127.0.0.1:8188/view?filename=ComfyUI_00001.png&type=output
```

### 音频输出
音频 URL 格式：
```
http://127.0.0.1:8188/view?filename=audio_001.wav&type=output
```

## ⚙️ 高级配置

### 超时设置
```javascript
// 默认 5 分钟（300000ms）
const manager = new ComfyUIManager();
manager.timeout = 600000; // 修改为 10 分钟
```

### 轮询间隔
```javascript
// 默认 2 秒（2000ms）
manager.pollInterval = 1000; // 修改为 1 秒
```

### 最大重试次数
```javascript
// 默认 3 次
manager.maxRetries = 5; // 修改为 5 次
```

## 🐛 常见问题

### 1. 连接超时
**症状：** `无法连接到 ComfyUI`

**解决：**
- 确保 ComfyUI 在 `http://127.0.0.1:8188` 运行
- 检查防火墙设置
- 验证网络连接

### 2. 工作流不存在
**症状：** `工作流文件不存在`

**解决：**
- 检查 `comfyui_workflows/` 目录中的工作流文件
- 确认文件名与配置中指定的相同
- 检查工作流 JSON 格式是否有效

### 3. 节点参数匹配失败
**症状：** 参数未被注入到工作流中

**解决：**
- 检查工作流中节点的 `class_type`
- 确认节点 `inputs` 包含期望的参数
- 查看生成的工作流 JSON 进行调试

## 📚 相关文档

- [ComfyUI 官方消息传递文档](https://docs.comfy.org/zh-CN/development/comfyui-server/comms_messages)
- [ComfyUI 官方路由文档](https://docs.comfy.org/zh-CN/development/comfyui-server/comms_routes)
- [ComfyUI GitHub](https://github.com/comfyanonymous/ComfyUI)

## 🎓 实现细节

本系统完全遵循 ComfyUI 官方通信协议：

- ✅ 使用 `POST /prompt` 提交工作流
- ✅ 在请求中包含 `client_id` 标识
- ✅ 使用 `GET /history/{promptId}` 查询结果
- ✅ 支持进度监听和中断机制
- ✅ 完整的错误处理和日志记录

## 📝 使用示例

### 前端调用示例

```javascript
// 文生图
async function generateImage() {
  const response = await fetch('/api/comfyui/generate/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: '一个美丽的日落',
      configId: 'config-id-xxx',
      options: {
        steps: 20,
        cfg: 7.5
      }
    })
  });

  const result = await response.json();
  if (result.success) {
    console.log('生成的图片:', result.images);
  }
}

// 文生语音
async function generateVoice() {
  const response = await fetch('/api/comfyui/generate/voice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: '这是一段语音合成文本',
      configId: 'voice-config-id-xxx',
      options: {
        voice: 'nova',
        speed: 1.0
      }
    })
  });

  const result = await response.json();
  if (result.success) {
    console.log('生成的音频:', result.audios);
  }
}
```

### 后端调用示例

```javascript
const ComfyUIConfigManager = require('./src/utils/comfyUIConfigManager');

async function exampleUsage() {
  // 初始化管理器
  const manager = new ComfyUIConfigManager();
  await manager.initialize('http://127.0.0.1:8188');

  // 获取 API 配置
  const { ApiConfigDAO } = require('./src/db/apiConfig');
  const config = ApiConfigDAO.findByType('text2image')[0];

  // 执行文生图
  const result = await manager.generateImage(
    '一个美丽的日落',
    config,
    {
      steps: 20,
      cfg: 7.5,
      seed: 42
    }
  );

  if (result.success) {
    console.log('生成的图片:', result.images);
  }
}
```

