const axios = require('axios');
const { db } = require('../db/sqlite');

/**
 * AI 调用编排器
 * 负责选择最佳 API 并执行调用，统一管理 prompt 和结果解析
 */
class AIOrchestrator {
  /**
   * 获取最佳可用适配器配置
   */
  getBestConfig(scenario) {
    const configs = db.prepare("SELECT * FROM api_configs WHERE status = 'active'").all();
    const parsed = configs.map((c) => ({
      ...c,
      capabilities: c.capabilities ? JSON.parse(c.capabilities) : [],
    }));

    // 优先找默认配置
    const defaultConfig = parsed.find((c) => c.is_default);
    if (defaultConfig && defaultConfig.capabilities.includes(scenario)) {
      return defaultConfig;
    }

    // 否则找第一个支持的配置
    const supported = parsed.find((c) => c.capabilities.includes(scenario));
    return supported || null;
  }

  /**
   * 分析小说
   */
  async analyzeNovel(content, novelId) {
    const config = this.getBestConfig('text2text');
    if (!config) throw new Error('没有可用的文生文 API 配置');

    const prompt = `你是一位资深动画编剧。请分析以下小说内容，提取：
1. 故事结构（起因-发展-高潮-结局）
2. 角色列表（姓名、性格、外貌、关系）
3. 世界观设定
4. 适合的动画艺术风格
5. 情节摘要

请以 JSON 格式返回结果。

小说内容：
${content.substring(0, 8000)}`;

    const result = await this.callAI(config, prompt);
    return this.parseJSON(result, { structure: {}, characters: [], worldbuilding: {}, artStyle: '', summary: '' });
  }

  /**
   * 拆分剧集
   */
  async splitEpisodes(project, onProgress) {
    const config = this.getBestConfig('text2text');
    if (!config) throw new Error('没有可用的文生文 API 配置');

    const analysis = project.analysis_data ? JSON.parse(project.analysis_data) : {};
    const prompt = `根据以下小说信息和结构分析，将故事拆分为 3-5 集动画剧集：
每集需包含：标题、内容摘要、关键情节、时长建议（3-5分钟）。

小说信息：
标题：${project.title}
类型：${project.genre || '未知'}
内容摘要：${analysis.summary || project.content?.substring(0, 2000)}

请以 JSON 数组格式返回：[{"title":"...", "summary":"...", "content":"...", "duration": 240}]`;

    const result = await this.callAI(config, prompt);
    return this.parseJSON(result, [{ title: '第一集', summary: '内容摘要', content: '', duration: 240 }]);
  }

  /**
   * 生成分镜
   */
  async generateStoryboard(episode, project) {
    const config = this.getBestConfig('text2text');
    if (!config) throw new Error('没有可用的文生文 API 配置');

    const prompt = `你是一位动画分镜师。请为以下剧集生成详细分镜：
每个分镜需包含：镜头标题、场景描述、对白/旁白、画面构图描述、AI绘画提示词（英文）、时长（秒）。

剧集：${episode.title}
内容：${episode.content || episode.summary || ''}

生成 3-6 个分镜。以 JSON 数组返回：[{"title":"...", "description":"...", "script":"...", "prompt":"...", "duration": 5}]`;

    const result = await this.callAI(config, prompt);
    return this.parseJSON(result, [{ title: '分镜', description: '', script: '', prompt: '', duration: 5 }]);
  }

  /**
   * 生成动画
   */
  async generateAnimation(scene, project) {
    const config = this.getBestConfig('text2video') || this.getBestConfig('text2image');
    if (!config) throw new Error('没有可用的文生视频/文生图 API 配置');

    let result;
    if (config.model_type === 'comfyui') {
      result = await this.callComfyUI(config, scene.prompt || scene.description);
    } else {
      result = await this.callAIImage(config, scene.prompt || scene.description);
    }

    return { path: result.path || result.url || '' };
  }

  /**
   * 生成配音
   */
  async generateAudio(scene, characters, project) {
    const config = this.getBestConfig('text2voice');
    if (!config) return { path: '' };

    const dialogue = scene.script || scene.description || '';
    const result = await this.callAIAudio(config, dialogue);
    return { path: result.path || result.url || '' };
  }

  /**
   * 通用 AI 文本调用
   * 优先使用遗留适配器系统，降级为直接 HTTP 调用
   */
  async callAI(config, prompt) {
    try {
      const { smartCall } = require('./adapters/bridge');
      return await smartCall(config, 'text2text', prompt);
    } catch {
      // 降级：直接 HTTP 调用
      return await this._directCall(config, prompt);
    }
  }

  /**
   * 直接 HTTP 调用（降级路径）
   */
  async _directCall(config, prompt) {
    const endpoint = config.endpoint || this.getDefaultEndpoint(config.model_type);
    const apiKey = config.api_key;
    const model = config.model || this.getDefaultModel(config.model_type);

    if (config.model_type === 'openai' || config.model_type === 'deepseek') {
      const res = await axios.post(
        `${endpoint}/chat/completions`,
        { model, messages: [{ role: 'user', content: prompt }], max_tokens: 4096 },
        { headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, timeout: 120000 }
      );
      return res.data.choices?.[0]?.message?.content || '';
    }

    if (config.model_type === 'anthropic') {
      const res = await axios.post(
        `${endpoint}/messages`,
        { model, max_tokens: 4096, messages: [{ role: 'user', content: prompt }] },
        { headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' }, timeout: 120000 }
      );
      return res.data.content?.[0]?.text || '';
    }

    if (config.model_type === 'alibaba') {
      const res = await axios.post(
        `${endpoint}/compatible-mode/v1/chat/completions`,
        { model, messages: [{ role: 'user', content: prompt }], max_tokens: 4096 },
        { headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, timeout: 120000 }
      );
      return res.data.choices?.[0]?.message?.content || '';
    }

    throw new Error(`不支持的模型类型: ${config.model_type}`);
  }

  /**
   * AI 图像/视频生成调用
   */
  async callAIImage(config, prompt) {
    try {
      const { smartCall } = require('./adapters/bridge');
      const result = await smartCall(config, 'text2image', prompt);
      return { path: result?.url || result?.path || '', url: result?.url || '' };
    } catch {
      return { path: '', url: '' };
    }
  }

  /**
   * AI 音频生成调用
   */
  async callAIAudio(config, text) {
    try {
      const { smartCall } = require('./adapters/bridge');
      const result = await smartCall(config, 'text2voice', text);
      return { path: result?.url || result?.path || '', url: result?.url || '' };
    } catch {
      return { path: '', url: '' };
    }
  }

  /**
   * ComfyUI 调用 — 使用真实 ComfyUI 服务
   */
  async callComfyUI(config, prompt) {
    try {
      const comfyui = require('./comfyuiRealService');
      // 构建简单 workflow（实际应使用 workflow 模板）
      const workflow = this._buildBasicWorkflow(prompt, config);
      const result = await comfyui.submitAndWait(workflow, {});
      return {
        path: result.images?.[1] || result.images?.[0] || '',
        url: result.images?.[0] || '',
      };
    } catch (err) {
      console.warn(`[Orchestrator] ComfyUI 调用失败: ${err.message}`);
      return { path: '', url: '' };
    }
  }

  /**
   * 构建基础 ComfyUI workflow（文生图）
   */
  _buildBasicWorkflow(prompt, config) {
    // 使用 ComfyUI 默认文生图 workflow 结构
    return {
      "3": { "class_type": "KSampler", "inputs": { "seed": Math.floor(Math.random() * 999999999), "steps": 20, "cfg": 7, "sampler_name": "euler", "scheduler": "normal", "denoise": 1, "model": ["4", 0], "positive": ["6", 0], "negative": ["7", 0], "latent_image": ["5", 0] } },
      "4": { "class_type": "CheckpointLoaderSimple", "inputs": { "ckpt_name": config.model || "sd_xl_base_1.0.safetensors" } },
      "5": { "class_type": "EmptyLatentImage", "inputs": { "width": 1024, "height": 576, "batch_size": 1 } },
      "6": { "class_type": "CLIPTextEncode", "inputs": { "text": `${prompt}, masterpiece, best quality, cinematic lighting, 4k, highly detailed`, "clip": ["4", 1] } },
      "7": { "class_type": "CLIPTextEncode", "inputs": { "text": "blurry, low quality, worst quality, deformed, ugly", "clip": ["4", 1] } },
      "8": { "class_type": "VAEDecode", "inputs": { "samples": ["3", 0], "vae": ["4", 2] } },
      "9": { "class_type": "SaveImage", "inputs": { "filename_prefix": "novel_anim", "images": ["8", 0] } },
    };
  }

  /**
   * 获取默认端点
   */
  getDefaultEndpoint(modelType) {
    const endpoints = {
      openai: 'https://api.openai.com/v1',
      alibaba: 'https://dashscope.aliyuncs.com',
      anthropic: 'https://api.anthropic.com',
      deepseek: 'https://api.deepseek.com/v1',
    };
    return endpoints[modelType] || '';
  }

  /**
   * 获取默认模型
   */
  getDefaultModel(modelType) {
    const models = {
      openai: 'gpt-4o',
      alibaba: 'qwen-max',
      anthropic: 'claude-sonnet-4-20250514',
      deepseek: 'deepseek-chat',
    };
    return models[modelType] || '';
  }

  /**
   * 安全解析 JSON
   */
  parseJSON(text, fallback) {
    try {
      // 尝试提取 JSON
      const match = text.match(/```(?:json)?\s*([\s\S]*?)```/) || text.match(/(\[[\s\S]*\])/) || text.match(/(\{[\s\S]*\})/);
      const jsonStr = match ? match[1] : text;
      return JSON.parse(jsonStr.trim());
    } catch {
      console.warn('[Orchestrator] JSON 解析失败，使用 fallback');
      return fallback;
    }
  }
}

module.exports = new AIOrchestrator();
