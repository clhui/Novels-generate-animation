/**
 * 场景适配器完整测试脚本
 * 
 * 测试所有8个场景适配器的功能：
 * 1. Text2TextScenario - 文生文
 * 2. Text2ImageScenario - 文生图
 * 3. Image2ImageScenario - 图生图
 * 4. Text2VideoScenario - 文生视频
 * 5. Image2VideoScenario - 图生视频
 * 6. Text2VoiceScenario - 文生语音
 * 7. Text2MusicScenario - 文生音乐
 * 8. Text2SoundScenario - 文生音效
 */

import ScenarioFactory from './ScenarioFactory.js';

class ScenarioAdapterTester {
  constructor() {
    this.factory = ScenarioFactory.getInstance();
    this.results = [];
    this.passCount = 0;
    this.failCount = 0;
  }

  /**
   * 运行所有测试
   */
  async runAllTests() {
    console.log('========================================');
    console.log('场景适配器完整测试');
    console.log('========================================\n');

    // 初始化工厂
    await this.factory.initializeScenarios();

    // 测试各个场景
    await this.testText2Text();
    await this.testText2Image();
    await this.testImage2Image();
    await this.testText2Video();
    await this.testImage2Video();
    await this.testText2Voice();
    await this.testText2Music();
    await this.testText2Sound();

    // 打印总结
    this.printSummary();
  }

  /**
   * 测试Text2Text场景
   */
  async testText2Text() {
    console.log('\n【测试 1】Text2TextScenario - 文生文');
    console.log('----------------------------------------');

    const scenario = this.factory.getScenario('text2text');
    if (!scenario) {
      this.recordFailure('text2text场景获取失败');
      return;
    }

    // 测试1.1: 有效输入
    const validInput = {
      text: '这是一段需要优化的文本，内容比较复杂。',
      requirement: '优化'
    };

    const validation = scenario.validateInput(validInput);
    if (validation.valid) {
      this.recordSuccess('text2text输入验证通过');
    } else {
      this.recordFailure(`text2text输入验证失败: ${validation.errors.join('; ')}`);
    }

    // 测试1.2: 转换输入
    const transformed = scenario.transformInput(validInput);
    if (transformed.type === 'text2text' && transformed.prompt) {
      this.recordSuccess('text2text输入转换正确');
    } else {
      this.recordFailure('text2text输入转换失败');
    }

    // 测试1.3: 获取表单Schema
    const schema = scenario.getFormSchema();
    if (schema.fields && schema.fields.length > 0) {
      this.recordSuccess(`text2text表单Schema正确（${schema.fields.length}个字段）`);
    } else {
      this.recordFailure('text2text表单Schema失败');
    }

    // 测试1.4: 无效输入
    const invalidInput = { requirement: '优化' }; // 缺少text字段
    const invalidValidation = scenario.validateInput(invalidInput);
    if (!invalidValidation.valid) {
      this.recordSuccess('text2text正确拒绝无效输入');
    } else {
      this.recordFailure('text2text应该拒绝无效输入');
    }
  }

  /**
   * 测试Text2Image场景
   */
  async testText2Image() {
    console.log('\n【测试 2】Text2ImageScenario - 文生图');
    console.log('----------------------------------------');

    const scenario = this.factory.getScenario('text2image');
    if (!scenario) {
      this.recordFailure('text2image场景获取失败');
      return;
    }

    const validInput = {
      prompt: '一个美丽的日落海景',
      style: 'realistic',
      width: 768,
      height: 768
    };

    const validation = scenario.validateInput(validInput);
    if (validation.valid) {
      this.recordSuccess('text2image输入验证通过');
    } else {
      this.recordFailure(`text2image输入验证失败: ${validation.errors.join('; ')}`);
    }

    const transformed = scenario.transformInput(validInput);
    if (transformed.type === 'text2image' && transformed.prompt) {
      this.recordSuccess('text2image输入转换正确');
    } else {
      this.recordFailure('text2image输入转换失败');
    }

    // 测试无效分辨率
    const invalidRes = { prompt: 'test', width: 300, height: 300 };
    const invalidValidation = scenario.validateInput(invalidRes);
    if (!invalidValidation.valid) {
      this.recordSuccess('text2image正确验证分辨率范围');
    } else {
      this.recordFailure('text2image应该拒绝无效分辨率');
    }

    const schema = scenario.getFormSchema();
    if (schema.fields && schema.fields.length >= 4) {
      this.recordSuccess(`text2image表单Schema正确（${schema.fields.length}个字段）`);
    } else {
      this.recordFailure('text2image表单Schema字段不足');
    }
  }

  /**
   * 测试Image2Image场景
   */
  async testImage2Image() {
    console.log('\n【测试 3】Image2ImageScenario - 图生图');
    console.log('----------------------------------------');

    const scenario = this.factory.getScenario('image2image');
    if (!scenario) {
      this.recordFailure('image2image场景获取失败');
      return;
    }

    const validInput = {
      prompt: '把这个转换成油画风格',
      imageUrl: 'https://example.com/image.jpg',
      strength: 0.7
    };

    const validation = scenario.validateInput(validInput);
    if (validation.valid) {
      this.recordSuccess('image2image输入验证通过');
    } else {
      this.recordFailure(`image2image输入验证失败: ${validation.errors.join('; ')}`);
    }

    // 测试无效strength
    const invalidStrength = { prompt: 'test', imageUrl: 'https://example.com/img.jpg', strength: 1.5 };
    const invalidValidation = scenario.validateInput(invalidStrength);
    if (!invalidValidation.valid) {
      this.recordSuccess('image2image正确验证strength范围');
    } else {
      this.recordFailure('image2image应该拒绝无效strength');
    }

    const transformed = scenario.transformInput(validInput);
    if (transformed.type === 'image2image') {
      this.recordSuccess('image2image输入转换正确');
    } else {
      this.recordFailure('image2image输入转换失败');
    }

    const schema = scenario.getFormSchema();
    if (schema.fields && schema.fields.length >= 3) {
      this.recordSuccess(`image2image表单Schema正确（${schema.fields.length}个字段）`);
    } else {
      this.recordFailure('image2image表单Schema字段不足');
    }
  }

  /**
   * 测试Text2Video场景
   */
  async testText2Video() {
    console.log('\n【测试 4】Text2VideoScenario - 文生视频');
    console.log('----------------------------------------');

    const scenario = this.factory.getScenario('text2video');
    if (!scenario) {
      this.recordFailure('text2video场景获取失败');
      return;
    }

    const validInput = {
      prompt: '一只猫在草地上奔跑',
      duration: 10,
      fps: 30,
      resolution: '1080p'
    };

    const validation = scenario.validateInput(validInput);
    if (validation.valid) {
      this.recordSuccess('text2video输入验证通过');
    } else {
      this.recordFailure(`text2video输入验证失败: ${validation.errors.join('; ')}`);
    }

    // 测试无效duration
    const invalidDuration = { prompt: 'test', duration: 120 };
    const invalidValidation = scenario.validateInput(invalidDuration);
    if (!invalidValidation.valid) {
      this.recordSuccess('text2video正确验证duration范围');
    } else {
      this.recordFailure('text2video应该拒绝无效duration');
    }

    const transformed = scenario.transformInput(validInput);
    if (transformed.type === 'text2video') {
      this.recordSuccess('text2video输入转换正确');
    } else {
      this.recordFailure('text2video输入转换失败');
    }

    const schema = scenario.getFormSchema();
    if (schema.fields && schema.fields.length >= 4) {
      this.recordSuccess(`text2video表单Schema正确（${schema.fields.length}个字段）`);
    } else {
      this.recordFailure('text2video表单Schema字段不足');
    }
  }

  /**
   * 测试Image2Video场景
   */
  async testImage2Video() {
    console.log('\n【测试 5】Image2VideoScenario - 图生视频');
    console.log('----------------------------------------');

    const scenario = this.factory.getScenario('image2video');
    if (!scenario) {
      this.recordFailure('image2video场景获取失败');
      return;
    }

    const validInput = {
      imageUrl: 'https://example.com/image.jpg',
      prompt: '让这个静止的图片动起来',
      duration: 8,
      motionStrength: 0.8
    };

    const validation = scenario.validateInput(validInput);
    if (validation.valid) {
      this.recordSuccess('image2video输入验证通过');
    } else {
      this.recordFailure(`image2video输入验证失败: ${validation.errors.join('; ')}`);
    }

    // 测试缺少imageUrl
    const missingUrl = { prompt: 'test', duration: 5 };
    const missingValidation = scenario.validateInput(missingUrl);
    if (!missingValidation.valid) {
      this.recordSuccess('image2video正确要求imageUrl');
    } else {
      this.recordFailure('image2video缺少imageUrl验证');
    }

    const transformed = scenario.transformInput(validInput);
    if (transformed.type === 'image2video') {
      this.recordSuccess('image2video输入转换正确');
    } else {
      this.recordFailure('image2video输入转换失败');
    }

    const schema = scenario.getFormSchema();
    if (schema.fields && schema.fields.length >= 4) {
      this.recordSuccess(`image2video表单Schema正确（${schema.fields.length}个字段）`);
    } else {
      this.recordFailure('image2video表单Schema字段不足');
    }
  }

  /**
   * 测试Text2Voice场景
   */
  async testText2Voice() {
    console.log('\n【测试 6】Text2VoiceScenario - 文生语音');
    console.log('----------------------------------------');

    const scenario = this.factory.getScenario('text2voice');
    if (!scenario) {
      this.recordFailure('text2voice场景获取失败');
      return;
    }

    const validInput = {
      text: '这是一段需要转换为语音的文本。',
      voice: 'jiajia',
      speed: 1.0,
      pitch: 1.0
    };

    const validation = scenario.validateInput(validInput);
    if (validation.valid) {
      this.recordSuccess('text2voice输入验证通过');
    } else {
      this.recordFailure(`text2voice输入验证失败: ${validation.errors.join('; ')}`);
    }

    // 测试无效speed
    const invalidSpeed = { text: 'test', speed: 3.0 };
    const invalidValidation = scenario.validateInput(invalidSpeed);
    if (!invalidValidation.valid) {
      this.recordSuccess('text2voice正确验证speed范围');
    } else {
      this.recordFailure('text2voice应该拒绝无效speed');
    }

    const transformed = scenario.transformInput(validInput);
    if (transformed.type === 'text2voice') {
      this.recordSuccess('text2voice输入转换正确');
    } else {
      this.recordFailure('text2voice输入转换失败');
    }

    const schema = scenario.getFormSchema();
    if (schema.fields && schema.fields.length >= 4) {
      this.recordSuccess(`text2voice表单Schema正确（${schema.fields.length}个字段）`);
    } else {
      this.recordFailure('text2voice表单Schema字段不足');
    }
  }

  /**
   * 测试Text2Music场景
   */
  async testText2Music() {
    console.log('\n【测试 7】Text2MusicScenario - 文生音乐');
    console.log('----------------------------------------');

    const scenario = this.factory.getScenario('text2music');
    if (!scenario) {
      this.recordFailure('text2music场景获取失败');
      return;
    }

    const validInput = {
      prompt: '轻松的背景音乐',
      duration: 30,
      genre: 'ambient',
      mood: 'calm'
    };

    const validation = scenario.validateInput(validInput);
    if (validation.valid) {
      this.recordSuccess('text2music输入验证通过');
    } else {
      this.recordFailure(`text2music输入验证失败: ${validation.errors.join('; ')}`);
    }

    // 测试无效duration
    const invalidDuration = { prompt: 'test', duration: 400 };
    const invalidValidation = scenario.validateInput(invalidDuration);
    if (!invalidValidation.valid) {
      this.recordSuccess('text2music正确验证duration范围');
    } else {
      this.recordFailure('text2music应该拒绝无效duration');
    }

    const transformed = scenario.transformInput(validInput);
    if (transformed.type === 'text2music') {
      this.recordSuccess('text2music输入转换正确');
    } else {
      this.recordFailure('text2music输入转换失败');
    }

    const schema = scenario.getFormSchema();
    if (schema.fields && schema.fields.length >= 4) {
      this.recordSuccess(`text2music表单Schema正确（${schema.fields.length}个字段）`);
    } else {
      this.recordFailure('text2music表单Schema字段不足');
    }
  }

  /**
   * 测试Text2Sound场景
   */
  async testText2Sound() {
    console.log('\n【测试 8】Text2SoundScenario - 文生音效');
    console.log('----------------------------------------');

    const scenario = this.factory.getScenario('text2sound');
    if (!scenario) {
      this.recordFailure('text2sound场景获取失败');
      return;
    }

    const validInput = {
      prompt: '下雨的声音',
      duration: 15,
      intensity: 1.0,
      genre: 'nature'
    };

    const validation = scenario.validateInput(validInput);
    if (validation.valid) {
      this.recordSuccess('text2sound输入验证通过');
    } else {
      this.recordFailure(`text2sound输入验证失败: ${validation.errors.join('; ')}`);
    }

    // 测试无效intensity
    const invalidIntensity = { prompt: 'test', intensity: 3.0 };
    const invalidValidation = scenario.validateInput(invalidIntensity);
    if (!invalidValidation.valid) {
      this.recordSuccess('text2sound正确验证intensity范围');
    } else {
      this.recordFailure('text2sound应该拒绝无效intensity');
    }

    const transformed = scenario.transformInput(validInput);
    if (transformed.type === 'text2sound') {
      this.recordSuccess('text2sound输入转换正确');
    } else {
      this.recordFailure('text2sound输入转换失败');
    }

    const schema = scenario.getFormSchema();
    if (schema.fields && schema.fields.length >= 4) {
      this.recordSuccess(`text2sound表单Schema正确（${schema.fields.length}个字段）`);
    } else {
      this.recordFailure('text2sound表单Schema字段不足');
    }
  }

  /**
   * 记录测试成功
   */
  recordSuccess(message) {
    this.results.push({ status: 'PASS', message });
    this.passCount++;
    console.log(`  ✅ ${message}`);
  }

  /**
   * 记录测试失败
   */
  recordFailure(message) {
    this.results.push({ status: 'FAIL', message });
    this.failCount++;
    console.log(`  ❌ ${message}`);
  }

  /**
   * 打印测试总结
   */
  printSummary() {
    console.log('\n========================================');
    console.log('测试总结');
    console.log('========================================');
    console.log(`总计: ${this.passCount + this.failCount} 个测试`);
    console.log(`✅ 通过: ${this.passCount}`);
    console.log(`❌ 失败: ${this.failCount}`);
    console.log(`成功率: ${((this.passCount / (this.passCount + this.failCount)) * 100).toFixed(2)}%`);
    console.log('========================================\n');

    if (this.failCount === 0) {
      console.log('🎉 所有测试通过！');
    } else {
      console.log('⚠️ 有测试失败，请检查上面的错误信息。');
    }
  }
}

// 如果直接运行此文件
if (typeof window === 'undefined') {
  // Node.js环境
  const tester = new ScenarioAdapterTester();
  tester.runAllTests().catch(error => {
    console.error('测试执行出错:', error);
    process.exit(1);
  });
}

export default ScenarioAdapterTester;
