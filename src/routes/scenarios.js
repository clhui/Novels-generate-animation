/**
 * 场景适配器路由
 * 
 * 负责处理所有场景适配器相关的API请求
 * 包括：获取场景列表、表单Schema、处理场景请求等
 */

const express = require('express');
const router = express.Router();
const { getInitializedFactory } = require('../utils/adapters/scenarios/ScenarioFactory');
const { getParamRules, getParameterLabels, getAllScenarios } = require('../config/scenarioParams');

/**
 * 初始化场景工厂的中间件
 */
let factoryInitialized = false;
let factoryInstance = null;

const ensureFactoryInitialized = async (req, res, next) => {
  if (!factoryInitialized) {
    try {
      factoryInstance = await getInitializedFactory();
      factoryInitialized = true;
    } catch (error) {
      console.error('场景工厂初始化失败:', error);
      return res.status(500).json({
        success: false,
        message: '场景系统初始化失败',
        error: error.message
      });
    }
  }
  next();
};

router.use(ensureFactoryInitialized);

/**
 * 获取场景参数统一配置
 * GET /api/scenario-params-config
 * 
 * 返回所有场景的参数定义，前后端共用
 */
router.get('/config/params', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    res.json({
      success: true,
      paramRules: getParamRules(),
      parameterLabels: getParameterLabels(),
      scenarios: getAllScenarios(),
      message: '场景参数配置已获取，前后端保持一致'
    });
  } catch (error) {
    console.error('获取参数配置失败:', error);
    res.status(500).json({
      success: false,
      message: '获取参数配置失败',
      error: error.message
    });
  }
});

/**
 * 获取所有可用的场景适配器列表
 * GET /api/scenarios
 */
router.get('/', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const scenarios = [];
    const scenarioNames = factoryInstance.getScenarioList();
    
    for (const name of scenarioNames) {
      try {
        const scenario = factoryInstance.getScenario(name);
        const schema = scenario.getFormSchema();
        
        scenarios.push({
          id: name,
          name: schema.title || name,
          description: schema.description || '',
          type: name,
          fieldsCount: schema.fields ? schema.fields.length : 0
        });
      } catch (error) {
        console.warn(`获取场景信息失败 ${name}:`, error.message);
      }
    }
    
    res.json({
      success: true,
      data: scenarios,
      total: scenarios.length
    });
  } catch (error) {
    console.error('获取场景列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取场景列表失败',
      error: error.message
    });
  }
});

/**
 * 获取指定场景的表单Schema
 * GET /api/scenarios/:scenarioType/schema
 */
router.get('/:scenarioType/schema', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { scenarioType } = req.params;
    
    if (!factoryInstance.hasScenario(scenarioType)) {
      return res.status(404).json({
        success: false,
        message: `场景不存在: ${scenarioType}`,
        availableScenarios: factoryInstance.getScenarioList()
      });
    }
    
    const scenario = factoryInstance.getScenario(scenarioType);
    const schema = scenario.getFormSchema();
    
    res.json({
      success: true,
      scenarioType: scenarioType,
      schema: schema
    });
  } catch (error) {
    console.error('获取场景Schema失败:', error);
    res.status(500).json({
      success: false,
      message: '获取场景Schema失败',
      error: error.message
    });
  }
});

/**
 * 获取指定场景的详细文档
 * GET /api/scenarios/:scenarioType/docs
 */
router.get('/:scenarioType/docs', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { scenarioType } = req.params;
    
    if (!factoryInstance.hasScenario(scenarioType)) {
      return res.status(404).json({
        success: false,
        message: `场景不存在: ${scenarioType}`
      });
    }
    
    const scenario = factoryInstance.getScenario(scenarioType);
    
    // 检查scenario是否有getDocumentation方法
    if (typeof scenario.getDocumentation === 'function') {
      const docs = scenario.getDocumentation();
      return res.json({
        success: true,
        scenarioType: scenarioType,
        documentation: docs
      });
    } else {
      const schema = scenario.getFormSchema();
      return res.json({
        success: true,
        scenarioType: scenarioType,
        documentation: {
          name: schema.title || scenarioType,
          description: schema.description || '',
          fields: schema.fields || []
        }
      });
    }
  } catch (error) {
    console.error('获取场景文档失败:', error);
    res.status(500).json({
      success: false,
      message: '获取场景文档失败',
      error: error.message
    });
  }
});

/**
 * 验证场景输入
 * POST /api/scenarios/:scenarioType/validate
 * 
 * Body: { ...场景输入参数 }
 */
router.post('/:scenarioType/validate', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { scenarioType } = req.params;
    const input = req.body;
    
    if (!factoryInstance.hasScenario(scenarioType)) {
      return res.status(404).json({
        success: false,
        message: `场景不存在: ${scenarioType}`
      });
    }
    
    const scenario = factoryInstance.getScenario(scenarioType);
    const validation = scenario.validateInput(input);
    
    res.json({
      success: validation.valid,
      valid: validation.valid,
      errors: validation.errors || [],
      message: validation.valid ? '输入验证通过' : '输入验证失败'
    });
  } catch (error) {
    console.error('验证场景输入失败:', error);
    res.status(500).json({
      success: false,
      message: '验证失败',
      error: error.message
    });
  }
});

/**
 * 处理场景请求（仅转换，不调用API）
 * POST /api/scenarios/:scenarioType/transform
 * 
 * Body: { ...场景输入参数 }
 */
router.post('/:scenarioType/transform', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { scenarioType } = req.params;
    const input = req.body;
    
    if (!factoryInstance.hasScenario(scenarioType)) {
      return res.status(404).json({
        success: false,
        message: `场景不存在: ${scenarioType}`
      });
    }
    
    const scenario = factoryInstance.getScenario(scenarioType);
    
    // 验证输入
    const validation = scenario.validateInput(input);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: '输入验证失败',
        errors: validation.errors
      });
    }
    
    // 转换输入
    const transformed = scenario.transformInput(input);
    
    res.json({
      success: true,
      scenarioType: scenarioType,
      originalInput: input,
      transformedInput: transformed
    });
  } catch (error) {
    console.error('转换场景输入失败:', error);
    res.status(500).json({
      success: false,
      message: '转换失败',
      error: error.message
    });
  }
});

/**
 * 处理场景请求（包含转换和API调用）
 * POST /api/scenarios/:scenarioType/process
 * 
 * Body: {
 *   input: { ...场景输入参数 },
 *   apiAdapter: { ...API适配器配置 }（可选）
 * }
 */
router.post('/:scenarioType/process', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { scenarioType } = req.params;
    const { input, apiAdapter } = req.body;
    
    console.log(`\n========== 处理场景请求 =========`);
    console.log(`场景类型: ${scenarioType}`);
    console.log(`输入参数: ${JSON.stringify(input)}`);
    
    if (!input) {
      return res.status(400).json({
        success: false,
        message: '缺少输入参数'
      });
    }
    
    if (!factoryInstance.hasScenario(scenarioType)) {
      return res.status(404).json({
        success: false,
        message: `场景不存在: ${scenarioType}`,
        availableScenarios: factoryInstance.getScenarioList()
      });
    }
    
    const scenario = factoryInstance.getScenario(scenarioType);
    
    // 验证输入
    const validation = scenario.validateInput(input);
    if (!validation.valid) {
      console.log(`❌ 输入验证失败: ${validation.errors.join('; ')}`);
      console.log('========== 处理失败 =========\n');
      
      return res.status(400).json({
        success: false,
        message: '输入验证失败',
        errors: validation.errors
      });
    }
    
    // 转换输入
    const transformed = scenario.transformInput(input);
    console.log(`✅ 输入转换完成`);
    
    // 如果提供了apiAdapter，调用processRequest
    if (apiAdapter) {
      try {
        // 这里可以调用实际的API适配器
        // 目前仅示例，实际实现取决于APIAdapter的结构
        console.log(`调用API适配器: ${apiAdapter.type}`);
        
        // 模拟API响应
        const mockResponse = {
          success: true,
          data: `${scenarioType}处理完成`,
          processingTime: Math.random() * 1000
        };
        
        const output = scenario.transformOutput(mockResponse);
        console.log(`✅ 输出转换完成`);
        console.log('========== 处理完成 =========\n');
        
        return res.json({
          success: true,
          scenarioType: scenarioType,
          input: input,
          transformedInput: transformed,
          output: output
        });
      } catch (apiError) {
        console.error(`❌ API调用失败: ${apiError.message}`);
        console.log('========== 处理失败 =========\n');
        
        return res.status(500).json({
          success: false,
          message: 'API调用失败',
          error: apiError.message
        });
      }
    } else {
      // 仅返回转换结果，不调用API
      const mockResponse = {
        success: true,
        data: '模拟响应',
        processingTime: 0
      };
      
      const output = scenario.transformOutput(mockResponse);
      console.log(`✅ 场景处理完成（无API调用）`);
      console.log('========== 处理完成 =========\n');
      
      return res.json({
        success: true,
        scenarioType: scenarioType,
        input: input,
        transformedInput: transformed,
        output: output,
        message: '注意：此结果为模拟输出，未实际调用API'
      });
    }
  } catch (error) {
    console.error(`❌ 处理场景请求失败: ${error.message}`);
    console.log('========== 处理异常 =========\n');
    
    res.status(500).json({
      success: false,
      message: '处理失败',
      error: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

module.exports = router;
