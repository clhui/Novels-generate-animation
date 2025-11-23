#!/usr/bin/env node
const { ApiConfigDAO } = require('./src/db/apiConfig');
require('dotenv').config();

// 添加更多测试数据
const addMoreConfigs = () => {
  try {
    const existingConfigs = ApiConfigDAO.findAll();
    console.log(`当前数据库中有 ${existingConfigs.length} 个配置\n`);

    // 检查每个类型是否有配置
    const apiTypes = ['text2text', 'text2image', 'text2video', 'image2video'];
    const configsByType = {};
    
    apiTypes.forEach(type => {
      configsByType[type] = existingConfigs.filter(c => c.api_type === type);
    });

    console.log('现有配置统计:');
    apiTypes.forEach(type => {
      console.log(`  ${type}: ${configsByType[type].length} 个`);
    });
    console.log();

    // 为文生视频添加配置（如果没有）
    if (configsByType['text2video'].length === 0) {
      const text2videoConfig = ApiConfigDAO.create({
        name: '阿里通义-文生视频',
        apiType: 'text2video',
        modelType: '通义视频生成',
        endpoint: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/generation',
        apiKey: 'sk-test-api-key',
        secretKey: 'test-secret-key',
        extraConfig: {
          model: 'diffusion-video-generation',
          duration: 10,
          quality: 'high'
        },
        enabled: true
      });
      console.log('✅ 创建文生视频配置:', text2videoConfig.name);
    }

    // 为图生视频添加配置（如果没有）
    if (configsByType['image2video'].length === 0) {
      const image2videoConfig = ApiConfigDAO.create({
        name: '阿里通义-图生视频',
        apiType: 'image2video',
        modelType: '通义图生视频',
        endpoint: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/image-video-generation/generation',
        apiKey: 'sk-test-api-key',
        secretKey: 'test-secret-key',
        extraConfig: {
          model: 'image-motion-generation',
          duration: 10,
          motion_strength: 'medium'
        },
        enabled: true
      });
      console.log('✅ 创建图生视频配置:', image2videoConfig.name);
    }

    // 为文生图添加阿里云配置（如果没有）
    const text2imageConfigs = configsByType['text2image'];
    if (text2imageConfigs.length === 1 && text2imageConfigs[0].model_type === 'ComfyUI') {
      const text2imageAliyun = ApiConfigDAO.create({
        name: '阿里通义万相-文生图',
        apiType: 'text2image',
        modelType: '通义万相',
        endpoint: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/image-generation/generation',
        apiKey: 'sk-test-api-key',
        secretKey: 'test-secret-key',
        extraConfig: {
          model: 'wanx-v1',
          size: '1024*1024',
          style: 'photo',
          n: 1
        },
        enabled: true
      });
      console.log('✅ 创建文生图配置(阿里云):', text2imageAliyun.name);
    }

    // 显示最终配置
    console.log('\n更新后的配置列表:');
    const allConfigs = ApiConfigDAO.findAll();
    apiTypes.forEach(type => {
      const configs = allConfigs.filter(c => c.api_type === type);
      console.log(`\n📌 ${type}:`);
      configs.forEach(config => {
        console.log(`   - ${config.name} (${config.model_type})`);
      });
    });

    console.log('\n✅ 配置更新完成！');
    console.log('现在可以访问: http://localhost:3002/workflow-selector.html');
  } catch (error) {
    console.error('❌ 更新失败:', error.message);
    process.exit(1);
  }
};

// 运行
addMoreConfigs();
