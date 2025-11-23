const express = require('express');
const router = express.Router();
const axios = require('axios');
const AdapterFactory = require('../utils/adapters/AdapterFactory');

/**
 * 获取所有可用的适配器信息
 * GET /api/adapters
 */
router.get('/', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const adapterInfo = AdapterFactory.getAllAdapterInfo();
    const supportedTypes = AdapterFactory.getSupportedTypes();
    
    res.json({
      success: true,
      data: adapterInfo,
      supportedTypes: supportedTypes,
      total: supportedTypes.length
    });
  } catch (error) {
    console.error('获取适配器信息失败:', error);
    res.status(500).json({
      success: false,
      message: '获取适配器信息失败',
      error: error.message
    });
  }
});

/**
 * 获取指定类型适配器的配置 Schema
 * GET /api/adapters/schema/:modelType
 */
router.get('/schema/:modelType', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { modelType } = req.params;
    
    if (!AdapterFactory.isSupported(modelType)) {
      return res.status(400).json({
        success: false,
        message: `不支持的模型类型: ${modelType}`,
        supportedTypes: AdapterFactory.getSupportedTypes()
      });
    }
    
    const schema = AdapterFactory.getSchema(modelType);
    
    res.json({
      success: true,
      modelType: modelType,
      schema: schema
    });
  } catch (error) {
    console.error('获取 Schema 失败:', error);
    res.status(500).json({
      success: false,
      message: '获取 Schema 失败',
      error: error.message
    });
  }
});

/**
 * 验证 API 配置
 * POST /api/adapters/validate-config
 * 
 * Body:
 * {
 *   "modelType": "alibaba",
 *   "apiKey": "sk-xxx",
 *   "endpoint": "https://dashscope.aliyuncs.com/api/v1",
 *   "model": "qwen-turbo",
 *   "apiType": "text-generation"
 * }
 */
router.post('/validate-config', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const {
      modelType,
      apiKey,
      endpoint,
      model,
      apiType = 'text-generation'
    } = req.body;

    console.log('\n========== 验证 API 配置 =========');
    console.log('模型类型:', modelType);
    console.log('API 类型:', apiType);
    console.log('模型:', model);

    // 验证必填字段
    if (!modelType || !apiKey) {
      return res.status(400).json({
        success: false,
        message: '缺少必要参数: modelType 和 apiKey',
        code: 'MISSING_PARAMS'
      });
    }

    // 检查是否支持该模型类型
    if (!AdapterFactory.isSupported(modelType)) {
      return res.status(400).json({
        success: false,
        message: `不支持的模型类型: ${modelType}`,
        supportedTypes: AdapterFactory.getSupportedTypes(),
        code: 'UNSUPPORTED_MODEL_TYPE'
      });
    }

    // 获取适配器实例
    const adapter = AdapterFactory.getAdapter(modelType);

    // 准备配置对象
    const config = {
      apiKey,
      endpoint,
      model,
      apiType
    };

    // 调用适配器的验证方法
    const result = await adapter.validateConnection(config);

    if (result.success) {
      console.log('✅ API 配置验证成功');
      console.log('========== 验证完成 =========\n');

      return res.json({
        success: true,
        message: '配置验证成功',
        data: result.data,
        modelType: modelType
      });
    } else {
      console.log('❌ API 配置验证失败:', result.message);
      console.log('========== 验证失败 =========\n');

      return res.status(400).json({
        success: false,
        message: result.message,
        code: result.code,
        details: result.details
      });
    }
  } catch (error) {
    console.error('❌ 验证配置出错:', error.message);
    console.log('========== 验证异常 =========\n');

    res.status(500).json({
      success: false,
      message: '验证配置时发生错误',
      error: error.message,
      code: 'VALIDATION_ERROR'
    });
  }
});

/**
 * 调用适配器生成内容
 * POST /api/adapters/generate
 * 
 * Body:
 * {
 *   "modelType": "alibaba",
 *   "apiKey": "sk-xxx",
 *   "endpoint": "https://dashscope.aliyuncs.com/api/v1",
 *   "model": "qwen-turbo",
 *   "apiType": "text-generation",
 *   "userInput": {
 *     "prompt": "写一首诗",
 *     "temperature": 0.7,
 *     "maxTokens": 500
 *   }
 * }
 */
router.post('/generate', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const {
      modelType,
      apiKey,
      endpoint,
      model,
      apiType = 'text-generation',
      userInput = {}
    } = req.body;

    console.log('\n========== 开始生成内容 =========');
    console.log('模型类型:', modelType);
    console.log('API 类型:', apiType);
    console.log('提示词:', userInput.prompt?.substring(0, 50) + '...');

    // 验证必填字段
    if (!modelType || !apiKey || !userInput.prompt) {
      return res.status(400).json({
        success: false,
        message: '缺少必要参数',
        code: 'MISSING_PARAMS'
      });
    }

    // 检查适配器是否支持
    if (!AdapterFactory.isSupported(modelType)) {
      return res.status(400).json({
        success: false,
        message: `不支持的模型类型: ${modelType}`,
        supportedTypes: AdapterFactory.getSupportedTypes(),
        code: 'UNSUPPORTED_MODEL_TYPE'
      });
    }

    // 获取适配器实例
    const adapter = AdapterFactory.getAdapter(modelType);

    // 验证用户输入
    const inputValidation = adapter.validateUserInput(userInput);
    if (!inputValidation.valid) {
      return res.status(400).json({
        success: false,
        message: '用户输入验证失败',
        errors: inputValidation.errors,
        code: 'INVALID_USER_INPUT'
      });
    }

    // 准备配置对象
    const adapterConfig = {
      apiKey,
      endpoint,
      model,
      apiType
    };

    // 转换请求格式
    const apiRequest = adapter.transformRequest(userInput, adapterConfig);

    console.log('发送请求到 API...');

    // 发送请求到 API
    const apiResponse = await axios({
      method: apiRequest.method,
      url: apiRequest.url,
      headers: apiRequest.headers,
      data: apiRequest.data,
      timeout: apiRequest.timeout || 30000
    });

    console.log('收到 API 响应');

    // 转换响应格式
    const transformedResponse = adapter.transformResponse(apiResponse.data, apiType);

    if (transformedResponse.success) {
      console.log('✅ 内容生成成功');
      console.log('========== 生成完成 =========\n');

      return res.json({
        success: true,
        message: '内容生成成功',
        data: transformedResponse.content,
        modelType: modelType,
        apiType: apiType
      });
    } else {
      console.log('❌ 内容生成失败:', transformedResponse.content?.error);
      console.log('========== 生成失败 =========\n');

      return res.status(400).json({
        success: false,
        message: transformedResponse.content?.error || '内容生成失败',
        code: 'GENERATION_FAILED'
      });
    }
  } catch (error) {
    console.error('❌ 生成内容出错:', error.message);
    console.log('========== 生成异常 =========\n');

    // 处理 API 错误
    let errorMessage = error.message;
    let errorCode = 'GENERATION_ERROR';

    if (error.response?.status === 401 || error.response?.status === 403) {
      errorMessage = 'API 密钥无效或已过期';
      errorCode = 'INVALID_API_KEY';
    } else if (error.response?.status === 429) {
      errorMessage = '请求过于频繁，请稍后再试';
      errorCode = 'RATE_LIMITED';
    } else if (error.code === 'ECONNABORTED') {
      errorMessage = '请求超时，请检查网络连接';
      errorCode = 'TIMEOUT';
    } else if (error.code === 'ENOTFOUND') {
      errorMessage = '无法连接到 API 服务器';
      errorCode = 'NETWORK_ERROR';
    }

    res.status(500).json({
      success: false,
      message: errorMessage,
      error: error.message,
      code: errorCode,
      details: error.response?.data
    });
  }
});

module.exports = router;
