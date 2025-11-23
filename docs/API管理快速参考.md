# 🚀 AI API管理系统 - 快速参考

## 📍 访问地址
- **管理界面**: http://localhost:3002/api-config.html
- **API基础路由**: http://localhost:3002/api/configs

---

## 📋 API 配置类型速查表

| 类型 | API类型 | 支持模型 | 主要用途 |
|------|--------|---------|---------|
| **文生图** | `text2image` | DALL-E 3、Midjourney、通义万相、腾讯混元、Stable Diffusion | 生成分镜头首帧、概念图 |
| **文生视频** | `text2video` | Runway Gen-3、Pika、通义视频、腾讯播放、字节飞梦 | 直接从文本生成视频 |
| **图生视频** | `image2video` | Runway Gen-3、Pika、通义视频、腾讯播放 | 将图像转换为视频 |
| **AI润色** | `polish` | GPT-4、Claude、通义千问、腾讯混元、Llama | 改进小说文本质量 |

---

## 🔧 快速操作

### 1️⃣ 添加 API 配置

```bash
# PowerShell 示例
$body = @{
    name='我的API'
    apiType='text2image'
    modelType='DALL-E 3'
    endpoint='https://api.openai.com/v1/images/generations'
    apiKey='sk-your-key-here'
    enabled=$true
} | ConvertTo-Json -Compress

Invoke-WebRequest -Uri http://localhost:3002/api/configs `
    -Method POST `
    -ContentType 'application/json; charset=utf-8' `
    -Body $body
```

### 2️⃣ 查看所有配置

```bash
Invoke-WebRequest -Uri http://localhost:3002/api/configs -Method GET
```

### 3️⃣ 更新配置

```bash
$body = @{
    name='更新后的名称'
    enabled=$false
} | ConvertTo-Json -Compress

Invoke-WebRequest -Uri http://localhost:3002/api/configs/1761407824314 `
    -Method PUT `
    -ContentType 'application/json; charset=utf-8' `
    -Body $body
```

### 4️⃣ 删除配置

```bash
Invoke-WebRequest -Uri http://localhost:3002/api/configs/1761407824314 -Method DELETE
```

---

## 💡 配置示例库

### 🎨 文生图 - 通义万相

```json
{
  "name": "阿里通义万相",
  "apiType": "text2image",
  "modelType": "通义万相",
  "endpoint": "https://dashscope.aliyuncs.com/api/v1/services/aigc/image-generation/generation",
  "apiKey": "YOUR_API_KEY",
  "extraConfig": {
    "model": "wanx-v1",
    "size": "1024*1024",
    "style": "photo",
    "n": 1
  }
}
```

### 🎬 文生视频 - Runway

```json
{
  "name": "Runway Gen-3",
  "apiType": "text2video",
  "modelType": "Runway Gen-3",
  "endpoint": "https://api.runwayml.com/v1/generate",
  "apiKey": "YOUR_API_KEY",
  "extraConfig": {
    "model": "gen3",
    "duration": 10,
    "fps": 24,
    "resolution": "1280x720"
  }
}
```

### ✏️ AI润色 - 通义千问

```json
{
  "name": "阿里通义千问",
  "apiType": "polish",
  "modelType": "通义千问",
  "endpoint": "https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation",
  "apiKey": "YOUR_API_KEY",
  "secretKey": "YOUR_SECRET_KEY",
  "extraConfig": {
    "model": "qwen-max",
    "temperature": 0.7,
    "topP": 0.9,
    "maxTokens": 2048
  }
}
```

---

## 🗂️ 数据库表结构

```sql
CREATE TABLE api_configs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  api_type TEXT NOT NULL,           -- text2image|text2video|image2video|polish
  model_type TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  api_key TEXT NOT NULL,
  secret_key TEXT,                  -- 可选
  extra_config TEXT,                -- JSON格式
  enabled INTEGER DEFAULT 1,
  created_at DATETIME,
  updated_at DATETIME
)
```

---

## 🔐 安全建议

- ✅ 使用环境变量存储API密钥
- ✅ 定期更新和轮换密钥
- ✅ 只启用需要的配置
- ✅ 定期审查配置列表

---

## 📂 文件位置

| 文件 | 路径 |
|------|------|
| DAO类 | `/src/db/apiConfig.js` |
| 前端界面 | `/public/api-config.html` |
| 详细指南 | `/API管理系统使用指南.md` |
| 数据库 | `/data/novels.db` |

---

## 🎯 常用场景

### 场景1：为不同任务配置不同模型

```
文生图: 
  ├─ DALL-E 3 (高质量, 价格较高)
  ├─ 通义万相 (均衡, 价格中等)
  └─ Stable Diffusion (开源, 价格低)

选择策略: 重要内容用DALL-E 3，普通内容用其他
```

### 场景2：实现模型故障转移

```javascript
// 获取启用的文生图配置列表
const configs = await fetch('/api/configs').then(r => r.json());
const imageConfigs = configs.filter(c => 
  c.apiType === 'text2image' && c.enabled
);

// 依次尝试，直到成功
for (const config of imageConfigs) {
  try {
    const result = await generateImage(config);
    return result;
  } catch (e) {
    console.log(`${config.name} 失败，尝试下一个...`);
  }
}
```

### 场景3：成本优化

```javascript
// 选择性使用不同模型以优化成本
const config = useHighQuality 
  ? configs.find(c => c.modelType === 'DALL-E 3')
  : configs.find(c => c.modelType === 'Stable Diffusion');
```

---

## ❓ 常见问题

**Q: 可以配置多个相同类型的API吗?**
> 是的，完全支持。可以为同一类型配置多个模型实现多选择或故障转移。

**Q: 如何在应用中调用这些API?**
> 获取配置后，使用其中的 `endpoint` 和 `apiKey` 调用对应的API即可。

**Q: Secret Key 必须填写吗?**
> 不是。某些API只需要 API Key。如果阿里云服务需要，才填写 Secret Key。

**Q: 禁用配置会怎样?**
> 禁用后，应用在调用时应跳过此配置，选择其他启用的配置。

**Q: 可以导出/导入配置吗?**
> 当前版本不支持，建议使用数据库备份功能。

---

## 🔄 与项目其他模块的集成

### 在润色模块中的用法
```javascript
const config = await ApiConfigManager.getConfig('polish');
const polishedText = await callAI(config, textToPolish);
```

### 在素材生成中的用法
```javascript
const config = await ApiConfigManager.getConfig('text2image');
const imageUrl = await generateImage(config, prompt);
```

### 在剧集生成中的用法
```javascript
const config = await ApiConfigManager.getConfig('text2video');
const videoUrl = await generateVideo(config, description);
```

---

## 📞 技术支持

遇到问题？
1. 检查API Key是否正确
2. 验证endpoint URL是否有效
3. 查看浏览器控制台的错误信息
4. 检查API服务是否在线

---

**最后更新**: 2025-10-25  
**版本**: 1.0
