# 🎵 ComfyUI 音频生成完整指南

## 📋 系统架构

```
小说文本
   ↓
[音频类型分类]
   ├─ 角色语音 (voice)
   ├─ 背景音乐 (music)
   └─ 音效 (sound)
   ↓
[ComfyUI 工作流处理]
   ├─ TTS工作流 (文字→语音)
   ├─ MusicGen工作流 (文字→音乐)
   └─ AudioLDM工作流 (文字→音效)
   ↓
[输出管理]
   ├─ /public/audio/ 文件存储
   ├─ 数据库记录
   └─ 素材库集成
```

---

## 🛠️ ComfyUI 本地部署指南

### 第一步：安装 ComfyUI

```bash
# 克隆 ComfyUI
git clone https://github.com/comfyanonymous/ComfyUI
cd ComfyUI

# 安装依赖
pip install -r requirements.txt
```

### 第二步：安装音频节点包（关键）

进入 ComfyUI 的 `custom_nodes` 目录，安装以下节点：

```bash
cd ComfyUI/custom_nodes

# 1. TTS 节点（文字转语音）
git clone https://github.com/lepoczynski/ComfyUI-TTS.git

# 2. 音乐生成节点
git clone https://github.com/kijai/ComfyUI-KJNodes.git

# 3. Audio工具节点
git clone https://github.com/strimmlarn/ComfyUI-Audio.git

# 4. 音频处理节点（可选）
git clone https://github.com/evanjs/ComfyUI-openai-tts.git

cd ..
```

### 第三步：启动 ComfyUI API 服务

```bash
# 以 API 模式启动（Windows）
python main.py --listen 0.0.0.0 --port 8188

# 或使用启动脚本
# Windows: run_nvidia_gpu.bat 或 run_cpu.bat
# Linux/Mac: ./run.sh
```

### 第四步：验证 ComfyUI 运行

```bash
# 测试系统状态
curl http://localhost:8188/system_stats

# 应该返回类似：
# {"system": {"os": "win32", "python_version": "3.11"}}
```

---

## 📝 ComfyUI 工作流文件

### 1. 语音生成工作流 (voice_generation.json)

```json
{
  "1": {
    "class_type": "CheckpointLoaderSimple",
    "inputs": {
      "ckpt_name": "sd_xl_base_1.0.safetensors"
    }
  },
  "2": {
    "class_type": "CLIPTextEncode",
    "inputs": {
      "text": "voice prompt here",
      "clip": ["1", 1]
    }
  },
  "3": {
    "class_type": "TTSNode",
    "inputs": {
      "text": "voice prompt here",
      "voice_preset": "nova",
      "speed": 1.0,
      "language": "zh"
    }
  },
  "4": {
    "class_type": "VHSAudioCombine",
    "inputs": {
      "audio_1": ["3", 0]
    }
  },
  "5": {
    "class_type": "VHSAudioFileOutput",
    "inputs": {
      "format": "wav",
      "filename_prefix": "voice_output"
    },
    "is_changed": true
  }
}
```

### 2. 音乐生成工作流 (music_generation.json)

```json
{
  "1": {
    "class_type": "StableAudioCheckpointLoader",
    "inputs": {
      "ckpt_name": "stable-audio-2.1"
    }
  },
  "2": {
    "class_type": "StableAudioPromptEncode",
    "inputs": {
      "positive": "music prompt here",
      "negative": "silence, noise",
      "duration": 30
    }
  },
  "3": {
    "class_type": "StableAudioGenerate",
    "inputs": {
      "seed": 42,
      "steps": 50,
      "cfg": 7.5,
      "sampler": "euler",
      "model": ["1", 0],
      "encoded": ["2", 0]
    }
  },
  "4": {
    "class_type": "VHSAudioFileOutput",
    "inputs": {
      "format": "mp3",
      "filename_prefix": "music_output"
    },
    "is_changed": true
  }
}
```

### 3. 音效生成工作流 (sound_generation.json)

```json
{
  "1": {
    "class_type": "AudioLDMCheckpointLoader",
    "inputs": {
      "ckpt_name": "audioldm2"
    }
  },
  "2": {
    "class_type": "CLIPTextEncode",
    "inputs": {
      "text": "sound effect prompt here"
    }
  },
  "3": {
    "class_type": "AudioLDMSampler",
    "inputs": {
      "seed": 42,
      "steps": 50,
      "cfg": 7.5,
      "duration": 5,
      "model": ["1", 0],
      "conditioning": ["2", 0]
    }
  },
  "4": {
    "class_type": "VHSAudioFileOutput",
    "inputs": {
      "format": "wav",
      "filename_prefix": "sound_output"
    },
    "is_changed": true
  }
}
```

---

## ⚙️ API 配置数据结构

### 语音素材配置示例

```json
{
  "name": "ComfyUI 语音生成",
  "apiType": "text2audio",
  "audioCategory": "voice",
  "modelType": "ComfyUI",
  "endpoint": "http://127.0.0.1:8188/prompt",
  "extraConfig": {
    "workflow": "voice_generation.json",
    "voice_preset": "nova",
    "language": "zh",
    "speed": 1.0,
    "tts_node_id": "3",
    "output_node_id": "5"
  },
  "enabled": true
}
```

### 音乐素材配置示例

```json
{
  "name": "ComfyUI 音乐生成",
  "apiType": "text2audio",
  "audioCategory": "music",
  "modelType": "ComfyUI",
  "endpoint": "http://127.0.0.1:8188/prompt",
  "extraConfig": {
    "workflow": "music_generation.json",
    "default_duration": 30,
    "default_tempo": 120,
    "default_mood": "energetic",
    "music_gen_node_id": "3",
    "output_node_id": "4"
  },
  "enabled": true
}
```

### 音效素材配置示例

```json
{
  "name": "ComfyUI 音效生成",
  "apiType": "text2audio",
  "audioCategory": "sound",
  "modelType": "ComfyUI",
  "endpoint": "http://127.0.0.1:8188/prompt",
  "extraConfig": {
    "workflow": "sound_generation.json",
    "default_duration": 5,
    "default_quality": "high",
    "sound_gen_node_id": "3",
    "output_node_id": "4"
  },
  "enabled": true
}
```

---

## 🔄 后端 API 调用流程

### 请求流程图

```
POST /api/assets/:assetId/generate-audio
         ↓
   验证素材和配置
         ↓
   加载 ComfyUI 工作流
         ↓
   注入用户提示词
         ↓
   调用 /prompt 端点
         ↓
   轮询 /history/{promptId}
         ↓
   获取输出文件
         ↓
   保存到 /public/audio/
         ↓
   更新数据库
         ↓
   返回文件 URL
```

### 超时配置

```javascript
const AUDIO_GENERATION_TIMEOUT = {
  voice: 60000,    // 60秒 - TTS 比较快
  music: 120000,   // 120秒 - 音乐需要时间
  sound: 90000     // 90秒 - 音效中等时间
};

const POLL_INTERVAL = 2000;  // 2秒轮询一次
```

---

## 📊 ComfyUI 节点参考

### TTS 节点配置

| 参数 | 类型 | 范围 | 说明 |
|------|------|------|------|
| text | string | - | 要转换的文本 |
| voice_preset | enum | nova, onyx, alloy, echo, fable, shimmer | 声色选择 |
| speed | float | 0.5-2.0 | 语速 |
| language | string | zh, en, ja | 语言 |

### MusicGen 节点配置

| 参数 | 类型 | 范围 | 说明 |
|------|------|------|------|
| positive | string | - | 音乐描述 |
| duration | int | 5-300 | 时长（秒） |
| temperature | float | 0.1-2.0 | 创意度 |
| cfg | float | 1-20 | 文本遵循度 |
| sampler | enum | euler, dpmpp, ddim | 采样器 |

### AudioLDM 节点配置

| 参数 | 类型 | 范围 | 说明 |
|------|------|------|------|
| prompt | string | - | 音效描述 |
| duration | int | 1-30 | 时长（秒） |
| num_waveforms | int | 1-4 | 生成数量 |
| guidance_scale | float | 1-20 | 指导强度 |

---

## 🎯 前端配置界面设计

### 语音配置面板

```html
<div id="voice-audio-config" style="display: none;">
  <h4>💬 语音素材配置</h4>
  
  <div class="form-group">
    <label for="voicePreset">声色选择</label>
    <select id="voicePreset">
      <option value="nova">Nova - 柔和女声</option>
      <option value="onyx">Onyx - 低沉男声</option>
      <option value="alloy">Alloy - 通用男声</option>
      <option value="echo">Echo - 温暖男声</option>
      <option value="fable">Fable - 故事叙述</option>
      <option value="shimmer">Shimmer - 轻快女声</option>
    </select>
  </div>

  <div class="form-group">
    <label for="voiceSpeed">语速</label>
    <input type="range" id="voiceSpeed" min="0.5" max="2" step="0.1" value="1">
    <span id="voiceSpeedValue">1.0x</span>
  </div>

  <div class="form-group">
    <label for="voiceLanguage">语言</label>
    <select id="voiceLanguage">
      <option value="zh">中文</option>
      <option value="en">英文</option>
      <option value="ja">日文</option>
    </select>
  </div>

  <div class="form-group">
    <label for="characterReference">参考音频（可选）</label>
    <input type="file" id="characterReference" accept="audio/*">
    <small>用于语音克隆，帮助生成特定的人物音色</small>
  </div>
</div>
```

### 音乐配置面板

```html
<div id="music-audio-config" style="display: none;">
  <h4>🎼 音乐素材配置</h4>
  
  <div class="form-group">
    <label for="musicDuration">时长（秒）</label>
    <input type="number" id="musicDuration" value="30" min="5" max="300">
  </div>

  <div class="form-group">
    <label for="musicTempo">节奏 (BPM)</label>
    <input type="range" id="musicTempo" min="60" max="180" step="10" value="120">
    <span id="musicTempoValue">120 BPM</span>
  </div>

  <div class="form-group">
    <label for="musicMood">情感气质</label>
    <select id="musicMood">
      <option value="energetic">充满活力</option>
      <option value="calm">平静舒缓</option>
      <option value="dramatic">戏剧化</option>
      <option value="melancholic">忧郁伤感</option>
      <option value="uplifting">鼓舞人心</option>
      <option value="dark">黑暗神秘</option>
    </select>
  </div>

  <div class="form-group">
    <label for="musicGenre">音乐风格</label>
    <select id="musicGenre">
      <option value="orchestral">交响乐</option>
      <option value="electronic">电子音乐</option>
      <option value="acoustic">原声</option>
      <option value="jazz">爵士</option>
      <option value="folk">民族音乐</option>
    </select>
  </div>

  <div class="form-group">
    <label for="musicCfg">文本遵循度</label>
    <input type="range" id="musicCfg" min="1" max="20" step="0.5" value="7.5">
    <span id="musicCfgValue">7.5</span>
  </div>
</div>
```

### 音效配置面板

```html
<div id="sound-audio-config" style="display: none;">
  <h4>🔊 音效素材配置</h4>
  
  <div class="form-group">
    <label for="soundDuration">时长（秒）</label>
    <input type="number" id="soundDuration" value="5" min="1" max="30">
  </div>

  <div class="form-group">
    <label for="soundQuality">音效质量</label>
    <select id="soundQuality">
      <option value="low">普通质量</option>
      <option value="medium">中等质量</option>
      <option value="high">高清质量</option>
    </select>
  </div>

  <div class="form-group">
    <label for="soundCategory">音效分类</label>
    <select id="soundCategory">
      <option value="ambient">环境音</option>
      <option value="foley">脚步/动作音</option>
      <option value="impact">打击音</option>
      <option value="magical">魔法特效</option>
      <option value="nature">自然音</option>
      <option value="electronic">电子音效</option>
    </select>
  </div>

  <div class="form-group">
    <label for="soundIntensity">强度</label>
    <input type="range" id="soundIntensity" min="0.1" max="1" step="0.1" value="0.7">
    <span id="soundIntensityValue">0.7</span>
  </div>
</div>
```

---

## 🚀 推荐部署方案

### 硬件要求

```
GPU显存需求：
- 语音生成（TTS）: 2GB
- 音乐生成: 8GB（Stable Audio）
- 音效生成: 6GB（AudioLDM）

推荐配置：
- NVIDIA GPU: RTX 3060 12GB 或更高
- RAM: 32GB
- 存储: 1TB SSD（用于模型）
```

### 推荐顺序

1. **第一阶段**：部署语音生成
   - 最简单，显存需求少
   - 优先验证系统可行性

2. **第二阶段**：添加音乐生成
   - 下载 Stable Audio 模型
   - 配置音乐工作流

3. **第三阶段**：音效生成
   - 部署 AudioLDM
   - 完整音频系统

---

## 📂 文件结构

```
项目根目录/
├── comfyui_workflows/
│   ├── voice_generation.json
│   ├── music_generation.json
│   └── sound_generation.json
├── public/
│   ├── audio/              # 生成的音频文件
│   │   ├── voice/
│   │   ├── music/
│   │   └── sound/
│   └── api-config.html     # 配置界面
├── src/
│   └── utils/
│       └── aiService.js    # AI 服务
└── server-simple.js        # 后端服务
```

---

## 🔧 常见问题排查

### ComfyUI 连接失败

```bash
# 1. 检查 ComfyUI 是否运行
curl http://localhost:8188/system_stats

# 2. 检查防火墙
# Windows 防火墙检查

# 3. 尝试更改端口
python main.py --listen 0.0.0.0 --port 8189
```

### 模型加载失败

```bash
# 1. 检查模型路径
ls ComfyUI/models/checkpoints/

# 2. 重新下载模型
# 访问 https://huggingface.co 搜索模型

# 3. 清理缓存
rm -rf ComfyUI/models/__pycache__
```

### 内存不足

```bash
# 使用 CPU 生成（速度较慢但不占用显存）
set COMFYUI_DEVICE=cpu
python main.py

# 或者分批处理较长的音频
```

---

**版本**: 1.0  
**更新时间**: 2025-10-25  
**重点**: ComfyUI 本地音频生成完整方案
