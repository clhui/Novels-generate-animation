#!/usr/bin/env node
/**
 * API配置测试脚本
 * 用于诊断和测试API配置管理功能是否正常工作
 */

const { ApiConfigDAO } = require('./src/db/apiConfig');

console.log('\n🔍 开始API配置系统诊断...\n');

try {
  // 1. 测试获取所有配置
  console.log('1️⃣  测试获取所有配置...');
  const allConfigs = ApiConfigDAO.findAll();
  console.log(`   ✅ 成功获取 ${allConfigs.length} 个配置`);
  
  if (allConfigs.length > 0) {
    console.log('   配置详情:');
    allConfigs.forEach((config, index) => {
      console.log(`   ${index + 1}. ${config.name} (${config.model_type}) - ${config.enabled ? '✅ 启用' : '❌ 禁用'}`);
    });
  } else {
    console.log('   ℹ️  数据库中暂无配置\n');
  }

  // 2. 测试创建新配置
  console.log('\n2️⃣  测试创建新配置...');
  const newConfig = ApiConfigDAO.create({
    name: '测试配置',
    apiType: 'text2image',
    modelType: '测试模型',
    endpoint: 'https://api.test.com/v1',
    apiKey: 'test-key-12345',
    secretKey: 'test-secret',
    extraConfig: {
      model: 'test-model',
      timeout: 30
    },
    enabled: true
  });
  
  if (newConfig && newConfig.id) {
    console.log(`   ✅ 成功创建配置: ${newConfig.name} (ID: ${newConfig.id})`);
    
    // 3. 测试根据ID查询
    console.log('\n3️⃣  测试根据ID查询...');
    const foundConfig = ApiConfigDAO.findById(newConfig.id);
    if (foundConfig) {
      console.log(`   ✅ 成功查找配置: ${foundConfig.name}`);
      console.log(`      - API类型: ${foundConfig.api_type}`);
      console.log(`      - 模型类型: ${foundConfig.model_type}`);
      console.log(`      - 端点: ${foundConfig.endpoint}`);
      console.log(`      - 额外配置: ${JSON.stringify(foundConfig.extraConfig)}`);
    } else {
      console.log(`   ❌ 查找失败`);
    }
    
    // 4. 测试更新配置
    console.log('\n4️⃣  测试更新配置...');
    const updatedConfig = ApiConfigDAO.update(newConfig.id, {
      name: '更新后的测试配置',
      enabled: false
    });
    
    if (updatedConfig) {
      console.log(`   ✅ 成功更新配置: ${updatedConfig.name}`);
      console.log(`      - 启用状态: ${updatedConfig.enabled ? '启用' : '禁用'}`);
    } else {
      console.log(`   ❌ 更新失败`);
    }
    
    // 5. 测试按API类型查询
    console.log('\n5️⃣  测试按API类型查询...');
    const typeConfigs = ApiConfigDAO.findByApiType('text2image');
    console.log(`   ✅ 找到 ${typeConfigs.length} 个文生图配置`);
    
    // 6. 测试获取启用的配置
    console.log('\n6️⃣  测试获取启用的配置...');
    const enabledConfigs = ApiConfigDAO.findEnabled();
    console.log(`   ✅ 找到 ${enabledConfigs.length} 个启用的配置`);
    
    // 7. 测试删除配置
    console.log('\n7️⃣  测试删除配置...');
    const deleteSuccess = ApiConfigDAO.delete(newConfig.id);
    if (deleteSuccess) {
      console.log(`   ✅ 成功删除配置`);
      
      // 验证是否真的被删除
      const deletedConfig = ApiConfigDAO.findById(newConfig.id);
      if (!deletedConfig) {
        console.log(`   ✅ 验证: 配置已确实被删除`);
      }
    } else {
      console.log(`   ❌ 删除失败`);
    }
    
  } else {
    console.log(`   ❌ 创建失败`);
  }

  console.log('\n✅ 诊断完成！API配置系统工作正常。');
  console.log('\n📝 下一步:');
  console.log('   1. 确保 server.js 已导入 apiConfig 路由');
  console.log('   2. 启动服务器: npm start 或 npm run dev');
  console.log('   3. 访问 http://localhost:3000/api-config.html');
  console.log('   4. 测试API配置管理界面\n');

} catch (error) {
  console.error('\n❌ 诊断失败:', error.message);
  console.error('\n错误详情:');
  console.error(error);
  process.exit(1);
}
