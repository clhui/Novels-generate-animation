# ComfyUI 状态和控制 API 集成指南

## 概述

本项目集成了 ComfyUI 官方 API 中的状态查询和控制接口，支持实时监控任务队列、查询任务结果、中断任务执行等功能。

## 集成接口清单

### 1. 健康检查

**端点**: `GET /api/comfyui/health`

**说明**: 验证 ComfyUI 服务是否正常运行

**请求示例**:
```bash
curl http://localhost:3001/api/comfyui/health
```

**返回示例**:
```json
{
  "success": true,
  "message": "ComfyUI 服务正常运行",
  "status": 200
}
```

---

### 2. 获取队列状态

**端点**: `GET /api/comfyui/queue`

**说明**: 获取当前队列中运行中和待执行的任务列表

**请求示例**:
```bash
curl http://localhost:3001/api/comfyui/queue
```

**返回示例**:
```json
{
  "success": true,
  "data": {
    "queue_running": [],
    "queue_pending": [
      ["3604be44-eb6b-4d54-b82d-62d31a6c0b36", 8]
    ]
  },
  "running_count": 0,
  "pending_count": 1
}
```

**返回字段说明**:
- `queue_running`: 正在执行的任务列表（每项包含 `[promptId, queueNumber]`）
- `queue_pending`: 等待执行的任务列表
- `running_count`: 运行中的任务数
- `pending_count`: 待执行的任务数

---

### 3. 获取剩余队列数量

**端点**: `GET /api/comfyui/queue/remaining`

**说明**: 快速获取服务器中剩余的任务数量（轻量级接口）

**请求示例**:
```bash
curl http://localhost:3001/api/comfyui/queue/remaining
```

**返回示例**:
```json
{
  "success": true,
  "queue_remaining": 3
}
```

---

### 4. 获取任务历史记录

**端点**: `GET /api/comfyui/history/:promptId`

**说明**: 获取特定任务的完整执行历史和结果

**请求参数**:
- `promptId` (URL 参数): ComfyUI 返回的任务 ID

**请求示例**:
```bash
curl http://localhost:3001/api/comfyui/history/39d61fa4-58a4-4f61-a547-caab0f4c3a53
```

**返回示例**:
```json
{
  "success": true,
  "prompt_id": "39d61fa4-58a4-4f61-a547-caab0f4c3a53",
  "status": "success",
  "completed": true,
  "outputs": {
    "9": {
      "images": [
        {
          "filename": "ComfyUI_00138_.png",
          "subfolder": "",
          "type": "output"
        }
      ]
    }
  },
  "messages": [
    ["execution_start", {"prompt_id": "39d61fa4-58a4-4f61-a547-caab0f4c3a53"}],
    ["execution_cached", {"nodes": [], "prompt_id": "39d61fa4-58a4-4f61-a547-caab0f4c3a53"}]
  ]
}
```

**返回字段说明**:
- `status`: 执行状态 (success/error/running)
- `completed`: 是否已完成
- `outputs`: 生成的输出（根据工作流节点确定）
- `messages`: 执行过程中的消息列表

---

### 5. 获取任务进度

**端点**: `GET /api/comfyui/progress/:promptId`

**说明**: 轻量级的进度查询接口，显示任务当前状态

**请求参数**:
- `promptId` (URL 参数): ComfyUI 返回的任务 ID
- `maxWaitTime` (可选查询参数): 最长等待时间（秒），默认 30 秒

**请求示例**:
```bash
curl "http://localhost:3001/api/comfyui/progress/39d61fa4-58a4-4f61-a547-caab0f4c3a53?maxWaitTime=60"
```

**返回示例**:
```json
{
  "success": true,
  "prompt_id": "39d61fa4-58a4-4f61-a547-caab0f4c3a53",
  "status": "completed",
  "completed": true,
  "outputs": {
    "9": {
      "images": [{"filename": "ComfyUI_00138_.png", "subfolder": "", "type": "output"}]
    }
  }
}
```

**状态值说明**:
- `queued`: 在队列中等待执行
- `processing`: 正在处理
- `completed`: 已完成
- `error`: 执行出错
- `not_found`: 任务未找到

---

### 6. 中断当前任务

**端点**: `POST /api/comfyui/interrupt`

**说明**: 立即停止 ComfyUI 中正在执行的任务

**请求示例**:
```bash
curl -X POST http://localhost:3001/api/comfyui/interrupt
```

**返回示例**:
```json
{
  "success": true,
  "message": "任务已中断"
}
```

**⚠️ 注意**: 此操作会停止当前正在运行的任务，但不会清空队列中的待执行任务。

---

### 7. 清空队列

**端点**: `POST /api/comfyui/queue/clear`

**说明**: 清除队列中所有待执行的任务

**请求示例**:
```bash
curl -X POST http://localhost:3001/api/comfyui/queue/clear
```

**返回示例**:
```json
{
  "success": true,
  "message": "队列已清空"
}
```

**⚠️ 注意**: 此操作只清空待执行的任务，不影响正在运行的任务。

---

### 8. 获取系统信息

**端点**: `GET /api/comfyui/system-info`

**说明**: 获取 ComfyUI 的系统运行状态和硬件信息

**请求示例**:
```bash
curl http://localhost:3001/api/comfyui/system-info
```

**返回示例**:
```json
{
  "success": true,
  "data": {
    "system": {...},
    "devices": [...],
    "models": {...}
  }
}
```

---

## JavaScript 客户端使用示例

### 1. 监控队列状态

```javascript
async function monitorQueue() {
  try {
    const response = await fetch('/api/comfyui/queue');
    const data = await response.json();
    
    if (data.success) {
      console.log(`运行中: ${data.running_count} 个任务`);
      console.log(`待执行: ${data.pending_count} 个任务`);
      
      // 更新 UI
      document.getElementById('queueStatus').textContent = 
        `队列状态: ${data.running_count} 运行 / ${data.pending_count} 待执行`;
    }
  } catch (error) {
    console.error('获取队列状态失败:', error);
  }
}

// 每 2 秒更新一次
setInterval(monitorQueue, 2000);
```

### 2. 轮询任务结果

```javascript
async function pollTaskResult(promptId) {
  const startTime = Date.now();
  const maxWaitTime = 300000; // 5 分钟

  const poll = async () => {
    try {
      const response = await fetch(`/api/comfyui/progress/${promptId}`);
      const data = await response.json();

      if (data.success && data.completed) {
        console.log('任务完成:', data.outputs);
        return data;
      }

      // 检查超时
      if (Date.now() - startTime > maxWaitTime) {
        throw new Error('任务执行超时');
      }

      // 继续轮询
      await new Promise(resolve => setTimeout(resolve, 2000));
      return poll();
    } catch (error) {
      console.error('轮询失败:', error);
      throw error;
    }
  };

  return poll();
}

// 使用示例
const promptId = 'your-prompt-id-here';
pollTaskResult(promptId)
  .then(result => console.log('最终结果:', result))
  .catch(error => console.error('获取结果失败:', error));
```

### 3. 中断任务

```javascript
async function stopTask() {
  if (confirm('确定要中断当前任务吗？')) {
    try {
      const response = await fetch('/api/comfyui/interrupt', { 
        method: 'POST' 
      });
      const data = await response.json();
      
      if (data.success) {
        alert('任务已中断');
      } else {
        alert('中断失败: ' + data.message);
      }
    } catch (error) {
      console.error('操作失败:', error);
    }
  }
}
```

### 4. 清空队列

```javascript
async function clearQueue() {
  if (confirm('确定要清空队列中的所有任务吗？')) {
    try {
      const response = await fetch('/api/comfyui/queue/clear', { 
        method: 'POST' 
      });
      const data = await response.json();
      
      if (data.success) {
        alert('队列已清空');
      } else {
        alert('清空失败: ' + data.message);
      }
    } catch (error) {
      console.error('操作失败:', error);
    }
  }
}
```

### 5. 实时进度显示

```javascript
async function trackProgress(promptId, onProgress) {
  const maxWaitTime = 300;
  const startTime = Date.now();

  const track = async () => {
    try {
      const response = await fetch(
        `/api/comfyui/progress/${promptId}?maxWaitTime=${maxWaitTime}`
      );
      const data = await response.json();

      if (data.success) {
        // 触发进度回调
        onProgress({
          promptId: promptId,
          status: data.status,
          completed: data.completed,
          outputs: data.outputs,
          elapsed: Math.floor((Date.now() - startTime) / 1000)
        });

        if (!data.completed) {
          // 继续轮询
          await new Promise(resolve => setTimeout(resolve, 2000));
          return track();
        }
      }
    } catch (error) {
      onProgress({
        error: error.message
      });
    }
  };

  return track();
}

// 使用示例
trackProgress('your-prompt-id', (progress) => {
  if (progress.error) {
    console.error('进度查询错误:', progress.error);
  } else {
    console.log(`[${progress.elapsed}s] 状态: ${progress.status}`);
    if (progress.completed) {
      console.log('任务已完成:', progress.outputs);
    }
  }
});
```

---

## React 组件示例

```jsx
import React, { useState, useEffect } from 'react';

function ComfyUIMonitor() {
  const [queue, setQueue] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchQueue = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/comfyui/queue');
      const data = await response.json();
      setQueue(data);
    } catch (error) {
      console.error('获取队列失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // 初始加载
    fetchQueue();
    
    // 每 2 秒刷新一次
    const interval = setInterval(fetchQueue, 2000);
    return () => clearInterval(interval);
  }, []);

  const handleInterrupt = async () => {
    if (window.confirm('确定要中断任务吗？')) {
      try {
        const response = await fetch('/api/comfyui/interrupt', {
          method: 'POST'
        });
        const data = await response.json();
        if (data.success) {
          alert('任务已中断');
          fetchQueue();
        }
      } catch (error) {
        console.error('中断失败:', error);
      }
    }
  };

  return (
    <div className="monitor">
      <h2>ComfyUI 队列监控</h2>
      {loading && <p>加载中...</p>}
      {queue && (
        <>
          <p>运行中: {queue.running_count} 个</p>
          <p>待执行: {queue.pending_count} 个</p>
          {queue.running_count > 0 && (
            <button onClick={handleInterrupt}>中断任务</button>
          )}
        </>
      )}
    </div>
  );
}

export default ComfyUIMonitor;
```

---

## 实时演示

项目包含了一个完整的交互式演示页面：

**访问地址**: `http://localhost:3001/comfyui-control-demo.html`

该页面提供了所有接口的实时测试工具，可以直观地查看各接口的请求和响应。

---

## 常见使用场景

### 场景 1: 在生成内容时显示实时进度

```javascript
// 提交生成任务
const submitResult = await fetch('/api/comfyui/generate/image', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    prompt: '一个美丽的风景',
    configId: 'config-123'
  })
});
const submitData = await submitResult.json();
const promptId = submitData.promptId;

// 显示实时进度
trackProgress(promptId, (progress) => {
  updateProgressBar(progress);
});
```

### 场景 2: 任务队列管理

```javascript
// 监控队列深度
async function manageQueue() {
  const response = await fetch('/api/comfyui/queue/remaining');
  const data = await response.json();
  
  if (data.queue_remaining > 10) {
    // 队列太深，提示用户
    showWarning('队列中已有 ' + data.queue_remaining + ' 个任务');
  }
}
```

### 场景 3: 任务超时处理

```javascript
async function generateWithTimeout(prompt, configId, timeoutMs = 300000) {
  // 提交任务
  const submitResult = await fetch('/api/comfyui/generate/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, configId })
  });
  
  const { promptId } = await submitResult.json();
  
  // 设置超时
  const timeoutHandle = setTimeout(async () => {
    // 超时时中断任务
    await fetch('/api/comfyui/interrupt', { method: 'POST' });
    throw new Error('任务执行超时');
  }, timeoutMs);
  
  try {
    const result = await pollTaskResult(promptId);
    clearTimeout(timeoutHandle);
    return result;
  } catch (error) {
    clearTimeout(timeoutHandle);
    throw error;
  }
}
```

---

## 错误处理

所有接口都返回标准的 JSON 响应格式：

```json
{
  "success": true/false,
  "message": "错误或成功信息",
  "data": {...} // 仅在成功时返回
}
```

建议的错误处理方式：

```javascript
async function callAPI(endpoint) {
  try {
    const response = await fetch(endpoint);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    
    const data = await response.json();
    
    if (!data.success) {
      throw new Error(data.message || '操作失败');
    }
    
    return data;
  } catch (error) {
    console.error('API 调用失败:', error.message);
    throw error;
  }
}
```

---

## 集成要点总结

| 接口 | 用途 | 频率 | 优先级 |
|------|------|------|--------|
| `/health` | 服务检查 | 低频 | 高 |
| `/queue` | 队列监控 | 高频 (2-5s) | 高 |
| `/queue/remaining` | 快速队列查询 | 高频 | 中 |
| `/history/:promptId` | 完整结果查询 | 低频 | 中 |
| `/progress/:promptId` | 进度查询 | 高频 (2-5s) | 高 |
| `/interrupt` | 中断任务 | 事件驱动 | 高 |
| `/queue/clear` | 清空队列 | 事件驱动 | 中 |
| `/system-info` | 系统状态 | 低频 | 低 |

---

## 参考资源

- [ComfyUI 官方 API 文档](https://github.com/comfyanonymous/ComfyUI)
- [项目 ComfyUIManager 类](./src/utils/comfyUIManager.js)
- [路由实现](./src/routes/comfyui.js)
- [交互式演示页面](./public/comfyui-control-demo.html)
