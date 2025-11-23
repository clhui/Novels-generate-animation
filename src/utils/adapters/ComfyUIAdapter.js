const axios = require('axios');
const fs = require('fs');
const path = require('path');
const APIAdapter = require('./APIAdapter');

/**
 * ComfyUI 本地工作流适配器
 * 支持：文生图、TTS、音乐生成、音效生成等工作流
 * 特性：
 *   - 动态工作流加载
 *   - 参数节点 ID 映射
 *   - 异步任务轮询
 *   - 工作流验证
 */
class ComfyUIAdapter extends APIAdapter {
  constructor() {
    super();
    this.workflowsCache = null;
    this.workflowTemplatesPath = path.join(
      __dirname,
      '../../..',
      'comfyui_workflows'
    );
  }

  /**
   * 获取适配器信息
   */
  getAdapterInfo() {
    return {
      name: 'ComfyUI Local',
      version: '1.0.0',
      description: '本地 ComfyUI 工作流适配器，支持文生图、TTS、音乐生成等',
      supportedApiTypes: [
        'text2image',
        'text2voice',
        'text2music',
        'text2sound'
      ],
      documentation: 'https://github.com/comfyanonymous/ComfyUI',
      provider: 'Local ComfyUI',
      isLocal: true
    };
  }

  /**
   * 加载所有工作流模板
   */
  loadWorkflows() {
    if (this.workflowsCache) {
      return this.workflowsCache;
    }

    try {
      const workflowsPath = path.join(this.workflowTemplatesPath, 'workflows.json');
      const content = fs.readFileSync(workflowsPath, 'utf-8');
      this.workflowsCache = JSON.parse(content);
      return this.workflowsCache;
    } catch (error) {
      throw new Error(`加载工作流失败: ${error.message}`);
    }
  }

  /**
   * 获取指定工作流的模板
   */
  getWorkflowTemplate(workflowId) {
    const workflows = this.loadWorkflows();
    const workflow = workflows.find(w => w.id === workflowId);

    if (!workflow) {
      throw new Error(`工作流不存在: ${workflowId}`);
    }

    try {
      const templatePath = path.join(
        this.workflowTemplatesPath,
        workflow.filename
      );
      const content = fs.readFileSync(templatePath, 'utf-8');
      return JSON.parse(content);
    } catch (error) {
      throw new Error(`加载工作流模板失败: ${error.message}`);
    }
  }

  /**
   * 按类别获取工作流列表
   */
  getWorkflowsByCategory(category) {
    const workflows = this.loadWorkflows();
    return workflows.filter(w => w.category === category);
  }

  /**
   * 验证 API 连接
   * 检查 ComfyUI 服务是否运行
   */
  async validateConnection(config) {
    const {
      endpoint = 'http://127.0.0.1:8188',
      workflowId = 'text2image_sdxl_base'
    } = config;

    // 验证必填字段
    if (!endpoint || !endpoint.trim()) {
      return {
        success: false,
        message: 'ComfyUI 端点 URL 不能为空',
        code: 'MISSING_ENDPOINT'
      };
    }

    try {
      // 1. 检查服务可用性
      const healthResponse = await axios.get(`${endpoint}/api/status`, {
        timeout: 5000
      });

      if (!healthResponse.data) {
        return {
          success: false,
          message: 'ComfyUI 服务无响应',
          code: 'SERVICE_UNAVAILABLE'
        };
      }

      // 2. 验证工作流是否存在
      const template = this.getWorkflowTemplate(workflowId);

      return {
        success: true,
        message: 'ComfyUI 服务验证成功',
        data: {
          endpoint: endpoint,
          workflowId: workflowId,
          status: healthResponse.data,
          template: {
            nodeCount: Object.keys(template).length,
            workflowName: this._getWorkflowName(workflowId)
          }
        }
      };
    } catch (error) {
      return this._handleError(error, 'ComfyUI 服务验证失败');
    }
  }

  /**
   * 验证用户输入
   */
  validateUserInput(userInput) {
    const { prompt, workflowId, nodeMapping } = userInput;
    const errors = [];

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      errors.push('提示词不能为空');
    }

    if (!workflowId || typeof workflowId !== 'string' || !workflowId.trim()) {
      errors.push('工作流 ID 不能为空');
    }

    // 验证工作流是否存在
    if (workflowId) {
      try {
        this.getWorkflowTemplate(workflowId);
      } catch (error) {
        errors.push(`工作流不存在: ${workflowId}`);
      }
    }

    // 验证节点映射
    if (nodeMapping && typeof nodeMapping !== 'object') {
      errors.push('节点映射必须是对象类型');
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined
    };
  }

  /**
   * 转换用户输入为 ComfyUI API 请求格式
   * 将提示词和参数代入工作流模板
   */
  transformRequest(userInput, adapterConfig) {
    const {
      prompt,
      negativePrompt = 'low quality, blurry, bad quality',
      workflowId,
      parameters = {},
      nodeMapping = {},
      loraConfig = {},
      controlNetConfig = {},
      seed = Math.floor(Math.random() * 1000000000)
    } = userInput;

    // 验证输入
    const validation = this.validateUserInput(userInput);
    if (!validation.valid) {
      throw new Error(`输入验证失败: ${validation.errors.join(', ')}`);
    }

    // 获取工作流模板
    const template = this.getWorkflowTemplate(workflowId);
    const workflow = JSON.parse(JSON.stringify(template)); // 深拷贝

    // 默认的节点 ID 映射（可被用户映射覆盖）
    const defaultNodeMapping = this._getDefaultNodeMapping(workflowId);
    const finalNodeMapping = { ...defaultNodeMapping, ...nodeMapping };

    // 替换工作流中的参数
    this._replaceWorkflowParameters(workflow, {
      prompt,
      negativePrompt,
      seed,
      ...parameters
    }, finalNodeMapping);

    // 应用 LoRA
    if (workflowId === 'text2image_lora' && Object.keys(loraConfig || {}).length > 0) {
      this.applyLoRA(workflow, finalNodeMapping, loraConfig);
    }

    // 应用 ControlNet
    if (workflowId === 'text2image_controlnet' && Object.keys(controlNetConfig || {}).length > 0) {
      this.applyControlNet(workflow, finalNodeMapping, controlNetConfig);
    }

    return {
      method: 'POST',
      endpoint: '/prompt',
      data: {
        prompt: workflow,
        client_id: `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      },
      timeout: 300000 // 5 分钟超时
    };
  }

  /**
   * 转换 ComfyUI API 响应为统一格式
   */
  transformResponse(apiResponse) {
    try {
      // ComfyUI /prompt 端点返回 prompt ID
      if (apiResponse.prompt_id) {
        return {
          success: true,
          content: {
            taskId: apiResponse.prompt_id,
            clientId: apiResponse.client_id,
            status: 'pending'
          },
          raw: apiResponse
        };
      }

      // 如果是查询结果响应
      if (apiResponse.outputs) {
        return this._transformQueryResponse(apiResponse);
      }

      return {
        success: false,
        content: {},
        error: 'API 响应格式异常',
        raw: apiResponse
      };
    } catch (error) {
      return {
        success: false,
        content: {},
        error: error.message,
        raw: apiResponse
      };
    }
  }

  /**
   * 查询异步任务结果
   */
  async queryTask(taskId, endpoint = 'http://127.0.0.1:8188') {
    try {
      const response = await axios.get(`${endpoint}/history/${taskId}`, {
        timeout: 10000
      });

      if (response.data && response.data[taskId]) {
        return this._transformQueryResponse(response.data[taskId], taskId);
      }

      return {
        success: false,
        content: { status: 'not_found' },
        error: '任务结果未找到',
        raw: response.data
      };
    } catch (error) {
      return {
        success: false,
        content: { status: 'error' },
        error: error.message,
        raw: {}
      };
    }
  }

  /**
   * 获取配置 Schema（用于前端表单生成）
   */
  getConfigSchema() {
    const workflows = this.loadWorkflows();
    const categories = [...new Set(workflows.map(w => w.category))];

    // 按类别分组工作流
    const workflowsByCategory = {};
    categories.forEach(cat => {
      workflowsByCategory[cat] = workflows
        .filter(w => w.category === cat)
        .map(w => ({
          value: w.id,
          label: w.name
        }));
    });

    return [
      {
        name: 'endpoint',
        label: 'ComfyUI 服务地址',
        type: 'text',
        required: true,
        placeholder: 'http://127.0.0.1:8188',
        default: 'http://127.0.0.1:8188',
        description: '本地 ComfyUI 服务地址（默认为 localhost:8188）'
      },
      {
        name: 'workflowCategory',
        label: '工作流类别',
        type: 'select',
        required: true,
        default: 'text2image',
        options: categories.map(cat => ({
          value: cat,
          label: this._getCategoryLabel(cat)
        })),
        description: '选择工作流类别'
      },
      {
        name: 'workflowId',
        label: '工作流模板',
        type: 'select',
        required: true,
        default: 'text2image_sdxl_base',
        options: workflows.map(w => ({
          value: w.id,
          label: `[${w.category}] ${w.name}`,
          category: w.category,
          description: w.description
        })),
        description: '选择要使用的工作流'
      },
      {
        name: 'parameters',
        label: '工作流参数',
        type: 'advanced',
        fields: [
          {
            name: 'seed',
            label: '随机种子',
            type: 'number',
            min: 0,
            max: 9999999999,
            step: 1,
            default: -1,
            description: '-1 为随机生成'
          },
          {
            name: 'steps',
            label: '采样步数',
            type: 'number',
            min: 1,
            max: 100,
            step: 1,
            default: 20,
            description: '越多越好，但需要更多时间'
          },
          {
            name: 'cfg',
            label: '提示词相关性（CFG）',
            type: 'slider',
            min: 1,
            max: 30,
            step: 0.5,
            default: 8,
            description: '越高越接近提示词'
          },
          {
            name: 'sampler_name',
            label: '采样器',
            type: 'select',
            options: [
              { value: 'euler', label: 'Euler' },
              { value: 'euler_ancestral', label: 'Euler Ancestral' },
              { value: 'heun', label: 'Heun' },
              { value: 'dpm_2', label: 'DPM++ 2M' },
              { value: 'dpm_2_ancestral', label: 'DPM++ 2M Ancestral' },
              { value: 'dpmpp_sde', label: 'DPM++ SDE' },
              { value: 'dpmpp_2m_sde', label: 'DPM++ 2M SDE' }
            ],
            default: 'euler',
            description: '采样算法'
          },
          {
            name: 'scheduler',
            label: '调度器',
            type: 'select',
            options: [
              { value: 'normal', label: '标准' },
              { value: 'karras', label: 'Karras' },
              { value: 'exponential', label: '指数' },
              { value: 'simple', label: '简单' }
            ],
            default: 'normal',
            description: '噪声调度器'
          },
          {
            name: 'denoise',
            label: '去噪强度',
            type: 'slider',
            min: 0,
            max: 1,
            step: 0.1,
            default: 1,
            description: '1.0 为完全生成，<1 为图像处理'
          }
        ]
      },
      {
        name: 'nodeMapping',
        label: '节点 ID 映射',
        type: 'text',
        required: false,
        placeholder: '{ "prompt": "6", "negativePrompt": "7" }',
        description: '自定义节点 ID 映射（JSON 格式）'
      }
    ];
  }

  /**
   * 获取默认节点 ID 映射（根据工作流类型）
   */
  _getDefaultNodeMapping(workflowId) {
    // 通用映射
    const commonMapping = {
      // 文生图通用节点
      'checkpoint': '4', // 模型加载节点
      'prompt': '6', // 正向提示词
      'negativePrompt': '7', // 负向提示词
      'sampler': '3', // 采样器
      'latentImage': '5', // 隐变量图像
      'vae': '8', // VAE 解码
      'saveImage': '9', // 保存图像

      // TTS 通用节点
      'ttsNode': '3', // TTS 节点
      'voicePreset': 'voice', // 声音预设参数
      'voiceSpeed': 'speed', // 语速参数
      'language': 'language' // 语言参数
    };

    return commonMapping;
  }

  /**
   * 替换工作流中的参数
   */
  _replaceWorkflowParameters(workflow, parameters, nodeMapping) {
    const { prompt, negativePrompt, seed, ...otherParams } = parameters;

    // 获取提示词节点 ID
    const promptNodeId = nodeMapping.prompt || '6';
    const negativePromptNodeId = nodeMapping.negativePrompt || '7';
    const samplerNodeId = nodeMapping.sampler || '3';

    // 替换正向提示词
    if (workflow[promptNodeId] && workflow[promptNodeId].inputs) {
      workflow[promptNodeId].inputs.text = prompt;
    }

    // 替换负向提示词
    if (workflow[negativePromptNodeId] && workflow[negativePromptNodeId].inputs) {
      workflow[negativePromptNodeId].inputs.text = negativePrompt;
    }

    // 替换采样器参数
    if (workflow[samplerNodeId] && workflow[samplerNodeId].inputs) {
      workflow[samplerNodeId].inputs.seed = seed;

      // 替换其他采样参数
      if (otherParams.steps !== undefined) {
        workflow[samplerNodeId].inputs.steps = otherParams.steps;
      }
      if (otherParams.cfg !== undefined) {
        workflow[samplerNodeId].inputs.cfg = otherParams.cfg;
      }
      if (otherParams.sampler_name !== undefined) {
        workflow[samplerNodeId].inputs.sampler_name = otherParams.sampler_name;
      }
      if (otherParams.scheduler !== undefined) {
        workflow[samplerNodeId].inputs.scheduler = otherParams.scheduler;
      }
      if (otherParams.denoise !== undefined) {
        workflow[samplerNodeId].inputs.denoise = otherParams.denoise;
      }
    }

    // 替换其他参数（通用处理）
    for (const [key, value] of Object.entries(otherParams)) {
      const nodeId = nodeMapping[key];
      if (nodeId && workflow[nodeId]) {
        // 如果映射指向节点的参数
        if (typeof nodeId === 'string' && nodeId.includes('.')) {
          const [nid, param] = nodeId.split('.');
          if (workflow[nid] && workflow[nid].inputs) {
            workflow[nid].inputs[param] = value;
          }
        }
      }
    }
  }

  /**
   * 转换查询响应
   */
  _transformQueryResponse(response, taskId = null) {
    try {
      const outputs = response.outputs || response;

      // 检查是否有输出
      if (Object.keys(outputs).length === 0) {
        return {
          success: false,
          content: { status: 'processing' },
          error: '任务仍在处理中',
          raw: response
        };
      }

      // 收集所有输出
      const result = {
        success: true,
        content: {
          status: 'completed',
          taskId: taskId,
          outputs: {}
        },
        raw: response
      };

      // 处理不同类型的输出
      for (const [nodeId, output] of Object.entries(outputs)) {
        if (output.images) {
          result.content.outputs.images = output.images.map(img => ({
            filename: img.filename,
            subfolder: img.subfolder,
            type: img.type
          }));
        }
        if (output.audio) {
          result.content.outputs.audio = output.audio.map(aud => ({
            filename: aud.filename,
            subfolder: aud.subfolder
          }));
        }
        if (output.gifs) {
          result.content.outputs.gifs = output.gifs;
        }
      }

      return result;
    } catch (error) {
      return {
        success: false,
        content: { status: 'error' },
        error: error.message,
        raw: response
      };
    }
  }

  /**
   * 应用 LoRA 模型到工作流
   * 支持 LoRA 模型微调功能
   */
  applyLoRA(workflow, nodeMapping, loraConfig) {
    const { loraName = 'default.safetensors', strengthModel = 1.0, strengthClip = 1.0 } = loraConfig || {};
    const loraNodeId = nodeMapping.loraNodeId || '8';

    if (!workflow[loraNodeId]) {
      console.warn(`LoRA 节点 ${loraNodeId} 不存在，跳过 LoRA 应用`);
      return workflow;
    }

    // 更新 LoRA 节点参数
    workflow[loraNodeId].inputs = workflow[loraNodeId].inputs || {};
    workflow[loraNodeId].inputs.lora_name = loraName;
    workflow[loraNodeId].inputs.strength_model = strengthModel;
    workflow[loraNodeId].inputs.strength_clip = strengthClip;

    console.log(`✅ LoRA 已应用: ${loraName} (模型强度: ${strengthModel}, 文本强度: ${strengthClip})`);
    return workflow;
  }

  /**
   * 应用 ControlNet 条件约束到工作流
   * 支持多种控制网类型：Canny、Pose、Depth等
   */
  applyControlNet(workflow, nodeMapping, controlNetConfig) {
    const {
      controlNetName = 'control_canny-fp16.safetensors',
      referenceImage = 'control_reference.png',
      strength = 1.0
    } = controlNetConfig || {};

    const loaderNodeId = nodeMapping.controlNetLoaderNodeId || '8';
    const applyNodeId = nodeMapping.controlNetApplyNodeId || '9';
    const imageNodeId = nodeMapping.controlNetImageNodeId || '11';

    // 更新 ControlNet 加载器节点
    if (workflow[loaderNodeId]) {
      workflow[loaderNodeId].inputs = workflow[loaderNodeId].inputs || {};
      workflow[loaderNodeId].inputs.control_net_name = controlNetName;
    }

    // 更新 ControlNet 应用节点
    if (workflow[applyNodeId]) {
      workflow[applyNodeId].inputs = workflow[applyNodeId].inputs || {};
      workflow[applyNodeId].inputs.strength = strength;
    }

    // 更新参考图像节点
    if (workflow[imageNodeId]) {
      workflow[imageNodeId].inputs = workflow[imageNodeId].inputs || {};
      workflow[imageNodeId].inputs.image = referenceImage;
    }

    console.log(`✅ ControlNet 已应用: ${controlNetName} (强度: ${strength})`);
    return workflow;
  }

  /**
   * 获取工作流所有可用的高级参数
   */
  getAdvancedParameters(workflowId) {
    const workflows = this.loadWorkflows();
    const workflow = workflows.find(w => w.id === workflowId);

    if (!workflow) {
      return {};
    }

    const advancedParams = {
      basic: {
        seed: { type: 'number', min: -1, max: 9999999999, step: 1, default: -1 },
        steps: { type: 'number', min: 1, max: 100, step: 1, default: 20 },
        cfg: { type: 'slider', min: 1, max: 30, step: 0.5, default: 8 }
      }
    };

    // 根据工作流类型添加特殊参数
    if (workflowId === 'text2image_lora') {
      advancedParams.lora = {
        loraName: { type: 'text', default: 'default.safetensors' },
        strengthModel: { type: 'slider', min: 0, max: 2, step: 0.1, default: 1.0 },
        strengthClip: { type: 'slider', min: 0, max: 2, step: 0.1, default: 1.0 }
      };
    }

    if (workflowId === 'text2image_controlnet') {
      advancedParams.controlnet = {
        controlNetName: { type: 'select', options: [
          { value: 'control_canny-fp16.safetensors', label: 'Canny 边缘检测' },
          { value: 'control_pose-fp16.safetensors', label: '人体姿态' },
          { value: 'control_depth-fp16.safetensors', label: '深度图' }
        ], default: 'control_canny-fp16.safetensors' },
        referenceImage: { type: 'text', default: 'control_reference.png' },
        strength: { type: 'slider', min: 0, max: 2, step: 0.1, default: 1.0 }
      };
    }

    return advancedParams;
  }

  /**
   * 获取工作流名称
   */
  _getWorkflowName(workflowId) {
    const workflows = this.loadWorkflows();
    const workflow = workflows.find(w => w.id === workflowId);
    return workflow ? workflow.name : workflowId;
  }

  /**
   * 获取类别标签
   */
  _getCategoryLabel(category) {
    const labels = {
      'text2image': '📸 文本转图像',
      'text2voice': '🎤 文本转语音',
      'text2music': '🎵 文本转音乐',
      'text2sound': '🔊 文本转音效'
    };
    return labels[category] || category;
  }

  /**
   * 错误处理
   */
  _handleError(error, defaultMessage) {
    if (error.response) {
      return {
        success: false,
        message: `ComfyUI 错误: ${error.response.status}`,
        code: `HTTP_${error.response.status}`
      };
    }

    if (error.code === 'ECONNREFUSED') {
      return {
        success: false,
        message: '无法连接到 ComfyUI 服务，请确保服务正在运行',
        code: 'CONNECTION_FAILED'
      };
    }

    if (error.code === 'ENOTFOUND') {
      return {
        success: false,
        message: 'ComfyUI 服务地址无效',
        code: 'DNS_FAILED'
      };
    }

    return {
      success: false,
      message: error.message || defaultMessage,
      code: 'UNKNOWN_ERROR'
    };
  }
}

module.exports = ComfyUIAdapter;
