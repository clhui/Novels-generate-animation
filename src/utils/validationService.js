/**
 * 🆕 验证服务 - 支持所有8种生成方式的API验证
 * 支持场景：
 * 1. text2text - 文生文
 * 2. text2image - 文生图
 * 3. image2image - 图生图
 * 4. text2video - 文生视频
 * 5. image2video - 图生视频
 * 6. text2voice - 文生语音
 * 7. text2music - 文生音乐
 * 8. text2sound - 文生音效
 */

const axios = require('axios');
const fs = require('fs');
const path = require('path');

class ValidationService {
  /**
   * 验证API配置
   * @param {Object} config - 配置对象 { endpoint, apiKey, modelType, modelName, apiType, secretKey, extraConfig, params, workflowTemplate }
   * @returns {Promise} { success, message, data }
   */
  static async validateConfig(config) {
    const { endpoint, apiKey, modelType, modelName, apiType, secretKey, extraConfig, params, workflowTemplate } = config;

    // 根据apiType分类验证
    switch (apiType) {
      case 'text2text':
        return this.validateText2Text(config);
      case 'text2image':
        return this.validateText2Image(config);
      case 'image2image':
        return this.validateImage2Image(config);
      case 'text2video':
        return this.validateText2Video(config);
      case 'image2video':
        return this.validateImage2Video(config);
      case 'text2voice':
      case 'text2audio':  // 兼容旧的命名
        return this.validateText2Voice(config);
      case 'text2music':
        return this.validateText2Music(config);
      case 'text2sound':
        return this.validateText2Sound(config);
      case 'lip2video':
        return this.validateLip2Video(config);
      default:
        // 如果apiType未指定，根据modelType推断
        if (modelType === 'ComfyUI') {
          return this.validateComfyUI(config);
        }
        return {
          success: false,
          message: `不支持的生成方式: ${apiType}`
        };
    }
  }

  /**
   * 验证文生文API
   */
  static async validateText2Text(config) {
    const { endpoint, apiKey, modelType, modelName, secretKey } = config;

    try {
      let response;

      switch (modelType) {
        case '阿里云':
          response = await axios.post(endpoint, {
            model: modelName || 'qwen-turbo',
            input: {
              messages: [
                { role: 'system', content: '你是一个有创意的写作助手，擅长生成有趣、富有想象力的内容。' },
                { role: 'user', content: '请写一段关于人工智能如何改变生活的短文，大约100字。' }
              ]
            },
            parameters: { temperature: 0.7, max_tokens: 150 }
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 30000
          });

          if (response.data?.output?.text || response.data?.output?.finish_reason) {
            return {
              success: true,
              message: '✅ 文生文API验证成功',
              data: response.data
            };
          }
          throw new Error('API返回格式异常');

        case 'OpenAI':
          response = await axios.post(endpoint, {
            model: modelName || 'gpt-3.5-turbo',
            messages: [{ role: 'user', content: '请给我讲一个有趣的科学冷知识，最多50字。' }],
            max_tokens: 100
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 10000
          });

          if (response.data?.choices?.[0]?.message?.content) {
            return {
              success: true,
              message: '✅ 文生文API验证成功',
              data: response.data
            };
          }
          throw new Error('API返回格式异常');

        case 'Anthropic':
          response = await axios.post('https://api.anthropic.com/v1/messages', {
            model: modelName || 'claude-3-sonnet-20240229',
            max_tokens: 150,
            messages: [{ role: 'user', content: '请创意地描述一个超现实主义的梦境场景，大约80字。' }]
          }, {
            headers: {
              'x-api-key': apiKey,
              'Content-Type': 'application/json',
              'anthropic-version': '2023-06-01'
            },
            timeout: 10000
          });

          if (response.data?.content?.[0]?.text) {
            return {
              success: true,
              message: '✅ 文生文API验证成功',
              data: response.data
            };
          }
          throw new Error('API返回格式异常');

        case 'DeepSeek':
          response = await axios.post(endpoint || 'https://api.deepseek.com/v1/chat/completions', {
            model: modelName || 'deepseek-chat',
            messages: [{ role: 'user', content: '请提供一个有趣的冷知识，最多50字。' }],
            max_tokens: 100
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 30000
          });

          if (response.data?.choices?.[0]?.message?.content) {
            return {
              success: true,
              message: '✅ 文生文API验证成功',
              data: response.data
            };
          }
          throw new Error('API返回格式异常');

        default:
          throw new Error(`不支持的模型类型: ${modelType}`);
      }
    } catch (error) {
      return this.handleValidationError(error, modelType);
    }
  }

  /**
   * 验证文生图API
   */
  static async validateText2Image(config) {
    const { endpoint, apiKey, modelType, modelName } = config;

    try {
      let response;

      switch (modelType) {
        case '阿里云':
          // 文生图使用异步API
          response = await axios.post(endpoint, {
            model: modelName || 'wan2.5-t2i-preview',
            input: { prompt: '一只温和的金色拉布拉多犬，在阳光下的草地上开心地摇尾巴，背景是美丽的蓝天白云，高质量，8K，摄影风格' },
            parameters: { size: '512*512', n: 1 }
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
              'X-DashScope-Async': 'enable'
            },
            timeout: 10000
          });

          if (response.data?.output?.task_id) {
            return {
              success: true,
              message: '✅ 文生图API验证成功（异步任务已创建）',
              data: response.data
            };
          }
          throw new Error('未返回task_id');

        case 'OpenAI':
          response = await axios.post(endpoint || 'https://api.openai.com/v1/images/generations', {
            model: modelName || 'dall-e-3',
            prompt: '一个现代化的科技公司办公室，充满创意和绿植，员工们在认真工作，自然光线充足，高质量渲染',
            size: '1024x1024',
            n: 1
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 30000
          });

          if (response.data?.data?.[0]?.url) {
            return {
              success: true,
              message: '✅ 文生图API验证成功',
              data: response.data
            };
          }
          throw new Error('API返回格式异常');

        case 'ComfyUI':
          // ComfyUI本地模型
          return this.validateComfyUI(config);

        default:
          throw new Error(`不支持的模型类型: ${modelType}`);
      }
    } catch (error) {
      return this.handleValidationError(error, modelType);
    }
  }

  /**
   * 验证图生图API
   */
  static async validateImage2Image(config) {
    const { endpoint, apiKey, modelType, modelName } = config;

    try {
      // 检查是否为ComfyUI
      if (modelType === 'ComfyUI') {
        return this.validateComfyUI(config);
      }
      
      // 图生图API暂未广泛实现，先返回未实现提示
      return {
        success: false,
        message: '⚠️ 图生图API验证尚未实现，请确保API端点正确配置'
      };
    } catch (error) {
      return this.handleValidationError(error, modelType);
    }
  }

  /**
   * 验证文生视频API
   */
  static async validateText2Video(config) {
    const { endpoint, apiKey, modelType, modelName } = config;

    try {
      // 检查是否为ComfyUI
      if (modelType === 'ComfyUI') {
        return this.validateComfyUI(config);
      }
      
      // 文生视频API暂未广泛实现
      return {
        success: false,
        message: '⚠️ 文生视频API验证尚未实现，请确保API端点正确配置'
      };
    } catch (error) {
      return this.handleValidationError(error, modelType);
    }
  }

  /**
   * 验证图生视频API
   */
  static async validateImage2Video(config) {
    const { endpoint, apiKey, modelType, modelName } = config;

    try {
      // 检查是否为ComfyUI
      if (modelType === 'ComfyUI') {
        return this.validateComfyUI(config);
      }
      
      // 图生视频API暂未广泛实现
      return {
        success: false,
        message: '⚠️ 图生视频API验证尚未实现，请确保API端点正确配置'
      };
    } catch (error) {
      return this.handleValidationError(error, modelType);
    }
  }

  /**
   * 验证文生语音API
   */
  static async validateText2Voice(config) {
    const { endpoint, apiKey, modelType, modelName } = config;

    try {
      let response;

      switch (modelType) {
        case '阿里云':
          response = await axios.post(endpoint, {
            model: modelName || 'qwen3-tts-flash',
            input: { text: '欢迎使用我们的文字转语音服务。这是一条测试文本，用来验证API是否能够正确地将文字转换为自然流畅的语音。' }
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 15000
          });

          if (response.data?.output?.audio_url || response.data?.output?.audio) {
            return {
              success: true,
              message: '✅ 文生语音API验证成功',
              data: response.data
            };
          }
          throw new Error('API返回格式异常');

        case 'OpenAI':
          response = await axios.post(endpoint || 'https://api.openai.com/v1/audio/speech', {
            model: modelName || 'tts-1',
            input: '欢迎使用OpenAI文字转语音服务。这是一条测试文本，用来验证API是否能够正确地将文字转换为自然流畅的语音。',
            voice: 'alloy'
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 15000,
            responseType: 'arraybuffer'
          });

          if (response.data && response.data.length > 0) {
            return {
              success: true,
              message: '✅ 文生语音API验证成功',
              data: { audio: '(audio buffer)' }
            };
          }
          throw new Error('API返回格式异常');

        case 'ComfyUI':
          // ComfyUI本地模型
          return this.validateComfyUI(config);

        default:
          throw new Error(`不支持的模型类型: ${modelType}`);
      }
    } catch (error) {
      return this.handleValidationError(error, modelType);
    }
  }

  /**
   * 验证文生音乐API
   */
  static async validateText2Music(config) {
    const { endpoint, apiKey, modelType, modelName, secretKey, apiType } = config;

    try {
      console.log('\n========== 验证文生音乐 =========');
      console.log('模型类型:', modelType);
      console.log('场景类型:', apiType);
      let response;

      switch (modelType) {
        case '阿里云':
          // 阿里云文生音乐
          response = await axios.post(endpoint, {
            model: modelName || 'qwen3-music-generation',
            input: {
              prompt: '轻松舒缓的背景音乐，融合传统钢琴和现代电子元素，适合工作和学习时收听，节奏稳定，氛围宁静祥和，时长约30秒'
            },
            parameters: {
              duration: 30
            }
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 30000
          });

          if (response.data?.output?.audio_url || response.data?.output?.audio) {
            return {
              success: true,
              message: '✅ 阿里云文生音乐API验证成功',
              data: response.data
            };
          }
          throw new Error('API返回格式异常');

        case '百度文心':
          // 百度文心文生音乐
          response = await axios.post(endpoint, {
            model: modelName || 'ernie-music-5.0',
            prompt: '活泼欢快的背景音乐，适合视频配乐，包含吉他和鼓点，节奏明快，充满能量感，时长约30秒',
            duration: 30
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 30000
          });

          if (response.data?.result?.music_url || response.data?.result?.audio_url) {
            return {
              success: true,
              message: '✅ 百度文心文生音乐API验证成功',
              data: response.data
            };
          }
          throw new Error('API返回格式异常');

        case '腾讯':
          // 腾讯混元文生音乐
          response = await axios.post(endpoint, {
            model: modelName || 'hunyuan-music-v1',
            prompt: '优雅的古典音乐风格，融合小提琴和长笛，适合放松和冥想，优美悦耳，时长约30秒'
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 30000
          });

          if (response.data?.music_url || response.data?.audio_url) {
            return {
              success: true,
              message: '✅ 腾讯混元文生音乐API验证成功',
              data: response.data
            };
          }
          throw new Error('API返回格式异常');

        case 'Google':
          // Google MusicLM
          response = await axios.post(endpoint, {
            model: modelName || 'musiclm',
            contents: [
              {
                parts: [
                  {
                    text: '充满希望和灵感的进行曲，适合激励和鼓舞，融合管弦乐和现代合成音效，庄严而优美，时长约30秒'
                  }
                ]
              }
            ]
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 30000
          });

          if (response.data?.candidates?.[0]?.content || response.data?.audio) {
            return {
              success: true,
              message: '✅ Google MusicLM文生音乐API验证成功',
              data: response.data
            };
          }
          throw new Error('API返回格式异常');

        case 'Meta':
          // Meta MusicGen
          response = await axios.post(endpoint, {
            model: modelName || 'musicgen',
            prompt: '深情的爵士音乐，带有萨克斯风和钢琴的对话，适合晚间放松，温暖而抒情，时长约30秒',
            duration: 30
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 30000
          });

          if (response.data?.music_url || response.data?.audio_url || response.data?.audio) {
            return {
              success: true,
              message: '✅ Meta MusicGen文生音乐API验证成功',
              data: response.data
            };
          }
          throw new Error('API返回格式异常');

        case 'ComfyUI':
          // ComfyUI本地模型 - 执行完整验证
          return this.validateComfyUI(config);

        default:
          throw new Error(`不支持的模型类型: ${modelType}`);
      }
    } catch (error) {
      return this.handleValidationError(error, modelType);
    }
  }

  /**
   * 验证文生音效API
   */
  static async validateText2Sound(config) {
    const { endpoint, apiKey, modelType, modelName, secretKey, apiType } = config;

    try {
      console.log('\n========== 验证文生音效 =========');
      console.log('模型类型:', modelType);
      console.log('场景类型:', apiType);
      let response;

      switch (modelType) {
        case '阿里云':
          // 阿里云文生音效
          response = await axios.post(endpoint, {
            model: modelName || 'qwen3-sound-generation',
            input: {
              prompt: '开门声，玻璃破碎声'
            }
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 30000
          });

          if (response.data?.output?.audio_url || response.data?.output?.audio) {
            return {
              success: true,
              message: '✅ 阿里云文生音效API验证成功',
              data: response.data
            };
          }
          throw new Error('API返回格式异常');

        case '百度文心':
          // 百度文心文生音效
          response = await axios.post(endpoint, {
            model: modelName || 'ernie-sound-5.0',
            prompt: '开门声，玻璃破碎声'
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 30000
          });

          if (response.data?.result?.sound_url || response.data?.result?.audio_url) {
            return {
              success: true,
              message: '✅ 百度文心文生音效API验证成功',
              data: response.data
            };
          }
          throw new Error('API返回格式异常');

        case '腾讯':
          // 腾讯混元文生音效
          response = await axios.post(endpoint, {
            model: modelName || 'hunyuan-sound-v1',
            prompt: '开门声，玻璃破碎声'
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 30000
          });

          if (response.data?.sound_url || response.data?.audio_url) {
            return {
              success: true,
              message: '✅ 腾讯混元文生音效API验证成功',
              data: response.data
            };
          }
          throw new Error('API返回格式异常');

        case 'Azure':
          // Azure 音频生成
          response = await axios.post(endpoint, {
            text: '开门声，玻璃破碎声'
          }, {
            headers: {
              'Ocp-Apim-Subscription-Key': apiKey,
              'Content-Type': 'application/ssml+xml'
            },
            timeout: 30000
          });

          if (response.data || response.status === 200) {
            return {
              success: true,
              message: '✅ Azure 音频生成API验证成功',
              data: { status: 'success' }
            };
          }
          throw new Error('API返回格式异常');

        case 'Google':
          // Google AudioLDM/SoundLM
          response = await axios.post(endpoint, {
            model: modelName || 'musiclm-sound-effects',
            contents: [
              {
                parts: [
                  {
                    text: '开门声，玻璃破碎声'
                  }
                ]
              }
            ]
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 30000
          });

          if (response.data?.candidates?.[0]?.content || response.data?.audio) {
            return {
              success: true,
              message: '✅ Google SoundLM文生音效API验证成功',
              data: response.data
            };
          }
          throw new Error('API返回格式异常');

        case 'ComfyUI':
          // ComfyUI本地模型 - 执行完整验证
          return this.validateComfyUI(config);

        default:
          throw new Error(`不支持的模型类型: ${modelType}`);
      }
    } catch (error) {
      return this.handleValidationError(error, modelType);
    }
  }

  /**
   * 验证ComfyUI
   */
  static async validateComfyUI(config) {
    const { endpoint, apiType, workflowTemplate, params } = config;

    try {
      // 处理端点 URL
      let baseUrl = endpoint;
      if (baseUrl.endsWith('/prompt')) {
        baseUrl = baseUrl.replace('/prompt', '');
      }
      if (baseUrl.endsWith('/')) {
        baseUrl = baseUrl.slice(0, -1);
      }

      console.log('ComfyUI 端点:', baseUrl);
      console.log('📊 ComfyUI 验证配置:');
      console.log('  - apiType:', apiType);
      console.log('  - workflowTemplate:', workflowTemplate);
      console.log('  - params:', params ? '✅ 存在' : '\u274c 不存在');
      
      // 第一步：检查连接
      const historyResponse = await axios.get(`${baseUrl}/history`, { timeout: 5000 });

      if (historyResponse.status !== 200) {
        throw new Error('ComfyUI 服务连接失败');
      }

      // 如果还没有提供参数，返回需要参数输入的标记
      if (!params) {
        console.log('✅ ComfyUI 连接正常，需要用户输入参数');
        const response = {
          success: true,
          message: '✅ ComfyUI服务正常，请输入参数进行真实验证',
          data: {
            status: 'connected',
            requiresParams: true,
            apiType: apiType,
            endpoint: baseUrl
          }
        };
        console.log('📤 返回参数验证响应:', JSON.stringify(response, null, 2));
        return response;
      }

      // 第二步：有参数时，执行真实任务
      console.log('\n🚀 开始执行ComfyUI任务验证，场景:', apiType);
      console.log('📋 任务参数:', JSON.stringify(params, null, 2));
      
      // 导入任务服务
      const { ComfyUITaskService } = require('./comfyuiTaskService');
      
      // 获取工作流模板（需要从已保存的工作流中获取）
      const { CustomWorkflowDAO } = require('../db/customWorkflowDAO');
      const workflow = CustomWorkflowDAO.findById(workflowTemplate);
      
      if (!workflow) {
        throw new Error(`工作流 ${workflowTemplate} 不存在`);
      }

      console.log('📖 工作流信息:');
      console.log('  - ID:', workflow.id);
      console.log('  - 名称:', workflow.name);
      console.log('  - 场景类型:', workflow.scenarioType);
      console.log('  - 节点映射:', Object.keys(workflow.nodeMapping || {}));

      const workflowContent = typeof workflow.content === 'string' 
        ? JSON.parse(workflow.content) 
        : workflow.content;

      console.log('🔍 工作流内容类型:', typeof workflowContent);
      if (typeof workflowContent === 'object') {
        const keys = Object.keys(workflowContent);
        console.log('  - 首个key:', keys[0]);
        console.log('  - 总共有', keys.length, '个节点');
      }

      // 执行任务
      const result = await ComfyUITaskService.executeTask({
        comfyuiUrl: baseUrl,
        scenarioType: apiType,
        nodeMapping: workflow.nodeMapping,
        workflowTemplate: workflowContent,
        params: params,
        customWsUrl: config.comfyuiWsUrl  // 传递自定义WebSocket地址
      });

      // 提取输出
      const outputs = ComfyUITaskService.extractOutputFiles(result.outputs, apiType, baseUrl);

      // 为输出文件添加 ComfyUI URL
      console.log('\n🔄 正在为输出文件添加 URL...');
      const outputsWithUrls = this._addComfyUIUrlsToOutputs(outputs, baseUrl);
      console.log('✅ URL 添加完成');

      console.log('✅ ComfyUI任务验证成功');
      return {
        success: true,
        message: '✅ ComfyUI了任务执行成功',
        data: {
          status: 'completed',
          taskId: result.taskId,
          outputs: outputsWithUrls,  // 使用添加了 URL 的输出
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      return this.handleValidationError(error, 'ComfyUI');
    }
  }

  /**
   * 为 ComfyUI 输出的文件添加完整 URL
   */
  static _addComfyUIUrlsToOutputs(outputs, endpoint) {
    const result = { ...outputs };
    console.log('\n========== ComfyUI URL 转换开始 =========');
    console.log('端点:', endpoint);
    
    // 为每个图片添加 URL
    if (result.images && result.images.length > 0) {
      console.log(`\n🖼️  处理 ${result.images.length} 张图片...`);
      result.images = result.images.map((img, index) => {
        // 构建完整 URL，subfolder 作为单独参数
        let urlFilename = img.filename;
        let urlParams = `filename=${urlFilename}&type=${img.type || 'output'}`;
        if (img.subfolder) {
          urlParams += `&subfolder=${img.subfolder}`;
        }
        const url = `${endpoint}/api/view?${urlParams}`;
        console.log(`  [✅ ${index + 1}] ${img.filename}`);
        console.log(`       URL: ${url}`);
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
        let urlFilename = video.filename;
        let urlParams = `filename=${urlFilename}&type=${video.type || 'output'}`;
        if (video.subfolder) {
          urlParams += `&subfolder=${video.subfolder}`;
        }
        const url = `${endpoint}/api/view?${urlParams}`;
        console.log(`  [✅ ${index + 1}] ${video.filename}`);
        console.log(`       URL: ${url}`);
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
        let urlFilename = audio.filename;
        let urlParams = `filename=${urlFilename}&type=${audio.type || 'output'}`;
        if (audio.subfolder) {
          urlParams += `&subfolder=${audio.subfolder}`;
        }
        const url = `${endpoint}/api/view?${urlParams}`;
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

  /**
   * 验证对口型视频API (lip2video)
   * 用于SONIC模型的对口型视频生成
   */
  static async validateLip2Video(config) {
    const { endpoint, apiKey, modelType, modelName, apiType, params } = config;

    try {
      // lip2video 仅支持 ComfyUI
      if (modelType === 'ComfyUI') {
        return this.validateComfyUI(config);
      }
      
      // 其他模型类型暂不支持
      return {
        success: false,
        message: '❌ 对口型视频(lip2video)目前仅支持ComfyUI模型类型',
        data: {
          supportedModels: ['ComfyUI'],
          currentModel: modelType
        }
      };
    } catch (error) {
      return this.handleValidationError(error, modelType);
    }
  }
  
  static handleValidationError(error, modelType) {
    console.error('验证错误:', error.message);
    console.error('完整错误:', error);

    let message = '❌ 验证失败';

    // ComfyUI 特殊错误处理
    if (modelType === 'ComfyUI') {
      if (error.code === 'ECONNREFUSED' || error.message.includes('connect')) {
        message = '❌ 无法连接到 ComfyUI 服务器（ECONNREFUSED）\n请确保：\n1. ComfyUI 服务正在运行\n2. 端点地址正确（默认: http://127.0.0.1:8188）\n3. 网络连接正常';
      } else if (error.code === 'ENOTFOUND') {
        message = '❌ DNS 解析失败，无法找到 ComfyUI 服务器\n请检查端点 URL 是否正确';
      } else if (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') {
        message = '❌ 连接 ComfyUI 超时，服务器响应较慢\n请稍后重试';
      } else {
        message = `❌ ComfyUI 验证失败: ${error.message}`;
      }
      return {
        success: false,
        message: message,
        error: error.message,
        code: error.code
      };
    }

    // 其他 API 类型的错误处理
    if (error.response?.status === 401 || error.response?.status === 403) {
      message = '❌ API Key无效或无权限访问';
    } else if (error.response?.status === 404) {
      message = '❌ API端点不存在，请检查端点URL';
    } else if (error.code === 'ECONNREFUSED') {
      message = '❌ 无法连接到服务器，请检查端点和网络';
    } else if (error.code === 'ENOTFOUND') {
      message = '❌ DNS解析失败，请检查端点URL';
    } else if (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') {
      message = `❌ 连接超时，${modelType} API 响应较慢，请稍后重试`;
    } else {
      message = `❌ ${error.message}`;
    }

    return {
      success: false,
      message: message,
      error: error.message
    };
  }
}

module.exports = { ValidationService };
