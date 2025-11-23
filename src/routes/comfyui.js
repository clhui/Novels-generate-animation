/**
 * ComfyUI 统一生成路由
 * 支持：文生图、图生图、文生语音、文生音乐、文生音效
 */

const express = require('express');
const axios = require('axios');
const router = express.Router();
const ComfyUIConfigManager = require('../utils/comfyUIConfigManager');
const { ApiConfigDAO } = require('../db/apiConfig');
const { WorkflowConfigDAO } = require('../db/workflowConfig');
const { CustomWorkflowDAO } = require('../db/customWorkflowDAO');

let comfyManager = null;

/**
 * 初始化 ComfyUI 管理器
 */
async function initializeComfyUI() {
  if (!comfyManager) {
    comfyManager = new ComfyUIConfigManager();
    await comfyManager.initialize();
  }
  return comfyManager;
}

/**
 * POST /api/comfyui/generate/image
 * 文生图
 */
router.post('/generate/image', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const manager = await initializeComfyUI();
    const { prompt, configId, options = {} } = req.body;

    if (!prompt) {
      return res.status(400).json({
        success: false,
        message: '缺少 prompt 参数'
      });
    }

    if (!configId) {
      return res.status(400).json({
        success: false,
        message: '缺少 configId 参数'
      });
    }

    // 获取 API 配置
    const config = ApiConfigDAO.findById(configId);
    if (!config || !config.enabled) {
      return res.status(404).json({
        success: false,
        message: 'API 配置不存在或已禁用'
      });
    }

    console.log(`\n========== ComfyUI 文生图 =========`);
    console.log(`配置: ${config.name}`);

    const result = await manager.generateImage(prompt, config, options);

    if (result.success) {
      res.json({
        success: true,
        message: '文生图成功',
        images: result.images,
        promptId: result.promptId
      });
    } else {
      res.status(500).json({
        success: false,
        message: result.message
      });
    }
  } catch (error) {
    console.error('❌ 文生图失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/comfyui/generate/image-from-image
 * 图生图
 */
router.post('/generate/image-from-image', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const manager = await initializeComfyUI();
    const { imageInput, prompt, configId, options = {} } = req.body;

    if (!imageInput || !prompt) {
      return res.status(400).json({
        success: false,
        message: '缺少 imageInput 或 prompt 参数'
      });
    }

    if (!configId) {
      return res.status(400).json({
        success: false,
        message: '缺少 configId 参数'
      });
    }

    const config = ApiConfigDAO.findById(configId);
    if (!config || !config.enabled) {
      return res.status(404).json({
        success: false,
        message: 'API 配置不存在或已禁用'
      });
    }

    console.log(`\n========== ComfyUI 图生图 =========`);
    console.log(`配置: ${config.name}`);

    const result = await manager.generateImageFromImage(imageInput, prompt, config, options);

    if (result.success) {
      res.json({
        success: true,
        message: '图生图成功',
        images: result.images,
        promptId: result.promptId
      });
    } else {
      res.status(500).json({
        success: false,
        message: result.message
      });
    }
  } catch (error) {
    console.error('❌ 图生图失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/comfyui/generate/voice
 * 文生语音
 */
router.post('/generate/voice', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const manager = await initializeComfyUI();
    const { text, configId, options = {} } = req.body;

    if (!text) {
      return res.status(400).json({
        success: false,
        message: '缺少 text 参数'
      });
    }

    if (!configId) {
      return res.status(400).json({
        success: false,
        message: '缺少 configId 参数'
      });
    }

    const config = ApiConfigDAO.findById(configId);
    if (!config || !config.enabled) {
      return res.status(404).json({
        success: false,
        message: 'API 配置不存在或已禁用'
      });
    }

    console.log(`\n========== ComfyUI 文生语音 =========`);
    console.log(`配置: ${config.name}`);

    const result = await manager.generateVoice(text, config, options);

    if (result.success) {
      res.json({
        success: true,
        message: '文生语音成功',
        audios: result.audios,
        promptId: result.promptId
      });
    } else {
      res.status(500).json({
        success: false,
        message: result.message
      });
    }
  } catch (error) {
    console.error('❌ 文生语音失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/comfyui/generate/music
 * 文生音乐
 */
router.post('/generate/music', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const manager = await initializeComfyUI();
    const { prompt, configId, options = {} } = req.body;

    if (!prompt) {
      return res.status(400).json({
        success: false,
        message: '缺少 prompt 参数'
      });
    }

    if (!configId) {
      return res.status(400).json({
        success: false,
        message: '缺少 configId 参数'
      });
    }

    const config = ApiConfigDAO.findById(configId);
    if (!config || !config.enabled) {
      return res.status(404).json({
        success: false,
        message: 'API 配置不存在或已禁用'
      });
    }

    console.log(`\n========== ComfyUI 文生音乐 =========`);
    console.log(`配置: ${config.name}`);

    const result = await manager.generateMusic(prompt, config, options);

    if (result.success) {
      res.json({
        success: true,
        message: '文生音乐成功',
        audios: result.audios,
        promptId: result.promptId
      });
    } else {
      res.status(500).json({
        success: false,
        message: result.message
      });
    }
  } catch (error) {
    console.error('❌ 文生音乐失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/comfyui/generate/sound
 * 文生音效
 */
router.post('/generate/sound', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const manager = await initializeComfyUI();
    const { prompt, configId, options = {} } = req.body;

    if (!prompt) {
      return res.status(400).json({
        success: false,
        message: '缺少 prompt 参数'
      });
    }

    if (!configId) {
      return res.status(400).json({
        success: false,
        message: '缺少 configId 参数'
      });
    }

    const config = ApiConfigDAO.findById(configId);
    if (!config || !config.enabled) {
      return res.status(404).json({
        success: false,
        message: 'API 配置不存在或已禁用'
      });
    }

    console.log(`\n========== ComfyUI 文生音效 =========`);
    console.log(`配置: ${config.name}`);

    const result = await manager.generateSound(prompt, config, options);

    if (result.success) {
      res.json({
        success: true,
        message: '文生音效成功',
        audios: result.audios,
        promptId: result.promptId
      });
    } else {
      res.status(500).json({
        success: false,
        message: result.message
      });
    }
  } catch (error) {
    console.error('❌ 文生音效失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/comfyui/node-info/:nodeType
 * 获取 ComfyUI 节点的定义信息（参数名称、类型等）
 */
router.get('/node-info/:nodeType', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const { nodeType } = req.params;
    const manager = await initializeComfyUI();

    // 直接调用 ComfyUI 的 /api/object_info 获取单个节点信息
    const response = await axios.get(`${manager.manager.baseUrl}/api/object_info/${encodeURIComponent(nodeType)}`, {
      timeout: 10000
    });

    const nodeInfo = response.data;

    if (!nodeInfo || Object.keys(nodeInfo).length === 0) {
      return res.status(404).json({
        success: false,
        message: `节点类型 '${nodeType}' 未找到`
      });
    }

    // 提取节点的第一个（也是唯一一个）
    const actualNodeType = Object.keys(nodeInfo)[0];
    const nodeData = nodeInfo[actualNodeType];

    // 提取参数信息 - 仅提取 input.required 中的参数
    const inputs = nodeData.input?.required || {};
    const inputNames = Object.keys(inputs);
    const inputFields = {};

    inputNames.forEach(fieldName => {
      const fieldInfo = inputs[fieldName];
      // 处理两种类型：
      // 1. \u6570组类型：["type", { options }] 或 ["type1", "type2", ...]
      // 2. 单个参数类型
      let paramType = 'unknown';
      let options = {};
      
      if (Array.isArray(fieldInfo)) {
        // 数组类型：第一个元素是类型，后一个可能是选项
        paramType = fieldInfo[0];
        if (fieldInfo.length > 1 && typeof fieldInfo[1] === 'object' && !Array.isArray(fieldInfo[1])) {
          options = fieldInfo[1];
        }
      } else if (typeof fieldInfo === 'object') {
        paramType = fieldInfo.type || 'unknown';
      } else {
        paramType = String(fieldInfo);
      }
      
      inputFields[fieldName] = {
        name: fieldName,
        type: paramType,
        required: true,
        options: options,
        description: ''
      };
    });

    res.json({
      success: true,
      nodeType,
      displayName: nodeData.display_name || nodeType,
      category: nodeData.category || 'unknown',
      inputs: inputFields,
      inputNames,
      outputNames: nodeData.output || [],
      raw: nodeData
    });
  } catch (error) {
    console.error(`❌ 获取节点信息失败:`, error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/comfyui/node-info
 * 获取所有节点定义信息
 */
router.get('/node-info', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const manager = await initializeComfyUI();

    // 调用 ComfyUI 的 /api/object_info 获取所有节点信息
    const response = await axios.get(`${manager.manager.baseUrl}/api/object_info`, {
      timeout: 10000
    });

    const allNodes = response.data;
    const nodesList = Object.keys(allNodes).map(nodeType => ({
      type: nodeType,
      displayName: allNodes[nodeType].display_name || nodeType,
      category: allNodes[nodeType].category || 'unknown'
    }));

    res.json({
      success: true,
      total: nodesList.length,
      nodes: nodesList,
      raw: allNodes
    });
  } catch (error) {
    console.error(`❌ 获取所有节点信息失败:`, error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/comfyui/health
 * 健康检查
 */
router.get('/health', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const manager = await initializeComfyUI();
    const health = await manager.manager.healthCheck();

    res.json({
      success: health.success,
      message: health.message,
      status: health.status
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/comfyui/system-info
 * 获取系统信息
 */
router.get('/system-info', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const manager = await initializeComfyUI();
    const info = await manager.manager.getSystemInfo();

    if (info.success) {
      res.json({
        success: true,
        data: info.data
      });
    } else {
      res.status(500).json({
        success: false,
        message: info.message
      });
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/comfyui/queue
 * 获取队列状态（运行中和待执行任务）
 */
router.get('/queue', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const manager = await initializeComfyUI();
    const queueInfo = await manager.manager.getQueue();

    if (queueInfo.success) {
      res.json({
        success: true,
        data: queueInfo.data,
        running_count: queueInfo.data.queue_running?.length || 0,
        pending_count: queueInfo.data.queue_pending?.length || 0
      });
    } else {
      res.status(500).json({
        success: false,
        message: queueInfo.message
      });
    }
  } catch (error) {
    console.error('❌ 获取队列失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/comfyui/queue/remaining
 * 获取剩余队列数量
 */
router.get('/queue/remaining', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const manager = await initializeComfyUI();
    const response = await axios.get(`${manager.manager.baseUrl}/prompt`, {
      timeout: 10000
    });

    res.json({
      success: true,
      queue_remaining: response.data.exec_info?.queue_remaining || 0
    });
  } catch (error) {
    console.error('❌ 获取队列数量失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/comfyui/interrupt
 * 中断当前任务执行
 */
router.post('/interrupt', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const manager = await initializeComfyUI();
    const result = await manager.manager.interrupt();

    if (result.success) {
      res.json({
        success: true,
        message: '任务已中断'
      });
    } else {
      res.status(500).json({
        success: false,
        message: result.message
      });
    }
  } catch (error) {
    console.error('❌ 中断任务失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/comfyui/queue/clear
 * 清除队列中的所有待执行任务
 */
router.post('/queue/clear', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const manager = await initializeComfyUI();
    const response = await axios.post(
      `${manager.manager.baseUrl}/queue`,
      { clear: true },
      { timeout: 10000 }
    );

    res.json({
      success: true,
      message: '队列已清空'
    });
  } catch (error) {
    console.error('❌ 清除队列失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/comfyui/history/:promptId
 * 获取特定任务的执行结果和状态
 */
router.get('/history/:promptId', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const { promptId } = req.params;
    const manager = await initializeComfyUI();
    const history = await manager.manager.getPromptHistory(promptId);

    if (history.success) {
      const historyData = history.data;
      res.json({
        success: true,
        prompt_id: promptId,
        status: historyData.status?.status_str || 'unknown',
        completed: historyData.status?.completed || false,
        outputs: historyData.outputs || {},
        messages: historyData.status?.messages || [],
        raw: historyData
      });
    } else {
      res.status(404).json({
        success: false,
        message: history.message
      });
    }
  } catch (error) {
    console.error('❌ 获取历史记录失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/comfyui/progress/:promptId
 * 轮询获取任务进度（简化版）
 */
router.get('/progress/:promptId', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const { promptId } = req.params;
    const maxWaitTime = req.query.maxWaitTime || 30; // 默认30秒
    
    const manager = await initializeComfyUI();
    
    // 直接查询历史记录
    const history = await manager.manager.getPromptHistory(promptId);
    
    if (history.success) {
      const historyData = history.data;
      return res.json({
        success: true,
        prompt_id: promptId,
        status: historyData.status?.status_str || 'unknown',
        completed: historyData.status?.completed || false,
        outputs: historyData.outputs || {}
      });
    }
    
    // 如果未找到历史记录，可能还在队列中
    const queue = await manager.manager.getQueue();
    if (queue.success) {
      const inQueue = queue.data.queue_pending?.some(q => q?.[1] === promptId) || false;
      return res.json({
        success: true,
        prompt_id: promptId,
        status: inQueue ? 'queued' : 'not_found',
        completed: false,
        outputs: {}
      });
    }
    
    res.status(404).json({
      success: false,
      message: `任务 ${promptId} 未找到`
    });
  } catch (error) {
    console.error('❌ 获取进度失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/comfyui/save-workflow-config
 * 保存工作流配置（场景类型和节点映射）
 */
router.post('/save-workflow-config', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const { workflowName, scenarioType, nodeMapping, workflow, mappedParams } = req.body;

    if (!workflowName || !scenarioType || !nodeMapping || !workflow) {
      return res.status(400).json({
        success: false,
        message: '缺少必要参数: workflowName, scenarioType, nodeMapping, workflow'
      });
    }

    // 验证节点映射数据
    const mappingKeys = Object.keys(nodeMapping);
    if (mappingKeys.length === 0) {
      return res.status(400).json({
        success: false,
        message: '至少需要一个参数的节点映射'
      });
    }

    // 改为使用 CustomWorkflowDAO 保存到自定义工作流表
    const newWorkflow = CustomWorkflowDAO.create({
      name: workflowName,
      apiType: scenarioType,
      category: scenarioType,
      description: '',
      content: workflow,
      nodeCount: Object.keys(workflow).length,
      scenarioType: scenarioType,
      nodeMapping: nodeMapping,
      mappedParams: mappedParams || {}
    });

    console.log(`\n========== 保存工作流配置 =========`);
    console.log(`工作流名称: ${workflowName}`);
    console.log(`场景类型: ${scenarioType}`);
    console.log(`节点总数: ${Object.keys(workflow).length}`);
    console.log(`配置参数: ${mappingKeys.join(', ')}`);
    console.log(`工作流ID: ${newWorkflow.id}`);
    
    // 诊断：检查 links 是否被正确保存
    if (workflow.links && Array.isArray(workflow.links)) {
      console.log(`✅ 工作流包含 ${workflow.links.length} 条链接定义`);
    } else {
      console.warn(`⚠️ 工作流不包含 links 信息`);
    }
    
    // 检查保存后的数据
    const savedWorkflow = newWorkflow.content;
    if (savedWorkflow.links && Array.isArray(savedWorkflow.links)) {
      console.log(`✅ 数据库中已保存 ${savedWorkflow.links.length} 条链接定义`);
    } else {
      console.warn(`⚠️ 数据库中的工作流不包含 links 信息`);
    }
    
    // 检查保存的内容大小
    const contentStr = typeof savedWorkflow === 'string' ? savedWorkflow : JSON.stringify(savedWorkflow);
    console.log(`✅ 保存的 content 大小: ${contentStr.length} 字节`);
    console.log('========== 保存完成 =========\n');

    res.json({
      success: true,
      message: '工作流配置已保存',
      config: {
        id: newWorkflow.id,
        name: newWorkflow.name,
        scenarioType: newWorkflow.scenarioType,
        nodeCount: newWorkflow.nodeCount,
        mappedParams: newWorkflow.mappedParams,
        createdAt: newWorkflow.createdAt
      },
      // 返回完整的工作流定义内容
      content: newWorkflow.content
    });
  } catch (error) {
    console.error('❌ 保存工作流配置失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/comfyui/workflow-config/:configId
 * 根据ID获取单个工作流配置
 */
router.get('/workflow-config/:configId', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const { configId } = req.params;
    const config = WorkflowConfigDAO.findById(configId);
    
    if (!config) {
      return res.status(404).json({
        success: false,
        message: '工作流配置不存在'
      });
    }

    res.json(config);
  } catch (error) {
    console.error('❌ 根据ID获取工作流配置失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/comfyui/workflow-configs
 * 获取所有已保存的工作流配置
 */
router.get('/workflow-configs', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const configs = WorkflowConfigDAO.findAll();
    res.json({
      success: true,
      data: configs,
      total: configs.length
    });
  } catch (error) {
    console.error('❌ 获取工作流配置失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/comfyui/workflow-configs-builtin
 * 获取所有保存的工作流配置（指定方式供前端使用）
 */
router.get('/workflow-configs-builtin', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const configs = WorkflowConfigDAO.findAll();
    const builtinWorkflows = configs.map(config => ({
      id: config.id,
      name: config.name,
      description: config.description || '',
      scenarioType: config.scenarioType,
      nodeCount: config.nodeCount,
      mappedParams: config.mappedParams,
      createdAt: config.createdAt
    }));

    res.json({
      success: true,
      workflows: builtinWorkflows,
      total: builtinWorkflows.length
    });
  } catch (error) {
    console.error('❌ 获取保存的工作流配置失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/comfyui/workflow-configs/:scenarioType
 * 按场景类型获取工作流配置
 */
router.get('/workflow-configs/:scenarioType', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const { scenarioType } = req.params;
    const configs = WorkflowConfigDAO.findByScenarioType(scenarioType);
    res.json({
      success: true,
      scenarioType,
      data: configs,
      total: configs.length
    });
  } catch (error) {
    console.error('❌ 按场景类型获取工作流配置失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/comfyui/list-workflows
 * 从 ComfyUI 服务器列出工作流文件
 */
router.post('/list-workflows', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const { comfyuiUrl } = req.body;
    if (!comfyuiUrl) {
      return res.status(400).json({
        success: false,
        message: '缺少 comfyuiUrl 参数'
      });
    }

    // 不是每个 ComfyUI 服务器都支持工作流列表 API
    // 返回一些常见的工作流名称
    const commonWorkflows = [
      { name: 'SDXL 高质量', path: 'workflow.json' },
      { name: 'Flux', path: 'flux_workflow.json' },
      { name: 'BasicWorkflow', path: 'basic_workflow.json' },
      { name: 'Text2Image', path: 'text2image.json' },
      { name: 'Image2Image', path: 'image2image.json' }
    ];

    res.json({
      success: true,
      workflows: commonWorkflows
    });
  } catch (error) {
    console.error('❌ 列举工作流失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/comfyui/load-workflow
 * 从 ComfyUI 服务器加载工作流
 */
router.post('/load-workflow', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const { comfyuiUrl, workflowPath } = req.body;
    if (!comfyuiUrl || !workflowPath) {
      return res.status(400).json({
        success: false,
        message: '缺少 comfyuiUrl 或 workflowPath 参数'
      });
    }

    // 构建完整的 URL
    let fullUrl = workflowPath;
    if (!workflowPath.startsWith('http')) {
      // 如果是相对路径，主机地址 + 路径
      const baseUrl = comfyuiUrl.endsWith('/') ? comfyuiUrl.slice(0, -1) : comfyuiUrl;
      fullUrl = `${baseUrl}/api/workflows/${workflowPath}`;
    }

    // 从 ComfyUI 服务器加载工作流
    const response = await axios.get(fullUrl, { timeout: 10000 });
    const workflow = response.data;

    if (!workflow) {
      return res.status(404).json({
        success: false,
        message: '工作流不存在'
      });
    }

    console.log(`✅ 从 ComfyUI 加载工作流: ${workflowPath}`);

    res.json({
      success: true,
      workflow: workflow,
      message: '工作流加载成功'
    });
  } catch (error) {
    console.error('❌ 从 ComfyUI 加载工作流失败:', error.message);
    
    // 尝试另一个 URL 格式（直接从 ComfyUI 服务器根路径加载）
    try {
      const { comfyuiUrl, workflowPath } = req.body;
      const baseUrl = comfyuiUrl.endsWith('/') ? comfyuiUrl.slice(0, -1) : comfyuiUrl;
      const fallbackUrl = `${baseUrl}/web/workflows/${workflowPath}`;
      
      const fallbackResponse = await axios.get(fallbackUrl, { timeout: 10000 });
      if (fallbackResponse.data) {
        res.json({
          success: true,
          workflow: fallbackResponse.data,
          message: '工作流加载成功'
        });
        return;
      }
    } catch (fallbackError) {
      // fallback 也失败，返回原错误
    }

    res.status(500).json({
      success: false,
      message: `无法从 ComfyUI 加载工作流: ${error.message}`
    });
  }
});

/**
 * GET /api/comfyui/history-list
 * 获取ComfyUI服务器的历史记录列表
 */
router.post('/history-list', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { comfyuiUrl } = req.body;
    
    if (!comfyuiUrl) {
      return res.status(400).json({
        success: false,
        message: 'ComfyUI服务器URL不能为空'
      });
    }
    
    const baseUrl = comfyuiUrl.endsWith('/') ? comfyuiUrl.slice(0, -1) : comfyuiUrl;
    const historyUrl = `${baseUrl}/api/history`;
    
    console.log(`📋 获取ComfyUI历史记录: ${historyUrl}`);
    
    const response = await axios.get(historyUrl, { timeout: 15000 });
    const historyData = response.data;
    
    // 转换历史记录为可显示的列表
    const historyList = Object.entries(historyData || {}).map(([promptId, data]) => {
      // 尝试从history数据中提取工作流信息
      let name = promptId.substring(0, 8); // 默认使用ID的前8个字符
      let timestamp = new Date().toISOString(); // 默认为当前时间
      
      console.log(`\n🔍 提取 ${promptId} 的时间戳...`);
      
      // 方案一: 从prompt数组的第一元提取（整数时间戳）✅
      // 在ComfyUI中，prompt[0]通常是Unix时间戳（秒级）
      if (Array.isArray(data.prompt) && data.prompt.length > 0 && typeof data.prompt[0] === 'number') {
        const unixTimestamp = data.prompt[0];
        // 检查是不是有效的时间戳（秒级时间戳应该在 1000000000 到 9999999999 之间）
        if (unixTimestamp > 1000000000 && unixTimestamp < 9999999999) {
          timestamp = new Date(unixTimestamp * 1000).toISOString();
          console.log(`   ✅ 方案一: 从 prompt[0] 获取时间戳（秒级）: ${timestamp}`);
          return {
            promptId: promptId,
            name: name,
            timestamp: timestamp,
            hasWorkflow: !!data.prompt
          };
        }
      }
      
      // 方案二: 从 status.messages 中查找执行开始事件
      if (data.status?.messages && Array.isArray(data.status.messages)) {
        for (const message of data.status.messages) {
          // message 是 [eventType, eventData] 的格式
          if (Array.isArray(message) && message.length >= 2) {
            const [eventType, eventData] = message;
            console.log(`   📨 消息类型: ${eventType}`);
            
            // 查找 execution_start 事件，它有时间信息
            if (eventType === 'execution_start' && eventData) {
              if (eventData.timestamp) {
                let ts = eventData.timestamp;
                // 判断是秒级（< 9999999999）还是毫秒级（> 9999999999）
                if (ts > 9999999999) {
                  // 毫秒级，直接使用
                  timestamp = new Date(ts).toISOString();
                  console.log(`   ✅ 方案二: 从 messages[execution_start].timestamp 获取（毫秒级）: ${timestamp}`);
                } else {
                  // 秒级，乘以1000转为毫秒
                  timestamp = new Date(ts * 1000).toISOString();
                  console.log(`   ✅ 方案二: 从 messages[execution_start].timestamp 获取（秒级）: ${timestamp}`);
                }
                return {
                  promptId: promptId,
                  name: name,
                  timestamp: timestamp,
                  hasWorkflow: !!data.prompt
                };
              }
            }
          }
        }
      }
      
      // 方案三: 从Dates字段获取（ComfyUI 0.0.8+）
      if (data.outputs?.dates && Array.isArray(data.outputs.dates) && data.outputs.dates.length > 0) {
        const unixTimestamp = data.outputs.dates[0];
        if (unixTimestamp > 1000000000) {
          timestamp = new Date(unixTimestamp * 1000).toISOString();
          console.log(`   ✅ 方案三: 从 outputs.dates 获取: ${timestamp}`);
        }
      }
      
      return {
        promptId: promptId,
        name: name,
        timestamp: timestamp,
        hasWorkflow: !!data.prompt
      };
    }).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    console.log(`\n📦 处理 ${historyList.length} 条历史记录...`);
    historyList.forEach(h => {
      console.log(`   - ${h.promptId.substring(0, 8)}: ${h.timestamp}`);
    });
    
    res.json({
      success: true,
      histories: historyList,
      total: historyList.length
    });
  } catch (error) {
    console.error('❌ 获取历史记录失败:', error.message);
    res.status(500).json({
      success: false,
      message: `无法从ComfyUI获取历史记录: ${error.message}`
    });
  }
});

/**
 * POST /api/comfyui/history-workflow
 * 根据promptId从历史记录获取完整的工作流JSON
 */
router.post('/history-workflow', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { comfyuiUrl, promptId } = req.body;
    
    if (!comfyuiUrl || !promptId) {
      return res.status(400).json({
        success: false,
        message: 'ComfyUI服务器URL和promptId不能为空'
      });
    }
    
    const baseUrl = comfyuiUrl.endsWith('/') ? comfyuiUrl.slice(0, -1) : comfyuiUrl;
    const historyUrl = `${baseUrl}/api/history/${promptId}`;
    
    console.log(`📥 获取历史工作流: ${historyUrl}`);
    
    const response = await axios.get(historyUrl, { timeout: 15000 });
    const historyData = response.data;
    
    if (!historyData || !historyData[promptId]) {
      return res.status(404).json({
        success: false,
        message: '历史记录不存在'
      });
    }
    
    const promptData = historyData[promptId];
    
    // 提取标准 ComfyUI 工作流格式
    // History 报文结构: prompt = [timestamp, promptId, {nodes}, {extra_data}, [outputs]]
    // extra_data (prompt[3]) 中的 extra_pnginfo.workflow 就是标准格式
    let standardWorkflow = null;
    
    // 优先尝试从 prompt[3].extra_pnginfo.workflow 提取标准格式
    if (Array.isArray(promptData.prompt) && promptData.prompt.length >= 4) {
      const extraData = promptData.prompt[3];
      if (extraData && extraData.extra_pnginfo && extraData.extra_pnginfo.workflow) {
        standardWorkflow = extraData.extra_pnginfo.workflow;
        console.log(`\n✅ 从 prompt[3].extra_pnginfo.workflow 提取到标准工作流格式`);
      }
    }
    
    // ... existing code ...
    if (Array.isArray(promptData.prompt) && promptData.prompt.length >= 3) {
      // 数组格式：第三个元素（索引2）是工作流对象
      workflow = promptData.prompt[2];
      console.log(`\n✅ 检测到数组格式的prompt，工作流在索引2`);
    } else if (promptData.prompt && typeof promptData.prompt === 'object' && !Array.isArray(promptData.prompt)) {
      // 对象格式
      workflow = promptData.prompt;
      console.log(`\n✅ 检测到对象格式的prompt`);
    } else {
      // 回退方案
      workflow = promptData;
      console.log(`\n⚠️ 使用回退方案，直接使用promptData作为工作流`);
    }
    
    console.log(`\n🔍 分析工作流数据...`);
    console.log(`   workflow 类型: ${Array.isArray(workflow) ? '数组' : typeof workflow}`);
    console.log(`   workflow 大小: ${Array.isArray(workflow) ? workflow.length : Object.keys(workflow).length}`);
    console.log(`   workflow 样本: ${JSON.stringify(workflow).substring(0, 500)}...`);
    
    // 如果成功提取了标准格式，直接返回标准格式
    if (standardWorkflow && standardWorkflow.nodes && Array.isArray(standardWorkflow.nodes)) {
      console.log(`\n🎯 使用标准 ComfyUI 工作流格式`);
      console.log(`   节点总数: ${standardWorkflow.nodes.length}`);
      
      // 将 nodes 数组转换为对象格式（兼容旧代码）
      const workflowObject = {};
      standardWorkflow.nodes.forEach(node => {
        workflowObject[node.id] = {
          id: node.id,
          type: node.type,
          title: node.title || '',
          class_type: node.type,
          inputs: node.inputs || []
        };
      });
      
      return res.json({
        success: true,
        workflow: workflowObject,
        nodes: standardWorkflow.nodes,  // 直接返回标准的 nodes 数组
        nodeCount: standardWorkflow.nodes.length,
        rawData: promptData,
        message: '工作流加载成功（标准格式）',
        format: 'standard_comfyui'  // 标记为标准格式
      });
    }
    
    // 否则从 prompt[2] 的节点对象转换
    
    // 将工作流转换为标准格式
    let normalizedWorkflow;
    if (typeof workflow === 'object' && !Array.isArray(workflow) && workflow !== null) {
      // 对象格式：节点ID -> 节点配置
      normalizedWorkflow = {};
      const keys = Object.keys(workflow);
      console.log(`   🔍 对象模式, 处理 ${keys.length} 个节点...`);
      console.log(`   📋 前两个节点ID: ${keys.slice(0, 2).join(', ')}`);
      
      // 调试：检查第一个节点
      if (keys.length > 0) {
        const firstNodeId = keys[0];
        const firstNode = workflow[firstNodeId];
        console.log(`   🔎 第一个节点详细数据:`);
        console.log(`      ID: ${firstNodeId}`);
        console.log(`      class_type: ${firstNode?.class_type || 'MISSING'}`);
        console.log(`      _meta.title: ${firstNode?._meta?.title || 'N/A'}`);
        if (firstNode?.inputs) {
          console.log(`      inputs 字段数: ${Object.keys(firstNode.inputs).length}`);
        }
      }
      
      Object.entries(workflow).forEach(([nodeId, data]) => {
        // 过滤出有效的节点数据（必须有class_type字段）
        // 自次数掉的节点ID可以是整数、UUID或混合格式（如 "74:49"）
        if (data && typeof data === 'object' && data.class_type) {
          console.log(`      ✅ 节点 #${nodeId}: class_type=${data.class_type}, title=${data._meta?.title || 'N/A'}`);
          normalizedWorkflow[nodeId] = {
            id: nodeId,
            type: data.class_type,
            title: data._meta?.title || data.title || '',
            class_type: data.class_type,
            inputs: data.inputs || {}
          };
        } else if (data && typeof data === 'object') {
          console.log(`      ⚠️ 节点 #${nodeId}: 缺少class_type字段，跳过 (字段: ${Object.keys(data).join(', ')})`);
        } else {
          console.log(`      ❌ 节点 #${nodeId}: 数据类型无效 (${typeof data})`);
        }
      });
    } else {
      return res.status(400).json({
        success: false,
        message: `工作流格式无效，期望对象格式但收到 ${typeof workflow}`
      });
    }
    
    console.log(`✅ 工作流加载成功，共 ${Object.keys(normalizedWorkflow).length} 个节点`);
    
    // 将工作流转换为 nodes 数组格式（与前端期望的格式兼容）
    const nodesArray = Object.entries(normalizedWorkflow).map(([nodeId, nodeData]) => ({
      id: nodeId,
      type: nodeData.type,
      title: nodeData.title,
      class_type: nodeData.class_type,
      inputs: nodeData.inputs
    }));
    
    res.json({
      success: true,
      workflow: normalizedWorkflow,
      nodes: nodesArray,  // 同时返回 nodes 数组格式，便于前端处理
      nodeCount: Object.keys(normalizedWorkflow).length,
      rawData: promptData,
      message: '工作流加载成功'
    });
  } catch (error) {
    console.error('❌ 获取历史工作流失败:', error.message);
    res.status(500).json({
      success: false,
      message: `无法获取历史工作流: ${error.message}`
    });
  }
});

/**
 * DELETE /api/comfyui/workflow-configs/:id
 * 删除已保存的工作流配置
 */
router.delete('/workflow-configs/:id', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const { id } = req.params;
    const success = WorkflowConfigDAO.delete(id);
    
    if (success) {
      console.log(`✅ 工作流配置已删除: ${id}`);
      res.json({
        success: true,
        message: '工作流配置已删除',
        id
      });
    } else {
      res.status(404).json({
        success: false,
        message: '工作流配置不存在或删除失败',
        id
      });
    }
  } catch (error) {
    console.error('❌ 删除工作流配置失败:', error.message);
    res.status(500).json({
      success: false,
      message: `删除工作流配置失败: ${error.message}`
    });
  }
});

module.exports = router;
