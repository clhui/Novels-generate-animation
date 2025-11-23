# ComfyUI IndexTTS 配置指南

## 概述

IndexTTS 是一个高质量、快速的中文文字转语音模型，支持多种发音人和说话风格。本指南将指导你在 ComfyUI 中安装和配置 IndexTTS。

## 系统要求

- ComfyUI 已正确安装
- Python 3.8+
- 足够的磁盘空间（模型约 1-2GB）
- GPU：NVIDIA（可选，但推荐使用 CUDA 加速）

## 安装步骤

### 1. 安装 IndexTTS 节点包

在你的 ComfyUI 目录下，进入 `custom_nodes` 文件夹：

```bash
cd ComfyUI/custom_nodes
git clone https://github.com/YOUR-REPO/ComfyUI-IndexTTS.git
cd ComfyUI-IndexTTS
pip install -r requirements.txt
```

### 2. 下载模型文件

IndexTTS 模型需要单独下载。模型文件通常位于 ComfyUI 的模型目录中：

```bash
# 创建模型目录（如果不存在）
mkdir -p ../../models/tts

# 下载模型（或手动复制到上述目录）
# 模型文件通常命名为 index_tts.pth 或类似名称
```

### 3. 重启 ComfyUI

```bash
# 回到 ComfyUI 根目录
cd ../..
python main.py --listen 0.0.0.0 --port 8188
```

## 在系统中配置 IndexTTS

### 前端配置（api-config.html）

已经在系统中添加了 IndexTTS 支持：

1. 打开 API 配置页面
2. 点击"🎤 文生语音"选项卡
3. 点击"添加新API配置"按钮
4. 填写以下信息：

```
配置名称：ComfyUI IndexTTS
API使用场景：文生语音
API类型（厂商）：ComfyUI
模型名称：comfyui-indextts  ← 这是关键！
API端点：http://127.0.0.1:8188  （或你的 ComfyUI 地址）
API Key：（可留空，ComfyUI 本地部署不需要）
```

### 模型参数配置

在创建配置时，可以在"额外配置"中添加 JSON 参数：

```json
{
  "voice_preset": "gymnast",
  "voice_speed": 1.0,
  "language": "zh"
}
```

#### 可用参数

| 参数 | 默认值 | 描述 |
|------|-------|------|
| `voice_preset` | `gymnast` | 发音人选择。可选值：<br>- `gymnast`：男性，标准发音<br>- `soldier`：男性，严肃语调<br>- `student`：女性，年轻语调<br>- `teacher`：女性，温和语调 |
| `voice_speed` | `1.0` | 语速倍数，范围 0.5-2.0 |
| `language` | `zh` | 语言选择，支持：<br>- `zh`：中文<br>- `en`：英文<br>- `auto`：自动检测 |

### 后端支持

系统已自动识别 IndexTTS 模型并加载对应的工作流：

- **工作流文件**：`comfyui_workflows/voice_generation_indextts.json`
- **节点类型**：使用专用的 `IndexTTSLoader` 和 `IndexTTSSampler` 节点
- **自动参数注入**：系统会根据配置自动注入提示词和参数

## 使用示例

### 1. 创建 API 配置

在 API 配置页面中创建一个 IndexTTS 配置：

```
名称：IndexTTS-高质量语音
场景：文生语音
厂商：ComfyUI
模型：comfyui-indextts
端点：http://127.0.0.1:8188
额外配置：{
  "voice_preset": "teacher",
  "voice_speed": 1.2,
  "language": "zh"
}
```

### 2. 在素材中使用

当你需要为素材生成语音时：

1. 在素材卡片上点击"生成音频"按钮
2. 选择 IndexTTS 配置
3. 输入文字提示词
4. 系统自动调用 ComfyUI 生成语音

### 3. 调用示例（后端代码）

```javascript
const ComfyUIAudioService = require('./src/utils/comfyUIAudioService');

const config = {
  name: 'IndexTTS-高质量语音',
  modelName: 'comfyui-indextts',
  endpoint: 'http://127.0.0.1:8188',
  extraConfig: {
    voice_preset: 'teacher',
    voice_speed: 1.0,
    language: 'zh'
  }
};

const result = await ComfyUIAudioService.generateAudio(
  '这是一段示例文本',
  'voice',
  config,
  { assetId: 'asset_001' }
);

console.log('生成的语音文件：', result.filename);
```

## 工作流详解

IndexTTS 使用的工作流包含以下节点：

### 工作流文件：`voice_generation_indextts.json`

```json
{
  "1": {
    "class_type": "IndexTTSLoader",
    "inputs": {
      "model": "index-tts"  // 加载 IndexTTS 模型
    }
  },
  "2": {
    "class_type": "IndexTTSSampler",
    "inputs": {
      "tts_model": ["1", 0],      // 使用加载的模型
      "text": "[VOICE_PROMPT]",     // 输入文本
      "speaker": "[VOICE_PRESET]", // 发音人选择
      "speed": "[VOICE_SPEED]",    // 语速
      "language": "[LANGUAGE]",    // 语言
      "seed": "[SEED]"             // 随机种子（可选）
    }
  },
  "3": {
    "class_type": "VHSAudioFileOutput",
    "inputs": {
      "format": "wav",
      "filename_prefix": "voice_[ASSET_ID]_[TIMESTAMP]",
      "audio": ["2", 0]  // 输入来自采样器的音频
    }
  }
}
```

## 故障排除

### 问题 1：找不到 IndexTTS 模型

**症状**：生成时报错"找不到 IndexTTSLoader"

**解决方案**：
- 确保已正确安装 IndexTTS 节点包
- 检查 ComfyUI 已正确识别自定义节点
- 查看 ComfyUI 的控制台输出

### 问题 2：生成语音质量不佳

**症状**：生成的语音听起来不清晰或有杂音

**解决方案**：
- 尝试调整 `voice_speed` 参数（建议 0.8-1.2）
- 更换 `voice_preset`（试试其他发音人）
- 检查输入文本是否包含特殊字符

### 问题 3：生成速度慢

**症状**：语音生成需要很长时间

**解决方案**：
- 确认 GPU 是否被正确使用（查看 NVIDIA GPU 占用）
- 尝试减少并发请求数
- 检查是否有其他任务占用 GPU

### 问题 4：模型文件不存在

**症状**：报错"模型文件不找"

**解决方案**：
- 确保模型文件已正确放在 ComfyUI 的 models 目录
- 检查文件路径和权限
- 尝试手动重新下载模型文件

## 常见发音人对比

| 发音人 | 性别 | 风格 | 适用场景 |
|--------|------|------|---------|
| gymnast | 男 | 标准、清晰 | 通用、新闻播报 |
| soldier | 男 | 严肃、有力 | 广告、动作场景 |
| student | 女 | 年轻、活泼 | 教育、轻松内容 |
| teacher | 女 | 温和、专业 | 讲座、故事叙述 |

## 高级用法

### 自定义工作流

如果需要修改 IndexTTS 的工作流，可以编辑 `comfyui_workflows/voice_generation_indextts.json` 文件，添加更多节点或修改参数。

### 批量生成

系统支持为多个素材批量生成语音。在后端可以调用：

```javascript
const assets = [/* 素材数组 */];

for (const asset of assets) {
  const result = await ComfyUIAudioService.generateAudio(
    asset.prompt,
    'voice',
    config,
    { assetId: asset.id }
  );
}
```

## 性能优化建议

1. **使用 GPU 加速**：确保 CUDA 环境配置正确
2. **合理设置超时时间**：生成通常需要 10-30 秒
3. **避免并发过多**：建议同时生成的任务不超过 3 个
4. **定期检查磁盘空间**：生成的音频文件会占用空间

## 相关文件

- 前端配置：`public/api-config.html`
- 后端服务：`src/utils/comfyUIAudioService.js`
- IndexTTS 工作流：`comfyui_workflows/voice_generation_indextts.json`
- 通用语音工作流：`comfyui_workflows/voice_generation.json`

## 更多资源

- [ComfyUI 官方文档](https://github.com/comfyanonymous/ComfyUI)
- IndexTTS 项目文档（安装后查看）
- 系统其他音频生成指南：`comfyui_audio_guide.md`

## 支持

如遇到问题，请查看：
1. ComfyUI 控制台输出
2. 本指南的故障排除部分
3. IndexTTS 官方文档
4. 项目的 Issue 记录
