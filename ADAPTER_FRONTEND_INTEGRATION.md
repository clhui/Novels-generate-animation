# API 适配器前端集成指南

## 概述

本文档说明如何在前端集成 API 适配器架构的动态表单系统。通过这个系统，用户可以无需修改代码的情况下，动态配置不同 API 厂商的参数。

## 核心特性

✨ **动态表单生成**
- 从后端加载 API 的 Schema 定义
- 根据 Schema 自动生成配置表单
- 支持多种字段类型（文本、数字、选择、滑块等）

✨ **灵活的字段类型**
- `text` - 文本输入框
- `number` - 数字输入框
- `select` - 下拉列表
- `slider` - 滑块控件
- `textarea` - 文本区域
- `advanced` - 高级配置（可折叠）

✨ **实时验证和反馈**
- 实时收集表单数据
- 必填字段验证
- API 配置验证
- 友好的错误提示

✨ **完全响应式**
- 支持桌面、平板、手机
- 暗黑模式支持
- 无障碍访问

## 文件结构

```
public/
├── adapter-demo.html              # 演示页面
├── js/
│   └── adapter-form-engine.js     # 动态表单引擎（519 行）
└── css/
    └── adapter-form.css            # 样式文件（500+ 行）

src/routes/
└── adapters.js                     # 后端适配器路由
```

## 快速开始

### 1. 在 HTML 中使用

```html
<!DOCTYPE html>
<html>
<head>
    <!-- 引入样式 -->
    <link rel="stylesheet" href="css/adapter-form.css">
</head>
<body>
    <!-- 表单容器 -->
    <div id="form-wrapper"></div>

    <!-- 引入脚本 -->
    <script src="js/adapter-form-engine.js"></script>
    <script>
        // 初始化表单引擎
        const engine = new AdapterFormEngine('form-wrapper');

        // 加载并渲染表单
        engine.loadSchema('alibaba').then(() => {
            engine.renderForm();
        });
    </script>
</body>
</html>
```

### 2. 使用表单引擎 API

```javascript
// 创建引擎实例
const engine = new AdapterFormEngine('form-wrapper');

// 加载 Schema（来自后端）
await engine.loadSchema('alibaba');

// 渲染表单
engine.renderForm();

// 获取表单数据
const data = engine.getFormData();
console.log(data);
// 输出: { apiKey: 'sk-xxx', model: 'qwen-turbo', ... }

// 验证和提交
engine.validateAndSubmit();

// 重置表单
engine.reset();

// 设置表单数据
engine.setFormData({ apiKey: 'sk-xxx', model: 'qwen-plus' });
```

## API 文档

### AdapterFormEngine 类

#### 构造函数

```javascript
new AdapterFormEngine(containerId, apiBaseUrl = 'http://localhost:3002')
```

**参数：**
- `containerId` (string) - HTML 容器元素的 ID
- `apiBaseUrl` (string) - 后端 API 的基础 URL

**示例：**
```javascript
const engine = new AdapterFormEngine('my-form');
const engine2 = new AdapterFormEngine('form', 'https://api.example.com');
```

#### 方法

##### loadSchema(modelType)

从后端加载指定模型的 Schema。

```javascript
async loadSchema(modelType)
```

**参数：**
- `modelType` (string) - 模型类型，如 'alibaba', 'openai'

**返回：**
- Promise 解析为 Schema 数组

**示例：**
```javascript
const schema = await engine.loadSchema('alibaba');
console.log(schema);
// 输出 Schema 数组
```

##### renderForm()

根据加载的 Schema 渲染表单。

```javascript
renderForm()
```

**示例：**
```javascript
engine.renderForm();
```

##### collectFormData()

收集表单中的所有数据。

```javascript
collectFormData()
```

**返回：**
- 包含表单字段的对象

**示例：**
```javascript
const data = engine.collectFormData();
```

##### validateAndSubmit()

验证表单并提交到后端。

```javascript
async validateAndSubmit()
```

**示例：**
```javascript
engine.validateAndSubmit();
// 显示加载动画、验证配置、显示结果
```

##### reset()

重置表单为初始状态。

```javascript
reset()
```

##### getFormData()

获取当前表单数据（无需重新收集）。

```javascript
getFormData()
```

**返回：**
- 包含表单数据的对象

##### setFormData(data)

设置表单数据。

```javascript
setFormData(data)
```

**参数：**
- `data` (object) - 包含字段值的对象

**示例：**
```javascript
engine.setFormData({
    apiKey: 'sk-test',
    model: 'qwen-turbo',
    temperature: 0.7
});
```

## Schema 格式

后端通过 `/api/adapters/schema/:modelType` 返回 Schema，格式如下：

```json
{
  "success": true,
  "modelType": "alibaba",
  "schema": [
    {
      "name": "apiKey",
      "label": "API Key",
      "type": "text",
      "required": true,
      "placeholder": "请输入 API Key",
      "description": "从阿里云控制台获取"
    },
    {
      "name": "temperature",
      "label": "温度",
      "type": "slider",
      "min": 0,
      "max": 2,
      "step": 0.1,
      "default": 0.7,
      "description": "越高越创意"
    },
    {
      "name": "advanced",
      "label": "高级配置",
      "type": "advanced",
      "fields": [
        { "name": "voice", "label": "语音", "type": "select", "options": [...] }
      ]
    }
  ]
}
```

### 字段类型详解

#### text
文本输入框

```json
{
  "type": "text",
  "placeholder": "输入提示",
  "pattern": "[a-zA-Z0-9]+",
  "default": "默认值"
}
```

#### number
数字输入框

```json
{
  "type": "number",
  "min": 0,
  "max": 100,
  "step": 1,
  "default": 50
}
```

#### select
下拉选择框

```json
{
  "type": "select",
  "options": [
    { "value": "opt1", "label": "选项1" },
    { "value": "opt2", "label": "选项2" }
  ],
  "default": "opt1"
}
```

#### slider
滑块

```json
{
  "type": "slider",
  "min": 0,
  "max": 1,
  "step": 0.1,
  "default": 0.5
}
```

#### textarea
文本区域

```json
{
  "type": "textarea",
  "rows": 4,
  "placeholder": "输入长文本",
  "default": ""
}
```

#### advanced
高级配置（可折叠的嵌套字段）

```json
{
  "type": "advanced",
  "label": "高级选项",
  "fields": [
    { "name": "field1", "type": "text", ... },
    { "name": "field2", "type": "number", ... }
  ]
}
```

## 后端 API 集成

### GET /api/adapters

获取所有可用的适配器信息。

**响应：**
```json
{
  "success": true,
  "data": {
    "alibaba": { "name": "Alibaba Cloud", ... },
    "openai": { "name": "OpenAI", ... }
  },
  "supportedTypes": ["alibaba", "openai"],
  "total": 2
}
```

### GET /api/adapters/schema/:modelType

获取指定适配器的配置 Schema。

**响应：**
```json
{
  "success": true,
  "modelType": "alibaba",
  "schema": [...]
}
```

### POST /api/adapters/validate-config

验证 API 配置。

**请求：**
```json
{
  "modelType": "alibaba",
  "apiKey": "sk-xxx",
  "endpoint": "https://dashscope.aliyuncs.com/api/v1",
  "model": "qwen-turbo",
  "apiType": "text-generation"
}
```

**成功响应：**
```json
{
  "success": true,
  "message": "配置验证成功",
  "data": {...},
  "modelType": "alibaba"
}
```

**错误响应：**
```json
{
  "success": false,
  "message": "API Key 无效",
  "code": "INVALID_API_KEY"
}
```

### POST /api/adapters/generate

调用适配器生成内容。

**请求：**
```json
{
  "modelType": "alibaba",
  "apiKey": "sk-xxx",
  "model": "qwen-turbo",
  "apiType": "text-generation",
  "userInput": {
    "prompt": "写一首诗",
    "temperature": 0.7,
    "maxTokens": 500
  }
}
```

## 演示页面

访问 `http://localhost:3002/adapter-demo.html` 查看完整的交互演示。

### 演示功能

1. **适配器选择** - 选择不同的 API 厂商
2. **动态表单生成** - 自动加载和渲染 Schema
3. **实时数据收集** - 显示当前表单数据
4. **配置验证** - 验证 API 配置
5. **调试信息** - 查看 Schema 和日志

## 最佳实践

### 1. 错误处理

```javascript
try {
    await engine.loadSchema('alibaba');
    engine.renderForm();
} catch (error) {
    console.error('加载失败:', error.message);
    // 显示用户友好的错误消息
    alert('无法加载表单，请稍后重试');
}
```

### 2. 异步加载

```javascript
// 先显示加载状态
showLoading();

try {
    await engine.loadSchema('alibaba');
    engine.renderForm();
    hideLoading();
} catch (error) {
    hideLoading();
    showError(error.message);
}
```

### 3. 表单验证

```javascript
// 监听表单变化
document.getElementById('my-form')?.addEventListener('change', () => {
    const data = engine.getFormData();
    // 实时验证或保存
    console.log('表单数据变化:', data);
});
```

### 4. 多个表单

```javascript
// 创建多个独立的表单引擎
const alibaba = new AdapterFormEngine('alibaba-form');
const openai = new AdapterFormEngine('openai-form');

alibaba.loadSchema('alibaba').then(() => alibaba.renderForm());
openai.loadSchema('openai').then(() => openai.renderForm());
```

## 样式定制

### 覆盖默认样式

```css
/* 自定义表单宽度 */
.adapter-form {
    max-width: 600px;
}

/* 自定义按钮颜色 */
.btn-success {
    background: linear-gradient(135deg, #00aa00 0%, #00dd00 100%);
}

/* 自定义字段间距 */
.form-group {
    margin-bottom: 2rem;
}
```

### 暗黑模式

系统自动支持暗黑模式，使用 `@media (prefers-color-scheme: dark)`。

## 扩展功能

### 自定义字段类型

可以在 `AdapterFormEngine` 中添加新的字段类型：

```javascript
// 在 _createFieldGroup 方法中添加
case 'custom':
    fieldElement = this._createCustomField(field);
    break;

// 实现自定义字段
_createCustomField(field) {
    const element = document.createElement('custom-element');
    // ... 实现逻辑
    return element;
}
```

### 自定义验证规则

```javascript
engine.validators['custom'] = (value) => {
    if (!/^[A-Z]/.test(value)) {
        return { valid: false, message: '必须以大写字母开头' };
    }
    return { valid: true };
};
```

## 故障排除

### 问题：表单无法加载

**症状：** "加载 Schema 失败"

**解决方案：**
1. 确保后端服务运行中（`npm start`）
2. 检查浏览器控制台是否有 CORS 错误
3. 验证 API 端点是否正确

### 问题：字段显示不完整

**症状：** 某些字段未显示

**解决方案：**
1. 检查浏览器控制台是否有 JavaScript 错误
2. 验证 CSS 文件是否正确加载
3. 检查 Schema 中字段的类型是否支持

### 问题：表单数据未保存

**症状：** 验证时没有数据

**解决方案：**
1. 确保字段的 `name` 属性正确
2. 调用 `collectFormData()` 收集数据
3. 检查浏览器开发者工具中的表单数据

## 性能优化

### 1. Schema 缓存

```javascript
class CachedAdapterEngine extends AdapterFormEngine {
    constructor(containerId) {
        super(containerId);
        this.schemaCache = {};
    }

    async loadSchema(modelType) {
        if (this.schemaCache[modelType]) {
            this.currentSchema = this.schemaCache[modelType];
            return this.currentSchema;
        }
        
        const schema = await super.loadSchema(modelType);
        this.schemaCache[modelType] = schema;
        return schema;
    }
}
```

### 2. 懒加载高级配置

```javascript
// 只在需要时渲染高级配置字段
if (field.type === 'advanced') {
    // 延迟渲染子字段
    setTimeout(() => {
        fieldElement = this._createAdvancedSection(field);
    }, 100);
}
```

## 浏览器兼容性

- Chrome/Edge 88+
- Firefox 87+
- Safari 14+
- 移动浏览器（iOS Safari, Chrome Mobile）

## 相关文档

- [API 适配器架构设计](./API_ADAPTER_DESIGN.md)
- [后端实现指南](./API_ADAPTER_IMPLEMENTATION.md)
- [适配器快速参考](./ADAPTER_QUICK_REFERENCE.md)
- [测试指南](./test/adapters/)

## 联系和支持

如有问题或建议，请参考项目文档或开启 Issue。

---

**最后更新：** 2025-10-26
**维护者：** Qoder 开发团队
