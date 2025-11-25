const { ApiConfigDAO } = require('../db/apiConfig');

/**
 * API选择器 - 用于在创作流程中动态选择API和模型
 * 支持按API类型、启用状态进行筛选和选择
 */
class ApiSelector {
  /**
   * 获取指定API类型的所有可用配置
   * @param {string} apiType - API类型 (text2text, text2image, text2video, image2video)
   * @returns {array} 配置列表
   */
  static getConfigsByType(apiType) {
    const configs = ApiConfigDAO.findByApiType(apiType);
    return configs.filter(config => config.enabled).map(config => ({
      id: config.id,
      name: config.name,
      modelType: config.modelType || config.model_type,
      provider: this.getProvider(config.modelType || config.model_type),
      description: this.generateDescription(config)
    }));
  }

  /**
   * 获取指定API类型的配置详情
   * @param {string} configId - 配置ID
   * @returns {object} 完整的配置对象
   */
  static getConfigDetail(configId) {
    return ApiConfigDAO.findById(configId);
  }

  /**
   * 根据模型类型获取特定的配置
   * @param {string} apiType - API类型
   * @param {string} modelType - 模型类型
   * @returns {array} 匹配的配置列表
   */
  static getConfigsByModel(apiType, modelType) {
    const configs = ApiConfigDAO.findByApiType(apiType);
    return configs.filter(config => 
      config.enabled && config.modelType === modelType
    );
  }

  /**
   * 获取API提供商名称
   * @private
   */
  static getProvider(modelType) {
    if (!modelType) return '不详';
    if (modelType === 'ComfyUI') return '本地ComfyUI';
    if (modelType.includes('阿里') || modelType.includes('通义')) return '阿里云';
    if (modelType.includes('腾讯') || modelType.includes('混元')) return '腾讯云';
    if (modelType.includes('百度')) return '百度云';
    if (modelType.includes('DALL-E') || modelType.includes('OpenAI')) return 'OpenAI';
    if (modelType.includes('Midjourney')) return 'Midjourney';
    if (modelType.includes('Runway') || modelType.includes('Pika')) return modelType;
    return '其他';
  }

  /**
   * 生成配置的描述文字
   * @private
   */
  static generateDescription(config) {
    const modelType = config.modelType || config.model_type;
    const provider = this.getProvider(modelType);
    
    if (modelType === 'ComfyUI') {
      const workflow = config.extraConfig?.workflow_template || '未配置';
      return `本地服务 - 工作流: ${workflow}`;
    }
    
    if (config.extraConfig?.model) {
      return `${provider} - 模型: ${config.extraConfig.model}`;
    }
    
    return `${provider}`;
  }

  /**
   * 验证配置是否有效
   * @param {string} configId - 配置ID
   * @returns {object} { valid: boolean, error?: string }
   */
  static validateConfig(configId) {
    const config = this.getConfigDetail(configId);
    
    if (!config) {
      return { valid: false, error: '配置不存在' };
    }
    
    if (!config.enabled) {
      return { valid: false, error: '配置已禁用' };
    }
    
    if (!config.endpoint) {
      return { valid: false, error: 'API端点未配置' };
    }
    
    if (!config.apiKey && config.modelType !== 'ComfyUI') {
      return { valid: false, error: 'API Key未配置' };
    }
    
    return { valid: true };
  }

  /**
   * 获取指定API类型的默认配置
   * @param {string} apiType - API类型
   * @returns {object} 默认配置，优先选择本地ComfyUI（如果是文生图），否则选择第一个可用配置
   */
  static getDefaultConfig(apiType) {
    const configs = this.getConfigsByType(apiType);
    
    if (!configs || configs.length === 0) {
      return null;
    }
    
    // 对于文生图，优先返回ComfyUI配置
    if (apiType === 'text2image') {
      const comfyConfig = configs.find(c => c.modelType === 'ComfyUI');
      if (comfyConfig) {
        return ApiConfigDAO.findById(comfyConfig.id);
      }
    }
    
    // 否则返回第一个配置的完整信息
    return ApiConfigDAO.findById(configs[0].id);
  }

  /**
   * 获取API类型对应的步骤描述
   * @param {string} apiType - API类型
   * @returns {object} 步骤描述
   */
  static getStepInfo(apiType) {
    const stepInfo = {
      text2text: {
        name: 'AI润色',
        description: '使用AI模型对小说内容进行智能润色和改进建议',
        icon: '✏️',
        params: ['content', 'style', 'tone']
      },
      text2image: {
        name: '文生图',
        description: '根据文本描述生成对应的图像',
        icon: '🎨',
        params: ['prompt', 'negativePrompt', 'size', 'style']
      },
      text2video: {
        name: '文生视频',
        description: '根据文本描述生成视频',
        icon: '🎬',
        params: ['prompt', 'duration', 'style', 'quality']
      },
      image2video: {
        name: '图生视频',
        description: '根据图像生成视频',
        icon: '🎥',
        params: ['image', 'prompt', 'duration', 'motion']
      }
    };
    
    return stepInfo[apiType] || { name: '未知步骤', description: '' };
  }

  /**
   * 获取完整的流程配置列表（包含所有步骤和可用的API选项）
   * @returns {object} 包含所有步骤和API选项的配置
   */
  static getWorkflowConfigs() {
    const apiTypes = ['text2text', 'text2image', 'text2video', 'image2video', 'lip2video'];
    const workflow = {};
    
    apiTypes.forEach(apiType => {
      const configs = this.getConfigsByType(apiType);
      const stepInfo = this.getStepInfo(apiType);
      
      workflow[apiType] = {
        step: stepInfo,
        availableConfigs: configs,
        totalConfigs: configs.length,
        defaultConfig: configs.length > 0 ? configs[0] : null
      };
    });
    
    return workflow;
  }
}

module.exports = ApiSelector;
