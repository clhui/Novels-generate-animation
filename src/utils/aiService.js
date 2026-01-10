const { ApiConfigDAO } = require('../db/apiConfig');
const axios = require('axios');

/**
 * AI服务调用封装
 * 用于调用各种AI API进行内容润色和生成
 */
class AIService {
  // API类型规范化
  static normalizeApiType(apiType) {
    return apiType || 'text2text';
  }

  /**
   * 通用 AI 调用方法
   * 支持任意的 systemPrompt 和自定义不同的 AI 任务
   */
  static async callAI(content, options = {}) {
    try {
      console.log('📄 callAI 调用参数:', {
        content: content.substring(0, 50) + '...',
        apiType: options.apiType,
        apiId: options.apiId
      });

      let config;
      const { apiType = 'text2text', apiId = null, systemPrompt, temperature = 0.7, max_tokens = 2000 } = options;
      
      if (apiId) {
        config = ApiConfigDAO.findById(apiId);
        if (!config || !config.enabled) {
          throw new Error('❌ 指定的API配置不存在或已禁用');
        }
      } else {
        const configs = ApiConfigDAO.findByApiType(apiType);
        const enabledConfigs = configs.filter(c => c.enabled);
        if (enabledConfigs.length === 0) {
          throw new Error(`❌ 未找到可用的 ${apiType} 配置`);
        }
        config = enabledConfigs[0];
      }
      
      console.log('使用的API配置:', config.name);
      
      // 根据 API 类型调用对应的方法
      switch (config.modelType.toLowerCase()) {
        case 'deepseek':
          return await this.callAIWithDeepSeek(content, config, {
            systemPrompt,
            temperature,
            max_tokens
          });
        case 'openai':
        case 'gpt':
          return await this.callAIWithOpenAI(content, config, {
            systemPrompt,
            temperature,
            max_tokens
          });
        case 'alibaba':
        case 'aliyun':
          return await this.callAIWithAlibaba(content, config, {
            systemPrompt,
            temperature,
            max_tokens
          });
        case 'anthropic':
        case 'claude':
          return await this.callAIWithAnthropic(content, config, {
            systemPrompt,
            temperature,
            max_tokens
          });
        default:
          throw new Error(`❌ 不支持的模型类型: ${config.modelType}`);
      }
    } catch (error) {
      console.error('❌ AI调用失败:', error.message);
      throw error;
    }
  }

  /**
   * 使用 DeepSeek 调用 AI
   */
  static async callAIWithDeepSeek(content, config, options = {}) {
    const { systemPrompt, temperature = 0.7, max_tokens = 2000 } = options;
    
    try {
      console.log('🤖 调用 DeepSeek API...');
      
      // 处理 endpoint：如果已经包含 /chat/completions，则直接使用
      let apiUrl = config.endpoint;
      if (!apiUrl.endsWith('/chat/completions')) {
        apiUrl = `${apiUrl}/chat/completions`;
      }
      
      const response = await axios.post(apiUrl, {
        model: config.modelName || 'deepseek-chat',
        messages: [
          ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
          { role: 'user', content: content }
        ],
        temperature: temperature,
        max_tokens: max_tokens
      }, {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 90000  // 90秒超时
      });
      
      if (response.data?.choices?.[0]?.message?.content) {
        return response.data.choices[0].message.content;
      } else {
        throw new Error('DeepSeek API返回格式异常');
      }
    } catch (error) {
      console.error('❌ DeepSeek 调用失败:', error.message);
      throw error;
    }
  }

  /**
   * 使用 OpenAI 调用 AI
   */
  static async callAIWithOpenAI(content, config, options = {}) {
    const { systemPrompt, temperature = 0.7, max_tokens = 2000 } = options;
    
    try {
      console.log('🔐 调用 OpenAI API...');
      
      const response = await axios.post(config.endpoint || 'https://api.openai.com/v1/chat/completions', {
        model: config.modelName || 'gpt-3.5-turbo',
        messages: [
          ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
          { role: 'user', content: content }
        ],
        temperature: temperature,
        max_tokens: max_tokens
      }, {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      });
      
      if (response.data?.choices?.[0]?.message?.content) {
        return response.data.choices[0].message.content;
      } else {
        throw new Error('OpenAI API返回格式异常');
      }
    } catch (error) {
      console.error('❌ OpenAI 调用失败:', error.message);
      throw error;
    }
  }

  /**
   * 使用阿里云调用 AI
   */
  static async callAIWithAlibaba(content, config, options = {}) {
    const { systemPrompt, temperature = 0.7, max_tokens = 2000 } = options;
    
    try {
      console.log('✅ 调用阿里云 API...');
      
      const response = await axios.post(config.endpoint, {
        model: config.modelName || 'qwen-turbo',
        input: {
          messages: [
            ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
            { role: 'user', content: content }
          ]
        },
        parameters: {
          temperature: temperature
        }
      }, {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      });
      
      if (response.data?.output?.text) {
        return response.data.output.text;
      } else {
        throw new Error('阿里云 API返回格式异常');
      }
    } catch (error) {
      console.error('❌ 阿里云调用失败:', error.message);
      throw error;
    }
  }

  /**
   * 使用 Anthropic 调用 AI
   */
  static async callAIWithAnthropic(content, config, options = {}) {
    const { systemPrompt, temperature = 0.7, max_tokens = 2000 } = options;
    
    try {
      console.log('🦉 调用 Anthropic API...');
      
      const response = await axios.post(config.endpoint || 'https://api.anthropic.com/v1/messages', {
        model: config.modelName || 'claude-3-opus-20240229',
        max_tokens: max_tokens,
        system: systemPrompt || '你是一个更助的世界笛',
        messages: [
          { role: 'user', content: content }
        ]
      }, {
        headers: {
          'x-api-key': config.apiKey,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json'
        },
        timeout: 30000
      });
      
      if (response.data?.content?.[0]?.text) {
        return response.data.content[0].text;
      } else {
        throw new Error('Anthropic API返回格式异常');
      }
    } catch (error) {
      console.error('❌ Anthropic 调用失败:', error.message);
      throw error;
    }
  }
  static async polishContent(content, options = {}) {
    try {
      console.log('🔧 polishContent 调用参数:', { content: content.substring(0, 50) + '...', options });
      let config;
      if (typeof options === 'string') {
        const apiType = this.normalizeApiType(options);
        const configs = ApiConfigDAO.findByApiType(apiType || 'text2text');
        const enabledConfigs = configs.filter(c => c.enabled);
        if (enabledConfigs.length > 0) {
          config = enabledConfigs[0];
        }
      } else {
        const { apiType = 'text2text', apiId = null } = options;
        if (apiId) {
          config = ApiConfigDAO.findById(apiId);
          console.log('🔍 根据ID查找配置:', apiId, '结果:', JSON.stringify(config, null, 2));
          if (!config || !config.enabled) {
            throw new Error('❌ 指定的API配置不存在或已禁用');
          }
        } else {
          const configs = ApiConfigDAO.findByApiType(apiType);
          const enabledConfigs = configs.filter(c => c.enabled);
          if (enabledConfigs.length > 0) {
            config = enabledConfigs[0];
          }
        }
      }
      
      if (!config) {
        throw new Error('❌ 未找到可用的AI文本处理服务配置');
      }

      console.log('使用的API配置:', config.name);
      console.log('模型类型:', config.modelType);  // 使用 modelType 而不是 model_type
      console.log('完整配置:', JSON.stringify(config, null, 2));
      
      // 根据模型类型调用不同的润色方法
      switch (config.modelType) {  // 使用 modelType
        case '阿里云':
        case '阿里':
        case 'alibaba':
        case 'aliyun':
          console.log('📝 调用阿里云润色方法');
          return await this.polishContentWithAlibaba(content, config, options);
        case 'OpenAI':
        case 'openai':
        case 'gpt':
          console.log('📝 调用OpenAI润色方法');
          return await this.polishContentWithOpenAI(content, config, options);
        case 'Anthropic':
        case 'anthropic':
        case 'claude':
          console.log('📝 调用Anthropic润色方法');
          return await this.polishContentWithAnthropic(content, config, options);
        case 'DeepSeek':
        case 'deepseek':
        case 'Deepseek':
        case 'deepseekai':
          console.log('📝 调用DeepSeek润色方法');
          return await this.polishContentWithDeepSeek(content, config, options);
        default:
          throw new Error(`❌ 不支持的模型类型: ${config.modelType}`);
      }
      
    } catch (error) {
      console.error('❌ AI润色失败:', error.message);
      throw error;
    }
  }

  // 使用阿里云进行内容润色
  static async polishContentWithAlibaba(content, config, options = {}) {
    const axios = require('axios');
    
    // 构建润色提示词
    const requirement = options.requirement || '在保留原有意境与情感的基础上，使語言更流畅、节奏更优美、意象更凝笧';
    const temperature = options.temperature || 0.7;
    
    const prompt = `请对以下文本进行润色:

${content}

润色要求:${requirement}`;
    
    try {
      console.log('📝 调用阿里云API进行润色...');
      
      const response = await axios.post(config.endpoint, {
        model: config.modelName || 'qwen-turbo',
        input: {
          messages: [
            {
              role: 'system',
              content: '你是一个专业的文本润色专家，擅長提升文本的文学性和表达效果。'
            },
            {
              role: 'user',
              content: prompt
            }
          ]
        },
        parameters: {
          temperature: temperature,
          seed: 12345
        }
      }, {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        timeout: 30000
      });
      
      if (response.data?.output?.text) {
        return response.data.output.text;
      } else {
        throw new Error('阿里云API返回格式异常');
      }
    } catch (error) {
      console.error('❌ 阿里云润色失败:', error.message);
      throw error;
    }
  }

  // 使用OpenAI进行内容润色
  static async polishContentWithOpenAI(content, config, options = {}) {
    const axios = require('axios');
    
    // 构建润色提示词
    const requirement = options.requirement || '在保留原有意境与情感的基础上，使语言更流畅、节奏更优美、意象更凝练';
    const temperature = options.temperature || 0.7;
    
    const prompt = `请对以下文本进行润色：

${content}

润色要求：${requirement}`;
    
    try {
      console.log('📝 调用OpenAI API进行润色...');
      
      const response = await axios.post(config.endpoint || 'https://api.openai.com/v1/chat/completions', {
        model: config.modelName || 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: '你是一个专业的文本润色专家，擅長提升文本的文学性和表达效果。'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: temperature,
        max_tokens: 2000
      }, {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      });
      
      if (response.data?.choices?.[0]?.message?.content) {
        return response.data.choices[0].message.content;
      } else {
        throw new Error('OpenAI API返回格式异常');
      }
    } catch (error) {
      console.error('❌ OpenAI润色失败:', error.message);
      throw error;
    }
  }

  // 使用Anthropic进行内容润色
  static async polishContentWithAnthropic(content, config, options = {}) {
    const axios = require('axios');
    
    // 构建润色提示词
    const requirement = options.requirement || '在保留原有意境与情感的基础上，使语言更流畅、节奏更优美、意象更凝练';
    const temperature = options.temperature || 0.7;
    
    const prompt = `请对以下文本进行润色：

${content}

润色要求：${requirement}`;
    
    try {
      console.log('📝 调用Anthropic API进行润色...');
      
      const response = await axios.post('https://api.anthropic.com/v1/messages', {
        model: config.modelName || 'claude-3-sonnet-20240229',
        max_tokens: 2000,
        temperature: temperature,
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ]
      }, {
        headers: {
          'x-api-key': config.apiKey,
          'Content-Type': 'application/json',
          'anthropic-version': '2023-06-01'
        },
        timeout: 30000
      });
      
      if (response.data?.content?.[0]?.text) {
        return response.data.content[0].text;
      } else {
        throw new Error('Anthropic API返回格式异常');
      }
    } catch (error) {
      console.error('❌ Anthropic润色失败:', error.message);
      throw error;
    }
  }

  // 使用DeepSeek进行内容润色
  static async polishContentWithDeepSeek(content, config, options = {}) {
    const axios = require('axios');
    
    // 💡 支持新的分开模式：novelContent + systemPrompt
    const novelContent = options.novelContent || content;
    const systemPrompt = options.systemPrompt || '请分析以下小说内容';
    const temperature = options.temperature || 0.7;
    const max_tokens = options.max_tokens || 3000;
    
    // 🔧 兼容旧的润色模式
    const requirement = options.requirement;
    
    let messages;
    
    if (requirement) {
      // 旧模式：润色
      const prompt = `请对以下文本进行润色：

${content}

润色要求：${requirement}`;
      
      messages = [
        {
          role: 'system',
          content: '你是一个专业的文本润色专家，擅长提升文本的文学性和表达效果。'
        },
        {
          role: 'user',
          content: prompt
        }
      ];
    } else {
      // 🆕 新模式：分析（系统提示词 + 小说内容分开）
      messages = [
        {
          role: 'system',
          content: systemPrompt  // 系统提示词：告诉AI如何分析
        },
        {
          role: 'user',
          content: novelContent  // 用户内容：小说文本
        }
      ];
    }
    
    try {
      console.log('📝 调用DeepSeek API...');
      console.log('  模型:', config.modelName || 'deepseek-chat');
      console.log('  Temperature:', temperature);
      console.log('  Max Tokens:', max_tokens);
      console.log('  消息数量:', messages.length);
      
      const response = await axios.post(config.endpoint || 'https://api.deepseek.com/v1/chat/completions', {
        model: config.modelName || 'deepseek-chat',
        messages: messages,
        temperature: temperature,
        max_tokens: max_tokens
      }, {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000  // 分析可能需要更长时间
      });
      
      if (response.data?.choices?.[0]?.message?.content) {
        const result = response.data.choices[0].message.content;
        console.log('✅ DeepSeek 返回结果长度:', result.length);
        return result;
      } else {
        throw new Error('DeepSeek API返回格式异常');
      }
    } catch (error) {
      console.error('❌ DeepSeek调用失败:', error.message);
      if (error.response) {
        console.error('  响应状态:', error.response.status);
        console.error('  响应数据:', JSON.stringify(error.response.data, null, 2));
      }
      throw error;
    }
  }

  /**
   * 生成图片
   */
  static async generateImageFromPrompt(prompt, options = {}) {
    try {
      console.log('🖼️ 生成图片:', prompt.substring(0, 50));
      
      const { ApiConfigDAO } = require('../db/apiConfig');
      
      // 获取指定的API配置
      let config = null;
      if (options.configId) {
        config = ApiConfigDAO.findById(options.configId);
      }
      
      if (!config || !config.enabled) {
        throw new Error('❌ 未找到可用的文生图API配置，请先配置文生图API');
      }
      
      console.log(`✅ 使用配置: ${config.name} (${config.modelType} - ${config.modelName})`);
      
      // 根据模型类型调用不同的方法
      switch (config.modelType) {
        case '阿里云':
        case '阿里':
        case 'alibaba':
        case 'aliyun':
          console.log('🎨 调用阿里云文生图方法');
          return await this.generateImageWithAlibaba(prompt, config, options);
        case 'OpenAI':
        case 'openai':
          console.log('🎨 调用OpenAI文生图方法');
          return await this.generateImageWithOpenAI(prompt, config, options);
        case 'ComfyUI':
        case 'comfyui':
          console.log('🎨 调用ComfyUI文生图方法');
          return await this.generateImageWithComfyUI(prompt, config, options);
        default:
          throw new Error(`❌ 不支持的文生图模型类型: ${config.modelType}`);
      }
      
    } catch (error) {
      console.error('❌ 文生图失败:', error.message);
      throw error;
    }
  }
  
  // 使用阿里云进行图片生成（文生图）- 异步轮询
  static async generateImageWithAlibaba(text, config, options = {}) {
    const axios = require('axios');
    
    try {
      console.log('📝 调用阿里云文生图API进行图片生成...');
      
      const modelName = config.modelName || 'wan2.5-t2i-preview';
      
      // 第1步：创建异步任务
      console.log(`⏳ 第1步：创建异步任务...`);
      console.log(`📤 发送请求到: ${config.endpoint}`);
      console.log(`📤 使用模型: ${modelName}`);
      console.log(`📤 提示词长度: ${text.length} 字符`);
      
      const submitResponse = await axios.post(config.endpoint, {
        model: modelName,
        input: {
          prompt: text
        },
        parameters: {
          size: options.size || '1024*1024',
          n: 1
        }
      }, {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
          'X-DashScope-Async': 'enable'  // ⚠️ 必须设置这个头
        },
        timeout: 30000
      });
      
      const taskId = submitResponse.data?.output?.task_id;
      if (!taskId) {
        throw new Error('未能从API获取任务ID');
      }
      
      console.log(`✅ 任务创建成功: ${taskId}`);
      
      // 第2步：轮询查询结果
      console.log(`⏳ 第2步：轮询查询任务结果...`);
      const maxAttempts = 60;
      // 🔧 修复：查询端点应该是 /api/v1/tasks/{taskId}，不是在image-synthesis路径下
      const queryEndpoint = 'https://dashscope.aliyuncs.com/api/v1/tasks/' + taskId;
      
      for (let i = 0; i < maxAttempts; i++) {
        if (i > 0) {
          console.log(`📋 第 ${i} 次查询任务状态...`);
          await new Promise(resolve => setTimeout(resolve, 10000)); // 等待10秒
        } else {
          console.log(`📋 第 1 次查询任务状态...`);
        }
        
        const queryResponse = await axios.post(queryEndpoint, {
          model: config.modelName || 'wan2.5-t2i-preview'
        }, {
          headers: {
            'Authorization': `Bearer ${config.apiKey}`
          },
          timeout: 10000
        });
        
        const taskStatus = queryResponse.data?.output?.task_status;
        console.log(`   任务状态: ${taskStatus}`);
        
        if (taskStatus === 'SUCCEEDED') {
          // 任务完成，获取图片URL
          console.log(`✅ 任务已完成，查询响应:`, JSON.stringify(queryResponse.data, null, 2));
          const imageUrl = queryResponse.data?.output?.results?.[0]?.url;
          if (!imageUrl) {
            throw new Error('任务完成但未能获取图片URL');
          }
          
          console.log(`✅ 文生图任务完成，获取到图片`);
          console.log(`📥 从URL下载图片: ${imageUrl}`);
          
          // 第3步：下载图片数据
          const imageResponse = await axios.get(imageUrl, {
            responseType: 'arraybuffer',
            timeout: 30000,
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
          });
          
          console.log(`✅ 图片下载成功，大小: ${imageResponse.data.length} 字节`);
          return Buffer.from(imageResponse.data);
        }
        
        if (taskStatus === 'FAILED' || taskStatus === 'ERROR') {
          throw new Error(`文生图任务失败: ${taskStatus}`);
        }
        
        // 继续轮询
      }
      
      throw new Error(`文生图任务超时 (${maxAttempts * 10} 秒)`);
      
    } catch (error) {
      console.error('❌ 阿里云文生图失败:', error.message);
      
      // 输出详细的错误信息
      if (error.response) {
        console.error('❌ API 响应配置:');
        console.error('   状态码:', error.response.status);
        console.error('   错误消息:', JSON.stringify(error.response.data, null, 2));
      } else if (error.request) {
        console.error('❌ 未收到响应:', error.message);
      } else {
        console.error('❌ 错误详情:', error);
      }
      
      throw error;
    }
  }
  
  // 使用OpenAI进行图片生成（文生图）
  static async generateImageWithOpenAI(text, config, options = {}) {
    const axios = require('axios');
    
    try {
      console.log('📝 调用OpenAI DALL-E API进行图片生成...');
      
      const endpoint = config.endpoint || 'https://api.openai.com/v1/images/generations';
      const modelName = config.modelName || 'dall-e-3';
      
      const response = await axios.post(endpoint, {
        model: modelName,
        prompt: text,
        size: options.size || '1024x1024',
        quality: options.quality || 'standard',
        n: 1
      }, {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000
      });
      
      const imageUrl = response.data?.data?.[0]?.url;
      if (!imageUrl) {
        throw new Error('未能从API获取图片URL');
      }
      
      console.log(`✅ 图片URL获取成功，开始下载...`);
      
      // 下载图片
      const imageResponse = await axios.get(imageUrl, {
        responseType: 'arraybuffer',
        timeout: 30000
      });
      
      console.log(`✅ 图片下载成功，大小: ${imageResponse.data.length} 字节`);
      return Buffer.from(imageResponse.data);
      
    } catch (error) {
      console.error('❌ OpenAI文生图失败:', error.message);
      
      // 输出详细的错误信息
      if (error.response) {
        console.error('❌ API 响应配置:');
        console.error('   状态码:', error.response.status);
        console.error('   错误消息:', JSON.stringify(error.response.data, null, 2));
      } else if (error.request) {
        console.error('❌ 未收到响应:', error.message);
      } else {
        console.error('❌ 错误详情:', error);
      }
      
      throw error;
    }
  }

  /**
   * 使用ComfyUI进行图片生成（文生图）
   */
  static async generateImageWithComfyUI(prompt, config, options = {}) {
    try {
      console.log('📝 调用ComfyUI文生图 API...');
      console.log('📝 接收到的 prompt:', prompt.substring(0, 100));
      console.log('📝 接收到的 options:', JSON.stringify(options, null, 2));
      console.log('📝 配置信息:', {
        endpoint: config.endpoint,
        workflowId: config.workflowId,
        nodeMapping: config.nodeMapping
      });
      
      const comfyUIUrl = config.endpoint || 'http://127.0.0.1:8188';
      let workflowTemplate = options.workflowTemplate || config.workflowTemplate;
      let workflowId = options.workflowId || config.workflowId;
      let nodeMapping = config.nodeMapping || options.nodeMapping || {};
      
      // 如果没有提供工作流模板，尝试从数据库加载
      if (!workflowTemplate && workflowId) {
        console.log('🔍 尝试从数据库加载工作流 ID:', workflowId);
        const { CustomWorkflowDAO } = require('../db/customWorkflowDAO');
        try {
          const workflow = CustomWorkflowDAO.findById(workflowId);
          if (workflow && workflow.content) {
            workflowTemplate = workflow.content;
            console.log('✅ 从数据库加载工作流成功');
            
            // ✨ 关键修复：同时加载 nodeMapping
            if (workflow.nodeMapping && Object.keys(nodeMapping).length === 0) {
              nodeMapping = workflow.nodeMapping;
              console.log('✅ 从工作流加载节点映射:', Object.keys(nodeMapping));
            }
          }
        } catch (dbError) {
          console.warn('⚠️ 从数据库加载工作流失败:', dbError.message);
        }
      }
      
      if (!workflowTemplate) {
        throw new Error('❌ 未提供工作流模板，无法生成图片。请在API配置中设置工作流模板或工作流ID');
      }
      
      // 导入 ComfyUITaskService
      const { ComfyUITaskService } = require('./comfyuiTaskService');
      
      // 使用公用的任务执行流程
      const result = await ComfyUITaskService.executeTask({
        comfyuiUrl: comfyUIUrl,
        scenarioType: 'text2image',
        nodeMapping: nodeMapping,
        workflowTemplate: workflowTemplate,
        params: {
          prompt: prompt,
          ...options  // 支持 negative_prompt, steps, cfg_scale 等参数
        }
      });
      
      // 从输出中提取图片
      if (!result.outputs) {
        throw new Error('❌ ComfyUI 返回的结果不包含输出数据');
      }
      
      const imageFiles = ComfyUITaskService.extractOutputFiles(result.outputs, 'text2image', comfyUIUrl);
      
      if (!imageFiles.images || imageFiles.images.length === 0) {
        throw new Error('❌ 工作流未生成任何图片');
      }
      
      const imageUrl = imageFiles.images[0].url;
      
      if (!imageUrl) {
        throw new Error('❌ 图片输出中不包含有效的 URL');
      }
      
      console.log(`✅ ComfyUI 文生图成功:`, imageUrl);
      
      // 直接返回图片URL，而不是下载图片内容
      return imageUrl;
      
    } catch (error) {
      console.error('❌ ComfyUI文生图失败:', error.message);
      throw error;
    }
  }

  // ... existing code ...

  /**
   * 生成音频
   */
  static async generateAudioFromPrompt(prompt, options = {}) {
    try {
      console.log('🎵 生成音频:', prompt.substring(0, 50));
      
      const { ApiConfigDAO } = require('../db/apiConfig');
      
      // 获取指定的API配置
      let config = null;
      if (options.configId) {
        config = ApiConfigDAO.findById(options.configId);
      }
      
      if (!config || !config.enabled) {
        throw new Error('❌ 未找到可用的音频生成API配置，请先配置文生语音API');
      }
      
      console.log(`✅ 使用配置: ${config.name} (${config.modelType} - ${config.modelName})`);
      
      // 根据模型类型调用不同的TTS方法
      switch (config.modelType) {
        case '阿里云':
        case '阿里':
        case 'alibaba':
        case 'aliyun':
          console.log('🎤 调用阿里云TTS方法');
          return await this.generateAudioWithAlibaba(prompt, config, options);
        case 'OpenAI':
        case 'openai':
          console.log('🎤 调用OpenAI TTS方法');
          return await this.generateAudioWithOpenAI(prompt, config, options);
        case 'ComfyUI':
        case 'comfyui':
          console.log('🎤 调用ComfyUI TTS方法');
          return await this.generateAudioWithComfyUI(prompt, config, options);
        default:
          throw new Error(`❌ 不支持的音频模型类型: ${config.modelType}`);
      }
    } catch (error) {
      console.error('❌ 音频生成失败:', error.message);
      throw error;
    }
  }
  
  // 使用阿里云进行音频生成（TTS）
  static async generateAudioWithAlibaba(text, config, options = {}) {
    const axios = require('axios');
    
    try {
      console.log('📝 调用阿里云TTS API进行音频生成...');
      
      // 支持多种阿里云TTS模型
      const modelName = config.modelName || 'qwen3-tts-flash';
      const isCosyVoice = modelName.includes('cosyvoice');
      const isQwenTTS = modelName.includes('qwen3-tts');
      
      let requestBody;
      
      if (isQwenTTS) {
        // 阿里云 Qwen TTS API
        requestBody = {
          model: modelName,
          input: {
            text: text
          },
          parameters: {
            voice: options.voice || 'longyuanxiaoxiao',  // 默认女声
            rate: options.rate || 1.0,  // 语速
            volume: options.volume || 50,  // 音量
            pitch: options.pitch || 0  // 音调
          }
        };
      } else if (isCosyVoice) {
        // 阿里云 CosyVoice API
        requestBody = {
          model: modelName,
          input: {
            text: text
          },
          parameters: {
            voice: options.voice || 'longxiaochun',  // 默认女声
            speed_ratio: options.speed_ratio || 1.0
          }
        };
      } else {
        // 其他阿里云TTS模型
        requestBody = {
          model: modelName,
          input: {
            text: text
          }
        };
      }
      
      const response = await axios.post(config.endpoint, requestBody, {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      });
      
      console.log('📥 API响应类型:', typeof response.data);
      console.log('📥 API响应内容:', JSON.stringify(response.data).substring(0, 200));
            
      // 处理响应数据 - ✨ 修复：将Buffer保存为文件并返回URL
      let audioBuffer = null;
            
      // 情兵1: 如果响应是Buffer或Uint8Array，直接使用
      if (Buffer.isBuffer(response.data) || response.data instanceof Uint8Array) {
        console.log('✅ 返回二进制音频数据');
        audioBuffer = Buffer.from(response.data);
      }
      // 情兵2: 如果响应是对象，提取音频URL或base64数据
      else if (typeof response.data === 'object') {
        const audioData = response.data?.output?.audio?.url || 
                         response.data?.output?.audio_url || 
                         response.data?.output?.audio || 
                         response.data?.output?.data;
              
        if (audioData) {
          // 如果返回的是URL，直接返回URL
          if (typeof audioData === 'string' && audioData.startsWith('http')) {
            console.log(`✨ 直接返回URL: ${audioData}`);
            return audioData; // 直接返回URL
          } else if (typeof audioData === 'string') {
            // Base64 编码的音频数据
            console.log('✅ 返回Base64编码的音频数据');
            audioBuffer = Buffer.from(audioData, 'base64');
          }
        }
      }
      // 情兵3: 如果是字符串且是URL
      else if (typeof response.data === 'string' && response.data.startsWith('http')) {
        console.log(`✨ 直接返回URL: ${response.data}`);
        return response.data; // 直接返回URL
      }
            
      // 如果有audioBuffer，保存到文件并返回URL
      if (audioBuffer) {
        const fs = require('fs');
        const path = require('path');
              
        // 创建uploads目录
        const uploadsDir = path.join(__dirname, '../../uploads/audio');
        if (!fs.existsSync(uploadsDir)) {
          fs.mkdirSync(uploadsDir, { recursive: true });
        }
              
        // 生成文件名
        const filename = `audio_${Date.now()}.wav`;
        const filePath = path.join(uploadsDir, filename);
              
        // 保存文件
        fs.writeFileSync(filePath, audioBuffer);
        console.log(`✅ 音频已保存: ${filePath}`);
              
        // 返回访问URL
        const audioUrl = `/uploads/audio/${filename}`;
        console.log(`✨ 返回音频URL: ${audioUrl}`);
        return audioUrl;
      }
      
    // 返回模拟的MP3文件（用于测试）
      console.warn('⚠️ 未能从API获取有效的音频数据，返回模拟数据');
      return Buffer.from([0xFF, 0xFB, 0x90, 0x00]); // MP3文件头
    } catch (error) {
      console.error('❌ 阿里云TTS失败:', error.message);
      throw error;
    }
  }
  
  // 使用OpenAI进行音频生成（TTS）
  static async generateAudioWithOpenAI(text, config, options = {}) {
    const axios = require('axios');
    
    try {
      console.log('📝 调用OpenAI TTS API进行音频生成...');
      
      const endpoint = config.endpoint || 'https://api.openai.com/v1/audio/speech';
      const modelName = config.modelName || 'tts-1';
      
      const response = await axios.post(endpoint, {
        model: modelName,
        input: text,
        voice: options.voice || 'alloy',  // alloy, echo, fable, onyx, nova, shimmer
        speed: options.speed || 1.0,
        response_format: options.response_format || 'mp3'
      }, {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json'
        },
        responseType: 'arraybuffer',
        timeout: 30000
      });
      
      return Buffer.from(response.data);
      
    } catch (error) {
      console.error('❌ OpenAI TTS失败:', error.message);
      throw error;
    }
  }

  /**
   * 使用ComfyUI进行音频生成 (TTS)
   */
  static async generateAudioWithComfyUI(prompt, config, options = {}) {
    try {
      console.log('📝 调用ComfyUI TTS API...');
      
      // TODO: 实现ComfyUI TTS生成逻辑
      // 这里应该调用ComfyUI的文生语音工作流
      console.warn('⚠️ ComfyUI TTS功能待实现，暂时返回模拟数据');
      
      // 返回模拟的MP3文件
      return Buffer.from([0xFF, 0xFB, 0x90, 0x00]);
    } catch (error) {
      console.error('❌ ComfyUI TTS失败:', error.message);
      throw error;
    }
  }

  /**
   * 生成音乐
   * @param {string} prompt - 音乐描述提示词
   * @param {object} options - 生成选项
   * @returns {Buffer} 音乐二进制数据
   */
  static async generateMusicFromPrompt(prompt, options = {}) {
    try {
      console.log('🎵 生成音乐:', prompt.substring(0, 50));
      
      const { ApiConfigDAO } = require('../db/apiConfig');
      
      // 获取指定的API配置
      let config = null;
      if (options.configId) {
        config = ApiConfigDAO.findById(options.configId);
      }
      
      if (!config || !config.enabled) {
        throw new Error('❌ 未找到可用的音乐生成API配置，请先配置文生音乐API');
      }
      
      console.log(`✅ 使用配置: ${config.name} (${config.modelType} - ${config.modelName})`);
      
      // 根据模型类型调用不同的方法
      switch (config.modelType) {
        case 'ComfyUI':
        case 'comfyui':
          console.log('🎶 调用ComfyUI音乐生成方法');
          return await this.generateMusicWithComfyUI(prompt, config, options);
        case '阿里云':
        case '阿里':
        case 'alibaba':
        case 'aliyun':
          console.log('🎶 调用阿里云音乐生成方法');
          return await this.generateMusicWithAlibaba(prompt, config, options);
        default:
          console.warn(`⚠️ 不支持的音乐模型: ${config.modelType}，使用模拟数据`);
          // 返回模拟的MP3文件
          return Buffer.from([0xFF, 0xFB, 0x90, 0x00]);
      }
      
    } catch (error) {
      console.error('❌ 音乐生成失败:', error.message);
      throw error;
    }
  }

  /**
   * 使用ComfyUI生成音乐
   */
  static async generateMusicWithComfyUI(prompt, config, options = {}) {
    try {
      console.log('📝 调用ComfyUI文生音乐API...');
      // TODO: 实现ComfyUI音乐生成逻辑
      // 这里应该调用ComfyUI的文生音乐工作流
      console.warn('⚠️ ComfyUI音乐生成功能待实现');
      return Buffer.from([0xFF, 0xFB, 0x90, 0x00]);
    } catch (error) {
      console.error('❌ ComfyUI音乐生成失败:', error.message);
      throw error;
    }
  }

  /**
   * 使用阿里云生成音乐
   */
  static async generateMusicWithAlibaba(prompt, config, options = {}) {
    const axios = require('axios');
    
    try {
      console.log('📝 调用阿里云文生音乐API...');
      // TODO: 实现阿里云音乐生成逻辑
      // 这里应该调用阿里云的文生音乐API
      console.warn('⚠️ 阿里云音乐生成功能待实现');
      return Buffer.from([0xFF, 0xFB, 0x90, 0x00]);
    } catch (error) {
      console.error('❌ 阿里云音乐生成失败:', error.message);
      throw error;
    }
  }

  /**
   * 生成音效
   * @param {string} prompt - 音效描述提示词
   * @param {object} options - 生成选项
   * @returns {Buffer} 音效二进制数据
   */
  static async generateSoundFromPrompt(prompt, options = {}) {
    try {
      console.log('🔊 生成音效:', prompt.substring(0, 50));
      
      const { ApiConfigDAO } = require('../db/apiConfig');
      
      // 获取指定的API配置
      let config = null;
      if (options.configId) {
        config = ApiConfigDAO.findById(options.configId);
      }
      
      if (!config || !config.enabled) {
        throw new Error('❌ 未找到可用的音效生成API配置，请先配置文生音效API');
      }
      
      console.log(`✅ 使用配置: ${config.name} (${config.modelType} - ${config.modelName})`);
      
      // 根据模型类型调用不同的方法
      switch (config.modelType) {
        case 'ComfyUI':
        case 'comfyui':
          console.log('🎵 调用ComfyUI音效生成方法');
          return await this.generateSoundWithComfyUI(prompt, config, options);
        case '阿里云':
        case '阿里':
        case 'alibaba':
        case 'aliyun':
          console.log('🎵 调用阿里云音效生成方法');
          return await this.generateSoundWithAlibaba(prompt, config, options);
        default:
          console.warn(`⚠️ 不支持的音效模型: ${config.modelType}，使用模拟数据`);
          // 返回模拟的MP3文件
          return Buffer.from([0xFF, 0xFB, 0x90, 0x00]);
      }
      
    } catch (error) {
      console.error('❌ 音效生成失败:', error.message);
      throw error;
    }
  }

  /**
   * 使用ComfyUI生成音效
   */
  static async generateSoundWithComfyUI(prompt, config, options = {}) {
    try {
      console.log('📝 调用ComfyUI文生音效API...');
      // TODO: 实现ComfyUI音效生成逻辑
      // 这里应该调用ComfyUI的文生音效工作流
      console.warn('⚠️ ComfyUI音效生成功能待实现');
      return Buffer.from([0xFF, 0xFB, 0x90, 0x00]);
    } catch (error) {
      console.error('❌ ComfyUI音效生成失败:', error.message);
      throw error;
    }
  }

  /**
   * 使用阿里云生成音效
   */
  static async generateSoundWithAlibaba(prompt, config, options = {}) {
    const axios = require('axios');
    
    try {
      console.log('📝 调用阿里云文生音效API...');
      // TODO: 实现阿里云音效生成逻辑
      // 这里应该调用阿里云的文生音效API
      console.warn('⚠️ 阿里云音效生成功能待实现');
      return Buffer.from([0xFF, 0xFB, 0x90, 0x00]);
    } catch (error) {
      console.error('❌ 阿里云音效生成失败:', error.message);
      throw error;
    }
  }

  /**
   * 获取建议
   */
  static async getSuggestions(content, type = 'polish') {
    try {
      const suggestions = [
        '建议增加更多细节描述',
        '考虑调整段落结构',
        '某些复杂句子可能需要简化',
        '可以增加人物对话',
        '建议检查语法和拼写'
      ];
      return suggestions;
    } catch (error) {
      console.error('❌ 获取建议失败:', error.message);
      throw error;
    }
  }

  /**
   * 重新生成提示词
   */
  static async regeneratePrompt(name, category, description, config) {
    try {
      console.log(`🤖 重新生成提示词: ${name} (${category})`);
      const prompts = {
        character: `角色设定：${name}。特征：${description || '未提供'}。请为该角色生成详细的视觉描述提示词。`,
        scene: `场景设定：${name}。背景：${description || '未提供'}。请为该场景生成详细的图像生成提示词。`,
        voice: `语音设定：${name}。特征：${description || '未提供'}。请为该角色生成个性化的语音提示词。`,
        music: `音乐背景：${name}。风格：${description || '未提供'}。请为该场景生成背景音乐提示词。`,
        sound: `音效：${name}。类型：${description || '未提供'}。请生成该音效的描述提示词。`
      };
      return prompts[category] || `为${name}生成提示词：${description}`;
    } catch (error) {
      console.error('❌ 重新生成提示词失败:', error.message);
      throw error;
    }
  }

  /**
   * 从小说中提取素材
   */
  static async extractAssets(novelContent, options = {}) {
    try {
      console.log('🔍 从小说中提取素材...');
      
      // 限制内容长度，防止超限
      const contentToAnalyze = novelContent.substring(0, 3000);
      console.log(`📝 分析内容长度: ${contentToAnalyze.length} 字符`);
      
      // 获取 API 配置
      const { ApiConfigDAO } = require('../db/apiConfig');
      const configs = ApiConfigDAO.findAll();
      
      // 查找可用的 text2text API 配置
      let selectedConfig = null;
      
      // 如果指定了模型ID，优先使用该模型
      if (options.modelId) {
        selectedConfig = configs.find(c => c.id === options.modelId && c.enabled);
        console.log(`使用指定模型: ${options.modelId}`);
      }
      
      // 如果没有指定，或指定的不存在，自动查找可用的 text2text API
      if (!selectedConfig) {
        selectedConfig = configs.find(c => 
          c.api_type === 'text2text' && 
          c.enabled && 
          c.model_type && 
          c.endpoint && 
          c.api_key
        );
      }
      
      if (!selectedConfig) {
        console.log('⚠️ 未找到可用的 AI 配置，使用规则提取');
        return this.extractAssetsByRules(contentToAnalyze, options.assetType);
      }
      
      console.log(`✅ 使用配置: ${selectedConfig.name} (${selectedConfig.modelType} - ${selectedConfig.modelName})`);
      
      // 根据模型类型调用不同的提取方法
      let extractedAssets = [];
      
      try {
        switch (selectedConfig.modelType) {
          case '阿里云':
            extractedAssets = await this.extractAssetsFromAlibaba(
              contentToAnalyze,
              selectedConfig,
              options.assetType
            );
            break;
          case 'OpenAI':
            extractedAssets = await this.extractAssetsFromOpenAI(
              contentToAnalyze,
              selectedConfig,
              options.assetType
            );
            break;
          case 'Anthropic':
            extractedAssets = await this.extractAssetsFromAnthropic(
              contentToAnalyze,
              selectedConfig,
              options.assetType
            );
            break;
          case 'DeepSeek':
            extractedAssets = await this.extractAssetsFromDeepSeek(
              contentToAnalyze,
              selectedConfig,
              options.assetType
            );
            break;
          default:
            console.log(`⚠️ 不支持的模型类型: ${selectedConfig.modelType}，使用规则提取`);
            extractedAssets = this.extractAssetsByRules(contentToAnalyze, options.assetType);
        }
      } catch (aiError) {
        console.error('❌ AI 提取失败:', aiError.message);
        console.log('📋 降级到规则提取...');
        extractedAssets = this.extractAssetsByRules(contentToAnalyze, options.assetType);
      }
      
      // 去重处理
      const uniqueAssets = [];
      const nameSet = new Set();
      for (const asset of extractedAssets) {
        if (!nameSet.has(asset.name)) {
          uniqueAssets.push(asset);
          nameSet.add(asset.name);
        }
      }
      
      console.log(`✅ 成功提取 ${uniqueAssets.length} 个素材`);
      return uniqueAssets;
      
    } catch (error) {
      console.error('❌ 提取素材失败:', error.message);
      throw error;
    }
  }
  
  // 从阿里云 API 提取素材
  static async extractAssetsFromAlibaba(novelContent, config, assetType) {
    const axios = require('axios');
    
    // 构建动态提示词
    const extractionRules = this.buildExtractionRules(assetType);
    
    const prompt = `你是一个小说分析专家。请从以下小说内容中提取所有重要的素材元素。

${extractionRules}

请严格按照以下JSON格式返回结果，不要添加任何其他内容：
[{"name":"素材名称","category":"character/scene/prop/music/sound/video","description":"简短描述","prompt":"AI生成提示词"}]

小说内容：
${novelContent}`;
    
    try {
      // 使用 DashScope 原的接口
      const response = await axios.post(config.endpoint, {
        model: config.modelName || 'qwen-turbo',
        input: {
          messages: [
            {
              role: 'system',
              content: '你是一个小说分析和素材提取专家。'
            },
            {
              role: 'user',
              content: prompt
            }
          ]
        },
        parameters: {
          temperature: 0.5,
          seed: 12345
        }
      }, {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000
      });
      
      // 解析返回结果
      let responseText = response.data?.output?.text;
      if (!responseText) {
        throw new Error('API 未返回文本内容');
      }
      
      // 提取 JSON 数组
      const jsonMatch = responseText.match(/\[\s*{[\s\S]*}\s*\]/);  
      if (!jsonMatch) {
        console.log('警告: 无法从响应中提取 JSON，使用规则提取');
        return this.extractAssetsByRules(novelContent, assetType);
      }
      
      const assets = JSON.parse(jsonMatch[0]);
      
      // 规范化分类
      return assets.map(asset => ({
        name: asset.name || asset.title || '',
        category: this.normalizeCategory(asset.category),
        description: asset.description || '',
        prompt: asset.prompt || ''
      })).filter(a => a.name);
      
    } catch (error) {
      console.error('❌ 阿里云 API 调用失败:', error.message);
      throw error;
    }
  }
  
  // 从 OpenAI API 提取素材
  static async extractAssetsFromOpenAI(novelContent, config, assetType) {
    const axios = require('axios');
    
    const extractionRules = this.buildExtractionRules(assetType);
    
    const prompt = `你是一个小说分析专家。请从以下小说内容中提取所有重要的素材元素。

${extractionRules}

请严格按照以下JSON格式返回结果，不要添加任何其他内容：
[{"name":"素材名称","category":"character/scene/prop/music/sound/video","description":"简短描述","prompt":"AI生成提示词"}]

小说内容：
${novelContent}`;
    
    try {
      const response = await axios.post(config.endpoint, {
        model: config.modelName || 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: '你是一个小说分析和素材提取专家。'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.5,
        max_tokens: 2000
      }, {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000
      });
      
      let responseText = response.data?.choices?.[0]?.message?.content;
      if (!responseText) {
        throw new Error('API 未返回文本内容');
      }
      
      const jsonMatch = responseText.match(/\[\s*{[\s\S]*}\s*\]/);
      if (!jsonMatch) {
        console.log('警告: 无法从响应中提取 JSON，使用规则提取');
        return this.extractAssetsByRules(novelContent, assetType);
      }
      
      const assets = JSON.parse(jsonMatch[0]);
      
      return assets.map(asset => ({
        name: asset.name || asset.title || '',
        category: this.normalizeCategory(asset.category),
        description: asset.description || '',
        prompt: asset.prompt || ''
      })).filter(a => a.name);
      
    } catch (error) {
      console.error('❌ OpenAI API 调用失败:', error.message);
      throw error;
    }
  }
  
  // 从 Anthropic Claude API 提取素材
  static async extractAssetsFromAnthropic(novelContent, config, assetType) {
    const axios = require('axios');
    
    const extractionRules = this.buildExtractionRules(assetType);
    
    const prompt = `你是一个小说分析专家。请从以下小说内容中提取所有重要的素材元素。

${extractionRules}

请严格按照以下JSON格式返回结果，不要添加任何其他内容：
[{"name":"素材名称","category":"character/scene/prop/music/sound/video","description":"简短描述","prompt":"AI生成提示词"}]

小说内容：
${novelContent}`;
    
    try {
      const response = await axios.post('https://api.anthropic.com/v1/messages', {
        model: config.modelName || 'claude-3-sonnet-20240229',
        max_tokens: 2000,
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ]
      }, {
        headers: {
          'x-api-key': config.apiKey,
          'Content-Type': 'application/json',
          'anthropic-version': '2023-06-01'
        },
        timeout: 60000
      });
      
      let responseText = response.data?.content?.[0]?.text;
      if (!responseText) {
        throw new Error('API 未返回文本内容');
      }
      
      const jsonMatch = responseText.match(/\[\s*{[\s\S]*}\s*\]/);
      if (!jsonMatch) {
        console.log('警告: 无法从响应中提取 JSON，使用规则提取');
        return this.extractAssetsByRules(novelContent, assetType);
      }
      
      const assets = JSON.parse(jsonMatch[0]);
      
      return assets.map(asset => ({
        name: asset.name || asset.title || '',
        category: this.normalizeCategory(asset.category),
        description: asset.description || '',
        prompt: asset.prompt || ''
      })).filter(a => a.name);
      
    } catch (error) {
      console.error('❌ Anthropic API 调用失败:', error.message);
      throw error;
    }
  }
  
  // 从 DeepSeek API 提取素材
  static async extractAssetsFromDeepSeek(novelContent, config, assetType) {
    const axios = require('axios');
    
    const extractionRules = this.buildExtractionRules(assetType);
    
    const prompt = `你是一个小说分析专家。请从以下小说内容中提取所有重要的素材元素。

${extractionRules}

请严格按照以下JSON格式返回结果，不要添加任何其他内容：
[{"name":"素材名称","category":"character/scene/prop/music/sound/video","description":"简短描述","prompt":"AI生成提示词"}]

小说内容：
${novelContent}`;
    
    try {
      const response = await axios.post(config.endpoint || 'https://api.deepseek.com/v1/chat/completions', {
        model: config.modelName || 'deepseek-chat',
        messages: [
          {
            role: 'system',
            content: '你是一个小说分析和素材提取专家。'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.5,
        max_tokens: 2000
      }, {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000
      });
      
      let responseText = response.data?.choices?.[0]?.message?.content;
      if (!responseText) {
        throw new Error('API 未返回文本内容');
      }
      
      const jsonMatch = responseText.match(/\[\s*{[\s\S]*}\s*\]/);
      if (!jsonMatch) {
        console.log('警告: 无法从响应中提取 JSON，使用规则提取');
        return this.extractAssetsByRules(novelContent, assetType);
      }
      
      const assets = JSON.parse(jsonMatch[0]);
      
      return assets.map(asset => ({
        name: asset.name || asset.title || '',
        category: this.normalizeCategory(asset.category),
        description: asset.description || '',
        prompt: asset.prompt || ''
      })).filter(a => a.name);
      
    } catch (error) {
      console.error('❌ DeepSeek API 调用失败:', error.message);
      throw error;
    }
  }
  
  // 根据素材类型构建提取规则
  static buildExtractionRules(assetType) {
    if (!assetType || assetType === 'all') {
      return `提取规则：
1. 角色 (character)：所有人物、生物、神兽等
2. 场景 (scene)：场景、地点、环境、建筑等
3. 物品 (prop)：道具、物品、装备、宝物等
4. 音乐 (music)：背景音乐、配乐建议
5. 音效 (sound)：音效素材、环境音
6. 视频 (video)：视频元素、镜头描述`;
    }
    
    const rules = {
      'character': '只提取角色 (character)：所有人物、生物、神兽等',
      'scene': '只提取场景 (scene)：场景、地点、环境、建筑等',
      'prop': '只提取物品 (prop)：道具、物品、装备、宝物等',
      'music': '只提取音乐 (music)：背景音乐、配乐建议',
      'sound': '只提取音效 (sound)：音效素材、环境音',
      'video': '只提取视频 (video)：视频元素、镜头描述'
    };
    
    return rules[assetType] || rules['character'];
  }
  
  // 规范化分类
  static normalizeCategory(category) {
    const categoryMap = {
      '角色': 'character',
      '人物': 'character',
      '角': 'character',
      'character': 'character',
      '场景': 'scene',
      '地点': 'scene',
      '环境': 'scene',
      'scene': 'scene',
      '物品': 'prop',
      '道具': 'prop',
      '装备': 'prop',
      'prop': 'prop',
      '音乐': 'music',
      '背景音乐': 'music',
      'music': 'music',
      '音效': 'sound',
      '环境音': 'sound',
      'sound': 'sound',
      '视频': 'video',
      '镜头': 'video',
      'video': 'video'
    };
    
    const normalized = categoryMap[String(category).toLowerCase()];
    return normalized || 'character';
  }
  
  // 规则提取（降级方案）
  static extractAssetsByRules(novelContent, assetType) {
    console.log('📋 使用规则提取素材...');
    const assets = [];
    
    // 提取角色（2-4个汉字的名词或英文名字）
    if (!assetType || assetType === 'character') {
      const characterPattern = /([\u4e00-\u9fa5]{2,4}|[A-Z][a-z]+)/g;
      const matches = novelContent.match(characterPattern) || [];
      const uniqueNames = new Set();
      
      matches.forEach(name => {
        if (name.length >= 2 && uniqueNames.size < 10) {
          uniqueNames.add(name);
        }
      });
      
      uniqueNames.forEach(name => {
        assets.push({
          name: name,
          category: 'character',
          description: `故事中的角色：${name}`,
          prompt: `请描述角色${name}的形象：外貌特征、性格特点、服装风格等`
        });
      });
    }
    
    // 提取场景
    if (!assetType || assetType === 'scene') {
      const sceneKeywords = ['城市', '森林', '宫殿', '房间', '街道', '山脉', '湖泊', '岛屿', '洞穴', '塔楼'];
      const scenePattern = new RegExp(`(${sceneKeywords.join('|')})`, 'g');
      const matches = novelContent.match(scenePattern) || [];
      const uniqueScenes = new Set(matches);
      
      uniqueScenes.forEach(scene => {
        assets.push({
          name: scene,
          category: 'scene',
          description: `故事场景：${scene}`,
          prompt: `请描述场景${scene}的细节：建筑风格、光线、气氛、装饰等`
        });
      });
    }
    
    return assets.slice(0, 15);
  }
  
  /**
   * 生成音频（从文本）
   */
  static async generateAudioFromText(text, options = {}) {
    try {
      console.log('🎵 生成音频从文本:', text.substring(0, 50));
      
      // 调用生成音频的方法，将文本作为提示词
      return await this.generateAudioFromPrompt(text, options);
    } catch (error) {
      console.error('❌ 音频生成失败:', error.message);
      throw error;
    }
  }
}

module.exports = AIService;
