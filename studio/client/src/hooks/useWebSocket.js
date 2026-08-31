import { useCallback, useEffect, useRef, useState } from 'react';
import { subscribe } from '../ws/wsBus';

/**
 * WebSocket 进度订阅 hook（基于全局单例 wsBus）
 * 监听 /ws-progress，按类型过滤消息
 * @param {string[]} types 感兴趣的消息类型（如 ['pipeline-progress', 'asset-progress']）
 * @returns {{connected: boolean, messages: object[], clear: () => void, latestFor: (projectId: string, type?: string) => object|null}}
 */
export function useWebSocket(types = []) {
  const [messages, setMessages] = useState([]);
  const [connected, setConnected] = useState(false);
  const typesRef = useRef(types);
  typesRef.current = types;

  useEffect(() => {
    const unsubscribe = subscribe((data) => {
      if (data.type === '__connected__') {
        setConnected(data.connected);
        return;
      }
      const t = typesRef.current;
      if (t.length === 0 || t.includes(data.type)) {
        setMessages((prev) => [...prev.slice(-199), data]);
      }
    });
    return unsubscribe;
  }, []);

  /** 清空已收消息 */
  const clear = useCallback(() => setMessages([]), []);

  /** 取某个 projectId 的最新进度（无则 null） */
  const latestFor = useCallback((projectId, type) => {
    const list = messages.filter((m) => m.projectId === projectId && (!type || m.type === type));
    return list.length ? list[list.length - 1] : null;
  }, [messages]);

  return { connected, messages, clear, latestFor };
}

export default useWebSocket;
