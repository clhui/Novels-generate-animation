/**
 * ComfyUI 音频生成服务
 * 支持语音、音乐、音效的生成
 */

const axios = require('axios');
const fs = require('fs');
const path = require('path');

class ComfyUIAudioService {
  /**
   * 根据分类和模型名称获取工作流文件名
   * @private
   */
  static getWorkflowFileName(category, modelName) {
    // 语音模不同版本
    if (category === 'voice') {
      if (modelName?.includes('indextts') || modelName?.includes('IndexTTS')) {
        return 'voice_generation_indextts.json';
      }
      return 'voice_generation.json';
    }
      
    // 优先级：其他类型使用默认工作流
    return `${category}_generation.json`;
  }
  
  /**
   * 通过 ComfyUI u751f成音频
   * @param {string} prompt - 生成提示詞
   * @param {string} category - 音频分策：voice/music/sound
   * @param {Object} config - API配置
   * @param {Object} options - 生成选项
   * @returns {Promise<{success:boolean, filepath:string, filename:string}>}
   */
  static async generateAudio(prompt, category, config, options = {}) {
    try {
      const comfyUrl = config.endpoint;  // 例如：http://127.0.0.1:8188
      
      console.log(`\n========== ComfyUI ${category}生成 =========`);
      console.log(`提示词: ${prompt.substring(0, 100)}...`);
      console.log(`配置: ${config.name}`);

      // 加载对应的工作流模板
      const workflowFileName = this.getWorkflowFileName(category, config.modelName);
      const workflowPath = path.join(__dirname, '../../comfyui_workflows', workflowFileName);
      
      if (!fs.existsSync(workflowPath)) {
        throw new Error(`工作流文件不存在: ${workflowPath}`);
      }

      let workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf-8'));
      console.log(`✅ 工作流已加载: ${workflowPath}`);

      // 根据分类注入提示词和配置
      const timestamp = Date.now();
      const assetId = options.assetId || 'asset';

      if (category === 'voice') {
        // 语音生成配置
        const voicePreset = config.extraConfig?.voice_preset || 'nova';
        const voiceSpeed = config.extraConfig?.voice_speed || 1.0;
        const language = config.extraConfig?.language || 'zh';
        const isIndexTTS = config.modelName?.includes('indextts') || config.modelName?.includes('IndexTTS');
        
        if (isIndexTTS) {
          // IndexTTS 配置
          workflow['2'].inputs.text = prompt;
          workflow['2'].inputs.speaker = voicePreset;  // IndexTTS 讲者：gymnast, soldier 等
          workflow['2'].inputs.speed = voiceSpeed;
          workflow['2'].inputs.language = language;
          workflow['2'].inputs.seed = Math.floor(Math.random() * 100000);
          workflow['3'].inputs.filename_prefix = `voice_${assetId}_${timestamp}`;
          
          console.log(`🎤 IndexTTS 配置: 讲者=${voicePreset}, 语速=${voiceSpeed}x, 语言=${language}`);
        } else {
          // 通用 TTSNode 配置
          workflow['2'].inputs.text = prompt;
          workflow['3'].inputs.text = prompt;
          workflow['3'].inputs.voice = voicePreset;
          workflow['3'].inputs.speed = voiceSpeed;
          workflow['3'].inputs.language = language;
          workflow['5'].inputs.filename_prefix = `voice_${assetId}_${timestamp}`;
          
          console.log(`🎤 语音配置: 声色=${voicePreset}, 语速=${voiceSpeed}x, 语言=${language}`);
        }
      } else if (category === 'music') {
        // 音乐生成配置
        const duration = options.duration || config.extraConfig?.default_duration || 30;
        const temperature = options.temperature || config.extraConfig?.temperature || 0.7;
        const cfg = options.cfg || config.extraConfig?.cfg || 7.5;
        
        // 更新工作流节点
        workflow['2'].inputs.positive = prompt;
        workflow['2'].inputs.duration = duration;
        workflow['2'].inputs.temperature = temperature;
        workflow['3'].inputs.seed = Math.floor(Math.random() * 100000);
        workflow['3'].inputs.cfg = cfg;
        workflow['4'].inputs.filename_prefix = `music_${assetId}_${timestamp}`;
        
        console.log(`🎼 音乐配置: 时长=${duration}s, 创意度=${temperature}, CFG=${cfg}`);
        
      } else if (category === 'sound') {
        // 音效生成配置
        const duration = options.duration || config.extraConfig?.default_duration || 5;
        const cfg = options.cfg || config.extraConfig?.cfg || 7.5;
        
        // 更新工作流节点
        workflow['2'].inputs.text = prompt;
        workflow['3'].inputs.duration = duration;
        workflow['3'].inputs.cfg = cfg;
        workflow['3'].inputs.seed = Math.floor(Math.random() * 100000);
        workflow['4'].inputs.filename_prefix = `sound_${assetId}_${timestamp}`;
        
        console.log(`🔊 音效配置: 时长=${duration}s, CFG=${cfg}`);
      }

      // 提交工作流到 ComfyUI
      console.log(`📤 向 ComfyUI 提交任务...`);
      const submitResponse = await axios.post(
        `${comfyUrl}/prompt`,
        { prompt: workflow },
        { timeout: 30000 }
      );
      
      const promptId = submitResponse.data.prompt_id;
      console.log(`✅ 任务已提交，ID: ${promptId}`);

      // 轮询查询结果
      const result = await this.pollResult(promptId, comfyUrl, category, 300);
      
      if (!result.success) {
        throw new Error(`生成超时或失败`);
      }
      
      console.log(`✅ ${category}生成成功！`);
      console.log(`📁 文件: ${result.filename}`);
      console.log(`========== 生成完成 =========\n`);
      
      return result;

    } catch (error) {
      console.error(`\n❌ ComfyUI ${category}生成失败:`, error.message);
      throw error;
    }
  }

  /**
   * 轮询 ComfyUI 生成结果
   * @private
   */
  static async pollResult(promptId, comfyUrl, category, maxWaitSeconds = 300) {
    const POLL_INTERVAL = 2;  // 2秒轮询一次
    
    let elapsed = 0;
    const startTime = Date.now();
    
    while (elapsed < maxWaitSeconds) {
      try {
        const queryResponse = await axios.get(
          `${comfyUrl}/history/${promptId}`,
          { timeout: 10000 }
        );
        
        const history = queryResponse.data[promptId];
        
        if (history && history.outputs) {
          // 查找音频输出节点
          const outputs = history.outputs;
          
          for (const nodeId in outputs) {
            const output = outputs[nodeId];
            
            // 检查是否有音频输出
            if (output.audio || output.audios) {
              const audioFiles = output.audio || output.audios;
              
              if (Array.isArray(audioFiles) && audioFiles.length > 0) {
                const filename = audioFiles[0];
                const filepath = `${comfyUrl}/view?filename=${filename}`;
                
                console.log(`✅ 找到输出: ${filename}`);
                
                return {
                  success: true,
                  filepath: filepath,
                  filename: filename,
                  category: category,
                  promptId: promptId,
                  generatedTime: Date.now() - startTime
                };
              }
            }
          }
        }
        
        // 还在处理中，继续轮询
        elapsed = Math.floor((Date.now() - startTime) / 1000);
        const progress = Math.round((elapsed / maxWaitSeconds) * 100);
        process.stdout.write(`\r⏳ ${category}生成中... ${elapsed}/${maxWaitSeconds}s (${progress}%)`);
        
        // 等待后重试
        await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL * 1000));
        
      } catch (error) {
        // 404 表示任务还没有完成，继续轮询
        if (error.response?.status === 404) {
          elapsed = Math.floor((Date.now() - startTime) / 1000);
          await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL * 1000));
        } else {
          throw error;
        }
      }
    }
    
    // 超时
    console.log('\n');
    throw new Error(`${category}生成超时（超过${maxWaitSeconds}秒）`);
  }
}

module.exports = ComfyUIAudioService;
