const ComfyUIAdapter = require('../../src/utils/adapters/ComfyUIAdapter');
const APIAdapter = require('../../src/utils/adapters/APIAdapter');
const path = require('path');
const fs = require('fs');

describe('ComfyUIAdapter', () => {
  let adapter;

  beforeEach(() => {
    adapter = new ComfyUIAdapter();
  });

  describe('基础方法', () => {
    test('应该继承自 APIAdapter', () => {
      expect(adapter instanceof APIAdapter).toBe(true);
    });

    test('应该有所有必需的方法', () => {
      expect(typeof adapter.getAdapterInfo).toBe('function');
      expect(typeof adapter.validateConnection).toBe('function');
      expect(typeof adapter.transformRequest).toBe('function');
      expect(typeof adapter.transformResponse).toBe('function');
      expect(typeof adapter.getConfigSchema).toBe('function');
    });
  });

  describe('getAdapterInfo()', () => {
    test('应该返回正确的适配器信息', () => {
      const info = adapter.getAdapterInfo();

      expect(info).toHaveProperty('name', 'ComfyUI Local');
      expect(info).toHaveProperty('version');
      expect(info).toHaveProperty('description');
      expect(info).toHaveProperty('supportedApiTypes');
      expect(info).toHaveProperty('provider', 'Local ComfyUI');
    });

    test('应该支持多个 API 类型', () => {
      const info = adapter.getAdapterInfo();
      expect(info.supportedApiTypes).toContain('text2image');
      expect(info.supportedApiTypes).toContain('text2voice');
      expect(info.supportedApiTypes).toContain('text2music');
      expect(info.supportedApiTypes).toContain('text2sound');
    });

    test('应该标记为本地适配器', () => {
      const info = adapter.getAdapterInfo();
      expect(info.isLocal).toBe(true);
    });
  });

  describe('loadWorkflows()', () => {
    test('应该成功加载工作流列表', () => {
      const workflows = adapter.loadWorkflows();

      expect(Array.isArray(workflows)).toBe(true);
      expect(workflows.length).toBeGreaterThan(0);
    });

    test('工作流应包含必要的字段', () => {
      const workflows = adapter.loadWorkflows();
      const firstWorkflow = workflows[0];

      expect(firstWorkflow).toHaveProperty('id');
      expect(firstWorkflow).toHaveProperty('name');
      expect(firstWorkflow).toHaveProperty('category');
      expect(firstWorkflow).toHaveProperty('filename');
    });

    test('应该缓存工作流列表', () => {
      const workflows1 = adapter.loadWorkflows();
      const workflows2 = adapter.loadWorkflows();

      expect(workflows1).toBe(workflows2); // 应该是同一个引用
    });

    test('应该包含文生图工作流', () => {
      const workflows = adapter.loadWorkflows();
      const text2imageWorkflows = workflows.filter(w => w.category === 'text2image');

      expect(text2imageWorkflows.length).toBeGreaterThan(0);
    });

    test('应该包含 TTS 工作流', () => {
      const workflows = adapter.loadWorkflows();
      const ttsWorkflows = workflows.filter(w => w.category === 'text2voice');

      expect(ttsWorkflows.length).toBeGreaterThan(0);
    });
  });

  describe('getWorkflowTemplate()', () => {
    test('应该成功加载工作流模板', () => {
      const template = adapter.getWorkflowTemplate('text2image_sdxl_base');

      expect(typeof template).toBe('object');
      expect(Object.keys(template).length).toBeGreaterThan(0);
    });

    test('不存在的工作流应抛出错误', () => {
      expect(() => {
        adapter.getWorkflowTemplate('non_existent_workflow');
      }).toThrow('工作流不存在');
    });

    test('工作流模板应包含节点信息', () => {
      const template = adapter.getWorkflowTemplate('text2image_sdxl_base');

      // 验证节点结构
      const nodeIds = Object.keys(template);
      expect(nodeIds.length).toBeGreaterThan(0);

      // 检查节点属性
      const firstNodeId = nodeIds[0];
      const node = template[firstNodeId];
      expect(node).toHaveProperty('class_type');
      expect(node).toHaveProperty('inputs');
    });
  });

  describe('getWorkflowsByCategory()', () => {
    test('应该按类别获取工作流', () => {
      const workflows = adapter.getWorkflowsByCategory('text2image');

      expect(Array.isArray(workflows)).toBe(true);
      expect(workflows.length).toBeGreaterThan(0);
      expect(workflows.every(w => w.category === 'text2image')).toBe(true);
    });

    test('不存在的类别应返回空数组', () => {
      const workflows = adapter.getWorkflowsByCategory('non_existent_category');

      expect(Array.isArray(workflows)).toBe(true);
      expect(workflows.length).toBe(0);
    });

    test('应该支持所有工作流类别', () => {
      const categories = ['text2image', 'text2voice', 'text2music', 'text2sound'];

      categories.forEach(category => {
        const workflows = adapter.getWorkflowsByCategory(category);
        expect(workflows.length).toBeGreaterThan(0);
      });
    });
  });

  describe('validateConnection()', () => {
    test('缺少端点应返回错误', async () => {
      const config = {
        endpoint: '',
        workflowId: 'text2image_sdxl_base'
      };

      const result = await adapter.validateConnection(config);

      expect(result.success).toBe(false);
      expect(result.code).toBe('MISSING_ENDPOINT');
    });

    test('无效的 ComfyUI 端点应返回错误', async () => {
      const config = {
        endpoint: 'http://invalid-endpoint:8188',
        workflowId: 'text2image_sdxl_base'
      };

      const result = await Promise.race([
        adapter.validateConnection(config),
        new Promise(resolve => setTimeout(() => resolve({
          success: false,
          message: '连接超时'
        }), 3000))
      ]);

      expect(result.success).toBe(false);
    }, 10000);

    test('不存在的工作流应返回错误', async () => {
      const config = {
        endpoint: 'http://127.0.0.1:8188',
        workflowId: 'non_existent_workflow'
      };

      try {
        await adapter.validateConnection(config);
      } catch (error) {
        expect(error.message).toContain('工作流不存在');
      }
    });
  });

  describe('validateUserInput()', () => {
    test('有效的输入应通过验证', () => {
      const input = {
        prompt: '漂亮的风景',
        workflowId: 'text2image_sdxl_base'
      };

      const result = adapter.validateUserInput(input);

      expect(result.valid).toBe(true);
      expect(result.errors).toBeUndefined();
    });

    test('缺少提示词应失败', () => {
      const input = {
        workflowId: 'text2image_sdxl_base'
      };

      const result = adapter.validateUserInput(input);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('提示词'))).toBe(true);
    });

    test('空提示词应失败', () => {
      const input = {
        prompt: '   ',
        workflowId: 'text2image_sdxl_base'
      };

      const result = adapter.validateUserInput(input);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('提示词'))).toBe(true);
    });

    test('缺少工作流 ID 应失败', () => {
      const input = {
        prompt: '测试提示词'
      };

      const result = adapter.validateUserInput(input);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('工作流'))).toBe(true);
    });

    test('不存在的工作流应失败', () => {
      const input = {
        prompt: '测试提示词',
        workflowId: 'non_existent'
      };

      const result = adapter.validateUserInput(input);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('工作流不存在'))).toBe(true);
    });

    test('无效的节点映射应失败', () => {
      const input = {
        prompt: '测试',
        workflowId: 'text2image_sdxl_base',
        nodeMapping: 'invalid' // 应该是对象
      };

      const result = adapter.validateUserInput(input);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('节点映射'))).toBe(true);
    });
  });

  describe('transformRequest()', () => {
    test('应该返回有效的请求体', () => {
      const userInput = {
        prompt: '美丽的山水风景',
        workflowId: 'text2image_sdxl_base'
      };
      const config = {};

      const request = adapter.transformRequest(userInput, config);

      expect(request).toHaveProperty('method', 'POST');
      expect(request).toHaveProperty('endpoint', '/prompt');
      expect(request).toHaveProperty('data');
      expect(request.data).toHaveProperty('prompt');
      expect(request.data).toHaveProperty('client_id');
    });

    test('应该正确替换提示词', () => {
      const userInput = {
        prompt: '测试提示词',
        negativePrompt: '坏质量',
        workflowId: 'text2image_sdxl_base'
      };

      const request = adapter.transformRequest(userInput, {});
      const workflow = request.data.prompt;

      // 验证提示词被正确替换
      const promptNode = workflow['6'];
      expect(promptNode.inputs.text).toBe('测试提示词');

      const negativeNode = workflow['7'];
      expect(negativeNode.inputs.text).toBe('坏质量');
    });

    test('应该生成有效的随机种子', () => {
      const userInput = {
        prompt: '测试',
        workflowId: 'text2image_sdxl_base'
      };

      const request1 = adapter.transformRequest(userInput, {});
      const request2 = adapter.transformRequest(userInput, {});

      const seed1 = request1.data.prompt['3'].inputs.seed;
      const seed2 = request2.data.prompt['3'].inputs.seed;

      // 两次生成应该有不同的种子
      expect(seed1).not.toBe(seed2);
    });

    test('应该支持自定义种子', () => {
      const userInput = {
        prompt: '测试',
        workflowId: 'text2image_sdxl_base',
        seed: 12345
      };

      const request = adapter.transformRequest(userInput, {});
      const seed = request.data.prompt['3'].inputs.seed;

      expect(seed).toBe(12345);
    });

    test('应该支持采样参数', () => {
      const userInput = {
        prompt: '测试',
        workflowId: 'text2image_sdxl_base',
        parameters: {
          steps: 30,
          cfg: 12,
          sampler_name: 'dpm_2',
          scheduler: 'karras'
        }
      };

      const request = adapter.transformRequest(userInput, {});
      const sampler = request.data.prompt['3'].inputs;

      expect(sampler.steps).toBe(30);
      expect(sampler.cfg).toBe(12);
      expect(sampler.sampler_name).toBe('dpm_2');
      expect(sampler.scheduler).toBe('karras');
    });

    test('应该使用默认的负向提示词', () => {
      const userInput = {
        prompt: '测试',
        workflowId: 'text2image_sdxl_base'
      };

      const request = adapter.transformRequest(userInput, {});
      const negativeNode = request.data.prompt['7'];

      // 应该有默认的负向提示词
      expect(negativeNode.inputs.text).toBeTruthy();
    });

    test('无效输入应抛出错误', () => {
      const userInput = {
        prompt: '   ',
        workflowId: 'text2image_sdxl_base'
      };

      expect(() => {
        adapter.transformRequest(userInput, {});
      }).toThrow('输入验证失败');
    });

    test('应该生成唯一的 client_id', () => {
      const userInput = {
        prompt: '测试',
        workflowId: 'text2image_sdxl_base'
      };

      const request1 = adapter.transformRequest(userInput, {});
      const request2 = adapter.transformRequest(userInput, {});

      expect(request1.data.client_id).not.toBe(request2.data.client_id);
    });

    test('应该支持自定义节点映射', () => {
      const userInput = {
        prompt: '测试',
        workflowId: 'text2image_sdxl_base',
        nodeMapping: {
          prompt: '6'
        }
      };

      const request = adapter.transformRequest(userInput, {});

      expect(request.data.prompt['6'].inputs.text).toBe('测试');
    });
  });

  describe('transformResponse()', () => {
    test('应该正确转换提交响应', () => {
      const apiResponse = {
        prompt_id: 'task_12345',
        client_id: 'client_abc'
      };

      const result = adapter.transformResponse(apiResponse);

      expect(result.success).toBe(true);
      expect(result.content.taskId).toBe('task_12345');
      expect(result.content.status).toBe('pending');
      expect(result.content.clientId).toBe('client_abc');
    });

    test('应该正确转换图像输出响应', () => {
      const apiResponse = {
        outputs: {
          9: {
            images: [
              {
                filename: 'image_1.png',
                subfolder: '',
                type: 'temp'
              }
            ]
          }
        }
      };

      const result = adapter.transformResponse(apiResponse);

      expect(result.success).toBe(true);
      expect(result.content.status).toBe('completed');
      expect(result.content.outputs.images).toBeDefined();
      expect(result.content.outputs.images[0].filename).toBe('image_1.png');
    });

    test('应该正确转换音频输出响应', () => {
      const apiResponse = {
        outputs: {
          5: {
            audio: [
              {
                filename: 'audio_1.wav',
                subfolder: ''
              }
            ]
          }
        }
      };

      const result = adapter.transformResponse(apiResponse);

      expect(result.success).toBe(true);
      expect(result.content.outputs.audio).toBeDefined();
      expect(result.content.outputs.audio[0].filename).toBe('audio_1.wav');
    });

    test('应该处理异常响应', () => {
      const apiResponse = {};

      const result = adapter.transformResponse(apiResponse);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('queryTask()', () => {
    test('应该处理任务查询', async () => {
      const taskId = 'task_12345';
      const endpoint = 'http://127.0.0.1:8188';

      const result = await Promise.race([
        adapter.queryTask(taskId, endpoint),
        new Promise(resolve => setTimeout(() => resolve({
          success: false,
          content: { status: 'timeout' }
        }), 3000))
      ]);

      // 由于本地可能没有 ComfyUI 服务，检查错误处理
      expect(result).toHaveProperty('success');
      expect(result).toHaveProperty('content');
    }, 10000);
  });

  describe('getConfigSchema()', () => {
    test('应该返回有效的 Schema 数组', () => {
      const schema = adapter.getConfigSchema();

      expect(Array.isArray(schema)).toBe(true);
      expect(schema.length).toBeGreaterThan(0);
    });

    test('Schema 应包含端点配置', () => {
      const schema = adapter.getConfigSchema();
      const endpointField = schema.find(f => f.name === 'endpoint');

      expect(endpointField).toBeDefined();
      expect(endpointField.type).toBe('text');
      expect(endpointField.required).toBe(true);
      expect(endpointField.default).toBe('http://127.0.0.1:8188');
    });

    test('Schema 应包含工作流选择', () => {
      const schema = adapter.getConfigSchema();
      const workflowField = schema.find(f => f.name === 'workflowId');

      expect(workflowField).toBeDefined();
      expect(workflowField.type).toBe('select');
      expect(workflowField.options.length).toBeGreaterThan(0);
    });

    test('Schema 应包含工作流类别选择', () => {
      const schema = adapter.getConfigSchema();
      const categoryField = schema.find(f => f.name === 'workflowCategory');

      expect(categoryField).toBeDefined();
      expect(categoryField.type).toBe('select');
      expect(categoryField.options.some(o => o.value === 'text2image')).toBe(true);
    });

    test('Schema 应包含高级参数配置', () => {
      const schema = adapter.getConfigSchema();
      const parametersField = schema.find(f => f.name === 'parameters');

      expect(parametersField).toBeDefined();
      expect(parametersField.type).toBe('advanced');
      expect(parametersField.fields.length).toBeGreaterThan(0);

      // 检查关键参数
      const paramNames = parametersField.fields.map(f => f.name);
      expect(paramNames).toContain('seed');
      expect(paramNames).toContain('steps');
      expect(paramNames).toContain('cfg');
      expect(paramNames).toContain('sampler_name');
    });

    test('采样器选项应包含多个选择', () => {
      const schema = adapter.getConfigSchema();
      const parametersField = schema.find(f => f.name === 'parameters');
      const samplerField = parametersField.fields.find(f => f.name === 'sampler_name');

      expect(samplerField.options.length).toBeGreaterThan(0);
      expect(samplerField.options.some(o => o.value === 'euler')).toBe(true);
      expect(samplerField.options.some(o => o.value === 'dpmpp_2m_sde')).toBe(true);
    });
  });

  describe('端到端流程', () => {
    test('应该正确处理完整的请求-响应周期', () => {
      // 1. 验证输入
      const userInput = {
        prompt: '宁静的山水风景，水墨画风格',
        negativePrompt: '低质量，模糊',
        workflowId: 'text2image_sdxl_base',
        seed: 42,
        parameters: {
          steps: 25,
          cfg: 10
        }
      };

      const validation = adapter.validateUserInput(userInput);
      expect(validation.valid).toBe(true);

      // 2. 转换请求
      const request = adapter.transformRequest(userInput, {});
      expect(request).toHaveProperty('method', 'POST');
      expect(request).toHaveProperty('data.prompt');
      expect(request).toHaveProperty('data.client_id');

      // 3. 验证工作流参数
      const workflow = request.data.prompt;
      expect(workflow['6'].inputs.text).toBe('宁静的山水风景，水墨画风格');
      expect(workflow['7'].inputs.text).toBe('低质量，模糊');
      expect(workflow['3'].inputs.seed).toBe(42);
      expect(workflow['3'].inputs.steps).toBe(25);
      expect(workflow['3'].inputs.cfg).toBe(10);

      // 4. 模拟 API 响应
      const apiResponse = {
        prompt_id: 'task_abc123',
        client_id: request.data.client_id
      };

      // 5. 转换响应
      const result = adapter.transformResponse(apiResponse);
      expect(result.success).toBe(true);
      expect(result.content.taskId).toBe('task_abc123');
    });

    test('应该支持多个工作流类型', () => {
      const workflowIds = [
        'text2image_sdxl_base',
        'text2image_anime',
        'voice_generation_default'
      ];

      workflowIds.forEach(workflowId => {
        const userInput = {
          prompt: '测试',
          workflowId: workflowId
        };

        const validation = adapter.validateUserInput(userInput);
        expect(validation.valid).toBe(true);

        const request = adapter.transformRequest(userInput, {});
        expect(request).toHaveProperty('method', 'POST');
        expect(request).toHaveProperty('data.prompt');
      });
    });
  });

  describe('工作流管理', () => {
    test('应该能按类别列出工作流', () => {
      const categories = ['text2image', 'text2voice', 'text2music', 'text2sound'];

      categories.forEach(category => {
        const workflows = adapter.getWorkflowsByCategory(category);
        expect(workflows.length).toBeGreaterThan(0);
        expect(workflows.every(w => w.category === category)).toBe(true);
      });
    });

    test('应该验证工作流文件存在', () => {
      const workflows = adapter.loadWorkflows();

      workflows.forEach(workflow => {
        const templatePath = path.join(
          adapter.workflowTemplatesPath,
          workflow.filename
        );

        // 检查文件是否存在（如果定义了路径）
        if (workflow.filename) {
          expect(workflow.filename).toBeTruthy();
          expect(fs.existsSync(templatePath)).toBe(true);
        }
      });
    });

    test('应该正确处理工作流缓存', () => {
      const workflows1 = adapter.loadWorkflows();
      const workflows2 = adapter.loadWorkflows();

      expect(workflows1).toBe(workflows2);
    });
  });

  describe('错误处理', () => {
    test('应该正确识别连接错误', async () => {
      const config = {
        endpoint: 'http://invalid-host-xyz:9999',
        workflowId: 'text2image_sdxl_base'
      };

      const result = await Promise.race([
        adapter.validateConnection(config),
        new Promise(resolve => setTimeout(() => resolve({
          success: false
        }), 3000))
      ]);

      expect(result.success).toBe(false);
    }, 10000);

    test('应该处理缺少的工作流模板', () => {
      expect(() => {
        adapter.getWorkflowTemplate('non_existent_id');
      }).toThrow();
    });

    test('应该验证节点映射类型', () => {
      const input = {
        prompt: '测试',
        workflowId: 'text2image_sdxl_base',
        nodeMapping: 'invalid_string'
      };

      const result = adapter.validateUserInput(input);
      expect(result.valid).toBe(false);
    });
  });
});
