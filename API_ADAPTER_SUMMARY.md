# API 适配器架构 - 一页纸总结

## 🎯 问题

不同 API 厂商的入参和出参结构完全不同：
- **阿里云**: 模型 + 消息格式 → JSON 响应
- **ComfyUI**: 工作流 JSON → 节点输出

如何设计一个统一的系统来支持多个 API？

---

## 💡 解决方案：适配器架构

### 核心思想

```
不同 API 之间的差异
        ↓
封装到独立的"适配器"中
        ↓
前端和后端通过工厂类调用
        ↓
隐藏差异，统一接口
```

### 三层架构

```
┌─ 前端層 ────────────────────────┐
│ API 配置页面                    │
│ 动态表单 (根据 Schema 生成)    │
└────────────┬────────────────────┘
             │
        ┌────▼────────────────────┐
        │ 工厂层 (AdapterFactory) │
        │ 负责创建对应的适配器   │
        └────────┬────────────────┘
                 │
     ┌───────────┼───────────┐
     ▼           ▼           ▼
阿里云适配器  OpenAI适配器  ComfyUI适配器
     │           │           │
     └───────────┼───────────┘
                 │
         ┌───────▼───────┐
         │ 实际的 API 调用│
         └───────────────┘
```

---

## 📋 关键概念

### 1. APIAdapter 基类（定义接口）

所有适配器必须实现这 4 个方法：

```javascript
class APIAdapter {
  // ✅ 验证配置是否有效
  async validateConnection(config) { }
  
  // ✅ 用户输入 → API 请求格式
  transformRequest(userInput, adapterConfig) { }
  
  // ✅ API 响应 → 统一格式
  transformResponse(apiResponse) { }
  
  // ✅ 返回该 API 的配置字段定义（给前端用）
  getConfigSchema() { }
}
```

### 2. 适配器工厂

```javascript
class AdapterFactory {
  static getAdapter(modelType) {
    // 'alibaba' → new AlibabaAdapter()
    // 'openai' → new OpenAIAdapter()
    // 'comfyui' → new ComfyUIAdapter()
  }
  
  static getSchema(modelType) {
    // 返回该厂商的配置字段定义
  }
}
```

### 3. 前端动态表单

```javascript
// 1. 用户选择厂商 → 'alibaba'
// 2. 调用 GET /api/adapter-schema/alibaba
// 3. 收到 Schema: [ 
//      { name: 'model', type: 'select', options: [...] },
//      { name: 'temperature', type: 'slider', min: 0, max: 2 }
//    ]
// 4. 动态渲染表单字段
```

---

## 🔌 后端路由设计

### 4 个关键端点

```javascript
// 1️⃣ 获取配置字段定义（前端用来生成表单）
GET /api/adapter-schema/:modelType
→ { success, type, fields: [...] }

// 2️⃣ 验证 API 配置是否有效
POST /api/validate-config
← { modelType, endpoint, apiKey, adapterConfig }
→ { success, message, data }

// 3️⃣ 生成内容（统一接口，支持所有 API）
POST /api/generate
← { configId, userInput }
→ { success, content: {...}, raw: {...} }

// 4️⃣ 获取系统支持的所有 API
GET /api/adapters
→ { success, adapters: {...}, supported: [...] }
```

---

## 📊 实际例子对比

### 用户添加阿里云配置

```
选择厂商: 阿里云
  ↓
后端返回 Schema:
  - 模型 (select): [qwen-turbo, qwen-plus, ...]
  - 温度 (slider): 0-2
  - Token (number): 1-8000
  ↓
用户填写:
  - 模型: qwen-turbo
  - 温度: 0.7
  - Token: 2000
  ↓
验证时，AlibabaAdapter 转换为:
{
  model: 'qwen-turbo',
  input: { messages: [{...}] },
  parameters: { temperature: 0.7, max_tokens: 2000 }
}
  ↓
API 返回响应
  ↓
AlibabaAdapter 转换回:
{
  success: true,
  content: { text: 'Generated text...' }
}
```

### 用户添加 ComfyUI 配置

```
选择厂商: ComfyUI
  ↓
后端返回 Schema:
  - 服务器地址 (text)
  - 工作流文件 (select): [text2image.json, ...]
  - 节点映射 (advanced):
    * 正向提示词节点ID (number)
    * 反向提示词节点ID (number)
    * 种子节点ID (number)
  ↓
用户填写:
  - 服务器: 127.0.0.1:8188
  - 工作流: text2image.json
  - 正向提示词节点ID: 6
  - 反向提示词节点ID: 7
  - 种子节点ID: 3
  ↓
验证时，ComfyUIAdapter 转换为:
{
  prompt: {
    6: { inputs: { text: 'User prompt...' } },
    7: { inputs: { text: '' } },
    3: { inputs: { seed: 12345 } },
    ...
  }
}
  ↓
ComfyUI 返回响应
  ↓
ComfyUIAdapter 转换回:
{
  success: true,
  content: { taskId: 'xxx', outputs: {...} }
}
```

---

## 🎨 前端表单字段类型

| 类型 | 说明 | 例子 |
|------|------|------|
| `text` | 文本输入 | API Key、服务器地址 |
| `number` | 数字输入 | Token 数、并发数 |
| `select` | 下拉选择 | 模型名称、工作流文件 |
| `slider` | 滑块 | 温度、Top P |
| `advanced` | 嵌套字段 | 节点映射（多个子字段） |

---

## 📁 代码结构

```
src/utils/adapters/
├── APIAdapter.js          # ← 所有适配器的基类
├── AdapterFactory.js      # ← 工厂类，负责创建适配器
├── AlibabaAdapter.js      # ← 阿里云实现
├── OpenAIAdapter.js       # ← OpenAI 实现
├── AnthropicAdapter.js    # ← Claude 实现
├── DeepSeekAdapter.js     # ← DeepSeek 实现
└── ComfyUIAdapter.js      # ← ComfyUI 实现（本地）

public/
└── api-config.html        # ← 前端配置页（需要集成动态表单）

server-simple.js           # ← 后端路由
```

---

## 🚀 实现步骤（优先级排序）

### Phase 1: 核心架构 (基础)
- [ ] 实现 `APIAdapter` 基类
- [ ] 实现 `AdapterFactory` 工厂类
- [ ] 实现阿里云适配器 (`AlibabaAdapter`)

### Phase 2: API 支持 (中期)
- [ ] 实现 OpenAI 适配器
- [ ] 实现 Anthropic 适配器
- [ ] 实现 DeepSeek 适配器

### Phase 3: 本地支持 (后期)
- [ ] 实现 ComfyUI 适配器
- [ ] 工作流文件管理

### Phase 4: 前端集成 (持续)
- [ ] 动态表单渲染引擎
- [ ] 表单字段生成逻辑
- [ ] 验证结果展示

### Phase 5: 优化 (可选)
- [ ] 配置导入导出
- [ ] 预设配置模板
- [ ] 使用统计和分析

---

## 💪 主要优势

✅ **灵活** - 添加新 API 只需实现一个适配器，无需修改其他代码
✅ **易用** - 前端自动适应不同 API 的配置需求
✅ **可维护** - 每个 API 的代码独立，修改互不影响
✅ **可测试** - 每个适配器可独立单元测试
✅ **可扩展** - 支持无限数量的 API 厂商

---

## 📚 详细文档

| 文档 | 页数 | 描述 |
|------|------|------|
| `API_ADAPTER_DESIGN.md` | 676 | 架构设计的完整说明 |
| `API_ADAPTER_IMPLEMENTATION.md` | 725 | 完整的代码实现示例 |
| `FRONTEND_ADAPTER_INTEGRATION.md` | 811 | 前端交互和表单渲染 |
| `ADAPTER_QUICK_REFERENCE.md` | 609 | 快速参考和对比 |

---

## 🎯 关键决策点

### 问题 1: 前端如何知道显示哪些字段？
**答**: 后端通过 `getConfigSchema()` 返回字段定义，前端根据此动态生成表单

### 问题 2: 如何统一不同 API 的请求格式？
**答**: 每个适配器的 `transformRequest()` 负责转换

### 问题 3: 如何统一不同 API 的响应格式？
**答**: 每个适配器的 `transformResponse()` 负责转换

### 问题 4: 如何验证 API 配置是否有效？
**答**: 每个适配器的 `validateConnection()` 进行实际 API 调用测试

---

## 🔑 下一步

1. **选择一个 API** - 从阿里云或 OpenAI 开始
2. **实现基础类** - `APIAdapter` 和 `AdapterFactory`
3. **实现第一个适配器** - 选择的 API
4. **添加后端路由** - `/api/adapter-schema/:modelType` 等
5. **前端集成** - 动态表单渲染
6. **测试验证** - 实际调用 API 进行测试
7. **逐步扩展** - 添加更多 API 支持

---

**设计完毕！这个架构可以完全满足您的需求，支持任意数量的 API 厂商。** 🎉
