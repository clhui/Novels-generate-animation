# 🎵 文生语音、文生音乐、文生音效 API 场景集成

## 📋 已完成

### ✅ 前端配置界面更新

在 `public/api-config.html` 中已添加：

#### 1. **三个新的 API 场景选项**
```html
<option value="text2voice">文生语音</option>
<option value="text2music">文生音乐</option>
<option value="text2sound">文生音效</option>
```

#### 2. **场景说明（apiTypeInfo）**

每个场景都有对应的描述：
- 🎤 **文生语音** - 即时处理（10-30秒）
- 🎵 **文生音乐** - 异步处理（30-120秒）
- 🔊 **文生音效** - 异步处理（20-60秒）

#### 3. **模型支持列表（modelNames）**

| 场景 | 厂商 | 支持模型 |
|------|------|--------|
| **text2voice** | 阿里云 | cosyvoice-v1, cosyvoice-premium |
| | OpenAI | tts-1, tts-1-hd |
| | ComfyUI | comfyui-tts-nova, comfyui-tts-onyx, comfyui-tts-alloy |
| **text2music** | ComfyUI | comfyui-stable-audio |
| **text2sound** | ComfyUI | comfyui-audioldm |

---

## 🔧 后端实现指南（待完成）

### 步骤 1：添加验证配置端点

在 `server-simple.js` 中的 `/api/validate-config` 路由添加：

```javascript
// 在验证配置的 switch 语句中添加
case 'text2voice':
case 'text2music':
case 'text2sound':
    // 音频 API 验证逻辑
    if (config.modelType === 'ComfyUI') {
        // 测试 ComfyUI 连接
        const comfyUrl = config.endpoint.replace('/prompt', '');
        const systemResponse = await axios.get(`${comfyUrl}/system_stats`, { timeout: 10000 });
        
        if (systemResponse.data && systemResponse.data.system) {
            isValid = true;
            message = `✅ ComfyUI 连接成功`;
        }
    } else if (config.modelType === 'OpenAI' && config.apiType === 'text2voice') {
        // OpenAI TTS 验证
        const ttsResponse = await axios.post(config.endpoint, {
            model: config.modelName,
            input: '测试语音生成',
            voice: 'nova'
        }, {
            headers: { 'Authorization': `Bearer ${config.apiKey}` },
            timeout: 30000,
            responseType: 'arraybuffer'
        });
        
        if (ttsResponse.data && ttsResponse.data.length > 0) {
            isValid = true;
            message = `✅ OpenAI TTS 验证成功`;
        }
    } else if (config.modelType === '阿里云' && config.apiType === 'text2voice') {
        // 阿里云 CosyVoice 验证
        const cosyResponse = await axios.post(config.endpoint, {
            model: config.modelName,
            input: {
                text: '测试语音生成'
            },
            parameters: {}
        }, {
            headers: { 'Authorization': `Bearer ${config.apiKey}` },
            timeout: 30000
        });
        
        if (cosyResponse.data && cosyResponse.data.output) {
            isValid = true;
            message = `✅ 阿里云 CosyVoice 验证成功`;
        }
    }
    break;
```

### 步骤 2：添加生成音频路由

```javascript
// 生成语音/音乐/音效
app.post('/api/assets/:assetId/generate-audio', async (req, res) => {
    res.set('Content-Type', 'application/json; charset=utf-8');
    
    try {
        const { assetId } = req.params;
        const { category, prompt, configId, duration, temperature } = req.body;
        
        console.log(`\n========== 生成音频 =========`);
        console.log(`素材: ${assetId}, 类型: ${category}`);
        
        // 获取 API 配置
        const config = ApiConfigDAO.findById(configId);
        if (!config || !config.enabled) {
            throw new Error('配置不存在或已禁用');
        }
        
        // 调用音频生成服务
        const ComfyUIAudioService = require('./src/utils/comfyUIAudioService');
        const result = await ComfyUIAudioService.generateAudio(
            prompt,
            category === 'voice' ? 'voice' : category === 'music' ? 'music' : 'sound',
            config,
            { assetId, duration, temperature }
        );
        
        // 保存文件和更新数据库
        const asset = AssetDAO.findById(assetId);
        asset.file_path = result.filepath;
        asset.updated_at = new Date();
        AssetDAO.update(assetId, asset);
        
        console.log(`✅ 音频生成成功`);
        console.log(`========== 完成 =========\n`);
        
        res.json({
            success: true,
            message: '音频生成成功',
            filepath: result.filepath,
            filename: result.filename
        });
        
    } catch (error) {
        console.error(`❌ 音频生成失败:`, error.message);
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});
```

### 步骤 3：更新素材生成接口

在现有的素材生成逻辑中支持音频：

```javascript
// 在素材生成时根据类型选择生成方式
const generateAssetMedia = async (asset, config) => {
    const { prompt, category } = asset;
    const apiType = config.apiType;
    
    if (['voice', 'music', 'sound'].includes(category)) {
        // 音频生成
        return await ComfyUIAudioService.generateAudio(
            prompt,
            category,
            config,
            { assetId: asset.id }
        );
    } else {
        // 图像生成
        return await generateImageMedia(asset, config);
    }
};
```

---

## 📱 前端调用示例

### 生成语音素材

```javascript
// 获取可用的文生语音配置
fetch('/api/models/text2voice')
    .then(res => res.json())
    .then(configs => {
        // 选择一个配置
        const config = configs[0];
        
        // 生成语音
        return fetch(`/api/assets/${assetId}/generate-audio`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                category: 'voice',
                prompt: '为小红生成温柔的女性语音',
                configId: config.id,
                temperature: 0.7
            })
        });
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            console.log('✅ 语音生成成功:', data.filepath);
        }
    });
```

### 生成音乐素材

```javascript
fetch(`/api/assets/${assetId}/generate-audio`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
        category: 'music',
        prompt: '古镇夜景的舒缓背景音乐，中国风格，平静温暖',
        configId: musicConfigId,
        duration: 30,
        temperature: 0.7
    })
})
```

### 生成音效素材

```javascript
fetch(`/api/assets/${assetId}/generate-audio`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
        category: 'sound',
        prompt: '古镇的清晨，鸟鸣声，远处的风铃声',
        configId: soundConfigId,
        duration: 5,
        temperature: 0.7
    })
})
```

---

## 🎯 工作流程

### 用户操作流程

```
API 配置页面
    ↓
选择 API 场景（文生语音/文生音乐/文生音效）
    ↓
选择 API 厂商（阿里云/OpenAI/ComfyUI）
    ↓
选择模型（tts-1/cosyvoice-v1/comfyui-stable-audio 等）
    ↓
输入 API Key 和端点
    ↓
点击验证按钮 → 验证成功 ✅
    ↓
素材管理页面
    ↓
点击素材上的"生成音频"按钮
    ↓
选择已配置的 API
    ↓
点击"开始生成"
    ↓
后端调用音频 API
    ↓
轮询等待结果（10-120秒）
    ↓
生成完成，保存文件
    ↓
素材库显示音频预览 ✅
```

---

## 🔐 API 端点配置

### 阿里云

```json
{
  "apiType": "text2voice",
  "endpoint": "https://dashscope.aliyuncs.com/api/v1/services/aigc/speech-generation/generation",
  "modelName": "cosyvoice-v1"
}
```

### OpenAI

```json
{
  "apiType": "text2voice",
  "endpoint": "https://api.openai.com/v1/audio/speech",
  "modelName": "tts-1"
}
```

### ComfyUI

```json
{
  "apiType": "text2voice|text2music|text2sound",
  "endpoint": "http://127.0.0.1:8188/prompt",
  "modelName": "comfyui-tts-nova|comfyui-stable-audio|comfyui-audioldm"
}
```

---

## 📊 参数对照

### 文生语音参数

| 参数 | 类型 | 说明 | 默认值 |
|------|------|------|--------|
| prompt | string | 提示词（人物描述） | - |
| voice_preset | enum | 声色 | nova |
| language | string | 语言 | zh |
| speed | float | 语速 | 1.0 |

### 文生音乐参数

| 参数 | 类型 | 说明 | 默认值 |
|------|------|------|--------|
| prompt | string | 音乐描述 | - |
| duration | int | 时长（秒） | 30 |
| temperature | float | 创意度 | 0.7 |
| cfg | float | 文本遵循度 | 7.5 |

### 文生音效参数

| 参数 | 类型 | 说明 | 默认值 |
|------|------|------|--------|
| prompt | string | 音效描述 | - |
| duration | int | 时长（秒） | 5 |
| temperature | float | 创意度 | 0.7 |
| cfg | float | 指导强度 | 7.5 |

---

## ✅ 检查清单

- [x] 前端 API 场景配置（已完成）
- [x] 模型列表定义（已完成）
- [ ] 后端验证端点（待实现）
- [ ] 后端生成路由（待实现）
- [ ] 前端生成按钮和模态框（待实现）
- [ ] 数据库字段更新（待检查）
- [ ] 测试和集成（待进行）

---

## 📚 相关文件

- `public/api-config.html` - API 配置界面（已更新）
- `COMFYUI_QUICK_START.md` - ComfyUI 快速启动指南
- `comfyui_audio_guide.md` - 详细的音频集成指南
- `src/utils/comfyUIAudioService.js` - ComfyUI 音频服务
- `server-simple.js` - 后端主文件（待更新）

---

**最后更新**：2025-10-25  
**状态**：前端部分已完成，后端待实现
