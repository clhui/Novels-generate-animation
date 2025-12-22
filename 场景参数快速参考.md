# 📋 场景参数配置快速参考

## 🚀 30秒快速开始

**想要添加新参数？**

1. 编辑 `src/config/scenarioParams.js`
2. 运行 `npm run validate-params`
3. 完成！

---

## 📁 关键文件

| 文件 | 用途 |
|------|------|
| `src/config/scenarioParams.js` | **唯一的**参数定义来源 |
| `scripts/validate-scenario-params.js` | 验证参数一致性 |
| `public/workflow-manager.html` | 前端参数配置（自动同步） |
| `src/routes/scenarios.js` | API 端点（包含 `/api/scenario-params-config`） |

---

## 🔧 常见任务

### 添加新参数到所有场景

```javascript
// 在 src/config/scenarioParams.js 的 fields 中添加
new_param: {
  label: '参数名称',
  type: 'text',          // text, textarea, number, select, slider, checkbox, file
  required: false,
  placeholder: '示例'
}

// 然后在需要的场景中添加到 optional 或 required
scenarios: {
  text2image: {
    optional: ['new_param']  // ← 添加这里
  }
}
```

### 修改参数标签

```javascript
fields: {
  seed: {
    label: '新的标签',  // ← 修改这里
    type: 'number'
  }
}
```

### 修改参数范围

```javascript
fields: {
  seed: {
    type: 'number',
    min: 0,           // ← 修改最小值
    max: 1000         // ← 修改最大值
  }
}
```

### 为参数添加默认值

```javascript
fields: {
  style: {
    type: 'select',
    options: ['realistic', 'anime'],
    default: 'realistic'  // ← 添加默认值
  }
}
```

---

## 📊 参数类型

```javascript
// 文本
{ type: 'text', maxLength: 100 }

// 多行文本
{ type: 'textarea', rows: 4 }

// 数字
{ type: 'number', min: 0, max: 100 }

// 滑块
{ type: 'slider', min: 0, max: 1, step: 0.1 }

// 下拉选择
{ type: 'select', options: ['选项1', '选项2'] }

// 复选框
{ type: 'checkbox', default: false }

// 文件上传
{ type: 'file', accept: 'image/*' }
```

---

## ✅ 验证参数

```bash
# 验证所有参数是否一致
npm run validate-params

# 输出示例：
# ✅ 场景参数配置完全一致！
# 前后端参数定义已同步：
#   • 场景总数: 9
#   • 参数类型: 25
#   • 必填参数: 16
#   • 可选参数: 42
```

---

## 🔗 API

### 获取参数配置

```bash
curl http://localhost:3002/api/scenario-params-config
```

**响应：**
```json
{
  "success": true,
  "paramRules": {
    "text2image": {
      "name": "文生图",
      "required": ["prompt"],
      "optional": ["style", "seed"]
    }
  },
  "parameterLabels": {
    "prompt": "正向提示词",
    "seed": "随机种子"
  },
  "scenarios": [...]
}
```

---

## 🎯 当前场景列表

| ID | 名称 | 必填参数 | 可选参数 |
|----|------|--------|--------|
| text2text | 文生文 | text | seed |
| text2image | 文生图 | prompt, negative_prompt | style, width, height, sampler, seed |
| image2image | 图变图 | prompt, negative_prompt, image_input | strength, sampler, seed |
| text2video | 文生视频 | prompt, negative_prompt | duration, fps, resolution, seed |
| image2video | 图变视频 | prompt, negative_prompt, image_input | duration, fps, resolution, strength, seed |
| text2voice | 文生语音 | text | voice, speed, language, seed |
| text2music | 文生音乐 | prompt | duration, genre, mood, language, seed |
| text2sound | 文生音效 | prompt | duration, intensity, genre, seed |
| voice_clone | 语音克隆 | audioUrl, text | similarity, speed, language, seed |

---

## 🛠️ 完整参数列表

### 文本参数
- `prompt` - 正向提示词
- `negative_prompt` - 反向提示词
- `text` - 文本内容

### 图像参数
- `image_input` - 输入图像
- `width` - 宽度
- `height` - 高度
- `style` - 风格
- `strength` - 强度

### 视频参数
- `duration` - 时长
- `fps` - 帧率
- `resolution` - 分辨率

### 音频参数
- `voice` - 语音
- `speed` - 语速
- `language` - 语言
- `genre` - 音乐类型
- `mood` - 气氛
- `audioUrl` - 音频文件
- `similarity` - 相似度
- `intensity` - 强度
- `hasLyrics` - 包含歌词
- `hasSinging` - 包含唱歌

### 其他参数
- `sampler` - 采样器
- `checkpoint_loader` - 模型加载器
- `image_output` - 输出配置
- `seed` - 随机种子

---

## ⚡ 快速检查清单

添加新参数时：

- [ ] 在 `fields` 中定义参数
- [ ] 设置了清晰的 `label`
- [ ] 设置了合适的 `type`
- [ ] 设置了 `required` 状态
- [ ] 为需要的参数设置了范围约束（min/max）
- [ ] 在相关场景中添加了参数
- [ ] 运行 `npm run validate-params` 验证
- [ ] 检查输出是否显示所有参数都已验证

---

## 🚨 常见错误

| 错误 | 原因 | 解决方案 |
|------|------|--------|
| 参数在前端看不到 | 前端还没同步 | 运行 `npm run validate-params` |
| 验证失败 | 参数定义不完整 | 检查是否在 `fields` 和场景中都添加了 |
| 参数标签显示为"undefined" | 缺少标签定义 | 在 `parameterLabels` 中添加标签 |
| 前后端参数不一致 | 忘记更新前端配置 | 运行 `npm run validate-params` 检查 |

---

## 📚 详细文档

- **完整指南**: `SCENARIO_PARAMS_GUIDE.md`
- **架构设计**: `UNIFIED_PARAMS_ARCHITECTURE.md`
- **源代码**: `src/config/scenarioParams.js`

---

## 💬 常见问题

**Q: 如何为某个场景单独定制参数？**
A: 在场景适配器的 `getFormSchema()` 中覆盖配置。

**Q: 如何添加参数之间的依赖关系？**
A: 在前端动态表单逻辑中处理，参数定义保持简单。

**Q: 如何删除不再使用的参数？**
A: 从所有场景的 `optional/required` 中移除，然后运行验证。

**Q: 参数验证失败怎么办？**
A: 查看验证脚本的输出，按照错误提示修改配置。

---

## 🎓 核心原则

✅ **单一数据源** - 所有参数定义都在一个地方
✅ **自动同步** - API 自动提供最新配置给前端
✅ **可验证** - 自动检测前后端不一致
✅ **易维护** - 修改参数时只需改一个地方

---

**最后一次修改**: 2025-01-01
**维护者**: Qoder Team
