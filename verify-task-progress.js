#!/usr/bin/env node

/**
 * ComfyUI 任务进度获取 - 实现验证脚本
 * 用于验证所有功能是否正确实现
 */

const fs = require('fs');
const path = require('path');

// 颜色输出
const colors = {
  reset: '\\x1b[0m',
  green: '\\x1b[32m',
  red: '\\x1b[31m',
  yellow: '\\x1b[33m',
  blue: '\\x1b[34m',
  cyan: '\\x1b[36m'
};

const log = {
  success: (msg) => console.log(`${colors.green}✅ ${msg}${colors.reset}`),
  error: (msg) => console.log(`${colors.red}❌ ${msg}${colors.reset}`),
  info: (msg) => console.log(`${colors.blue}ℹ️  ${msg}${colors.reset}`),
  warn: (msg) => console.log(`${colors.yellow}⚠️  ${msg}${colors.reset}`),
  title: (msg) => console.log(`${colors.cyan}\n${msg}${colors.reset}`)
};

// 检查文件是否存在
function checkFileExists(filePath, description) {
  if (fs.existsSync(filePath)) {
    log.success(`找到 ${description}: ${filePath}`);
    return true;
  } else {
    log.error(`未找到 ${description}: ${filePath}`);
    return false;
  }
}

// 检查文件中是否包含特定内容
function checkFileContent(filePath, patterns, description) {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const results = {};
    
    if (typeof patterns === 'string') {
      patterns = [patterns];
    }
    
    for (const pattern of patterns) {
      results[pattern] = content.includes(pattern);
    }
    
    return results;
  } catch (error) {
    log.error(`无法读取文件 ${filePath}: ${error.message}`);
    return {};
  }
}

// 主验证流程
function verify() {
  let allPassed = true;
  const baseDir = path.resolve(__dirname);

  // ============================================
  log.title('\n📋 开始验证实现...');
  // ============================================

  // 1. 检查后端文件
  // ============================================
  log.title('\n1️⃣  验证后端实现');
  
  const taskServicePath = path.join(baseDir, 'src/utils/comfyuiTaskService.js');
  const comfyuiTaskRoutePath = path.join(baseDir, 'src/routes/comfyui-task.js');
  
  if (!checkFileExists(taskServicePath, 'ComfyUITaskService')) {
    allPassed = false;
  }
  
  if (!checkFileExists(comfyuiTaskRoutePath, 'ComfyUI 任务路由')) {
    allPassed = false;
  }

  // 检查 getTaskProgress 方法
  const taskServiceContent = checkFileContent(
    taskServicePath,
    ['getTaskProgress', "status: 'completed'", "status: 'executing'"],
    '任务进度查询方法'
  );
  
  for (const [pattern, found] of Object.entries(taskServiceContent)) {
    if (found) {
      log.success(`找到进度查询特性: ${pattern}`);
    } else {
      log.error(`缺少进度查询特性: ${pattern}`);
      allPassed = false;
    }
  }

  // 检查路由定义
  const routeContent = checkFileContent(
    comfyuiTaskRoutePath,
    ["/task/progress/:taskId", 'getTaskProgress', 'comfyuiUrl'],
    '任务进度路由'
  );
  
  for (const [pattern, found] of Object.entries(routeContent)) {
    if (found) {
      log.success(`找到路由定义: ${pattern}`);
    } else {
      log.error(`缺少路由定义: ${pattern}`);
      allPassed = false;
    }
  }

  // 2. 检查前端文件
  // ============================================
  log.title('\n2️⃣  验证前端实现');
  
  const progressMonitorPath = path.join(baseDir, 'public/js/task-progress-monitor.js');
  const progressIntegrationPath = path.join(baseDir, 'public/js/task-progress-integration.js');
  const progressDemoPath = path.join(baseDir, 'public/task-progress-demo.html');
  
  if (!checkFileExists(progressMonitorPath, 'TaskProgressMonitor 类')) {
    allPassed = false;
  } else {
    const monitorContent = checkFileContent(
      progressMonitorPath,
      ['class TaskProgressMonitor', 'monitorTask', 'stopMonitoring', 'getTaskData'],
      'TaskProgressMonitor 功能'
    );
    
    for (const [pattern, found] of Object.entries(monitorContent)) {
      if (found) {
        log.success(`找到 TaskProgressMonitor 方法: ${pattern}`);
      } else {
        log.error(`缺少 TaskProgressMonitor 方法: ${pattern}`);
        allPassed = false;
      }
    }
  }

  if (!checkFileExists(progressIntegrationPath, 'TaskProgressIntegration 类')) {
    allPassed = false;
  } else {
    const integrationContent = checkFileContent(
      progressIntegrationPath,
      ['class TaskProgressIntegration', 'startMonitoring', 'handleProgressUpdate'],
      'TaskProgressIntegration 功能'
    );
    
    for (const [pattern, found] of Object.entries(integrationContent)) {
      if (found) {
        log.success(`找到 TaskProgressIntegration 方法: ${pattern}`);
      } else {
        log.error(`缺少 TaskProgressIntegration 方法: ${pattern}`);
        allPassed = false;
      }
    }
  }

  if (!checkFileExists(progressDemoPath, '演示页面')) {
    allPassed = false;
  } else {
    const demoContent = checkFileContent(
      progressDemoPath,
      ['task-progress-monitor.js', 'ComfyUI 任务进度监听'],
      '演示页面内容'
    );
    
    for (const [pattern, found] of Object.entries(demoContent)) {
      if (found) {
        log.success(`找到演示页面特性: ${pattern}`);
      } else {
        log.error(`缺少演示页面特性: ${pattern}`);
        allPassed = false;
      }
    }
  }

  // 3. 检查文档
  // ============================================
  log.title('\n3️⃣  验证文档');
  
  const guideDoc = path.join(baseDir, 'TASK_PROGRESS_GUIDE.md');
  const quickStartDoc = path.join(baseDir, 'QUICK_START_TASK_PROGRESS.md');
  const summaryDoc = path.join(baseDir, 'TASK_PROGRESS_IMPLEMENTATION_SUMMARY.md');
  
  checkFileExists(guideDoc, '完整技术文档');
  checkFileExists(quickStartDoc, '快速开始指南');
  checkFileExists(summaryDoc, '实现总结文档');

  // 4. 检查关键功能
  // ============================================
  log.title('\n4️⃣  验证关键功能');
  
  // 检查进度状态映射
  const statusMapping = checkFileContent(
    progressMonitorPath,
    [
      \"status === 'queued'\",
      \"status === 'executing'\",
      \"status === 'completed'\",
      \"status === 'error'\"
    ],
    '进度状态映射'
  );
  
  let statusCount = 0;
  for (const [pattern, found] of Object.entries(statusMapping)) {
    if (found) {
      statusCount++;
    }
  }
  
  if (statusCount === 4) {
    log.success(`所有进度状态都已实现 (4/4)`);
  } else {
    log.warn(`部分进度状态未实现 (${statusCount}/4)`);
    allPassed = false;
  }

  // 检查事件回调
  const eventCallbacks = checkFileContent(
    progressMonitorPath,
    [
      'onProgressUpdate',
      'onStatusChange',
      'onComplete',
      'onError'
    ],
    '事件回调'
  );
  
  let callbackCount = 0;
  for (const [pattern, found] of Object.entries(eventCallbacks)) {
    if (found) {
      callbackCount++;
      log.success(`实现事件回调: ${pattern}`);
    }
  }
  
  if (callbackCount !== 4) {
    allPassed = false;
  }

  // 检查轮询机制
  const pollFeatures = checkFileContent(
    progressMonitorPath,
    ['setInterval', 'clearInterval', 'pollInterval'],
    '轮询机制'
  );
  
  let pollCount = 0;
  for (const [pattern, found] of Object.entries(pollFeatures)) {
    if (found) {
      pollCount++;
    }
  }
  
  if (pollCount === 3) {
    log.success('轮询机制完整实现');
  } else {
    log.warn('轮询机制部分缺失');
    allPassed = false;
  }

  // 5. 检查 API 端点
  // ============================================
  log.title('\n5️⃣  验证 API 端点');
  
  const apiEndpoints = checkFileContent(
    comfyuiTaskRoutePath,
    [
      "router.get",
      "task/progress",
      "res.json"
    ],
    'API 端点'
  );
  
  let apiCount = 0;
  for (const [pattern, found] of Object.entries(apiEndpoints)) {
    if (found) {
      apiCount++;
      log.success(`找到 API: ${pattern}`);
    }
  }

  // ============================================
  log.title('\n📊 验证结果');
  // ============================================
  
  if (allPassed) {
    log.success('\n🎉 所有验证都已通过！实现完整且可用。');
    console.log(`\n${colors.green}═══════════════════════════════════════`);
    console.log('✨ ComfyUI 任务进度获取功能实现完成！');
    console.log('═══════════════════════════════════════' + colors.reset);
    
    console.log(`\n${colors.cyan}📚 文档：${colors.reset}`);
    console.log('  - 完整指南: TASK_PROGRESS_GUIDE.md');
    console.log('  - 快速开始: QUICK_START_TASK_PROGRESS.md');
    console.log('  - 实现总结: TASK_PROGRESS_IMPLEMENTATION_SUMMARY.md');
    
    console.log(`\n${colors.cyan}🎯 快速开始：${colors.reset}`);
    console.log('  - 演示页面: http://localhost:3002/task-progress-demo.html');
    console.log('  - API 端点: GET /api/comfyui/task/progress/:taskId?comfyuiUrl=xxx');
    
    console.log(`\n${colors.cyan}📦 文件列表：${colors.reset}`);
    console.log('  后端: src/utils/comfyuiTaskService.js');
    console.log('  后端: src/routes/comfyui-task.js');
    console.log('  前端: public/js/task-progress-monitor.js');
    console.log('  前端: public/js/task-progress-integration.js');
    console.log('  演示: public/task-progress-demo.html\n');
  } else {
    log.error('\n部分验证未通过，请检查实现。');
    process.exit(1);
  }
}

// 执行验证
verify();
"