# AI大模型API管理系统使用指南

## 📋 功能概述

本系统提供了一个集中化的 AI 大模型 API 管理界面，支持管理以下类型的 API：

### 支持的API类型

1. **文生图 (Text to Image)**
   - 通过文字描述生成图像
   - 支持模型：DALL-E 3、Midjourney、通义万相、腾讯混元、Stable Diffusion
   - 用途：生成分镜头的第一帧图像

2. **文生视频 (Text to Video)**
   - 通过文字描述生成视频
   - 支持模型：Runway Gen-3、Pika、通义视频、腾讯播放、字节飞梦
   - 用途：直接从文本生成完整视频

3. **图生视频 (Image to Video)**
   - 基于图像生成视频
   - 支持模型：Runway Gen-3、Pika、通义视频、腾讯播放
   - 用途：将分镜头概念图转换为动画视频

4. **AI润色 (Polish)**
   - 使用大语言模型对文本进行润色和修改建议
   - 支持模型：GPT-4、Claude、通义千问、腾讯混元、Llama
   - 用途：改进小说内容的表述

---

## 🚀 快速开始

### 1. 访问API管理页面

打开浏览器访问：`http://localhost:3002/api-config.html`

### 2. 添加新的API配置

点击 **"+ 添加新API配置"** 按钮，填写以下信息：

| 字段 | 说明 | 示例 |
|------|------|------|
| **配置名称** | 此配置的描述名称 | 阿里通义千问 |
| **API类型** | 选择API的功能类型 | AI润色 |
| **模型类型** | 选择具体的模型 | 通义千问 |
| **API端点/URL** | API的访问地址 | https://dashscope.aliyuncs.com/api/v1/... |
| **API Key** | 认证密钥 | sk-abc123def456 |
| **Secret Key** | 密钥（可选） | secret-key-xyz789 |
| **额外配置** | JSON格式的额外参数 | `{"model":"qwen-max","temperature":0.7}` |
| **启用此配置** | 是否立即启用 | ✓ |

### 3. 配置示例

#### 示例1：阿里通义千问（AI润色）
```json
{
  "name": "阿里通义千问",
  "apiType": "polish",
  "modelType": "通义千问",
  "endpoint": "https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation",
  "apiKey": "你的API_KEY",
  "secretKey": "你的SECRET_KEY",
  "extraConfig": {
    "model": "qwen-max",
    "temperature": 0.7,
    "topP": 0.9,
    "maxTokens": 2048
  },
  "enabled": true
}
```

#### 示例2：通义万相（文生图）
```json
{
  "name": "通义万相",
  "apiType": "text2image",
  "modelType": "通义万相",
  "endpoint": "https://dashscope.aliyuncs.com/api/v1/services/aigc/image-generation/generation",
  "apiKey": "你的API_KEY",
  "secretKey": "你的SECRET_KEY",
  "extraConfig": {
    "model": "wanx-v1",
    "size": "1024*1024",
    "style": "photo",
    "n": 1
  },
  "enabled": true
}
```

#### 示例3：Runway Gen-3（文生视频）
```json
{
  "name": "Runway Gen-3",
  "apiType": "text2video",
  "modelType": "Runway Gen-3",
  "endpoint": "https://api.runwayml.com/v1/generate",
  "apiKey": "你的API_KEY",
  "extraConfig": {
    "model": "gen3",
    "duration": 10,
    "fps": 24,
    "resolution": "1280x720"
  },
  "enabled": true
}
```

---

## 🔧 管理操作

### 查看所有配置

使用标签栏快速过滤：
- **全部配置** - 显示所有已配置的API
- **文生图** - 只显示文生图类型的API
- **文生视频** - 只显示文生视频类型的API
- **图生视频** - 只显示图生视频类型的API
- **AI润色** - 只显示AI润色类型的API

### 编辑配置

1. 找到要编辑的API卡片
2. 点击 **"编辑"** 按钮
3. 修改所需的信息
4. 点击 **"保存配置"**

### 启用/禁用配置

- 点击 **"启用"** 或 **"禁用"** 按钮来切换配置的状态
- 禁用的配置不会在调用时被使用

### 删除配置

1. 找到要删除的API卡片
2. 点击 **"删除"** 按钮
3. 确认删除操作

---

## 💾 数据库结构

API配置数据存储在 SQLite 数据库的 `api_configs` 表中：

```sql
CREATE TABLE api_configs (
  id TEXT PRIMARY KEY,              -- 唯一ID
  name TEXT NOT NULL,               -- 配置名称
  api_type TEXT NOT NULL,           -- API类型（text2image/text2video/image2video/polish）
  model_type TEXT NOT NULL,         -- 模型类型
  endpoint TEXT NOT NULL,           -- API端点
  api_key TEXT NOT NULL,            -- API Key
  secret_key TEXT,                  -- Secret Key（可选）
  extra_config TEXT,                -- 额外配置（JSON格式）
  enabled INTEGER DEFAULT 1,        -- 是否启用（0=禁用，1=启用）
  created_at DATETIME,              -- 创建时间
  updated_at DATETIME               -- 更新时间
)
```

---

## 🔌 API接口

### 获取所有配置

```bash
GET /api/configs
```

响应示例：
```json
[
  {
    "id": "1761407824314",
    "name": "阿里通义千问",
    "apiType": "polish",
    "modelType": "通义千问",
    "endpoint": "https://dashscope.aliyuncs.com/...",
    "apiKey": "sk-abc123def456",
    "secretKey": "secret-key-xyz789",
    "extraConfig": {
      "model": "qwen-max",
      "temperature": 0.7
    },
    "enabled": true,
    "createdAt": "2025-10-25 15:57:04",
    "updatedAt": "2025-10-25 15:57:04"
  }
]
```

### 获取特定API类型的配置

```bash
GET /api/configs?type=text2image
```

### 创建新配置

```bash
POST /api/configs
Content-Type: application/json

{
  "name": "新配置",
  "apiType": "text2image",
  "modelType": "DALL-E 3",
  "endpoint": "https://api.openai.com/...",
  "apiKey": "sk-...",
  "enabled": true
}
```

### 更新配置

```bash
PUT /api/configs/{id}
Content-Type: application/json

{
  "name": "更新后的名称",
  "endpoint": "https://new-endpoint.com/...",
  "enabled": false
}
```

### 删除配置

```bash
DELETE /api/configs/{id}
```

---

## 🎯 最佳实践

### 1. 安全存储API密钥

- ✅ 使用环境变量存储敏感信息
- ✅ 定期更换API密钥
- ✅ 不在代码中硬编码API密钥

### 2. 多模型配置

建议为每个API类型配置多个模型，实现以下优势：
- 提高可用性（一个API失败可切换其他）
- 优化成本（选择最经济的模型）
- 测试不同的AI模型效果

### 3. 配置管理

- 为每个配置使用清晰的名称
- 定期审查和更新配置
- 禁用不使用的配置而非删除

### 4. 额外配置参数

根据不同API的需求设置参数：

**文生图参数示例：**
```json
{
  "size": "1024x1024",
  "style": "photo",
  "quality": "hd",
  "n": 1
}
```

**文生视频参数示例：**
```json
{
  "duration": 10,
  "fps": 24,
  "resolution": "1280x720",
  "model": "gen3"
}
```

**AI润色参数示例：**
```json
{
  "model": "gpt-4",
  "temperature": 0.7,
  "topP": 0.9,
  "maxTokens": 2048
}
```

---

## 📝 常见问题

### Q1: 如何获取API Key？

各平台的获取方式：
- **OpenAI**: https://platform.openai.com/api-keys
- **阿里云**: https://dashscope.console.aliyun.com/
- **Runway**: https://app.runwayml.com/settings/api-keys
- **Midjourney**: 通过Discord Bot获取

### Q2: 如何测试API配置是否有效？

1. 创建配置后，会显示在列表中
2. 前端应用会调用此API进行实际请求
3. 查看浏览器控制台或服务器日志检查错误

### Q3: 支持多个相同类型的API吗？

是的！可以为同一API类型配置多个不同的模型：
- 为文生图配置 DALL-E 3 和 Midjourney
- 为AI润色配置 GPT-4 和 Claude
- 应用层可根据需求选择不同的配置

### Q4: Secret Key是必需的吗？

不是。有些API只需要API Key，Secret Key是可选的。但某些阿里云服务需要两个都提供。

---

## 🔄 与系统集成

### 在润色模块中使用

```javascript
// 获取启用的AI润色配置
const configs = await fetch('/api/configs').then(r => r.json());
const polishConfigs = configs.filter(c => c.apiType === 'polish' && c.enabled);

// 选择第一个启用的配置进行调用
const config = polishConfigs[0];
// 使用 config.endpoint, config.apiKey 等进行API调用
```

### 在素材生成中使用

```javascript
// 获取启用的文生图配置
const imageConfigs = configs.filter(c => c.apiType === 'text2image' && c.enabled);

// 使用API Key调用文生图
const response = await fetch(imageConfig.endpoint, {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${imageConfig.apiKey}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    prompt: '用户输入的提示词',
    ...imageConfig.extraConfig
  })
});
```

---

## 📞 技术支持

如有问题，请：
1. 检查API端点是否正确
2. 验证API Key是否有效
3. 查看服务器日志获取更详细的错误信息
4. 联系API提供商的技术支持

---

**版本**: 1.0  
**最后更新**: 2025-10-25  
**维护人**: 小说生成动画片系统团队
