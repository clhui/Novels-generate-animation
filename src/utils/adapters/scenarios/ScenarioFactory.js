/**
 * 场景适配器工厂
 * 管理所有场景适配器的注册和创建
 */
class ScenarioFactory {
  constructor() {
    this.scenarios = new Map();
  }

  /**
   * 初始化所有场景（支持异步加载）
   */
  async initializeScenarios() {
    // 尝试加载所有场景适配器
    const scenarioList = [
      { name: 'text2text', file: './Text2TextScenario.js' },
      { name: 'text2image', file: './Text2ImageScenario.js' },
      { name: 'image2image', file: './Image2ImageScenario.js' },
      { name: 'text2video', file: './Text2VideoScenario.js' },
      { name: 'image2video', file: './Image2VideoScenario.js' },
      { name: 'text2voice', file: './Text2VoiceScenario.js' },
      { name: 'text2music', file: './Text2MusicScenario.js' },
      { name: 'text2sound', file: './Text2SoundScenario.js' },
      { name: 'voice2voice', file: './VoiceCloneScenario.js' },
      { name: 'lip2video', file: './Lip2VideoScenario.js' }
    ];

    for (const scenario of scenarioList) {
      try {
        // 支持 CommonJS 和 ES6 模块
        let ScenarioClass;
        try {
          // 先尝试 CommonJS require
          ScenarioClass = require(scenario.file.replace('.js', ''));
          if (ScenarioClass.default) {
            ScenarioClass = ScenarioClass.default;
          }
        } catch (requireError) {
          // 如果是 ES6 模块，使用动态 import
          const path = require('path');
          const modulePath = path.join(__dirname, scenario.file);
          try {
            ScenarioClass = await import(modulePath);
            ScenarioClass = ScenarioClass.default || ScenarioClass;
          } catch (importError) {
            throw new Error(`既不是 CommonJS 也不是 ES6 模块: ${importError.message}`);
          }
        }
        
        const instance = new ScenarioClass();
        this.registerScenario(scenario.name, instance);
        console.log(`✅ 场景已注册: ${scenario.name}`);
      } catch (error) {
        console.warn(`⚠️ 场景加载失败 ${scenario.name}: ${error.message}`);
      }
    }

    console.log(`🎯 共注册了 ${this.scenarios.size} 个场景适配器`);
  }

  /**
   * 注册场景适配器
   */
  registerScenario(name, scenario) {
    if (!name || !scenario) {
      throw new Error('场景名和实例不能为空');
    }

    this.scenarios.set(name, scenario);
    console.log(`📝 已注册场景: ${name}`);
  }

  /**
   * 获取场景适配器
   */
  getScenario(name) {
    if (!this.scenarios.has(name)) {
      throw new Error(`场景不存在: ${name}`);
    }
    return this.scenarios.get(name);
  }

  /**
   * 获取所有场景
   */
  getAllScenarios() {
    const result = {};
    for (const [name, scenario] of this.scenarios) {
      result[name] = scenario.getScenarioInfo();
    }
    return result;
  }

  /**
   * 检查场景是否存在
   */
  hasScenario(name) {
    return this.scenarios.has(name);
  }

  /**
   * 获取场景列表
   */
  getScenarioList() {
    return Array.from(this.scenarios.keys());
  }

  /**
   * 注销场景
   */
  unregisterScenario(name) {
    if (this.scenarios.has(name)) {
      this.scenarios.delete(name);
      console.log(`🗑️ 已注销场景: ${name}`);
      return true;
    }
    return false;
  }

  /**
   * 清空所有场景
   */
  clearAll() {
    const count = this.scenarios.size;
    this.scenarios.clear();
    console.log(`🧹 已清空 ${count} 个场景`);
  }
}

// 创建全局单例
let factoryInstance = null;
let initializePromise = null;

function getScenarioFactory() {
  if (!factoryInstance) {
    factoryInstance = new ScenarioFactory();
  }
  return factoryInstance;
}

/**
 * 获取已初始化的工厂实例
 */
async function getInitializedFactory() {
  const factory = getScenarioFactory();
  
  if (!initializePromise) {
    initializePromise = factory.initializeScenarios();
  }
  
  await initializePromise;
  return factory;
}

// 支持 CommonJS
module.exports = {
  ScenarioFactory,
  getScenarioFactory,
  getInitializedFactory
};

// 支持 ES6 import
if (typeof module !== 'undefined' && module.exports) {
  module.exports.default = ScenarioFactory;
}
