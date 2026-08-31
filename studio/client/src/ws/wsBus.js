/**
 * WebSocket 进度总线（单例）
 * 全应用只开一条 /ws-progress 连接，各组件通过 subscribe 订阅。
 * 之前每个 useWebSocket() 调用各开一条连接，布局+面板叠加后会开 3 条。
 */

const listeners = new Set();
let ws = null;
let connected = false;
let reconnectTimer = null;
let connecting = false;

function notify(event) {
  listeners.forEach((fn) => {
    try { fn(event); } catch (e) { /* 单个订阅者异常不影响其他 */ }
  });
}

function setConnected(v) {
  if (connected === v) return;
  connected = v;
  notify({ type: '__connected__', connected: v });
}

function connect() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
  if (typeof window === 'undefined') return;
  connecting = true;
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  try {
    ws = new WebSocket(`${proto}://${window.location.host}/ws-progress`);
  } catch {
    scheduleReconnect();
    return;
  }

  ws.onopen = () => { connecting = false; setConnected(true); };
  ws.onclose = () => { connecting = false; setConnected(false); scheduleReconnect(); };
  ws.onerror = () => { setConnected(false); };

  ws.onmessage = (evt) => {
    try {
      notify(JSON.parse(evt.data));
    } catch { /* 非 JSON 消息忽略 */ }
  };
}

function scheduleReconnect() {
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect();
  }, 3000);
}

/**
 * 订阅进度事件（含连接状态事件 __connected__）
 * @param {(event: object) => void} fn
 * @returns {() => void} 取消订阅
 */
export function subscribe(fn) {
  listeners.add(fn);
  connect();
  // 立即同步当前连接状态
  fn({ type: '__connected__', connected });
  return () => listeners.delete(fn);
}

export function isConnected() {
  return connected;
}

export function getConnection() {
  return ws;
}
