/**
 * AI 适配器桥接层
 * 连接新 server/ 与现有的 src/utils/adapters/ 和 src/utils/aiService.js
 */
const path = require('path');

// 动态加载遗留适配器
let legacyAdapters = null;
let legacyAIService = null;

function loadLegacyAdapters() {
  if (legacyAdapters) return legacyAdapters;
  try {
    const srcPath = path.resolve(__dirname, '../../../src');
    legacyAdapters = {
      AdapterFactory: require(path.join(srcPath, 'utils/adapters/AdapterFactory')),
      ScenarioFactory: require(path.join(srcPath, 'utils/adapters/scenarios/ScenarioFactory')),
    };
    try {
      legacyAIService = require(path.join(srcPath, 'utils/aiService'));
    } catch {
      console.warn('[Bridge] aiService 加载失败，使用内置实现');
    }
    console.log('[Bridge] 遗留适配器加载成功');
    return legacyAdapters;
  } catch (e) {
    console.warn('[Bridge] 遗留适配器加载失败，使用降级模式:', e.message);
    return null;
  }
}

/**
 * 通过遗留适配器系统调用 AI
 */
async function callViaLegacyAdapter(config, scenario, prompt, params = {}) {
  const adapters = loadLegacyAdapters();
  if (!adapters) throw new Error('适配器系统不可用');

  const { AdapterFactory, ScenarioFactory } = adapters;

  // 初始化工厂
  if (Object.keys(AdapterFactory.adapters).length === 0) {
    AdapterFactory.initialize();
  }

  const adapter = AdapterFactory.getAdapter(config.model_type);

  // 准备适配器配置
  const adapterConfig = {
    apiKey: config.api_key,
    endpoint: config.endpoint,
    model: config.model,
    ...params,
  };

  // 使用场景工厂调用
  if (ScenarioFactory) {
    const scenarioAdapter = ScenarioFactory.getScenario(scenario);
    if (scenarioAdapter) {
      return await scenarioAdapter.execute(adapter, adapterConfig, { prompt, ...params });
    }
  }

  // 降级：直接调用适配器
  return await adapter.generate(adapterConfig, prompt);
}

/**
 * 通过遗留 aiService 调用
 */
async function callViaAIService(config, scenario, input) {
  if (!legacyAIService) {
    throw new Error('aiService 不可用');
  }

  const apiConfigs = legacyAIService.getApiConfigs
    ? await legacyAIService.getApiConfigs()
    : [];

  const matchedConfig = apiConfigs.find((c) => c.model_type === config.model_type)
    || config;

  return await legacyAIService.callAI({
    scenario,
    input,
    config: matchedConfig,
    projectId: input.projectId,
  });
}

/**
 * 智能调用：优先使用遗留适配器，降级到内置实现
 */
async function smartCall(config, scenario, prompt, params = {}) {
  // 尝试遗留适配器
  try {
    loadLegacyAdapters();
    if (legacyAdapters) {
      return await callViaLegacyAdapter(config, scenario, prompt, params);
    }
  } catch (e) {
    console.warn(`[SmartCall] 遗留适配器调用失败: ${e.message}，使用内置实现`);
  }

  // 降级：内置 HTTP 调用
  const orchestrator = require('../orchestrator');
  return await orchestrator._directCall(config, prompt);
}

module.exports = { loadLegacyAdapters, callViaLegacyAdapter, callViaAIService, smartCall };
