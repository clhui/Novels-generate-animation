#!/usr/bin/env node
const { ApiConfigDAO } = require('./src/db/apiConfig');
require('dotenv').config();

// 初始化测试数据
const initTestData = () => {
  try {
    // 检查是否已存在配置
    const existingConfigs = ApiConfigDAO.findAll();
    console.log(`当前数据库中已有 ${existingConfigs.length} 个配置`);

    // 如果没有配置，则创建测试数据
    if (existingConfigs.length === 0) {
      console.log('正在创建测试数据...\n');

      // 1. 创建 文生文 配置
      const text2textConfig = ApiConfigDAO.create({
        name: '阿里通义万相-文性优化',
        apiType: 'text2text',
        modelType: '通义万相',
        endpoint: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
        apiKey: 'sk-test-api-key',
        secretKey: 'test-secret-key',
        extraConfig: {
          model: 'qwen-plus',
          style: 'literary',
          tone: 'formal'
        },
        enabled: true
      });
      console.log('✅ 创建 文生文 配置:', text2textConfig.name, text2textConfig.id);

      // 2. 创建文生图配置 - ComfyUI
      const text2imageComfyUI = ApiConfigDAO.create({
        name: '本地ComfyUI-SDXL',
        apiType: 'text2image',
        modelType: 'ComfyUI',
        endpoint: 'http://localhost:8188/prompt',
        apiKey: '',
        secretKey: '',
        workflowId: 'sdxl_base.json',  // 单独的工作流ID字段
        extraConfig: {
          positive_prompt_node_id: '6',
          negative_prompt_node_id: '7',
          checkpoint_loader_node_id: '4',
          default_checkpoint: 'sd_xl_base_1.0.safetensors',
          default_steps: 20,
          default_cfg: 8,
          default_sampler: 'euler'
        },
        enabled: true
      });
      console.log('✅ 创建文生图配置(ComfyUI):', text2imageComfyUI.name, text2imageComfyUI.id);

      // 3. 创建文生图配置 - 阿里云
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
      console.log('✅ 创建文生图配置(阿里云):', text2imageAliyun.name, text2imageAliyun.id);

      // 4. 创建文生视频配置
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
      console.log('✅ 创建文生视频配置:', text2videoConfig.name, text2videoConfig.id);

      // 5. 创建图生视频配置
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
      console.log('✅ 创建图生视频配置:', image2videoConfig.name, image2videoConfig.id);

      console.log('\n✅ 测试数据创建完成！');
      console.log('\n现在可以访问: http://localhost:3002/workflow-selector.html');
    } else {
      console.log('✅ 数据库中已有配置，跳过初始化');
      console.log('\n当前配置列表:');
      existingConfigs.forEach(config => {
        console.log(`  - [${config.apiType}] ${config.name} (${config.modelType})`);
      });
    }
  } catch (error) {
    console.error('❌ 初始化失败:', error.message);
    process.exit(1);
  }
};

// 运行初始化
initTestData();
