# ComfyUI 任务进度获取实现指南

## 📋 概述

本实现提供了完整的 ComfyUI 任务执行进度监听方案，支持：
- ✅ 后端 REST API 进度查询
- ✅ 前端实时进度监听（定时轮询）
- ✅ 批量任务管理
- ✅ 进度回调和事件通知
- ✅ 错误处理和状态追踪

## 🏗️ 系统架构

```
┌─────────────────────────────────────────┐
│  前端: TaskProgressMonitor (JS)         │
│  - 定时轮询进度                          │
│  - 管理多个任务                          │
│  - 触发回调和事件                        │
└────────────┬────────────────────────────┘
             │ HTTP GET
             ↓
┌─────────────────────────────────────────┐
│  后端: API 路由                          │
│  GET /api/comfyui/task/progress/:taskId  │
└────────────┬────────────────────────────┘
             │
             ↓
┌─────────────────────────────────────────┐
│  ComfyUITaskService                      │
│  - getTaskProgress()                     │
│  - 查询任务历史记录                      │
│  - 分析任务状态                          │
└────────────┬────────────────────────────┘
             │
             ↓
┌─────────────────────────────────────────┐
│  ComfyUI 服务器                          │
│  - /history/:taskId 端点                 │
│  - 返回任务执行结果                      │
└─────────────────────────────────────────┘
```

## 🔧 后端实现

### 1. 添加进度查询方法

**文件**: `src/utils/comfyuiTaskService.js`

```javascript
/**
 * 获取任务执行进度（单次查询）
 * @param {string} comfyuiUrl - ComfyUI 服务器地址
 * @param {string} taskId - 任务 ID
 * @returns {Promise<Object>} 返回进度信息
 */
static async getTaskProgress(comfyuiUrl, taskId) {
  try {
    console.log(`🔍 查询任务进度: ${taskId}`);
    const result = await ComfyUIApiConstants.getHistory(comfyuiUrl, taskId);
    const history = result[taskId];

    // 如果历史记录存在，说明任务已经执行过或正在执行
    if (history) {
      // 任务已完成
      if (history.outputs) {
        return {
          taskId,
          status: 'completed',
          progress: 100,
          outputs: history.outputs,
          error: null,
          timestamp: new Date().toISOString()
        };
      }
      // 任务执行出错
      else if (history.error) {
        return {
          taskId,
          status: 'error',
          progress: 0,
          outputs: null,
          error: history.error,
          timestamp: new Date().toISOString()
        };
      }
      // 任务正在执行
      else {
        return {
          taskId,
          status: 'executing',
          progress: 50,
          outputs: null,
          error: null,
          timestamp: new Date().toISOString()
        };
      }
    }

    // 历史记录不存在，任务在队列中
    return {
      taskId,
      status: 'queued',
      progress: 0,
      outputs: null,
      error: null,
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    console.error(`❌ 获取任务进度失败: ${error.message}`);
    return {
      taskId,
      status: 'unknown',
      progress: 0,
      outputs: null,
      error: error.message,
      timestamp: new Date().toISOString()
    };
  }
}
```

### 2. 添加 API 路由

**文件**: `src/routes/comfyui-task.js`

```javascript
/**
 * GET /api/comfyui/task/progress/:taskId
 * 获取 ComfyUI 任务执行进度
 */
router.get('/task/progress/:taskId', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const { taskId } = req.params;
    const { comfyuiUrl } = req.query;

    if (!comfyuiUrl) {
      return res.status(400).json({
        success: false,
        message: '缺少 comfyuiUrl 参数'
      });
    }

    console.log(`\n========== 获取任务进度 =========`);
    console.log('任务ID:', taskId);
    console.log('ComfyUI 端点:', comfyuiUrl);

    // 获取任务进度
    const progress = await ComfyUITaskService.getTaskProgress(comfyuiUrl, taskId);

    res.json({
      success: true,
      message: '任务进度查询成功',
      data: progress
    });
  } catch (error) {
    console.error('❌ 获取任务进度失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});
```

## 🎨 前端实现

### 1. 进度监听模块

**文件**: `public/js/task-progress-monitor.js`

核心类 `TaskProgressMonitor` 提供以下功能：

```javascript
class TaskProgressMonitor {
  /**
   * 开始监听任务进度
   * @param {string} taskId - 任务 ID
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {Function} onProgress - 进度更新回调（可选）
   */
  monitorTask(taskId, comfyuiUrl, onProgress) { }

  /**
   * 停止监听任务
   * @param {string} taskId - 任务 ID
   */
  stopMonitoring(taskId) { }

  /**
   * 获取任务进度数据
   * @param {string} taskId - 任务 ID
   * @returns {Object|null} 任务数据或 null
   */
  getTaskData(taskId) { }

  /**
   * 获取所有监听中的任务
   * @returns {Map} 所有任务数据
   */
  getAllTasks() { }

  /**
   * 清理所有监听
   */
  clearAll() { }
}
```

### 2. 基本使用示例

```javascript
// 初始化监听器
const monitor = new TaskProgressMonitor({
  pollInterval: 5000,  // 5 秒轮询一次
  onProgressUpdate: (data) => {
    console.log('进度更新:', data.taskId, data.progress + '%');
  },
  onStatusChange: (data) => {
    console.log('状态变化:', data.taskId, data.status);
  },
  onComplete: (data) => {
    console.log('任务完成:', data.taskId);
  },
  onError: (data) => {
    console.log('任务错误:', data.error);
  }
});

// 开始监听一个任务
monitor.monitorTask(
  'your-task-id',
  'http://127.0.0.1:8188',
  (event) => {
    console.log(event.type, event);
  }
);

// 停止监听
monitor.stopMonitoring('your-task-id');

// 清理所有监听
monitor.clearAll();
```

## 📊 进度信息格式

### 返回数据结构

```javascript
{
  taskId: string,           // 任务 ID
  status: string,           // 状态: 'queued' | 'executing' | 'completed' | 'error' | 'unknown'
  progress: number,         // 进度: 0-100
  currentNode: string|null, // 当前执行的节点（可选）
  outputs: Object|null,     // 任务输出（仅完成时有）
  error: string|null,       // 错误信息（仅出错时有）
  timestamp: string         // ISO 8601 时间戳
}
```

### 状态说明

| 状态 | 说明 | 进度 |
|------|------|------|
| `queued` | 任务在队列中 | 0% |
| `executing` | 任务正在执行 | 50% |
| `completed` | 任务已完成 | 100% |
| `error` | 任务执行出错 | 0% |
| `unknown` | 状态未知 | 0% |

## 🎯 实际应用示例

### 1. 集成到工作流提交

```javascript
async function submitWorkflow() {
  // 1. 提交任务
  const response = await fetch('/api/comfyui/task/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      workflowId: 'xxx',
      scenarioType: 'text2image',
      params: { prompt: '...' }
    })
  });

  const result = await response.json();
  const taskId = result.taskId;
  const comfyuiUrl = 'http://127.0.0.1:8188';

  // 2. 开始监听进度
  monitor.monitorTask(taskId, comfyuiUrl, (event) => {
    if (event.type === 'progressUpdate') {
      updateProgressBar(event.progress);
    } else if (event.type === 'complete') {
      showResults(event.outputs);
    } else if (event.type === 'error') {
      showError(event.error);
    }
  });
}
```

### 2. 显示实时进度

```javascript
function updateProgressBar(taskId, progress) {
  const bar = document.getElementById(`progress-${taskId}`);
  if (bar) {
    bar.style.width = progress + '%';
    bar.parentElement.parentElement.querySelector('.progress-text').textContent = 
      `${progress}%`;
  }
}
```

### 3. 处理完成事件

```javascript
function handleTaskComplete(data) {
  const { taskId, outputs } = data;
  
  if (outputs && outputs.images) {
    // 显示生成的图片
    outputs.images.forEach(img => {
      const url = `http://127.0.0.1:8188/api/view?filename=${img.filename}&type=output`;
      const imgElement = document.createElement('img');
      imgElement.src = url;
      gallery.appendChild(imgElement);
    });
  }
}
```

## 🔌 API 端点说明

### 获取任务进度

```
GET /api/comfyui/task/progress/:taskId?comfyuiUrl=xxx
```

**参数：**
- `taskId` (路径参数): 任务 ID
- `comfyuiUrl` (查询参数): ComfyUI 服务器地址

**响应：**
```json
{
  "success": true,
  "message": "任务进度查询成功",
  "data": {
    "taskId": "abc123",
    "status": "executing",
    "progress": 50,
    "currentNode": null,
    "outputs": null,
    "error": null,
    "timestamp": "2024-11-24T10:30:00.000Z"
  }
}
```

## 📈 轮询策略

默认轮询间隔为 5 秒，可根据需要调整：

```javascript
// 1 秒轮询一次（更实时）
const monitor = new TaskProgressMonitor({
  pollInterval: 1000
});

// 10 秒轮询一次（更节省资源）
const monitor = new TaskProgressMonitor({
  pollInterval: 10000
});
```

## ⚠️ 注意事项

1. **ComfyUI 服务连接**
   - 确保 ComfyUI 服务正常运行
   - 提供正确的服务地址（如 `http://127.0.0.1:8188`）

2. **任务 ID 获取**
   - 任务 ID 在提交时由 ComfyUI 返回
   - 可以从响应的 `prompt_id` 字段获取

3. **轮询优化**
   - 根据实际需求调整轮询间隔
   - 避免过于频繁的轮询导致服务器压力

4. **内存管理**
   - 任务完成后自动清理轮询
   - 手动调用 `stopMonitoring()` 释放资源

5. **错误处理**
   - 网络错误会返回 `unknown` 状态
   - 建议实现重试机制

## 🧪 测试

访问演示页面查看实时效果：

```
http://localhost:3002/task-progress-demo.html
```

## 📚 完整示例

参见 `public/task-progress-demo.html`，包含：
- 任务输入和控制
- 实时进度显示
- 任务列表管理
- 运行日志查看
- 统计信息面板

## 🔄 与其他功能集成

### 与 WebSocket 实时推送结合

如果需要更实时的进度更新，可以通过 ComfyUI 的 WebSocket 接口获取实时消息：

```javascript
// WebSocket 连接
const ws = new WebSocket('ws://127.0.0.1:8188/ws');

ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  
  if (message.type === 'progress') {
    // 实时进度消息
    updateProgress(message.data);
  } else if (message.type === 'executing') {
    // 执行节点消息
    updateExecutingNode(message.data);
  }
};
```

## 📞 故障排除

### 问题：查询返回 'unknown' 状态

**可能原因：**
- ComfyUI 服务未运行
- 任务 ID 不正确
- 网络连接问题

**解决方案：**
- 检查 ComfyUI 服务状态
- 验证任务 ID 是否正确
- 检查网络连接

### 问题：任务一直显示 'queued'

**可能原因：**
- ComfyUI 任务队列繁忙
- 任务尚未开始执行

**解决方案：**
- 等待更长时间
- 检查 ComfyUI 的任务队列状态

### 问题：进度没有更新

**可能原因：**
- 轮询间隔设置过长
- 后端路由未正确配置

**解决方案：**
- 减小轮询间隔
- 检查后端路由是否正确挂载

## 🎓 总结

该实现提供了一个完整的、可扩展的任务进度监听系统，支持：
- ✅ 单个任务监听
- ✅ 批量任务管理
- ✅ 灵活的回调机制
- ✅ 详细的状态追踪
- ✅ 良好的错误处理
- ✅ 开箱即用的演示

可根据实际需求进行定制和扩展。
