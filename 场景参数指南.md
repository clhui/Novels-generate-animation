# 场景参数统一配置指南

## 📋 概述

为了防止前后端场景参数配置不一致，系统采用**单一数据源**原则，统一管理所有场景的参数定义。

这样做的好处：
- ✅ **防止漏配** - 一个地方定义，全系统使用
- ✅ **保持同步** - 自动同步前后端参数
- ✅ **易于维护** - 修改时只需改一个地方
- ✅ **可验证** - 自动检测参数不一致

---

## 🎯 快速开始

### 1. 查看统一参数配置

参数定义文件位置：
```
src/config/scenarioParams.js
```

这个文件包含：
- **fields**: 所有参数的详细定义（标签、类型、范围、默认值等）
- **scenarios**: 每个场景包含的参数（必填和可选）

### 2. 验证参数一致性

运行验证脚本检查前后端参数是否同步：
```bash
npm run validate-params
```

这会输出：
- 每个场景包含的参数
- 参数的标签定义
- 任何不一致的地方

### 3. 获取参数配置（前端）

前端可以动态获取参数配置：
```javascript
// 获取所有场景和参数信息
fetch('/api/scenario-params-config')
  .then(res => res.json())
  .then(data => {
    console.log('参数规则:', data.paramRules);
    console.log('参数标签:', data.parameterLabels);
    console.log('场景列表:', data.scenarios);
  });
```

---

## 📝 如何添加新参数

### 步骤1：在 `scenarioParams.js` 中定义参数

编辑 `src/config/scenarioParams.js`，在 `fields` 对象中添加新参数：

```javascript
fields: {
  // ... 现有参数
  
  // 新参数定义
  my_new_param: {
    label: '我的参数',
    type: 'text',           // 参数类型
    required: false,         // 是否必填
    default: 'value',       // 默认值
    placeholder: '示例文本',  // 占位符
    min: 0,                 // 最小值（数字类型）
    max: 100,               // 最大值（数字类型）
    options: [],            // 选项列表（select类型）
    step: 1                 // 步长（slider类型）
  }
}
```

### 步骤2：将参数添加到场景

在同一个文件中的 `scenarios` 对象中，找到要添加参数的场景，将参数名添加到 `optional` 或 `required` 数组：

```javascript
scenarios: {
  text2image: {
    name: '文生图',
    description: '根据文本描述生成图片',
    icon: '🖼️',
    required: ['prompt', 'negative_prompt'],
    optional: ['style', 'width', 'height', 'sampler', 'my_new_param', 'seed']  // ← 添加
  }
}
```

### 步骤3：验证配置

运行验证脚本确保没有错误：
```bash
npm run validate-params
```

如果前端的 `workflow-manager.html` 还没有自动同步，需要手动更新。

---

## 🔧 如何修改现有参数

### 修改参数标签或配置

在 `src/config/scenarioParams.js` 的 `fields` 对象中修改参数定义：

```javascript
fields: {
  seed: {
    label: '随机种子',  // ← 修改标签
    type: 'number',
    required: false,
    min: 0,
    max: 4294967295,
    placeholder: '为了重新生成的图片，输入相同的种子值（不填字段时为随机）'
  }
}
```

### 修改场景包含的参数

在 `scenarios` 对象中修改 `required` 或 `optional` 数组：

```javascript
scenarios: {
  text2image: {
    required: ['prompt', 'negative_prompt'],
    optional: ['style', 'width', 'height', 'new_param']  // ← 修改
  }
}
```

---

## 📊 参数类型参考

### 支持的参数类型

| 类型 | 说明 | 示例 |
|------|------|------|
| `text` | 文本输入 | `{ type: 'text', maxLength: 100 }` |
| `textarea` | 多行文本 | `{ type: 'textarea', rows: 4 }` |
| `number` | 数字输入 | `{ type: 'number', min: 0, max: 100 }` |
| `slider` | 滑块 | `{ type: 'slider', min: 0, max: 1, step: 0.1 }` |
| `select` | 下拉选择 | `{ type: 'select', options: [...] }` |
| `checkbox` | 复选框 | `{ type: 'checkbox', default: false }` |
| `file` | 文件上传 | `{ type: 'file', accept: 'image/*' }` |

### 参数配置属性

```javascript
{
  name: 'param_key',           // 参数名（自动）
  label: '显示标签',            // 用户界面标签
  type: 'text',                 // 参数类型
  required: true/false,         // 是否必填
  default: undefined,           // 默认值
  placeholder: '提示文本',       // 占位符
  maxLength: 500,              // 最大长度（text/textarea）
  min: 0,                      // 最小值（number/slider）
  max: 100,                    // 最大值（number/slider）
  step: 1,                     // 步长（number/slider）
  options: [],                 // 选项列表（select）
  accept: 'image/*',           // 接受的文件类型（file）
  rows: 4                      // 行数（textarea）
}
```

---

## 🔄 前后端同步机制

### 后端获取参数配置

后端可以通过以下方式获取参数配置：

```javascript
const {
  scenarioParams,      // 完整配置对象
  getScenarioConfig,   // 获取指定场景配置
  getScenarioParams,   // 获取场景的参数列表
  getAllScenarios,     // 获取所有场景
  getParamRules,       // 获取前端兼容的参数规则
  getParameterLabels   // 获取参数标签映射
} = require('../config/scenarioParams');

// 例子
const text2imageParams = getScenarioParams('text2image');
const allScenarios = getAllScenarios();
const rules = getParamRules();
```

### 前端获取参数配置

前端通过API获取参数配置（推荐）：

```javascript
// 方法1：动态获取（推荐）
fetch('/api/scenario-params-config')
  .then(res => res.json())
  .then(data => {
    // data.paramRules - 场景参数规则
    // data.parameterLabels - 参数标签
    // data.scenarios - 场景列表
  });

// 方法2：在初始化时加载
async function initParams() {
  const response = await fetch('/api/scenario-params-config');
  const { paramRules, parameterLabels } = await response.json();
  // 使用获取的配置替换硬编码的配置
}
```

### 工作流管理器同步

`workflow-manager.html` 中的参数配置应该与后端保持一致。如果修改了参数：

1. 修改 `src/config/scenarioParams.js`
2. 运行验证脚本：`npm run validate-params`
3. 如果前端未自动同步，手动更新 `workflow-manager.html` 中的 `scenarioParamRules` 和 `parameterLabels`

---

## 🧪 验证脚本

### 运行验证

```bash
npm run validate-params
```

### 验证检查内容

✅ 后端定义的所有场景都在前端存在
✅ 场景的必填参数一致
✅ 场景的可选参数一致
✅ 所有参数都有标签定义
✅ 参数类型定义完整

### 验证输出示例

```
✅ 场景参数配置完全一致！

前后端参数定义已同步：
  • 场景总数: 9
  • 参数类型: 25
  • 必填参数: 16
  • 可选参数: 42
```

---

## 📚 API 参考

### GET /api/scenario-params-config

获取场景参数统一配置

**响应：**
```json
{
  "success": true,
  "paramRules": {
    "text2image": {
      "name": "文生图",
      "required": ["prompt", "negative_prompt"],
      "optional": ["style", "width", "height", "seed"]
    }
  },
  "parameterLabels": {
    "prompt": "正向提示词",
    "negative_prompt": "反向提示词"
  },
  "scenarios": [
    {
      "id": "text2image",
      "name": "文生图",
      "description": "根据文本描述生成图片",
      "icon": "🖼️"
    }
  ]
}
```

---

## ⚠️ 常见问题

### Q: 前端添加了参数后端没有同步？
A: 运行 `npm run validate-params` 脚本会检测不一致。确保：
1. 在 `src/config/scenarioParams.js` 定义了参数
2. 在场景的 `optional` 或 `required` 数组中添加了参数
3. 重启应用并验证

### Q: 如何只在某些场景使用参数？
A: 只在需要的场景的 `optional` 或 `required` 数组中添加参数。其他场景不会包含该参数。

### Q: 可以为不同场景使用不同的参数配置吗？
A: 可以。参数定义在 `fields` 中是全局的，但场景中可以自定义显示范围。如果需要不同的配置，可以在场景适配器中覆盖。

### Q: 如何删除一个参数？
A: 
1. 从所有场景的 `optional/required` 数组中移除
2. 从 `fields` 中删除定义（可选）
3. 运行验证脚本确保一致性

---

## 🎓 最佳实践

### 1. 参数定义原则
- ✅ 使用清晰的中文标签
- ✅ 为所有参数提供合理的默认值
- ✅ 为数字参数设置范围限制
- ✅ 为选择参数提供清晰的选项

### 2. 场景参数组织
- ✅ 必填参数应该是真正必需的
- ✅ 可选参数应该有合理的默认值
- ✅ 相关参数应该组织在一起

### 3. 维护建议
- ✅ 修改参数后总是运行验证脚本
- ✅ 在git提交中一起提交参数修改
- ✅ 定期检查是否有不一致的配置

---

## 📞 支持

如果遇到参数配置问题，可以：
1. 运行 `npm run validate-params` 检查一致性
2. 查看 `src/config/scenarioParams.js` 的完整定义
3. 检查前端 `workflow-manager.html` 中的 `scenarioParamRules`
