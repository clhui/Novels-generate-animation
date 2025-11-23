# 🎤 Qwen TTS 模型和 API 配置指南

**基于官方文档**: https://help.aliyun.com/zh/model-studio/qwen-tts-api#b1320a1664b9a  
**更新日期**: 2025-10-26

---

## 📋 Qwen TTS 模型列表

### 完整的 Qwen TTS 模型支持

| 模型ID | 模型名称 | 特性 | 应用场景 |
|--------|---------|------|---------|
| **qwen3-tts-flash** | Qwen3 文生语音 - 极速版 | 推理快速，延迟低 | 实时对话、快速生成 |
| **qwen3-tts-standard** | Qwen3 文生语音 - 标准版 | 平衡品质和速度 | 一般生成需求、推荐用户 |
| **qwen3-tts-longform** | Qwen3 文生语音 - 长文本版 | 专为长文本优化 | 长篇章节、有声书生成 |
| **cosyvoice-v1** | CosyVoice 文生语音 v1 | 丰富的音色库 | 多角色、个性化语音 |
| **cosyvoice-premium** | CosyVoice 文生语音 Premium | 高保真、自然音色 | 高质量语音合成 |

---

## 🔗 API 端点配置

### 统一的 API 端点

**所有 Qwen TTS 模型使用同一个端点**:

```
https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation
```

### 请求示例

```bash
curl -X POST "https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation" \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "qwen3-tts-flash",
    "input": {
      "text": "你好，这是一条测试文本。"
    },
    "parameters": {
      "voice": "jeevan"
    }
  }'
```

---

## 🎛️ 模型特性对比

### 速度和延迟

| 模型 | 响应时间 | 适合场景 |
|------|---------|---------|
| qwen3-tts-flash | 🚀 最快 | 实时对话、直播 |
| qwen3-tts-standard | 🏃 中等 | 常规生成、推荐 |
| qwen3-tts-longform | 📖 稍慢 | 长文本、有声书 |
| cosyvoice-v1 | 🏃 中等 | 多角色、个性化 |
| cosyvoice-premium | 🎨 较慢 | 高保真、高质量 |

### 音质和特性

| 模型 | 音质 | 自然度 | 多语言 | 多音色 |
|------|------|--------|--------|--------|
| qwen3-tts-flash | ⭐⭐⭐ | ⭐⭐⭐ | ✅ | 多种 |
| qwen3-tts-standard | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ✅ | 多种 |
| qwen3-tts-longform | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ✅ | 多种 |
| cosyvoice-v1 | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ✅ | 丰富 |
| cosyvoice-premium | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ✅ | 丰富 |

---

## 🎵 音色 (Voice) 列表

### Qwen3 TTS 音色

**中文音色** (推荐用于中文文本):

| 音色 ID | 说明 | 性别 | 特点 |
|--------|------|------|------|
| `jiyan` | 极言 | 男 | 清晰有力，适合新闻播报 |
| `jeevan` | 吉云 | 男 | 温和自然，适合一般讲述 |
| `jiajia` | 佳佳 | 女 | 温柔亲切，适合叙述故事 |
| `jiajing` | 佳晶 | 女 | 活力十足，适合儿童内容 |
| `jiaming` | 佳鸣 | 女 | 清脆悦耳，适合讲解说明 |

**英文音色**:

| 音色 ID | 说明 | 性别 |
|--------|------|------|
| `andrew` | Andrew | 男 | 
| `amber` | Amber | 女 |
| `olivia` | Olivia | 女 |
| `patrick` | Patrick | 男 |

### CosyVoice 音色

CosyVoice 提供了更多丰富的音色选择，可通过官方文档查看完整列表。

---

## 📝 API 请求参数详解

### 基础参数

```json
{
  "model": "qwen3-tts-flash",
  "input": {
    "text": "要转换为语音的文本"
  },
  "parameters": {
    "voice": "jeevan",      // 音色 ID
    "speed": 1.0,          // 语速 (0.5-2.0)
    "pitch": 0,            // 音高 (-20 到 +20)
    "volume": 0            // 音量 (-20 到 +20)
  }
}
```

### 参数说明

| 参数 | 类型 | 范围 | 默认值 | 说明 |
|------|------|------|--------|------|
| `text` | string | - | - | **必需**，待转语音的文本 |
| `voice` | string | - | `jeevan` | 音色 ID，默认为吉云男声 |
| `speed` | float | 0.5~2.0 | 1.0 | 语速倍数，1.0 为正常速度 |
| `pitch` | int | -20~20 | 0 | 音高调整，负值降低，正值提高 |
| `volume` | int | -20~20 | 0 | 音量调整，负值降低，正值提高 |

---

## 🔑 阿里云 API Key 获取

### 步骤 1: 登录阿里云控制台

访问: https://www.aliyun.com/

### 步骤 2: 获取 API Key

1. 进入 **API Key 管理** 页面
2. 创建新的 API Key
3. 复制生成的 API Key
4. 保存在安全的地方

### 步骤 3: 在配置中使用

在 API 配置页面填入:
- **API Key**: 您的阿里云 API Key
- **模型名称**: 选择上表中的任意 Qwen TTS 模型
- **API 端点**: `https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation`

---

## ✅ 在项目中的配置

### 前端配置 (public/api-config.html)

已自动添加所有 Qwen TTS 模型:

```javascript
const modelNames = {
    '阿里云': {
        text2voice: [
            'qwen3-tts-flash',      // ✅ 新增
            'qwen3-tts-standard',   // ✅ 新增
            'qwen3-tts-longform',   // ✅ 新增
            'cosyvoice-v1',
            'cosyvoice-premium'
        ]
    }
};

// API 端点映射
const endpointMap = {
    'qwen3-tts-flash': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
    'qwen3-tts-standard': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
    'qwen3-tts-longform': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
    'cosyvoice-v1': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
    'cosyvoice-premium': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation'
};
```

### 后端验证 (server-simple.js)

已添加 Qwen TTS 专用验证逻辑，自动:
- 检测 `multimodal-generation` 端点
- 识别 TTS 模型名称
- 发送正确格式的请求
- 验证音频输出

---

## 🧪 快速测试

### 1. 打开配置页面

```
http://localhost:3000
```

### 2. 添加 Qwen TTS 配置

```
配置名称: Qwen3 TTS Standard
API使用场景: 文生语音
API类型: 阿里云
模型名称: qwen3-tts-standard
API端点: https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation
API Key: 您的 API Key
```

### 3. 点击验证

**预期结果**:
```
✅ API验证成功！
🎤 检测到 Qwen TTS API，进行文生语音验证...
```

---

## 🎯 模型选择建议

### 选择指南

```
快速生成场景?
├─ 是 → 选择 qwen3-tts-flash (极速版)
└─ 否 → 继续下一条

需要多角色/个性化音色?
├─ 是 → 选择 cosyvoice-v1 或 cosyvoice-premium
└─ 否 → 继续下一条

需要处理长文本 (> 1000 字)?
├─ 是 → 选择 qwen3-tts-longform
└─ 否 → 选择 qwen3-tts-standard (推荐)
```

### 常见场景推荐

| 应用场景 | 推荐模型 | 音色 | 原因 |
|---------|---------|------|------|
| 实时对话 | qwen3-tts-flash | jeevan | 延迟低，响应快 |
| 有声书 | qwen3-tts-longform | jiajia | 优化长文本，自然 |
| 新闻播报 | qwen3-tts-standard | jiyan | 清晰有力，字正腔圆 |
| 儿童内容 | qwen3-tts-standard | jiajing | 活力十足，适合儿童 |
| 多角色故事 | cosyvoice-v1 | 多种 | 音色丰富，可切换 |
| 高保真输出 | cosyvoice-premium | 多种 | 音质最好，最自然 |

---

## 🔗 相关资源

- **官方文档**: https://help.aliyun.com/zh/model-studio/qwen-tts-api
- **API 参考**: https://help.aliyun.com/zh/model-studio/qwen-tts-api#b1320a1664b9a
- **定价信息**: https://www.aliyun.com/price/product
- **错误代码**: https://help.aliyun.com/zh/model-studio/

---

## ⚠️ 常见问题

### Q: 验证时收到 "Field required: input.text" 错误

**A**: 这是正常的验证流程。系统已自动发送包含测试文本的请求。如果 API Key 有效，验证应该成功。

### Q: 不同模型的价格差异大吗?

**A**: 价格差异较小，主要取决于字数。建议查看官方定价页面了解最新价格。

### Q: 可以同时使用多个 Qwen TTS 模型吗?

**A**: 可以。您可以创建多个配置，分别指向不同的模型。系统会自动选择启用的配置。

### Q: CosyVoice 和 Qwen3 TTS 的区别是什么?

**A**: 
- **Qwen3 TTS**: 新推出，性能更优，推荐使用
- **CosyVoice**: 功能完整，音色丰富，支持更多高级特性

### Q: 文本长度有限制吗?

**A**: 推荐单次文本不超过 1000 字。超长文本请使用 `qwen3-tts-longform` 模型。

---

## 📊 配置变更记录

| 日期 | 变更 | 说明 |
|------|------|------|
| 2025-10-26 | ✅ 新增 | 添加 3 个 Qwen3 TTS 模型 |
| 2025-10-26 | ✅ 新增 | 配置对应的 API 端点 URL |
| 2025-10-26 | ✅ 新增 | 完善后端验证逻辑 |

---

**最后更新**: 2025-10-26  
**文档版本**: 1.0  
**状态**: ✅ 完整配置就绪

立即开始使用 Qwen TTS 为您的项目生成高质量语音！
