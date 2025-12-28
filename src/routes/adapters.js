const express = require('express');
const router = express.Router();
const axios = require('axios');
const AdapterFactory = require('../utils/adapters/AdapterFactory');
const { ComfyUITaskService } = require('../utils/comfyuiTaskService');
const fs = require('fs');
const path = require('path');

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
      
      // 对于 ComfyUI，需要添加 URL 到 outputs 中的文件
      let enrichedData = result.data;
      if (modelType === 'comfyui' && enrichedData.outputs) {
        console.log('🔄 检测到 ComfyUI 验证结果，正在添加 URL...');
        enrichedData.outputs = addComfyUIUrlsToOutputs(enrichedData.outputs, endpoint);
        console.log('✅ URL 添加完成');
      }
      
      // 准备返回数据
      let responseData = {
        data: enrichedData,
        modelType: modelType
      };
      
      // 如果验证结果中有文件 URL（图片、音频），自动下载到本地
      let localFiles = null;
      try {
        const filesToDownload = extractFilesToDownload(result.data);
        
        if (filesToDownload && filesToDownload.length > 0) {
          console.log(`🔄 检测到 ${filesToDownload.length} 个文件，开始下载...`);
          
          const downloadDir = `./downloads/validation/${Date.now()}`;
          // 创建目录
          if (!fs.existsSync(downloadDir)) {
            fs.mkdirSync(downloadDir, { recursive: true });
          }
          
          localFiles = {
            downloadDir: downloadDir,
            files: []
          };
          
          // 下载每个文件
          for (const fileInfo of filesToDownload) {
            try {
              const response = await axios.get(fileInfo.url, {
                responseType: 'arraybuffer',
                timeout: 30000
              });
              
              const fileName = path.basename(fileInfo.url.split('?')[0]) || `file_${Date.now()}.bin`;
              const localPath = path.join(downloadDir, fileName);
              fs.writeFileSync(localPath, response.data);
              
              // 生成访问路径（相对路径或绝对路径）
              const accessiblePath = `/api/files/${path.relative('.', localPath).replace(/\\/g, '/')}`;
              
              localFiles.files.push({
                type: fileInfo.type,
                originalUrl: fileInfo.url,
                localPath: localPath,
                accessiblePath: accessiblePath,
                fileName: fileName
              });
              
              console.log(`  ✅ 已下载 ${fileInfo.type}: ${fileName}`);
            } catch (downloadError) {
              console.error(`  ⚠️ 下载失败: ${fileInfo.url}`, downloadError.message);
            }
          }
          
          responseData.localFiles = localFiles;
        }
      } catch (extractError) {
        console.warn('⚠️ 处理文件下载时出错:', extractError.message);
      }
      
      console.log('========== 验证完成 =========\n');

      return res.json({
        success: true,
        message: '配置验证成功',
        ...responseData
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

    console.log('API 请求对象:', {
      method: apiRequest.method,
      url: apiRequest.url,
      hasHeaders: !!apiRequest.headers,
      hasData: !!apiRequest.data
    });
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

/**
 * 为 ComfyUI 输出的文件添加完整 URL
 */
function addComfyUIUrlsToOutputs(outputs, endpoint) {
  const result = { ...outputs };
  console.log('\n========== ComfyUI URL 转换开始 =========');
  console.log('端点:', endpoint);
  
  // 为每个图片添加 URL
  if (result.images && result.images.length > 0) {
    console.log(`\n🖼️  处理 ${result.images.length} 张图片...`);
    result.images = result.images.map((img, index) => {
      // 构建完整 URL，包括 subfolder
      let filename = img.filename;
      if (img.subfolder) {
        filename = `${img.subfolder}/${img.filename}`;
      }
      const url = `${endpoint}/api/view?filename=${filename}&type=output`;
      console.log(`  [${index + 1}] ${img.filename}`);
      console.log(`      URL: ${url}`);
      return {
        ...img,
        url: url  // 添加完整 URL
      };
    });
  }
  
  // 视频处理
  if (result.videos && result.videos.length > 0) {
    console.log(`\n🎬 处理 ${result.videos.length} 个视频...`);
    result.videos = result.videos.map((video, index) => {
      let filename = video.filename;
      if (video.subfolder) {
        filename = `${video.subfolder}/${video.filename}`;
      }
      const url = `${endpoint}/api/view?filename=${filename}&type=output`;
      console.log(`  [${index + 1}] ${video.filename}`);
      console.log(`      URL: ${url}`);
      return {
        ...video,
        url: url  // 添加完整 URL
      };
    });
  }
  
  // 音频处理
  if (result.audios && result.audios.length > 0) {
    console.log(`\n🎵 处理 ${result.audios.length} 个音频...`);
    result.audios = result.audios.map((audio, index) => {
      let filename = audio.filename;
      if (audio.subfolder) {
        filename = `${audio.subfolder}/${audio.filename}`;
      }
      const url = `${endpoint}/api/view?filename=${filename}&type=output`;
      console.log(`  [${index + 1}] ${audio.filename}`);
      console.log(`      URL: ${url}`);
      return {
        ...audio,
        url: url  // 添加完整 URL
      };
    });
  }
  
  console.log('\n========== URL 转换完成 =========\n');
  return result;
}

/**
 * 辅助函数：从 API 响应中提取文件 URL
 * @param {Object} data - API 响应数据
 * @returns {Array} 文件信息数组
 */
function extractFilesToDownload(data) {
  
  if (!data || typeof data !== 'object') {
    return files;
  }
  
  // 转为 JSON 字符串以便使用正则表达式不繁琐地找到 URL
  const dataStr = JSON.stringify(data);
  
  // 匹配不同类型的 URL
  const urlPatterns = [
    // 图片 URL
    {
      regex: /(https?:\/\/[^\s"']+\.(?:jpg|jpeg|png|gif|webp|bmp)(?:\?[^\s"']*)?)/gi,
      type: 'image'
    },
    // 音频 URL
    {
      regex: /(https?:\/\/[^\s"']+\.(?:mp3|wav|ogg|m4a|aac|flac)(?:\?[^\s"']*)?)/gi,
      type: 'audio'
    },
    // 视频 URL
    {
      regex: /(https?:\/\/[^\s"']+\.(?:mp4|avi|mov|mkv|webm|flv|m3u8)(?:\?[^\s"']*)?)/gi,
      type: 'video'
    }
  ];
  
  // 提取所有匹配的 URL
  for (const pattern of urlPatterns) {
    let match;
    while ((match = pattern.regex.exec(dataStr)) !== null) {
      const url = match[1];
      // 自动下载的什么文件类型（什么什么）
      files.push({
        url: url,
        type: pattern.type
      });
    }
  }
  
  // 去重：一个 URL 可能被多个模式匹配
  const uniqueFiles = [];
  const seenUrls = new Set();
  
  for (const file of files) {
    if (!seenUrls.has(file.url)) {
      seenUrls.add(file.url);
      uniqueFiles.push(file);
    }
  }
  
  return uniqueFiles;
}

module.exports = router;
