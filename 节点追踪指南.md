## 🎯 ComfyUI 工作流节点执行追踪功能

### 📌 功能介绍

现有的进度监听系统已增强为**完整的节点追踪系统**，可以：

✅ 实时显示当前执行的节点  
✅ 记录完整的节点执行历史  
✅ 统计每个节点的执行耗时  
✅ 支持 WebSocket 实时推送和轮询两种方式  
✅ 获取节点名称（从工作流模板中映射）  

---

## 🚀 快速使用

### 基础使用

```javascript
// 1. 引入库
<script src="js/task-progress-monitor.js"></script>

// 2. 创建监听器，启用节点追踪
const monitor = new TaskProgressMonitor({
  pollInterval: 5000,          // 轮询间隔
  useWebSocket: true,          // 启用 WebSocket 实时追踪
  onNodeChange: (data) => {
    console.log(`节点变化: [${data.nodeId}] ${data.nodeName}`);
  }
});

// 3. 开始监听任务（传入工作流模板）
const workflow = { /* 工作流 JSON */ };
monitor.monitorTask('task-id', 'http://127.0.0.1:8188', null, workflow);

// 4. 获取当前节点
const currentNode = monitor.getCurrentNode('task-id');
console.log(`正在执行: ${currentNode.nodeName}`);

// 5. 查看执行历史
const history = monitor.getNodeHistory('task-id');
console.log('节点历史:', history);

// 6. 获取统计信息
const stats = monitor.getNodeStats('task-id');
console.log('统计信息:', stats);

// 7. 打印最终报告
monitor.printNodeHistory('task-id');
```

---

## 📊 新增方法说明

### 初始化选项

```javascript
const monitor = new TaskProgressMonitor({
  // ... 原有选项 ...
  onNodeChange: (data) => {},    // 新增：节点变化回调
  useWebSocket: true             // 新增：是否使用 WebSocket
});
```

### 新增 API 方法

#### 1. `monitorTask()` - 增强版（支持工作流模板）

```javascript
monitor.monitorTask(
  taskId,           // 任务 ID
  comfyuiUrl,       // ComfyUI 地址
  onProgress,       // 进度回调（可选）
  workflowTemplate  // 工作流模板（可选，用于节点名称映射）
);
```

#### 2. `getCurrentNode(taskId)` - 获取当前执行节点

```javascript
const current = monitor.getCurrentNode('task-id');
console.log(current);
// 输出: {
//   nodeId: "5",
//   nodeName: "KSampler",
//   timestamp: 1700800000000
// }
```

#### 3. `getNodeHistory(taskId)` - 获取节点执行历史

```javascript
const history = monitor.getNodeHistory('task-id');
console.log(history);
// 输出: [
//   { nodeId: "1", nodeName: "CheckpointLoader", timestamp: 1700800000000, timeStr: "10:30:00" },
//   { nodeId: "2", nodeName: "CLIPLoader", timestamp: 1700800001000, timeStr: "10:30:01" },
//   { nodeId: "5", nodeName: "KSampler", timestamp: 1700800002000, timeStr: "10:30:02" }
// ]
```

#### 4. `getNodeStats(taskId)` - 获取节点执行统计

```javascript
const stats = monitor.getNodeStats('task-id');
console.log(stats);
// 输出: {
//   totalNodes: 5,           // 总的独立节点数
//   executedNodes: 10,       // 总执行次数
//   nodeList: [...],         // 执行历史列表
//   timeSpent: {             // 每个节点的耗时统计
//     "5": { 
//       count: 2,            // 执行次数
//       total: 5000,         // 总耗时（ms）
//       avg: 2500            // 平均耗时（ms）
//     },
//     ...
//   }
// }
```

#### 5. `printNodeHistory(taskId)` - 打印执行报告

```javascript
monitor.printNodeHistory('task-id');
// 输出到控制台：
// ═══════════════════════════════════════
// 📊 任务 xxx 节点执行历史
// ═══════════════════════════════════════
// 总节点数: 5
// 已执行: 10
// 
// 1. [1] CheckpointLoader - 10:30:00
// 2. [2] CLIPLoader - 10:30:01
// 3. [3] CLIPTextEncode - 10:30:02
// ...
// 
// ⏱️  节点耗时统计:
//    [5] 平均耗时: 2.50s (执行 2 次)
// ═══════════════════════════════════════
```

---

## 🎯 使用示例

### 示例 1：监听节点变化

```javascript
const monitor = new TaskProgressMonitor({
  onNodeChange: (data) => {
    console.log(`🔄 节点变化: [${data.nodeId}] ${data.nodeName}`);
    console.log(`   时间: ${data.timestamp}`);
  }
});

monitor.monitorTask('task-123', 'http://127.0.0.1:8188', null, workflow);
```

### 示例 2：实时显示进度条和节点信息

```javascript
monitor.listeners.onProgressUpdate = (data) => {
  const taskData = data;
  console.log(`⚙️  执行中...`);
  console.log(`   进度: ${taskData.progress}%`);
  console.log(`   当前节点: ${taskData.currentNodeName || '未知'}`);
  console.log(`   节点 ID: ${taskData.currentNode}`);
};
```

### 示例 3：任务完成后查看统计

```javascript
monitor.listeners.onComplete = (data) => {
  const { taskId, durationStr } = data;
  console.log(`✅ 任务完成，耗时 ${durationStr}`);
  
  // 打印详细报告
  monitor.printNodeHistory(taskId);
  
  // 获取统计数据
  const stats = monitor.getNodeStats(taskId);
  console.log(`总共执行了 ${stats.executedNodes} 个节点`);
  console.log(`包含 ${stats.totalNodes} 种类型`);
};
```

### 示例 4：实时显示在 UI 上

```javascript
monitor.listeners.onNodeChange = (data) => {
  // 更新节点执行时间线
  const timeline = document.getElementById('timeline');
  const item = document.createElement('div');
  item.className = 'node-item';
  item.innerHTML = `
    <span class="node-id">[${data.nodeId}]</span>
    <span class="node-name">${data.nodeName}</span>
    <span class="node-time">${new Date(data.timestamp).toLocaleTimeString()}</span>
  `;
  timeline.appendChild(item);
  timeline.scrollTop = timeline.scrollHeight;
};

monitor.listeners.onProgressUpdate = (data) => {
  // 更新进度显示
  document.getElementById('progress').style.width = data.progress + '%';
  document.getElementById('currentNode').textContent = 
    `${data.currentNodeName || '未知'} (${data.currentNode})`;
};
```

---

## 🌐 工作流模板格式

节点追踪需要工作流模板才能显示节点名称，模板格式如下：

```javascript
const workflow = {
  nodes: [
    {
      id: 1,
      title: "Load Checkpoint",      // 显示的节点名称
      class_type: "CheckpointLoaderSimple",
      // ... 其他节点配置
    },
    {
      id: 2,
      title: "CLIP Loader",
      class_type: "CLIPLoader",
      // ... 其他节点配置
    },
    {
      id: 5,
      title: "KSampler",
      class_type: "KSampler",
      // ... 其他节点配置
    }
    // ... 其他节点
  ],
  links: [...],
  // ... 其他工作流配置
};

// 然后传入 monitorTask
monitor.monitorTask(taskId, comfyuiUrl, null, workflow);
```

如果没有工作流模板，节点将显示为 ID 号。

---

## 🔄 节点追踪原理

### 双重追踪机制

1. **轮询方式（默认）**
   - 定时查询进度 API：`/api/comfyui/task/progress/:taskId`
   - 每次轮询获取当前执行的节点
   - 间隔可配置（默认 5 秒）

2. **WebSocket 实时推送（推荐）**
   - 连接到 ComfyUI 的 WebSocket：`ws://127.0.0.1:8188/ws`
   - 监听 `executing` 消息
   - 立即获得节点变化通知
   - 自动降级：如果 WebSocket 失败，继续使用轮询

### 节点映射流程

```
ComfyUI 返回节点 ID（如 "5"）
         ↓
从工作流模板中查找对应节点
         ↓
提取节点的 title 或 class_type
         ↓
返回友好的节点名称（如 "KSampler"）
```

---

## 📝 数据结构

### 任务数据结构

```javascript
{
  taskId: "task-123",
  comfyuiUrl: "http://127.0.0.1:8188",
  status: "executing",
  progress: 50,
  currentNode: "5",                    // 当前执行的节点 ID
  currentNodeName: "KSampler",         // 当前执行的节点名称
  nodeHistory: [                       // 节点执行历史
    { nodeId: "1", nodeName: "CheckpointLoader", timestamp: 1700800000000, timeStr: "10:30:00" },
    { nodeId: "2", nodeName: "CLIPLoader", timestamp: 1700800001000, timeStr: "10:30:01" }
  ],
  workflowTemplate: {...},             // 保存的工作流模板
  startTime: 1700800000000,
  lastUpdateTime: 1700800005000,
  error: null
}
```

### 节点历史项结构

```javascript
{
  nodeId: "5",                         // 节点 ID
  nodeName: "KSampler",                // 节点名称
  timestamp: 1700800002000,            // 执行时间戳
  timeStr: "10:30:02"                  // 可读的时间字符串
}
```

---

## 🧪 演示页面

访问以下地址查看完整的节点追踪演示：

```
http://localhost:3002/task-node-tracking-example.html
```

演示页面包含：
- 🎛️ 任务输入控制
- 📍 实时节点执行时间线
- 📊 统计信息显示
- 📝 实时日志输出
- 📈 完整的执行报告

---

## ⚙️ 配置选项

### 轮询间隔

```javascript
// 快速反应（1 秒）
const monitor = new TaskProgressMonitor({ pollInterval: 1000 });

// 标准设置（5 秒，默认）
const monitor = new TaskProgressMonitor({ pollInterval: 5000 });

// 保守设置（10 秒）
const monitor = new TaskProgressMonitor({ pollInterval: 10000 });
```

### WebSocket 开关

```javascript
// 启用 WebSocket（推荐）
const monitor = new TaskProgressMonitor({ useWebSocket: true });

// 禁用 WebSocket（仅使用轮询）
const monitor = new TaskProgressMonitor({ useWebSocket: false });
```

---

## 💡 最佳实践

1. **始终提供工作流模板**
   - 这样可以显示友好的节点名称
   - 而不是仅显示节点 ID

2. **启用 WebSocket**
   - 提供实时的节点变化通知
   - 减少不必要的延迟

3. **监听完成事件后打印报告**
   ```javascript
   monitor.listeners.onComplete = (data) => {
     monitor.printNodeHistory(data.taskId);
   };
   ```

4. **使用节点统计分析性能**
   ```javascript
   const stats = monitor.getNodeStats(taskId);
   // 找出耗时最长的节点进行优化
   const slowest = Object.entries(stats.timeSpent)
     .sort((a, b) => b[1].avg - a[1].avg)[0];
   console.log(`最慢的节点: [${slowest[0]}] ${slowest[1].avg}ms`);
   ```

---

## 🔧 故障排除

### 问题：节点名称显示为 ID

**原因**：没有提供工作流模板或模板中没有对应的节点

**解决方案**：在调用 `monitorTask` 时传入正确的工作流模板

```javascript
monitor.monitorTask(taskId, comfyuiUrl, null, workflowTemplate);
```

### 问题：WebSocket 连接失败

**原因**：ComfyUI 的 WebSocket 地址不可达

**解决方案**：系统会自动降级到轮询模式，仍然可以正常工作

### 问题：没有看到节点变化

**原因**：轮询间隔太长，错过了节点变化

**解决方案**：减小轮询间隔或使用 WebSocket

```javascript
const monitor = new TaskProgressMonitor({
  pollInterval: 1000,  // 改为 1 秒
  useWebSocket: true   // 并启用 WebSocket
});
```

---

## 📚 总结

新的节点追踪系统提供了：

✨ **实时性** - WebSocket 实时推送或高频轮询  
✨ **准确性** - 完整的节点历史记录  
✨ **可视性** - 友好的节点名称和时间线显示  
✨ **分析性** - 详细的执行耗时统计  
✨ **可靠性** - WebSocket 失败自动降级  

可以立即在项目中使用！
