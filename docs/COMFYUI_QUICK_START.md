# 🎵 ComfyUI 音频生成快速启动指南

> 你有 GPU，所以采用本地 ComfyUI 方案 ✅

## 📋 已创建的核心文件

### 1. **指南和文档**
```
comfyui_audio_guide.md  - 详细的部署和集成指南（必读！）
```

### 2. **工作流模板**
```
comfyui_workflows/
├── voice_generation.json   - 文字转语音工作流
├── music_generation.json   - 背景音乐生成工作流
└── sound_generation.json   - 音效生成工作流
```

### 3. **后端服务**
```
src/utils/comfyUIAudioService.js  - ComfyUI 音频服务（已完成✅）
src/utils/aiService.js             - 主 AI 服务（已重建✅）
```

---

## 🚀 快速启动流程（5分钟）

### 第一步：部署 ComfyUI（仅需一次）

```bash
# 1. 克隆 ComfyUI
git clone https://github.com/comfyanonymous/ComfyUI
cd ComfyUI

# 2. 安装依赖
pip install -r requirements.txt

# 3. 进入 custom_nodes 目录
cd custom_nodes

# 4. 安装音频节点（选择需要的）
# 语音生成
git clone https://github.com/lepoczynski/ComfyUI-TTS.git

# 音乐生成
git clone https://github.com/kijai/ComfyUI-KJNodes.git

# 音效生成（如果需要）
git clone https://github.com/strimmlarn/ComfyUI-Audio.git

# 5. 返回根目录启动 ComfyUI
cd ..
python main.py --listen 0.0.0.0 --port 8188
```

### 第二步：验证 ComfyUI 运行

```bash
# 在另一个终端执行
curl http://localhost:8188/system_stats

# 应该返回：
# {"system": {"os": "...", "python_version": "..."}}
```

### 第三步：配置 API（在应用中）

在 **API配置页面** 添加三个配置：

#### 配置1：语音生成
```
名称：ComfyUI 语音生成
API类型：text2audio
声色：Nova（柔和女声）
语言：中文
端点：http://127.0.0.1:8188/prompt
```

#### 配置2：音乐生成
```
名称：ComfyUI 音乐生成
API类型：text2audio
时长：30 秒
创意度：0.7
端点：http://127.0.0.1:8188/prompt
```

#### 配置3：音效生成
```
名称：ComfyUI 音效生成
API类型：text2audio
时长：5 秒
端点：http://127.0.0.1:8188/prompt
```

---

## 📝 配置示例

### 语音素材配置（JSON）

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
    "voice_speed": 1.0,
    "language": "zh"
  },
  "enabled": true
}
```

### 音乐素材配置（JSON）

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
    "temperature": 0.7,
    "cfg": 7.5
  },
  "enabled": true
}
```

---

## 🎯 工作流程示例

### 生成角色语音

```
素材库中的"小红"角色
         ↓
点击"生成音频"
         ↓
选择"ComfyUI 语音生成"
         ↓
选择声色"Nova"（柔和女声）
         ↓
点击"开始生成"
         ↓
后端加载 voice_generation.json
         ↓
注入提示词到工作流
         ↓
发送到 ComfyUI /prompt 端点
         ↓
轮询等待结果（~10-30秒）
         ↓
获取输出文件
         ↓
保存到 public/audio/ 目录
         ↓
更新数据库
         ↓
素材库显示音频预览 ✅
```

---

## 🔧 API 调用流程

### 后端调用示例

```javascript
// 在 server-simple.js 中
const ComfyUIAudioService = require('./src/utils/comfyUIAudioService');

// 生成语音
const result = await ComfyUIAudioService.generateAudio(
  prompt,        // 提示词
  'voice',       // 分类
  voiceConfig,   // API配置
  {
    assetId: 'asset_123',
    duration: 10
  }
);

// 返回
{
  success: true,
  filepath: 'http://127.0.0.1:8188/view?filename=voice_...',
  filename: 'voice_asset_123_1234567890.wav',
  category: 'voice'
}
```

---

## ⚙️ 参数对照表

### 语音参数

| 参数 | 范围 | 说明 | 默认值 |
|------|------|------|--------|
| voice_preset | nova, onyx, alloy... | 声色选择 | nova |
| voice_speed | 0.5-2.0 | 语速倍数 | 1.0 |
| language | zh, en, ja | 语言 | zh |

### 音乐参数

| 参数 | 范围 | 说明 | 默认值 |
|------|------|------|--------|
| duration | 5-300 | 音乐长度（秒） | 30 |
| temperature | 0.1-2.0 | 创意度 | 0.7 |
| cfg | 1-20 | 文本遵循度 | 7.5 |

### 音效参数

| 参数 | 范围 | 说明 | 默认值 |
|------|------|------|--------|
| duration | 1-30 | 音效长度（秒） | 5 |
| cfg | 1-20 | 指导强度 | 7.5 |

---

## 🐛 常见问题排查

### ❌ 问题1：找不到工作流文件

```
错误：工作流文件不存在: ../comfyui_workflows/voice_generation.json
```

**解决**：检查工作流文件是否在以下位置：
```
comfyui_workflows/
├── voice_generation.json
├── music_generation.json
└── sound_generation.json
```

### ❌ 问题2：连接到 ComfyUI 失败

```
错误：Connect ECONNREFUSED 127.0.0.1:8188
```

**解决**：确保 ComfyUI 正在运行
```bash
# 检查服务是否运行
curl http://localhost:8188/system_stats

# 如果失败，启动 ComfyUI
cd ComfyUI
python main.py --listen 0.0.0.0 --port 8188
```

### ❌ 问题3：超时错误

```
错误：音频生成超时（超过300秒）
```

**解决**：
1. 检查 ComfyUI 日志
2. 确保 GPU 有足够显存
3. 减少音乐时长或降低采样步数

### ❌ 问题4：显存不足

```
CUDA out of memory
```

**解决**：
- 使用 CPU 模式（速度较慢）
  ```bash
  set COMFYUI_DEVICE=cpu
  python main.py
  ```
- 或分批生成较短的音频

---

## 📱 前端集成（待实现）

### 在 API 配置页面添加

```html
<div class="api-type-tabs">
  <button class="tab-btn" onclick="switchTab('audio')">🎵 音乐音效</button>
</div>

<!-- ComfyUI 配置面板 -->
<div id="comfyui-audio-config">
  <input type="text" placeholder="http://127.0.0.1:8188" id="comfyuiEndpoint">
  <select id="audioType">
    <option value="voice">语音生成</option>
    <option value="music">音乐生成</option>
    <option value="sound">音效生成</option>
  </select>
  <button onclick="testComfyUIConnection()">🧪 测试连接</button>
</div>
```

### 在素材卡片添加

```html
<button onclick="generateAudio(assetId)" class="btn-generate">
  🎵 生成音频
</button>
```

---

## ✅ 检查清单

- [ ] ComfyUI 已下载并安装
- [ ] 音频节点包已安装（TTS/MusicGen/AudioLDM）
- [ ] ComfyUI 服务正在运行（http://127.0.0.1:8188）
- [ ] 工作流文件在 `comfyui_workflows/` 目录
- [ ] API 配置已添加（3个配置）
- [ ] 后端服务已重启
- [ ] ComfyUIAudioService 模块已加载
- [ ] aiService.js 已重建

---

## 📞 需要帮助？

查看详细文档：**comfyui_audio_guide.md**

本指南最后更新：2025-10-25
