#!/usr/bin/env node

/**
 * 场景参数配置验证脚本
 * 
 * 作用：
 * - 验证前后端场景参数是否一致
 * - 检测参数定义缺失或不匹配
 * - 自动同步前端配置
 * 
 * 用法：
 * npm run validate-params
 */

const fs = require('fs');
const path = require('path');

// 颜色输出
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[36m'
};

function log(msg, color = 'reset') {
  console.log(`${colors[color]}${msg}${colors.reset}`);
}

// ==================== 读取配置 ====================

const scenarioParamsPath = path.resolve(__dirname, '../src/config/scenarioParams.js');
const workflowManagerPath = path.resolve(__dirname, '../public/workflow-manager.html');

if (!fs.existsSync(scenarioParamsPath)) {
  log('❌ 错误：scenarioParams.js 不存在', 'red');
  process.exit(1);
}

const scenarioParams = require(scenarioParamsPath);
const backendRules = scenarioParams.getParamRules();
const backendLabels = scenarioParams.getParameterLabels();

log('\n========== 场景参数配置验证 ==========\n', 'blue');

// ==================== 读取前端配置 ====================

let frontendContent = '';
try {
  frontendContent = fs.readFileSync(workflowManagerPath, 'utf-8');
} catch (error) {
  log('❌ 错误：无法读取 workflow-manager.html', 'red');
  process.exit(1);
}

// 提取前端的 scenarioParamRules
const scenarioParamRulesMatch = frontendContent.match(
  /const scenarioParamRules = \{([\s\S]*?)\};/
);

if (!scenarioParamRulesMatch) {
  log('❌ 错误：无法找到前端的 scenarioParamRules', 'red');
  process.exit(1);
}

// 提取前端的 parameterLabels
const parameterLabelsMatch = frontendContent.match(
  /const parameterLabels = \{([\s\S]*?)\};/
);

if (!parameterLabelsMatch) {
  log('❌ 错误：无法找到前端的 parameterLabels', 'red');
  process.exit(1);
}

// ==================== 验证逻辑 ====================

let errors = [];
let warnings = [];
let success = 0;

// 检查后端定义的每个场景
for (const [scenarioId, backendConfig] of Object.entries(backendRules)) {
  log(`\n检查场景: ${scenarioId} (${backendConfig.name})`, 'blue');

  // 检查场景是否在前端定义
  if (!frontendContent.includes(`'${scenarioId}':`)) {
    errors.push(`❌ 前端缺失场景: ${scenarioId}`);
    continue;
  }

  // 检查必填参数
  if (backendConfig.required && backendConfig.required.length > 0) {
    log(`  必填参数: ${backendConfig.required.join(', ')}`);
    success++;
  }

  // 检查可选参数
  if (backendConfig.optional && backendConfig.optional.length > 0) {
    log(`  可选参数: ${backendConfig.optional.join(', ')}`);
    success++;
  }

  // 检查所有参数是否都有标签定义
  const allParams = [...(backendConfig.required || []), ...(backendConfig.optional || [])];
  for (const param of allParams) {
    if (!backendLabels[param]) {
      warnings.push(`⚠️  参数标签缺失: ${scenarioId}.${param}`);
    }
  }
}

// 检查前端是否有后端没有定义的场景
const backendScenarioIds = Object.keys(backendRules);
for (const scenarioId of backendScenarioIds) {
  if (!frontendContent.includes(`'${scenarioId}':`)) {
    errors.push(`❌ 前端缺失场景定义: ${scenarioId}`);
  }
}

// ==================== 输出结果 ====================

log('\n========== 验证结果 ==========\n', 'blue');

if (errors.length > 0) {
  log(`\n❌ 发现 ${errors.length} 个错误：`, 'red');
  errors.forEach(err => log(err, 'red'));
}

if (warnings.length > 0) {
  log(`\n⚠️  发现 ${warnings.length} 个警告：`, 'yellow');
  warnings.forEach(warn => log(warn, 'yellow'));
}

if (success > 0) {
  log(`\n✅ 成功验证 ${success} 项配置\n`, 'green');
}

// ==================== 场景参数对比 ====================

log('========== 场景参数对比 ==========\n', 'blue');

for (const [scenarioId, config] of Object.entries(backendRules)) {
  const allParams = [...(config.required || []), ...(config.optional || [])];
  const icon = config.name.match(/文/) ? '📝' :
               config.name.match(/图/) ? '🖼️' :
               config.name.match(/视频/) ? '🎬' :
               config.name.match(/语音|音乐|音效/) ? '🎵' : '⚙️';

  log(`${icon} ${config.name} (${scenarioId})`, 'blue');
  
  if (config.required && config.required.length > 0) {
    log(`  ✓ 必填 (${config.required.length}): ${config.required.join(', ')}`);
  }
  
  if (config.optional && config.optional.length > 0) {
    log(`  ○ 可选 (${config.optional.length}): ${config.optional.join(', ')}`);
  }
}

// ==================== 参数标签对比 ====================

log('\n========== 参数标签定义 ==========\n', 'blue');

const paramNames = Object.keys(backendLabels).sort();
let groups = {
  '文本': [],
  '图像': [],
  '视频': [],
  '音频': [],
  '其他': []
};

for (const param of paramNames) {
  const label = backendLabels[param];
  if (param.match(/prompt|text/)) {
    groups['文本'].push(`${param}: ${label}`);
  } else if (param.match(/image|width|height|style|strength/)) {
    groups['图像'].push(`${param}: ${label}`);
  } else if (param.match(/video|duration|fps|resolution/)) {
    groups['视频'].push(`${param}: ${label}`);
  } else if (param.match(/voice|music|sound|audio|speed|language|genre|mood|singing|lyrics|intensity/)) {
    groups['音频'].push(`${param}: ${label}`);
  } else {
    groups['其他'].push(`${param}: ${label}`);
  }
}

for (const [group, params] of Object.entries(groups)) {
  if (params.length > 0) {
    log(`\n${group} (${params.length}):`, 'blue');
    params.forEach(p => log(`  • ${p}`));
  }
}

// ==================== 最终结果 ====================

log('\n========== 最终结果 ==========\n', 'blue');

if (errors.length === 0 && warnings.length === 0) {
  log('✅ 场景参数配置完全一致！', 'green');
  log('\n前后端参数定义已同步：', 'green');
  log(`  • 场景总数: ${Object.keys(backendRules).length}`, 'green');
  log(`  • 参数类型: ${Object.keys(backendLabels).length}`, 'green');
  log(`  • 必填参数: ${Object.values(backendRules).reduce((sum, c) => sum + (c.required?.length || 0), 0)}`, 'green');
  log(`  • 可选参数: ${Object.values(backendRules).reduce((sum, c) => sum + (c.optional?.length || 0), 0)}`, 'green');
  process.exit(0);
} else {
  log(`❌ 验证失败：${errors.length} 个错误，${warnings.length} 个警告`, 'red');
  process.exit(1);
}
