const express = require('express');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const multer = require('multer');
require('dotenv').config();

// 创建数据目录
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}
// 引入数据库DAO
const { NovelDAO, AssetDAO, EpisodeDAO, SceneDAO, IntermediateProductDAO } = require('./src/db/dao');
const { ApiConfigDAO } = require('./src/db/apiConfig');
const db = require('./src/db/sqlite');  // ✨ 添加数据库连接引用
const ApiSelector = require('./src/modules/apiSelector');
const AdapterFactory = require('./src/utils/adapters/AdapterFactory');

const app = express();
const PORT = process.env.PORT || 3002;

// 引入预设管理器
const PresetManager = require('./src/utils/PresetManager');
const presetManager = new PresetManager();

// 初始化改编策略表
const migrationModule = require('./src/db/migrations/002_adaptation_strategy_tables');
try {
  migrationModule.up();
  console.log(`✅ 改编策略表已初始化`);
} catch (e) {
  console.log(`⚠️ 改编策略表可能已存在或初始化失败: ${e.message}`);
}

// 引入工作流管理器
const WorkflowManager = require('./src/utils/WorkflowManager');
const workflowManager = new WorkflowManager();

// 引入 ComfyUI 服务器配置管理
const ComfyUIServerConfig = require('./src/utils/ComfyUIServerConfig');
const comfyuiServerConfig = new ComfyUIServerConfig();

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 配置multer用于文件上传
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    // 保留原始文件名
    cb(null, file.originalname);
  }
});

const uploadMiddleware = multer({
  storage: storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
  fileFilter: (req, file, cb) => {
    // 只允许图片文件
    const allowedMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/bmp'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('只支持图片文件'));
    }
  }
});

// 静态文件服务（必须在其他路由之前）
app.use(express.static(path.join(__dirname, 'public')));
app.use('/comfyui_workflows', express.static(path.join(__dirname, 'comfyui_workflows')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));  // ✨ 添加uploads目录静态访问

// 本地文件访问路由 (new)
app.get('/api/files/*', (req, res) => {
  const filePath = path.join(__dirname, req.params[0]);
  
  // 安全检查：确保路径不超出特定目录
  const resolvedPath = path.resolve(filePath);
  const allowedDirs = [
    path.resolve(path.join(__dirname, 'downloads')),
    path.resolve(path.join(__dirname, 'public'))
  ];
  
  const isAllowed = allowedDirs.some(dir => resolvedPath.startsWith(dir));
  
  if (!isAllowed) {
    return res.status(403).json({
      success: false,
      message: '访问被拒绝'
    });
  }
  
  // 检查文件是否存在
  if (!fs.existsSync(resolvedPath)) {
    return res.status(404).json({
      success: false,
      message: '文件不存在'
    });
  }
  
  // 返回文件
  res.sendFile(resolvedPath);
});

// 工作流管理路由
const workflowRoutes = require('./src/routes/workflows');
app.use('/api/workflows', workflowRoutes);

// 小说路由（包含分析功能）
const novelRoutes = require('./src/routes/novels');
app.use('/api/novels', novelRoutes);

// 改编策略路由
const adaptationStrategyRoutes = require('./src/routes/adaptationStrategy');
app.use('/api/novels', adaptationStrategyRoutes);

// 脚本与分镜头路由（第三步）
const scriptStoryboardRoutes = require('./src/routes/scriptStoryboard');
app.use('/api', scriptStoryboardRoutes);

// 适配器路由 (new)
const adapterRoutes = require('./src/routes/adapters');
app.use('/api/adapters', adapterRoutes);

// API配置路由 (new) ✨
 const apiConfigRoutes = require('./src/routes/apiConfig');
app.use('/api/api-configs', apiConfigRoutes);

// 场景适配器路由 (new)
const scenarioRoutes = require('./src/routes/scenarios');
app.use('/api/scenarios', scenarioRoutes);

// ComfyUI 统一生成路由 (new)
const comfyuiRoutes = require('./src/routes/comfyui');
// 覆盖upload-image路由以应用multer中间件
const uploadImageRoute = express.Router();
uploadImageRoute.post('/upload-image', uploadMiddleware.single('image'), comfyuiRoutes.handleUploadImage);
app.use('/api/comfyui', uploadImageRoute);
app.use('/api/comfyui', comfyuiRoutes);

// ComfyUI 任务路由 (new)
const comfyuiTaskRoutes = require('./src/routes/comfyui-task');
app.use('/api/comfyui', comfyuiTaskRoutes);

// WebSocket 进度监听路由
const wsProgressRoutes = require('./src/routes/ws-progress');
app.use('/api/comfyui', wsProgressRoutes);

// ==================== 预设管理API ====================
// 获取所有预设
app.get('/api/presets', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const presets = presetManager.getAllPresets();
    res.json({ success: true, presets });
  } catch (error) {
    console.error('预设获取失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 保存预设
app.post('/api/presets', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const preset = presetManager.savePreset(req.body);
    res.status(201).json({ success: true, preset });
  } catch (error) {
    console.error('预设保存失败:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// 获取单个预设
app.get('/api/presets/:id', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const preset = presetManager.getPreset(req.params.id);
    if (!preset) {
      return res.status(404).json({ success: false, message: '预设不存在' });
    }
    res.json({ success: true, preset });
  } catch (error) {
    console.error('预设获取失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 更新预设
app.put('/api/presets/:id', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const preset = presetManager.updatePreset(req.params.id, req.body);
    res.json({ success: true, preset });
  } catch (error) {
    console.error('预设更新失败:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// 删除预设
app.delete('/api/presets/:id', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    presetManager.deletePreset(req.params.id);
    res.json({ success: true, message: '预设已删除' });
  } catch (error) {
    console.error('预设删除失败:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// 按工作流获取预设
app.get('/api/presets/workflow/:workflowId', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const presets = presetManager.getPresetsByWorkflow(req.params.workflowId);
    res.json({ success: true, presets });
  } catch (error) {
    console.error('预设获取失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 搜索预设
app.get('/api/presets/search/:keyword', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const presets = presetManager.searchPresets(req.params.keyword);
    res.json({ success: true, presets });
  } catch (error) {
    console.error('预设搜索失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取预设统计
app.get('/api/presets-stats', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const stats = presetManager.getStatistics();
    res.json({ success: true, stats });
  } catch (error) {
    console.error('预设统计获取失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== 工作流管理API ====================
// 获取所有工作流（内置 + 自定义）
app.get('/api/workflows-all', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const workflows = workflowManager.getAllWorkflows();
    res.json({ success: true, workflows });
  } catch (error) {
    console.error('工作流获取失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取内置工作流
app.get('/api/workflows-builtin', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    // 获取硬编码的内置工作流
    const builtinWorkflows = workflowManager.getBuiltinWorkflows();
    
    res.json({ success: true, workflows: builtinWorkflows, type: 'builtin' });
  } catch (error) {
    console.error('内置工作流获取失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取内置工作流（别名，支持斜杠风格）
app.get('/api/workflows/builtin', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const workflows = workflowManager.getBuiltinWorkflows();
    res.json(workflows);
  } catch (error) {
    console.error('内置工作流获取失败:', error);
    res.status(500).json({ error: error.message });
  }
});

// 获取自定义工作流
app.get('/api/workflows-custom', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const workflows = workflowManager.getCustomWorkflows();
    res.json({ success: true, workflows, type: 'custom' });
  } catch (error) {
    console.error('自定义工作流获取失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 按类别获取工作流
app.get('/api/workflows-by-category/:category', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const workflows = workflowManager.getWorkflowsByCategory(req.params.category);
    res.json({ success: true, workflows, category: req.params.category });
  } catch (error) {
    console.error('类别工作流获取失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取单个工作流
app.get('/api/workflows/:id', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const workflow = workflowManager.getWorkflow(req.params.id);
    if (!workflow) {
      console.warn(`⚠️ 工作流 ${req.params.id} 不存在`);
      return res.status(404).json({ success: false, message: '工作流不存在' });
    }
    console.log(`✅ 获取工作流 ${req.params.id}，类型: ${workflow.type}，content存在: ${workflow.content !== undefined}`);
    if (workflow.content) {
      const contentStr = typeof workflow.content === 'string' ? workflow.content : JSON.stringify(workflow.content);
      console.log(`   content大小: ${contentStr.length} 字符`);
    }
    // 返回完整的工作流信息，包括 content 字段
    res.json({ success: true, workflow, content: workflow.content });
  } catch (error) {
    console.error('工作流获取失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 上传自定义工作流
app.post('/api/workflows-custom', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const metadata = workflowManager.uploadCustomWorkflow(req.body);
    res.status(201).json({ success: true, workflow: metadata });
  } catch (error) {
    console.error('自定义工作流上传失败:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// 更新自定义工作流
app.put('/api/workflows-custom/:id', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const metadata = workflowManager.updateCustomWorkflow(req.params.id, req.body);
    res.json({ success: true, workflow: metadata });
  } catch (error) {
    console.error('自定义工作流更新失败:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// 删除自定义工作流
app.delete('/api/workflows-custom/:id', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const result = workflowManager.deleteCustomWorkflow(req.params.id);
    res.json({ success: true, message: '自定义工作流已删除' });
  } catch (error) {
    console.error('自定义工作流删除失败:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// 删除工作流
app.delete('/api/workflows/:id', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const { id } = req.params;
    
    // 删除自定义工作流（支持通过ID或名称查找）
    const result = workflowManager.deleteCustomWorkflow(id);
    res.json({ success: true, message: '工作流已删除' });
  } catch (error) {
    console.error('工作流删除失败:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// 复制工作流
app.post('/api/workflows/:id/duplicate', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const { newName } = req.body;
    const metadata = workflowManager.duplicateWorkflow(req.params.id, newName);
    res.status(201).json({ success: true, workflow: metadata });
  } catch (error) {
    console.error('工作流复制失败:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// 工作流统计
app.get('/api/workflows-stats', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const stats = workflowManager.getStatistics();
    res.json({ success: true, stats });
  } catch (error) {
    console.error('工作流统计获取失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 搜索工作流
app.get('/api/workflows/search/:keyword', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const workflows = workflowManager.searchWorkflows(req.params.keyword);
    res.json({ success: true, workflows });
  } catch (error) {
    console.error('工作流搜索失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 批量导入工作流
app.post('/api/workflows/batch-import', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const { workflows } = req.body;
    const results = workflowManager.batchImportWorkflows(workflows);
    res.json({ success: true, results });
  } catch (error) {
    console.error('批量导入失败:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// 导出工作流
app.get('/api/workflows/:id/export', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const workflow = workflowManager.exportWorkflow(req.params.id);
    res.json({ success: true, workflow });
  } catch (error) {
    console.error('工作流导出失败:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// ==================== ComfyUI 服务器配置API ====================
// 获取 ComfyUI 服务器配置
app.get('/api/comfyui/config', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const config = comfyuiServerConfig.getConfig();
    res.json({ success: true, config });
  } catch (error) {
    console.error('获取 ComfyUI 配置失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 更新 ComfyUI 服务器配置
app.put('/api/comfyui/config', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const { serverUrl, timeout, enabled } = req.body;
    const config = comfyuiServerConfig.updateConfig({ serverUrl, timeout, enabled });
    res.json({ success: true, config, message: 'ComfyUI 配置已更新' });
  } catch (error) {
    console.error('更新 ComfyUI 配置失败:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// 测试 ComfyUI 连通性
app.post('/api/comfyui/test-connection', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const { serverUrl } = req.body;
    const result = await comfyuiServerConfig.testConnection(serverUrl);
    res.json({ success: result.success, ...result });
  } catch (error) {
    console.error('ComfyUI 连通性测试失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取 ComfyUI 最后测试结果
app.get('/api/comfyui/test-result', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const result = comfyuiServerConfig.getLastTestResult();
    res.json({ success: true, ...result });
  } catch (error) {
    console.error('获取测试结果失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 验证工作流文件
app.post('/api/comfyui/verify-workflow', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const { workflowId } = req.body;
    const result = await comfyuiServerConfig.verifyWorkflow(workflowId);
    res.json({ success: result.success, ...result });
  } catch (error) {
    console.error('工作流验证失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取 ComfyUI 配置统计
app.get('/api/comfyui/stats', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const stats = comfyuiServerConfig.getStatistics();
    res.json({ success: true, stats });
  } catch (error) {
    console.error('获取统计信息失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 重置 ComfyUI 配置为默认值
app.post('/api/comfyui/reset', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const config = comfyuiServerConfig.resetToDefault();
    res.json({ success: true, config, message: 'ComfyUI 配置已重置为默认值' });
  } catch (error) {
    console.error('重置配置失败:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 从 ComfyUI 服务器读取已保存的工作流
app.get('/api/comfyui/fetch-remote-workflows', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const result = await comfyuiServerConfig.fetchRemoteWorkflows();
    res.json(result);
  } catch (error) {
    console.error('读取远程工作流失败:', error);
    res.status(500).json({ success: false, message: error.message, workflows: [] });
  }
});
// 文生文内容
app.post('/api/novels/polish', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    console.log('\n========== 开始润色 =========');
    const jsonData = req.body;  // ✅ 直接使用 req.body
    console.log('Polishing content with API:', jsonData.apiId);
    
    // 调用AI服务进行真实润色
    const AIService = require('./src/utils/aiService');
    const options = {
      apiType: 'text2text',
      requirement: jsonData.requirement || '',
      temperature: jsonData.temperature || 0.7
    };
    
    if (jsonData.apiId) {
      options.apiId = jsonData.apiId;
    }
    
    // 调试信息
    if (options.apiId) {
      const { ApiConfigDAO } = require('./src/db/apiConfig');
      const config = ApiConfigDAO.findById(options.apiId);
      console.log('DEBUG: 从数据库读取的配置:', JSON.stringify(config, null, 2));
    }
    
    console.log('调用AIService.polishContent()...');
    const polishedContent = await AIService.polishContent(jsonData.content, options);
    console.log('润色成功，返回结果');
    console.log('========== 润色完成 =========\n');
    
    res.json({ polishedContent });
  } catch (error) {
    console.error('\n❌ 润色失败:', error.message);
    console.error('完整错误:', error);
    console.log('========== 润色失败 =========\n');
    
    // 返回详细的错误信息
    if (error.message.includes('未找到') || error.message.includes('配置')) {
      res.status(400).json({ 
        success: false,
        message: error.message, 
        type: 'config_error' 
      });
    } else if (error.message.includes('API') || error.message.includes('密钥')) {
      res.status(401).json({ 
        success: false,
        message: error.message, 
        type: 'api_error' 
      });
    } else {
      res.status(500).json({ 
        success: false,
        message: error.message, 
        type: 'unknown_error'
      });
    }
  }
});

// 🤖 AI 服务调用接口 - 统一的 AI 调用端点
app.post('/api/adapters/call-ai-service', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    console.log('\n========== AI 服务调用 =========');
    const { modelType, apiType, content, systemPrompt, temperature, max_tokens, apiConfigId } = req.body;
    
    // 验证必填参数
    if (!content) {
      return res.status(400).json({
        success: false,
        message: '缺少字段: content'
      });
    }
    
    console.log('📋 请求参数：');
    console.log('  内容长度:', content.length);
    console.log('  API类型:', apiType || 'text2text');
    console.log('  温度:', temperature || 0.7);
    console.log('  最大Token:', max_tokens || 2000);
    
    // 获取配置
    const { ApiConfigDAO } = require('./src/db/apiConfig');
    let config;
    
    // 优先使用特定的API配置
    if (apiConfigId) {
      console.log('🔍 使用指定的 API 配置:', apiConfigId);
      config = ApiConfigDAO.findById(apiConfigId);
      if (!config || !config.enabled) {
        return res.status(400).json({
          success: false,
          message: `指定的 API 配置不存在或已禁用: ${apiConfigId}`
        });
      }
    } else {
      // 会会找到匹配的 API 配置
      const reqApiType = apiType || 'text2text';
      console.log('🔍 根据类型查找API配置:', reqApiType);
      
      if (modelType) {
        // 用 modelType 找
        const configs = ApiConfigDAO.findAll();
        config = configs.find(cfg => cfg.modelType === modelType && cfg.apiType === reqApiType && cfg.enabled);
      } else {
        // 根据 apiType 找
        const configs = ApiConfigDAO.findByApiType(reqApiType);
        const enabledConfigs = configs.filter(cfg => cfg.enabled);
        if (enabledConfigs.length > 0) {
          config = enabledConfigs[0];  // 优先使用第一个
        }
      }
    }
    
    if (!config) {
      return res.status(400).json({
        success: false,
        message: `未找到匹配的 API 配置: modelType=${modelType}, apiType=${apiType}`
      });
    }
    
    console.log('✅ 已找到匹配的API配置:', config.name);
    console.log('📋 调用类型:', apiType || 'text2text');
    
    // 根据 apiType 调用不同的 AI 服务方法
    const AIService = require('./src/utils/aiService');
    let result;
    
    const requestApiType = apiType || 'text2text';
    
    switch(requestApiType) {
      case 'text2text':
        // 文生文
        result = await AIService.callAI(content, {
          apiType: 'text2text',
          apiId: config.id,
          systemPrompt: systemPrompt,
          temperature: temperature || 0.7,
          max_tokens: max_tokens || 2000
        });
        break;
        
      case 'text2image':
        // 文生图
        result = await AIService.generateImageFromPrompt(content, {
          configId: config.id,
          systemPrompt: systemPrompt,
          temperature: temperature || 0.7
        });
        break;
        
      case 'text2audio':
      case 'text2voice':  // ✨ 兼容 text2voice
        // 文生音
        result = await AIService.generateAudioFromPrompt(content, {
          configId: config.id,
          systemPrompt: systemPrompt,
          temperature: temperature || 0.7
        });
        break;
        
      default:
        throw new Error(`❗ 不支持的 API 类型: ${requestApiType}`);
    }
    
    console.log('========== AI 调用完成 ==========\n');
    
    // ✨ 添加数据清洗：如果是text2text且返回的是包含Markdown代码块的JSON，尝试提取
    if (requestApiType === 'text2text' && typeof result === 'string') {
      // 尝试从 Markdown 代码块中提取 JSON
      const jsonMatch = result.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        try {
          const extractedJson = JSON.parse(jsonMatch[1]);
          console.log('✅ 检测到Markdown代码块，已提取JSON对象');
          result = extractedJson;  // 直接返回JSON对象
        } catch (e) {
          console.log('⚠️ 无法解析为JSON，保持原始文本');
        }
      }
    }
    
    res.json({
      success: true,
      result: result  // 统一使用 result 字段，对于 text2image 和 text2audio 是 URL，对于 text2text 可能是文本或JSON对象
    });
    
  } catch (error) {
    console.error('\n❌ AI 调用失败:', error.message);
    console.error('完整错误:', error);
    console.log('========== AI 调用异常 ==========\n');
    
    res.status(500).json({
      success: false,
      message: 'AI 服务调用失败：' + error.message
    });
  }
});

// 获取AI建议
app.post('/api/novels/suggestions', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    console.log('Getting suggestions for content');
    const jsonData = req.body;  // ✅ 直接使用 req.body
    
    // 返回默认建议
    const suggestions = [
      '建议增加更多细节描述以增强读者体验',
      '考虑调整段落结构和逻辑顺序以提高可读性',
      '某些复杂句子可能需要简化以便理解',
      '可以增加人物对话和交互使内容更生动',
      '建议检查语法和拼写错误'
    ];
    
    res.json({ suggestions });
  } catch (error) {
    console.error('Error getting suggestions:', error);
    res.status(400).json({ message: 'Invalid request', error: error.message });
  }
});

app.get('/api/novels', (req, res) => {
  try {
    res.set('Content-Type', 'application/json; charset=utf-8');
    const novels = NovelDAO.findAll();
    res.json(novels);
  } catch (error) {
    console.error('Error fetching novels:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.get('/api/novels/:id', (req, res) => {
  try {
    res.set('Content-Type', 'application/json; charset=utf-8');
    const novel = NovelDAO.findById(req.params.id);
    if (novel) {
      res.json(novel);
    } else {
      res.status(404).json({ message: 'Novel not found' });
    }
  } catch (error) {
    console.error('Error fetching novel:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.post('/api/novels', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    console.log('Creating novel:', req.body);  // ✅ 直接使用 req.body
    const novel = NovelDAO.create(req.body);
    console.log('Novel created:', novel);
    res.status(201).json(novel);
  } catch (error) {
    console.error('Error creating novel:', error);
    res.status(400).json({ message: 'Invalid request', error: error.message });
  }
});

app.put('/api/novels/:id', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    console.log('\n========== 更新小说 ==========')
    console.log('📝 小说ID:', req.params.id);
    console.log('📥 请求体字段:', Object.keys(req.body));
    console.log('📝 更新数据:', JSON.stringify(req.body, null, 2).substring(0, 500));
    
    const novel = NovelDAO.update(req.params.id, req.body);
    
    if (novel) {
      console.log('✅ 小说更新成功');
      console.log('========== 更新完成 ==========\n');
      res.json(novel);
    } else {
      console.log('❌ 小说不存在');
      console.log('========== 更新失败 ==========\n');
      res.status(404).json({ message: 'Novel not found' });
    }
  } catch (error) {
    console.error('❌ 更新小说失败:', error.message);
    console.error('完整错误:', error);
    console.log('========== 更新异常 ==========\n');
    res.status(400).json({ message: 'Invalid request', error: error.message });
  }
});

app.delete('/api/novels/:id', (req, res) => {
  try {
    res.set('Content-Type', 'application/json; charset=utf-8');
    const success = NovelDAO.delete(req.params.id);
    if (success) {
      res.json({ message: 'Novel deleted successfully' });
    } else {
      res.status(404).json({ message: 'Novel not found' });
    }
  } catch (error) {
    console.error('Error deleting novel:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ==================== 素材相关API ====================
app.get('/api/assets', (req, res) => {
  try {
    // 禁用缓存，确保总是返回最新数据
    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    res.set('Content-Type', 'application/json; charset=utf-8');
    const { novelId, type } = req.query;
    
    // 如果指定了 novelId，按小说和类型过滤
    if (novelId) {
      const assets = AssetDAO.findAll().filter(asset => {
        // 注意：asset.novel_id 是从数据库查出来的原始字段
        if (asset.novel_id !== novelId) return false;
        if (type && asset.type !== type) return false;
        return true;
      });
      return res.json({ assets });
    }
    
    // 否则返回全部
    const assets = AssetDAO.findAll();
    res.json({ assets });
  } catch (error) {
    console.error('Error fetching assets:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.get('/api/novels/:novelId/assets', (req, res) => {
  try {
    res.set('Content-Type', 'application/json; charset=utf-8');
    const assets = AssetDAO.findByNovelId(req.params.novelId);
    res.json(assets);
  } catch (error) {
    console.error('Error fetching assets:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// 创建素材
app.post('/api/assets', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    console.log('\n========== 创建素材 =========');
    console.log('📝 素材数据:', JSON.stringify(req.body, null, 2));
    
    const asset = AssetDAO.create(req.body);  // ✅ 直接使用 req.body
    
    console.log('✅ 素材创建成功');
    console.log('📎 素材ID:', asset?.id);
    console.log('========== 创建完成 =========\n');
    
    res.status(201).json({ success: true, asset: asset });
  } catch (error) {
    console.error('❌ 创建素材失败:', error.message);
    console.error('完整错误:', error);
    console.log('========== 创建失败 =========\n');
    res.status(400).json({ message: 'Invalid request', error: error.message });
  }
});

// 获取单个素材
app.get('/api/assets/:id', (req, res) => {
  try {
    res.set('Content-Type', 'application/json; charset=utf-8');
    const asset = AssetDAO.findById(req.params.id);
    if (asset) {
      res.json(asset);
    } else {
      res.status(404).json({ message: 'Asset not found' });
    }
  } catch (error) {
    console.error('Error fetching asset:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// 保存角色肖像
app.post('/api/characters/:characterId/portraits', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    console.log('\n========== 保存角色肖像 ========='  );
    const { characterId } = req.params;
    const { angle, expression, imagePath, promptUsed } = req.body;
    
    const id = Date.now().toString();
    
    const stmt = db.prepare(`
      INSERT INTO character_portraits (id, character_id, angle, expression, image_path, prompt_used, created_at)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    `);
    
    stmt.run(id, characterId, angle || 'front', expression || 'neutral', imagePath, promptUsed || '');
    
    console.log('✅ 肖像保存成功, ID:', id);
    
    res.json({
      success: true,
      id: id,
      message: '肖像保存成功'
    });
    
  } catch (error) {
    console.error('❌ 保存肖像失败:', error.message);
    res.status(500).json({ 
      success: false, 
      message: '保存肖像失败: ' + error.message 
    });
  }
});

// 保存角色语音样本
app.post('/api/characters/:characterId/voice-samples', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    console.log('\n========== 保存语音样本 ========='  );
    const { characterId } = req.params;
    const { sampleType, textContent, audioPath, voicePromptUsed } = req.body;
    
    const id = Date.now().toString();
    
    const stmt = db.prepare(`
      INSERT INTO character_voice_samples (id, character_id, sample_type, text_content, audio_path, voice_prompt_used, created_at)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    `);
    
    stmt.run(id, characterId, sampleType || 'general', textContent || '', audioPath, voicePromptUsed || '');
    
    console.log('✅ 语音样本保存成功, ID:', id);
    
    res.json({
      success: true,
      id: id,
      message: '语音样本保存成功'
    });
    
  } catch (error) {
    console.error('❌ 保存语音样本失败:', error.message);
    res.status(500).json({ 
      success: false, 
      message: '保存语音样本失败: ' + error.message 
    });
  }
});

// 获取角色的所有肖像
app.get('/api/characters/:characterId/portraits', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { characterId } = req.params;
    
    const stmt = db.prepare(`
      SELECT * FROM character_portraits 
      WHERE character_id = ? 
      ORDER BY created_at DESC
    `);
    
    const portraits = stmt.all(characterId);
    
    res.json({
      success: true,
      data: portraits
    });
    
  } catch (error) {
    console.error('❌ 获取肖像失败:', error.message);
    res.status(500).json({ 
      success: false, 
      message: '获取肖像失败: ' + error.message 
    });
  }
});

// 获取角色的所有语音样本
app.get('/api/characters/:characterId/voice-samples', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { characterId } = req.params;
    
    const stmt = db.prepare(`
      SELECT * FROM character_voice_samples 
      WHERE character_id = ? 
      ORDER BY created_at DESC
    `);
    
    const samples = stmt.all(characterId);
    
    res.json({
      success: true,
      data: samples
    });
    
  } catch (error) {
    console.error('❌ 获取语音样本失败:', error.message);
    res.status(500).json({ 
      success: false, 
      message: '获取语音样本失败: ' + error.message 
    });
  }
});

// 删除肖像
app.delete('/api/characters/:characterId/portraits/:portraitId', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { portraitId } = req.params;
    
    const stmt = db.prepare(`DELETE FROM character_portraits WHERE id = ?`);
    const result = stmt.run(portraitId);
    
    if (result.changes > 0) {
      console.log('✅ 肖像删除成功, ID:', portraitId);
      res.json({
        success: true,
        message: '肖像删除成功'
      });
    } else {
      res.status(404).json({
        success: false,
        message: '肖像不存在'
      });
    }
    
  } catch (error) {
    console.error('❌ 删除肖像失败:', error.message);
    res.status(500).json({ 
      success: false, 
      message: '删除肖像失败: ' + error.message 
    });
  }
});

// 删除语音样本
app.delete('/api/characters/:characterId/voice-samples/:sampleId', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { sampleId } = req.params;
    
    const stmt = db.prepare(`DELETE FROM character_voice_samples WHERE id = ?`);
    const result = stmt.run(sampleId);
    
    if (result.changes > 0) {
      console.log('✅ 语音样本删除成功, ID:', sampleId);
      res.json({
        success: true,
        message: '语音样本删除成功'
      });
    } else {
      res.status(404).json({
        success: false,
        message: '语音样本不存在'
      });
    }
    
  } catch (error) {
    console.error('❌ 删除语音样本失败:', error.message);
    res.status(500).json({ 
      success: false, 
      message: '删除语音样本失败: ' + error.message 
    });
  }
});

// 更新素材
app.put('/api/assets/:id', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    console.log('\n========== 更新素材 =========');
    console.log('📝 素材ID:', req.params.id);
    console.log('📝 更新数据:', JSON.stringify(req.body, null, 2));
    
    const asset = AssetDAO.update(req.params.id, req.body);  // ✅ 直接使用 req.body
    
    if (asset) {
      console.log('✅ 素材更新成功');
      console.log('========== 更新完成 =========\n');
      res.json(asset);
    } else {
      console.log('❌ 素材不存在');
      console.log('========== 更新失败 =========\n');
      res.status(404).json({ message: 'Asset not found' });
    }
  } catch (error) {
    console.error('❌ 更新素材失败:', error.message);
    console.error('完整错误:', error);
    console.log('========== 更新失败 =========\n');
    res.status(400).json({ message: 'Invalid request', error: error.message });
  }
});

// 删除素材
app.delete('/api/assets/:id', (req, res) => {
  try {
    res.set('Content-Type', 'application/json; charset=utf-8');
    const success = AssetDAO.delete(req.params.id);
    if (success) {
      res.json({ message: 'Asset deleted successfully' });
    } else {
      res.status(404).json({ message: 'Asset not found' });
    }
  } catch (error) {
    console.error('Error deleting asset:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ==================== 素材生成相关API ====================
// 通过提示词生成素材媒体（图片或音频）
app.post('/api/assets/:assetId/generate', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const assetId = req.params.assetId;
    
    // 调试日志：打印接收到的req.body
    console.log('\n========== 生成素材请求 =========');
    console.log('assetId:', assetId);
    console.log('req.body:', JSON.stringify(req.body, null, 2));
    console.log('Content-Type:', req.get('content-type'));
    
    const { mediaType, assetCategory, temperature, configId } = req.body;
    
    // 验证参数
    if (!mediaType || !configId) {
      console.error(`参数验证失败: mediaType=${mediaType}, configId=${configId}`);
      return res.status(400).json({ success: false, message: '缺少必要参数：mediaType或configId' });
    }
    
    if (!['image', 'audio'].includes(mediaType)) {
      return res.status(400).json({ success: false, message: '无效的媒体类型，只支持image或audio' });
    }
    
    // 获取素材信息
    const { AssetDAO } = require('./src/db/dao');
    const asset = AssetDAO.findById(assetId);
    
    if (!asset) {
      return res.status(404).json({ success: false, message: '素材不存在' });
    }
    
    if (!asset.prompt) {
      return res.status(400).json({ success: false, message: '素材没有提示词，无法生成' });
    }
    
    // 获取API配置
    const { ApiConfigDAO } = require('./src/db/apiConfig');
    const config = ApiConfigDAO.findById(configId);
    
    if (!config) {
      return res.status(404).json({ success: false, message: 'API配置不存在' });
    }
    
    // 根据素材分类自动映射到对应的API类型
    let requiredCapability = mediaType === 'image' ? 'text2image' : 'text2voice';
    
    // 如果是音频，根据素材分类选择更具体的API类型
    if (mediaType === 'audio' && assetCategory) {
      const categoryToApiType = {
        'voice': 'text2voice',        // 文生语音
        'music': 'text2music',        // 文生音乐
        'sound': 'text2sound'         // 文生音效
      };
      requiredCapability = categoryToApiType[assetCategory] || 'text2voice';
    }
    
    console.log(`📋 素材分类: ${assetCategory || '未指定'} -> API类型: ${requiredCapability}`);
    
    // 验证模型是否支持此生成方式
    const supportedModels = {
      'text2image': ['阿里云', 'OpenAI', 'Anthropic', 'Stable Diffusion', 'ComfyUI'],
      'text2voice': ['阿里云', 'OpenAI', 'ComfyUI'],
      'text2music': ['ComfyUI', '阿里云'],
      'text2sound': ['ComfyUI', '阿里云'],
      'lip2video': ['ComfyUI', '阿里云']
    };
    
    const supportedForType = supportedModels[requiredCapability] || [];
    if (!supportedForType.includes(config.modelType)) {
      console.warn(`⚠️ 警告: 模型${config.modelType}可能不支持${requiredCapability}，但仍尝试调用`);
    }
    
    const mediaLabel = mediaType === 'image' ? '图片' : '音频';
    const scenarioLabel = requiredCapability === 'text2image' ? '文生图' :
                          requiredCapability === 'text2voice' ? '文生语音' :
                          requiredCapability === 'text2music' ? '文生音乐' :
                          requiredCapability === 'text2sound' ? '文生音效' : '生成';
    
    console.log(`\n========== 开始生成${mediaLabel} (${scenarioLabel}) =========`);
    console.log(`素材: ${asset.name}`);
    console.log(`提示词: ${asset.prompt}`);
    console.log(`API: ${config.name} (${config.modelType})`);
    console.log(`创意度: ${temperature || 0.7}`);
    
    // 调用AI服务生成媒体
    const AIService = require('./src/utils/aiService');
    
    let fileUrl = '';
    const fs = require('fs');
    const path = require('path');
    
    try {
      if (mediaType === 'image') {
        // 调用文生图API
        // 对于ComfyUI，需要提供工作流和节点映射
        let imageOptions = {
          configId: configId,  // ✅ 必须包含 configId
          scenarioType: 'text2image',
          temperature: temperature || 0.7
        };
        
        // 如果是ComfyUI，从配置中加载工作流信息
        if (config.modelType === 'ComfyUI' || config.modelType === 'comfyui') {
          const { CustomWorkflowDAO } = require('./src/db/customWorkflowDAO');
          
          // 首先尝试从 workflowId 字段获取（主要方式）
          let workflowId = config.workflowId;
          
          // 如果没有，尝试从 extraConfig 中获取
          if (!workflowId && config.extraConfig) {
            try {
              const extraConfig = typeof config.extraConfig === 'string' 
                ? JSON.parse(config.extraConfig) 
                : config.extraConfig;
              workflowId = extraConfig.workflowId || extraConfig.workflow_id;
            } catch (e) {
              console.warn('⚠️ 解析extraConfig失败:', e.message);
            }
          }
          
          if (workflowId) {
            // 从数据库加载完整的工作流配置
            const workflow = CustomWorkflowDAO.findById(workflowId);
            if (workflow) {
              console.log(`📋 加载ComfyUI工作流: ${workflow.name}`);
              imageOptions.workflowTemplate = workflow.content;
              imageOptions.nodeMapping = workflow.nodeMapping || {};
              console.log(`   ✅ 工作流加载成功，包含 ${Object.keys(workflow.nodeMapping || {}).length} 个参数映射`);
            } else {
              console.warn(`⚠️ 工作流配置 ${workflowId} 不存在`);
            }
          } else {
            console.warn('⚠️ 未在配置中找到ComfyUI工作流ID');
          }
        }
        
        const imageData = await AIService.generateImageFromPrompt(asset.prompt, imageOptions);
        
        // 保存图片文件
        const fileName = `asset_${assetId}_${Date.now()}.png`;
        const filePath = path.join(__dirname, 'public', 'assets', fileName);
        const assetsDir = path.dirname(filePath);
        
        if (!fs.existsSync(assetsDir)) {
          fs.mkdirSync(assetsDir, { recursive: true });
        }
        
        fs.writeFileSync(filePath, imageData);
        fileUrl = `/assets/${fileName}`;
        
        console.log(`✅ 图片生成成功: ${fileUrl}`);
        
      } else if (mediaType === 'audio') {
        // 根据assetCategory选择正确的生成方法
        const duration = req.body.duration || 30;
        const audioOptions = {
          configId: configId,
          scenarioType: requiredCapability,
          temperature: temperature || 0.7,
          duration: duration
        };
        
        let audioData;
        if (requiredCapability === 'text2music') {
          // 文生音乐
          audioData = await AIService.generateMusicFromPrompt(asset.prompt, audioOptions);
        } else if (requiredCapability === 'text2sound') {
          // 文生音效
          audioData = await AIService.generateSoundFromPrompt(asset.prompt, audioOptions);
        } else {
          // 默认文生语音
          audioData = await AIService.generateAudioFromPrompt(asset.prompt, audioOptions);
        }
        
        // 保存音频文件
        const fileName = `asset_${assetId}_${Date.now()}.mp3`;
        const filePath = path.join(__dirname, 'public', 'assets', fileName);
        const assetsDir = path.dirname(filePath);
        
        if (!fs.existsSync(assetsDir)) {
          fs.mkdirSync(assetsDir, { recursive: true });
        }
        
        fs.writeFileSync(filePath, audioData);
        fileUrl = `/assets/${fileName}`;
        
        console.log(`✅ ${scenarioLabel}生成成功: ${fileUrl}`);
      }
      
      // 更新素材文件路径
      AssetDAO.update(assetId, {
        ...asset,
        filePath: fileUrl
      });
      
      console.log(`========== 生成完成 =========\n`);
      
      res.json({
        success: true,
        message: `${mediaType === 'image' ? '图片' : '音频'}生成成功`,
        fileUrl: fileUrl,
        assetId: assetId
      });
      
    } catch (error) {
      console.error(`\n❌ ${mediaType === 'image' ? '图片' : '音频'}生成失败:`, error.message);
      console.log(`========== 生成失败 =========\n`);
      
      throw error;
    }
    
  } catch (error) {
    console.error('生成媒体API错误:', error);
    
    res.status(500).json({
      success: false,
      message: error.message || '生成失败，请检查API配置和提示词',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// 重新生成单个素材的提示词
app.post('/api/assets/:assetId/regenerate-prompt', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const assetId = req.params.assetId;
    const { modelId, name, category, description } = req.body;
    
    if (!modelId) {
      return res.status(400).json({ success: false, message: '请选择AI模型' });
    }
    
    // 获取模型配置
    const { ApiConfigDAO } = require('./src/db/apiConfig');
    const config = ApiConfigDAO.findById(modelId);
    
    if (!config || !config.enabled) {
      return res.status(400).json({ success: false, message: 'AI模型不可用' });
    }
    
    if (config.apiType !== 'text2text') {
      return res.status(400).json({ success: false, message: 'AI模型类型不匹配' });
    }
    
    console.log(`\n========== 开始重新生成提示词 =========`);
    console.log(`素材: ${name} (${category})`);
    console.log(`AI模型: ${config.name}`);
    
    // 调用AI服务生成提示词
    const AIService = require('./src/utils/aiService');
    const prompt = await AIService.regeneratePrompt(name, category, description, config);
    
    if (!prompt) {
      throw new Error('AI未生成有效的提示词');
    }
    
    console.log(`✅ 提示词生成成功`);
    console.log(`========== 生成完成 =========\n`);
    
    res.json({
      success: true,
      message: '提示词重新生成成功',
      prompt: prompt,
      assetId: assetId
    });
  } catch (error) {
    console.error('重新生成提示词失败:', error);
    
    res.status(500).json({
      success: false,
      message: error.message || '重新生成失败，请检查AI配置',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// 生成角色提示词API
app.post('/api/generate-prompts', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { characterName, characterDescription } = req.body;
    
    if (!characterName || !characterName.trim()) {
      return res.status(400).json({ 
        success: false, 
        error: '角色名称不能为空' 
      });
    }
    
    console.log(`\n========== 开始生成角色提示词 =========`);
    console.log(`角色名称: ${characterName}`);
    console.log(`角色描述: ${characterDescription?.substring(0, 100) || '未提供'}...`);
    
    // 调用AI服务生成提示词
    const AIService = require('./src/utils/aiService');
    
    // 构建系统提示
    const systemPrompt = `你是一个专业的角色设定专家。你需要为一个角色生成三种类型的详细提示词，用于AI绘画、语音生成和性格刻画。

请为以下角色生成三种提示词。返回结果必须是有效的JSON格式，包含三个字段：
- appearancePrompt: 详细的外貌描述提示词（用于生成肖像）
- voicePrompt: 声音特征描述提示词（用于语音生成）
- personalityPrompt: 性格特征描述提示词（用于角色表现）

每个提示词都应该：
1. 详细具体
2. 包含关键特征
3. 易于AI理解和执行
4. 保持风格一致性

请返回有效的JSON，不要包含任何其他文字。`;
    
    const userPrompt = `角色名称：${characterName}
${characterDescription ? `角色描述：${characterDescription}` : ''}

请基于以上信息生成三种提示词。必须返回有效的JSON格式。`;
    
    // 调用AI生成提示词
    const result = await AIService.callAI(userPrompt, {
      apiType: 'text2text',
      systemPrompt: systemPrompt,
      temperature: 0.8,
      max_tokens: 2000
    });
    
    console.log(`AI返回结果（首100字）: ${result.substring(0, 100)}...`);
    
    // 解析LLM返回的JSON
    let promptData = {
      appearancePrompt: '',
      voicePrompt: '',
      personalityPrompt: ''
    };
    
    try {
      // 尝试从返回内容中提取JSON
      // DeepSeek可能返回```json ... ```格式
      let jsonText = result;
      
      // 移除markdown代码块标记
      if (jsonText.includes('```json')) {
        const match = jsonText.match(/```json\s*([\s\S]*?)```/);
        if (match && match[1]) {
          jsonText = match[1].trim();
        }
      } else if (jsonText.includes('```')) {
        const match = jsonText.match(/```\s*([\s\S]*?)```/);
        if (match && match[1]) {
          jsonText = match[1].trim();
        }
      }
      
      // 解析JSON
      const parsedData = JSON.parse(jsonText);
      console.log(`✅ 成功解析JSON格式的提示词`);
      
      // 处理两种可能的返回格式：
      // 1. { characters: [ {...}, {...} ] } - 多个角色的数组
      // 2. { appearancePrompt: ..., voicePrompt: ..., personalityPrompt: ... } - 单个角色
      
      if (parsedData.characters && Array.isArray(parsedData.characters)) {
        // 找到匹配的角色（按名称匹配）
        const matchedCharacter = parsedData.characters.find(c => c.name === characterName);
        
        if (matchedCharacter) {
          // 找到匹配的角色，使用其提示词
          promptData.appearancePrompt = matchedCharacter.appearance_prompt || matchedCharacter.appearancePrompt || '';
          promptData.voicePrompt = matchedCharacter.voice_prompt || matchedCharacter.voicePrompt || '';
          promptData.personalityPrompt = matchedCharacter.personality_prompt || matchedCharacter.personalityPrompt || '';
          console.log(`✅ 找到匹配的角色: ${characterName}`);
        } else if (parsedData.characters.length > 0) {
          // 没找到匹配的，使用第一个角色
          const firstChar = parsedData.characters[0];
          promptData.appearancePrompt = firstChar.appearance_prompt || firstChar.appearancePrompt || '';
          promptData.voicePrompt = firstChar.voice_prompt || firstChar.voicePrompt || '';
          promptData.personalityPrompt = firstChar.personality_prompt || firstChar.personalityPrompt || '';
          console.log(`⚠️ 未找到匹配的角色，使用第一个: ${firstChar.name}`);
        }
      } else if (parsedData.appearancePrompt || parsedData.appearance_prompt) {
        // 单个角色的格式
        promptData.appearancePrompt = parsedData.appearance_prompt || parsedData.appearancePrompt || '';
        promptData.voicePrompt = parsedData.voice_prompt || parsedData.voicePrompt || '';
        promptData.personalityPrompt = parsedData.personality_prompt || parsedData.personalityPrompt || '';
        console.log(`✅ 使用单个角色格式的提示词`);
      } else {
        // 其他格式，尝试直接使用解析的对象
        promptData = {
          appearancePrompt: parsedData.appearancePrompt || '',
          voicePrompt: parsedData.voicePrompt || '',
          personalityPrompt: parsedData.personalityPrompt || ''
        };
        console.log(`⚠️ 使用默认格式解析`);
      }
    } catch (parseError) {
      // 如果JSON解析失败，使用默认格式
      console.warn(`⚠️ JSON解析失败: ${parseError.message}，使用默认格式`);
      promptData.appearancePrompt = result.substring(0, 500);
      promptData.voicePrompt = `基于${characterName}的性格特征和角色设定生成语音：${characterDescription?.substring(0, 100) || '未提供'}`;
      promptData.personalityPrompt = `${characterName}的性格特征：${characterDescription?.substring(0, 100) || '未提供'}`;
    }
    
    console.log(`✅ 提示词生成成功`);
    console.log(`========== 生成完成 =========\n`);
    
    res.json({
      success: true,
      appearancePrompt: promptData.appearancePrompt || '',
      voicePrompt: promptData.voicePrompt || '',
      personalityPrompt: promptData.personalityPrompt || ''
    });
  } catch (error) {
    console.error('生成提示词失败:', error);
    res.status(500).json({ 
      success: false,
      error: error.message || '生成提示词失败' 
    });
  }
});

// ==================== 智能提取素材API ====================
// 智能提取素材
app.post('/api/extract-assets/:novelId', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const novelId = req.params.novelId;
    
    // 从请求体中获取选定的模型ID和素材类型
    let selectedModelId = null;
    let selectedAssetType = null;
    if (req.body) {
      if (req.body.modelId) {
        selectedModelId = req.body.modelId;
      }
      if (req.body.assetType) {
        selectedAssetType = req.body.assetType;
      }
    }
    
    // 获取小说内容
    const novel = NovelDAO.findById(novelId);
    if (!novel || !novel.content) {
      return res.status(400).json({ message: '小说内容为空', extractedAssets: [] });
    }
    
    const assetTypeLabel = selectedAssetType ? `(素材类型: ${selectedAssetType})` : '';
    console.log('正在提取素材，文本长度：' + novel.content.length + (selectedModelId ? '，使用指定模型ID：' + selectedModelId : '，使用自动选择') + assetTypeLabel);
    
    // 调用AI服务提取素材
    const AIService = require('./src/utils/aiService');
    let extractedAssets = await AIService.extractAssets(novel.content, {
      modelId: selectedModelId,
      assetType: selectedAssetType  // 传递素材类型过滤
    });
    
    // 🔧 新增功能：为每个角色自动生成对应的语音声色素材
    if (!selectedAssetType || selectedAssetType === 'character' || selectedAssetType === 'voice') {
      console.log('为角色生成对应的语音声色素材...');
      const characterAssets = extractedAssets.filter(asset => asset.category === 'character');
      
      // 为每个角色创建对应的语音素材
      const voiceAssets = characterAssets.map(character => ({
        name: `${character.name}的语音`,
        category: 'voice',
        description: `角色${character.name}的个性化语音声色`,
        prompt: `为角色"${character.name}"生成个性化语音：${character.description}。请根据角色的性格特征、年龄、性别等要素，设计独特的语音声色，包括音调、语速、情感表达方式等。`
      }));
      
      // 将语音素材添加到提取结果中
      extractedAssets = [...extractedAssets, ...voiceAssets];
      console.log(`✅ 为${characterAssets.length}个角色生成了对应的语音素材`);
    }
    
    res.json({ 
      success: true,
      message: `成功提取 ${extractedAssets.length} 个素材`,
      extractedAssets: extractedAssets 
    });
  } catch (error) {
    console.error('提取素材失败:', error);
    res.status(500).json({ 
      success: false,
      message: error.message || '提取失败', 
      extractedAssets: [] 
    });
  }
});

// ==================== 剧集相关API ====================
// 智能分割剧集
app.post('/api/episodes/split', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    console.log('\n========== 开始剧集分割 =========');
    const { novelId, content, episodeCount } = req.body;
    
    // 验证参数
    if (!novelId || !content) {
      console.error('缺少必要参数: novelId 或 content');
      return res.status(400).json({
        success: false,
        message: '缺少必要参数：novelId 或 content'
      });
    }
    
    console.log(`📚 小说ID: ${novelId}`);
    console.log(`📝 内容长度: ${content.length} 字`);
    console.log(`🎬 期望剧集数: ${episodeCount || '自动'}`);
    
    // 如果没有指定剧集数量，根据内容长度自动确定
    let count = episodeCount || Math.max(1, Math.min(10, Math.floor(content.length / 2000)));
    console.log(`✅ 实际分割数: ${count}`);
    
    // 按段落分割内容
    const paragraphs = content.split('\n\n').filter(p => p.trim().length > 0);
    console.log(`📄 段落数: ${paragraphs.length}`);
    
    const episodes = [];
    
    // 计算每个剧集应包含的段落数
    const paragraphsPerEpisode = Math.ceil(paragraphs.length / count);
    
    for (let i = 0; i < count; i++) {
      const startIdx = i * paragraphsPerEpisode;
      const endIdx = Math.min(startIdx + paragraphsPerEpisode, paragraphs.length);
      
      if (startIdx < paragraphs.length) {
        const episodeContent = paragraphs.slice(startIdx, endIdx).join('\n\n');
        
        const episode = {
          episodeNumber: i + 1,
          title: `第${i + 1}集`,
          content: episodeContent,
          wordCount: episodeContent.length
        };
        
        // 保存到数据库
        try {
          const savedEpisode = EpisodeDAO.create({
            novelId: novelId,
            episodeNumber: i + 1,
            title: `第${i + 1}集`,
            content: episodeContent,
            status: 'draft'
          });
          
          episode.id = savedEpisode.id;
          console.log(`  ✅ 剧集 ${i + 1} 已保存 (${episodeContent.length} 字)`);
        } catch (dbError) {
          console.error(`  ⚠️ 保存剧集 ${i + 1} 失败:`, dbError.message);
          episode.id = null;
          episode.saved = false;
        }
        
        episodes.push(episode);
      }
    }
    
    console.log(`========== 分割完成，共 ${episodes.length} 集 =========\n`);
    
    res.json({
      success: true,
      message: `成功分割为 ${episodes.length} 集`,
      data: {
        novelId: novelId,
        totalEpisodes: episodes.length,
        episodes: episodes
      }
    });
  } catch (error) {
    console.error('❌ 剧集分割失败:', error.message);
    console.error('完整错误:', error);
    console.log('========== 分割失败 =========\n');
    
    res.status(500).json({
      success: false,
      message: '剧集分割失败: ' + error.message
    });
  }
});

// 获取小说的剧集列表
app.get('/api/novels/:novelId/episodes', (req, res) => {
  try {
    res.set('Content-Type', 'application/json; charset=utf-8');
    const episodes = EpisodeDAO.findByNovelId(req.params.novelId);
    res.json(episodes);
  } catch (error) {
    console.error('Error fetching episodes:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// 删除剧集
app.delete('/api/episodes/:id', (req, res) => {
  try {
    res.set('Content-Type', 'application/json; charset=utf-8');
    const success = EpisodeDAO.delete(req.params.id);
    if (success) {
      res.json({ success: true, message: '剧集已删除成功' });
    } else {
      res.status(404).json({ success: false, message: '剧集不存在' });
    }
  } catch (error) {
    console.error('Error deleting episode:', error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// 获取单个剧集
app.get('/api/episodes/:id', (req, res) => {
  try {
    res.set('Content-Type', 'application/json; charset=utf-8');
    const episode = EpisodeDAO.findById(req.params.id);
    if (episode) {
      res.json({ success: true, data: episode });
    } else {
      res.status(404).json({ success: false, message: '剧集不存在' });
    }
  } catch (error) {
    console.error('Error fetching episode:', error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// 更新剧集
app.put('/api/episodes/:id', (req, res) => {
  try {
    res.set('Content-Type', 'application/json; charset=utf-8');
    const { title, content, status } = req.body;
    
    // 验证参数
    if (!title || !content) {
      return res.status(400).json({ success: false, message: '缺少必要参数：title 或 content' });
    }
    
    console.log('\n========== 更新剧集 =========');
    console.log(`剧集ID: ${req.params.id}`);
    console.log(`标题: ${title}`);
    console.log(`内容长度: ${content.length} 字`);
    console.log(`状态: ${status || '草稿'}`);
    
    // 更新数据库
    const episode = EpisodeDAO.update(req.params.id, {
      title: title,
      content: content,
      status: status || 'draft'
    });
    
    if (episode) {
      console.log('✅ 剧集更新成功');
      console.log('========== 更新完成 =========\n');
      res.json({ success: true, message: '剧集已更新', data: episode });
    } else {
      console.log('❌ 剧集不存在');
      res.status(404).json({ success: false, message: '剧集不存在' });
    }
  } catch (error) {
    console.error('Error updating episode:', error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// ==================== API配置相关API ====================
const { ValidationService } = require('./src/utils/validationService');
const { GenerationService } = require('./src/utils/generationService');
const { ComfyUIConfigOptimizer } = require('./src/utils/comfyuiOptimizer');

// 🆕 ComfyUI配置优化 - 获取穿手业向
app.post('/api/generate', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { apiType, configId, content, options } = req.body;
    
    console.log('\n========== 统一生成会话 =========');
    console.log('生成方式:', apiType);
    console.log('配置 ID:', configId);
    
    if (!apiType || !configId) {
      res.status(400).json({
        success: false,
        message: '缺少必要参数: apiType, configId'
      });
      return;
    }
    
    const result = await GenerationService.generate(apiType, configId, content, options);
    res.json(result);
  } catch (error) {
    console.error('❌ 生成异常:', error);
    res.status(500).json({
      success: false,
      message: '生成过程出错: ' + error.message
    });
  }
});

// 验证API配置
app.post('/api/validate-config', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const jsonData = req.body;
    const { endpoint, apiKey, modelType, modelName, secretKey, apiType, workflowTemplate, params } = jsonData;
    
    console.log('\n========== 验证API配置 =========');
    console.log('API类型:', apiType);
    console.log('模形类型:', modelType);
    console.log('模形名称:', modelName);
    if (params) {
      console.log('📋 包含参数数据（用于真实任务执行）');
      console.log('  参数键名:', Object.keys(params).join(', '));
      console.log('  参数值:', JSON.stringify(params, null, 2));
    }
    
    // ComfyUI 不需要 endpoint 和 apiKey，其他 API 需要
    if (!modelType) {
      console.log('❌ 缺少模型类型');
      res.status(400).json({ success: false, message: '缺少必要的参数: 模型类型' });
      return;
    }
    
    // 非 ComfyUI 的 API 需要检查 endpoint 和 apiKey
    if (modelType !== 'ComfyUI') {
      if (!endpoint) {
        console.log('❌ 非ComfyUI API缺少endpoint');
        res.status(400).json({ success: false, message: '该API类型需要API端点' });
        return;
      }
      if (!apiKey) {
        console.log('❌ 非ComfyUI API缺少API Key');
        res.status(400).json({ success: false, message: '该API类型需要API Key' });
        return;
      }
    }
    
    // ComfyUI 需要 endpoint（用于连接ComfyUI服务器），但在验证时可以使用默认值
    // 如果没有 endpoint，使用默认的 ComfyUI 地址
    if (modelType === 'ComfyUI' && !endpoint) {
      console.log('⚠️  ComfyUI 未指定 endpoint，使用默认值: http://127.0.0.1:8188');
      jsonData.endpoint = 'http://127.0.0.1:8188';
    }
    
    // 使用统一的验证服务
    const result = await ValidationService.validateConfig({
      ...jsonData,
      workflowTemplate: workflowTemplate,
      params: params
    });
    
    res.json(result);
  } catch (error) {
    console.error('❌ 验证异常:', error);
    res.status(500).json({
      success: false,
      message: '验证过程出错: ' + error.message
    });
  }
});

app.get('/api/configs', (req, res) => {

  console.log('\n========== 获取 API 配置列表 =========');
  try {
    res.set('Content-Type', 'application/json; charset=utf-8');
    const apiType = req.query.apiType;
    console.log('🔍 查询参数 apiType:', apiType);
    console.log('🔍 完整 req.query:', req.query);
    
    let configs;
    if (apiType) {
      console.log('📄 按类型筛选...');
      configs = ApiConfigDAO.findByApiType(apiType) || [];
    } else {
      console.log('📄 获取所有配置...');
      configs = ApiConfigDAO.findAll() || [];
    }
    
    console.log('📄 最终查询结果数量:', configs.length);
    if (configs.length > 0) {
      console.log('📄 第一条配置:', JSON.stringify(configs[0], null, 2));
    }
    console.log('========== 返回配置列表 =========\n');
    res.json(configs);
  } catch (error) {
    console.error('❌ 获取配置失败:', error.message);
    console.error('完整错误:', error);
    console.log('========== =========\n');
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.get('/api/configs/:id', (req, res) => {
  try {
    res.set('Content-Type', 'application/json; charset=utf-8');
    const config = ApiConfigDAO.findById(req.params.id);
    if (config) {
      res.json(config);
    } else {
      res.status(404).json({ message: 'Config not found' });
    }
  } catch (error) {
    console.error('Error fetching api config:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

app.post('/api/configs', (req, res) => {
  console.log('\n========== 创建 API 配置 =========');
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    console.log('📥 接收到POST请求');
    const jsonData = req.body;  // ✅ 直接使用 req.body，由 express.json() 中间件解析
    
    console.log('📋 配置数据:', JSON.stringify(jsonData, null, 2));
    console.log('🔄 调用 ApiConfigDAO.create()...');
    
    const config = ApiConfigDAO.create(jsonData);
    
    console.log('✅ 配置创建成功');
    console.log('📤 返回配置ID:', config?.id);
    console.log('========== 创建完成 =========\n');
    
    res.status(201).json(config);
  } catch (error) {
    console.error('❌ 创建配置失败:', error.message);
    console.error('完整错误:', error);
    console.log('========== 创建失败 =========\n');
    
    res.status(400).json({ message: 'Invalid request', error: error.message });
  }
});

app.put('/api/configs/:id', (req, res) => {
  console.log('\n========== 更新 API 配置 =========');
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    console.log('📥 接收到PUT请求');
    console.log('📋 配置 ID:', req.params.id);
    const jsonData = req.body;  // ✅ 直接使用 req.body
    
    console.log('📋 配置数据:', JSON.stringify(jsonData, null, 2));
    console.log('🔄 调用 ApiConfigDAO.update()...');
    
    const config = ApiConfigDAO.update(req.params.id, jsonData);
    
    if (config) {
      console.log('✅ 配置更新成功');
      console.log('========== 更新完成 =========\n');
      res.json(config);
    } else {
      console.log('❌ 配置不存在');
      console.log('========== =========\n');
      res.status(404).json({ message: 'Config not found' });
    }
  } catch (error) {
    console.error('❌ 更新配置失败:', error.message);
    console.error('完整错误:', error);
    console.log('========== 更新失败 =========\n');
    
    res.status(400).json({ message: 'Invalid request', error: error.message });
  }
});

// 🔧 调试接口：查看数据库中所有的 api_type 值
app.get('/api/debug/config-types', (req, res) => {
  try {
    console.log('\n========== 数据库 API 类型统计 =========');
    const stmt = db.prepare(`
      SELECT DISTINCT api_type, COUNT(*) as count 
      FROM api_configs 
      GROUP BY api_type
    `);
    const apiTypes = stmt.all();
    
    console.log('各类型记录数:', apiTypes);
    console.log('=========================================\n');
    
    res.json({
      success: true,
      message: '数据库中的 API 类型',
      types: apiTypes
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

app.delete('/api/configs/:id', (req, res) => {
  console.log('\n========== 削除 API 配置 =========');
  try {
    console.log('📥 接收到DELETE请求');
    console.log('📋 配置 ID:', req.params.id);
    res.set('Content-Type', 'application/json; charset=utf-8');
    
    console.log('🔄 调用 ApiConfigDAO.delete()...');
    const success = ApiConfigDAO.delete(req.params.id);
    
    if (success) {
      console.log('✅ 配置削除成功');
      console.log('========== 削除完成 =========\n');
      res.json({ message: 'Config deleted successfully' });
    } else {
      console.log('❌ 配置不存在');
      console.log('========== =========\n');
      res.status(404).json({ message: 'Config not found' });
    }
  } catch (error) {
    console.error('❌ 削除配置失败:', error.message);
    console.error('完整错误:', error);
    console.log('========== 削除失败 =========\n');
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// 🆕 ComfyUI配置优化 - 获取可用工作流
app.get('/api/comfyui/workflows', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { apiType } = req.query;
    const workflows = apiType 
      ? ComfyUIConfigOptimizer.recommendWorkflows(apiType)
      : ComfyUIConfigOptimizer.getWorkflows();
    
    res.json({
      success: true,
      workflows: workflows,
      total: workflows.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// 🆕 ComfyUI配置优化 - 分析工作流
app.post('/api/comfyui/analyze-workflow', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const { workflowPath } = req.body;
    if (!workflowPath) {
      return res.status(400).json({
        success: false,
        message: '缺少workflowPath参数'
      });
    }
    
    const analysis = ComfyUIConfigOptimizer.analyzeWorkflow(workflowPath);
    const config = ComfyUIConfigOptimizer.generateSimplifiedConfig(workflowPath);
    const validation = ComfyUIConfigOptimizer.validateConfig(config);
    
    res.json({
      success: true,
      analysis: analysis,
      simplifiedConfig: config,
      validation: validation
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// 🆕 ComfyUI配置优化 - 获取UI Schema
app.get('/api/comfyui/schema', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const schema = ComfyUIConfigOptimizer.getComfyUISchema();
    
    // 加载可用的工作流
    const workflows = ComfyUIConfigOptimizer.getWorkflows();
    schema.sections[1].fields[0].options = workflows.map(w => ({
      label: w.name,
      value: w.file
    }));
    
    res.json({
      success: true,
      schema: schema
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ==================== API选择器相关API ====================
// 获取指定API类型的可用配置
app.get('/api/selector/configs/:apiType', (req, res) => {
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

// 获取指定配置的详细信息
app.get('/api/selector/config/:configId', (req, res) => {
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

// 获取指定API类型的默认配置
app.get('/api/selector/default/:apiType', (req, res) => {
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

// 获取完整的工作流配置（所有步骤的可用API选项）
app.get('/api/selector/workflow', (req, res) => {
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

// 获取厂商模型列表
app.get('/api/models/:vendor', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  
  try {
    const vendor = req.params.vendor;
    let models = [];
    
    // 根据厂商返回最新的模型列表 (2025年10月更新)
    switch(vendor.toLowerCase()) {
      case 'alibaba':
      case '阿里云':
        models = [
          // 文生图模型
          'wanx-v1',
          'wanx-xl',
          'wanx-2.0',
          'wan2.5-t2i-preview',
          'qwen-image-plus',
          // 图生图模型
          'wan2.5-i2i-preview',
          // 文生视频模型
          'video-generation-v1',
          'video-generation-v2',
          'wan2.5-t2v-preview',
          'wan2.2-s2v',
          'wan2.2-s2v-detect',
          // 图生视频模型
          'image-video-v1',
          'wan2.5-i2v-preview',
          'wan2.2-kf2v-flash',
          'wan2.2-animate-move',
          'wan2.2-animate-mix',
          // 文生文模型
          'qwen-turbo',
          'qwen-plus',
          'qwen-plus-2025-09-11',
          'qwen-max',
          'qwen-max-2025-01-25',
          'qwen-long',
          'qwen3-max',
          'qwen3-max-2025-09-23',
          'qwen3-max-preview',
          'qwen3-next-80b-a3b-thinking',
          'qwen3-next-80b-a3b-instruct',
          'qwen3-coder-plus-2025-09-23'
        ];
        break;
      case 'openai':
        models = [
          // 文生图模型
          'dall-e-2',
          'dall-e-3',
          // 文生文模型
          'gpt-3.5-turbo',
          'gpt-3.5-turbo-0125',
          'gpt-4',
          'gpt-4-turbo',
          'gpt-4o',
          'gpt-4o-2024-08-06',
          'gpt-4o-mini',
          'o1',
          'o1-mini',
          'o1-preview'
        ];
        break;
      case 'anthropic':
      case 'claude':
        models = [
          'claude-3-5-sonnet-20241022',
          'claude-3-5-sonnet-20240620',
          'claude-3-5-haiku-20241022',
          'claude-3-opus-20240229',
          'claude-3-sonnet-20240229',
          'claude-3-haiku-20240307'
        ];
        break;
      case 'deepseek':
        models = [
          'deepseek-chat',
          'deepseek-coder',
          'deepseek-reasoner'
        ];
        break;
      default:
        models = [];
    }
    
    res.json({
      success: true,
      vendor: vendor,
      models: models,
      count: models.length,
      updateTime: '2025-10-25'
    });
  } catch (error) {
    console.error('获取模型列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取模型列表失败',
      error: error.message
    });
  }
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/works.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'works.html'));
});

app.get('/work-detail.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'work-detail.html'));
});

app.get('/editor.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'editor.html'));
});

app.get('/api-config.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'api-config.html'));
});

app.get('/workflow-selector.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'workflow-selector.html'));
});

app.get('/websocket-test.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'websocket-test.html'));
});

// ==================== WebSocket功能状态API ====================
app.get('/api/websocket/status', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const wsMiddleware = require('./src/middleware/wsMiddleware').getWSMiddleware();
    const broadcaster = wsMiddleware.getBroadcaster();
    res.json({
      success: true,
      websocket: {
        enabled: true,
        comfyuiConnected: broadcaster.comfyuiWs && broadcaster.comfyuiWs.readyState === 1,
        clientsConnected: broadcaster.clientConnections.size > 0,
        connectedClients: broadcaster.clientConnections.size,
        activeTasks: Object.keys(broadcaster.getActiveTasks()).length
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// WebSocket 客户端 ID 端点（获取固定的 clientId）
app.get('/api/websocket/client-id', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');
  try {
    const wsMiddleware = require('./src/middleware/wsMiddleware').getWSMiddleware();
    const clientId = wsMiddleware.getFixedClientId();
    res.json({
      success: true,
      clientId: clientId,
      message: '获取固定的 WebSocket 客户端 ID（用于确保任务启动和 WebSocket 读取使用同一个 ID）'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ==================== 启动服务器 ====================
const http = require('http');
const { getWSMiddleware } = require('./src/middleware/wsMiddleware');

console.log(`✅ SQLite数据库已准备就绪`);
console.log(`✅ API配置表已初始化`);

const server = http.createServer(app);

// 初始化进度广播中间件（统一处理WebSocket）
const wsMiddleware = getWSMiddleware();
wsMiddleware.initialize(server);

server.listen(PORT, () => {
  const wsMiddleware = getWSMiddleware();
  const clientId = wsMiddleware.getFixedClientId();
  console.log(`\n✅ 服务器运行在端口 ${PORT}`);
  console.log(`📂 数据库文件: ${path.join(dataDir, 'novels.db')}`);
  console.log(`🌐 访问地址: http://localhost:${PORT}`);
  console.log(`🔌 WebSocket地址: ws://localhost:${PORT}/ws-progress`);
  console.log(`🆔 ComfyUI客户端ID: ${clientId}`);
  console.log('💾 使用 SQLite 轻量级数据库');
  console.log('\n🎬 功能模块：');
  console.log('  ✓ 小说管理 - /api/novels');
  console.log('  ✓ IP改编策略 - /api/novels/:novelId/adaptation');
  console.log('  ✓ ComfyUI集成 - /api/comfyui');
  console.log('  ✓ 工作流管理 - /api/workflows');
});

module.exports = app;