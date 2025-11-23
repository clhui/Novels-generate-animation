/**
 * 测试工作流配置完整流程
 * 
 * 测试步骤：
 * 1. 保存一个工作流配置
 * 2. 查询所有工作流配置
 * 3. 根据ID查询单个工作流配置
 * 4. 验证数据结构正确性
 */

const axios = require('axios');
const assert = require('assert');

const BASE_URL = 'http://localhost:3002/api';

// 测试数据
const testWorkflowConfig = {
  workflowName: '测试文生图工作流',
  scenarioType: 'text2image',
  workflow: {
    '1': {
      class_type: 'CheckpointLoaderSimple',
      inputs: { ckpt_name: 'sd15.safetensors' }
    },
    '2': {
      class_type: 'CLIPTextEncode',
      inputs: { text: 'a beautiful landscape', clip: ['1', 1] }
    },
    '3': {
      class_type: 'KSampler',
      inputs: { seed: 123456, steps: 20, cfg: 7.5 }
    }
  },
  nodeMapping: {
    prompt: { nodeId: '2', fieldName: 'text', classType: 'CLIPTextEncode', paramLabel: '正向提示词' },
    negativePrompt: { nodeId: '3', fieldName: 'negative', classType: 'CLIPTextEncode', paramLabel: '反向提示词' }
  }
};

async function runTests() {
  console.log('\n========== 测试工作流配置流程 ==========\n');
  
  let configId = null;

  try {
    // 测试1: 保存工作流配置
    console.log('测试1️⃣  保存工作流配置...');
    const saveResponse = await axios.post(`${BASE_URL}/comfyui/save-workflow-config`, testWorkflowConfig);
    
    assert(saveResponse.status === 200, '保存应该返回200状态码');
    assert(saveResponse.data.success === true, '保存应该返回success: true');
    assert(saveResponse.data.config.id, '应该返回配置ID');
    assert(saveResponse.data.config.scenarioType === 'text2image', '应该保存正确的场景类型');
    assert(saveResponse.data.config.nodeCount === 3, '应该保存正确的节点数');
    
    configId = saveResponse.data.config.id;
    console.log(`✅ 保存成功，配置ID: ${configId}\n`);

    // 测试2: 查询所有工作流配置
    console.log('测试2️⃣  查询所有工作流配置...');
    const listResponse = await axios.get(`${BASE_URL}/comfyui/workflow-configs`);
    
    assert(listResponse.status === 200, '查询应该返回200状态码');
    assert(listResponse.data.success === true, '查询应该返回success: true');
    assert(Array.isArray(listResponse.data.data), '应该返回配置数组');
    assert(listResponse.data.data.length > 0, '应该至少有一个配置');
    
    const foundConfig = listResponse.data.data.find(c => c.id === configId);
    assert(foundConfig, '应该能找到刚保存的配置');
    console.log(`✅ 查询成功，共 ${listResponse.data.data.length} 个配置\n`);

    // 测试3: 根据ID查询单个工作流配置
    console.log('测试3️⃣  根据ID查询工作流配置...');
    const getResponse = await axios.get(`${BASE_URL}/comfyui/workflow-config/${configId}`);
    
    assert(getResponse.status === 200, '查询应该返回200状态码');
    assert(getResponse.data.id === configId, '应该返回正确的配置');
    assert(getResponse.data.scenarioType === 'text2image', '场景类型应该正确');
    assert(getResponse.data.nodeMapping.prompt, '应该有prompt参数映射');
    assert(getResponse.data.nodeMapping.prompt.nodeId === '2', '参数映射应该正确');
    console.log(`✅ 查询成功\n`);

    // 测试4: 按场景类型查询工作流配置
    console.log('测试4️⃣  按场景类型查询工作流配置...');
    const scenarioResponse = await axios.get(`${BASE_URL}/comfyui/workflow-configs/text2image`);
    
    assert(scenarioResponse.status === 200, '查询应该返回200状态码');
    assert(scenarioResponse.data.success === true, '查询应该返回success: true');
    assert(scenarioResponse.data.scenarioType === 'text2image', '场景类型应该正确');
    assert(scenarioResponse.data.data.length > 0, '应该至少有一个text2image配置');
    
    const foundByScenario = scenarioResponse.data.data.find(c => c.id === configId);
    assert(foundByScenario, '应该能找到按场景类型查询的配置');
    console.log(`✅ 按场景类型查询成功，共 ${scenarioResponse.data.data.length} 个\n`);

    // 测试5: 验证数据结构
    console.log('测试5️⃣  验证数据结构完整性...');
    const config = getResponse.data;
    
    const requiredFields = ['id', 'name', 'scenarioType', 'workflow', 'nodeMapping', 'nodeCount', 'mappedParams', 'createdAt'];
    for (const field of requiredFields) {
      assert(config[field] !== undefined, `配置应该有 ${field} 字段`);
    }
    
    // 验证workflow是否包含所有节点
    assert(Object.keys(config.workflow).length === 3, '工作流应该有3个节点');
    
    // 验证mappedParams是否正确
    assert(Array.isArray(config.mappedParams), 'mappedParams应该是数组');
    assert(config.mappedParams.includes('prompt'), '应该包含prompt参数');
    assert(config.mappedParams.includes('negativePrompt'), '应该包含negativePrompt参数');
    
    console.log(`✅ 数据结构验证成功\n`);

    console.log('========== ✅ 所有测试通过！==========\n');
    
  } catch (error) {
    console.error('❌ 测试失败:', error.message);
    if (error.response) {
      console.error('响应数据:', error.response.data);
    }
    process.exit(1);
  }
}

// 运行测试
runTests();
