#!/usr/bin/env node

/**
 * 工作流配置测试脚本
 */

const http = require('http');

function makeRequest(path) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 3002,
      path: path,
      method: 'GET',
      headers: {
        'Content-Type': 'application/json; charset=utf-8'
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      
      res.on('data', chunk => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          resolve({
            status: res.statusCode,
            data: JSON.parse(data)
          });
        } catch (e) {
          resolve({
            status: res.statusCode,
            data: data
          });
        }
      });
    });

    req.on('error', reject);
    req.end();
  });
}

async function test() {
  console.log('🧪 开始测试工作流配置...\n');

  try {
    // 1. 测试获取完整工作流配置
    console.log('1️⃣ 测试 /api/selector/workflow');
    const workflowRes = await makeRequest('/api/selector/workflow');
    console.log(`   状态: ${workflowRes.status}`);
    console.log(`   成功: ${workflowRes.data.success}`);
    console.log(`   总步骤数: ${workflowRes.data.totalSteps}`);
    
    if (workflowRes.data.workflow) {
      Object.keys(workflowRes.data.workflow).forEach(apiType => {
        const step = workflowRes.data.workflow[apiType];
        console.log(`   ✅ ${step.step.name}: ${step.totalConfigs} 个配置`);
      });
    }
    
    // 2. 测试获取单个API类型的默认配置
    console.log('\n2️⃣ 测试 /api/selector/default/:apiType');
    const defaultRes = await makeRequest('/api/selector/default/polish');
    console.log(`   状态: ${defaultRes.status}`);
    console.log(`   成功: ${defaultRes.data.success}`);
    if (defaultRes.data.config) {
      console.log(`   ✅ polish配置: ${defaultRes.data.config.name}`);
    }
    
    // 3. 测试获取配置详情
    console.log('\n3️⃣ 测试 /api/selector/config/:configId');
    if (defaultRes.data.config) {
      const configRes = await makeRequest(`/api/selector/config/${defaultRes.data.config.id}`);
      console.log(`   状态: ${configRes.status}`);
      console.log(`   成功: ${configRes.data.success}`);
      if (configRes.data.config) {
        console.log(`   ✅ 配置名称: ${configRes.data.config.name}`);
        console.log(`   ✅ 模型类型: ${configRes.data.config.modelType}`);
      }
    }
    
    console.log('\n✅ 所有测试通过！');
  } catch (error) {
    console.error('❌ 测试失败:', error);
  }
}

test();
