/**
 * ComfyUI 服务器配置管理 - API 测试脚本
 * 测试所有配置相关的 API 端点
 */

const http = require('http');

// 工具函数：发送 HTTP 请求
function makeRequest(method, path, body = null) {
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

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ statusCode: res.statusCode, data: parsed });
        } catch (error) {
          resolve({ statusCode: res.statusCode, data: data });
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    if (body) {
      req.write(JSON.stringify(body));
    }

    req.end();
  });
}

// 测试函数
async function runTests() {
  console.log('\n========== ComfyUI 服务器配置管理 API 测试 ==========\n');

  try {
    // 测试 1: 获取配置
    console.log('1️⃣ 测试: GET /api/comfyui/config');
    const config = await makeRequest('GET', '/api/comfyui/config');
    console.log('   状态:', config.statusCode);
    console.log('   结果:', config.data.success ? '✅ 成功' : '❌ 失败');
    if (config.data.success) {
      console.log('   - 服务器地址:', config.data.config.serverUrl);
      console.log('   - 超时时间:', config.data.config.timeout, 'ms');
      console.log('   - 启用状态:', config.data.config.enabled);
    }

    // 测试 2: 更新配置
    console.log('\n2️⃣ 测试: PUT /api/comfyui/config');
    const updated = await makeRequest('PUT', '/api/comfyui/config', {
      serverUrl: 'http://127.0.0.1:8188',
      timeout: 15000,
      enabled: true
    });
    console.log('   状态:', updated.statusCode);
    console.log('   结果:', updated.data.success ? '✅ 成功' : '❌ 失败');
    console.log('   消息:', updated.data.message);

    // 测试 3: 获取统计信息
    console.log('\n3️⃣ 测试: GET /api/comfyui/stats');
    const stats = await makeRequest('GET', '/api/comfyui/stats');
    console.log('   状态:', stats.statusCode);
    console.log('   结果:', stats.data.success ? '✅ 成功' : '❌ 失败');
    if (stats.data.success) {
      console.log('   - 配置状态:', stats.data.stats.enabled ? '启用' : '禁用');
      console.log('   - 配置存在:', stats.data.stats.hasConfig ? '是' : '否');
      console.log('   - 最后测试成功:', stats.data.stats.lastTestSuccess ? '是' : '否');
    }

    // 测试 4: 获取测试结果
    console.log('\n4️⃣ 测试: GET /api/comfyui/test-result');
    const testResult = await makeRequest('GET', '/api/comfyui/test-result');
    console.log('   状态:', testResult.statusCode);
    console.log('   结果:', testResult.data.success ? '✅ 成功' : '❌ 失败');
    if (testResult.data.lastTestResult) {
      console.log('   - 最后测试状态:', testResult.data.lastTestResult.success ? '成功' : '失败');
    }

    // 测试 5: 验证工作流
    console.log('\n5️⃣ 测试: POST /api/comfyui/verify-workflow');
    const workflow = await makeRequest('POST', '/api/comfyui/verify-workflow', {
      workflowId: 'text2image_sdxl_base'
    });
    console.log('   状态:', workflow.statusCode);
    console.log('   结果:', workflow.data.success ? '✅ 成功' : '❌ 失败');
    console.log('   消息:', workflow.data.message);

    // 测试 6: 测试连接（将失败，因为 ComfyUI 可能未运行）
    console.log('\n6️⃣ 测试: POST /api/comfyui/test-connection');
    const connection = await makeRequest('POST', '/api/comfyui/test-connection', {
      serverUrl: 'http://127.0.0.1:8188'
    });
    console.log('   状态:', connection.statusCode);
    console.log('   结果:', connection.data.success ? '✅ 成功' : '⚠️ 未连接（这是预期的）');
    if (connection.data.tests) {
      console.log('   - 测试项目:', connection.data.tests.length);
      console.log('   - 通过数:', connection.data.passedTests);
    }

    // 测试 7: 重置配置
    console.log('\n7️⃣ 测试: POST /api/comfyui/reset');
    const reset = await makeRequest('POST', '/api/comfyui/reset');
    console.log('   状态:', reset.statusCode);
    console.log('   结果:', reset.data.success ? '✅ 成功' : '❌ 失败');
    console.log('   消息:', reset.data.message);

    // 验证重置
    console.log('\n   验证重置后的配置:');
    const afterReset = await makeRequest('GET', '/api/comfyui/config');
    if (afterReset.data.success) {
      console.log('   - 服务器地址:', afterReset.data.config.serverUrl);
      console.log('   - 启用状态:', afterReset.data.config.enabled);
    }

    console.log('\n========== 所有测试完成 ✅ ==========\n');
    console.log('💡 提示：');
    console.log('   - 如果要进行完整的连通性测试，请先启动 ComfyUI 服务器');
    console.log('   - 测试结果已自动保存到 data/comfyui-server-config.json');
    console.log('   - 访问 http://localhost:3002/comfyui-server-config.html 查看完整界面\n');

  } catch (error) {
    console.error('❌ 测试失败:', error.message);
  }
}

// 运行测试
runTests();
