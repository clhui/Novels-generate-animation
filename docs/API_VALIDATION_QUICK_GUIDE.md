# API 配置验证功能 - 用户快速指南

## 🎯 功能简介

API 配置验证功能确保在保存配置前，API Key 和端点都是**有效和可用的**。这可以防止保存无效的配置导致后续使用失败。

## 📋 使用步骤

### 第一步：打开API管理页面
访问 http://localhost:3002/api-config.html

### 第二步：点击"添加API配置"或编辑现有配置

### 第三步：填写配置信息

**必填字段：**
- ✅ **配置名称** - 例如"我的阿里云API"
- ✅ **API类型** - 选择类型（文生图、文生视频、图生视频、AI润色）
- ✅ **模型类型** - 选择具体模型（通义千问、GPT-4、Claude等）
- ✅ **API端点** - 例如 https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation
- ✅ **API Key** - 从API服务提供商获取

**可选字段：**
- Secret Key - 某些API需要
- 额外配置 - JSON格式的高级配置

### 第四步：点击"🔍 验证API"按钮

![验证步骤](./docs/validate-step.png)

系统会：
1. 检查是否填了所有必要字段
2. 发送验证请求到后端
3. 后端尝试调用真实的API进行测试
4. 显示验证结果

### 第五步：根据验证结果处理

#### ✅ 验证成功
```
✅ API验证成功！配置有效
```
此时按钮变为绿色，显示"✅ 验证成功"

然后点击"**保存配置**"按钮保存配置

#### ❌ 验证失败
```
❌ API验证失败: API Key无效或无权限访问
```

根据错误消息检查和修改配置：

| 错误提示 | 原因 | 解决方案 |
|--------|------|--------|
| API Key无效或无权限访问 | 401/403错误 | 检查API Key是否正确，是否已过期 |
| API端点不存在 | 404错误 | 检查API端点URL是否正确 |
| 无法连接到服务器 | 连接拒绝 | 检查网络连接和防火墙设置 |
| DNS解析失败 | DNS错误 | 检查API端点URL拼写 |
| 连接超时 | 超时 | 检查网络，API可能响应缓慢 |

修改后重新点击"🔍 验证API"进行验证

## 🔑 API Key 获取指南

### 阿里云 - 通义千问/万相/视频

1. 访问 [阿里云DashScope](https://dashscope.aliyuncs.com/)
2. 登录账户
3. 点击"API-KEY管理"
4. 创建新的API Key或复制已有的
5. 复制到配置表单中

**API端点：**
- 通义千问: `https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation`
- 通义万相: `https://dashscope.aliyuncs.com/api/v1/services/aigc/image-generation/generation`
- 通义视频: `https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/generation`

### OpenAI - GPT-4 / DALL-E 3

1. 访问 [OpenAI API Keys](https://platform.openai.com/account/api-keys)
2. 登录OpenAI账户
3. 点击"Create new secret key"
4. 复制生成的API Key
5. 确保账户有足够的余额

**API端点：**
- GPT-4: `https://api.openai.com/v1/chat/completions`
- DALL-E 3: `https://api.openai.com/v1/images/generations`

### Anthropic - Claude

1. 访问 [Anthropic Console](https://console.anthropic.com/)
2. 登录Anthropic账户
3. 前往"API Keys"页面
4. 点击"Create Key"
5. 复制生成的API Key

**API端点：**
- Claude: `https://api.anthropic.com/v1/messages`

### ComfyUI - 本地部署

ComfyUI是本地运行的，**不需要API Key**

**步骤：**
1. 在本地安装并运行ComfyUI
2. 默认地址: `http://localhost:8188`
3. 在配置中设置此地址
4. API Key 字段可以留空

## ⚙️ 验证的工作原理

### 验证过程流程

```
用户点击"验证API"
        ↓
前端检查必要字段
        ↓
字段完整？ ─ 否 ─→ 显示错误（缺少XXX字段）
        ↓ 是
发送验证请求
        ↓
后端根据模型类型验证 ─→ 调用真实API测试
        ↓
API响应？
  ├─ 成功 ─→ 返回 { success: true }
  └─ 失败 ─→ 返回 { success: false, message: "错误原因" }
        ↓
前端显示结果
```

### 支持的验证方式

| 模型类型 | 验证方式 | 需要 |
|---------|--------|------|
| 通义千问 | 调用Chat API（小模型测试） | 有效的API Key |
| GPT-4 | 调用Chat Completions API | 有效的API Key + 账户余额 |
| Claude | 调用Messages API | 有效的API Key |
| ComfyUI | 检查服务可用性 | 服务运行中 |
| 其他 | HTTP连接测试 | 端点可访问 |

## ⚡ 快速检查清单

保存配置前，确保：

- [ ] 配置名称已填写
- [ ] API类型已选择
- [ ] 模型类型已选择
- [ ] API端点URL正确
- [ ] API Key已正确输入
- [ ] 点击过"🔍 验证API"按钮
- [ ] 验证显示"✅ 成功"结果
- [ ] 网络连接正常

然后才能点击"保存配置"

## 🔒 安全说明

- ✅ API Key 在表单中使用密码框显示（隐藏）
- ✅ 验证请求仅包含测试数据，不会发送实际内容
- ✅ 验证只测试API连接，不消耗主要配额
- ✅ 但频繁验证可能受到API rate limit影响

## 🆘 常见问题

### Q: 验证一直显示"连接超时"
**A:** 
- 检查网络连接是否正常
- 尝试用浏览器直接访问API端点（会显示错误，但说明连接到了）
- 检查防火墙是否阻止了HTTPS连接

### Q: 显示"API Key无效"，但我确认Key是对的
**A:**
- 确认API Key是否已复制完整
- 在API Key是否添加了多余的空格
- 检查API Key是否已过期
- 在API提供商官网重新生成一个新的Key

### Q: ComfyUI验证失败
**A:**
- 确认ComfyUI是否在本地运行（`http://localhost:8188`）
- 检查ComfyUI是否启用了API端点
- 查看ComfyUI的控制台输出是否有错误

### Q: 验证通过但实际使用时失败
**A:**
- API可能有使用限制（rate limit、并发限制等）
- 可能超出了账户配额
- 可能变更了API端点或Key
- 重新验证一次配置

## 💡 最佳实践

1. **使用有意义的配置名称**
   - ✅ 好: "生产环境-阿里云-通义千问"
   - ❌ 差: "API1", "test"

2. **保存多个备用配置**
   - 为同一种模型配置多个API
   - 如果一个失效，可快速切换到另一个

3. **定期验证配置**
   - 编辑配置后重新验证
   - 如果API使用失败，先验证配置

4. **记录API Key的来源**
   - 知道Key来自哪个账户
   - 便于后续维护和更新

## 📞 获取帮助

如果问题仍未解决：
1. 查阅 [API_VALIDATION_FEATURE.md](./API_VALIDATION_FEATURE.md) 详细文档
2. 运行测试脚本: `node test-api-validation.js`
3. 检查服务器日志了解验证请求的详细信息

---

**现在您已准备好使用验证功能！** ✨
