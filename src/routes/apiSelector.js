const express = require('express');
const router = express.Router();
const ApiSelector = require('../modules/apiSelector');

/**
 * 获取指定API类型的可用配置列表
 * GET /api/selector/configs/:apiType
 */
router.get('/selector/configs/:apiType', (req, res) => {
  try {
    res.set('Content-Type', 'application/json; charset=utf-8');
    const apiType = req.params.apiType;
    
    const configs = ApiSelector.getConfigsByType(apiType);
    const stepInfo = ApiSelector.getStepInfo(apiType);
    
    res.json({
      success: true,
      apiType: apiType,
      step: stepInfo,
      configs: configs,
      total: configs.length
    });
  } catch (error) {
    console.error('获取API配置失败:', error);
    res.status(500).json({
      success: false,
      message: '获取API配置失败',
      error: error.message
    });
  }
});

/**
 * 获取指定配置的详细信息
 * GET /api/selector/config/:configId
 */
router.get('/selector/config/:configId', (req, res) => {
  try {
    res.set('Content-Type', 'application/json; charset=utf-8');
    const configId = req.params.configId;
    
    const config = ApiSelector.getConfigDetail(configId);
    if (!config) {
      return res.status(404).json({
        success: false,
        message: '配置不存在'
      });
    }
    
    res.json({
      success: true,
      config: config
    });
  } catch (error) {
    console.error('获取配置详情失败:', error);
    res.status(500).json({
      success: false,
      message: '获取配置详情失败',
      error: error.message
    });
  }
});

/**
 * 获取指定API类型的默认配置
 * GET /api/selector/default/:apiType
 */
router.get('/selector/default/:apiType', (req, res) => {
  try {
    res.set('Content-Type', 'application/json; charset=utf-8');
    const apiType = req.params.apiType;
    
    const config = ApiSelector.getDefaultConfig(apiType);
    if (!config) {
      return res.status(404).json({
        success: false,
        message: `未找到${apiType}类型的可用配置`
      });
    }
    
    res.json({
      success: true,
      config: config
    });
  } catch (error) {
    console.error('获取默认配置失败:', error);
    res.status(500).json({
      success: false,
      message: '获取默认配置失败',
      error: error.message
    });
  }
});

/**
 * 验证配置是否有效
 * POST /api/selector/validate
 */
router.post('/api/selector/validate', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  let body = '';
  req.on('data', chunk => {
    body += chunk.toString('utf8');
  });
  
  req.on('end', () => {
    try {
      const data = JSON.parse(body);
      const configId = data.configId;
      
      if (!configId) {
        return res.status(400).json({
          success: false,
          message: '缺少configId参数'
        });
      }
      
      const result = ApiSelector.validateConfig(configId);
      res.json({
        success: true,
        validated: result.valid,
        message: result.error || '配置有效'
      });
    } catch (error) {
      console.error('验证配置失败:', error);
      res.status(400).json({
        success: false,
        message: '验证配置失败',
        error: error.message
      });
    }
  });
});

/**
 * 获取完整的工作流配置（所有步骤的可用API选项）
 * GET /api/selector/workflow
 */
router.get('/selector/workflow', (req, res) => {
  try {
    res.set('Content-Type', 'application/json; charset=utf-8');
    
    const workflowConfigs = ApiSelector.getWorkflowConfigs();
    
    res.json({
      success: true,
      workflow: workflowConfigs,
      totalSteps: Object.keys(workflowConfigs).length
    });
  } catch (error) {
    console.error('获取工作流配置失败:', error);
    res.status(500).json({
      success: false,
      message: '获取工作流配置失败',
      error: error.message
    });
  }
});

/**
 * 获取指定API类型和模型的配置
 * GET /api/selector/configs/:apiType/:modelType
 */
router.get('/selector/configs/:apiType/:modelType', (req, res) => {
  try {
    res.set('Content-Type', 'application/json; charset=utf-8');
    const apiType = req.params.apiType;
    const modelType = decodeURIComponent(req.params.modelType);
    
    const configs = ApiSelector.getConfigsByModel(apiType, modelType);
    
    res.json({
      success: true,
      apiType: apiType,
      modelType: modelType,
      configs: configs.map(config => ({
        id: config.id,
        name: config.name,
        endpoint: config.endpoint,
        provider: ApiSelector.constructor.getProvider(config)
      })),
      total: configs.length
    });
  } catch (error) {
    console.error('获取模型配置失败:', error);
    res.status(500).json({
      success: false,
      message: '获取模型配置失败',
      error: error.message
    });
  }
});

module.exports = router;
