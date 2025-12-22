# 🚀 快速参考指南 - 改进功能使用

## 📋 API快速查询

### 验证API配置
```bash
# 支持所有8种生成方式
POST /api/validate-config

请求示例:
{
  "endpoint": "https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation",
  "apiKey": "sk-xxx",
  "modelType": "阿里云",
  "modelName": "qwen-turbo",
  "apiType": "text2text"  // 必要：指定验证类型
}

响应:
{
  "success": true,
  "message": "✅ 文生文API验证成功",
  "data": { /* API返回的实际数据 */ }
}
```

### 统一生成接口
```bash
# 所有生成方式统一入口
POST /api/generate

text2text 示例:
{
  "apiType": "text2text",
  "configId": "1761409106830",
  "content": {
    "prompt": "你好，请自我介绍"
  }
}

text2image 示例:
{
  "apiType": "text2image",
  "configId": "xxx",
  "content": {
    "prompt": "一只可爱的猫咪",
    "size": "1024x1024"
  }
}

text2voice 示例:
{
  "apiType": "text2voice",
  "configId": "xxx",
  "content": {
    "text": "你好",
    "voice": "alloy"
  }
}
```

### ComfyUI工作流管理
```bash
# 获取可用工作流
GET /api/comfyui/workflows
GET /api/comfyui/workflows?apiType=text2image

# 自动分析工作流
POST /api/comfyui/analyze-workflow
{
  "workflowPath": "comfyui_workflows/my_workflow.json"
}

# 获取配置表单定义
GET /api/comfyui/schema
```

---

## 🔧 数据库查询

### 按厂商查找配置
```javascript
const { ApiConfigDAO } = require('./src/db/apiConfig');

// 获取阿里云的所有配置
const alibabaConfigs = ApiConfigDAO.findByVendor('阿里云');

// 获取OpenAI的所有配置
const openaiConfigs = ApiConfigDAO.findByVendor('OpenAI');

// 输出示例
console.log(alibabaConfigs[0]);
// {
//   id: "1761409106830",
//   name: "阿里云文生文",
//   apiType: "text2text",
//   modelType: "qwen-turbo",
//   vendor: "阿里云",           // 新字段
//   modelSeries: "qwen",        // 新字段
//   category: "general",        // 新字段
//   endpoint: "...",
//   apiKey: "***",
//   enabled: true
// }
```

### 按细分类查找配置
```javascript
// 获取所有语音配置
const voiceConfigs = ApiConfigDAO.findByCategory('voice');

// 获取所有音乐配置
const musicConfigs = ApiConfigDAO.findByCategory('music');
```

### 按类型和厂商组合查找
```javascript
// 获取阿里云的文生文配置
const configs = ApiConfigDAO.findByApiTypeAndVendor('text2text', '阿里云');

// 获取OpenAI的文生图配置
const configs = ApiConfigDAO.findByApiTypeAndVendor('text2image', 'OpenAI');
```

---

## 🧪 测试验证

### 运行改进验证测试
```bash
# 完整的改进功能测试
npm test -- scripts/tests/test-improvements.js

# 输出示例:
# ▶️ 获取API配置列表
# ✅ 获取API配置列表 - 通过
# ...
# ╠════════════════════════════════════════════════════════╣
# ║ 总计: 8 个测试，✅ 8 通过，❌ 0 失败 ║
# ╚════════════════════════════════════════════════════════╝
```

---

## 📝 常见场景

### 场景1: 添加新的OpenAI文生图配置

```javascript
const { ApiConfigDAO } = require('./src/db/apiConfig');

ApiConfigDAO.create({
  name: 'OpenAI DALL-E 3',
  apiType: 'text2image',
  modelType: 'OpenAI',
  vendor: 'OpenAI',           // 新字段
  modelSeries: 'dall-e',      // 新字段
  category: 'image',          // 新字段
  endpoint: 'https://api.openai.com/v1/images/generations',
  apiKey: 'sk-xxx',
  enabled: true
});
```

### 场景2: 验证阿里云文生语音API

```bash
curl -X POST http://localhost:3002/api/validate-config \
  -H "Content-Type: application/json" \
  -d '{
    "endpoint": "https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation",
    "apiKey": "sk-xxx",
    "modelType": "阿里云",
    "modelName": "qwen3-tts-flash",
    "apiType": "text2voice"
  }'
```

### 场景3: 使用统一生成接口

```javascript
const axios = require('axios');

async function generateText() {
  const response = await axios.post('http://localhost:3002/api/generate', {
    apiType: 'text2text',
    configId: '1761409106830',
    content: {
      prompt: '写一首关于春天的诗'
    }
  });
  
  console.log('生成的文本:', response.data.data.text);
}

generateText();
```

### 场景4: 自动分析ComfyUI工作流

```javascript
const axios = require('axios');

async function analyzeWorkflow() {
  const response = await axios.post('http://localhost:3002/api/comfyui/analyze-workflow', {
    workflowPath: 'comfyui_workflows/text2image.json'
  });
  
  console.log('分析结果:');
  console.log('节点数:', response.data.analysis.nodeCount);
  console.log('简化配置:', response.data.simplifiedConfig);
  console.log('验证结果:', response.data.validation);
}

analyzeWorkflow();
```

---

## ⚙️ 配置参数说明

### text2text 生成参数
```javascript
{
  "prompt": "提示词（必需）",
  "temperature": 0.7,    // 0-2，控制创意度
  "maxTokens": 2000      // 最大token数
}
```

### text2image 生成参数
```javascript
{
  "prompt": "图像描述（必需）",
  "size": "1024x1024",   // 512x512, 1024x1024, 1024x768, 768x1024
  "quality": "standard"  // standard, hd
}
```

### text2voice 生成参数
```javascript
{
  "text": "文本（必需）",
  "voice": "alloy",      // alloy, echo, fable, onyx, nova, shimmer
  "speed": 1.0           // 0.25-4.0
}
```

### text2video 生成参数（暂未实现）
```javascript
{
  "prompt": "视频描述（必需）",
  "duration": 10,        // 5-60 秒
  "resolution": "720p"   // 480p, 720p, 1080p
}
```

---

## 🎨 厂商对应关系

| 厂商 | vendor | 支持的API类型 | 推荐模型 |
|------|--------|--------------|---------|
| 阿里云 | 阿里云 | text2text, text2image, text2voice | qwen-turbo, qwen3-tts-flash |
| OpenAI | OpenAI | text2text, text2image, text2voice | gpt-3.5-turbo, dall-e-3, tts-1 |
| Anthropic | Anthropic | text2text | claude-3-sonnet |
| DeepSeek | DeepSeek | text2text | deepseek-chat |
| ComfyUI | ComfyUI | text2image, image2image | 自定义工作流 |

---

## 📌 重要提示

1. **apiType 必需** - 验证和生成时必须指定具体的生成方式（text2text, text2image等）
2. **configId 必需** - 生成时必须指定已配置的API配置ID
3. **向后兼容** - 所有改进都保持向后兼容，现有功能继续有效
4. **新字段可选** - vendor、modelSeries、category字段为可选，现有数据无需修改
5. **占位符响应** - 未实现的生成方式返回友好的占位符消息

---

## 🔍 故障排查

### 问题1: 验证失败 "API Key无效"
**解决**:
- 检查API Key是否正确复制
- 确保没有多余的空格
- 验证Key是否已过期或被禁用

### 问题2: 生成超时
**解决**:
- 增加超时时间（默认30-60秒）
- 检查网络连接
- 尝试更换API厂商

### 问题3: 404错误 "配置不存在"
**解决**:
- 确保configId正确
- 查询数据库确认配置已创建
- 检查配置是否被禁用（enabled=0）

### 问题4: 新字段不显示
**解决**:
- 检查数据库是否自动迁移（通常自动进行）
- 手动运行数据库初始化脚本
- 确保使用了新的DAO查询方法

---

## 📚 更多资源

- 完整改进说明: `IMPROVEMENTS_SUMMARY.md`
- 实现细节文档: `IMPLEMENTATION_COMPLETE.md`
- 项目结构说明: `PROJECT_STRUCTURE.md`
- API诊断报告: `docs/API接口管理系统诊断报告.md`

---

**最后更新**: 2025-11-21  
**版本**: 2.0 (改进完全版)
