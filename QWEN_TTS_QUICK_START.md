# 🚀 Qwen TTS 快速上手指南

**时间**: 5 分钟  
**难度**: ⭐⭐ (简单)

---

## 1️⃣ 获取 API Key

### 登录阿里云
- 打开: https://www.aliyun.com
- 登录您的账户

### 获取 API Key
1. 进入 **API Key 管理** 页面
2. 创建新的 API Key
3. 复制 API Key 值

---

## 2️⃣ 打开配置页面

```
http://localhost:3000
```

点击 **➕ 添加新API配置**

---

## 3️⃣ 填写配置信息

### 基础配置

| 字段 | 值 | 说明 |
|------|-----|------|
| 配置名称 | `Qwen3 TTS Flash` | 自定义名称 |
| API使用场景 | `文生语音` 🎤 | 下拉选择 |
| API类型 | `阿里云` | 下拉选择 |
| 模型名称 | `qwen3-tts-flash` | **从下拉框选择** |

### Qwen TTS 模型选项

```
✅ qwen3-tts-flash      (推荐：快速生成)
✅ qwen3-tts-standard   (推荐：平衡)
✅ qwen3-tts-longform   (长文本)
  cosyvoice-v1         (多角色)
  cosyvoice-premium    (高保真)
```

### API 端点

**自动填充**，或手动输入:
```
https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation
```

### API Key

粘贴您获取的 API Key

---

## 4️⃣ 验证配置

点击: **🔍 验证API**

**预期结果**:
```
✅ API验证成功！
🎤 检测到 Qwen TTS API，进行文生语音验证...
```

---

## 5️⃣ 保存配置

点击: **保存配置**

---

## 📊 模型快速对比

| 模型 | 速度 | 音质 | 适合场景 |
|------|------|------|---------|
| **flash** 🚀 | 极快 | ⭐⭐⭐ | 实时对话 |
| **standard** ⭐ | 中等 | ⭐⭐⭐⭐ | **推荐使用** |
| **longform** 📖 | 中等 | ⭐⭐⭐⭐ | 长文本/有声书 |

---

## 🎯 推荐配置

### 快速配置 (1 分钟)

```
模型名称: qwen3-tts-flash
```

### 标准配置 (推荐)

```
模型名称: qwen3-tts-standard
```

### 高质量配置

```
模型名称: qwen3-tts-longform
```

---

## ✨ 所有 Qwen TTS 模型

**完整列表** (自动显示在下拉框):

1. ✅ **qwen3-tts-flash** - 极速版 (推荐快速生成)
2. ✅ **qwen3-tts-standard** - 标准版 (推荐一般使用)
3. ✅ **qwen3-tts-longform** - 长文本版 (用于 > 1000 字)
4. cosyvoice-v1 - CosyVoice v1 (多角色音色)
5. cosyvoice-premium - CosyVoice Premium (高保真)

---

## 🔗 统一 API 端点

**所有 Qwen TTS 模型使用同一个端点**:

```
https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation
```

系统自动填充 ✅

---

## 🎵 可用音色示例

### 男声
- `jeevan` (吉云) - 温和自然
- `jiyan` (极言) - 清晰有力

### 女声
- `jiajia` (佳佳) - 温柔亲切
- `jiajing` (佳晶) - 活力十足
- `jiaming` (佳鸣) - 清脆悦耳

---

## 🧪 快速测试

### 测试 1: 配置加载

1. 打开配置页面
2. 在模型名称下拉框中看到:
   ```
   ✅ qwen3-tts-flash
   ✅ qwen3-tts-standard
   ✅ qwen3-tts-longform
   ```

### 测试 2: API 验证

1. 填写配置信息
2. 点击 **🔍 验证API**
3. 应显示:
   ```
   ✅ API验证成功！
   🎤 检测到 Qwen TTS API...
   ```

### 测试 3: 多模型配置

创建多个配置:
- 一个用 `qwen3-tts-flash` (快速)
- 一个用 `qwen3-tts-standard` (标准)

系统会在需要时自动选择

---

## ⚠️ 常见错误

### ❌ "Field required: input.text"

**原因**: API Key 无效或过期  
**解决**: 检查 API Key，重新生成

### ❌ "模型名称下拉框为空"

**原因**: 未选择 API 类型  
**解决**: 先选择 **阿里云**，然后选择 **文生语音**

### ❌ "端点填充失败"

**原因**: 模型名称不在预定义列表中  
**解决**: 手动输入: `https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation`

---

## 📚 更多信息

**详细文档**: 查看 `QWEN_TTS_MODELS_CONFIG.md`

**官方文档**: https://help.aliyun.com/zh/model-studio/qwen-tts-api

---

## ✅ 完成清单

- [ ] 获取阿里云 API Key
- [ ] 打开配置页面
- [ ] 添加新配置
- [ ] 选择 Qwen TTS 模型
- [ ] 输入 API Key
- [ ] 验证配置
- [ ] 保存配置
- [ ] 测试生成语音

**全部完成！🎉**

---

**版本**: 1.0  
**最后更新**: 2025-10-26
