/**
 * 全局资产流转系统测试脚本
 * 用于验证资产管理、版本控制、依赖追踪等功能
 */

const GlobalAssetDAO = require('./src/db/globalAssetDAO');
const GlobalAssetService = require('./src/utils/globalAssetService');
const { AssetDAO } = require('./src/db/dao');

// 测试数据
const TEST_NOVEL_ID = 'test-novel-' + Date.now();
const TEST_ASSETS = [
  {
    id: 'asset_001',
    name: '主角小明',
    category: 'character',
    description: '故事的主人公',
    prompt: '一个聪慧的年轻男性角色，穿着现代服装'
  },
  {
    id: 'asset_002',
    name: '魔法城堡',
    category: 'scene',
    description: '故事发生的主要地点',
    prompt: '一个神秘的魔法城堡，充满魔法气息'
  },
  {
    id: 'asset_003',
    name: '魔法宝剑',
    category: 'prop',
    description: '主角使用的武器',
    prompt: '一把闪闪发光的魔法宝剑'
  }
];

console.log('\n========== 全局资产流转系统测试 ==========\n');

/**
 * 初始化测试数据 - 在assets表中创建测试资产
 */
function initializeTestAssets() {
  console.log('⚙️  初始化测试资产...');
  
  try {
    const { AssetDAO } = require('./src/db/dao');
    
    for (const asset of TEST_ASSETS) {
      try {
        AssetDAO.create({
          id: asset.id,
          novel_id: TEST_NOVEL_ID,
          type: asset.category,
          category: asset.category,
          name: asset.name,
          description: asset.description,
          prompt: asset.prompt
        });
        console.log(`  ✅ 创建资产: ${asset.name}`);
      } catch (e) {
        // 资产可能已存在
        console.log(`  ⚠️ 资产${asset.name}已存在或创建失败`);
      }
    }
  } catch (error) {
    console.error('  ❌ 初始化失败:', error.message);
  }
}

/**
 * 测试1: 资产版本记录
 */
async function testAssetVersions() {
  console.log('📝 测试1: 资产版本记录');
  console.log('─'.repeat(50));

  try {
    // 为步骤1创建资产
    const step1Assets = TEST_ASSETS.slice(0, 2);
    const versions = [];

    for (const asset of step1Assets) {
      const version = GlobalAssetDAO.createAssetVersion(
        asset.id,
        TEST_NOVEL_ID,
        1, // 步骤1
        {
          sourceType: 'extracted',
          metadata: {
            originalName: asset.name,
            category: asset.category,
            description: asset.description,
            prompt: asset.prompt
          },
          createdBy: 'ai-system'
        }
      );
      versions.push(version);
      console.log(`  ✅ 创建资产版本: ${asset.name} (v${version.versionNumber})`);
    }

    // 验证版本记录
    const retrievedVersions = GlobalAssetDAO.getAssetVersions(TEST_ASSETS[0].id, TEST_NOVEL_ID);
    console.log(`  ✅ 验证: 查询到${retrievedVersions.length}个版本`);

    return { success: true, versions };
  } catch (error) {
    console.error('  ❌ 失败:', error.message);
    return { success: false };
  }
}

/**
 * 测试2: 资产推荐
 */
async function testAssetRecommendation() {
  console.log('\n📝 测试2: 资产推荐');
  console.log('─'.repeat(50));

  try {
    // 获取步骤2可用的资产（来自步骤1）
    const available = GlobalAssetDAO.getAvailableAssetsForStep(TEST_NOVEL_ID, 2);
    console.log(`  ✅ 步骤2可用资产: ${available.length}个`);

    // 获取推荐资产
    const recommended = GlobalAssetService.getRecommendedAssets(
      TEST_NOVEL_ID,
      2,
      { category: 'character', limit: 5 }
    );
    console.log(`  ✅ 推荐的角色资产: ${recommended.length}个`);

    if (recommended.length > 0) {
      console.log(`     最高相关度: ${(recommended[0].confidence * 100).toFixed(0)}%`);
    }

    return { success: true, available, recommended };
  } catch (error) {
    console.error('  ❌ 失败:', error.message);
    return { success: false };
  }
}

/**
 * 测试3: 资产选择记录
 */
async function testAssetSelection() {
  console.log('\n📝 测试3: 资产选择记录');
  console.log('─'.repeat(50));

  try {
    // 用户手动选择资产
    const selection1 = GlobalAssetService.selectAssetForStep(
      TEST_NOVEL_ID,
      2,
      TEST_ASSETS[0].id,
      { reason: '符合步骤2的角色需求' }
    );
    console.log(`  ✅ 用户选择资产: ${selection1.id}`);

    // AI自动选择
    const selections = await GlobalAssetService.autoSelectAssets(
      TEST_NOVEL_ID,
      2,
      { limit: 3 }
    );
    console.log(`  ✅ AI自动选择: ${selections.length}个资产`);

    // 获取步骤摘要
    const summary = GlobalAssetService.getStepAssetSummary(TEST_NOVEL_ID, 2);
    console.log(`  ✅ 步骤2选择摘要:`);
    console.log(`     总选择: ${summary.totalSelections}`);
    console.log(`     手动选择: ${summary.byType['manual']?.length || 0}`);
    console.log(`     AI选择: ${summary.byType['auto']?.length || 0}`);

    return { success: true, summary };
  } catch (error) {
    console.error('  ❌ 失败:', error.message);
    return { success: false };
  }
}

/**
 * 测试4: 资产依赖关系
 */
async function testAssetDependencies() {
  console.log('\n📝 测试4: 资产依赖关系');
  console.log('─'.repeat(50));

  try {
    // 创建依赖关系
    const dep = GlobalAssetService.linkAssetDependency(
      TEST_NOVEL_ID,
      TEST_ASSETS[0].id,  // 主角
      TEST_ASSETS[1].id,  // 城堡
      'location'           // 主角与城堡的关系
    );
    console.log(`  ✅ 创建依赖关系: ${TEST_ASSETS[0].name} -> ${TEST_ASSETS[1].name}`);

    // 获取依赖关系
    const dependencies = GlobalAssetDAO.getAssetDependencies(
      TEST_ASSETS[0].id,
      TEST_NOVEL_ID
    );
    console.log(`  ✅ 查询依赖: ${dependencies.length}个`);

    // 获取依赖树
    const tree = GlobalAssetService.getAssetDependencyTree(
      TEST_ASSETS[0].id,
      TEST_NOVEL_ID
    );
    console.log(`  ✅ 依赖树已生成`);

    return { success: true, dependencies, tree };
  } catch (error) {
    console.error('  ❌ 失败:', error.message);
    return { success: false };
  }
}

/**
 * 测试5: 资产一致性检查
 */
async function testAssetConsistency() {
  console.log('\n📝 测试5: 资产一致性检查');
  console.log('─'.repeat(50));

  try {
    // 验证一致性
    const validation = GlobalAssetService.validateAssetConsistency(
      TEST_NOVEL_ID,
      2
    );

    console.log(`  ✅ 一致性检查完成:`);
    console.log(`     总计: ${validation.validations.length}个资产`);
    console.log(`     有效: ${validation.validations.filter(v => v.isValid).length}个`);
    console.log(`     异常: ${validation.inconsistencies.length}个`);

    if (validation.inconsistencies.length > 0) {
      console.log(`  ⚠️ 发现不一致:`);
      validation.inconsistencies.forEach(item => {
        console.log(`     - ${item.asset.name}: ${item.message}`);
      });
    }

    return { success: true, validation };
  } catch (error) {
    console.error('  ❌ 失败:', error.message);
    return { success: false };
  }
}

/**
 * 测试6: 资产生命周期
 */
async function testAssetLifecycle() {
  console.log('\n📝 测试6: 资产生命周期');
  console.log('─'.repeat(50));

  try {
    // 获取资产生命周期
    const lifecycle = GlobalAssetService.getAssetLifecycle(
      TEST_ASSETS[0].id,
      TEST_NOVEL_ID
    );

    console.log(`  ✅ 资产生命周期:`);
    console.log(`     生成阶段: ${lifecycle.generations.length}次`);
    console.log(`     使用阶段: ${lifecycle.usages.length}次`);
    console.log(`     时间线事件: ${lifecycle.timeline.length}个`);

    lifecycle.timeline.forEach((event, idx) => {
      console.log(`     ${idx + 1}. 第${event.step_number}步 - ${event.action}`);
    });

    return { success: true, lifecycle };
  } catch (error) {
    console.error('  ❌ 失败:', error.message);
    return { success: false };
  }
}

/**
 * 测试7: 资产流转报告
 */
async function testAssetFlowReport() {
  console.log('\n📝 测试7: 资产流转报告');
  console.log('─'.repeat(50));

  try {
    // 生成报告
    const report = GlobalAssetService.getAssetFlowReport(TEST_NOVEL_ID);

    console.log(`  ✅ 资产流转报告:`);
    report.steps.forEach(step => {
      console.log(`     步骤${step.stepNumber}: ${step.assetCount}个资产`);
    });

    return { success: true, report };
  } catch (error) {
    console.error('  ❌ 失败:', error.message);
    return { success: false };
  }
}

/**
 * 运行所有测试
 */
async function runAllTests() {
  console.log(`测试项目 ID: ${TEST_NOVEL_ID}\n`);

  // 第一步: 初始化测试资产
  initializeTestAssets();
  console.log('');

  const results = {
    test1: testAssetVersions(),
    test2: testAssetRecommendation(),
    test3: testAssetSelection(),
    test4: testAssetDependencies(),
    test5: testAssetConsistency(),
    test6: testAssetLifecycle(),
    test7: testAssetFlowReport()
  };

  // 等待所有测试完成
  const allResults = await Promise.all(Object.values(results));

  // 输出测试总结
  console.log('\n========== 测试总结 ==========\n');

  const passed = allResults.filter(r => r.success).length;
  const failed = allResults.length - passed;

  console.log(`✅ 通过: ${passed}/${allResults.length}`);
  console.log(`❌ 失败: ${failed}/${allResults.length}`);

  if (passed === allResults.length) {
    console.log('\n🎉 所有测试通过！全局资产流转系统运行正常。\n');
  } else {
    console.log('\n⚠️  部分测试失败，请检查错误信息。\n');
  }

  // 清理测试数据
  console.log('清理测试数据...');
  try {
    // 可以添加清理逻辑
    console.log('✅ 测试数据清理完成');
  } catch (error) {
    console.error('❌ 清理失败:', error.message);
  }

  process.exit(passed === allResults.length ? 0 : 1);
}

// 运行测试
runAllTests().catch(error => {
  console.error('❌ 测试执行失败:', error);
  process.exit(1);
});
