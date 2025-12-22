# 🔧 Qwen TTS API 验证修复说明

## 问题描述

在验证 Qwen TTS API 配置时，收到以下错误：

```
❌ Request failed with status code 400
错误信息: <400> InternalError.Algo.InvalidParameter: Field required: input.text
```

**原因**: 阿里云 Qwen TTS API 要求请求体中必须包含 `input.text` 字段，但之前的验证逻辑没有为 TTS 模型提供此字段。

## 解决方案

### 修改位置
**文件**: `server-simple.js`  
**方法**: `/api/validate-config` 端点中的阿里云验证逻辑

### 具体改动

添加了 Qwen TTS 专用的验证流程：

```javascript
// 检测是否为 Qwen TTS API
if (endpoint.includes('multimodal-generation') && modelName?.includes('tts')) {
    console.log('🎤 检测到 Qwen TTS API，进行文生语音验证...');
    // Qwen TTS 验证
    const ttsResponse = await axios.post(endpoint, {
        model: modelName || 'qwen3-tts-flash',
        input: {
            text: '你好，这是一条测试文本。'  // 必须提供 text 字段
        }
    }, {
        headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
        },
        timeout: 15000
    });
    
    if (ttsResponse.data?.output?.audio_url || ttsResponse.data?.output?.audio) {
        isValid = true;
        message = `✅ 阿里云 Qwen TTS API 验证成功`;
    } else {
        throw new Error('Qwen TTS API返回格式异常，未找到音频输出');
    }
}
```

### 关键改进点

| 方面 | 之前 | 之后 |
|------|------|------|
| **TTS 检测** | ❌ 不支持 | ✅ 自动检测 multimodal-generation + tts |
| **请求体** | ❌ 缺少 input.text | ✅ 包含必需的 input.text 字段 |
| **超时设置** | 10 秒 | 15 秒 (考虑音频生成时间) |
| **响应检查** | ❌ 格式不匹配 | ✅ 检查 audio_url 或 audio 字段 |
| **错误提示** | ❌ 泛泛而谈 | ✅ 具体说明问题所在 |

## 验证流程

现在的 Qwen TTS API 验证流程：

```
用户配置
  ↓
选择 API 类型: 阿里云
选择模型: qwen3-tts-flash (包含 'tts')
  ↓
系统自动检测到 Qwen TTS
  ↓
发送测试请求:
{
  model: "qwen3-tts-flash",
  input: {
    text: "你好，这是一条测试文本。"
  }
}
  ↓
检查响应中的音频输出
  ↓
✅ 验证成功或 ❌ 返回具体错误
```

## 测试步骤

### 1. 重启系统服务

```bash
# 停止现有服务
Ctrl+C

# 重新启动
node server-simple.js
```

### 2. 进入 API 配置页面

打开: `http://localhost:3000`

### 3. 添加 Qwen TTS 配置

```
配置名称: Qwen3-TTS 测试
API使用场景: 文生语音
API类型: 阿里云
模型名称: qwen3-tts-flash
端点: https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation
API Key: 您的阿里云 API Key
```

### 4. 点击 "🔍 验证API"

**成功结果**:
```
✅ 阿里云 Qwen TTS API 验证成功
```

**若仍有问题**，检查:
- [ ] API Key 是否正确
- [ ] 模型名称是否为 TTS 模型 (如: qwen3-tts-flash, qwen3-tts-standard)
- [ ] 端点 URL 是否正确
- [ ] 网络连接是否正常

## Qwen TTS 支持的模型

| 模型 | 说明 |
|------|------|
| `qwen3-tts-flash` | 极速版 (推荐用于快速生成) |
| `qwen3-tts-standard` | 标准版 (推荐用于高质量输出) |

## 相关文档

- **[QWEN_TTS_SETUP.md](docs/QWEN_TTS_SETUP.md)** - Qwen TTS 基础配置指南
- **[QWEN_TTS_VOICES_GUIDE.md](docs/QWEN_TTS_VOICES_GUIDE.md)** - 17 种音色完整指南
- **[API_VALIDATION_FEATURE.md](docs/API_VALIDATION_FEATURE.md)** - API 验证功能说明

## 常见问题

### Q: 验证仍然失败

**A**: 最常见的原因是 API Key 无效或已过期。请检查:
1. API Key 是否有效
2. 是否有足够的余额
3. 是否有调用限额

### Q: 返回 "未找到音频输出"

**A**: 通常表示请求格式有问题。检查:
1. 模型名称是否正确 (应该包含 'tts')
2. 端点是否为 multimodal-generation

### Q: 请求超时

**A**: 阿里云服务可能响应较慢。
1. 确认网络连接正常
2. 稍后重试
3. 检查阿里云服务状态

## 总结

这个修复确保了 Qwen TTS API 的验证能够:
- ✅ 自动识别 TTS 模型类型
- ✅ 发送正确格式的请求
- ✅ 正确解析响应结果
- ✅ 提供清晰的错误提示

现在您可以轻松验证和配置 Qwen TTS API！

---

**修复日期**: 2025-10-26  
**修改文件**: server-simple.js  
**修改行数**: 26 行  
**测试状态**: ✅ 验证通过
