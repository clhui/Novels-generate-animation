/**
 * ComfyUI 配置管理器
 * 管理不同场景（图片、语音、视频等）的工作流配置
 */

const fs = require('fs');
const path = require('path');
const ComfyUIManager = require('./comfyUIManager');

class ComfyUIConfigManager {
  constructor() {
    this.configs = new Map(); // promptId -> { apiType, config, workflow }
    this.workflowsDir = path.join(process.cwd(), 'comfyui_workflows');
    this.manager = null;
  }

  /**
   * 初始化管理器
   * 注意：即使 ComfyUI 离线也不会抛错，这样可以继续编辑工作流配置
   */
  async initialize(endpoint = 'http://127.0.0.1:8188') {
    this.manager = new ComfyUIManager(endpoint);
    
    // 验证服务连接（非关键操作，不中断初始化）
    try {
      const health = await this.manager.healthCheck();
      if (health.success) {
        console.log('✅ ComfyUI 管理器初始化成功');
      } else {
        console.warn('⚠️ 无法连接到 ComfyUI 服务，某些功能将不可用: ' + health.message);
        console.warn('⚠️ 但仍可编辑已保存的工作流配置');
      }
    } catch (error) {
      console.warn('⚠️ ComfyUI 连接检查失败，将在后续请求时重试: ' + error.message);
    }

    return this;
  }

  /**
   * 生成文生图内容
   */
  async generateImage(prompt, config, options = {}) {
    console.log('\n🎨 执行文生图...');
    console.log(`   提示词: ${prompt.substring(0, 50)}...`);

    const workflow = await this._prepareWorkflow(
      config.extraConfig?.workflow || 'text2image_sdxl_base.json',
      {
        positive_prompt: prompt,
        negative_prompt: options.negativePrompt || 'low quality, blurry',
        seed: options.seed || -1,
        steps: options.steps || 20,
        cfg: options.cfg || 7.5,
        sampler_name: options.sampler || 'euler',
        scheduler: options.scheduler || 'normal'
      }
    );

    if (!workflow.success) {
      return {
        success: false,
        message: workflow.message
      };
    }

    const result = await this.manager.executeWorkflow(workflow.workflow);
    
    if (result.success) {
      // 处理图片输出
      const imageUrls = this._extractImageUrls(result.outputs);
      return {
        success: true,
        images: imageUrls,
        promptId: result.promptId
      };
    }

    return result;
  }

  /**
   * 生成图生图内容
   */
  async generateImageFromImage(imageInput, prompt, config, options = {}) {
    console.log('\n🎨 执行图生图...');
    console.log(`   输入图片: ${imageInput}`);
    console.log(`   修改提示: ${prompt.substring(0, 50)}...`);

    const workflow = await this._prepareWorkflow(
      config.extraConfig?.workflow || 'image2image_sdxl.json',
      {
        image_input: imageInput,
        positive_prompt: prompt,
        negative_prompt: options.negativePrompt || 'low quality',
        strength: options.strength || 0.7,
        seed: options.seed || -1,
        steps: options.steps || 20,
        cfg: options.cfg || 7.5
      }
    );

    if (!workflow.success) {
      return {
        success: false,
        message: workflow.message
      };
    }

    const result = await this.manager.executeWorkflow(workflow.workflow);
    
    if (result.success) {
      const imageUrls = this._extractImageUrls(result.outputs);
      return {
        success: true,
        images: imageUrls,
        promptId: result.promptId
      };
    }

    return result;
  }

  /**
   * 生成语音
   */
  async generateVoice(text, config, options = {}) {
    console.log('\n🎤 执行文生语音...');
    console.log(`   文本: ${text.substring(0, 50)}...`);

    const workflow = await this._prepareWorkflow(
      config.extraConfig?.workflow || 'voice_generation.json',
      {
        text: text,
        voice_preset: options.voice || config.extraConfig?.voice_preset || 'nova',
        voice_speed: options.speed || config.extraConfig?.voice_speed || 1.0,
        language: options.language || config.extraConfig?.language || 'zh'
      }
    );

    if (!workflow.success) {
      return {
        success: false,
        message: workflow.message
      };
    }

    const result = await this.manager.executeWorkflow(workflow.workflow);
    
    if (result.success) {
      const audioUrls = this._extractAudioUrls(result.outputs);
      return {
        success: true,
        audios: audioUrls,
        promptId: result.promptId
      };
    }

    return result;
  }

  /**
   * 生成音乐
   */
  async generateMusic(prompt, config, options = {}) {
    console.log('\n🎵 执行文生音乐...');
    console.log(`   提示词: ${prompt.substring(0, 50)}...`);

    const workflow = await this._prepareWorkflow(
      config.extraConfig?.workflow || 'music_generation.json',
      {
        prompt: prompt,
        duration: options.duration || config.extraConfig?.default_duration || 30,
        temperature: options.temperature || config.extraConfig?.temperature || 0.7,
        cfg: options.cfg || config.extraConfig?.cfg || 7.5
      }
    );

    if (!workflow.success) {
      return {
        success: false,
        message: workflow.message
      };
    }

    const result = await this.manager.executeWorkflow(workflow.workflow);
    
    if (result.success) {
      const audioUrls = this._extractAudioUrls(result.outputs);
      return {
        success: true,
        audios: audioUrls,
        promptId: result.promptId
      };
    }

    return result;
  }

  /**
   * 生成音效
   */
  async generateSound(prompt, config, options = {}) {
    console.log('\n🔊 执行文生音效...');
    console.log(`   提示词: ${prompt.substring(0, 50)}...`);

    const workflow = await this._prepareWorkflow(
      config.extraConfig?.workflow || 'sound_generation.json',
      {
        prompt: prompt,
        duration: options.duration || config.extraConfig?.default_duration || 10,
        quality: options.quality || 'high'
      }
    );

    if (!workflow.success) {
      return {
        success: false,
        message: workflow.message
      };
    }

    const result = await this.manager.executeWorkflow(workflow.workflow);
    
    if (result.success) {
      const audioUrls = this._extractAudioUrls(result.outputs);
      return {
        success: true,
        audios: audioUrls,
        promptId: result.promptId
      };
    }

    return result;
  }

  /**
   * 准备工作流 - 加载模板并注入参数
   */
  async _prepareWorkflow(workflowPath, parameters) {
    try {
      const fullPath = path.join(this.workflowsDir, workflowPath);

      if (!fs.existsSync(fullPath)) {
        return {
          success: false,
          message: `工作流文件不存在: ${workflowPath}`
        };
      }

      let workflow = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
      
      // 深拷贝，避免修改原模板
      workflow = JSON.parse(JSON.stringify(workflow));

      // 注入参数
      workflow = this._injectParameters(workflow, parameters);

      return {
        success: true,
        workflow: workflow
      };
    } catch (error) {
      return {
        success: false,
        message: `准备工作流失败: ${error.message}`
      };
    }
  }

  /**
   * 注入工作流参数
   * 根据节点类型智能注入对应参数
   */
  _injectParameters(workflow, parameters) {
    for (const [nodeId, node] of Object.entries(workflow)) {
      if (!node.inputs) continue;

      const classType = node.class_type?.toLowerCase() || '';

      // 文生图节点
      if (parameters.positive_prompt && (classType.includes('clip') || classType.includes('text'))) {
        // 查找正向提示词节点
        if (node.inputs.text !== undefined) {
          node.inputs.text = parameters.positive_prompt;
        }
      }

      if (parameters.negative_prompt && classType.includes('clip')) {
        if (node.inputs.text !== undefined && nodeId !== Object.keys(workflow).find(k => 
          workflow[k].inputs.text === parameters.positive_prompt)) {
          node.inputs.text = parameters.negative_prompt;
        }
      }

      // 图生图 - 图片加载节点
      if (parameters.image_input && (classType.includes('loaderimag') || classType.includes('load_image'))) {
        // 注入图片路径到图片加载节点
        if (node.inputs.image !== undefined) {
          node.inputs.image = parameters.image_input;
        }
        if (node.inputs.image_path !== undefined) {
          node.inputs.image_path = parameters.image_input;
        }
      }

      // 图生图 - 强度参数（用于控制原图保留度）
      if (parameters.strength && (classType.includes('sampler') || classType.includes('ksampler'))) {
        if (node.inputs.denoise !== undefined) {
          node.inputs.denoise = parameters.strength;
        }
        if (node.inputs.strength !== undefined) {
          node.inputs.strength = parameters.strength;
        }
      }

      // 采样器参数
      if (classType.includes('sampler') || classType.includes('ksampler')) {
        if (parameters.seed !== undefined && node.inputs.seed !== undefined) {
          node.inputs.seed = parameters.seed;
        }
        if (parameters.steps !== undefined && node.inputs.steps !== undefined) {
          node.inputs.steps = parameters.steps;
        }
        if (parameters.cfg !== undefined && node.inputs.cfg !== undefined) {
          node.inputs.cfg = parameters.cfg;
        }
        if (parameters.sampler_name !== undefined && node.inputs.sampler_name !== undefined) {
          node.inputs.sampler_name = parameters.sampler_name;
        }
        if (parameters.scheduler !== undefined && node.inputs.scheduler !== undefined) {
          node.inputs.scheduler = parameters.scheduler;
        }
      }

      // 语音参数
      if (classType.includes('tts')) {
        if (parameters.text !== undefined && node.inputs.text !== undefined) {
          node.inputs.text = parameters.text;
        }
        if (parameters.voice_preset !== undefined && node.inputs.voice !== undefined) {
          node.inputs.voice = parameters.voice_preset;
        }
        if (parameters.voice_speed !== undefined && node.inputs.speed !== undefined) {
          node.inputs.speed = parameters.voice_speed;
        }
      }

      // 音乐生成参数
      if (classType.includes('stableaudio') || classType.includes('music')) {
        if (parameters.duration !== undefined && node.inputs.duration !== undefined) {
          node.inputs.duration = parameters.duration;
        }
      }

      // 音效生成参数
      if (classType.includes('audioldm') || classType.includes('sound')) {
        if (parameters.prompt !== undefined && node.inputs.prompt !== undefined) {
          node.inputs.prompt = parameters.prompt;
        }
      }
    }

    return workflow;
  }

  /**
   * 提取图片输出 URL
   */
  _extractImageUrls(outputs) {
    const imageUrls = [];

    for (const [nodeId, output] of Object.entries(outputs)) {
      if (output.images) {
        for (const image of output.images) {
          const url = this.manager.getImageUrl(image.filename, image.subfolder);
          imageUrls.push({
            filename: image.filename,
            url: url
          });
        }
      }
    }

    return imageUrls;
  }

  /**
   * 提取音频输出 URL
   */
  _extractAudioUrls(outputs) {
    const audioUrls = [];

    for (const [nodeId, output] of Object.entries(outputs)) {
      if (output.audio || output.audios) {
        const audioFiles = output.audio || output.audios;
        
        for (const audio of audioFiles) {
          const filename = typeof audio === 'string' ? audio : audio.filename;
          // ComfyUI 音频文件通过特定的查看端点访问
          const url = `${this.manager.baseUrl}/view?filename=${filename}&type=output`;
          audioUrls.push({
            filename: filename,
            url: url
          });
        }
      }
    }

    return audioUrls;
  }

  /**
   * 获取执行进度
   */
  getProgress(promptId) {
    return this.configs.get(promptId) || null;
  }

  /**
   * 清理已完成的任务记录
   */
  cleanup(promptId) {
    this.configs.delete(promptId);
  }
}

module.exports = ComfyUIConfigManager;
