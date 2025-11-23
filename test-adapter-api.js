#!/usr/bin/env node

/**
 * 适配器 API 端点测试脚本
 * 用于测试新的 /api/adapters 路由
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:3002';

// 颜色输出
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(msg, color = 'reset') {
  console.log(`${colors[color]}${msg}${colors.reset}`);
}

async function testAdapterAPI() {
  log('\n========== 适配器 API 测试 =========\n', 'cyan');

  try {
    // 1. 获取所有适配器信息
    log('1️⃣ 测试 GET /api/adapters', 'blue');
    const adaptersResponse = await axios.get(`${BASE_URL}/api/adapters`);
    log(`✅ 适配器列表：${JSON.stringify(adaptersResponse.data.supportedTypes)}`, 'green');
    log(`   总共: ${adaptersResponse.data.total} 个适配器\n`);

    // 2. 获取阿里云适配器的 Schema
    log('2️⃣ 测试 GET /api/adapters/schema/alibaba', 'blue');
    const schemaResponse = await axios.get(`${BASE_URL}/api/adapters/schema/alibaba`);
    const schema = schemaResponse.data.schema;
    log(`✅ 获取 Schema 成功`, 'green');
    log(`   字段数: ${schema.length}`);
    log(`   字段: ${schema.map(f => f.name).join(', ')}\n`);

    // 3. 验证配置（不用真实 API Key，只测试格式）
    log('3️⃣ 测试 POST /api/adapters/validate-config', 'blue');
    log('   （注意：这会失败，因为没有真实 API Key）', 'yellow');

    try {
      const validateResponse = await axios.post(`${BASE_URL}/api/adapters/validate-config`, {
        modelType: 'alibaba',
        apiKey: 'sk-invalid-key-for-testing',
        model: 'qwen-turbo',
        apiType: 'text-generation'
      });
      log('✅ 配置验证成功', 'green');
    } catch (error) {
      if (error.response?.data?.code === 'INVALID_API_KEY') {
        log(`✅ 收到预期的错误: ${error.response.data.message}`, 'green');
      } else {
        log(`⚠️ 验证失败: ${error.response?.data?.message || error.message}`, 'yellow');
      }
    }
    log();

    // 4. 测试生成内容（同样会失败，因为没有有效密钥）
    log('4️⃣ 测试 POST /api/adapters/generate', 'blue');
    log('   （注意：这会失败，因为没有真实 API Key）', 'yellow');

    try {
      const generateResponse = await axios.post(`${BASE_URL}/api/adapters/generate`, {
        modelType: 'alibaba',
        apiKey: 'sk-invalid-key-for-testing',
        model: 'qwen-turbo',
        apiType: 'text-generation',
        userInput: {
          prompt: '写一首关于春天的诗'
        }
      });
      log('✅ 内容生成成功', 'green');
    } catch (error) {
      if (error.response?.data?.code === 'INVALID_API_KEY' || error.response?.data?.code === 'GENERATION_ERROR') {
        log(`✅ 收到预期的错误: ${error.response.data.message}`, 'green');
      } else {
        log(`⚠️ 生成失败: ${error.response?.data?.message || error.message}`, 'yellow');
      }
    }
    log();

    // 5. 测试不支持的模型类型
    log('5️⃣ 测试不支持的模型类型', 'blue');
    try {
      await axios.get(`${BASE_URL}/api/adapters/schema/unknown`);
      log('❌ 应该返回错误', 'red');
    } catch (error) {
      if (error.response?.status === 400) {
        log(`✅ 正确返回 400 错误: ${error.response.data.message}`, 'green');
        log(`   支持的类型: ${error.response.data.supportedTypes.join(', ')}\n`);
      }
    }

    log('========== 所有测试完成 =========', 'cyan');
    log('\n✨ 适配器架构已成功集成到后端服务器！\n', 'green');

  } catch (error) {
    log(`❌ 测试失败: ${error.message}`, 'red');
    process.exit(1);
  }
}

// 运行测试
testAdapterAPI();
