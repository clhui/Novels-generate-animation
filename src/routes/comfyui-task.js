/**
 * ComfyUI 任务相关路由
 */

const express = require('express');
const router = express.Router();
const { ComfyUITaskService } = require('../utils/comfyuiTaskService');
const { CustomWorkflowDAO } = require('../db/customWorkflowDAO');

/**
 * POST /api/comfyui/task/submit
 * 提交 ComfyUI 任务
 */
router.post('/task/submit', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const { workflowId, scenarioType, params } = req.body;

    console.log('\n========== 提交 ComfyUI 任务 =========');
    console.log('工作流ID:', workflowId);
    console.log('场景类型:', scenarioType);

    // 获取工作流配置
    let workflow = null;
    
    if (workflowId) {
      workflow = CustomWorkflowDAO.findById(workflowId);
    }
    
    // 如果没有指定工作流或找不到，尝试查找匹配的工作流
    if (!workflow && scenarioType) {
      console.log(`⚠️  未指定工作流，正在查找 ${scenarioType} 类型的工作流...`);
      const allWorkflows = CustomWorkflowDAO.findAll();
      workflow = allWorkflows.find(w => w.scenarioType === scenarioType);
      
      if (workflow) {
        console.log(`✅ 找到匹配的工作流: ${workflow.name} (${workflow.id})`);
      }
    }
    
    if (!workflow) {
      return res.status(404).json({
        success: false,
        message: `工作流不存在${scenarioType ? `，也没有找到 ${scenarioType} 类型的工作流` : ''}。请先在工作流管理页面创建工作流。`
      });
    }

    // 获取 ComfyUI 配置
    const { ApiConfigDAO } = require('../db/apiConfig');
    const comfyuiConfig = ApiConfigDAO.findAll().find(c => c.modelType === 'ComfyUI');
    if (!comfyuiConfig) {
      return res.status(404).json({
        success: false,
        message: '未配置 ComfyUI 服务器'
      });
    }

    // 执行任务
    const workflowContent = typeof workflow.content === 'string' 
      ? JSON.parse(workflow.content) 
      : workflow.content;
      
    const result = await ComfyUITaskService.executeTask({
      comfyuiUrl: comfyuiConfig.endpoint,
      scenarioType: workflow.scenarioType,
      nodeMapping: workflow.nodeMapping,
      workflowTemplate: workflowContent,
      params: params
    });

    // 提取输出文件
    const outputs = ComfyUITaskService.extractOutputFiles(result.outputs, workflow.scenarioType);

    // 为输出文件添加 ComfyUI URL
    console.log('\n🔄 正在为输出文件添加 URL...');
    const outputsWithUrls = addComfyUIUrlsToOutputs(outputs, comfyuiConfig.endpoint);
    console.log('✅ URL 添加完成');

    // 自动下载文件到本地
    const downloadDir = `./downloads/comfyui/${Date.now()}`;
    let localFiles = null;
    
    try {
      const downloadResult = await ComfyUITaskService.downloadFilesToLocal(
        comfyuiConfig.endpoint,
        outputs,
        downloadDir
      );
      
      if (downloadResult.success) {
        localFiles = downloadResult;
        console.log(`\n✅ 文件已下载到本地: ${downloadDir}`);
      } else {
        console.warn(`⚠️ 部分文件下载失败，继续返回结果`);
        localFiles = downloadResult;
      }
    } catch (downloadError) {
      console.warn(`⚠️ 文件下载失败，但任务已完成: ${downloadError.message}`);
    }

    res.json({
      success: true,
      message: '任务提交成功',
      taskId: result.taskId,
      outputs: outputsWithUrls,  // 使用添加了 URL 的输出
      localFiles: localFiles,  // 新增：本地文件信息
      rawData: result
    });
  } catch (error) {
    console.error('❌ 提交任务失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/comfyui/task/progress/:taskId
 * 获取 ComfyUI 任务执行进度
 */
router.get('/task/progress/:taskId', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const { taskId } = req.params;
    const { comfyuiUrl } = req.query;

    if (!comfyuiUrl) {
      return res.status(400).json({
        success: false,
        message: '缺少 comfyuiUrl 参数'
      });
    }

    console.log(`\n========== 获取任务进度 =========`);
    console.log('任务ID:', taskId);
    console.log('ComfyUI 端点:', comfyuiUrl);

    // 获取任务进度
    const progress = await ComfyUITaskService.getTaskProgress(comfyuiUrl, taskId);

    res.json({
      success: true,
      message: '任务进度查询成功',
      data: progress
    });
  } catch (error) {
    console.error('❌ 获取任务进度失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/comfyui/task/result/:taskId
 * 查询任务执行结果
 */
router.get('/task/result/:taskId', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const { taskId } = req.params;
    const { comfyuiUrl, scenarioType } = req.query;

    if (!comfyuiUrl) {
      return res.status(400).json({
        success: false,
        message: '缺少 comfyuiUrl 参数'
      });
    }

    console.log(`\n========== 查询任务结果 =========`);
    console.log('任务ID:', taskId);
    console.log('ComfyUI 端点:', comfyuiUrl);

    // 查询任务结果
    const result = await ComfyUITaskService.queryTaskResult(comfyuiUrl, taskId, 10000);

    // 提取输出文件
    const outputs = ComfyUITaskService.extractOutputFiles(result.outputs, scenarioType);

    // 为输出文件添加 ComfyUI URL
    console.log('\n🔄 正在为输出文件添加 URL...');
    const outputsWithUrls = addComfyUIUrlsToOutputs(outputs, comfyuiUrl);
    console.log('✅ URL 添加完成');

    // 自动下载文件到本地
    const downloadDir = `./downloads/comfyui/${taskId}`;
    let localFiles = null;
    
    try {
      const downloadResult = await ComfyUITaskService.downloadFilesToLocal(
        comfyuiUrl,
        outputs,
        downloadDir
      );
      
      if (downloadResult.success) {
        localFiles = downloadResult;
        console.log(`\n✅ 文件已下载到本地: ${downloadDir}`);
      } else {
        console.warn(`⚠️ 部分文件下载失败，继续返回结果`);
        localFiles = downloadResult;
      }
    } catch (downloadError) {
      console.warn(`⚠️ 文件下载失败，但结果已查询: ${downloadError.message}`);
    }

    res.json({
      success: true,
      message: '任务执行完成',
      taskId: result.taskId,
      outputs: outputsWithUrls,  // 使用添加了 URL 的输出
      localFiles: localFiles,  // 新增：本地文件信息
      rawData: result
    });
  } catch (error) {
    console.error('❌ 查询任务失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/comfyui/task/download
 * 下载 ComfyUI 生成的文件到本地
 */
router.post('/task/download', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const { comfyuiUrl, files, outputDir } = req.body;

    if (!comfyuiUrl) {
      return res.status(400).json({
        success: false,
        message: '缺少 comfyuiUrl 参数'
      });
    }

    if (!files || Object.keys(files).length === 0) {
      return res.status(400).json({
        success: false,
        message: '缺少 files 参数'
      });
    }

    console.log(`\n========== 下载 ComfyUI 文件 =========`);
    console.log('ComfyUI 端点:', comfyuiUrl);
    console.log('文件数量:', Object.keys(files).length);

    // 调用下载方法
    const downloadResult = await ComfyUITaskService.downloadFilesToLocal(
      comfyuiUrl,
      files,
      outputDir
    );

    console.log(`\n========== 下载完成 =========\n`);

    res.json(downloadResult);
  } catch (error) {
    console.error('❌ 下载文件失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/comfyui/scenario/params/:scenarioType
 * 获取场景的参数模板
 */
router.get('/scenario/params/:scenarioType', (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const { scenarioType } = req.params;

    const params = ComfyUITaskService.getScenarioParams(scenarioType);

    res.json({
      success: true,
      scenarioType,
      params
    });
  } catch (error) {
    console.error('❌ 获取参数失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * POST /api/comfyui/task/validate
 * 验证 ComfyUI 工作流配置并测试任务提交
 */
router.post('/task/validate', async (req, res) => {
  res.set('Content-Type', 'application/json; charset=utf-8');

  try {
    const { workflowId, scenarioType } = req.body;

    console.log('\n========== 验证 ComfyUI 工作流 =========');
    console.log('工作流ID:', workflowId);

    // 获取工作流配置
    const workflow = CustomWorkflowDAO.findById(workflowId);
    if (!workflow) {
      return res.status(404).json({
        success: false,
        message: '工作流不存在'
      });
    }

    // 验证工作流内容
    let workflowContent;
    try {
      workflowContent = typeof workflow.content === 'string'
        ? JSON.parse(workflow.content)
        : workflow.content;
    } catch (parseError) {
      return res.status(400).json({
        success: false,
        message: '工作流 JSON 格式错误'
      });
    }

    // 验证节点映射
    if (!workflow.nodeMapping || Object.keys(workflow.nodeMapping).length === 0) {
      return res.status(400).json({
        success: false,
        message: '工作流未配置节点映射'
      });
    }

    // 获取参数模板
    const params = ComfyUITaskService.getScenarioParams(workflow.scenarioType);

    // 验证必填参数映射是否完整
    const requiredParams = params.filter(p => p.required).map(p => p.name);
    const mappedParams = Object.keys(workflow.nodeMapping);
    const missingParams = requiredParams.filter(p => !mappedParams.includes(p));

    if (missingParams.length > 0) {
      return res.status(400).json({
        success: false,
        message: `缺少必填参数映射: ${missingParams.join(', ')}`
      });
    }

    res.json({
      success: true,
      message: '工作流配置验证通过',
      workflow: {
        id: workflow.id,
        name: workflow.name,
        scenarioType: workflow.scenarioType,
        nodeCount: workflow.nodeCount,
        nodeMapping: workflow.nodeMapping,
        params: params
      }
    });
  } catch (error) {
    console.error('❌ 验证工作流失败:', error.message);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * 辅助函数：为流出文件添加 ComfyUI 完整 URL
 * @param {Object} outputs - 从 extractOutputFiles 返回的流出对象
 * @param {string} comfyuiUrl - ComfyUI 服务地址
 * @returns {Object} 添加了 URL 的流出对象
 */
function addComfyUIUrlsToOutputs(outputs, comfyuiUrl) {
  const result = { ...outputs };
  console.log('\n========== ComfyUI URL 转换开始 =========');
  console.log('端点:', comfyuiUrl);
  
  // 为每个图片添加 URL
  if (result.images && result.images.length > 0) {
    console.log(`\n🖼️  处理 ${result.images.length} 张图片...`);
    result.images = result.images.map((img, index) => {
      // 构建完整 URL，包括 subfolder
      let filename = img.filename;
      if (img.subfolder) {
        filename = `${img.subfolder}/${img.filename}`;
      }
      const url = `${comfyuiUrl}/api/view?filename=${filename}&type=output`;
      console.log(`  [✅ ${index + 1}] ${img.filename}`);
      console.log(`       URL: ${url}`);
      return {
        ...img,
        url: url  // 添加完整 URL
      };
    });
  }
  
  // 为每个视频添加 URL
  if (result.videos && result.videos.length > 0) {
    console.log(`\n🎬 处理 ${result.videos.length} 个视频...`);
    result.videos = result.videos.map((video, index) => {
      // 构建完整 URL，包括 subfolder
      let filename = video.filename;
      if (video.subfolder) {
        filename = `${video.subfolder}/${video.filename}`;
      }
      const url = `${comfyuiUrl}/api/view?filename=${filename}&type=output`;
      console.log(`  [✅ ${index + 1}] ${video.filename}`);
      console.log(`       URL: ${url}`);
      return {
        ...video,
        url: url  // 添加完整 URL
      };
    });
  }
  
  // 为每个音频添加 URL
  if (result.audios && result.audios.length > 0) {
    console.log(`\n🎵 处理 ${result.audios.length} 个音频...`);
    result.audios = result.audios.map((audio, index) => {
      // 构建完整 URL，包括 subfolder
      let filename = audio.filename;
      if (audio.subfolder) {
        filename = `${audio.subfolder}/${audio.filename}`;
      }
      const url = `${comfyuiUrl}/api/view?filename=${filename}&type=output`;
      console.log(`  [✅ ${index + 1}] ${audio.filename}`);
      console.log(`       URL: ${url}`);
      return {
        ...audio,
        url: url  // 添加完整 URL
      };
    });
  }
  
  console.log('\n========== URL 转换完成 =========\n');
  return result;
}

module.exports = router;
