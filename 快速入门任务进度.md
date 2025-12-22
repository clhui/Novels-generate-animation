# ComfyUI 任务进度获取 - 快速集成指南

## 📦 已实现的功能

### 1. 后端服务

✅ **新增进度查询方法**
- 位置: `src/utils/comfyuiTaskService.js`
- 方法: `getTaskProgress(comfyuiUrl, taskId)`
- 返回: 任务进度信息（status, progress, outputs 等）

✅ **新增 API 路由**
- 位置: `src/routes/comfyui-task.js`
- 端点: `GET /api/comfyui/task/progress/:taskId?comfyuiUrl=xxx`
- 返回: JSON 格式的进度数据

### 2. 前端模块

✅ **TaskProgressMonitor 类**
- 位置: `public/js/task-progress-monitor.js`
- 功能:
  - 定时轮询任务进度
  - 管理多个并发任务
  - 触发事件回调
  - 自动清理已完成任务

✅ **TaskProgressIntegration 类**
- 位置: `public/js/task-progress-integration.js`
- 功能:
  - 与 ComfyUITaskDialog 无缝集成
  - UI 状态同步
  - 进度条更新
  - 通知提示

## 🚀 快速开始

### 方案一：最简单（仅监听）

```javascript
// 1. 引入监听库
<script src=\"js/task-progress-monitor.js\"></script>

// 2. 创建监听器
const monitor = new TaskProgressMonitor({
  pollInterval: 5000
});

// 3. 开始监听
monitor.monitorTask('task-id', 'http://127.0.0.1:8188', (event) => {
  console.log(event);
});

// 4. 停止监听
monitor.stopMonitoring('task-id');
```

### 方案二：推荐（集成到任务对话框）

```html
<!-- 引入必要的脚本 -->
<script src=\"js/task-progress-monitor.js\"></script>
<script src=\"js/task-progress-integration.js\"></script>
<script src=\"js/comfyui-task-dialog.js\"></script>
```

```javascript
// 初始化集成
const progressIntegration = new TaskProgressIntegration({
  comfyuiUrl: 'http://127.0.0.1:8188',
  pollInterval: 5000,
  showNotifications: true
});

// 显示任务对话框
const taskDialog = new ComfyUITaskDialog();
taskDialog.showTaskDialog(
  'text2image',
  'http://127.0.0.1:8188',
  workflow,
  async (params) => {
    // 提交任务
    const response = await fetch('/api/comfyui/task/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workflowId: workflowId,
        scenarioType: 'text2image',
        params: params
      })
    });
    
    const result = await response.json();
    if (result.success) {
      // 开始监听进度
      progressIntegration.startMonitoring(result.taskId, {
        statusElement: document.getElementById('status'),
        progressElement: document.getElementById('progress')
      });
    }
  }
);
```

### 方案三：完整示例

访问演示页面：
```
http://localhost:3002/task-progress-demo.html
```

包含以下功能：
- 任务 ID 和 ComfyUI 地址输入
- 实时进度显示和更新
- 任务列表和状态管理
- 运行日志查看
- 批量任务管理

## 📋 API 使用示例

### 查询单次进度

```javascript
// JavaScript
const response = await fetch(
  '/api/comfyui/task/progress/abc123?comfyuiUrl=http://127.0.0.1:8188'
);
const result = await response.json();
console.log(result.data);

// 输出格式
{
  taskId: 'abc123',
  status: 'executing',      // queued | executing | completed | error
  progress: 50,             // 0-100
  currentNode: null,
  outputs: null,
  error: null,
  timestamp: '2024-11-24T10:30:00.000Z'
}
```

### 持续监听进度

```javascript
const monitor = new TaskProgressMonitor();

// 启动监听
monitor.monitorTask('abc123', 'http://127.0.0.1:8188');

// 监听全局事件
monitor.listeners.onProgressUpdate = (data) => {
  console.log('进度更新:', data);
};

monitor.listeners.onComplete = (data) => {
  console.log('任务完成:', data);
};

monitor.listeners.onError = (data) => {
  console.log('任务错误:', data);
};
```

## 🎯 实际应用场景

### 场景 1: 在现有页面中显示进度

```html
<!-- HTML -->
<div id=\"status-container\" style=\"display: none;\">
  <div id=\"progress-bar\">
    <div id=\"progress-fill\" style=\"width: 0%;\"></div>
  </div>
  <div id=\"status-text\"></div>
</div>
```

```javascript
// JavaScript
const integration = new TaskProgressIntegration();
integration.startMonitoring('task-id', {
  statusElement: document.getElementById('status-text'),
  progressElement: document.getElementById('progress-bar')
});
```

### 场景 2: 批量提交任务并监听

```javascript
const taskIds = ['task1', 'task2', 'task3'];
const monitor = new TaskProgressMonitor();

taskIds.forEach(taskId => {
  monitor.monitorTask(taskId, 'http://127.0.0.1:8188');
});

// 获取所有任务的进度
const allTasks = monitor.getAllTasks();
for (const task of allTasks.values()) {
  console.log(`${task.taskId}: ${task.progress}%`);
}
```

### 场景 3: 与现有工作流管理集成

```javascript
// 在提交工作流时自动开启进度监听
async function submitWorkflow(workflow) {
  try {
    // 提交任务
    const response = await fetch('/api/comfyui/task/submit', {
      method: 'POST',
      body: JSON.stringify({
        workflowId: workflow.id,
        scenarioType: workflow.type,
        params: workflow.params
      })
    });

    const result = await response.json();
    if (result.success) {
      // 自动开启进度监听
      const monitor = new TaskProgressMonitor();
      monitor.monitorTask(result.taskId, workflow.comfyuiUrl);

      // 返回监听器供外部使用
      return {
        taskId: result.taskId,
        monitor: monitor,
        getProgress: () => monitor.getTaskData(result.taskId)
      };
    }
  } catch (error) {
    console.error('提交工作流失败:', error);
  }
}
```

## 🔧 自定义配置

### 调整轮询间隔

```javascript
// 快速更新（1 秒）
const monitor = new TaskProgressMonitor({ pollInterval: 1000 });

// 标准更新（5 秒，默认）
const monitor = new TaskProgressMonitor({ pollInterval: 5000 });

// 节省资源（10 秒）
const monitor = new TaskProgressMonitor({ pollInterval: 10000 });
```

### 自定义回调

```javascript
const integration = new TaskProgressIntegration();
integration.init();

integration.monitor.listeners.onProgressUpdate = (data) => {
  // 自定义进度更新逻辑
  console.log(`进度: ${data.progress}%`);
  updateCustomUI(data);
};
```

### 禁用通知

```javascript
const integration = new TaskProgressIntegration({
  showNotifications: false
});
```

## 📊 进度状态说明

| 状态 | 进度 | 说明 | 输出 |
|------|------|------|------|
| `queued` | 0% | 任务在队列中 | 无 |
| `executing` | 50% | 任务正在执行 | 无 |
| `completed` | 100% | 任务已完成 | ✅ 有 |
| `error` | 0% | 任务出错 | ❌ 错误信息 |
| `unknown` | 0% | 状态未知 | ❌ 错误信息 |

## ⚠️ 常见问题

### Q: 如何获取任务 ID？

**A:** 任务 ID 在提交任务时由后端返回：

```javascript
const result = await ComfyUITaskService.submitTask(comfyuiUrl, prompt);
// result 就是 taskId
```

### Q: 轮询会占用很多资源吗？

**A:** 不会。每次轮询只是一个简单的 HTTP 请求，间隔默认 5 秒。可根据需要调整。

### Q: 如何停止监听？

**A:** 调用 `stopMonitoring()` 方法：

```javascript
monitor.stopMonitoring('task-id');
// 或清空所有
monitor.clearAll();
```

### Q: 如何处理长时间运行的任务？

**A:** 可以设置更长的轮询间隔或实现超时机制：

```javascript
const monitor = new TaskProgressMonitor({
  pollInterval: 30000  // 30 秒轮询一次
});

// 设置超时（24 小时）
setTimeout(() => {
  monitor.stopMonitoring('task-id');
}, 24 * 60 * 60 * 1000);
```

## 📚 文件清单

### 新增文件
- ✅ `public/js/task-progress-monitor.js` - 进度监听核心类
- ✅ `public/js/task-progress-integration.js` - 与 UI 集成类
- ✅ `public/task-progress-demo.html` - 演示页面
- ✅ `TASK_PROGRESS_GUIDE.md` - 详细文档

### 修改文件
- ✅ `src/utils/comfyuiTaskService.js` - 新增 `getTaskProgress()` 方法
- ✅ `src/routes/comfyui-task.js` - 新增进度查询路由

## 🎓 下一步

1. **测试**: 访问 `/task-progress-demo.html` 进行测试
2. **集成**: 将 `TaskProgressIntegration` 集成到现有工作流
3. **优化**: 根据需要调整轮询策略和 UI 显示
4. **扩展**: 可以添加更多功能，如进度预测、取消任务等

## 💡 技术亮点

- ✨ 完全异步的进度监听
- ✨ 支持多任务并发管理
- ✨ 灵活的事件回调系统
- ✨ 自动资源清理
- ✨ 良好的错误处理
- ✨ 易于集成和定制

## 🤝 支持

有任何问题或需要帮助，请参考：
- `TASK_PROGRESS_GUIDE.md` - 完整的使用文档
- `public/task-progress-demo.html` - 交互式演示
- `public/js/task-progress-monitor.js` - 源代码注释
"