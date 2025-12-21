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
 * 标准化工作流格式
 * 将任何格式的工作流转换为标准的ComfyUI格式
 * 最终格式：{ id, revision, last_node_id, last_link_id, nodes, links }
 */
function normalizeWorkflowFormat(workflow) {
  // 如果已经是标准格式，直接返回
  if (workflow && typeof workflow === 'object' && workflow.nodes && Array.isArray(workflow.nodes)) {
    console.log('✅ 工作流已是标准格式（nodes数组）');
    return {
      id: workflow.id || `workflow_${Date.now()}`,
      revision: workflow.revision || 0,
      last_node_id: workflow.last_node_id || 0,
      last_link_id: workflow.last_link_id || 0,
      nodes: workflow.nodes || [],
      links: workflow.links || []
    };
  }

  // 如果是对象格式（节点ID映射到节点数据）
  if (workflow && typeof workflow === 'object' && !Array.isArray(workflow)) {
    const isNodeMapping = Object.values(workflow).some(item => 
      item && typeof item === 'object' && (item.class_type || item.type)
    );

    if (isNodeMapping) {
      console.log('✅ 工作流是对象格式（节点映射），正在转换为数组格式...');
      
      // 转换为标准格式
      const nodes = [];
      let maxNodeId = 0;
      let maxLinkId = 0;

      Object.entries(workflow).forEach(([nodeId, nodeData]) => {
        if (nodeData && typeof nodeData === 'object') {
          const numId = parseInt(nodeId);
          if (!isNaN(numId)) {
            maxNodeId = Math.max(maxNodeId, numId);
          }

          // 从links中找到最大的linkId
          if (nodeData.links && Array.isArray(nodeData.links)) {
            nodeData.links.forEach(link => {
              if (Array.isArray(link) && link[1] !== undefined) {
                maxLinkId = Math.max(maxLinkId, link[1]);
              }
            });
          }

          nodes.push({
            id: nodeId,
            type: nodeData.class_type || nodeData.type || 'unknown',
            title: nodeData._meta?.title || nodeData.title || '',
            class_type: nodeData.class_type || nodeData.type,
            inputs: nodeData.inputs || []
          });
        }
      });

      return {
        id: `workflow_${Date.now()}`,
        revision: 0,
        last_node_id: maxNodeId,
        last_link_id: maxLinkId,
        nodes: nodes,
        links: []
      };
    }
  }

  // 降级处理：返回基础格式
  console.warn('⚠️ 无法识别工作流格式，使用默认格式');
  return {
    id: `workflow_${Date.now()}`,
    revision: 0,
    last_node_id: 0,
    last_link_id: 0,
    nodes: [],
    links: []
  };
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
 * POST /api/comfyui/upload-image
 * 上传图片到ComfyUI
 * 支持两种来源：
 * 1. 前台上传：multipart/form-data 格式
 * 2. 本地路径：JSON 格式，localPath 字段
 */
async function handleUploadImage(req, res) {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const manager = await initializeComfyUI();
    
    let imagePath = null;
    let imageInfo = null;

    // 情况1：前台上传图片（multipart）
    if (req.file) {
      console.log('\n========== 上传前台图片到ComfyUI =========');
      imagePath = req.file.path;
      console.log(`📤 图片文件: ${req.file.originalname}`);
      console.log(`📁 本地路径: ${imagePath}`);
    }
    // 情况2：本地路径（JSON）
    else if (req.body.localPath) {
      console.log('\n========== 使用本地图片路径 =========');
      imagePath = req.body.localPath;
      console.log(`📁 本地路径: ${imagePath}`);
    }
    else {
      return res.status(400).json({
        success: false,
        message: '缺少图片: 需要上传文件或提供 localPath'
      });
    }

    // 上传图片到ComfyUI
    console.log('🔄 正在上传图片到ComfyUI...');
    imageInfo = await manager.manager.uploadImage(imagePath);

    if (!imageInfo.success) {
      return res.status(400).json({
        success: false,
        message: `上传失败: ${imageInfo.message}`
      });
    }

    console.log(`✅ 图片上传成功`);
    console.log(`📌 返回信息:`);
    console.log(JSON.stringify(imageInfo.data, null, 2));

    res.json({
      success: true,
      message: '图片上传成功',
      imageInfo: imageInfo.data,
      // 组装好的图片入参，供下一步使用
      imageInput: imageInfo.data.filename || imageInfo.data.path
    });

  } catch (error) {
    console.error('❌ 图片上传失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
}

router.post('/upload-image', handleUploadImage);

/**
 * POST /api/comfyui/generate/image-from-image
 * 图生图
 * 流程：
 * 1. 前端先调用 /upload-image 上传图片
 * 2. 获得返回的 imageInput
 * 3. 调用此接口传入 imageInput + prompt
 * 4. 后端组装Prompt并启动任务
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
    console.log(`图片输入: ${imageInput}`);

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

    // 检查 ComfyUI 是否在线
    const health = await manager.manager.healthCheck();
    if (!health.success) {
      console.warn('⚠️ ComfyUI 离线，无法获取节点信息');
      return res.status(503).json({
        success: false,
        message: 'ComfyUI 服务离线，无法获取节点信息。但已保存的工作流配置仍可编辑。'
      });
    }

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
    
    // 区别对待连接错误和其他错误
    if (error.code === 'ECONNREFUSED' || error.message.includes('ECONNREFUSED')) {
      return res.status(503).json({
        success: false,
        message: 'ComfyUI 服务离线。但您仍可编辑已保存的工作流配置。'
      });
    }
    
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

    // 检查 ComfyUI 是否在线
    const health = await manager.manager.healthCheck();
    if (!health.success) {
      console.warn('⚠️ ComfyUI 离线，无法获取所有节点信息');
      return res.status(503).json({
        success: false,
        message: 'ComfyUI 服务离线，无法获取节点信息。但已保存的工作流配置仍可编辑。'
      });
    }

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
    
    // 区别对待连接错误
    if (error.code === 'ECONNREFUSED' || error.message.includes('ECONNREFUSED')) {
      return res.status(503).json({
        success: false,
        message: 'ComfyUI 服务离线。但您仍可编辑已保存的工作流配置。'
      });
    }
    
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/comfyui/health
 * 健康检查 - 独立的连接检查，不依赖初始化的 manager
 */
router.get('/health', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    // 创建临时的 ComfyUIManager 仅用于健康检查
    const ComfyUIManager = require('../utils/comfyUIManager');
    const tempManager = new ComfyUIManager('http://127.0.0.1:8188');
    const health = await tempManager.healthCheck();

    if (health.success) {
      res.json({
        success: true,
        message: health.message,
        status: 200
      });
    } else {
      res.status(503).json({
        success: false,
        message: health.message,
        status: 503
      });
    }
  } catch (error) {
    res.status(503).json({
      success: false,
      message: 'ComfyUI 服务离线: ' + error.message,
      status: 503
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
    
    // 先查询队列状态
    const queue = await manager.manager.getQueue();
    let queueStatus = 'unknown';
    if (queue.success) {
      const executing = queue.data.queue_running?.some(q => q?.[1] === promptId);
      const pending = queue.data.queue_pending?.some(q => q?.[1] === promptId);
      
      if (executing) {
        queueStatus = 'executing';
      } else if (pending) {
        queueStatus = 'queued';
      } else {
        queueStatus = 'finished';
      }
    }
    
    // 查询历史记录获取详细信息
    const history = await manager.manager.getPromptHistory(promptId);
    
    if (history.success) {
      const historyData = history.data;
      return res.json({
        success: true,
        prompt_id: promptId,
        status: queueStatus || historyData.status?.status_str || 'unknown',
        completed: queueStatus === 'finished' || historyData.status?.completed || false,
        queue_status: queueStatus,
        outputs: historyData.outputs || {},
        status_str: historyData.status?.status_str
      });
    }
    
    // 如果未找到历史记录，根据队列状态返回
    if (queue.success) {
      return res.json({
        success: true,
        prompt_id: promptId,
        status: queueStatus,
        completed: queueStatus === 'finished',
        queue_status: queueStatus,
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

    // 标准化工作流格式 - 统一保存为标准格式
    const normalizedWorkflow = normalizeWorkflowFormat(workflow);
    
    console.log(`\n========== 保存工作流配置 =========`);
    console.log(`工作流名称: ${workflowName}`);
    console.log(`场景类型: ${scenarioType}`);
    console.log(`原始节点数: ${Object.keys(workflow).length}`);
    console.log(`标准化后节点数: ${normalizedWorkflow.nodes.length}`);
    console.log(`配置参数: ${mappingKeys.join(', ')}`);

    // 改为使用 CustomWorkflowDAO 保存到自定义工作流表
    const newWorkflow = CustomWorkflowDAO.create({
      name: workflowName,
      apiType: scenarioType,
      category: scenarioType,
      description: '',
      content: normalizedWorkflow,  // 保存标准化后的工作流
      nodeCount: normalizedWorkflow.nodes.length,
      scenarioType: scenarioType,
      nodeMapping: nodeMapping,
      mappedParams: mappedParams || {}
    });

    console.log(`工作流ID: ${newWorkflow.id}`);
    console.log(`✅ 标准化格式: { id, revision, last_node_id, last_link_id, nodes[], links[] }`);
    console.log(`✅ 保存的节点数: ${newWorkflow.content.nodes?.length || 0}`);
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
    
    // 直接返回ComfyUI的原始数据
    res.json(response.data);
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
    
    // 直接返回ComfyUI的原始数据
    res.json(response.data);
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
module.exports.handleUploadImage = handleUploadImage;












