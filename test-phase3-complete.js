#!/usr/bin/env node

/**
 * Phase 3 ComfyUI 工作流管理完整测试
 * 测试内容:
 * 1. LoRA 模型支持
 * 2. ControlNet 条件生成
 * 3. 工作流预设系统
 * 4. 前端工作流管理UI
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const TEST_BASE_URL = 'http://localhost:3002';
let passedTests = 0;
let failedTests = 0;

console.log('\n========================================');
console.log('🧪 Phase 3 ComfyUI 工作流管理完整测试');
console.log('========================================\n');

/**
 * 发送HTTP请求
 */
function httpRequest(options, body = null) {
  return new Promise((resolve) => {
    const url = new URL(`${TEST_BASE_URL}${options.path}`);
    const reqOptions = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: options.method || 'GET',
      timeout: 5000,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    if (options.method === 'POST' || options.method === 'PUT') {
      const bodyStr = JSON.stringify(body);
      reqOptions.headers['Content-Length'] = Buffer.byteLength(bodyStr);
    }

    const req = http.request(reqOptions, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ statusCode: res.statusCode, data: parsed });
        } catch {
          resolve({ statusCode: res.statusCode, data });
        }
      });
    });

    req.on('error', (err) => resolve({ statusCode: 0, error: err.message }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ statusCode: 0, error: 'timeout' });
    });

    if (options.method === 'POST' || options.method === 'PUT') {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

/**
 * 断言测试
 */
function assert(condition, testName) {
  if (condition) {
    console.log(`✅ ${testName}`);
    passedTests++;
  } else {
    console.log(`❌ ${testName}`);
    failedTests++;
  }
}

/**
 * 测试 LoRA 支持
 */
async function testLoRASupport() {
  console.log('\n📝 测试 1: LoRA 模型支持');
  console.log('─'.repeat(40));

  // 检查 LoRA 工作流文件
  const loraWorkflowPath = path.join(__dirname, 'comfyui_workflows/text2image_lora.json');
  assert(fs.existsSync(loraWorkflowPath), '✓ text2image_lora.json 文件存在');

  // 检查工作流元数据
  const workflowsPath = path.join(__dirname, 'comfyui_workflows/workflows.json');
  const workflows = JSON.parse(fs.readFileSync(workflowsPath, 'utf-8'));
  const loraWorkflow = workflows.find(w => w.id === 'text2image_lora');
  assert(loraWorkflow !== undefined, '✓ LoRA 工作流元数据存在');

  if (loraWorkflow) {
    assert(loraWorkflow.tags && loraWorkflow.tags.includes('lora'), '✓ LoRA 工作流标记正确');
    assert(loraWorkflow.supportedNodeIds && loraWorkflow.supportedNodeIds.includes('8'), '✓ LoRA 节点ID映射存在');
  }

  // 检查 ComfyUIAdapter 支持
  const response = await httpRequest({
    path: '/api/adapters/schema/comfyui',
    method: 'GET'
  });

  assert(response.statusCode === 200, '✓ ComfyUI Schema 端点可访问');

  if (response.statusCode === 200 && Array.isArray(response.data)) {
    const loraOption = response.data.find(field => field.name === 'workflowId');
    assert(
      loraOption && loraOption.options && loraOption.options.some(o => o.value === 'text2image_lora'),
      '✓ LoRA 工作流选项在 Schema 中存在'
    );
  }
}

/**
 * 测试 ControlNet 支持
 */
async function testControlNetSupport() {
  console.log('\n📝 测试 2: ControlNet 条件生成');
  console.log('─'.repeat(40));

  // 检查 ControlNet 工作流文件
  const cnWorkflowPath = path.join(__dirname, 'comfyui_workflows/text2image_controlnet.json');
  assert(fs.existsSync(cnWorkflowPath), '✓ text2image_controlnet.json 文件存在');

  // 检查工作流元数据
  const workflowsPath = path.join(__dirname, 'comfyui_workflows/workflows.json');
  const workflows = JSON.parse(fs.readFileSync(workflowsPath, 'utf-8'));
  const cnWorkflow = workflows.find(w => w.id === 'text2image_controlnet');
  assert(cnWorkflow !== undefined, '✓ ControlNet 工作流元数据存在');

  if (cnWorkflow) {
    assert(cnWorkflow.tags && cnWorkflow.tags.includes('controlnet'), '✓ ControlNet 工作流标记正确');
    assert(cnWorkflow.supportedNodeIds && cnWorkflow.supportedNodeIds.length >= 3, '✓ ControlNet 节点ID映射完整');
  }

  // 检查工作流内容有效性
  const cnWorkflowContent = JSON.parse(fs.readFileSync(cnWorkflowPath, 'utf-8'));
  assert(Object.keys(cnWorkflowContent).length > 0, '✓ ControlNet 工作流JSON有效');
  assert(cnWorkflowContent['8'] && cnWorkflowContent['8'].class_type === 'ControlNetLoader', '✓ ControlNet 加载器节点存在');
}

/**
 * 测试预设管理 API
 */
async function testPresetAPI() {
  console.log('\n📝 测试 3: 工作流预设系统');
  console.log('─'.repeat(40));

  // 测试获取预设列表
  let response = await httpRequest({
    path: '/api/presets',
    method: 'GET'
  });
  assert(response.statusCode === 200, '✓ 获取预设列表 API 可访问');
  assert(Array.isArray(response.data.presets), '✓ 预设列表返回数组格式');

  // 创建测试预设
  const testPreset = {
    name: '测试预设',
    workflowId: 'text2image_sdxl_base',
    description: '这是一个测试预设',
    tags: ['test', 'demo'],
    parameters: { steps: 20, cfg: 8 }
  };

  response = await httpRequest({
    path: '/api/presets',
    method: 'POST'
  }, testPreset);

  assert(response.statusCode === 201, '✓ 创建预设 API 工作正常');
  assert(response.data.success === true, '✓ 预设创建成功');

  let presetId = null;
  if (response.data.preset) {
    presetId = response.data.preset.id;
    assert(presetId !== undefined, '✓ 预设ID已生成');
  }

  // 获取单个预设
  if (presetId) {
    response = await httpRequest({
      path: `/api/presets/${presetId}`,
      method: 'GET'
    });

    assert(response.statusCode === 200, '✓ 获取单个预设 API 工作正常');
    assert(response.data.preset && response.data.preset.name === '测试预设', '✓ 预设内容正确');
  }

  // 更新预设
  if (presetId) {
    const updateData = {
      name: '更新的测试预设',
      description: '已更新',
      parameters: { steps: 30, cfg: 10 }
    };

    response = await httpRequest({
      path: `/api/presets/${presetId}`,
      method: 'PUT'
    }, updateData);

    assert(response.statusCode === 200, '✓ 更新预设 API 工作正常');
    assert(response.data.preset && response.data.preset.name === '更新的测试预设', '✓ 预设更新成功');
  }

  // 按工作流获取预设
  response = await httpRequest({
    path: '/api/presets/workflow/text2image_sdxl_base',
    method: 'GET'
  });
  assert(response.statusCode === 200, '✓ 按工作流获取预设 API 工作正常');

  // 搜索预设
  response = await httpRequest({
    path: '/api/presets/search/%E6%B5%8B%E8%AF%95',
    method: 'GET'
  });
  assert(response.statusCode === 200, '✓ 搜索预设 API 工作正常');

  // 获取统计信息
  response = await httpRequest({
    path: '/api/presets-stats',
    method: 'GET'
  });
  assert(response.statusCode === 200, '✓ 获取预设统计 API 工作正常');
  assert(response.data.stats !== undefined, '✓ 统计数据格式正确');

  // 删除测试预设
  if (presetId) {
    response = await httpRequest({
      path: `/api/presets/${presetId}`,
      method: 'DELETE'
    });
    assert(response.statusCode === 200, '✓ 删除预设 API 工作正常');
  }
}

/**
 * 测试前端文件
 */
async function testFrontendFiles() {
  console.log('\n📝 测试 4: 前端文件完整性');
  console.log('─'.repeat(40));

  // 检查 workflow-manager.js
  const wmPath = path.join(__dirname, 'public/js/workflow-manager.js');
  assert(fs.existsSync(wmPath), '✓ workflow-manager.js 存在');

  // 检查 api-config.html 中的新选项卡
  const htmlPath = path.join(__dirname, 'public/api-config.html');
  const htmlContent = fs.readFileSync(htmlPath, 'utf-8');
  assert(htmlContent.includes('workflow-management'), '✓ api-config.html 包含工作流管理选项卡');
  assert(htmlContent.includes('presetModal'), '✓ api-config.html 包含预设模态框');
  assert(htmlContent.includes('workflow-manager.js'), '✓ api-config.html 导入了 workflow-manager.js');

  // 检查 ComfyUIAdapter 中的新方法
  const adapterPath = path.join(__dirname, 'src/utils/adapters/ComfyUIAdapter.js');
  const adapterContent = fs.readFileSync(adapterPath, 'utf-8');
  assert(adapterContent.includes('applyLoRA'), '✓ ComfyUIAdapter 包含 applyLoRA 方法');
  assert(adapterContent.includes('applyControlNet'), '✓ ComfyUIAdapter 包含 applyControlNet 方法');
  assert(adapterContent.includes('getAdvancedParameters'), '✓ ComfyUIAdapter 包含 getAdvancedParameters 方法');
  assert(adapterContent.includes('loraConfig'), '✓ ComfyUIAdapter 支持 loraConfig 参数');
  assert(adapterContent.includes('controlNetConfig'), '✓ ComfyUIAdapter 支持 controlNetConfig 参数');
}

/**
 * 测试后端路由
 */
async function testBackendRoutes() {
  console.log('\n📝 测试 5: 后端路由完整性');
  console.log('─'.repeat(40));

  // 检查所有预设 API 端点
  const endpoints = [
    { path: '/api/presets', method: 'GET', name: '获取所有预设' },
    { path: '/api/presets-stats', method: 'GET', name: '获取预设统计' }
  ];

  for (const endpoint of endpoints) {
    const response = await httpRequest({
      path: endpoint.path,
      method: endpoint.method
    });

    assert(response.statusCode === 200, `✓ ${endpoint.name} 端点可访问`);
  }
}

/**
 * 测试 ComfyUI 工作流配置
 */
async function testComfyUIWorkflows() {
  console.log('\n📝 测试 6: ComfyUI 工作流配置');
  console.log('─'.repeat(40));

  // 读取所有工作流
  const workflowsPath = path.join(__dirname, 'comfyui_workflows/workflows.json');
  const workflows = JSON.parse(fs.readFileSync(workflowsPath, 'utf-8'));

  // 检查工作流总数
  assert(workflows.length >= 8, `✓ 工作流总数正确 (${workflows.length} 个)`);

  // 检查新增工作流
  const hasLoRA = workflows.some(w => w.id === 'text2image_lora');
  const hasControlNet = workflows.some(w => w.id === 'text2image_controlnet');
  assert(hasLoRA, '✓ LoRA 工作流已注册');
  assert(hasControlNet, '✓ ControlNet 工作流已注册');

  // 检查工作流完整性
  const requiredFields = ['id', 'name', 'category', 'description', 'filename'];
  let workflowsValid = true;

  for (const workflow of workflows) {
    for (const field of requiredFields) {
      if (!workflow[field]) {
        workflowsValid = false;
        break;
      }
    }
  }

  assert(workflowsValid, '✓ 所有工作流字段完整');

  // 检查工作流文件存在
  const workflowDir = path.join(__dirname, 'comfyui_workflows');
  let filesExist = true;

  for (const workflow of workflows) {
    const filePath = path.join(workflowDir, workflow.filename);
    if (!fs.existsSync(filePath)) {
      filesExist = false;
      break;
    }
  }

  assert(filesExist, `✓ 所有 ${workflows.length} 个工作流文件存在`);
}

/**
 * 测试 PresetManager 类
 */
async function testPresetManager() {
  console.log('\n📝 测试 7: PresetManager 类');
  console.log('─'.repeat(40));

  // 检查 PresetManager 文件
  const pmPath = path.join(__dirname, 'src/utils/PresetManager.js');
  assert(fs.existsSync(pmPath), '✓ PresetManager.js 文件存在');

  // 检查关键方法
  const pmContent = fs.readFileSync(pmPath, 'utf-8');
  const methods = [
    'savePreset',
    'updatePreset',
    'getPreset',
    'getAllPresets',
    'getPresetsByWorkflow',
    'deletePreset',
    'searchPresets',
    'getStatistics',
    'duplicatePreset'
  ];

  for (const method of methods) {
    assert(pmContent.includes(`${method}(`), `✓ PresetManager 包含 ${method} 方法`);
  }
}

/**
 * 测试高级参数
 */
async function testAdvancedParameters() {
  console.log('\n📝 测试 8: 高级参数支持');
  console.log('─'.repeat(40));

  // 检查 getAdvancedParameters 方法的实现
  const adapterPath = path.join(__dirname, 'src/utils/adapters/ComfyUIAdapter.js');
  const adapterContent = fs.readFileSync(adapterPath, 'utf-8');

  assert(
    adapterContent.includes('strengthModel') && adapterContent.includes('strengthClip'),
    '✓ LoRA 强度参数已实现'
  );

  assert(
    adapterContent.includes('controlNetName') && adapterContent.includes('referenceImage'),
    '✓ ControlNet 参数已实现'
  );

  // 获取 ComfyUI Schema 检查参数
  const response = await httpRequest({
    path: '/api/adapters/schema/comfyui',
    method: 'GET'
  });

  if (response.statusCode === 200 && Array.isArray(response.data)) {
    const hasAdvanced = response.data.some(f => f.type === 'advanced');
    assert(hasAdvanced, '✓ Schema 包含高级参数字段');
  }
}

/**
 * 主测试运行器
 */
async function runAllTests() {
  try {
    await testLoRASupport();
    await testControlNetSupport();
    await testPresetAPI();
    await testFrontendFiles();
    await testBackendRoutes();
    await testComfyUIWorkflows();
    await testPresetManager();
    await testAdvancedParameters();

    // 打印测试总结
    console.log('\n' + '='.repeat(40));
    console.log('📊 测试总结');
    console.log('='.repeat(40));
    console.log(`✅ 通过: ${passedTests}`);
    console.log(`❌ 失败: ${failedTests}`);
    console.log(`📈 总计: ${passedTests + failedTests}`);
    console.log(`📊 通过率: ${((passedTests / (passedTests + failedTests)) * 100).toFixed(1)}%`);

    if (failedTests === 0) {
      console.log('\n🎉 所有测试通过！Phase 3 完整度: 100%\n');
      process.exit(0);
    } else {
      console.log('\n⚠️ 部分测试失败，请检查输出\n');
      process.exit(1);
    }
  } catch (error) {
    console.error('\n❌ 测试执行出错:', error);
    process.exit(1);
  }
}

// 运行测试
runAllTests();
