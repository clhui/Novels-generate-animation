# 🎤 Qwen TTS API 配置指南

基于阿里云最新的 **Qwen-TTS** 和 **Qwen3-TTS** 模型的文本转语音实现。

## 📋 概述

Qwen TTS 是阿里云推出的高质量文本转语音服务,支持:
- ✅ 中文、英文、中英混合输入
- ✅ 多种音色选择
- ✅ 流式和非流式输出
- ✅ 快速响应和高质量合成

## 🔑 模型选择

### Qwen-TTS (旧版本)
- **最长输入**: 512 Token
- **输入方式**: Token计费
- **适用场景**: 一般文本转语音

### Qwen3-TTS (推荐) ⭐
- **最长输入**: 600字符
- **输入方式**: 字符计费(更便宜)
- **特点**: 更快、成本更低
- **推荐使用**: qwen3-tts-flash

## 🎵 支持的音色

| 音色 | 语言 | 特点 |
|------|------|------|
| **Cherry** | 中文、英文 | 温暖、自然的女性声音 |
| **Liangliang** | 中文 | 青年男性,亲切自然 |
| **Siyue** | 中文 | 温柔女性,适合故事 |
| **Aiyue** | 中文 | 活泼女性,适合主播 |
| **Ruoxi** | 中文 | 沙哑女性,独特风格 |
| **Xiaokai** | 中文 | 年轻男性,轻快风格 |

支持更多音色,请参考[官方文档](https://help.aliyun.com/zh/model-studio/qwen-tts-api)。

## 🚀 集成步骤

### 1. 安装依赖

```bash
npm install dashscope  # Python SDK
npm install axios      # HTTP 请求
```

### 2. 获取 API Key

访问 [阿里云百炼平台](https://bailian.aliyuncs.com/) 获取 API Key。

### 3. 基础使用 (HTTP 方式)

```javascript
// 使用 axios 调用 Qwen3-TTS
const axios = require('axios');

async function synthesisText(text, voice = 'Cherry', language = 'Chinese') {
  try {
    const response = await axios.post(
      'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
      {
        model: 'qwen3-tts-flash',  // 推荐使用 qwen3-tts-flash
        input: {
          text: text,
          voice: voice,
          language_type: language
        }
      },
      {
        headers: {
          'Authorization': `Bearer ${process.env.DASHSCOPE_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    return response.data;
  } catch (error) {
    console.error('Qwen TTS 错误:', error);
    throw error;
  }
}

// 使用示例
async function example() {
  const result = await synthesisText(
    '这是一个文本转语音的示例',
    'Cherry',
    'Chinese'
  );
  
  console.log('音频 URL:', result.output.audio.url);
  console.log('字符消耗:', result.usage.characters);
}

example();
```

### 4. 流式输出 (实时处理)

```javascript
// 流式输出 - 适合需要实时播放的场景
async function synthesisTextStream(text, voice = 'Cherry') {
  const stream = await axios({
    method: 'POST',
    url: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
    headers: {
      'Authorization': `Bearer ${process.env.DASHSCOPE_API_KEY}`,
      'Content-Type': 'application/json',
      'X-DashScope-SSE': 'enable'  // 启用流式输出
    },
    data: {
      model: 'qwen3-tts-flash',
      input: {
        text: text,
        voice: voice,
        language_type: 'Chinese'
      }
    },
    responseType: 'stream'
  });

  return stream;
}
```

## 📝 API 参数详解

### 请求参数

| 参数 | 类型 | 必选 | 说明 |
|------|------|------|------|
| `model` | string | ✅ | 模型名称,推荐: `qwen3-tts-flash` |
| `text` | string | ✅ | 要合成的文本(最长600字符) |
| `voice` | string | ✅ | 音色名称,如 `Cherry` `Liangliang` |
| `language_type` | string | ❌ | 语言类型: Auto/Chinese/English/etc(默认Auto) |
| `stream` | boolean | ❌ | 是否流式输出(默认false) |

### 响应参数

```json
{
  "status_code": 200,
  "request_id": "xxx",
  "output": {
    "audio": {
      "url": "http://oss-url.wav",      // 音频URL (有效期24小时)
      "data": "base64_data",             // 流式输出的Base64数据
      "id": "audio_xxx",
      "expires_at": 1759229218
    }
  },
  "usage": {
    "characters": 195                    // Qwen3-TTS 的字符消耗数
  }
}
```

## 💰 计费说明

### Qwen3-TTS (推荐)
- 按字符计费
- 1个汉字 = 1个字符
- 1个英文字母 = 1个字符
- 更便宜,更适合大量使用

### 计费示例
- "你好世界" (4字符) = 4个字符费用
- "Hello World" (11字符) = 11个字符费用

## 🔌 项目集成

### 在 API 配置中添加 Qwen TTS

在 `public/api-config.html` 中添加模型选项:

```javascript
{
  "text2voice": {
    "QwenTTS": [
      {
        name: "Qwen3-TTS (Cherry女声)",
        value: "qwen3-tts-flash-cherry",
        voice: "Cherry",
        language: "Chinese"
      },
      {
        name: "Qwen3-TTS (Liangliang男声)",
        value: "qwen3-tts-flash-liangliang",
        voice: "Liangliang",
        language: "Chinese"
      }
    ]
  }
}
```

### 在后端调用

```javascript
// server-simple.js 中添加路由
app.post('/api/text-to-speech', async (req, res) => {
  const { text, voice = 'Cherry', language = 'Chinese' } = req.body;
  
  try {
    const response = await axios.post(
      'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
      {
        model: 'qwen3-tts-flash',
        input: {
          text,
          voice,
          language_type: language
        }
      },
      {
        headers: {
          'Authorization': `Bearer ${process.env.DASHSCOPE_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
```

## 🎯 使用场景

### 1. 小说朗读
```javascript
const novelText = "从前有座山，山里有个故事...";
const result = await synthesisText(
  novelText,
  'Siyue',      // 温柔女性声音
  'Chinese'
);
// 获取音频 URL，用于前端播放
```

### 2. 主播配音
```javascript
const scriptText = "各位观众大家好,欢迎收看今天的节目...";
const result = await synthesisText(
  scriptText,
  'Aiyue',      // 活泼女性声音
  'Chinese'
);
```

### 3. 多语言混合
```javascript
const mixedText = "Hello 世界,Welcome to 中国";
const result = await synthesisText(
  mixedText,
  'Cherry',
  'Auto'        // 自动识别语言
);
```

## ⚠️ 注意事项

### 1. 字符限制
- Qwen3-TTS: 最多600字符
- 超长文本需要分段处理

```javascript
// 分段处理长文本
function chunkText(text, maxChars = 600) {
  const chunks = [];
  let currentChunk = '';
  
  for (let char of text) {
    if (currentChunk.length >= maxChars) {
      chunks.push(currentChunk);
      currentChunk = char;
    } else {
      currentChunk += char;
    }
  }
  
  if (currentChunk) chunks.push(currentChunk);
  return chunks;
}

const chunks = chunkText(longText);
const audioUrls = await Promise.all(
  chunks.map(chunk => synthesisText(chunk))
);
```

### 2. 音频 URL 有效期
- URL 有效期为 24 小时
- 需要及时下载或保存音频

### 3. 语言指定的重要性
- 指定具体语言比 Auto 有更好效果
- 中文文本应指定 'Chinese'
- 英文文本应指定 'English'

## 🧪 测试示例

```javascript
// 完整的测试脚本
async function testQwenTTS() {
  const testTexts = [
    { text: "你好,世界", voice: "Cherry", language: "Chinese" },
    { text: "这是一个简短的文本测试", voice: "Liangliang", language: "Chinese" },
    { text: "Hello World", voice: "Cherry", language: "English" }
  ];

  for (let test of testTexts) {
    try {
      console.log(`测试: ${test.text}`);
      const result = await synthesisText(
        test.text,
        test.voice,
        test.language
      );
      console.log('✅ 成功');
      console.log('音频 URL:', result.output.audio.url);
      console.log('字符消耗:', result.usage.characters);
      console.log('---');
    } catch (error) {
      console.log('❌ 失败:', error.message);
    }
  }
}

testQwenTTS();
```

## 🔗 相关资源

- 📚 [官方 API 文档](https://help.aliyun.com/zh/model-studio/qwen-tts-api)
- 💳 [阿里云百炼平台](https://bailian.aliyuncs.com/)
- 📖 [DashScope SDK 文档](https://github.com/aliyun/dashscope-sdk)
- 🎵 [音频播放指南](../docs/audio-playback-guide.md)

## ❓ 常见问题

### Q: Qwen-TTS 和 Qwen3-TTS 有什么区别?
A: Qwen3-TTS 更新、更快、更便宜,**推荐使用 Qwen3-TTS**。

### Q: 如何处理超长文本?
A: 使用提供的 `chunkText()` 函数分段,然后并行调用 API。

### Q: 音频 URL 过期了怎么办?
A: 需要重新调用 API 获取新的 URL,或在有效期内下载音频保存。

### Q: 支持哪些语言?
A: 支持中文、英文、德语、意大利语、葡萄牙语、西班牙语、日语、韩语、法语、俄语。

### Q: 如何选择音色?
A: 根据场景选择:
- 故事朗读 → Siyue (温柔)
- 主播配音 → Aiyue (活泼)
- 通用 → Cherry (温暖自然)

## 📊 成本估算

假设每天生成 10,000 字符的语音:

```
Qwen3-TTS: 10,000 字符 × 单价 = 日成本
示例: 按当前价格约 0.04元/千字符
      10,000 字符 = 0.4元/天
      = 12元/月 (按30天计)
```

相比 IndexTTS 等其他方案,**成本较低,质量稳定**。

---

**最后更新**: 2025-10-26  
**模型版本**: Qwen3-TTS (推荐)  
**文档状态**: 完整
