/**
 * WebSocket 进度监听 API 路由
 */

const express = require('express');
const router = express.Router();
const { getWSMiddleware } = require('../middleware/wsMiddleware');

/**
 * GET /api/comfyui/ws/status
 * 获取 WebSocket 连接状态
 */
router.get('/ws/status', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const wsMiddleware = getWSMiddleware();
    const status = wsMiddleware.getStatus();
    
    res.json({
      success: true,
      message: 'WebSocket 状态查询成功',
      data: status
    });
  } catch (error) {
    console.error('❌ 获取 WebSocket 状态失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/comfyui/ws/connect
 * 连接到 ComfyUI WebSocket
 */
router.post('/ws/connect', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { comfyuiUrl } = req.body;
    
    if (!comfyuiUrl) {
      return res.status(400).json({
        success: false,
        message: '缺少 comfyuiUrl 参数'
      });
    }
    
    console.log(`\n========== WebSocket 连接请求 =========`);
    console.log('ComfyUI 地址:', comfyuiUrl);
    
    const wsMiddleware = getWSMiddleware();
    wsMiddleware.getBroadcaster().connectToComfyUI(comfyuiUrl);
    
    res.json({
      success: true,
      message: '已连接到 ComfyUI',
      data: wsMiddleware.getStatus()
    });
  } catch (error) {
    console.error('❌ WebSocket 连接失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/comfyui/ws/task/:promptId
 * 获取任务进度信息
 */
router.get('/ws/task/:promptId', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { promptId } = req.params;
    
    const wsMiddleware = getWSMiddleware();
    const taskInfo = wsMiddleware.getBroadcaster().getTaskInfo(promptId);
    
    if (!taskInfo) {
      return res.status(404).json({
        success: false,
        message: '任务不存在或已过期'
      });
    }
    
    res.json({
      success: true,
      message: '任务信息查询成功',
      data: taskInfo
    });
  } catch (error) {
    console.error('❌ 获取任务信息失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/comfyui/ws/tasks/active
 * 获取所有活跃任务
 */
router.get('/ws/tasks/active', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const wsMiddleware = getWSMiddleware();
    const activeTasks = wsMiddleware.getBroadcaster().getActiveTasks();
    
    res.json({
      success: true,
      message: '活跃任务查询成功',
      data: activeTasks,
      count: Object.keys(activeTasks).length
    });
  } catch (error) {
    console.error('❌ 获取活跃任务失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/prompt/:promptId
 * 获取提示词信息（用于计算节点总数）
 */
router.get('/prompt/:promptId', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { promptId } = req.params;
    
    const wsMiddleware = getWSMiddleware();
    const promptInfo = wsMiddleware.getBroadcaster().getPromptInfo(promptId);
    
    if (!promptInfo.success) {
      return res.status(404).json({
        success: false,
        message: promptInfo.message
      });
    }
    
    res.json({
      success: true,
      message: '提示词信息查询成功',
      prompt: promptInfo.prompt,
      nodeCount: promptInfo.nodeCount
    });
  } catch (error) {
    console.error('❌ 获取提示词失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/comfyui/ws/disconnect
 * 断开 ComfyUI WebSocket 连接
 */
router.post('/ws/disconnect', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    console.log('========== 断开 WebSocket 连接 =========');
    
    const wsMiddleware = getWSMiddleware();
    wsMiddleware.getBroadcaster().disconnect();
    
    res.json({
      success: true,
      message: 'ComfyUI WebSocket 已断开',
      data: wsMiddleware.getStatus()
    });
  } catch (error) {
    console.error('❌ 断开连接失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;
