import { createContext, useContext, useEffect, useState } from 'react';
import { paramRegistryApi } from '../services/studioApi';
import { SCENARIO_OPTIONS, SCENARIO_LABELS } from '../constants/scenarios';

/**
 * 参数注册表上下文：后端唯一能力×参数定义源（/api/param-registry）的前端消费层。
 * - 模块级缓存，整个 SPA 只 fetch 一次；
 * - fetch 失败回退静态 constants/scenarios.js（该文件已降级为 fallback，不删避免非 hook 引用断裂）；
 * - useParamRegistry() 返回安全的 helpers（registry 为 null 时也不抛错）。
 */
const ParamRegistryContext = createContext(null);

let cache = null;   // 成功结果缓存
let inflight = null; // 进行中的 promise（去重）

export function ParamRegistryProvider({ children }) {
  const [registry, setRegistry] = useState(cache);

  useEffect(() => {
    if (cache) { setRegistry(cache); return; }
    if (inflight) {
      let alive = true;
      inflight.then((r) => { if (alive) setRegistry(r); });
      return () => { alive = false; };
    }
    inflight = paramRegistryApi.get()
      .then((r) => {
        if (r && r.success && Array.isArray(r.capabilities)) {
          cache = r;
          setRegistry(r);
        }
        return r;
      })
      .catch((e) => {
        console.warn('[ParamRegistry] 注册表加载失败，回退静态枚举:', e.message);
        inflight = null; // 允许下次重试
        return null;
      });
  }, []);

  return <ParamRegistryContext.Provider value={registry}>{children}</ParamRegistryContext.Provider>;
}

export function useParamRegistry() {
  const registry = useContext(ParamRegistryContext);
  const caps = registry?.capabilities || [];
  const aliases = registry?.aliases || {};

  const byKey = (key) => caps.find((c) => c.key === key) || null;
  const paramsOf = (key) => byKey(key)?.params || [];
  const labelOf = (key) => byKey(key)?.label || SCENARIO_LABELS[key] || key;
  const emojiOf = (key) => byKey(key)?.emoji || '';
  const iconOf = (key) => byKey(key)?.icon || '';
  const debuggableOf = (key) => !!byKey(key)?.debuggable;
  // 场景类型选项（可在工作流管理/向导选为 scenario_type 的能力）
  const scenarioOptions = () => (caps.length
    ? caps.filter((c) => c.workflow_scenario).map((c) => ({ value: c.key, label: c.label }))
    : SCENARIO_OPTIONS);

  return {
    registry,
    ready: !!registry,
    capabilities: caps,
    aliases,
    byKey,
    paramsOf,
    labelOf,
    emojiOf,
    iconOf,
    debuggableOf,
    scenarioOptions,
  };
}
