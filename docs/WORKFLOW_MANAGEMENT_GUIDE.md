# ComfyUI 工作流管理系统使用指南

## 🎯 功能概述

系统现在支持完整的 ComfyUI 工作流管理功能，用户可以：

1. **📁 管理工作流**：创建、上传、查看、下载、删除工作流
2. **🎨 分类管理**：按 API 场景（文生图、文生语音、文生音乐等）分类
3. **🔄 动态加载**：根据选择的 API 场景自动加载对应工作流
4. **💾 独立存储**：工作流文件和元数据独立管理

---

## 📂 系统架构

### 文件结构

```
项目根目录/
├── comfyui_workflows/          # 工作流存储目录
│   ├── workflows.json          # 工作流元数据
│   ├── voice_generation.json   # 通用 TTS 工作流
│   ├── voice_generation_indextts.json  # IndexTTS 工作流
│   ├── music_generation.json   # 音乐生成工作流
│   └── sound_generation.json   # 音效生成工作流
│
├── public/
│   ├── api-config.html         # API 配置页面（已更新）
│   └── workflow-manager.html   # 工作流管理页面（新建）
│
├── src/
│   └── routes/
│       └── workflows.js        # 工作流管理路由（新建）
│
└── server-simple.js            # 服务器（已更新）
```

### 数据流程

```
用户选择 API 场景
         ↓
选择 ComfyUI 厂商
         ↓
自动加载该场景的工作流列表
         ↓
用户选择工作流
         ↓
保存到 API 配置的 extraConfig 中
         ↓
生成时自动加载对应的工作流文件
```

---

## 🚀 使用指南

### 1. 在 API 配置中使用工作流

#### 步骤 A：打开 API 配置页面

访问：`http://localhost:3002/api-config.html`

#### 步骤 B：创建 ComfyUI 配置

1. 点击 **"添加新API配置"** 按钮
2. 填写基本信息：
   - **配置名称**：例如 "ComfyUI IndexTTS"
   - **API使用场景**：选择 "文生语音" 🎤
   - **API类型（厂商）**：选择 "ComfyUI"

3. **工作流模板**会自动加载该场景的可用工作流：
   ```
   工作流模板 *  [📁 管理工作流]
   [请选择工作流                    ▼]
   ```

4. 从下拉框中选择工作流：
   - **通用 TTS 语音生成**
   - **IndexTTS 高质量中文语音**

5. 配置其他参数（可选）：
   - 正向提示词节点ID
   - 反向提示词节点ID
   - 默认采样步数等

6. 点击 **"保存配置"**

#### 步骤 C：配置示例

**文生语音配置（使用 IndexTTS）**：
```
配置名称：ComfyUI IndexTTS 中文语音
API使用场景：文生语音
API类型：ComfyUI
模型名称：comfyui-indextts
API端点：http://127.0.0.1:8188
工作流模板：voice_generation_indextts.json

额外配置（JSON）：
{
  "voice_preset": "teacher",
  "voice_speed": 1.0,
  "language": "zh"
}
```

---

### 2. 管理工作流

#### 打开工作流管理器

方式 1：在 API 配置页面点击 **"📁 管理工作流"** 按钮

方式 2：直接访问 `http://localhost:3002/workflow-manager.html`

#### 工作流管理器界面

```
┌─────────────────────────────────────────────────────┐
│  📁 ComfyUI 工作流管理        [⬆️ 上传] [➕ 创建]   │
├─────────────────────────────────────────────────────┤
│  [全部] [文生图] [图生图] [文生语音] [文生音乐] [文生音效]  │
├─────────────────────────────────────────────────────┤
│  ┌────────────────┐  ┌────────────────┐            │
│  │ 通用 TTS 语音   │  │ IndexTTS 中文  │            │
│  │ [文生语音]      │  │ [文生语音]      │            │
│  │ 使用通用节点...  │  │ 高质量中文...   │            │
│  │ 📅 2025-01-01  │  │ 📅 2025-01-01  │            │
│  │ [查看][下载][删除]│ [查看][下载][删除]│            │
│  └────────────────┘  └────────────────┘            │
└─────────────────────────────────────────────────────┘
```

#### 功能说明

- **查看**：查看工作流的 JSON 内容
- **下载**：下载工作流文件到本地
- **删除**：删除工作流（需确认）
- **上传**：上传自定义工作流文件
- **创建**：在线创建新工作流

---

### 3. 上传自定义工作流

#### 步骤 A：准备工作流文件

创建一个 JSON 文件，例如 `my_tts_workflow.json`：

```json
{
  "1": {
    "class_type": "IndexTTSLoader",
    "inputs": {
      "model": "index-tts"
    }
  },
  "2": {
    "class_type": "IndexTTSSampler",
    "inputs": {
      "tts_model": ["1", 0],
      "text": "[VOICE_PROMPT]",
      "speaker": "[VOICE_PRESET]",
      "speed": "[VOICE_SPEED]",
      "language": "[LANGUAGE]",
      "seed": "[SEED]"
    }
  },
  "3": {
    "class_type": "VHSAudioFileOutput",
    "inputs": {
      "format": "wav",
      "filename_prefix": "voice_[ASSET_ID]_[TIMESTAMP]",
      "audio": ["2", 0]
    }
  }
}
```

#### 步骤 B：上传流程

1. 在工作流管理器中点击 **"⬆️ 上传工作流"**
2. 选择分类：例如 "文生语音"
3. 输入工作流名称：例如 "我的自定义 TTS"
4. 输入描述（可选）：例如 "使用自定义参数的 TTS 工作流"
5. 点击上传区域选择文件或拖拽文件
6. 点击 **"上传"**

#### 步骤 C：验证上传

1. 切换到对应的分类标签页
2. 查看新上传的工作流卡片
3. 点击 **"查看"** 验证内容是否正确

---

### 4. 在线创建工作流

#### 步骤 A：打开创建对话框

1. 在工作流管理器中点击 **"➕ 创建工作流"**

#### 步骤 B：填写信息

```
工作流名称：我的SDXL工作流
选择分类：文生图
描述：使用 SDXL 生成高质量图片
工作流 JSON：
{
  "1": {
    "class_type": "CheckpointLoaderSimple",
    "inputs": {
      "ckpt_name": "sd_xl_base_1.0.safetensors"
    }
  },
  ...
}
```

#### 步骤 C：保存

1. 点击 **"创建"**
2. 系统会验证 JSON 格式
3. 创建成功后自动刷新列表

---

## 🛠️ API 接口说明

### 获取所有工作流

```http
GET /api/workflows
```

**响应示例**：
```json
[
  {
    "id": "voice_generation_default",
    "name": "通用 TTS 语音生成",
    "category": "text2voice",
    "description": "使用通用 TTSNode...",
    "filename": "voice_generation.json",
    "createdAt": "2025-01-01T00:00:00.000Z",
    "updatedAt": "2025-01-01T00:00:00.000Z"
  }
]
```

### 根据分类获取工作流

```http
GET /api/workflows/category/:category
```

**参数**：
- `category`: text2voice, text2music, text2sound, text2image, image2image

**示例**：
```http
GET /api/workflows/category/text2voice
```

### 获取单个工作流（包含内容）

```http
GET /api/workflows/:id
```

**响应示例**：
```json
{
  "id": "voice_generation_default",
  "name": "通用 TTS 语音生成",
  "category": "text2voice",
  "content": "{\"1\": {...}, \"2\": {...}}",
  ...
}
```

### 创建工作流

```http
POST /api/workflows
Content-Type: application/json

{
  "name": "我的工作流",
  "category": "text2voice",
  "description": "描述信息",
  "content": "{...}"
}
```

### 更新工作流

```http
PUT /api/workflows/:id
Content-Type: application/json

{
  "name": "新名称",
  "description": "新描述",
  "content": "{...}"
}
```

### 删除工作流

```http
DELETE /api/workflows/:id
```

---

## 📝 工作流模板规范

### 占位符说明

系统会自动替换以下占位符：

| 占位符 | 描述 | 示例值 |
|--------|------|--------|
| `[VOICE_PROMPT]` | 语音文本内容 | "这是一段测试文本" |
| `[VOICE_PRESET]` | 发音人选择 | "teacher", "gymnast" |
| `[VOICE_SPEED]` | 语速倍数 | 1.0, 1.2 |
| `[LANGUAGE]` | 语言 | "zh", "en" |
| `[SEED]` | 随机种子 | 123456 |
| `[ASSET_ID]` | 素材ID | "asset_001" |
| `[TIMESTAMP]` | 时间戳 | 1704067200000 |

### 文生语音工作流示例

```json
{
  "1": {
    "class_type": "IndexTTSLoader",
    "inputs": {
      "model": "index-tts"
    }
  },
  "2": {
    "class_type": "IndexTTSSampler",
    "inputs": {
      "tts_model": ["1", 0],
      "text": "[VOICE_PROMPT]",
      "speaker": "[VOICE_PRESET]",
      "speed": "[VOICE_SPEED]",
      "language": "[LANGUAGE]",
      "seed": "[SEED]"
    }
  },
  "3": {
    "class_type": "VHSAudioFileOutput",
    "inputs": {
      "format": "wav",
      "filename_prefix": "voice_[ASSET_ID]_[TIMESTAMP]",
      "audio": ["2", 0]
    }
  }
}
```

### 文生音乐工作流示例

```json
{
  "1": {
    "class_type": "StableAudioCheckpointLoader",
    "inputs": {
      "model": "stable-audio-2.1"
    }
  },
  "2": {
    "class_type": "StableAudioPromptEncode",
    "inputs": {
      "audio_model": ["1", 0],
      "positive": "[MUSIC_PROMPT]",
      "negative": "[NEGATIVE_PROMPT]",
      "duration": "[DURATION]",
      "temperature": "[TEMPERATURE]"
    }
  },
  "3": {
    "class_type": "StableAudioGenerate",
    "inputs": {
      "latent": ["2", 0],
      "seed": "[SEED]",
      "cfg": "[CFG]",
      "sampler": "dpmpp_2m"
    }
  },
  "4": {
    "class_type": "VHSAudioFileOutput",
    "inputs": {
      "format": "mp3",
      "filename_prefix": "music_[ASSET_ID]_[TIMESTAMP]",
      "audio": ["3", 0]
    }
  }
}
```

---

## ⚙️ 配置存储

### API 配置中的工作流信息

当保存 API 配置时，工作流信息会存储在 `extraConfig` 中：

```json
{
  "id": "config_123",
  "name": "ComfyUI IndexTTS",
  "apiType": "text2voice",
  "modelType": "ComfyUI",
  "modelName": "comfyui-indextts",
  "endpoint": "http://127.0.0.1:8188",
  "extraConfig": {
    "workflow": "voice_generation_indextts.json",
    "voice_preset": "teacher",
    "voice_speed": 1.0,
    "language": "zh"
  }
}
```

### 工作流元数据存储

`comfyui_workflows/workflows.json`：

```json
[
  {
    "id": "unique_id",
    "name": "工作流名称",
    "category": "text2voice",
    "description": "描述信息",
    "filename": "voice_generation.json",
    "createdAt": "2025-01-01T00:00:00.000Z",
    "updatedAt": "2025-01-01T00:00:00.000Z"
  }
]
```

---

## 🔍 故障排查

### 问题 1：工作流列表为空

**症状**：选择 ComfyUI 后工作流下拉框显示"暂无可用工作流"

**解决方案**：
1. 检查 `comfyui_workflows/workflows.json` 文件是否存在
2. 确认文件中有对应场景的工作流
3. 重启服务器：`node server-simple.js`

### 问题 2：工作流加载失败

**症状**：控制台显示"加载工作流失败"

**解决方案**：
1. 检查服务器是否正常运行
2. 打开浏览器开发者工具查看网络请求
3. 确认 `/api/workflows` 路由已正确注册

### 问题 3：上传工作流失败

**症状**：点击上传后没有反应或报错

**解决方案**：
1. 确认 JSON 格式正确（使用 JSONLint 验证）
2. 检查文件大小（不应超过 1MB）
3. 确保工作流目录有写权限

### 问题 4：工作流不生效

**症状**：保存配置后生成时仍使用默认工作流

**解决方案**：
1. 确认 API 配置中的 `extraConfig.workflow` 字段正确
2. 检查 `comfyUIAudioService.js` 中的 `getWorkflowFileName()` 方法
3. 查看生成时的控制台日志

---

## 📚 相关文档

- **ComfyUI 官方文档**：https://github.com/comfyanonymous/ComfyUI
- **IndexTTS 配置指南**：[INDEXTTS_SETUP.md](INDEXTTS_SETUP.md)
- **音频生成指南**：[comfyui_audio_guide.md](comfyui_audio_guide.md)

---

## 🎉 总结

现在系统支持完整的工作流管理功能：

✅ **独立的工作流管理界面**
✅ **按场景分类的工作流**
✅ **动态加载工作流列表**
✅ **上传和创建自定义工作流**
✅ **工作流查看、下载、删除**
✅ **与 API 配置无缝集成**

你可以：
1. 在 API 配置时选择工作流
2. 在工作流管理器中管理工作流
3. 上传自定义工作流
4. 根据需要创建新工作流

所有工作流都会自动根据 API 场景分类，方便管理和使用！🚀
