#!/usr/bin/env node
/**
 * 工作流选择系统集成测试
 * 验证所有API接口和功能是否正常工作
 */

const http = require('http');

// 工具函数：发起HTTP请求
function makeRequest(path, method = 'GET') {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 3002,
      path: path,
      method: method,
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
            statusCode: res.statusCode,
            data: JSON.parse(data)
          });
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            data: data
          });
        }
      });
    });

    req.on('error', reject);
    req.end();
  });
}

// 测试套件
async function runTests() {
  console.log('🧪 开始工作流选择系统集成测试\n');
  
  let passCount = 0;
  let failCount = 0;

  // 测试1: 获取完整工作流配置
  console.log('测试1: GET /api/selector/workflow');
  try {
    const result = await makeRequest('/api/selector/workflow');
    if (result.statusCode === 200 && result.data.success) {
      console.log('✅ 通过');
      console.log(`   - 包含 ${result.data.totalSteps} 个步骤\n`);
      passCount++;
    } else {
      console.log('❌ 失败\n');
      failCount++;
    }
  } catch (error) {
    console.log(`❌ 错误: ${error.message}\n`);
    failCount++;
  }

  // 测试2-5: 获取各个步骤的可用配置
  const apiTypes = ['text2text', 'text2image', 'text2video', 'image2video'];
  const stepNames = ['文生文', '文生图', '文生视频', '图生视频'];

  for (let i = 0; i < apiTypes.length; i++) {
    const apiType = apiTypes[i];
    const stepName = stepNames[i];
    
    console.log(`测试${i + 2}: GET /api/selector/configs/${apiType}`);
    try {
      const result = await makeRequest(`/api/selector/configs/${apiType}`);
      if (result.statusCode === 200 && result.data.success) {
        console.log('✅ 通过');
        console.log(`   - ${stepName}: ${result.data.total} 个配置\n`);
        passCount++;
      } else {
        console.log('❌ 失败\n');
        failCount++;
      }
    } catch (error) {
      console.log(`❌ 错误: ${error.message}\n`);
      failCount++;
    }
  }

  // 测试6: 获取各步骤的默认配置
  for (let i = 0; i < apiTypes.length; i++) {
    const apiType = apiTypes[i];
    const stepName = stepNames[i];
    
    console.log(`测试${i + 6}: GET /api/selector/default/${apiType}`);
    try {
      const result = await makeRequest(`/api/selector/default/${apiType}`);
      if (result.statusCode === 200 && result.data.success) {
        console.log('✅ 通过');
        console.log(`   - 默认配置: ${result.data.config.name}\n`);
        passCount++;
      } else if (result.statusCode === 404) {
        console.log('⚠️  跳过（暂无配置）\n');
      } else {
        console.log('❌ 失败\n');
        failCount++;
      }
    } catch (error) {
      console.log(`❌ 错误: ${error.message}\n`);
      failCount++;
    }
  }

  // 测试10: 获取配置详情
  console.log('测试10: GET /api/selector/config/:configId');
  try {
    // 先获取一个配置ID
    const configsResult = await makeRequest('/api/selector/configs/text2image');
    if (configsResult.data.success && configsResult.data.configs.length > 0) {
      const configId = configsResult.data.configs[0].id;
      const detailResult = await makeRequest(`/api/selector/config/${configId}`);
      
      if (detailResult.statusCode === 200 && detailResult.data.success) {
        console.log('✅ 通过');
        console.log(`   - 配置: ${detailResult.data.config.name}\n`);
        passCount++;
      } else {
        console.log('❌ 失败\n');
        failCount++;
      }
    } else {
      console.log('⚠️  跳过（暂无配置数据）\n');
    }
  } catch (error) {
    console.log(`❌ 错误: ${error.message}\n`);
    failCount++;
  }

  // 输出测试结果总结
  console.log('═'.repeat(50));
  console.log('📊 测试结果总结');
  console.log('═'.repeat(50));
  console.log(`✅ 通过: ${passCount}`);
  console.log(`❌ 失败: ${failCount}`);
  console.log(`⚠️  总计: ${passCount + failCount}`);
  console.log('═'.repeat(50));

  if (failCount === 0) {
    console.log('\n🎉 所有测试通过！工作流选择系统正常运行。\n');
    process.exit(0);
  } else {
    console.log(`\n⚠️  有 ${failCount} 个测试失败，请检查相关配置。\n`);
    process.exit(1);
  }
}

// 运行测试
setTimeout(() => {
  runTests().catch(error => {
    console.error('测试执行失败:', error);
    process.exit(1);
  });
}, 1000); // 等待1秒确保服务器已启动
