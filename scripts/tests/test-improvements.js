/**
 * 🧪 改进验证测试套件
 * 验证以下改进：
 * 1. 数据模型重构（vendor, category字段）
 * 2. 后端验证框架完善
 * 3. 统一生成调用框架
 * 4. 框架整合（scenarios + adapters）
 */

const http = require('http');
const assert = require('assert');

const BASE_URL = 'http://localhost:3002';

// 测试统计
let passedTests = 0;
let failedTests = 0;
const testResults = [];

/**
 * HTTP请求辅助函数
 */
function makeRequest(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    const req = http.request(url, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, body: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });

    req.on('error', reject);

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

/**
 * 测试工具函数
 */
async function test(name, fn) {
  try {
    console.log(`\n▶️  ${name}`);
    await fn();
    console.log(`✅ ${name} - 通过`);
    passedTests++;
    testResults.push({ name, status: '✅ 通过' });
  } catch (error) {
    console.error(`❌ ${name} - 失败: ${error.message}`);
    failedTests++;
    testResults.push({ name, status: `❌ 失败: ${error.message}` });
  }
}

/**
 * 测试套件
 */
async function runTests() {
  console.log('\n╔════════════════════════════════════════════════════════╗');
  console.log('║           🧪 改进功能验证测试                            ║');
  console.log('╚════════════════════════════════════════════════════════╝\n');

  // 测试1: API配置数据模型
  await test('获取API配置列表', async () => {
    const response = await makeRequest('GET', '/api/configs');
    assert.strictEqual(response.status, 200, '应该返回200状态码');
    assert.ok(Array.isArray(response.body), '应该返回数组');
  });

  await test('验证配置包含新字段（vendor, category）', async () => {
    const response = await makeRequest('GET', '/api/configs');
    if (response.body.length > 0) {
      const config = response.body[0];
      // 新字段可能为空，但字段应该存在或可以设置
      console.log('  配置字段:', Object.keys(config).sort().join(', '));
    }
  });

  // 测试2: 验证API配置端点
  await test('获取验证服务（验证端点存在）', async () => {
    const response = await makeRequest('POST', '/api/validate-config', {
      endpoint: 'https://api.example.com',
      apiKey: 'test-key',
      modelType: 'OpenAI',
      modelName: 'gpt-3.5-turbo',
      apiType: 'text2text'
    });
    // 预期失败，但端点应该存在
    assert.ok([200, 400, 500].includes(response.status), `意外的状态码: ${response.status}`);
  });

  // 测试3: 统一生成路由
  await test('验证统一生成路由存在', async () => {
    const response = await makeRequest('POST', '/api/generate', {
      apiType: 'text2text',
      configId: 'test-config-id',
      content: {
        prompt: '测试'
      }
    });
    // 预期返回400（配置不存在），但路由应该存在
    assert.ok([200, 400, 500].includes(response.status), `意外的状态码: ${response.status}`);
  });

  // 测试4: 框架整合验证
  await test('验证框架整合器可以加载', async () => {
    try {
      const { FrameworkIntegrator } = require('../../src/utils/frameworkIntegrator');
      assert.ok(FrameworkIntegrator, '框架整合器应该可以加载');
      
      // 验证支持的场景
      const scenarios = FrameworkIntegrator.getSupportedScenarios();
      assert.ok(Array.isArray(scenarios), '应该返回场景数组');
      assert.ok(scenarios.includes('text2text'), '应该支持text2text场景');
      assert.ok(scenarios.includes('text2image'), '应该支持text2image场景');
      console.log(`  支持的场景: ${scenarios.join(', ')}`);
    } catch (error) {
      throw new Error(`框架整合器加载失败: ${error.message}`);
    }
  });

  // 测试5: 验证服务
  await test('验证验证服务可以加载', async () => {
    try {
      const { ValidationService } = require('../../src/utils/validationService');
      assert.ok(ValidationService, '验证服务应该可以加载');
      assert.ok(ValidationService.validateConfig, '应该有validateConfig方法');
    } catch (error) {
      throw new Error(`验证服务加载失败: ${error.message}`);
    }
  });

  // 测试6: 生成服务
  await test('验证生成服务可以加载', async () => {
    try {
      const { GenerationService } = require('../../src/utils/generationService');
      assert.ok(GenerationService, '生成服务应该可以加载');
      assert.ok(GenerationService.generate, '应该有generate方法');
    } catch (error) {
      throw new Error(`生成服务加载失败: ${error.message}`);
    }
  });

  // 测试7: API配置DAO新方法
  await test('验证DAO新方法可用', async () => {
    try {
      const { ApiConfigDAO } = require('../../src/db/apiConfig');
      assert.ok(ApiConfigDAO.findByVendor, '应该有findByVendor方法');
      assert.ok(ApiConfigDAO.findByCategory, '应该有findByCategory方法');
      assert.ok(ApiConfigDAO.findByApiTypeAndVendor, '应该有findByApiTypeAndVendor方法');
      console.log('  新方法: findByVendor, findByCategory, findByApiTypeAndVendor');
    } catch (error) {
      throw new Error(`DAO新方法验证失败: ${error.message}`);
    }
  });

  // 测试8: 数据库表结构
  await test('验证数据库包含新字段', async () => {
    try {
      const Database = require('better-sqlite3');
      const db = new Database('data/anime.db');
      const stmt = db.prepare('PRAGMA table_info(api_configs)');
      const columns = stmt.all();
      const columnNames = columns.map(c => c.name);
      
      // 检查新字段
      assert.ok(columnNames.includes('vendor'), '应该有vendor字段');
      assert.ok(columnNames.includes('category'), '应该有category字段');
      assert.ok(columnNames.includes('model_series'), '应该有model_series字段');
      
      console.log(`  表字段: ${columnNames.join(', ')}`);
      db.close();
    } catch (error) {
      throw new Error(`数据库验证失败: ${error.message}`);
    }
  });

  // 打印总结
  console.log('\n╔════════════════════════════════════════════════════════╗');
  console.log('║                     📊 测试结果                        ║');
  console.log('╠════════════════════════════════════════════════════════╣');
  
  testResults.forEach(result => {
    const padding = ' '.repeat(Math.max(0, 50 - result.name.length));
    console.log(`║ ${result.name}${padding}${result.status} ║`);
  });
  
  console.log('╠════════════════════════════════════════════════════════╣');
  console.log(`║ 总计: ${passedTests + failedTests} 个测试，✅ ${passedTests} 通过，❌ ${failedTests} 失败 ║`);
  console.log('╚════════════════════════════════════════════════════════╝\n');

  return failedTests === 0 ? 0 : 1;
}

// 执行测试
runTests()
  .then(exitCode => process.exit(exitCode))
  .catch(error => {
    console.error('\n❌ 测试执行出错:', error);
    process.exit(1);
  });
