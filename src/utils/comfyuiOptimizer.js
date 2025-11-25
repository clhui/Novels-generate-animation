/**
 * 🎨 ComfyUI配置优化器
 * 简化ComfyUI工作流配置的复杂性
 */

const fs = require('fs');
const path = require('path');

class ComfyUIConfigOptimizer {
  /**
   * 从工作流文件自动检测配置
   * @param {string} workflowPath - 工作流文件路径
   * @returns {Object} 自动检测的配置
   */
  static analyzeWorkflow(workflowPath) {
    console.log('\n🔍 分析ComfyUI工作流...');
    console.log('工作流文件:', workflowPath);

    try {
      if (!fs.existsSync(workflowPath)) {
        throw new Error('工作流文件不存在');
      }

      const workflowContent = fs.readFileSync(workflowPath, 'utf8');
      const workflow = JSON.parse(workflowContent);

      // 分析工作流结构
      const analysis = {
        nodeCount: Object.keys(workflow).length,
        nodes: {},
        outputNodes: [],
        inputNodes: [],
        suggestedConfig: {}
      };

      // 遍历所有节点
      for (const [nodeId, nodeData] of Object.entries(workflow)) {
        analysis.nodes[nodeId] = {
          classType: nodeData.class_type,
          inputs: nodeData.inputs || {}
        };

        // 识别特殊节点
        if (nodeData.class_type?.includes('Output') || nodeData.class_type?.includes('Save')) {
          analysis.outputNodes.push(nodeId);
        }

        // 识别CLIP文本节点（通常用于正向提示词）
        if (nodeData.class_type?.includes('CLIP') && nodeData.class_type?.includes('Text')) {
          analysis.suggestedConfig.positive_prompt_node = nodeId;
        }

        // 识别负向提示词节点
        if (nodeData.inputs?.negative !== undefined) {
          analysis.suggestedConfig.negative_prompt_node = nodeId;
        }

        // 识别采样器节点
        if (nodeData.class_type?.includes('Sampler') || nodeData.class_type?.includes('KSampler')) {
          analysis.suggestedConfig.sampler_node = nodeId;
          // 从采样器提取默认参数
          if (nodeData.inputs) {
            if (nodeData.inputs.steps !== undefined) {
              analysis.suggestedConfig.default_steps = nodeData.inputs.steps;
            }
            if (nodeData.inputs.cfg !== undefined) {
              analysis.suggestedConfig.default_cfg = nodeData.inputs.cfg;
            }
          }
        }

        // 识别加载模型节点
        if (nodeData.class_type?.includes('LoadModel') || nodeData.class_type?.includes('CheckpointLoader')) {
          analysis.suggestedConfig.model_loader_node = nodeId;
        }
      }

      console.log('✅ 工作流分析完成');
      console.log('  节点总数:', analysis.nodeCount);
      console.log('  输出节点:', analysis.outputNodes.join(', '));
      console.log('  建议配置:', JSON.stringify(analysis.suggestedConfig, null, 2));

      return analysis;
    } catch (error) {
      console.error('❌ 工作流分析失败:', error.message);
      throw error;
    }
  }

  /**
   * 从工作流自动生成简化的ComfyUI配置
   * @param {string} workflowPath - 工作流文件路径
   * @returns {Object} 简化的配置对象
   */
  static generateSimplifiedConfig(workflowPath) {
    const analysis = this.analyzeWorkflow(workflowPath);

    return {
      workflow_template: path.basename(workflowPath),
      workflow_name: path.basename(workflowPath, path.extname(workflowPath)),
      nodes_count: analysis.nodeCount,
      output_nodes: analysis.outputNodes,
      
      // 参数配置
      parameters: {
        positive_prompt_node: analysis.suggestedConfig.positive_prompt_node,
        negative_prompt_node: analysis.suggestedConfig.negative_prompt_node,
        sampler_node: analysis.suggestedConfig.sampler_node,
        model_loader_node: analysis.suggestedConfig.model_loader_node
      },

      // 默认参数
      defaults: {
        steps: analysis.suggestedConfig.default_steps || 20,
        cfg: analysis.suggestedConfig.default_cfg || 7.0,
        seed: Math.floor(Math.random() * 1000000)
      },

      // 自动检测支持的API类型
      supported_api_types: this.detectSupportedApiTypes(analysis)
    };
  }

  /**
   * 根据工作流节点检测支持的API类型
   */
  static detectSupportedApiTypes(analysis) {
    const supportedTypes = new Set();

    for (const [nodeId, nodeData] of Object.entries(analysis.nodes)) {
      const classType = nodeData.classType?.toLowerCase() || '';

      // 检测文生图
      if (classType.includes('sampler') || classType.includes('ksampler')) {
        supportedTypes.add('text2image');
      }

      // 检测图生图
      if (classType.includes('img') || classType.includes('image')) {
        supportedTypes.add('image2image');
      }

      // 检测视频相关
      if (classType.includes('video') || classType.includes('frame')) {
        supportedTypes.add('text2video');
      }
    }

    // 默认都支持文生图
    if (supportedTypes.size === 0) {
      supportedTypes.add('text2image');
    }

    return Array.from(supportedTypes);
  }

  /**
   * 获取工作流列表
   * @param {string} workflowDir - 工作流目录
   * @returns {Array} 工作流列表
   */
  static getWorkflows(workflowDir = './comfyui_workflows') {
    console.log('\n📂 扫描工作流目录:', workflowDir);

    try {
      if (!fs.existsSync(workflowDir)) {
        console.log('⚠️ 工作流目录不存在，返回空列表');
        return [];
      }

      const files = fs.readdirSync(workflowDir);
      const workflows = files.filter(f => f.endsWith('.json')).map(f => ({
        name: f.replace('.json', ''),
        path: path.join(workflowDir, f),
        file: f
      }));

      console.log(`✅ 找到 ${workflows.length} 个工作流`);
      workflows.forEach(w => console.log(`  • ${w.name}`));

      return workflows;
    } catch (error) {
      console.error('❌ 扫描工作流失败:', error.message);
      return [];
    }
  }

  /**
   * 为特定API类型推荐工作流
   * @param {string} apiType - API类型（text2image等）
   * @param {string} workflowDir - 工作流目录
   * @returns {Array} 推荐的工作流
   */
  static recommendWorkflows(apiType, workflowDir = './comfyui_workflows') {
    console.log(`\n🎯 为 ${apiType} 推荐工作流...`);

    const workflows = this.getWorkflows(workflowDir);
    const recommendations = [];

    for (const workflow of workflows) {
      try {
        const analysis = this.analyzeWorkflow(workflow.path);
        const supportedTypes = this.detectSupportedApiTypes(analysis);

        if (supportedTypes.includes(apiType)) {
          recommendations.push({
            name: workflow.name,
            file: workflow.file,
            supportedTypes: supportedTypes,
            nodeCount: analysis.nodeCount,
            config: this.generateSimplifiedConfig(workflow.path)
          });
        }
      } catch (error) {
        console.warn(`⚠️ 分析工作流 ${workflow.name} 失败:`, error.message);
      }
    }

    console.log(`✅ 找到 ${recommendations.length} 个推荐工作流`);
    return recommendations;
  }

  /**
   * 生成ComfyUI配置的完整UI schema
   * @returns {Object} UI Schema定义
   */
  static getComfyUISchema() {
    return {
      type: 'comfyui',
      name: 'ComfyUI本地部署',
      sections: [
        {
          name: 'basic',
          title: '基本配置',
          fields: [
            {
              name: 'endpoint',
              type: 'text',
              label: 'ComfyUI地址',
              placeholder: 'http://localhost:8188/prompt',
              required: true,
              help: '本地ComfyUI服务器地址'
            }
          ]
        },
        {
          name: 'workflow',
          title: '工作流选择',
          fields: [
            {
              name: 'workflow_template',
              type: 'select',
              label: '选择工作流',
              options: [], // 运行时动态填充
              required: true,
              help: '选择要使用的ComfyUI工作流'
            },
            {
              name: 'api_type',
              type: 'select',
              label: '生成方式',
              options: ['text2image', 'image2image', 'text2video', 'image2video', 'lip2video'],
              required: true
            }
          ]
        },
        {
          name: 'parameters',
          title: '参数配置',
          fields: [
            {
              name: 'positive_prompt_node',
              type: 'text',
              label: '正向提示词节点ID',
              help: '通常是CLIP Text Encode节点的ID'
            },
            {
              name: 'negative_prompt_node',
              type: 'text',
              label: '反向提示词节点ID',
              help: '可选，用于反向提示词'
            },
            {
              name: 'sampler_node',
              type: 'text',
              label: '采样器节点ID',
              help: 'KSampler节点的ID'
            }
          ]
        },
        {
          name: 'defaults',
          title: '默认参数',
          fields: [
            {
              name: 'default_steps',
              type: 'number',
              label: '默认步数',
              min: 5,
              max: 100,
              default: 20
            },
            {
              name: 'default_cfg',
              type: 'number',
              label: '默认CFG值',
              min: 1,
              max: 30,
              step: 0.5,
              default: 7.0
            }
          ]
        }
      ]
    };
  }

  /**
   * 验证ComfyUI配置
   * @param {Object} config - 配置对象
   * @returns {Object} { valid, errors, warnings }
   */
  static validateConfig(config) {
    console.log('\n✓ 验证ComfyUI配置...');
    
    const result = {
      valid: true,
      errors: [],
      warnings: []
    };

    // 检查基本字段
    if (!config.endpoint) {
      result.errors.push('缺少endpoint字段');
      result.valid = false;
    }

    if (!config.workflow_template) {
      result.errors.push('缺少workflow_template字段');
      result.valid = false;
    }

    // 警告
    if (!config.parameters?.positive_prompt_node) {
      result.warnings.push('未设置正向提示词节点ID，自动生成可能不稳定');
    }

    if (!config.defaults?.default_steps) {
      result.warnings.push('未设置默认步数，将使用系统默认值');
    }

    console.log(result.valid ? '✅ 配置有效' : '❌ 配置无效');
    if (result.errors.length > 0) {
      console.log('错误:', result.errors);
    }
    if (result.warnings.length > 0) {
      console.log('警告:', result.warnings);
    }

    return result;
  }
}

module.exports = { ComfyUIConfigOptimizer };
