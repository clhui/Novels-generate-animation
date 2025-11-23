#!/usr/bin/env node

/**
 * Phase 5 前端集成验证脚本
 * 验证所有必要的文件、脚本和端点都已正确配置
 * 
 * 使用方法：
 *   node test-phase5-integration.js
 */

const fs = require('fs');
const path = require('path');
const http = require('http');

// 颜色输出
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logSuccess(message) {
  log(`✅ ${message}`, 'green');
}

function logError(message) {
  log(`❌ ${message}`, 'red');
}

function logWarning(message) {
  log(`⚠️  ${message}`, 'yellow');
}

function logInfo(message) {
  log(`ℹ️  ${message}`, 'cyan');
}

// 检查文件存在性
function checkFile(filePath) {
  const fullPath = path.join(__dirname, filePath);
  if (fs.existsSync(fullPath)) {
    logSuccess(`文件存在: ${filePath}`);
    return true;
  } else {
    logError(`文件缺失: ${filePath}`);
    return false;
  }
}

// 检查文件内容
function checkFileContent(filePath, keyword) {
  const fullPath = path.join(__dirname, filePath);
  if (!fs.existsSync(fullPath)) {
    logError(`文件不存在: ${filePath}`);
    return false;
  }

  const content = fs.readFileSync(fullPath, 'utf-8');
  if (content.includes(keyword)) {
    logSuccess(`文件内容验证: ${filePath} 包含 "${keyword}"`);
    return true;
  } else {
    logError(`文件内容验证失败: ${filePath} 缺少 "${keyword}"`);
    return false;
  }
}

// 测试 API 端点
async function testApiEndpoint(endpoint) {
  return new Promise((resolve) => {
    const url = new URL(`http://localhost:3002${endpoint}`);

    const request = http.get(url, { timeout: 5000 }, (response) => {
      if (response.statusCode >= 200 && response.statusCode < 300) {
        logSuccess(`API 端点正常: ${endpoint} (${response.statusCode})`);
        resolve(true);
      } else {
        logWarning(`API 端点异常: ${endpoint} (${response.statusCode})`);
        resolve(false);
      }
    });

    request.on('error', (error) => {
      logError(`API 端点错误: ${endpoint} - ${error.message}`);
      resolve(false);
    });

    request.on('timeout', () => {
      logError(`API 端点超时: ${endpoint}`);
      request.destroy();
      resolve(false);
    });
  });
}

// 主函数
async function main() {
  console.log('\n');
  log('═══════════════════════════════════════════════════════════', 'blue');
  log('    Phase 5 前端集成验证测试', 'blue');
  log('═══════════════════════════════════════════════════════════', 'blue');
  console.log('\n');

  let allPassed = true;

  // 1. 检查必要文件
  log('\n📋 检查必要文件...', 'cyan');
  const requiredFiles = [
    'public/api-config.html',
    'public/js/adapter-form-engine.js',
    'public/js/adapter-integration.js',
    'public/css/adapter-form.css',
    'src/routes/adapters.js',
    'src/utils/adapters/APIAdapter.js',
    'src/utils/adapters/AdapterFactory.js'
  ];

  for (const file of requiredFiles) {
    if (!checkFile(file)) {
      allPassed = false;
    }
  }

  // 2. 检查适配器文件
  log('\n🔌 检查适配器实现文件...', 'cyan');
  const adapters = [
    'src/utils/adapters/OpenAIAdapter.js',
    'src/utils/adapters/AnthropicAdapter.js',
    'src/utils/adapters/DeepSeekAdapter.js',
    'src/utils/adapters/ComfyUIAdapter.js',
    'src/utils/adapters/AlibabaAdapter.js'
  ];

  for (const adapter of adapters) {
    if (!checkFile(adapter)) {
      allPassed = false;
    }
  }

  // 3. 检查 HTML 中的关键元素
  log('\n🎨 检查 HTML 结构...', 'cyan');
  
  if (!checkFileContent('public/api-config.html', 'adapter-selector')) {
    logError('API 配置页面缺少适配器选择器');
    allPassed = false;
  } else {
    logSuccess('API 配置页面包含适配器选择器');
  }

  if (!checkFileContent('public/api-config.html', 'adapter-form-wrapper')) {
    logError('API 配置页面缺少表单容器');
    allPassed = false;
  } else {
    logSuccess('API 配置页面包含表单容器');
  }

  if (!checkFileContent('public/api-config.html', 'adapter-form-engine.js')) {
    logError('API 配置页面未导入 adapter-form-engine.js');
    allPassed = false;
  } else {
    logSuccess('API 配置页面已导入 adapter-form-engine.js');
  }

  if (!checkFileContent('public/api-config.html', 'adapter-integration.js')) {
    logError('API 配置页面未导入 adapter-integration.js');
    allPassed = false;
  } else {
    logSuccess('API 配置页面已导入 adapter-integration.js');
  }

  // 4. 检查集成脚本内容
  log('\n🔗 检查集成脚本...', 'cyan');

  if (!checkFileContent('public/js/adapter-integration.js', 'class AdapterIntegration')) {
    logError('adapter-integration.js 缺少 AdapterIntegration 类');
    allPassed = false;
  } else {
    logSuccess('adapter-integration.js 包含 AdapterIntegration 类');
  }

  if (!checkFileContent('public/js/adapter-integration.js', 'class ConfigurationManager')) {
    logError('adapter-integration.js 缺少 ConfigurationManager 类');
    allPassed = false;
  } else {
    logSuccess('adapter-integration.js 包含 ConfigurationManager 类');
  }

  // 5. 检查后端路由
  log('\n🛣️  检查后端路由...', 'cyan');

  const routeKeywords = [
    'GET /api/adapters',
    'schema',
    'validate-config',
    'generate'
  ];

  let routeCheckPassed = true;
  for (const keyword of routeKeywords) {
    const routeFile = path.join(__dirname, 'src/routes/adapters.js');
    const routeContent = fs.readFileSync(routeFile, 'utf-8');
    if (!routeContent.includes(keyword)) {
      logError(`后端路由缺少: ${keyword}`);
      routeCheckPassed = false;
      allPassed = false;
    }
  }

  if (routeCheckPassed) {
    logSuccess('后端路由配置完整');
  }

  // 6. 测试 API 端点
  log('\n🌐 测试 API 端点...', 'cyan');

  logInfo('检查服务器是否运行...');

  const endpoints = [
    '/api/adapters',
    '/api/adapters/schema/openai',
    '/api/adapters/schema/anthropic',
    '/api/adapters/schema/deepseek',
    '/api/adapters/schema/comfyui',
    '/api/adapters/schema/alibaba'
  ];

  let apiTestsPassed = true;
  for (const endpoint of endpoints) {
    const result = await testApiEndpoint(endpoint);
    if (!result) {
      allPassed = false;
      apiTestsPassed = false;
    }
  }

  // 7. 总结
  console.log('\n');
  log('═══════════════════════════════════════════════════════════', 'blue');

  if (allPassed) {
    logSuccess('所有验证测试通过！✨');
    log('\n📝 后续步骤:', 'green');
    log('1. 打开浏览器访问: http://localhost:3002/api-config.html', 'green');
    log('2. 点击"⚡ API 适配器"选项卡', 'green');
    log('3. 选择任一适配器（OpenAI/Anthropic/DeepSeek/ComfyUI/Alibaba）', 'green');
    log('4. 查看动态表单是否正确加载', 'green');
    log('5. 测试表单验证和配置保存功能', 'green');
  } else {
    logError('部分验证测试失败，请检查上述错误并修复');
    log('\n📝 常见问题:', 'yellow');
    log('1. 服务器未运行：npm start 或 node server-simple.js', 'yellow');
    log('2. 文件缺失：检查所有必要文件是否存在', 'yellow');
    log('3. 导入错误：检查 script 标签的 src 属性', 'yellow');
    log('4. API 错误：检查后端路由和适配器实现', 'yellow');
  }

  log('═══════════════════════════════════════════════════════════', 'blue');
  console.log('\n');

  process.exit(allPassed ? 0 : 1);
}

// 运行
main().catch((error) => {
  logError(`测试执行失败: ${error.message}`);
  process.exit(1);
});
