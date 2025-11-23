# API配置表单更新说明

## 更新内容

本次更新对API配置表单进行了重新设计，以提供更清晰和用户友好的配置体验。

### 1. 字段结构调整

#### 原始结构：
- API类型：文生图、文生视频、图生视频、AI润色
- 模型类型：DALL-E 3、通义万相、GPT-4等

#### 新结构：
- **API使用场景**：文生图、文生视频、图生视频、AI润色
- **API类型（厂商）**：阿里云、OpenAI、Anthropic、腾讯、Stable Diffusion、ComfyUI等
- **模型名称**：具体模型名称，可从预定义列表中选择或手动输入

### 2. 表单字段说明

1. **配置名称**（必填）
   - 用于标识API配置的名称，例如"阿里云通义千问"

2. **API使用场景**（必填）
   - 选择API的用途：
     - 文生图：用于生成图像
     - 文生视频：用于生成视频
     - 图生视频：用于将图像转换为视频
     - AI润色：用于文本润色和改进

3. **API类型（厂商）**（必填）
   - 选择API提供商：
     - 阿里云：提供通义千问、通义万相、通义视频等
     - OpenAI：提供GPT系列、DALL-E系列
     - Anthropic：提供Claude系列
     - 腾讯：提供混元系列
     - Stable Diffusion：本地部署的Stable Diffusion
     - ComfyUI：本地部署的ComfyUI
     - Runway：提供Gen系列
     - Pika：提供Pika系列
     - 字节：提供飞梦系列
     - Meta：提供Llama系列

4. **模型名称**（必填）
   - 从预定义列表中选择或手动输入具体模型名称：
     - 预定义选择：系统提供常用模型名称列表
     - 手动输入：可输入自定义模型名称

5. **API端点/URL**（必填）
   - API服务的端点URL，系统会根据选择的模型自动填充默认值

6. **API Key**（必填）
   - 从对应厂商获取的API密钥

7. **Secret Key**（可选）
   - 某些厂商需要的额外密钥

### 3. 功能改进

1. **智能端点填充**
   - 根据选择的模型名称自动填充对应的API端点URL

2. **厂商特定配置**
   - 不同厂商提供不同的验证方式和参数格式

3. **ComfyUI专用配置**
   - 保留了ComfyUI的专用配置区域

4. **增强的验证功能**
   - 根据厂商类型使用相应的验证方法

### 4. 数据库结构

数据库结构保持不变，但数据存储方式有所调整：
- `api_type` 字段存储API使用场景
- `model_type` 字段存储API类型（厂商）
- `extra_config` 字段中存储模型名称和其他配置参数

### 5. 使用示例

#### 阿里云通义千问配置：
- 配置名称：阿里云通义千问
- API使用场景：AI润色
- API类型（厂商）：阿里云
- 模型名称：qwen-plus
- API端点：https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation
- API Key：sk-xxxxxxxxxxxxxxxxxxxxxxxx

#### OpenAI GPT-4配置：
- 配置名称：OpenAI GPT-4
- API使用场景：AI润色
- API类型（厂商）：OpenAI
- 模型名称：gpt-4
- API端点：https://api.openai.com/v1/chat/completions
- API Key：sk-xxxxxxxxxxxxxxxxxxxxxxxx

### 6. 验证机制

系统根据API类型（厂商）使用相应的验证方法：
- 阿里云：调用通义千问API进行测试
- OpenAI：调用Chat Completions API进行测试
- Anthropic：调用Messages API进行测试
- ComfyUI：检查服务端点可访问性
- 其他：HTTP连接测试

### 7. 注意事项

1. 请确保选择正确的API使用场景，这将影响系统在创作流程中的使用
2. API类型（厂商）决定了验证方式和参数格式
3. 模型名称用于指定具体使用的模型版本
4. 验证通过后才能保存配置