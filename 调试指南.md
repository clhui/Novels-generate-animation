# ComfyUI WebSocket 报文调试指南

## 📨 快速启动调试

### 1. 启动服务器并查看ComfyUI报文

```bash
npm start
```

你会看到类似这样的输出：

```
✅ WebSocket服务已初始化
🚀 正在连接ComfyUI WebSocket...
✅ 已成功连接到ComfyUI WebSocket
🔌 设置ComfyUI WebSocket事件监听

📨 [ComfyUI WebSocket] 接收报文:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
{
  "type": "status",
  "data": {
    "status": "idle",
    "messages": []
  }
}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

## 📊 报文类型说明

### 1. **status** - 系统状态
```json
{
  "type": "status",
  "data": {
    "status": "idle|executing",
    "messages": []
  }
}
```

### 2. **execution_start** - 执行开始
```json
{
  "type": "execution_start",
  "prompt_id": "abc123def456...",
  "number": 1
}
```

### 3. **executing** - 节点执行中
```json
{
  "type": "executing",
  "prompt_id": "abc123def456...",
  "node": "5",
  "output": null,
  "sid": "xxxxx"
}
```

### 4. **progress** - 进度更新
```json
{
  "type": "progress",
  "data": {
    "value": 2,
    "max": 20
  },
  "prompt_id": "abc123def456...",
  "node": "5"
}
```

### 5. **executed** - 节点完成
```json
{
  "type": "executed",
  "prompt_id": "abc123def456...",
  "node": "5",
  "output": {
    "images": [
      {
        "filename": "image_123.png",
        "subfolder": "",
        "type": "output"
      }
    ]
  },
  "sid": "xxxxx"
}
```

### 6. **execution_error** - 执行错误
```json
{
  "type": "execution_error",
  "prompt_id": "abc123def456...",
  "node_id": "5",
  "exception_message": "Error message here",
  "traceback": "..."
}
```

## 🔍 调试技巧

### 查看特定报文类型
在 `src/utils/comfyUIWebSocket.js` 中的 `setupComfyUIEventListeners` 方法可以看到所有接收的报文。

### 筛选日志输出
```bash
# 只看ComfyUI报文
npm start 2>&1 | grep "ComfyUI WebSocket"

# 只看执行开始的报文
npm start 2>&1 | grep "执行开始"

# 看所有执行消息
npm start 2>&1 | grep -E "执行|进度|完成"
```

### 实时日志查看
如果使用Visual Studio Code，建议：
1. 打开集成终端（Ctrl + `）
2. 运行 `npm start`
3. 终端会实时显示所有报文

## 📋 日志格式说明

每条报文会被打印为：

```
📨 [ComfyUI WebSocket] 接收报文:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ (80个破折号)
{
  JSON格式的完整报文
}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ (80个破折号)
⚡ 节点执行中: 5 prompt_id: abc123... (具体类型的说明)
```

## 🧪 测试场景

### 场景1：提交一个文生图任务
1. 打开 http://localhost:3002/websocket-test.html
2. 输入任务ID
3. 点击"开始监听进度"
4. 服务器终端会实时显示报文

### 场景2：在ComfyUI界面提交任务
1. 打开 ComfyUI Web界面 (http://127.0.0.1:8188)
2. 配置工作流并点击"Queue Prompt"
3. 服务器终端会自动打印所有事件报文

## 💡 常见问题

### Q: 看不到任何报文？
A: 检查ComfyUI是否启动：
```bash
# 检查ComfyUI是否运行
curl http://127.0.0.1:8188/system_stats
```

### Q: 报文太多了怎么办？
A: 可以注释掉第一行的日志打印，只保留关键的类型判断日志：
```javascript
// 注释这行来减少日志
// console.log('📨 [ComfyUI WebSocket] 接收报文:');
```

### Q: 如何保存日志到文件？
A: 使用以下命令：
```bash
npm start > comfyui_logs.txt 2>&1
```

## 🔧 自定义调试

如果需要在报文中添加时间戳，修改代码：

```javascript
console.log(`📨 [${new Date().toISOString()}] [ComfyUI WebSocket] 接收报文:`);
```

## 📞 获取帮助

如有疑问，可以：
1. 查看服务器启动日志
2. 检查前端测试页面的日志面板
3. 使用 `curl` 测试 `/api/websocket/status` 端点
