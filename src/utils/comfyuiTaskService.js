/**
 * ComfyUI 任务服务 - 统一处理任务提交流程
 * 支持参数输入、文件上传、prompt 拼装、任务提交和结果查询
 */

const path = require('path');
const fs = require('fs');
const FormData = require('form-data');
const ComfyUIApiConstants = require('./comfyuiApiConstants');

class ComfyUITaskService {
  /**
   * 获取场景的参数模板
   * @param {string} scenarioType - 场景类型（text2image, image2image 等）
   * @returns {Array} 参数模板数组
   */
  static getScenarioParams(scenarioType) {
    const scenarioParams = {
      'text2image': [
        { name: 'prompt', label: '正向提示词', type: 'text', required: true, placeholder: '描述要生成的图像内容' },
        { name: 'negative_prompt', label: '反向提示词', type: 'text', required: false, placeholder: '描述不想生成的内容' },
        { name: 'sampler', label: '采样器', type: 'select', required: false, options: ['DPM++ 2M Karras', 'Euler', 'LCM'] },
        { name: 'steps', label: '采样步数', type: 'number', required: false, default: 20, min: 1, max: 100 },
        { name: 'cfg_scale', label: 'CFG值', type: 'number', required: false, default: 7, min: 1, max: 30 },
        { name: 'seed', label: '随机种子', type: 'number', required: false, placeholder: '留空则使用随机值' }
      ],
      'image2image': [
        { name: 'image', label: '输入图像', type: 'file', required: true, accept: 'image/*', placeholder: '上传要转换的图像' },
        { name: 'prompt', label: '正向提示词', type: 'text', required: true, placeholder: '描述要生成的图像内容' },
        { name: 'negative_prompt', label: '反向提示词', type: 'text', required: false, placeholder: '描述不想生成的内容' },
        { name: 'strength', label: '强度', type: 'number', required: false, default: 0.7, min: 0, max: 1 },
        { name: 'steps', label: '采样步数', type: 'number', required: false, default: 20, min: 1, max: 100 }
      ],
      'text2video': [
        { name: 'prompt', label: '正向提示词', type: 'text', required: true, placeholder: '描述要生成的视频内容' },
        { name: 'negative_prompt', label: '反向提示词', type: 'text', required: false, placeholder: '描述不想生成的内容' },
        { name: 'duration', label: '时長（秒）', type: 'number', required: false, default: 5, min: 1, max: 60 },
        { name: 'fps', label: '帧率', type: 'select', required: false, options: [12, 24, 30, 60], default: 24 },
        { name: 'resolution', label: '分辨率', type: 'select', required: false, options: ['480p', '720p', '1080p', '2k'], default: '720p' },
        { name: 'sampler', label: '采样器', type: 'select', required: false, options: ['DPM++ 2M Karras', 'Euler', 'LCM', 'DDIM'], default: 'DPM++ 2M Karras' },
        { name: 'steps', label: '采样步数', type: 'number', required: false, default: 20, min: 1, max: 100 },
        { name: 'seed', label: '随机种子', type: 'number', required: false, placeholder: '有效例子：123456、987654' }
      ],
      'image2video': [
        { name: 'image', label: '输入图像', type: 'file', required: true, accept: 'image/*', placeholder: '上传要转换的图像' },
        { name: 'prompt', label: '正向提示词', type: 'text', required: true, placeholder: '描述要添加的加速度、位移等动作有效说明描述' },
        { name: 'negative_prompt', label: '反向提示词', type: 'text', required: false, placeholder: '描述不想要的效果' },
        { name: 'duration', label: '时長（秒）', type: 'number', required: false, default: 5, min: 1, max: 60 },
        { name: 'fps', label: '帧率', type: 'select', required: false, options: [12, 24, 30, 60], default: 24 },
        { name: 'resolution', label: '分辨率', type: 'select', required: false, options: ['480p', '720p', '1080p', '2k'], default: '720p' },
        { name: 'strength', label: '转换强度', type: 'number', required: false, default: 0.7, min: 0, max: 1, step: 0.1 },
        { name: 'sampler', label: '采样器', type: 'select', required: false, options: ['DPM++ 2M Karras', 'Euler', 'LCM', 'DDIM'], default: 'DPM++ 2M Karras' },
        { name: 'steps', label: '采样步数', type: 'number', required: false, default: 20, min: 1, max: 100 },
        { name: 'seed', label: '随机种子', type: 'number', required: false, placeholder: '有效例子：123456、987654' }
      ],
      'text2voice': [
        { name: 'text', label: '文本内容', type: 'textarea', required: true, placeholder: '输入要转换成语音的文本' },
        { name: 'voice_preset', label: '声音预设', type: 'select', required: false, options: ['female', 'male', 'child'] },
        { name: 'speed', label: '语速', type: 'number', required: false, default: 1, min: 0.5, max: 2 }
      ],
      'text2music': [
        { name: 'prompt', label: '音乐描述', type: 'text', required: true, placeholder: '描述要生成的音乐' },
        { name: 'duration', label: '时长（秒）', type: 'number', required: false, default: 30, min: 5, max: 300 },
        { name: 'temperature', label: '采样温度', type: 'number', required: false, default: 0.7, min: 0, max: 1 }
      ],
      'text2sound': [
        { name: 'prompt', label: '音效描述', type: 'text', required: true, placeholder: '描述要生成的音效' },
        { name: 'duration', label: '时长（秒）', type: 'number', required: false, default: 10, min: 1, max: 60 }
      ],
      'lip2video': [
        { name: 'image', label: '人物图像', type: 'file', required: true, accept: 'image/*', placeholder: '上传人物照片' },
        { name: 'audio', label: '音频文件', type: 'file', required: true, accept: 'audio/*', placeholder: '上传音频文件' },
        { name: 'prompt', label: '视频描述', type: 'text', required: false, placeholder: '描述对口型视频的风格和效果' },
        { name: 'duration', label: '时长（秒）', type: 'number', required: false, default: 5, min: 1, max: 60 },
        { name: 'strength', label: '对口型强度', type: 'number', required: false, default: 0.8, min: 0, max: 1, step: 0.1 },
        { name: 'fps', label: '帧率', type: 'number', required: false, default: 25, min: 5, max: 120, step: 0.5 },
        { name: 'dynamic_scale', label: '动态缩放', type: 'number', required: false, default: 1.0, min: 0.5, max: 2.0, step: 0.1 },
        { name: 'inference_steps', label: '推理步数', type: 'number', required: false, default: 25, min: 1, max: 1024 },
        { name: 'resolution', label: '分辨率', type: 'select', required: false, options: ['480p', '720p', '1080p', '2k'], default: '720p' },
        { name: 'seed', label: '随机种子', type: 'number', required: false, min: 0, max: 4294967295, default: 0 }
      ]
    };

    return scenarioParams[scenarioType] || [];
  }

  /**
   * 上传文件到 ComfyUI 服务器
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {Buffer|string} fileData - 文件数据
   * @param {string} filename - 文件名
   * @returns {Promise<string>} 返回在 ComfyUI 中的文件路径
   */
  static async uploadFileToComfyUI(comfyuiUrl, fileData, filename) {
    try {
      const form = new FormData();
      
      console.log(`🔍 文件数据类型检查: ${typeof fileData}`);
      
      if (typeof fileData === 'object' && fileData !== null) {
        // 处理对象类型的数据（有可能是path属性或dataurl对象）
        const objectKeys = Object.keys(fileData);
        console.log(`📁 对象属性: ${objectKeys.join(', ')}`);
        console.log(`📁 对象属性检查: type=${fileData.type}, value=${typeof fileData.value}, path=${fileData.path}`);
        if (fileData.type === 'dataurl' && fileData.value) {
          // 前台上传的dataurl对象格式: {type: "dataurl", value: "data:image/png;base64,..."}
          console.log(`📁 检测到dataurl对象格式`);
          const base64Data = fileData.value.split(',')[1];
          const buffer = Buffer.from(base64Data, 'base64');
          form.append('image', buffer, filename);
        } else if (fileData.path) {
          // 如果是upload的文件对象，使用其path属性
          console.log(`📁 检测到文件对象的path属性: ${fileData.path}`);
          const fileStream = fs.createReadStream(fileData.path);
          form.append('image', fileStream, filename);
        } else if (Buffer.isBuffer(fileData)) {
          // Buffer类型
          console.log(`📁 检测到Buffer数据`);
          form.append('image', fileData, filename);
        } else {
          throw new Error(`不正常的对象类型: ${JSON.stringify(fileData).substring(0, 100)}`);
        }
      } else if (typeof fileData === 'string') {
        if (fileData.startsWith('data:')) {
          // Base64 编码的图片
          console.log(`📁 检测到Base64数据`);
          const base64Data = fileData.split(',')[1];
          const buffer = Buffer.from(base64Data, 'base64');
          form.append('image', buffer, filename);
        } else if (fs.existsSync(fileData)) {
          // 本地文件路径
          console.log(`📁 检测到本地文件路径: ${fileData}`);
          const fileStream = fs.createReadStream(fileData);
          form.append('image', fileStream, filename);
        } else {
          throw new Error(`图片路径不存在或不是有效的数据格式: ${fileData}`);
        }
      } else if (Buffer.isBuffer(fileData)) {
        // Buffer类型
        console.log(`📁 检测到Buffer数据`);
        form.append('image', fileData, filename);
      } else {
        throw new Error(`不支持的文件数据格式: ${typeof fileData}`);
      }

      console.log(`📤 上传图片到 ComfyUI`);
      console.log(`   文件名: ${filename}`);
      const response = await ComfyUIApiConstants.uploadImage(comfyuiUrl, form);
      console.log('✅ 文件上传到 ComfyUI 成功:', response);

      // 返回文件在 ComfyUI 中的路径
      return response.name || `${filename}`;
    } catch (error) {
      console.error('❌ 上传文件到 ComfyUI 失败:', error.message);
      throw new Error(`文件上传失败: ${error.message}`);
    }
  }

  /**
   * 根据工作流定义和输入参数拼接 ComfyUI 接口 /api/prompt 的入参
   * 
   * 🔑 核心逻辑（Prompt 拼接规律）：
   * 
   * 1. 【工作流格式转换】
   *    - ComfyUI WebUI 保存的工作流是「图表格式」（DAG图）
   *    - ComfyUI API 需要的是「节点格式」（对象结构）
   *    - 转换包括：
   *      • inputs 数组 → inputs 对象
   *      • 链接关系 [nodeId, outputIndex] 保留
   *      • widgets_values 数组 → 映射到 inputs 中的各字段
   * 
   * 2. 【参数映射填充】
   *    - 获取 nodeMapping 中定义的每个参数
   *    - 从 params 中取出参数值
   *    - 根据 mapping 填充到对应节点的对应字段
   *    格式：prompt[nodeId].inputs[fieldName] = value
   * 
   * 3. 【类型转换】
   *    - 数值参数（steps, cfg_scale, seed 等）→ Number
   *    - 文本参数（prompt, text 等）→ String
   *    - 文件路径 → String（上传后的返回值）
   *    - 节点引用 → [nodeId, outputIndex] 保持不变
   * 
   * 4. 【最终输出格式】
   *    {"nodeId": {"class_type": "NodeType", "inputs": {...}}}
   * 
   * @param {string} scenarioType - 场景类型（text2image, image2image 等）
   * @param {Object} nodeMapping - 节点映射关系
   *   格式：{paramName: {nodeId: "123", fieldName: "prompt"}}
   * @param {Object} params - 用户输入的参数值
   *   格式：{prompt: "beautiful landscape", steps: 20}
   * @param {Object} workflowTemplate - 工作流 JSON 模板
   * @returns {Object} ComfyUI API 的 prompt 对象
   */
  static async buildPrompt(scenarioType, nodeMapping, params, workflowTemplate, comfyuiUrl) {
    try {
      console.log(`🔨 为场景 ${scenarioType} 拼装 prompt`);
      console.log('📝 用户参数:', Object.keys(params));
      console.log('🔗 节点映射:', Object.keys(nodeMapping));
      console.log('📋 参数值详情:');
      for (const [key, value] of Object.entries(params)) {
        const type = typeof value;
        const displayValue = typeof value === 'string' && value.length > 50 ? value.substring(0, 50) + '...' : value;
        console.log(`  - ${key}: ${displayValue} (${type})`);
      }

      // ====== 步骤 1：工作流格式转换 ======
      // 将图表格式转换为 API 格式
      let prompt = await this.convertToApiFormat(workflowTemplate, comfyuiUrl);
      
      // 保存原始工作流，为后续提取 widgets_values 使用
      const originalWorkflow = workflowTemplate;
      
      console.log('📋 转换后的 Prompt 结构（节点列表）:');
      const nodeIds = Object.keys(prompt);
      console.log(`   共包含 ${nodeIds.length} 个节点：${nodeIds.join(', ')}`);
      const promptStr = JSON.stringify(prompt);
      console.log('📋 转换后的 Prompt 详细信息:');
      console.log(promptStr);

      // ====== 步骤 2：参数映射填充 ======
      // 遍历 nodeMapping，将 params 中的值填充到对应节点
      console.log('\n📋 详细的节点映射信息:');
      for (const [paramName, mapping] of Object.entries(nodeMapping)) {
        console.log(`  - 参数 "${paramName}" => 节点 "${mapping.nodeId}" 的字段 "${mapping.fieldName}"`);
      }
      
      // 🎲 随机种子逻辑：如果 params 中没有提供 seed 参数，自动生成随机种子
      if (!params.seed && nodeMapping.seed) {
        const randomSeed = Math.floor(Math.random() * 4294967295);
        params.seed = randomSeed;
        console.log(`🎲 未提供种子参数，自动生成随机种子: ${randomSeed}`);
      }
      
      for (const [paramName, mapping] of Object.entries(nodeMapping)) {
        const nodeId = mapping.nodeId;
        const fieldName = mapping.fieldName;
        let paramValue = params[paramName];
        
        // 如果params中没有直接匹配的参数，尝试找类似的参数（比如image vs image_input）
        if (!paramValue) {
          // 不使用下划线前缀
          if (paramName.endsWith('_input')) {
            const alternativeName = paramName.replace(/_input$/, '');
            if (params[alternativeName]) {
              paramValue = params[alternativeName];
              console.log(`🔄 参数"${paramName}"未找到，使用日常参数"${alternativeName}"`);
            }
          }
        }

        // 节点存在性检查
        if (!prompt[nodeId]) {
          console.warn(`⚠️ 节点 ${nodeId} 不存在于工作流中`);
          continue;
        }

        // 确保 inputs 对象存在
        if (!prompt[nodeId].inputs) {
          prompt[nodeId].inputs = {};
        }

        // 参数有效性检查
        if (paramValue === undefined || paramValue === null || paramValue === '') {
          console.warn(`⚠️ 参数 ${paramName} 为空，跳过填充`);
          continue;
        }

        // ====== 步骤 3：类型转换 ======
        const convertedValue = this._convertParamValue(fieldName, paramValue);
        
        console.log(`✅ 填充参数 ${paramName}`);
        console.log(`   位置：节点 ${nodeId} 的 inputs.${fieldName}`);
        console.log(`   原值：${typeof paramValue === 'object' ? JSON.stringify(paramValue).substring(0, 100) : paramValue} (${typeof paramValue})`);
        console.log(`   转换后：${typeof convertedValue === 'object' ? JSON.stringify(convertedValue) : convertedValue} (${typeof convertedValue})`);
        
        prompt[nodeId].inputs[fieldName] = convertedValue;
      }

      // ====== 步骤 4：完成 ======
      console.log('✅ Prompt 拼装完成\n');
      return prompt;
    } catch (error) {
      console.error('❌ 拼装 prompt 失败:', error.message);
      throw new Error(`拼装 prompt 失败: ${error.message}`);
    }
  }

  /**
   * 根据字段类型转换参数值
   * @private
   * @param {string} fieldName - 字段名称
   * @param {*} value - 参数值
   * @returns {*} 转换后的值
   */
  static _convertParamValue(fieldName, value) {
    // 数值字字段名列表
    const numericFields = [
      'steps', 'cfg_scale', 'cfg', 'seed', 'strength', 'denoise',
      'frames', 'video_frames', 'motion_bucket_id', 'fps',
      'augmentation_level', 'min_cfg', 'width', 'height',
      'temperature', 'speed', 'duration', 'frame_rate', 'loop_count',
      'dynamic_scale', 'inference_steps'  // 新增：lip2video SONIC 工作流参数
    ];

    // 如果是数值字段，转换为数字
    if (numericFields.includes(fieldName)) {
      return typeof value === 'string' ? (parseFloat(value) || 0) : Number(value || 0);
    }

    // 其他字段保持原样
    return value;
  }

  /**
   * 将图表格式的工作流转换为 ComfyUI API 格式
   * @param {Object} workflowTemplate - 工作流模板（可能是图表格式或 API 格式）
   * @param {string} comfyuiUrl - ComfyUI 服务器地址（用于获取 object_info）
   * @returns {Object} API 格式的 prompt
   */
  static async convertToApiFormat(workflowTemplate, comfyuiUrl) {
    console.log('🔄 检查工作流格式并转换...');
    
    if (!workflowTemplate || typeof workflowTemplate !== 'object') {
      throw new Error('工作流模板格式不正确');
    }

    // 🔑 关键步骤：检查是否是完整的工作流JSON（包含 nodes 数组、links 等）
    // 统一转换为对象格式（nodeId -> node）
    let actualNodes;
    
    if (Array.isArray(workflowTemplate.nodes) && workflowTemplate.nodes.length > 0) {
      // 标准格式：nodes 数组 + links 等元数据
      console.log(`   🔍 检测到标准工作流格式：节点存储在 'nodes' 数组中`);
      console.log(`   📊 包含 ${workflowTemplate.nodes.length} 个节点，links: ${(workflowTemplate.links || []).length}`);
      
      // 从 nodes 数组转换为对象格式
      actualNodes = {};
      workflowTemplate.nodes.forEach(node => {
        actualNodes[node.id] = node;
      });
      
      // 保留 links 等元数据
      if (workflowTemplate.links) {
        actualNodes.links = workflowTemplate.links;
      }
      if (workflowTemplate.groups) {
        actualNodes.groups = workflowTemplate.groups;
      }
      if (workflowTemplate.config) {
        actualNodes.config = workflowTemplate.config;
      }
      if (workflowTemplate.extra) {
        actualNodes.extra = workflowTemplate.extra;
      }
      if (workflowTemplate.version !== undefined) {
        actualNodes.version = workflowTemplate.version;
      }
    } else {
      // API 格式或直接对象格式：节点已经是 key-value 对象
      console.log(`   🔍 检测到对象格式：节点已存储为 key-value 对象`);
      actualNodes = { ...workflowTemplate };
    }

    // 提取 links 数组（如果存在）用于解析链接关系
    const links = actualNodes.links || [];
    console.log(`   工作流中包含 ${links.length} 个链接定义`);
    
    // 诊断：检查工作流是否是 API 格式或图表格式
    if (links.length === 0) {
      // 检查节点是否已经有 API 格式的 inputs
      let hasApiFormatInputs = false;
      let hasDagFormatInputs = false;
      
      for (const [nodeId, node] of Object.entries(actualNodes)) {
        if (nodeId === 'links' || nodeId === 'groups' || nodeId === 'config' || nodeId === 'extra' || nodeId === 'version') {
          continue;
        }
        if (node && node.inputs) {
          if (typeof node.inputs === 'object' && !Array.isArray(node.inputs)) {
            hasApiFormatInputs = true;
          } else if (Array.isArray(node.inputs)) {
            hasDagFormatInputs = true;
          }
        }
      }
      
      if (hasApiFormatInputs && !hasDagFormatInputs) {
        console.warn('   ⚠️ 工作流已经是 API 格式（inputs 是对象），无需转换链接');
      } else if (hasDagFormatInputs && !hasApiFormatInputs) {
        console.error('   🔴 工作流是 DAG 格式（inputs 是数组），但 links 数组为空！');
        console.error('      这表示工作流定义不完整，缺少链接关系定义');
        console.error('      请检查：');
        console.error('        1. 工作流文件是否被完整加载');
        console.error('        2. 是否是从 ComfyUI WebUI 正确导出的工作流');
        console.error('        3. 工作流文件是否被截断或损坏');
      }
    }

    // 创建链接映射：linkId -> [sourceNodeId, sourceOutputIndex]
    const linkMap = {};
    if (Array.isArray(links)) {
      links.forEach(link => {
        // link 格式：[linkId, sourceNodeId, sourceOutputIndex, targetNodeId, targetInputIndex, type]
        if (Array.isArray(link) && link.length >= 3) {
          const [linkId, sourceNodeId, sourceOutputIndex] = link;
          linkMap[linkId] = [String(sourceNodeId), sourceOutputIndex];
        }
      });
    }
    console.log(`   创建了 ${Object.keys(linkMap).length} 个链接映射`);
    if (Object.keys(linkMap).length > 0) {
      console.log(`   有效的 linkId: ${Object.keys(linkMap).sort((a, b) => Number(a) - Number(b)).join(', ')}`);
    }

    // 提取 PrimitiveNode 的值映射：nodeId -> value
    // PrimitiveNode 用来存储单个值，可以直接取其 widgets_values[0]
    const primitiveValues = {};
    for (const [nodeId, node] of Object.entries(actualNodes)) {
      if (nodeId === 'links' || nodeId === 'groups' || nodeId === 'config' || nodeId === 'extra' || nodeId === 'version') {
        continue;
      }
      if ((node.class_type === 'PrimitiveNode' || node.type === 'PrimitiveNode') && 
          Array.isArray(node.widgets_values) && node.widgets_values.length > 0) {
        primitiveValues[nodeId] = node.widgets_values[0];
        console.log(`   记录 PrimitiveNode ${nodeId} 的值: ${node.widgets_values[0]}`);
      }
    }
    console.log(`   提取了 ${Object.keys(primitiveValues).length} 个 PrimitiveNode 值`);

    const prompt = {};
    
    // 第一遍：收集所有需要处理 widgets_values 的节点类型
    const nodeClassesNeedDefinition = new Set();
    console.log('\n📋 第一遍扫描：识别需要处理 widgets_values 的节点...');
    for (const [nodeId, node] of Object.entries(actualNodes)) {
      if (nodeId === 'links' || nodeId === 'groups' || nodeId === 'config' || nodeId === 'extra' || nodeId === 'version') {
        continue;
      }
      if ((node && (node.class_type === 'PrimitiveNode' || node.type === 'PrimitiveNode'))) {
        continue;
      }
      if (Array.isArray(node.widgets_values) && node.widgets_values.length > 0) {
        const nodeClass = node.class_type || node.type;
        if (nodeClass) {
          nodeClassesNeedDefinition.add(nodeClass);
          console.log(`  📝 节点 ${nodeId} (${nodeClass}): 有 ${node.widgets_values.length} 个 widgets_values => ${JSON.stringify(node.widgets_values)}`);
        } else {
          console.warn(`  ⚠️ 节点 ${nodeId} 不有 class_type 也不有 type，无法获取定义`);
        }
      }
    }
    
    // 批量获取节点定义
    const nodeDefinitions = {};
    if (comfyuiUrl && nodeClassesNeedDefinition.size > 0) {
      console.log(`\n📡 为 ${nodeClassesNeedDefinition.size} 个节点类型批量获取定义信息...`);
      for (const nodeClass of nodeClassesNeedDefinition) {
        const nodeDef = await ComfyUIApiConstants.getNodeDefinition(comfyuiUrl, nodeClass);
        if (nodeDef) {
          // API 返回的格式是 { "NodeClass": { input: {...}, input_order: {...}, ... } }
          // 我们需要提取出具体的节点定义
          const nodeDefData = nodeDef[nodeClass] || nodeDef;
          nodeDefinitions[nodeClass] = nodeDefData;
          console.log(`   ✅ 获取到 ${nodeClass} 的定义`);
        } else {
          console.log(`   ⚠️ 无法获取 ${nodeClass} 的定义，将使用降级方案`);
        }
      }
      console.log(`\n✅ 成功获取 ${Object.keys(nodeDefinitions).length} / ${nodeClassesNeedDefinition.size} 个节点定义`);
    }
    
    for (const [nodeId, node] of Object.entries(actualNodes)) {
      // 跳过非节点数据
      if (nodeId === 'links' || nodeId === 'groups' || nodeId === 'config' || nodeId === 'extra' || nodeId === 'version') {
        console.log(`  ⏭️ 跳过非节点字段: ${nodeId}`);
        continue;
      }
      
      // ✅ 跳过不参与生成过程的节点类型（Note、PrimitiveNode等）
      const nodeClassType = node.class_type || node.type;
      const auxiliaryNodeTypes = ['Note', 'Reroute', 'PrimitiveNode', 'Comment'];
      if (nodeClassType && auxiliaryNodeTypes.some(type => nodeClassType.includes(type))) {
        console.log(`  ⏭️ 跳过辅助节点: ${nodeId} (${nodeClassType})`);
        continue;
      }
      
      if (!node || typeof node !== 'object') {
        console.warn(`  ⚠️ 跳过无效节点: ${nodeId} (类型: ${typeof node})`);
        continue;
      }
      
      // 验证节点ID格式
      if (nodeId.includes('#') || nodeId.includes(':')) {
        console.warn(`  🔴 节点ID格式异常: ${nodeId}，包含特殊字符`);
      }

      // 初始化节点 - 保留完整的节点结构
      if (!nodeClassType) {
        console.error(`  🔴 严重错误：节点 ${nodeId} 既没有 class_type 也没有 type 属性！`);
        console.error(`     节点数据: ${JSON.stringify(node).substring(0, 200)}`);
      }
      
      prompt[nodeId] = {
        class_type: nodeClassType,
        inputs: {}
      };
      
      console.log(`  ✓ 处理节点 ${nodeId}: class_type=${nodeClassType}${node.class_type ? '' : (nodeClassType ? ` (来自 node.type)` : ' (❌缺失！)')}`);
      // 保留 _meta 字段（如果存在）
      if (node._meta) {
        prompt[nodeId]._meta = node._meta;
      }

      // 如果已经有 inputs 对象（API 格式），直接使用
      if (typeof node.inputs === 'object' && !Array.isArray(node.inputs)) {
        console.log(`  - 节点 ${nodeId} (${prompt[nodeId].class_type}): 已是 API 格式`);
        prompt[nodeId].inputs = { ...node.inputs };
        
        // 并且即使是 API 格式，也检查是否需要从 widgets_values 补充
        if (Array.isArray(node.widgets_values) && node.widgets_values.length > 0) {
          console.log(`  - 节点 ${nodeId}: 补充 widgets_values`);
          const nodeClassType = prompt[nodeId].class_type;
          const nodeDefinition = nodeDefinitions[nodeClassType];
          if (nodeDefinition) {
            // console.log(`     ✅ 找到节点定义 ${JSON.stringify(nodeDefinition)}`);
          } else {
            console.warn(`     ⚠️ 未找到节点定义（在 nodeDefinitions 中查找 "${nodeClassType}"）`);
            console.warn(`     可用的节点定义：${Object.keys(nodeDefinitions).join(', ') || '无'}`);
          }
          this._mergeWidgetValues(prompt[nodeId], node, nodeDefinition, linkMap, comfyuiUrl);
        }
      } 
      // 如果 inputs 是数组（图表格式），需要转换
      else if (Array.isArray(node.inputs)) {
        console.log(`  - 节点 ${nodeId} (${prompt[nodeId].class_type}): 从数组转换`);
        const inputsObj = {};
        
        node.inputs.forEach((input) => {
          if (input.name && input.link !== undefined) {
            // 使用链接映射来解析真实的连接关系
            const linkValue = linkMap[input.link];
            if (linkValue) {
              const sourceNodeId = linkValue[0];
              const sourceOutputIndex = linkValue[1];
              
              // 检查源节点是否是 PrimitiveNode
              if (primitiveValues.hasOwnProperty(sourceNodeId)) {
                // 如果是 PrimitiveNode，直接用其值，不生成链接
                const value = primitiveValues[sourceNodeId];
                inputsObj[input.name] = value;
                console.log(`    ✓ 来自 PrimitiveNode ${sourceNodeId} 的值: ${input.name} = ${value}`);
              } else {
                // 正常节点，生成链接
                inputsObj[input.name] = linkValue; // [sourceNodeId, sourceOutputIndex]
                console.log(`    ✓ 链接 ${input.name}: [${linkValue[0]}, ${linkValue[1]}]`);
              }
            } else {
              // 如果找不到链接定义，这是一个严重错误
              // 不应该出现这种情况，说明工作流数据有问题
              console.error(`  🔴 严重错误: 节点 ${nodeId} 的输入 "${input.name}" 里的 linkId #${input.link} 不在 linkMap 中`);
              console.error(`     应该在 links 数组中找到：[${input.link}, sourceNodeId, sourceOutputIndex, targetNodeId, targetInputIndex, type]`);
              console.error(`     但实际有效的 linkId 只有：${Object.keys(linkMap).sort((a, b) => Number(a) - Number(b)).join(', ')}`);
              console.warn(`  ⚠️ 跳过此输入，不添加无效链接`);
              // 不添加此输入，避免创建无效链接 ['']
            }
          }
          // 注意：如果 input 有 widget，不在这里处理，在后面统一处理
        });
        
        prompt[nodeId].inputs = inputsObj;
        
        // 处理 widgets_values
        if (Array.isArray(node.widgets_values) && node.widgets_values.length > 0) {
          console.log(`  - 节点 ${nodeId}: 处理 widgets_values`);
          const nodeClassType = prompt[nodeId].class_type;
          const nodeDefinition = nodeDefinitions[nodeClassType];
          if (nodeDefinition) {
            // console.log(`     ✅ 找到节点定义 ${JSON.stringify(nodeDefinition)}`);
          } else {
            console.warn(`     ⚠️ 未找到节点定义（在 nodeDefinitions 中查找 "${nodeClassType}"）`);
            console.warn(`     可用的节点定义：${Object.keys(nodeDefinitions).join(', ') || '无'}`);
          }
          this._mergeWidgetValues(prompt[nodeId], node, nodeDefinition, linkMap, comfyuiUrl);
        }
      }
    }

    // 验证最终的 prompt：检查是否有无效的链接
    console.log('\n🔍 验证最终 Prompt 中的链接...');
    let hasErrors = false;
    const missingLinkIds = new Set();
    const invalidNodeLinks = [];
    
    for (const [nodeId, node] of Object.entries(prompt)) {
      if (node.inputs && typeof node.inputs === 'object') {
        for (const [inputName, inputValue] of Object.entries(node.inputs)) {
          // 检查是否有空节点ID的链接
          if (Array.isArray(inputValue) && inputValue.length >= 2) {
            const linkedNodeId = inputValue[0];
            const linkedOutputIdx = inputValue[1];
            
            if (linkedNodeId === '' || linkedNodeId === undefined) {
              // 这可能是一个缺失的 linkId
              missingLinkIds.add(linkedOutputIdx);
              invalidNodeLinks.push({
                nodeId,
                inputName,
                missingLinkId: linkedOutputIdx
              });
              console.error(`  🔴 错误: 节点 ${nodeId} 的输入 "${inputName}" 有无效链接: ["${linkedNodeId}", ${linkedOutputIdx}] (缺失 linkId: ${linkedOutputIdx})`);
              hasErrors = true;
            } else if (!prompt.hasOwnProperty(linkedNodeId)) {
              console.error(`  🔴 错误: 节点 ${nodeId} 的输入 "${inputName}" 链接到不存在的节点: ["${linkedNodeId}", ${linkedOutputIdx}]`);
              hasErrors = true;
            } else {
              console.log(`  ✓ 节点 ${nodeId} 的 "${inputName}" 链接到节点 ${linkedNodeId} 有效`);
            }
          }
        }
      }
    }
    
    if (hasErrors) {
      console.error('\n⚠️ Prompt 验证发现错误，可能导致 ComfyUI 提交失败');
      if (missingLinkIds.size > 0) {
        console.error(`   缺失的 linkId: ${Array.from(missingLinkIds).sort((a, b) => Number(a) - Number(b)).join(', ')}`);
        console.error(`   ❌ 这些 linkId 应该在工作流的 links 数组中定义，但找不到`);
        console.error(`   📝 有问题的节点链接(${invalidNodeLinks.length}个):`);
        invalidNodeLinks.slice(0, 5).forEach(link => {
          console.error(`      - 节点 ${link.nodeId} 的 "${link.inputName}" 缺失 linkId #${link.missingLinkId}`);
        });
        if (invalidNodeLinks.length > 5) {
          console.error(`      ... 还有 ${invalidNodeLinks.length - 5} 个错误`);
        }
      }
    } else {
      console.log('\n✅ Prompt 验证通过，所有链接有效');
    }

    console.log('\n✅ 工作流格式转换完成');
    return prompt;
  }


  /**
   * 从工作流定义中提取 widgets_values
   * 使用以下优先级：
   * 1. 如果参数已通过 link 或用户输入填充，保留
   * 2. 否则从原始节点的 widgets_values 中提取（需要正确映射）
   * @private
   */
  static _mergeWidgetsValuesFromWorkflow(prompt, originalWorkflow) {
    if (!originalWorkflow) {
      return;
    }

    // 确定原始节点数据所在位置
    let originalNodes = originalWorkflow;
    if (Array.isArray(originalWorkflow.nodes)) {
      // 完整工作流 JSON 格式
      originalNodes = {};
      originalWorkflow.nodes.forEach(node => {
        originalNodes[node.id] = node;
      });
    }

    // 遍历 prompt 中的每个节点
    for (const [nodeId, promptNode] of Object.entries(prompt)) {
      const originalNode = originalNodes[nodeId];
      
      if (!originalNode || !Array.isArray(originalNode.widgets_values) || originalNode.widgets_values.length === 0) {
        continue;
      }

      console.log(`  📋 节点 ${nodeId} (${promptNode.class_type}): 提取 ${originalNode.widgets_values.length} 个 widgets_values`);

      // 正确映射 widgets_values
      // 关键是表示哪些是 widget 字段（不是通过 link 传输的）
      
      if (Array.isArray(originalNode.inputs)) {
        // DAG 格式: inputs 是数组，可以了解基于 link 的绑定
        let widgetIndex = 0;
        originalNode.inputs.forEach((input) => {
          // 找到没有 link 的 widget 类型输入
          if (input.widget && input.widget.name && input.link === undefined && widgetIndex < originalNode.widgets_values.length) {
            const widgetName = input.widget.name;
            const value = originalNode.widgets_values[widgetIndex];
            
            // 只填充空值，不覆盖已经填充的值
            if (!(widgetName in promptNode.inputs) || promptNode.inputs[widgetName] === undefined || 
                promptNode.inputs[widgetName] === null || promptNode.inputs[widgetName] === '') {
              promptNode.inputs[widgetName] = value;
              console.log(`    ✅ ${widgetName} = ${value} (来自 widgets_values[${widgetIndex}])`);
            }
            widgetIndex++;
          }
        });
      }
      // 注意：API 格式中已经丢失了 inputs 数组信息，一旦转换为 API 格式就无法正确提取
    }
  }

  /**
   * 根据节点定义正确地从 widgets_values 中提取参数
   * 优先级：
   * 1. input_order.required 确定处理顺序
   * 2. input.required 确定所有字段
   * 3. links 标识已连接的字段 - 保留链接
   * 4. 剩余字段用 widgets_values 填充
   * 5. 自定义参数覆盖所有
   * @private
   */
  static _mergeWidgetValues(promptNode, sourceNode, nodeDefinition, linkMap, comfyuiUrl) {
    if (!sourceNode) {
      return;
    }

    console.log(`  📋 开始处理 widgets_values (${sourceNode.widgets_values ? sourceNode.widgets_values.length : 0} 个)`);
    // console.log(`  📋 开始处理 widgets_values (${sourceNode.widgets_values ? sourceNode.widgets_values.length : 0} 个)，节点定义: ${JSON.stringify(nodeDefinition.input.required)}`);
    // 如果有节点定义，使用更精确的方法
    if (nodeDefinition && nodeDefinition.input && nodeDefinition.input.required) {
      console.log(`  ✅ 使用节点定义来处理 widgets_values`);
      this._mergeWidgetValuesUsingDefinition(promptNode, sourceNode, nodeDefinition, linkMap);
    } else if (Array.isArray(sourceNode.inputs) && Array.isArray(sourceNode.widgets_values)) {
      // 降级方案：使用 DAG 格式信息
      console.log(`  ℹ️ 没有节点定义，使用 DAG 格式来处理 widgets_values `);
      this._mergeWidgetValuesFromDagFormat(promptNode, sourceNode);
    } else {
      console.log(`  ⚠️ 没有有效的节点定义或 DAG 信息，无法处理 widgets_values`);
    }
  }

  /**
   * 使用节点定义来正确映射 widgets_values
   * @private
   */
  static _mergeWidgetValuesUsingDefinition(promptNode, sourceNode, nodeDefinition, linkMap) {
    if (!nodeDefinition.input || !nodeDefinition.input.required) {
      return;
    }

    const inputOrder = (nodeDefinition.input_order && nodeDefinition.input_order.required) || Object.keys(nodeDefinition.input.required);
    const requiredFields = nodeDefinition.input.required;
    const widgets_values = sourceNode.widgets_values || [];
    
    console.log(`    📋 此节点有 ${widgets_values.length} 个widgets_values，需要映射到 ${inputOrder.length} 个字段`);
    
    // sourceNode.inputs 可能是数组（DAG 格式）或对象（API 格式）
    const sourceInputs = Array.isArray(sourceNode.inputs) ? sourceNode.inputs : [];
    linkMap = linkMap || {};

    // 链接类型字段不应该从 widgets_values 填充
    const linkTypes = ['MODEL', 'CONDITIONING', 'LATENT', 'IMAGE', 'CLIP', 'VAE'];

    let widgetIndex = 0;
    let processedFields = new Set();

    // 按照 input_order 处理字段
    for (const fieldName of inputOrder) {
      if (!(fieldName in requiredFields)) {
        continue;
      }

      const fieldDef = requiredFields[fieldName];
      processedFields.add(fieldName);

      // 检查字段是否已经有值或是一个链接
      const currentValue = promptNode.inputs[fieldName];
      const hasValue = currentValue !== undefined && currentValue !== null && currentValue !== '';
      const isLink = Array.isArray(currentValue); // 链接是数组 [sourceNodeId, outputIndex]
      
      if (hasValue) {
        if (isLink) {
          console.log(`    ℹ️ ${fieldName} 已是链接 [${currentValue[0]}, ${currentValue[1]}]，跳过 widgets_values`);
        } else {
          console.log(`    ℹ️ ${fieldName} 已有值: ${JSON.stringify(currentValue)}，跳过 widgets_values`);
        }
        continue;
      }

      // 判断是否是链接类型
      let isLinkType = false;
      if (Array.isArray(fieldDef) && fieldDef.length > 0) {
        const fieldType = fieldDef[0];
        if (typeof fieldType === 'string') {
          isLinkType = linkTypes.includes(fieldType);
        } else if (Array.isArray(fieldType)) {
          // 是选择列表类型，不是链接类型
          console.log(`      📋 ${fieldName} 是选择列表类型: [${fieldType.slice(0, 3).join(', ')}${fieldType.length > 3 ? ', ...' : ''}]`);
          isLinkType = false;
        }
      }

      // 链接类型字段：判断是否已在 sourceNode.inputs 中有链接
      if (isLinkType) {
        // 检查是否有链接（DAG 格式）
        let hasLink = false;
        for (const input of sourceInputs) {
          if (input.name === fieldName && input.link !== undefined) {
            hasLink = true;
            console.log(`    ℹ️ ${fieldName} 是链接类型且已有链接 #${input.link}，跳过 widgets_values`);
            break;
          }
        }
        // 如果是链接类型且已有链接，不填充
        if (hasLink) {
          continue;
        } else {
          console.log(`    👀 ${fieldName} 是链接类型但没有链接，可从 widgets_values 填充`);
        }
      }

      // 尝试从 widgets_values 填充
      if (widgetIndex < widgets_values.length) {
        const value = widgets_values[widgetIndex];
        promptNode.inputs[fieldName] = value;
        console.log(`    ✅ ${fieldName} = ${JSON.stringify(value)} (widgets_values[${widgetIndex}])`);
        widgetIndex++;
        
        // 检查是否有 control_after_generate 属性，它会占用两个 widgets_values 位置
        const fieldDefArray = Array.isArray(fieldDef) ? fieldDef : [fieldDef];
        if (fieldDefArray.length > 1 && fieldDefArray[1] && fieldDefArray[1].control_after_generate) {
          console.log(`    🔠 ${fieldName} 有 control_after_generate 属性，卫生士会帮你管理，跳过下一个 widgets_values`);
          widgetIndex++; // 跳过第二个位置，因为它是由 ComfyUI 自动管理的
        }
      }
    }
    
    // 报告未使用的 widgets_values
    if (widgetIndex < widgets_values.length) {
      console.log(`    💡 有 ${widgets_values.length - widgetIndex} 个 widgets_values 未被使用。可能原因：`);
      console.log(`       - 节点的所有组件都已通过 links 传入`);
      console.log(`       - 查看欲供的 widgets_values: ${JSON.stringify(widgets_values.slice(widgetIndex))}`);
    }
  }

  /**
   * 从 DAG 格式（inputs 数组）提取 widgets_values
   * @private
   */
  static _mergeWidgetValuesFromDagFormat(promptNode, sourceNode) {
    if (!Array.isArray(sourceNode.inputs) || !Array.isArray(sourceNode.widgets_values)) {
      return;
    }

    let widgetIndex = 0;
    let totalWidgets = 0;
    const inputsList = [];
    
    // 需先计算是否有 widget 类型需要填充
    sourceNode.inputs.forEach((input) => {
      if (input.widget && input.widget.name && input.link === undefined) {
        totalWidgets++;
        inputsList.push(`${input.name}(${input.widget.name})`);
      }
    });
    
    if (sourceNode.inputs.length === 0) {
      console.log(`    ⚠️ DAG 格式：inputs 数组为空，无法处理 widgets_values`);
    } else if (totalWidgets === 0) {
      const allInputsNames = sourceNode.inputs.map((i, idx) => {
        const hasLink = i.link !== undefined ? `[link=${i.link}]` : '';
        const hasWidget = i.widget ? `[widget=${i.widget.name}]` : '';
        return `${i.name}${hasLink}${hasWidget}`;
      }).join(', ');
      console.log(`    ⚠️ DAG 格式：有 ${sourceNode.widgets_values.length} 个 widgets_values，但 inputs 中没有不有 link 的 widget 字段`);
      console.log(`       inputs: [${allInputsNames}]`);
      console.log(`    💡 这可能表示工作流数据异常，或者应该使用节点定义来处理这些 widgets_values`);
    } else {
      console.log(`    📋 DAG 格式：有 ${sourceNode.widgets_values.length} 个 widgets_values，可填充 ${totalWidgets} 个字段: [${inputsList.join(', ')}]`);
    }

    // 遍历 inputs 数组，找出没有 link 的 widget 类型输入
    sourceNode.inputs.forEach((input) => {
      // 需要有 widget 属性且没有 link
      if (input.widget && input.widget.name && input.link === undefined) {
        const widgetName = input.widget.name;

        // 只填充空值
        if (!(widgetName in promptNode.inputs) || promptNode.inputs[widgetName] === undefined ||
            promptNode.inputs[widgetName] === null || promptNode.inputs[widgetName] === '') {
          
          if (widgetIndex < sourceNode.widgets_values.length) {
            const value = sourceNode.widgets_values[widgetIndex];
            promptNode.inputs[widgetName] = value;
            console.log(`    ✅ ${widgetName} = ${JSON.stringify(value)} (DAG widgets_values[${widgetIndex}])`);
            widgetIndex++;
          }
        }
      }
    });
  }

  /**
   * 提交任务到 ComfyUI
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {Object} prompt - ComfyUI prompt 对象（内层的节点定义）
   * @returns {Promise<string>} 返回任务 ID
   */
  static async submitTask(comfyuiUrl, prompt) {
    try {
      console.log('📤 准备提交任务到 ComfyUI');
      // ... existing code ...
      
      // 获取固定的 clientId
      const { getWSMiddleware } = require('../middleware/wsMiddleware');
      const wsMiddleware = getWSMiddleware();
      const clientId = wsMiddleware.getFixedClientId();
      wsMiddleware.getBroadcaster().connectToComfyUI(comfyuiUrl);
      
      // ... existing code ...
      
      // 包装成 ComfyUI API 期望的格式
      const requestPayload = {
        client_id: clientId,
        prompt: prompt
      };

      console.log('\n📋 完整的 API 请求结构:');
      const fullRequest = JSON.stringify(requestPayload);
      console.log(fullRequest);
      console.log(`🆔 使用固定的 clientId: ${clientId}`);
      
      // 调用 API 常量的方法提交（已包含日志）
      const taskId = await ComfyUIApiConstants.submitPrompt(comfyuiUrl, requestPayload);
      return taskId;
    } catch (error) {
      console.error('\n❌ 任务提交失败');
      console.error(`   URL: ${ComfyUIApiConstants.getPromptSubmitUrl(comfyuiUrl)}`);
      console.error(`   错误: ${error.message}`);
      if (error.response) {
        console.error(`   HTTP状态: ${error.response.status}`);
        console.error(`   响应体: ${JSON.stringify(error.response.data)}`);
      }
      throw new Error(`提交任务失败: ${error.message}`);
    }
  }

  /**
   * 生成唯一的 client_id
   * @private
   * @returns {string} client_id
   */
  static _generateClientId() {
    return `client_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  /**
   * 获取任务执行进度（单次查询）
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {string} taskId - 任务 ID
   * @returns {Promise<Object>} 返回进度信息
   * 返回格式：{
   *   taskId: string,
   *   status: 'queued' | 'executing' | 'completed' | 'error' | 'unknown',
   *   progress: number (0-100),
   *   currentNode: string | null,
   *   outputs: Object | null,
   *   error: string | null,
   *   timestamp: string
   * }
   */
  static async getTaskProgress(comfyuiUrl, taskId) {
    try {
      console.log(`🔍 查询任务进度: ${taskId}`);
      const result = await ComfyUIApiConstants.getHistory(comfyuiUrl, taskId);
      const history = result[taskId];

      // 如果历史记录存在，说明任务已经执行过或正在执行
      if (history) {
        // 任务已完成
        if (history.outputs) {
          console.log(`✅ 任务 ${taskId} 已完成`);
          return {
            taskId,
            status: 'completed',
            progress: 100,
            currentNode: null,
            outputs: history.outputs,
            error: null,
            timestamp: new Date().toISOString()
          };
        }
        // 任务执行出错
        else if (history.error) {
          console.warn(`⚠️ 任务 ${taskId} 执行出错: ${history.error}`);
          return {
            taskId,
            status: 'error',
            progress: 0,
            currentNode: null,
            outputs: null,
            error: history.error,
            timestamp: new Date().toISOString()
          };
        }
        // 任务正在执行（有历史记录但没有完整的输出或错误）
        else {
          console.log(`⏳ 任务 ${taskId} 执行中`);
          return {
            taskId,
            status: 'executing',
            progress: 50,
            currentNode: null,
            outputs: null,
            error: null,
            timestamp: new Date().toISOString()
          };
        }
      }

      // 历史记录不存在，任务可能在队列中
      console.log(`📋 任务 ${taskId} 在队列中或未开始`);
      return {
        taskId,
        status: 'queued',
        progress: 0,
        currentNode: null,
        outputs: null,
        error: null,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error(`❌ 获取任务进度失败: ${error.message}`);
      return {
        taskId,
        status: 'unknown',
        progress: 0,
        currentNode: null,
        outputs: null,
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * 查询任务执行结果
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {string} taskId - 任务 ID
   * @param {number} maxWaitTime - 最长等待时间（毫秒）
   * @returns {Promise<Object>} 返回任务执行结果
   */
  static async queryTaskResult(comfyuiUrl, taskId, maxWaitTime = 300000) {
    const startTime = Date.now();
    const pollInterval = 10000; // 每5秒轮询一次

    return new Promise((resolve, reject) => {
      const poll = async () => {
        try {
          const result = await ComfyUIApiConstants.getHistory(comfyuiUrl, taskId);
          const history = result[taskId];

          if (history) {
            // 任务已完成
            if (history.outputs) {
              console.log(`\n✅ 任务结果查询成功`);
              console.log(`   任务ID: ${taskId}`);
              console.log(`   状态: 已完成`);
              console.log(`   输出数据: ${JSON.stringify(history.outputs).substring(0, 100)}...`);
              console.log(`✅ 任务 ${taskId} 已完成`);
              resolve({
                taskId,
                status: 'completed',
                outputs: history.outputs,
                timestamp: new Date().toISOString()
              });
            } else if (history.error) {
              console.error(`\n❌ 任务执行失败`);
              console.error(`   任务ID: ${taskId}`);
              console.error(`   错误: ${history.error}`);
              console.error(`❌ 任务 ${taskId} 执行失败: ${history.error}`);
              reject(new Error(`任务执行失败: ${history.error}`));
            }
          } else {
            // 任务仍在执行
            const elapsedTime = Date.now() - startTime;
            console.log(`   任务还未完成，已等待 ${(elapsedTime / 1000).toFixed(1)} 秒`);

            if (elapsedTime > maxWaitTime) {
              reject(new Error(`任务超时（超过 ${maxWaitTime / 1000} 秒）`));
            } else {
              // 继续轮询
              setTimeout(poll, pollInterval);
            }
          }
        } catch (error) {
          console.error(`\n❌ 查询任务结果失败`);
          console.error(`   任务ID: ${taskId}`);
          console.error(`   错误: ${error.message}`);
          
          if (error.response?.status === 404) {
            console.log(`   历史记录不存在，继续轮询...`);
            // 历史记录不存在，继续轮询
            const elapsedTime = Date.now() - startTime;

            if (elapsedTime > maxWaitTime) {
              reject(new Error(`任务超时（超过 ${maxWaitTime / 1000} 秒）`));
            } else {
              setTimeout(poll, pollInterval);
            }
          } else {
            reject(error);
          }
        }
      };

      poll();
    });
  }

  /**
   * 完整的任务流程：参数验证 → 文件上传 → Prompt 拼装 → 任务提交 → 结果查询
   * @param {Object} config - 配置对象
   *   - comfyuiUrl: ComfyUI 服务器地址
   *   - scenarioType: 场景类型
   *   - nodeMapping: 节点映射
   *   - workflowTemplate: 工作流模板
   *   - params: 用户参数
   * @returns {Promise<Object>} 返回执行结果
   */
  static async executeTask(config) {
    const { comfyuiUrl, scenarioType, nodeMapping, workflowTemplate, params } = config;

    try {
      console.log('\n========== 开始 ComfyUI 任务流程 =========');
      console.log(`🎯 场景: ${scenarioType}`);
      console.log(`🖥️  服务器: ${comfyuiUrl}`);

      // 1. 处理文件参数（上传到 ComfyUI）
      const processedParams = { ...params };
      const scenarioParams = this.getScenarioParams(scenarioType);
      const fileParams = scenarioParams.filter(p => p.type === 'file');

      for (const fileParam of fileParams) {
        if (params[fileParam.name]) {
          console.log(`📤 上传文件参数: ${fileParam.name}`);
          const fileData = params[fileParam.name];
          console.log(`📌 文件数据类型: ${typeof fileData}`);
          console.log(`📌 文件数据内容 (前100字符): ${JSON.stringify(fileData).substring(0, 100)}`);
          const filePath = await this.uploadFileToComfyUI(
            comfyuiUrl,
            fileData,
            `${fileParam.name}_${Date.now()}`
          );
          processedParams[fileParam.name] = filePath;
        }
      }

      // 2. 拼装 Prompt
      console.log('\n📋 processedParams 内容:');
      for (const [key, value] of Object.entries(processedParams)) {
        const displayValue = typeof value === 'string' && value.length > 50 ? value.substring(0, 50) + '...' : value;
        console.log(`  - ${key}: ${displayValue}`);
      }
      const prompt = await this.buildPrompt(scenarioType, nodeMapping, processedParams, workflowTemplate, comfyuiUrl);

      // 3. 提交任务
      const taskId = await this.submitTask(comfyuiUrl, prompt);

      // 4. 查询结果
      const result = await this.queryTaskResult(comfyuiUrl, taskId);

      console.log('========== ComfyUI 任务流程完成 =========\n');

      return result;
    } catch (error) {
      console.error('❌ 任务执行失败:', error.message);
      throw error;
    }
  }

  /**
   * 提取输出结果中的文件路径（图片、视频、音频等）
   * @param {Object} outputs - ComfyUI 输出对象
   * @param {string} scenarioType - 场景类型
   * @param {string} comfyuiUrl - ComfyUI 服务地址（可选，用于拼接 URL）
   * @returns {Object} 提取的结果
   */
  static extractOutputFiles(outputs, scenarioType, comfyuiUrl) {
    const result = {
      images: [],
      videos: [],
      audios: [],
      texts: [],
      raw: outputs
    };

    // 根据文件扩展名判断媒体类型
    const getMediaTypeByFilename = (filename) => {
      const name = filename.toLowerCase();
      if (/\.(mp4|avi|mov|mkv|webm|flv|m3u8|webp)$/i.test(name)) return 'video';
      if (/\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(name)) return 'audio';
      if (/\.(jpg|jpeg|png|gif|bmp|webp)$/i.test(name)) return 'image';
      return 'image'; // 默认为图片
    };

    try {
      console.log('\n========== 提取输出文件 =========');
      console.log('场景类型:', scenarioType);
      console.log('原始输出数据:', JSON.stringify(outputs, null, 2));
      
      for (const [nodeId, output] of Object.entries(outputs)) {
        console.log(`\n处理节点 ${nodeId}:`, output);
        // 提取图片（支持 image 和 images 两种命名）
        const imageOutput = output.images || output.image;
        if (imageOutput && Array.isArray(imageOutput)) {
          imageOutput.forEach(img => {
            // ComfyUI 返回的格式：{filename, subfolder, type} 或字符串
            const filename = typeof img === 'string' ? img : img.filename;
            const subfolder = typeof img === 'string' ? '' : (img.subfolder || '');
            const comfyType = typeof img === 'string' ? 'output' : (img.type || 'output');
            
            // 根据文件扩展名判断真正的媒体类型
            const detectedMediaType = getMediaTypeByFilename(filename);
            console.log(`  📊 输出数据: filename=${filename}, subfolder=${subfolder}, type=${comfyType}, 检测到类型=${detectedMediaType}`);
            
            // 构建 URL（如果提供了 ComfyUI 地址）
            let url = null;
            if (comfyuiUrl) {
              let urlParams = `filename=${filename}&type=${comfyType}`;
              if (subfolder) {
                urlParams += `&subfolder=${subfolder}`;
              }
              url = `${comfyuiUrl}/api/view?${urlParams}`;
              console.log(`  🔗 生成URL: ${url}`);
            }
            
            const fileObj = {
              filename: filename,
              subfolder: subfolder,
              type: comfyType,  // ComfyUI 返回的原始 type 值
              mediaType: detectedMediaType,  // 根据文件名检测的媒体类型
              nodeId: nodeId,
              url: url
            };
            
            // 根据检测到的媒体类型添加到相应的数组
            if (detectedMediaType === 'video') {
              result.videos.push(fileObj);
            } else if (detectedMediaType === 'audio') {
              result.audios.push(fileObj);
            } else {
              result.images.push(fileObj);
            }
          });
        }

        // 提取视频（支持 video 和 videos 两种命名 - 以及可能出现在 images 中的视频）
        const videoOutput = output.videos || output.video;
        if (videoOutput && Array.isArray(videoOutput)) {
          videoOutput.forEach(video => {
            // ComfyUI 返回的格式：{filename, subfolder, type} 或字符串
            const filename = typeof video === 'string' ? video : video.filename;
            const subfolder = typeof video === 'string' ? '' : (video.subfolder || '');
            const comfyType = typeof video === 'string' ? 'output' : (video.type || 'output');
            
            console.log(`  📊 视频数据: filename=${filename}, subfolder=${subfolder}, type=${comfyType}`);
            
            // 构建 URL（如果提供了 ComfyUI 地址）
            let url = null;
            if (comfyuiUrl) {
              let urlParams = `filename=${filename}&type=${comfyType}`;
              if (subfolder) {
                urlParams += `&subfolder=${subfolder}`;
              }
              url = `${comfyuiUrl}/api/view?${urlParams}`;
              console.log(`  🔗 生成URL: ${url}`);
            }
            
            result.videos.push({
              filename: filename,
              subfolder: subfolder,
              type: comfyType,  // ComfyUI 返回的原始 type 值
              mediaType: 'video',  // 我们的分类
              nodeId: nodeId,
              url: url
            });
          });
        }

        // 提取音频（支持 audio 和 audios 两种命名）
        const audioOutput = output.audios || output.audio;
        if (audioOutput && Array.isArray(audioOutput)) {
          audioOutput.forEach(audio => {
            // ComfyUI 返回的格式：{filename, subfolder, type} 或字符串
            const filename = typeof audio === 'string' ? audio : audio.filename;
            const subfolder = typeof audio === 'string' ? '' : (audio.subfolder || '');
            const comfyType = typeof audio === 'string' ? 'output' : (audio.type || 'output');
            
            console.log(`  📊 音频数据: filename=${filename}, subfolder=${subfolder}, type=${comfyType}`);
            
            // 构建 URL（如果提供了 ComfyUI 地址）
            let url = null;
            if (comfyuiUrl) {
              let urlParams = `filename=${filename}&type=${comfyType}`;
              if (subfolder) {
                urlParams += `&subfolder=${subfolder}`;
              }
              url = `${comfyuiUrl}/api/view?${urlParams}`;
              console.log(`  🔗 生成URL: ${url}`);
            }
            
            result.audios.push({
              filename: filename,
              subfolder: subfolder,
              type: comfyType,  // ComfyUI 返回的原始 type 值
              mediaType: 'audio',  // 我们的分类
              nodeId: nodeId,
              url: url
            });
          });
        }

        // 提取文本
        if (output.text && Array.isArray(output.text)) {
          result.texts.push(...output.text.map(text => ({
            content: text,
            type: 'text',
            nodeId
          })));
        }
      }

      console.log('\n========== 提取结果 =========');
      console.log(`✅ 图片: ${result.images.length} 张`);
      console.log(`✅ 视频: ${result.videos.length} 个`);
      console.log(`✅ 音频: ${result.audios.length} 个`);
      console.log(`✅ 文本: ${result.texts.length} 条`);

      return result;
    } catch (error) {
      console.error('⚠️ 提取输出失败:', error.message);
      return result;
    }
  }

  /**
   * 下载 ComfyUI 生成的文件到本地
   * @param {string} comfyuiUrl - ComfyUI 服务地址
   * @param {Array} files - 待下载的文件列表（从 extractOutputFiles 返回）
   * @param {string} outputDir - 本地保存目录（默认：./downloads/comfyui）
   * @returns {Promise<Object>} 下载结果
   */
  static async downloadFilesToLocal(comfyuiUrl, files, outputDir = './downloads/comfyui') {
    const fs = require('fs');
    const path = require('path');
    const axios = require('axios');

    const result = {
      success: true,
      message: '文件下载完成',
      downloadedFiles: [],
      failedFiles: [],
      localPaths: []
    };

    try {
      // 创建输出目录
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
        console.log(`📁 创建本地目录: ${outputDir}`);
      }

      // 处理图片
      if (files.images && files.images.length > 0) {
        console.log(`\n🖼️ 开始下载 ${files.images.length} 张图片...`);
        for (const img of files.images) {
          try {
            // 构建完整 URL，使用对象中保存的 type 值
            let urlParams = `filename=${img.filename}&type=${img.type || 'output'}`;
            if (img.subfolder) {
              urlParams += `&subfolder=${img.subfolder}`;
            }
            const url = `${comfyuiUrl}/api/view?${urlParams}`;
            const localPath = path.join(outputDir, `image_${Date.now()}_${img.filename}`);
            
            await this._downloadFile(url, localPath);
            // 生成本项目的访问路径
            const accessiblePath = `/api/files/${localPath.replace(/\\/g, '/').replace(/^\./, '')}`;
            result.downloadedFiles.push({ ...img, comfyuiUrl: url, localPath, accessiblePath });
            result.localPaths.push(localPath);
            console.log(`  ✅ 已下载: ${img.filename} → ${localPath}`);
            console.log(`     📎 访问URL: ${accessiblePath}`);
          } catch (error) {
            result.failedFiles.push({ ...img, error: error.message });
            console.error(`  ❌ 下载失败: ${img.filename} - ${error.message}`);
          }
        }
      }

      // 处理视频
      if (files.videos && files.videos.length > 0) {
        console.log(`\n🎬 开始下载 ${files.videos.length} 个视频...`);
        for (const video of files.videos) {
          try {
            // 构建完整 URL，使用对象中保存的 type 值
            let urlParams = `filename=${video.filename}&type=${video.type || 'output'}`;
            if (video.subfolder) {
              urlParams += `&subfolder=${video.subfolder}`;
            }
            const url = `${comfyuiUrl}/api/view?${urlParams}`;
            const localPath = path.join(outputDir, `video_${Date.now()}_${video.filename}`);
            
            await this._downloadFile(url, localPath);
            // 生成本项目的访问路径
            const accessiblePath = `/api/files/${localPath.replace(/\\/g, '/').replace(/^\./, '')}`;
            result.downloadedFiles.push({ ...video, comfyuiUrl: url, localPath, accessiblePath });
            result.localPaths.push(localPath);
            console.log(`  ✅ 已下载: ${video.filename} → ${localPath}`);
            console.log(`     📎 访问URL: ${accessiblePath}`);
          } catch (error) {
            result.failedFiles.push({ ...video, error: error.message });
            console.error(`  ❌ 下载失败: ${video.filename} - ${error.message}`);
          }
        }
      }

      // 处理音频
      if (files.audios && files.audios.length > 0) {
        console.log(`\n🎵 开始下载 ${files.audios.length} 个音频...`);
        for (const audio of files.audios) {
          try {
            // 构建完整 URL，使用对象中保存的 type 值
            let urlParams = `filename=${audio.filename}&type=${audio.type || 'output'}`;
            if (audio.subfolder) {
              urlParams += `&subfolder=${audio.subfolder}`;
            }
            const url = `${comfyuiUrl}/api/view?${urlParams}`;
            const localPath = path.join(outputDir, `audio_${Date.now()}_${audio.filename}`);
            
            await this._downloadFile(url, localPath);
            // 生成本项目的访问路径
            const accessiblePath = `/api/files/${localPath.replace(/\\/g, '/').replace(/^\./, '')}`;
            result.downloadedFiles.push({ ...audio, comfyuiUrl: url, localPath, accessiblePath });
            result.localPaths.push(localPath);
            console.log(`  ✅ 已下载: ${audio.filename} → ${localPath}`);
          } catch (error) {
            result.failedFiles.push({ ...audio, error: error.message });
            console.error(`  ❌ 下载失败: ${audio.filename} - ${error.message}`);
          }
        }
      }

      if (result.failedFiles.length > 0) {
        result.success = false;
        result.message = `成功下载 ${result.downloadedFiles.length} 个文件，失败 ${result.failedFiles.length} 个`;
      } else {
        console.log(`\n✅ 所有文件下载完成！`);
      }

      return result;
    } catch (error) {
      console.error('❌ 文件下载流程失败:', error.message);
      return {
        success: false,
        message: `文件下载失败: ${error.message}`,
        downloadedFiles: result.downloadedFiles,
        failedFiles: result.failedFiles,
        localPaths: result.localPaths
      };
    }
  }

  /**
   * 私有方法：下载单个文件
   * @private
   */
  static async _downloadFile(url, localPath) {
    const fs = require('fs');
    const axios = require('axios');

    try {
      const response = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 60000
      });
      
      fs.writeFileSync(localPath, response.data);
      return localPath;
    } catch (error) {
      throw new Error(`无法下载文件 ${url}: ${error.message}`);
    }
  }
}

module.exports = { ComfyUITaskService };
