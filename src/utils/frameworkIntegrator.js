/**
 * 🆕 框架整合器 - 统一使用 Scenarios + Adapters 框架
 * 这是生成服务和具体场景实现之间的中间层
 */

const { getInitializedFactory } = require('./adapters/scenarios/ScenarioFactory');
const AdapterFactory = require('./adapters/AdapterFactory');
const axios = require('axios');

class FrameworkIntegrator {
  /**
   * 通过场景工厂执行生成
   * @param {string} apiType - 场景类型（text2text等）
   * @param {Object} config - API配置
   * @param {Object} content - 输入内容
   * @param {Object} options - 生成选项
   * @returns {Promise} 生成结果
   */
  static async executeWithScenario(apiType, config, content, options = {}) {
    console.log('\n========== 场景工厂执行 =========')
    console.log('场景类型:', apiType);
    console.log('厂商:', config.vendor);

    try {
      // 1. 获取已初始化的场景工厂
      const factory = await getInitializedFactory();
      
      // 2. 获取场景实例
      if (!factory.hasScenario(apiType)) {
        throw new Error(`不支持的场景: ${apiType}`);
      }
      const scenario = factory.getScenario(apiType);

      // 3. 获取或创建适配器
      const adapter = AdapterFactory.getAdapter(config.vendor);
      if (!adapter) {
        throw new Error(`不支持的厂商: ${config.vendor}`);
      }

      console.log('场景:', scenario.constructor.name);
      console.log('适配器:', adapter.constructor.name);

      // 4. 验证输入
      const validation = scenario.validateInput(content);
      if (!validation.valid) {
        return {
          success: false,
          message: '输入验证失败: ' + validation.errors.join(', '),
          error: validation.errors.join(', ')
        };
      }

      // 5. 转换输入
      let transformedInput;
      try {
        transformedInput = scenario.transformInput(content);
        console.log('输入转换成功:', transformedInput);
      } catch (error) {
        return {
          success: false,
          message: `输入转换失败: ${error.message}`,
          error: error.message
        };
      }

      // 6. 构建 API 请求
      const apiRequest = adapter.transformRequest(transformedInput, config);
      console.log('构建 API 请求:', {
        method: apiRequest.method,
        url: apiRequest.url
      });

      // 7. 发送 API 请求
      const apiResponse = await axios({
        method: apiRequest.method,
        url: apiRequest.url,
        headers: apiRequest.headers,
        data: apiRequest.data,
        timeout: apiRequest.timeout || 90000
      });
      console.log('API 调用成功');

      // 8. 转换响应
      const transformedResponse = adapter.transformResponse(apiResponse.data);
      console.log('响应转换成功');

      // 9. 转换为场景输出
      const output = scenario.transformOutput(transformedResponse);
      console.log('✅ 场景执行完成');
      
      return {
        success: true,
        data: output,
        message: '✅ 生成成功'
      };
    } catch (error) {
      console.error('❌ 场景执行失败:', error.message);
      return {
        success: false,
        message: '生成失败: ' + error.message,
        error: error.message
      };
    }
  }

  /**
   * 验证场景配置
   * @param {string} apiType - 场景类型
   * @param {Object} config - API配置
   * @returns {Promise} { success, message, issues }
   */
  static async validateScenarioConfig(apiType, config) {
    console.log('\n========== 场景配置验证 =========');
    console.log('场景:', apiType);
    console.log('厂商:', config.vendor);

    try {
      // 1. 获取已初始化的场景工厂
      const factory = await getInitializedFactory();
      
      // 2. 检查场景是否存在
      if (!factory.hasScenario(apiType)) {
        return {
          success: false,
          message: `不支持的场景: ${apiType}`,
          issues: []
        };
      }

      const adapter = AdapterFactory.getAdapter(config.vendor);
      if (!adapter) {
        return {
          success: false,
          message: `不支持的厂商: ${config.vendor}`,
          issues: []
        };
      }

      // 验证适配器配置
      const validationResult = await adapter.validateConfig(config);
      
      return {
        success: validationResult.success,
        message: validationResult.message,
        issues: validationResult.issues || []
      };
    } catch (error) {
      return {
        success: false,
        message: '验证失败: ' + error.message,
        issues: [error.message]
      };
    }
  }

  /**
   * 获取场景支持的生成方式
   * @returns {Array} 支持的API类型列表
   */
  static getSupportedScenarios() {
    return [
      'text2text',
      'text2image',
      'image2image',
      'text2video',
      'image2video',
      'text2voice',
      'text2music',
      'text2sound',
      'voice2voice'
    ];
  }

  /**
   * 获取厂商支持的API类型
   * @param {string} vendor - 厂商名称
   * @returns {Array} 支持的API类型列表
   */
  static getVendorSupportedTypes(vendor) {
    const adapter = AdapterFactory.getAdapter(vendor);
    if (!adapter) {
      return [];
    }

    // 获取适配器支持的API类型
    if (adapter.getSupportedTypes) {
      return adapter.getSupportedTypes();
    }

    // 默认支持的类型
    const defaultSupport = {
      'alibaba': ['text2text', 'text2image', 'text2voice', 'text2music', 'text2sound'],
      'openai': ['text2text', 'text2image', 'text2voice'],
      'anthropic': ['text2text'],
      'deepseek': ['text2text'],
      'comfyui': ['text2image', 'image2image', 'text2video', 'image2video', 'lip2video'],
      'elevenlabs': ['text2voice', 'voice2voice'],
      'soundraw': ['text2music'],
      'eleven': ['text2voice', 'voice2voice']
    };

    return defaultSupport[vendor.toLowerCase()] || [];
  }

  /**
   * 获取场景的字段定义
   * @param {string} apiType - 场景类型
   * @returns {Object} 字段定义
   */
  static getScenarioSchema(apiType) {
    const schemas = {
      'text2text': {
        type: 'text2text',
        name: '文生文',
        fields: [
          { name: 'prompt', type: 'textarea', label: '提示词', required: true },
          { name: 'temperature', type: 'slider', label: '温度', min: 0, max: 2, step: 0.1, default: 0.7 },
          { name: 'maxTokens', type: 'number', label: '最大Token数', min: 10, max: 4000, default: 2000 }
        ]
      },
      'text2image': {
        type: 'text2image',
        name: '文生图',
        fields: [
          { name: 'prompt', type: 'textarea', label: '图像描述', required: true },
          { name: 'size', type: 'select', label: '图像尺寸', options: ['512x512', '1024x1024', '1024x768', '768x1024'], default: '1024x1024' },
          { name: 'quality', type: 'select', label: '质量', options: ['standard', 'hd'], default: 'standard' }
        ]
      },
      'image2image': {
        type: 'image2image',
        name: '图生图',
        fields: [
          { name: 'image', type: 'file', label: '上传图片', required: true },
          { name: 'prompt', type: 'textarea', label: '修改描述', required: true },
          { name: 'strength', type: 'slider', label: '强度', min: 0, max: 1, step: 0.1, default: 0.8 },
          { name: 'size', type: 'select', label: '输出尺寸', options: ['512x512', '1024x1024', '1024x768', '768x1024'], default: '1024x1024' }
        ]
      },
      'image2video': {
        type: 'image2video',
        name: '图变视频',
        fields: [
          { name: 'image', type: 'file', label: '上传图片', required: true },
          { name: 'prompt', type: 'textarea', label: '动作描述', required: true, placeholder: '描述要添加的位移、旋转等动作' },
          { name: 'negative_prompt', type: 'textarea', label: '反向提示', required: false, placeholder: '描述不想要的效果' },
          { name: 'duration', type: 'number', label: '时長(秒)', min: 1, max: 60, default: 5 },
          { name: 'fps', type: 'select', label: '帧率', options: [12, 24, 30, 60], default: 24 },
          { name: 'resolution', type: 'select', label: '分辨率', options: ['480p', '720p', '1080p', '2k'], default: '720p' },
          { name: 'strength', type: 'slider', label: '位移强度', min: 0, max: 1, step: 0.1, default: 0.7 },
          { name: 'sampler', type: 'select', label: '采样器', options: ['DPM++ 2M Karras', 'Euler', 'LCM', 'DDIM'], default: 'DPM++ 2M Karras' },
          { name: 'steps', type: 'number', label: '采样步数', min: 1, max: 100, default: 20 }
        ]
      },
      'text2video': {
        type: 'text2video',
        name: '文生视频',
        fields: [
          { name: 'prompt', type: 'textarea', label: '视频描述', required: true },
          { name: 'negative_prompt', type: 'textarea', label: '反向提示', required: false, placeholder: '描述不想要的效果' },
          { name: 'duration', type: 'number', label: '时長(秒)', min: 1, max: 60, default: 5 },
          { name: 'fps', type: 'select', label: '帧率', options: [12, 24, 30, 60], default: 24 },
          { name: 'resolution', type: 'select', label: '分辨率', options: ['480p', '720p', '1080p', '2k'], default: '720p' },
          { name: 'sampler', type: 'select', label: '采样器', options: ['DPM++ 2M Karras', 'Euler', 'LCM', 'DDIM'], default: 'DPM++ 2M Karras' },
          { name: 'steps', type: 'number', label: '采样步数', min: 1, max: 100, default: 20 }
        ]
      },
      'text2voice': {
        type: 'text2voice',
        name: '文生语音',
        fields: [
          { name: 'text', type: 'textarea', label: '文本', required: true },
          { name: 'voice', type: 'select', label: '音色', options: ['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer'], default: 'alloy' },
          { name: 'speed', type: 'slider', label: '语速', min: 0.25, max: 4, step: 0.25, default: 1 }
        ]
      },
      'text2music': {
        type: 'text2music',
        name: '文生音乐',
        fields: [
          { name: 'prompt', type: 'textarea', label: '音乐描述', required: true },
          { name: 'duration', type: 'number', label: '音乐时长(秒)', min: 5, max: 120, default: 30 },
          { name: 'genre', type: 'select', label: '音乐风格', options: ['pop', 'rock', 'jazz', 'classical', 'electronic'], default: 'pop' }
        ]
      },
      'text2sound': {
        type: 'text2sound',
        name: '文生音效',
        fields: [
          { name: 'prompt', type: 'textarea', label: '音效描述', required: true },
          { name: 'duration', type: 'number', label: '音效时长(秒)', min: 1, max: 30, default: 5 }
        ]
      },
      'voice2voice': {
        type: 'voice2voice',
        name: '语音克隆',
        fields: [
          { name: 'audioUrl', type: 'url', label: '样例音频', required: true },
          { name: 'text', type: 'textarea', label: '要克隆的文本', required: true },
          { name: 'similarity', type: 'slider', label: '相似度', min: 0, max: 1, step: 0.1, default: 0.8 },
          { name: 'language', type: 'select', label: '语言', options: ['zh-CN', 'en-US', 'ja-JP', 'ko-KR'], default: 'zh-CN' }
        ]
      },
      'lip2video': {
        type: 'lip2video',
        name: '对口型',
        fields: [
          { name: 'image', type: 'file', label: '人物图像', required: true, accept: 'image/*' },
          { name: 'audio', type: 'file', label: '音频文件', required: true, accept: 'audio/*' },
          { name: 'prompt', type: 'textarea', label: '视频描述', required: false, placeholder: '描述对口型视频的风格和效果' },
          { name: 'duration', type: 'number', label: '时长(秒)', min: 1, max: 60, default: 5 },
          { name: 'strength', type: 'slider', label: '对口型强度', min: 0, max: 1, step: 0.1, default: 0.8 },
          { name: 'fps', type: 'number', label: '帧率', min: 5, max: 120, step: 0.5, default: 25 },
          { name: 'dynamic_scale', type: 'slider', label: '动态缩放', min: 0.5, max: 2.0, step: 0.1, default: 1.0 },
          { name: 'inference_steps', type: 'number', label: '推理步数', min: 1, max: 1024, default: 25 },
          { name: 'resolution', type: 'select', label: '分辨率', options: ['480p', '720p', '1080p', '2k'], default: '720p' },
          { name: 'sampler', type: 'select', label: '采样器', options: ['DPM++ 2M Karras', 'Euler', 'LCM', 'DDIM'], default: 'DPM++ 2M Karras' },
          { name: 'steps', type: 'number', label: '采样步数', min: 1, max: 100, default: 20 },
          { name: 'seed', type: 'number', label: '随机种子', min: 0, max: 4294967295, default: 0 }
        ]
      }
    };

    return schemas[apiType] || null;
  }
}

module.exports = { FrameworkIntegrator };
