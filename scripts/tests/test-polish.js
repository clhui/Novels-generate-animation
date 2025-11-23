/**
 * AI润色功能测试脚本
 * 用于测试真实API调用是否成功
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:3002';

async function testPolish() {
  try {
    console.log('\n========== 开始测试AI润色功能 ==========\n');
    
    // 先获取所有polish配置
    console.log('1. 获取所有polish类型的API配置...');
    const configResponse = await axios.get(`${BASE_URL}/api/configs?apiType=polish`);
    const configs = configResponse.data;
    console.log(`找到 ${configs.length} 个配置:`);
    configs.forEach((config, index) => {
      const modelInfo = config.modelName || config.extraConfig?.model || '未指定';
      console.log(`  ${index + 1}. ${config.name} (${config.modelType}/${modelInfo}) - ${config.enabled ? '已启用' : '已禁用'}`);
    });
    
    if (configs.length === 0) {
      console.log('\n⚠️  没有找到polish类型的API配置！');
      console.log('请先在API管理界面添加API配置。');
      return;
    }
    
    const enabledConfigs = configs.filter(c => c.enabled);
    if (enabledConfigs.length === 0) {
      console.log('\n⚠️  没有启用的API配置！');
      console.log('请在API管理界面启用至少一个API配置。');
      return;
    }
    
    // 使用第一个启用的配置
    const selectedConfig = enabledConfigs[0];
    console.log(`\n选择使用配置: ${selectedConfig.name}`);
    
    // 测试润色功能
    console.log('\n2. 测试AI润色功能...');
    const testContent = '这是一个测试文本，用来验证API是否正确调用。这个句子可能会被AI模型改进，使其更加流畅和专业。';
    
    console.log(`发送润色请求...`);
    console.log(`内容长度: ${testContent.length} 字`);
    console.log(`API ID: ${selectedConfig.id}`);
    
    const polishResponse = await axios.post(`${BASE_URL}/api/novels/polish`, {
      content: testContent,
      requirement: '提升文字的专业感',
      temperature: 0.7,
      apiId: selectedConfig.id
    });
    
    const polishedContent = polishResponse.data.polishedContent;
    console.log('\n✅ 润色成功！');
    console.log('\n原文本:');
    console.log(testContent);
    console.log('\n润色后:');
    console.log(polishedContent);
    console.log(`\n返回内容长度: ${polishedContent.length} 字`);
    
    // 判断是否真的调用了API
    if (polishedContent === testContent) {
      console.log('\n⚠️  警告：返回的内容与原文完全相同，可能是API调用失败，系统降级到了本地处理！');
      console.log('请检查：');
      console.log('1. API Key是否有效');
      console.log('2. API端点是否正确');
      console.log('3. 网络连接是否正常');
      console.log('4. 查看服务器日志了解具体错误');
    } else {
      console.log('\n✓ 内容已被修改，API调用成功！');
    }
    
  } catch (error) {
    console.error('\n❌ 测试失败：');
    if (error.response) {
      console.error(`状态码: ${error.response.status}`);
      console.error(`错误信息: ${error.response.data.message || JSON.stringify(error.response.data)}`);
    } else {
      console.error(`错误: ${error.message}`);
    }
  } finally {
    console.log('\n========== 测试完成 ==========\n');
  }
}

// 运行测试
testPolish();
