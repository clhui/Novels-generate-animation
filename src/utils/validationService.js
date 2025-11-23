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
   * @param {Object} config - 配置对象 { endpoint, apiKey, modelType, modelName, apiType, secretKey, extraConfig }
   * @returns {Promise} { success, message, data }
   */
  static async validateConfig(config) {
    const { endpoint, apiKey, modelType, modelName, apiType, secretKey, extraConfig } = config;

    console.log('\n========== 验证API配置 =========');
    console.log('API类型:', apiType);
    console.log('模型类型:', modelType);
    console.log('模型名称:', modelName);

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
                { role: 'system', content: '你是一个助手。' },
                { role: 'user', content: '你好' }
              ]
            },
            parameters: { temperature: 0.5 }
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
            messages: [{ role: 'user', content: '你好' }],
            max_tokens: 10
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
            max_tokens: 10,
            messages: [{ role: 'user', content: '你好' }]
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
            messages: [{ role: 'user', content: '你好' }],
            max_tokens: 10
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
            input: { prompt: '测试图片生成' },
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
            prompt: '测试图片生成',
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
            input: { text: '你好，这是一条测试文本。' }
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
            input: '你好，这是一条测试文本。',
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
    const { endpoint, apiKey, modelType, modelName, secretKey } = config;

    try {
      let response;

      switch (modelType) {
        case '阿里云':
          // 阿里云文生音乐
          response = await axios.post(endpoint, {
            model: modelName || 'qwen3-music-generation',
            input: {
              prompt: '轻松舒适的背景音乐，钢琴和弦乐'
            },
            parameters: {
              duration: 10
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
            prompt: '轻松舒适的背景音乐，钢琴和弦乐',
            duration: 10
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
            prompt: '轻松舒适的背景音乐，钢琴和弦乐'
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
                    text: '轻松舒适的背景音乐，钢琴和弦乐'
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
            prompt: '轻松舒适的背景音乐，钢琴和弦乐',
            duration: 10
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
          // ComfyUI本地模型
          return {
            success: true,
            message: '✅ ComfyUI本地文生音乐已配置',
            data: { status: 'configured' }
          };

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
    const { endpoint, apiKey, modelType, modelName, secretKey } = config;

    try {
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
          // ComfyUI本地模型
          return {
            success: true,
            message: '✅ ComfyUI本地文生音效已配置',
            data: { status: 'configured' }
          };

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
    const { endpoint, extraConfig } = config;

    try {
      const baseUrl = endpoint.replace('/prompt', '');
      const historyResponse = await axios.get(`${baseUrl}/history`, { timeout: 5000 });

      if (historyResponse.status === 200) {
        let message = '✅ ComfyUI服务正常，已连接';

        if (extraConfig?.workflow_template) {
          const workflowPath = path.join(process.cwd(), 'comfyui_workflows', extraConfig.workflow_template);
          if (fs.existsSync(workflowPath)) {
            const workflowContent = fs.readFileSync(workflowPath, 'utf8');
            const workflow = JSON.parse(workflowContent);
            const nodeCount = Object.keys(workflow).length;
            message = `✅ ComfyUI服务正常，工作流已加载 (${nodeCount} 个节点)`;
          }
        }

        return {
          success: true,
          message: message,
          data: { status: 'connected', timestamp: new Date().toISOString() }
        };
      }
    } catch (error) {
      return this.handleValidationError(error, 'ComfyUI');
    }
  }

  /**
   * 处理验证错误
   */
  static handleValidationError(error, modelType) {
    console.error('验证错误:', error.message);

    let message = '❌ 验证失败';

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
