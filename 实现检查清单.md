# API 适配器架构实施清单

## 📋 总体计划

这个文档用于追踪适配器架构的实施进度。

---

## Phase 1: 核心框架实现 ⭐ (优先级：最高)

### 1.1 创建基础适配器类

- [ ] 创建文件: `src/utils/adapters/APIAdapter.js`
- [ ] 实现基础接口:
  - [ ] `async validateConnection(config)`
  - [ ] `transformRequest(userInput, adapterConfig)`
  - [ ] `transformResponse(apiResponse)`
  - [ ] `getConfigSchema()`
  - [ ] `getAdapterInfo()`
- [ ] 添加 JSDoc 文档注释
- [ ] 单元测试: `test/adapters/APIAdapter.test.js`

**预计工作量**: 2-3 小时
**难度**: ⭐ (容易)

### 1.2 实现适配器工厂类

- [ ] 创建文件: `src/utils/adapters/AdapterFactory.js`
- [ ] 实现方法:
  - [ ] `static getAdapter(modelType)`
  - [ ] `static getSchema(modelType)`
  - [ ] `static getSupportedTypes()`
  - [ ] `static getAllAdapterInfo()`
  - [ ] `static registerAdapter(type, AdapterClass)`
- [ ] 错误处理（未知类型时）
- [ ] 单元测试: `test/adapters/AdapterFactory.test.js`

**预计工作量**: 1-2 小时
**难度**: ⭐ (容易)

### 1.3 实现阿里云适配器

- [ ] 创建文件: `src/utils/adapters/AlibabaAdapter.js`
- [ ] 继承 `APIAdapter`
- [ ] 实现方法:
  - [ ] `getAdapterInfo()`
  - [ ] `async validateConnection(config)` - 支持三种类型的验证
    - [ ] TTS 验证 (multimodal-generation)
    - [ ] 文生图验证 (text2image - 异步轮询)
    - [ ] 文本生成验证 (text-generation)
  - [ ] `transformRequest(userInput, adapterConfig)`
  - [ ] `transformResponse(apiResponse)`
  - [ ] `getConfigSchema()`
- [ ] 添加超时保护 (60 秒)
- [ ] 完整的错误处理
- [ ] 单元测试: `test/adapters/AlibabaAdapter.test.js`
- [ ] 集成测试: 实际调用阿里云 API

**预计工作量**: 4-6 小时
**难度**: ⭐⭐ (中等)

### Phase 1 检查清单

- [ ] 所有文件已创建
- [ ] 代码符合项目风格指南
- [ ] 所有方法都有文档注释
- [ ] 单元测试通过
- [ ] 无 ESLint 错误

**Phase 1 完成条件**: 基础框架可以工作，支持阿里云 API

---

## Phase 2: API 适配器实现 (优先级：高)

### 2.1 实现 OpenAI 适配器

- [ ] 创建文件: `src/utils/adapters/OpenAIAdapter.js`
- [ ] 实现方法:
  - [ ] `getAdapterInfo()`
  - [ ] `async validateConnection(config)`
  - [ ] `transformRequest(userInput, adapterConfig)`
  - [ ] `transformResponse(apiResponse)`
  - [ ] `getConfigSchema()`
- [ ] 支持 GPT-3.5, GPT-4, GPT-4-Turbo 等模型
- [ ] 参数映射: temperature, top_p, max_tokens 等
- [ ] 错误处理 (API 限流、余额不足等)
- [ ] 单元测试

**预计工作量**: 3-4 小时
**难度**: ⭐⭐ (中等)

### 2.2 实现 Anthropic 适配器

- [ ] 创建文件: `src/utils/adapters/AnthropicAdapter.js`
- [ ] 实现方法:
  - [ ] `getAdapterInfo()`
  - [ ] `async validateConnection(config)`
  - [ ] `transformRequest(userInput, adapterConfig)`
  - [ ] `transformResponse(apiResponse)`
  - [ ] `getConfigSchema()`
- [ ] 支持 Claude 3 系列模型
- [ ] 注意事项:
  - [ ] API Key 位置不同 (header vs query)
  - [ ] 消息格式中的 system 角色处理
  - [ ] Version 头部管理
- [ ] 单元测试

**预计工作量**: 2-3 小时
**难度**: ⭐⭐ (中等)

### 2.3 实现 DeepSeek 适配器

- [ ] 创建文件: `src/utils/adapters/DeepSeekAdapter.js`
- [ ] 实现方法:
  - [ ] `getAdapterInfo()`
  - [ ] `async validateConnection(config)`
  - [ ] `transformRequest(userInput, adapterConfig)`
  - [ ] `transformResponse(apiResponse)`
  - [ ] `getConfigSchema()`
- [ ] 注意: DeepSeek API 兼容 OpenAI
  - [ ] 可能复用部分 OpenAI 代码
  - [ ] 端点和模型列表不同
- [ ] 单元测试

**预计工作量**: 2 小时
**难度**: ⭐ (容易，可复用 OpenAI 代码)

### Phase 2 检查清单

- [ ] 所有适配器已创建
- [ ] 所有单元测试通过
- [ ] 所有适配器都能正确验证 API 配置
- [ ] 没有重复代码（提取公共方法）
- [ ] 文档完整

**Phase 2 完成条件**: 支持所有云端 API (阿里云、OpenAI、Anthropic、DeepSeek)

---

## Phase 3: ComfyUI 适配器实现 (优先级：中)

### 3.1 实现 ComfyUI 适配器

- [ ] 创建文件: `src/utils/adapters/ComfyUIAdapter.js`
- [ ] 实现方法:
  - [ ] `getAdapterInfo()`
  - [ ] `async validateConnection(config)` - 检查服务和工作流
  - [ ] `transformRequest(userInput, adapterConfig)` - 修改工作流
  - [ ] `transformResponse(apiResponse)` - 提取输出
  - [ ] `getConfigSchema()` - 包括节点映射字段
- [ ] 工作流文件管理:
  - [ ] 从配置中加载工作流文件
  - [ ] 修改节点输入值
  - [ ] 验证工作流结构
- [ ] 节点 ID 映射:
  - [ ] promptPositive, promptNegative
  - [ ] seed, steps, cfg
  - [ ] 其他自定义节点
- [ ] 异步处理:
  - [ ] 等待任务完成
  - [ ] 轮询查询结果
  - [ ] 超时管理
- [ ] 单元测试

**预计工作量**: 4-5 小时
**难度**: ⭐⭐⭐ (较难，涉及工作流管理)

### 3.2 工作流文件管理

- [ ] 创建工作流目录: `comfyui_workflows/`
- [ ] 创建工作流文件:
  - [ ] `text2image_anime.json`
  - [ ] `text2image_realistic.json`
  - [ ] `text2video.json`
  - [ ] `voice_generation.json`
  - [ ] 其他必要工作流
- [ ] 创建工作流元数据文件: `workflows.json`
  - [ ] 定义可用工作流列表
  - [ ] 记录节点 ID 映射
  - [ ] 参数配置
- [ ] 文档: 如何添加新工作流

**预计工作量**: 2-3 小时
**难度**: ⭐⭐ (中等，主要是配置)

### Phase 3 检查清单

- [ ] ComfyUI 适配器完整实现
- [ ] 所有工作流文件已创建
- [ ] 单元测试通过
- [ ] 能正确加载和修改工作流
- [ ] 异步处理正常工作
- [ ] 文档完整

**Phase 3 完成条件**: 支持本地 ComfyUI API

---

## Phase 4: 后端路由集成 (优先级：高)

### 4.1 添加后端路由

- [ ] 在 `server-simple.js` 中添加:
  - [ ] `GET /api/adapters` - 获取所有适配器信息
  - [ ] `GET /api/adapter-schema/:modelType` - 获取配置 Schema
  - [ ] `POST /api/validate-config` - 验证 API 配置
  - [ ] `POST /api/generate` - 统一生成接口
  - [ ] `POST /api/api-configs` - 保存配置 (可复用现有逻辑)
  - [ ] `GET /api/api-configs/:id` - 获取配置
  - [ ] `PUT /api/api-configs/:id` - 更新配置
  - [ ] `DELETE /api/api-configs/:id` - 删除配置

### 4.2 实现逻辑

- [ ] 验证端点:
  - [ ] 检查必填字段
  - [ ] 调用对应适配器的 validateConnection()
  - [ ] 返回验证结果和示例输出
- [ ] 生成端点:
  - [ ] 获取配置和用户输入
  - [ ] 调用 transformRequest()
  - [ ] 实际调用 API
  - [ ] 调用 transformResponse()
  - [ ] 返回统一格式
- [ ] 错误处理:
  - [ ] API 错误
  - [ ] 网络错误
  - [ ] 超时处理
  - [ ] 有意义的错误消息

### 4.3 测试

- [ ] 使用 Postman 或 curl 测试所有端点
- [ ] 测试各种 API 类型
- [ ] 测试错误情况 (无效密钥、网络错误等)
- [ ] 性能测试 (超时、并发等)

**预计工作量**: 3-4 小时
**难度**: ⭐⭐ (中等)

---

## Phase 5: 前端集成 (优先级：高)

### 5.1 动态表单渲染引擎

- [ ] 在 `public/api-config.html` 中添加:
  - [ ] `loadAdapterSchema(modelType)` - 获取 Schema
  - [ ] `renderDynamicFields(fields)` - 渲染表单字段
  - [ ] `createFormField(field)` - 创建单个字段
  - [ ] `getFormData()` - 收集表单数据
  - [ ] `extractAdapterConfig()` - 提取适配器配置

### 5.2 实现字段类型

- [ ] `text` - 文本输入框
  - [ ] 支持 placeholder
  - [ ] 支持默认值
  - [ ] 支持必填验证
- [ ] `number` - 数字输入框
  - [ ] 支持 min/max
  - [ ] 支持默认值
- [ ] `select` - 下拉列表
  - [ ] 支持选项列表
  - [ ] 支持默认值
  - [ ] 支持 API 动态获取选项
- [ ] `slider` - 滑块
  - [ ] 支持 min/max/step
  - [ ] 显示当前值
  - [ ] 实时更新显示
- [ ] `advanced` - 高级配置（嵌套字段）
  - [ ] 支持多层嵌套
  - [ ] 手风琴式展开
  - [ ] 递归渲染子字段

### 5.3 验证和保存逻辑

- [ ] `validateAPIConfig()` - 验证 API 配置
  - [ ] 收集表单数据
  - [ ] 发送到 `/api/validate-config`
  - [ ] 显示验证结果
  - [ ] 根据结果类型显示不同内容 (文本、音频、图片等)
- [ ] `saveAPIConfig()` - 保存配置
  - [ ] 验证表单有效性
  - [ ] 提交到后端
  - [ ] 显示成功/失败消息
  - [ ] 刷新配置列表

### 5.4 UI 改进

- [ ] 错误消息显示:
  - [ ] 清晰的错误提示
  - [ ] 建议的解决方案
- [ ] 成功消息显示:
  - [ ] 验证成功提示
  - [ ] 生成内容预览 (文本、音频、图片)
- [ ] 加载状态:
  - [ ] 禁用按钮
  - [ ] 显示加载动画
  - [ ] 显示进度信息
- [ ] 响应式设计:
  - [ ] 手机/平板适配
  - [ ] 表单响应式布局

**预计工作量**: 6-8 小时
**难度**: ⭐⭐⭐ (较难，涉及 DOM 操作和事件处理)

### Phase 5 检查清单

- [ ] 所有字段类型都能正确渲染
- [ ] 验证功能正常工作
- [ ] 保存功能正常工作
- [ ] 显示清晰的验证结果
- [ ] 错误处理完善
- [ ] UI 美观易用
- [ ] 响应式设计工作正常

**Phase 5 完成条件**: 前端完全集成动态表单

---

## Phase 6: 测试和优化 (优先级：中)

### 6.1 单元测试

- [ ] 所有适配器的单元测试
- [ ] AdapterFactory 的单元测试
- [ ] 覆盖率 > 80%

### 6.2 集成测试

- [ ] 阿里云 API 的实际调用测试
- [ ] OpenAI API 的实际调用测试
- [ ] ComfyUI API 的实际调用测试
- [ ] 各种场景的端到端测试

### 6.3 性能优化

- [ ] 缓存 Schema，减少 API 调用
- [ ] 异步加载字段定义
- [ ] 表单渲染优化（虚拟滚动等）
- [ ] API 调用超时优化

### 6.4 用户体验优化

- [ ] 添加更多验证提示
- [ ] 支持配置导入导出
- [ ] 添加预设配置模板
- [ ] 历史记录功能

**预计工作量**: 4-6 小时
**难度**: ⭐⭐ (中等)

---

## Phase 7: 文档和示例 (优先级：低)

### 7.1 代码文档

- [ ] APIAdapter 接口文档
- [ ] 每个适配器的实现说明
- [ ] 前端 API 文档

### 7.2 用户指南

- [ ] 快速入门指南
- [ ] 各 API 厂商的配置步骤
- [ ] 常见问题解答
- [ ] 故障排查指南

### 7.3 示例代码

- [ ] API 验证的完整示例
- [ ] 内容生成的完整示例
- [ ] 自定义适配器的示例

**预计工作量**: 2-3 小时
**难度**: ⭐ (容易)

---

## 📊 总体时间估算

| Phase | 名称 | 工作量 | 难度 | 优先级 |
|-------|------|--------|------|--------|
| 1 | 核心框架 | 5-11小时 | ⭐-⭐⭐ | 最高 |
| 2 | API 适配器 | 7-10小时 | ⭐-⭐⭐ | 高 |
| 3 | ComfyUI | 6-8小时 | ⭐⭐⭐ | 中 |
| 4 | 后端路由 | 3-4小时 | ⭐⭐ | 高 |
| 5 | 前端集成 | 6-8小时 | ⭐⭐⭐ | 高 |
| 6 | 测试优化 | 4-6小时 | ⭐⭐ | 中 |
| 7 | 文档示例 | 2-3小时 | ⭐ | 低 |
| **总计** | **33-50小时** | **平均⭐⭐** | - |

### 快速实施路线 (最少功能)

如果您要快速上线，可以跳过部分内容：

1. ✅ Phase 1 (核心框架) - 必须
2. ✅ Phase 2 中的阿里云适配器 - 必须
3. ⏭️ Phase 2 其他适配器 - 可以后续添加
4. ⏭️ Phase 3 (ComfyUI) - 可选，根据需求
5. ✅ Phase 4 (后端路由) - 必须
6. ✅ Phase 5 (前端集成) - 必须
7. ⏭️ Phase 6/7 - 可选

**快速实施预计**: 15-20 小时

---

## 🎯 依赖关系

```
Phase 1 (核心框架)
    ↓
Phase 2 (API 适配器) + Phase 4 (后端路由)
    ↓
Phase 5 (前端集成)
    ↓
Phase 6 (测试优化)
    ↓
Phase 7 (文档示例)
```

> Phase 2/4/5 可以并行进行

---

## ✅ 验收标准

### 最小可行产品 (MVP)

- [ ] ✅ 支持阿里云 API (文生图、文生语音、文本生成)
- [ ] ✅ 动态表单配置
- [ ] ✅ API 验证功能
- [ ] ✅ 内容生成功能

### 完整产品

- [ ] ✅ 支持 4 个云端 API (阿里云、OpenAI、Anthropic、DeepSeek)
- [ ] ✅ 支持本地 ComfyUI
- [ ] ✅ 完整的测试覆盖
- [ ] ✅ 完整的文档
- [ ] ✅ 良好的用户体验

---

## 📝 进度追踪

使用此模板追踪实施进度：

```markdown
## 当前状态: [日期]

**完成的 Phase**: 1
**当前 Phase**: 2 (实现 OpenAI 适配器)
**进度**: 30% 完成

### 完成项:
- [x] Phase 1 全部完成
- [x] 阿里云适配器完成

### 进行中:
- [ ] OpenAI 适配器 (50% 完成)
- [ ] 单元测试编写中

### 待开始:
- [ ] Anthropic 适配器
- [ ] DeepSeek 适配器
- [ ] ComfyUI 适配器
- [ ] 后端路由
- [ ] 前端集成

### 问题和阻碍:
- 阿里云文生图异步轮询超时问题 (已解决)
- ...

### 下一步:
1. 完成 OpenAI 适配器
2. 开始 Anthropic 适配器
3. ...
```

---

**祝实施顺利！如有任何问题，请参考设计文档。** 🚀
