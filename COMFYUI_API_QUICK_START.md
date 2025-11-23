# ComfyUI 状态和控制 API 快速开始指南

## 🎯 核心功能

本项目已集成 ComfyUI 官方 API 的以下核心功能：

| 功能 | 端点 | 方法 | 说明 |
|------|------|------|------|
| 健康检查 | `/api/comfyui/health` | GET | 检查服务是否在线 |
| 队列状态 | `/api/comfyui/queue` | GET | 获取运行中和待执行的任务 |
| 剩余队列 | `/api/comfyui/queue/remaining` | GET | 快速查询剩余任务数 |
| 任务历史 | `/api/comfyui/history/:promptId` | GET | 获取完整的任务执行结果 |
| 任务进度 | `/api/comfyui/progress/:promptId` | GET | 轻量级进度查询 |
| 中断任务 | `/api/comfyui/interrupt` | POST | 停止当前运行的任务 |
| 清空队列 | `/api/comfyui/queue/clear` | POST | 清除所有待执行任务 |
| 系统信息 | `/api/comfyui/system-info` | GET | 获取硬件和系统状态 |

---

## 🚀 快速使用

### 1. 检查服务状态

```bash
curl http://localhost:3001/api/comfyui/health
```

**返回**:
```json
{
  "success": true,
  "message": "ComfyUI 服务正常运行",
  "status": 200
}
```

### 2. 监控队列

```bash
curl http://localhost:3001/api/comfyui/queue
```

**返回**:
```json
{
  "success": true,
  "data": {
    "queue_running": [],
    "queue_pending": [...]
  },
  "running_count": 0,
  "pending_count": 5
}
```

### 3. 查询任务结果

```bash
curl http://localhost:3001/api/comfyui/history/PROMPT_ID
```

**替换 `PROMPT_ID` 为实际的任务ID**

### 4. 中断任务

```bash
curl -X POST http://localhost:3001/api/comfyui/interrupt
```

### 5. 清空队列

```bash
curl -X POST http://localhost:3001/api/comfyui/queue/clear
```

---

## 📊 JavaScript 常用代码片段

### 监控队列（每 2 秒）

```javascript
setInterval(async () => {
  const res = await fetch('/api/comfyui/queue');
  const data = await res.json();
  console.log(`运行中: ${data.running_count}, 待执行: ${data.pending_count}`);
}, 2000);
```

### 等待任务完成

```javascript
async function waitForTask(promptId) {
  while (true) {
    const res = await fetch(`/api/comfyui/progress/${promptId}`);
    const data = await res.json();
    
    console.log(`状态: ${data.status}`);
    
    if (data.completed) {
      console.log('任务完成!');
      return data.outputs;
    }
    
    await new Promise(r => setTimeout(r, 2000));
  }
}

// 使用
const result = await waitForTask('your-prompt-id');
console.log('生成的文件:', result);
```

### 提交任务并等待结果

```javascript
async function generateAndWait(prompt, configId) {
  // 1. 提交任务
  const submitRes = await fetch('/api/comfyui/generate/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, configId })
  });
  
  const { promptId } = await submitRes.json();
  console.log(`任务已提交: ${promptId}`);
  
  // 2. 等待完成
  return await waitForTask(promptId);
}
```

---

## 🎨 实时演示页面

访问交互式演示页面查看所有接口的实时效果：

```
http://localhost:3001/comfyui-control-demo.html
```

该页面提供：
- ✅ 所有接口的实时测试
- 📊 队列状态实时监控
- 📝 JSON 响应查看
- 🎯 参数输入和验证

---

## 📡 API 响应格式

所有接口都返回统一的 JSON 格式：

**成功响应**:
```json
{
  "success": true,
  "message": "操作描述",
  "data": { /* 具体数据 */ }
}
```

**错误响应**:
```json
{
  "success": false,
  "message": "错误信息"
}
```

---

## ⚡ 常见场景

### 场景 1: 显示生成进度

```javascript
async function showProgress(promptId) {
  const startTime = Date.now();
  
  while (true) {
    const res = await fetch(`/api/comfyui/progress/${promptId}`);
    const data = await res.json();
    const elapsed = (Date.now() - startTime) / 1000;
    
    console.log(`[${elapsed.toFixed(1)}s] ${data.status}`);
    
    if (data.completed) break;
    await new Promise(r => setTimeout(r, 1000));
  }
}
```

### 场景 2: 批量任务管理

```javascript
// 获取任务数
const res = await fetch('/api/comfyui/queue');
const { pending_count } = await res.json();

if (pending_count > 10) {
  console.log('警告: 队列过深!');
  // 提示用户等待或清空队列
}
```

### 场景 3: 任务超时处理

```javascript
async function generateWithTimeout(prompt, configId, timeoutMs = 300000) {
  const submitRes = await fetch('/api/comfyui/generate/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, configId })
  });
  
  const { promptId } = await submitRes.json();
  
  const timeoutId = setTimeout(async () => {
    await fetch('/api/comfyui/interrupt', { method: 'POST' });
    throw new Error('任务超时');
  }, timeoutMs);
  
  try {
    const result = await waitForTask(promptId);
    clearTimeout(timeoutId);
    return result;
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}
```

---

## 🔧 集成位置

- **后端路由**: `src/routes/comfyui.js`
- **管理器类**: `src/utils/comfyUIManager.js`
- **API 文档**: `COMFYUI_STATUS_CONTROL_API.md`
- **测试脚本**: `scripts/tests/test-comfyui-status-control.js`
- **演示页面**: `public/comfyui-control-demo.html`

---

## 💡 最佳实践

1. **监控频率**: 队列状态 2-5 秒查询一次，避免频繁请求
2. **超时设置**: 长任务设置 5-10 分钟超时
3. **错误处理**: 网络错误时重试 3 次
4. **用户反馈**: 实时显示进度和状态
5. **资源释放**: 任务完成后清理资源

---

## 📚 详细文档

完整的 API 文档和示例代码见: `COMFYUI_STATUS_CONTROL_API.md`

## 🐛 故障排查

**问题**: 无法连接到 API
- 确保服务器正在运行: `npm start` 或 `node server-simple.js`
- 检查端口是否正确 (默认 3001)

**问题**: ComfyUI 服务离线
- 确保 ComfyUI 已启动在 `http://localhost:8188`
- 或在环境变量中配置正确的端点

**问题**: 任务无法完成
- 检查队列深度: `/api/comfyui/queue`
- 查看系统信息: `/api/comfyui/system-info`
- 中断长时间运行的任务: `/api/comfyui/interrupt`
