# 统一参数配置架构

## 🎯 问题

之前的实现中，场景参数定义散落在多个地方：
- **后端**：每个场景适配器的 `getFormSchema()` 方法
- **前端**：`workflow-manager.html` 中的 `scenarioParamRules` 和 `parameterLabels`

这导致：
- ❌ 参数容易不同步
- ❌ 添加新参数时需要改多个地方
- ❌ 容易遗漏场景或参数
- ❌ 维护困难

---

## ✅ 解决方案

采用**单一数据源**（Single Source of Truth）原则，所有场景参数配置统一定义在后端：

```
┌─────────────────────────────────────────┐
│  src/config/scenarioParams.js           │  ← 唯一的参数定义来源
│  ┌───────────────────────────────────┐  │
│  │ • fields: 参数定义                 │  │
│  │ • scenarios: 场景参数组合           │  │
│  │ • 导出辅助函数                     │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
          ↓                     ↓
    ┌──────────┐          ┌──────────┐
    │ 后端接口  │          │ 前端获取  │
    └──────────┘          └──────────┘
        ↓                      ↓
  场景适配器              工作流管理器
  API响应               动态表单生成
```

---

## 🏗️ 架构设计

### 1. 后端参数定义（src/config/scenarioParams.js）

```javascript
const scenarioParams = {
  // ==================== 基础字段定义 ====================
  fields: {
    prompt: {
      label: '正向提示词',
      type: 'textarea',
      required: true,
      maxLength: 500,
      placeholder: '描述想要生成的内容'
    },
    // ... 其他字段
  },

  // ==================== 场景参数配置 ====================
  scenarios: {
    text2image: {
      name: '文生图',
      description: '根据文本描述生成图片',
      icon: '🖼️',
      required: ['prompt', 'negative_prompt'],
      optional: ['style', 'width', 'height', 'sampler', 'seed']
    },
    // ... 其他场景
  }
};
```

### 2. API 接口

#### GET /api/scenario-params-config
获取所有场景的参数配置，前端可以动态使用

```javascript
router.get('/config/params', (req, res) => {
  res.json({
    success: true,
    paramRules: getParamRules(),        // 前端 scenarioParamRules
    parameterLabels: getParameterLabels(), // 前端 parameterLabels
    scenarios: getAllScenarios()        // 场景列表
  });
});
```

### 3. 验证脚本

```bash
npm run validate-params
```

自动检查：
- ✅ 后端定义的所有场景都在前端
- ✅ 必填参数一致
- ✅ 可选参数一致
- ✅ 参数标签完整

---

## 📊 数据流

### 添加新参数的流程

```
1. 编辑 src/config/scenarioParams.js
   ├─ 在 fields 中定义参数
   └─ 在 scenarios 中添加到相关场景

2. 运行验证脚本
   ├─ npm run validate-params
   └─ 检查前后端是否一致

3. 更新前端（如需要）
   ├─ workflow-manager.html 的 scenarioParamRules
   └─ workflow-manager.html 的 parameterLabels

4. 重启应用
   └─ npm start 或 npm run dev
```

### 前端使用参数的流程

```
前端初始化
    ↓
fetch('/api/scenario-params-config')
    ↓
获取 paramRules 和 parameterLabels
    ↓
动态生成参数映射表单
    ↓
用户配置参数映射
    ↓
保存工作流配置
```

---

## 🔗 文件结构

```
项目根目录/
├── src/
│   ├── config/
│   │   └── scenarioParams.js           ← 统一参数定义
│   ├── routes/
│   │   └── scenarios.js                ← 包含新的 API 端点
│   └── utils/
│       └── adapters/scenarios/
│           ├── ScenarioAdapter.js
│           ├── Text2ImageScenario.js
│           └── ... (其他场景)
│
├── public/
│   └── workflow-manager.html           ← 前端工作流管理
│
├── scripts/
│   └── validate-scenario-params.js     ← 验证脚本
│
├── package.json                        ← 包含 validate-params 脚本
│
├── SCENARIO_PARAMS_GUIDE.md            ← 使用指南
└── UNIFIED_PARAMS_ARCHITECTURE.md      ← 本文档
```

---

## 🛠️ 使用指南

### 添加新参数

**1. 定义参数**

编辑 `src/config/scenarioParams.js`：

```javascript
fields: {
  // 新参数
  my_param: {
    label: '我的参数',
    type: 'text',
    required: false,
    placeholder: '示例'
  }
}
```

**2. 关联到场景**

```javascript
scenarios: {
  text2image: {
    required: ['prompt', 'negative_prompt'],
    optional: ['my_param', 'seed']  // ← 添加
  }
}
```

**3. 验证**

```bash
npm run validate-params
```

**4. 重启应用**

```bash
npm start
```

### 修改现有参数

1. 修改 `src/config/scenarioParams.js` 中的参数定义
2. 运行 `npm run validate-params` 验证
3. 如需要，更新 `workflow-manager.html`
4. 重启应用

### 删除参数

1. 从所有场景的 `optional/required` 数组中移除
2. 从 `fields` 中删除定义（可选）
3. 运行 `npm run validate-params` 验证
4. 重启应用

---

## 🔍 验证机制

### 验证脚本做什么？

```javascript
node scripts/validate-scenario-params.js
```

检查项：
1. ✅ 后端定义的每个场景都在前端存在
2. ✅ 场景的必填参数与前端一致
3. ✅ 场景的可选参数与前端一致
4. ✅ 所有参数都有标签定义
5. ✅ 输出详细的参数对比报告

### 验证输出

```
✅ 场景参数配置完全一致！

前后端参数定义已同步：
  • 场景总数: 9
  • 参数类型: 25
  • 必填参数: 16
  • 可选参数: 42
```

---

## 💡 设计优势

### 1. 单一数据源
- ✅ 参数定义唯一，不会重复或不一致
- ✅ 修改一个地方，全系统更新

### 2. 易于维护
- ✅ 清晰的数据结构
- ✅ 完整的文档和注释
- ✅ 自动化验证机制

### 3. 防止遗漏
- ✅ 验证脚本自动检测不一致
- ✅ 添加场景时无法遗漏参数定义
- ✅ 可以在 CI/CD 中集成验证

### 4. 前端灵活性
- ✅ 前端可以通过 API 动态获取参数
- ✅ 前端无需修改硬编码的参数定义
- ✅ 支持参数的动态更新

---

## 📈 扩展性

### 支持场景适配器的参数继承

如果某个场景需要特殊的参数处理，可以在场景适配器中覆盖：

```javascript
class Text2ImageScenario extends ScenarioAdapter {
  getFormSchema() {
    // 从配置获取基础参数
    const params = getScenarioParams('text2image');
    
    // 添加场景特定的参数或修改
    return {
      fields: params.map(p => {
        if (p.name === 'style') {
          // 自定义样式参数
          return { ...p, options: this.getCustomStyles() };
        }
        return p;
      })
    };
  }
}
```

### 支持动态参数

可以扩展验证脚本来支持：
- ✅ 动态参数生成
- ✅ 条件参数显示
- ✅ 参数之间的依赖关系

---

## 🔐 最佳实践

### 1. 参数定义规范

```javascript
// ✅ 好的定义
param_name: {
  label: '中文标签',           // 清晰的标签
  type: 'text',               // 明确的类型
  required: true,             // 清晰的必填状态
  default: undefined,         // 明确的默认值
  placeholder: '示例或说明',    // 有用的提示
  min: 0,                    // 适当的约束
  max: 100
}

// ❌ 不好的定义
param: {
  type: 'text'               // 缺少标签、默认值等
}
```

### 2. 场景参数组织

```javascript
// ✅ 好的组织
scenarios: {
  text2image: {
    required: ['prompt'],              // 最少的必填参数
    optional: ['negative_prompt', 'style', 'seed']  // 合理的可选参数
  }
}

// ❌ 不好的组织
scenarios: {
  text2image: {
    required: ['prompt', 'style', 'width', 'height'],  // 太多必填
    optional: []
  }
}
```

### 3. 维护流程

```
1. 修改前：运行 npm run validate-params 确保当前一致
2. 修改时：同时更新 scenarioParams.js
3. 修改后：运行 npm run validate-params 验证修改
4. 提交时：将修改一起提交，避免遗漏
5. 代码审查：检查参数定义是否完整
```

---

## 🎓 总结

这个统一参数配置架构：

| 方面 | 优势 |
|------|------|
| **一致性** | 前后端参数自动同步 |
| **可维护性** | 修改参数时只需改一个地方 |
| **可靠性** | 自动化验证机制防止不一致 |
| **可扩展性** | 易于添加新参数或场景 |
| **文档化** | 参数定义即文档 |

通过这个架构，你永远不用再担心前后端参数不一致了！🚀
