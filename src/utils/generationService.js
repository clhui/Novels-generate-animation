/**
 * 🆕 生成服务 - 统一的内容生成框架
 * 支持所月8种生成方式的统一调用
 */

const { ApiConfigDAO } = require('../db/apiConfig');
const { FrameworkIntegrator } = require('./frameworkIntegrator');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

class GenerationService {
  /**
   * 执行内容生成
   * @param {string} apiType - 生成方式（text2text, text2image等）
   * @param {string} configId - API配置ID
   * @param {Object} content - 输入内容
   * @param {Object} options - 生成选项
   * @returns {Promise} { success, data, message }
   */
  static async generate(apiType, configId, content, options = {}) {
    console.log('\n========== 统一生成服务 =========');
    console.log('生成方式:', apiType);
    console.log('配置ID:', configId);

    try {
      // 1. 获取API配置
      const config = ApiConfigDAO.findById(configId);
      if (!config || !config.enabled) {
        throw new Error('配置不存在或已禁用');
      }

      console.log('API配置:', config.name, '(' + config.vendor + ')');

      // 2. 使用框架整合器执行
      const result = await FrameworkIntegrator.executeWithScenario(
        apiType,
        config,
        content,
        options
      );

      if (!result.success) {
        // 如果场景不支持，回退到直接实现
        console.log('📄 场景未实现，使用直接实现...');
        return await this.executeDirectly(apiType, config, content, options);
      }

      return result;
    } catch (error) {
      console.error('❌ 生成失败:', error.message);
      return {
        success: false,
        message: '生成失败: ' + error.message,
        error: error.message
      };
    }
  }

  /**
   * 直接实现生成（简化版）
   */
  static async executeDirectly(apiType, config, content, options = {}) {
    console.log('\n📝 执行直接实现:', apiType);

    try {
      switch (apiType) {
        case 'text2text':
          return await this.generateText(config, content, options);
        case 'text2image':
          return await this.generateImage(config, content, options);
        case 'image2image':
          return await this.generateImageFromImage(config, content, options);
        case 'text2video':
          return await this.generateVideo(config, content, options);
        case 'image2video':
          return await this.generateVideoFromImage(config, content, options);
        case 'text2voice':
        case 'text2audio':
          return await this.generateVoice(config, content, options);
        case 'text2music':
          return await this.generateMusic(config, content, options);
        case 'text2sound':
          return await this.generateSound(config, content, options);
        default:
          throw new Error(`不支持的生成方式: ${apiType}`);
      }
    } catch (error) {
      console.error('❌ 直接实现执行失败:', error.message);
      return {
        success: false,
        message: '生成失败: ' + error.message,
        error: error.message
      };
    }
  }

  /**
   * 文生文
   */
  static async generateText(config, content, options) {
    console.log('\n📝 执行文生文...');
    
    const { prompt, temperature = 0.7, maxTokens = 2000 } = content;

    try {
      let response;
      const { vendor, endpoint, apiKey, modelName, extraConfig } = config;

      switch (vendor) {
        case '阿里云':
          response = await axios.post(endpoint, {
            model: modelName || 'qwen-turbo',
            input: {
              messages: [
                { role: 'system', content: '你是一个有用的助手。' },
                { role: 'user', content: prompt }
              ]
            },
            parameters: { temperature, max_tokens: maxTokens }
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 60000
          });

          if (response.data?.output?.text) {
            return {
              success: true,
              data: {
                text: response.data.output.text,
                tokenUsage: response.data.usage
              },
              message: '✅ 文生文成功'
            };
          }
          break;

        case 'OpenAI':
          response = await axios.post(endpoint || 'https://api.openai.com/v1/chat/completions', {
            model: modelName || 'gpt-3.5-turbo',
            messages: [{ role: 'user', content: prompt }],
            temperature,
            max_tokens: maxTokens
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 60000
          });

          if (response.data?.choices?.[0]?.message?.content) {
            return {
              success: true,
              data: {
                text: response.data.choices[0].message.content,
                tokenUsage: response.data.usage
              },
              message: '✅ 文生文成功'
            };
          }
          break;

        default:
          throw new Error(`不支持的厂商: ${vendor}`);
      }

      throw new Error('API返回格式异常');
    } catch (error) {
      throw error;
    }
  }

  /**
   * 文生图
   */
  static async generateImage(config, content, options) {
    console.log('\n🖼️ 执行文生图...');
    
    const { prompt, size = '1024x1024', quality = 'standard' } = content;

    try {
      const { vendor, endpoint, apiKey, modelName } = config;

      switch (vendor) {
        case '阿里云':
          // 阿里云异步API
          const imageResp = await axios.post(endpoint, {
            model: modelName || 'wan2.5-t2i-preview',
            input: { prompt },
            parameters: { size: size.replace('x', '*'), n: 1 }
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
              'X-DashScope-Async': 'enable'
            },
            timeout: 10000
          });

          if (imageResp.data?.output?.task_id) {
            const taskId = imageResp.data.output.task_id;
            console.log('⏳ 任务ID:', taskId, '开始轮询...');

            // 轮询获取结果
            const result = await this.pollAlibabaTask(endpoint, taskId, apiKey, modelName);
            return {
              success: true,
              data: result,
              message: '✅ 文生图成功'
            };
          }
          break;

        case 'OpenAI':
          const imageResp2 = await axios.post(endpoint || 'https://api.openai.com/v1/images/generations', {
            model: modelName || 'dall-e-3',
            prompt,
            size: size.includes('x') ? size : '1024x1024',
            quality,
            n: 1
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 30000
          });

          if (imageResp2.data?.data?.[0]?.url) {
            return {
              success: true,
              data: {
                urls: imageResp2.data.data.map(d => d.url),
                revised_prompt: imageResp2.data.data[0].revised_prompt
              },
              message: '✅ 文生图成功'
            };
          }
          break;

        default:
          throw new Error(`不支持的厂商: ${vendor}`);
      }

      throw new Error('API返回格式异常');
    } catch (error) {
      throw error;
    }
  }

  /**
   * 轮询阿里云异步任务
   */
  static async pollAlibabaTask(endpoint, taskId, apiKey, modelName, maxRetries = 60) {
    const retryInterval = 10000; // 10秒

    for (let i = 0; i < maxRetries; i++) {
      if (i > 0) {
        await new Promise(resolve => setTimeout(resolve, retryInterval));
      }

      try {
        const queryEndpoint = `https://dashscope.aliyuncs.com/api/v1/tasks/${taskId}`;
        const queryResp = await axios.post(queryEndpoint, {}, {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: 10000
        });

        const taskStatus = queryResp.data?.output?.task_status;
        console.log(`  第 ${i + 1} 次查询，状态: ${taskStatus}`);

        if (taskStatus === 'SUCCEEDED') {
          return {
            urls: queryResp.data?.output?.results?.map(r => r.url) || [],
            task_status: 'SUCCEEDED'
          };
        } else if (taskStatus === 'FAILED') {
          throw new Error(`任务失败: ${queryResp.data?.output?.message}`);
        }
      } catch (error) {
        if (error.response?.status === 404) {
          continue;
        }
        throw error;
      }
    }

    throw new Error('任务超时');
  }

  /**
   * 图生图（暂未实现）
   */
  static async generateImageFromImage(config, content, options) {
    console.log('\n🖼️→🖼️ 执行图生图...');
    return {
      success: false,
      message: '⚠️ 图生图功能暂未实现'
    };
  }

  /**
   * 文生视频（暂未实现）
   */
  static async generateVideo(config, content, options) {
    console.log('\n📝→🎬 执行文生视频...');
    return {
      success: false,
      message: '⚠️ 文生视频功能暂未实现'
    };
  }

  /**
   * 图生视频（暂未实现）
   */
  static async generateVideoFromImage(config, content, options) {
    console.log('\n🖼️→🎬 执行图生视频...');
    return {
      success: false,
      message: '⚠️ 图生视频功能暂未实现'
    };
  }

  /**
   * 文生语音
   */
  static async generateVoice(config, content, options) {
    console.log('\n🎤 执行文生语音...');
    
    const { text, voice = 'alloy' } = content;

    try {
      const { vendor, endpoint, apiKey, modelName } = config;

      switch (vendor) {
        case '阿里云':
          const ttsResp = await axios.post(endpoint, {
            model: modelName || 'qwen3-tts-flash',
            input: { text }
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 30000
          });

          if (ttsResp.data?.output?.audio_url) {
            return {
              success: true,
              data: {
                audioUrl: ttsResp.data.output.audio_url
              },
              message: '✅ 文生语音成功'
            };
          }
          break;

        case 'OpenAI':
          const ttsResp2 = await axios.post(endpoint || 'https://api.openai.com/v1/audio/speech', {
            model: modelName || 'tts-1',
            input: text,
            voice
          }, {
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 30000,
            responseType: 'arraybuffer'
          });

          if (ttsResp2.data && ttsResp2.data.length > 0) {
            // 保存音频文件
            const fileName = `audio_${Date.now()}.mp3`;
            const filePath = path.join(process.cwd(), 'public', 'assets', fileName);
            fs.writeFileSync(filePath, ttsResp2.data);

            return {
              success: true,
              data: {
                audioUrl: `/assets/${fileName}`
              },
              message: '✅ 文生语音成功'
            };
          }
          break;

        default:
          throw new Error(`不支持的厂商: ${vendor}`);
      }

      throw new Error('API返回格式异常');
    } catch (error) {
      throw error;
    }
  }

  /**
   * 文生音乐（暂未实现）
   */
  static async generateMusic(config, content, options) {
    console.log('\n🎵 执行文生音乐...');
    return {
      success: false,
      message: '⚠️ 文生音乐功能暂未实现'
    };
  }

  /**
   * 文生音效（暂未实现）
   */
  static async generateSound(config, content, options) {
    console.log('\n🔊 执行文生音效...');
    return {
      success: false,
      message: '⚠️ 文生音效功能暂未实现'
    };
  }
}

module.exports = { GenerationService };
