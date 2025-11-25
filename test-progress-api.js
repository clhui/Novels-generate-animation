/**
 * 测试进度查询 API
 */

const http = require('http');
const https = require('https');

function makeRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    const req = client.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          resolve(data);
        }
      });
    });
    
    req.on('error', reject);
    req.setTimeout(5000, () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });
  });
}

async function testProgressAPI() {
  console.log('\n========== 测试进度查询 API ==========\n');

  // 测试用例 1: 缺少 comfyuiUrl 参数
  console.log('✅ 测试 1: 缺少 comfyuiUrl 参数');
  try {
    const url = 'http://localhost:3002/api/comfyui/task/progress/test-task-id';
    const result = await makeRequest(url);
    console.log('   响应:', result);
    if (result.success === false) {
      console.log('   ✓ 正确返回错误\n');
    }
  } catch (error) {
    console.log('   错误:', error.message, '\n');
  }

  // 测试用例 2: 提供 comfyuiUrl 但任务不存在
  console.log('✅ 测试 2: 提供 comfyuiUrl 但任务不存在');
  try {
    const url = 'http://localhost:3002/api/comfyui/task/progress/nonexistent-task?comfyuiUrl=http://127.0.0.1:8188';
    const result = await makeRequest(url);
    console.log('   响应:', JSON.stringify(result, null, 2));
    if (result.success) {
      console.log('   ✓ API 返回成功响应');
      console.log(`   状态: ${result.data.status}`);
      console.log(`   进度: ${result.data.progress}%\n`);
    }
  } catch (error) {
    console.log('   错误:', error.message, '\n');
  }

  // 测试用例 3: 验证响应格式
  console.log('✅ 测试 3: 验证响应格式');
  try {
    const url = 'http://localhost:3002/api/comfyui/task/progress/test-task-123?comfyuiUrl=http://127.0.0.1:8188';
    const result = await makeRequest(url);
    
    if (result.success && result.data) {
      const requiredFields = ['taskId', 'status', 'progress', 'error', 'timestamp'];
      const hasAllFields = requiredFields.every(field => field in result.data);
      
      if (hasAllFields) {
        console.log('   ✓ 响应格式正确，包含所有必需字段');
        console.log(`   字段: ${requiredFields.join(', ')}\n`);
      } else {
        console.log('   ✗ 响应缺少必需字段');
        console.log(`   缺少: ${requiredFields.filter(f => !(f in result.data)).join(', ')}\n`);
      }
    }
  } catch (error) {
    console.log('   错误:', error.message, '\n');
  }

  console.log('========== 测试完成 ==========\n');
}

testProgressAPI().catch(console.error);
