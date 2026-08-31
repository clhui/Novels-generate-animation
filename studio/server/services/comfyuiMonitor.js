/**
 * ComfyUI WebSocket 实时监控
 *
 * 作为上游连到 ComfyUI 的 /ws（clientId 随机），监听 progress / executing /
 * executed / status 报文，转发到应用级 /ws-progress 广播（复用 ws.js 的 broadcast），
 * 前端 wsBus 订阅 type === 'comfyui-progress' 即可收到实时进度。
 *
 * 与 REST 轮询（comfyuiClient.pollHistory）互补：有 WS 时进度是实时推送的，
 * 没 WS（ComfyUI 未启动 / 端口不通）时保持静默，轮询照常工作。
 */
const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');
const { broadcast } = require('../ws');

let ws = null;
let clientId = null;
let reconnectTimer = null;
let connected = false;
let lastKnownUrl = null;

/** 从 api_configs 表找启用的 ComfyUI 配置地址（兼容大小写） */
function getComfyUIBaseUrl() {
  const { db } = require('../db');
  const rows = db.prepare('SELECT * FROM api_configs WHERE enabled = 1').all();
  for (const cfg of rows) {
    if (String(cfg.model_type || '').toLowerCase() === 'comfyui' && cfg.endpoint) {
      return cfg.endpoint.replace(/\/$/, '');
    }
  }
  return null;
}

function wsUrlFromBase(base) {
  const url = base.replace(/^http/, 'ws');
  return `${url}/ws?clientId=${clientId}`;
}

function connect() {
  const base = getComfyUIBaseUrl();
  if (!base) return; // 未配置 ComfyUI → 等待下次触发
  lastKnownUrl = base;
  clientId = clientId || uuidv4();

  try {
    ws = new WebSocket(wsUrlFromBase(base));
  } catch (e) {
    scheduleReconnect();
    return;
  }

  const onOpen = () => {
    connected = true;
    broadcast({ type: 'comfyui-status', connected: true, source: 'comfyui' });
  };

  const onMessage = (data) => {
    let msg;
    try { msg = JSON.parse(data.toString()); } catch { return; }
    if (!msg || typeof msg !== 'object' || !msg.type) return;

    switch (msg.type) {
      case 'progress':
        // 节点内步进进度（如 KSampler）：ComfyUI 报文 {type:'progress', data:{value, max}}
        broadcast({
          type: 'comfyui-progress',
          promptId: msg.prompt_id,
          value: msg.data?.value ?? 0,
          max: msg.data?.max ?? 1,
          node: msg.node ?? '',
        });
        break;
      case 'executing':
        // 节点开始执行；node === null 表示整体完成
        broadcast({
          type: 'comfyui-executing',
          promptId: msg.prompt_id,
          node: msg.node ?? '',
        });
        break;
      case 'executed':
        broadcast({ type: 'comfyui-executed', promptId: msg.prompt_id, node: msg.node ?? '' });
        break;
      case 'execution_error':
        broadcast({
          type: 'comfyui-error',
          promptId: msg.prompt_id,
          nodeId: msg.node_id ?? '',
          message: (msg.exception_message || msg.exception_type || '执行错误').slice(0, 500),
        });
        break;
      case 'status':
        // 队列变化：queue_remaining / queue_pending / queue_running
        broadcast({
          type: 'comfyui-status',
          promptId: msg.data?.status?.prompt_id ?? '',
          queueRemaining: msg.data?.status?.exec_info?.queue_remaining ?? 0,
          connected: true,
        });
        break;
      default:
        break;
    }
  };

  const onClose = () => {
    connected = false;
    broadcast({ type: 'comfyui-status', connected: false, source: 'comfyui' });
    ws = null;
    scheduleReconnect();
  };

  const onError = () => {
    connected = false;
    try { ws?.close(); } catch { /* 已断开 */ }
  };

  ws.on('open', onOpen);
  ws.on('message', onMessage);
  ws.on('close', onClose);
  ws.on('error', onError);
}

function scheduleReconnect() {
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect();
  }, 5000);
}

/** 初始化（应用启动时调用）；也支持 ComfyUI 配置变更后重新连接 */
function init() {
  connect();
}

/** 强制断开重连（配置变更 / 测试连接成功后调用） */
function reconnect() {
  try { ws?.close(); } catch { /* 忽略 */ }
  ws = null;
  reconnectTimer = null;
  connect();
}

module.exports = { init, reconnect, isConnected: () => connected };
