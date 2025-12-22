# ComfyUI 服务器配置管理指南

## 📋 概述

为了提供一个独立的、专门的地方来配置 ComfyUI 服务器地址并测试连通性，我们创建了一个完整的配置管理系统。

## 🎯 核心功能

### 1. **服务器配置** 📝
- 设置 ComfyUI 服务器地址（默认：`http://127.0.0.1:8188`）
- 配置请求超时时间（毫秒）
- 启用/禁用配置
- 配置持久化存储（保存到 `data/comfyui-server-config.json`）

### 2. **连通性测试** 🧪
执行全面的服务器健康检查，包括：
- **基本连接性** - HTTP GET 请求验证服务器可达性
- **API 系统信息** - 获取 GPU、内存配置信息
- **模型列表** - 验证模型端点可用性
- **节点类型** - 检查节点信息端点
- **队列状态** - 确保队列管理功能正常

### 3. **工作流验证** ✔️
- 验证本地工作流文件是否存在
- 检查 JSON 格式正确性
- 验证工作流中使用的节点类型在服务器上是否可用
- 获取工作流节点计数

### 4. **统计信息** 📊
- 配置状态（启用/禁用）
- 配置存在性
- 最后测试结果
- 超时时间设置
- 最后测试时间

## 🚀 快速开始

### 方式 1：访问配置页面
1. 启动服务器：`npm start`
2. 打开浏览器访问：`http://localhost:3002/comfyui-server-config.html`
3. 在配置页面进行操作

### 方式 2：通过 API

#### 获取当前配置
```bash
curl http://localhost:3002/api/comfyui/config
```

返回示例：
```json
{
  "success": true,
  "config": {
    "serverUrl": "http://127.0.0.1:8188",
    "timeout": 10000,
    "enabled": false,
    "lastTestTime": "2025-11-22T10:30:45.123Z",
    "lastTestResult": {...}
  }
}
```

#### 更新配置
```bash
curl -X PUT http://localhost:3002/api/comfyui/config \
  -H "Content-Type: application/json" \
  -d '{
    "serverUrl": "http://127.0.0.1:8188",
    "timeout": 15000,
    "enabled": true
  }'
```

#### 测试连通性
```bash
curl -X POST http://localhost:3002/api/comfyui/test-connection \
  -H "Content-Type: application/json" \
  -d '{
    "serverUrl": "http://127.0.0.1:8188"
  }'
```

返回示例（成功）：
```json
{
  "success": true,
  "message": "连接成功 (5/5 项测试通过)",
  "serverUrl": "http://127.0.0.1:8188",
  "passedTests": 5,
  "totalTests": 5,
  "tests": [
    {
      "name": "基本连接性",
      "success": true,
      "status": 200,
      "message": "ComfyUI 服务正常运行"
    },
    {
      "name": "API 系统信息",
      "success": true,
      "message": "成功获取系统信息",
      "data": {
        "gpu_name": "NVIDIA RTX 4090",
        "gpu_memory": "24GB",
        "ram_total": "64GB"
      }
    },
    ...
  ],
  "timestamp": "2025-11-22T10:35:20.456Z"
}
```

返回示例（失败）：
```json
{
  "success": false,
  "message": "无法连接到 ComfyUI 服务器",
  "serverUrl": "http://127.0.0.1:8188",
  "tests": [
    {
      "name": "基本连接性",
      "success": false,
      "message": "getaddrinfo ENOTFOUND",
      "details": "ENOTFOUND"
    }
  ],
  "timestamp": "2025-11-22T10:36:10.789Z"
}
```

#### 验证工作流
```bash
curl -X POST http://localhost:3002/api/comfyui/verify-workflow \
  -H "Content-Type: application/json" \
  -d '{
    "workflowId": "text2image_sdxl_base"
  }'
```

#### 获取统计信息
```bash
curl http://localhost:3002/api/comfyui/stats
```

#### 获取最后测试结果
```bash
curl http://localhost:3002/api/comfyui/test-result
```

#### 重置为默认配置
```bash
curl -X POST http://localhost:3002/api/comfyui/reset
```

## 📂 文件结构

```
src/utils/
├── ComfyUIServerConfig.js       ← 核心配置管理类（365 行）
│   ├── 配置加载和保存
│   ├── 连通性测试（5 项子测试）
│   ├── 工作流验证
│   └── 统计信息收集
│
public/
└── comfyui-server-config.html   ← 前端配置页面（828 行）
    ├── 配置选项卡
    ├── 连通性测试选项卡
    ├── 工作流验证选项卡
    └── 统计信息选项卡

server-simple.js
└── 7 个新的 API 端点
    ├── GET /api/comfyui/config              获取配置
    ├── PUT /api/comfyui/config              更新配置
    ├── POST /api/comfyui/test-connection    测试连接
    ├── GET /api/comfyui/test-result         获取测试结果
    ├── POST /api/comfyui/verify-workflow    验证工作流
    ├── GET /api/comfyui/stats               获取统计信息
    └── POST /api/comfyui/reset              重置配置

data/
└── comfyui-server-config.json   ← 配置文件（自动创建）
```

## 🔧 API 端点详细说明

### GET /api/comfyui/config
**获取当前 ComfyUI 服务器配置**

请求：
```bash
curl http://localhost:3002/api/comfyui/config
```

响应：
```json
{
  "success": true,
  "config": {
    "serverUrl": "http://127.0.0.1:8188",
    "timeout": 10000,
    "enabled": false,
    "lastTestTime": null,
    "lastTestResult": null,
    "configPath": "D:\\...\\data\\comfyui-server-config.json"
  }
}
```

### PUT /api/comfyui/config
**更新 ComfyUI 服务器配置**

请求：
```bash
curl -X PUT http://localhost:3002/api/comfyui/config \
  -H "Content-Type: application/json" \
  -d '{
    "serverUrl": "http://127.0.0.1:8188",
    "timeout": 15000,
    "enabled": true
  }'
```

响应：
```json
{
  "success": true,
  "config": {...},
  "message": "ComfyUI 配置已更新"
}
```

### POST /api/comfyui/test-connection
**测试 ComfyUI 服务器连通性**

执行 5 项测试：
1. 基本连接性
2. API 系统信息
3. 模型列表
4. 节点类型
5. 队列状态

请求：
```bash
curl -X POST http://localhost:3002/api/comfyui/test-connection \
  -H "Content-Type: application/json" \
  -d '{"serverUrl": "http://127.0.0.1:8188"}'
```

### POST /api/comfyui/verify-workflow
**验证工作流文件有效性**

包括验证：
- 文件存在性
- JSON 格式
- 节点有效性（如果已连接到服务器）

请求：
```bash
curl -X POST http://localhost:3002/api/comfyui/verify-workflow \
  -H "Content-Type: application/json" \
  -d '{"workflowId": "text2image_sdxl_base"}'
```

### GET /api/comfyui/stats
**获取配置统计信息**

请求：
```bash
curl http://localhost:3002/api/comfyui/stats
```

### GET /api/comfyui/test-result
**获取最后一次测试结果**

请求：
```bash
curl http://localhost:3002/api/comfyui/test-result
```

### POST /api/comfyui/reset
**重置配置为默认值**

默认值：
- serverUrl: `http://127.0.0.1:8188`
- timeout: `10000`
- enabled: `false`

请求：
```bash
curl -X POST http://localhost:3002/api/comfyui/reset
```

## 💾 配置文件

配置文件保存在 `data/comfyui-server-config.json`：

```json
{
  "serverUrl": "http://127.0.0.1:8188",
  "timeout": 10000,
  "enabled": false,
  "lastTestTime": "2025-11-22T10:35:20.456Z",
  "lastTestResult": {
    "success": true,
    "message": "连接成功 (5/5 项测试通过)",
    ...
  }
}
```

## 🎨 前端界面

### 配置选项卡
- 输入服务器地址
- 设置超时时间
- 启用/禁用配置
- 保存和重置按钮

### 连通性测试选项卡
- 显示 5 项测试结果
- 成功/失败标识
- 系统信息显示（GPU、内存）
- 实时加载状态

### 工作流验证选项卡
- 输入工作流 ID
- 验证结果（成功/失败）
- 节点计数显示

### 统计信息选项卡
- 配置状态卡片
- 配置存在性
- 最后测试结果
- 超时时间
- 服务器地址
- 最后测试时间

## 🔍 工作流验证详解

工作流验证执行以下步骤：

1. **检查本地文件**
   - 确认 `comfyui_workflows/{workflowId}.json` 存在

2. **验证 JSON 格式**
   - 尝试解析 JSON 文件
   - 确保格式正确

3. **验证节点类型**（仅在已连接到服务器时）
   - 获取服务器上的节点类型列表
   - 检查工作流中的节点是否在服务器上可用
   - 列出任何未知的节点类型

## 📊 连通性测试详解

### 测试 1: 基本连接性
- HTTP GET 请求到服务器根路径
- 检查状态码是否为 200
- 超时时间：5 秒

### 测试 2: API 系统信息
- 请求 `/api/system_stats`
- 提取 GPU 名称、显存、内存信息
- 超时时间：10 秒

### 测试 3: 模型列表
- 请求 `/api/models`
- 统计模型数量
- 超时时间：10 秒

### 测试 4: 节点类型
- 请求 `/api/object_info`
- 统计节点类型数量
- 超时时间：10 秒

### 测试 5: 队列状态
- 请求 `/queue`
- 验证队列功能可用
- 超时时间：10 秒

**总体判定**：至少 2 个测试通过视为连接成功

## 🛠️ 集成到现有系统

在需要调用 ComfyUI 的地方，先验证配置：

```javascript
// 1. 检查配置状态
const configResponse = await fetch('/api/comfyui/stats');
const { stats } = await configResponse.json();

if (!stats.enabled) {
  alert('ComfyUI 未启用，请先在配置页面启用');
  return;
}

if (!stats.lastTestSuccess) {
  alert('ComfyUI 连接测试失败，请先在配置页面进行测试');
  return;
}

// 2. 验证工作流
const workflowResponse = await fetch('/api/comfyui/verify-workflow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ workflowId: 'text2image_sdxl_base' })
});

const { success } = await workflowResponse.json();
if (!success) {
  alert('工作流验证失败');
  return;
}

// 3. 执行生成任务
// ... 继续执行 ComfyUI 生成任务
```

## ⚠️ 常见问题

### Q: 连接失败，显示 "ENOTFOUND"
**A:** 检查：
- ComfyUI 是否正在运行
- 服务器地址是否正确
- 防火墙是否允许连接
- 网络连接是否正常

### Q: 部分测试通过，部分失败
**A:** 这是正常的。只要有 2 个或以上的测试通过，就表示基本连接成功。失败的测试可能是由于特定功能未启用或未配置。

### Q: 工作流验证显示"节点未知"
**A:** 这可能是因为：
- ComfyUI 没有安装特定的自定义节点
- 工作流中使用了不兼容的节点
- ComfyUI 版本与工作流不匹配

### Q: 如何从其他地方访问此配置？
**A:** 使用 API 端点：
```javascript
const configResponse = await fetch('/api/comfyui/config');
const { config } = await configResponse.json();
const serverUrl = config.serverUrl;
```

## 📝 示例场景

### 场景 1：初次配置 ComfyUI
1. 访问 `http://localhost:3002/comfyui-server-config.html`
2. 输入 ComfyUI 服务器地址（默认 `http://127.0.0.1:8188`）
3. 点击"开始测试"进行连通性测试
4. 所有测试通过后，勾选"启用此 ComfyUI 配置"
5. 点击"保存配置"

### 场景 2：验证新工作流
1. 在工作流验证选项卡中输入工作流 ID
2. 点击"验证工作流"
3. 检查验证结果

### 场景 3：诊断连接问题
1. 访问统计信息选项卡
2. 查看最后测试时间和结果
3. 点击"开始测试"重新测试
4. 根据失败的测试项目诊断问题

## 🎓 设计原理

本系统遵循以下设计原则：

1. **独立性** - 配置管理与生成功能完全分离
2. **易用性** - 提供友好的 UI 和详细的错误提示
3. **可靠性** - 多层次的验证和测试机制
4. **可持久化** - 配置保存到本地文件，重启不丢失
5. **可扩展性** - 易于添加新的测试项目或验证方式

---

**版本**: 1.0  
**创建日期**: 2025-11-22  
**维护者**: AI Assistant
