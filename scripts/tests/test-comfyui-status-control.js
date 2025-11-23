/**
 * ComfyUI 状态和控制接口测试脚本
 * 测试所有新集成的 API 端点
 */

const axios = require('axios');

// 配置
const API_BASE = process.env.API_BASE || 'http://localhost:3001/api/comfyui';
const COMFYUI_ENDPOINT = process.env.COMFYUI_ENDPOINT || 'http://localhost:8188';

// 颜色输出
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function section(title) {
  console.log('\n');
  log(`${'='.repeat(60)}`, 'cyan');
  log(`  ${title}`, 'bright');
  log(`${'='.repeat(60)}`, 'cyan');
}

function test(name) {
  log(`\n► ${name}`, 'blue');
}

function success(message) {
  log(`  ✓ ${message}`, 'green');
}

function error(message) {
  log(`  ✗ ${message}`, 'red');
}

function info(message) {
  log(`  ℹ ${message}`, 'dim');
}

// 测试用例
async function runTests() {
  log(`\n🚀 ComfyUI 状态和控制 API 测试`, 'bright');
  log(`API 服务器: ${API_BASE}`, 'dim');
  log(`ComfyUI 服务器: ${COMFYUI_ENDPOINT}`, 'dim');

  try {
    // 测试 1: 健康检查
    section('1. 健康检查接口');
    await testHealthCheck();

    // 测试 2: 获取队列状态
    section('2. 队列状态接口');
    await testGetQueue();

    // 测试 3: 获取剩余队列数
    section('3. 剩余队列数接口');
    await testQueueRemaining();

    // 测试 4: 获取系统信息
    section('4. 系统信息接口');
    await testSystemInfo();

    // 测试 5: 历史记录（无效ID）
    section('5. 历史记录接口');
    await testHistory();

    // 测试 6: 进度查询（无效ID）
    section('6. 进度查询接口');
    await testProgress();

    // 完成
    section('✅ 所有测试完成');
    log('\n💡 提示:', 'blue');
    log('  - 访问 http://localhost:3001/comfyui-control-demo.html 进行交互式测试', 'dim');
    log('  - 查看 COMFYUI_STATUS_CONTROL_API.md 了解详细文档', 'dim');
    
  } catch (err) {
    section('❌ 测试失败');
    error(err.message);
    process.exit(1);
  }
}

// 测试函数实现

async function testHealthCheck() {
  test('测试服务健康状态');
  try {
    const response = await axios.get(`${API_BASE}/health`, { 
      timeout: 5000 
    });
    
    if (response.data.success) {
      success(`服务状态: ${response.data.message}`);
      info(`HTTP 状态码: ${response.data.status}`);
    } else {
      error('服务未就绪');
    }
  } catch (err) {
    error(`请求失败: ${err.message}`);
    if (err.code === 'ECONNREFUSED') {
      error('无法连接到 API 服务器，请确保服务已启动');
    }
  }
}

async function testGetQueue() {
  test('获取队列状态');
  try {
    const response = await axios.get(`${API_BASE}/queue`, { 
      timeout: 5000 
    });
    
    if (response.data.success) {
      success(`获取成功`);
      info(`运行中的任务: ${response.data.running_count}`);
      info(`待执行的任务: ${response.data.pending_count}`);
      info(`队列响应结构: { queue_running[], queue_pending[] }`);
    } else {
      error(response.data.message);
    }
  } catch (err) {
    error(`请求失败: ${err.message}`);
  }
}

async function testQueueRemaining() {
  test('获取剩余队列数量');
  try {
    const response = await axios.get(`${API_BASE}/queue/remaining`, { 
      timeout: 5000 
    });
    
    if (response.data.success) {
      success(`获取成功`);
      info(`剩余任务数: ${response.data.queue_remaining}`);
    } else {
      error(response.data.message);
    }
  } catch (err) {
    error(`请求失败: ${err.message}`);
  }
}

async function testSystemInfo() {
  test('获取系统信息');
  try {
    const response = await axios.get(`${API_BASE}/system-info`, { 
      timeout: 5000 
    });
    
    if (response.data.success) {
      success(`获取成功`);
      info(`系统信息返回了服务器的硬件和运行状态`);
    } else {
      error(response.data.message);
    }
  } catch (err) {
    error(`请求失败: ${err.message}`);
  }
}

async function testHistory() {
  test('查询任务历史记录 (使用测试ID)');
  const testPromptId = 'test-invalid-prompt-id-12345';
  try {
    const response = await axios.get(`${API_BASE}/history/${testPromptId}`, { 
      timeout: 5000,
      validateStatus: () => true // 接受所有状态码
    });
    
    if (response.status === 404) {
      success(`接口响应正确 (404 - 未找到)`);
      info(`消息: ${response.data.message}`);
    } else {
      error(`预期 404 状态码，实际: ${response.status}`);
    }
  } catch (err) {
    error(`请求失败: ${err.message}`);
  }
}

async function testProgress() {
  test('查询任务进度 (使用测试ID)');
  const testPromptId = 'test-invalid-prompt-id-12345';
  try {
    const response = await axios.get(`${API_BASE}/progress/${testPromptId}`, { 
      timeout: 5000,
      validateStatus: () => true // 接受所有状态码
    });
    
    if (response.status === 404 || response.status === 200) {
      success(`接口响应正确`);
      info(`状态码: ${response.status}`);
      if (response.data.message) {
        info(`消息: ${response.data.message}`);
      }
    }
  } catch (err) {
    error(`请求失败: ${err.message}`);
  }
}

// 运行测试
runTests().catch(err => {
  error(`\n致命错误: ${err.message}`);
  process.exit(1);
});
