/**
 * 修复 lip2video 工作流的节点映射
 * 添加 fps, dynamic_scale, inference_steps 三个参数的映射
 */

const sqlite3 = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'data', 'novels.db');
const db = sqlite3(dbPath);

console.log('📋 连接到数据库:', dbPath);

// 查询工作流
const workflow = db.prepare('SELECT * FROM custom_workflows WHERE id = ?').get('mjfmdpb9pm28ppx3quo');

if (!workflow) {
  console.error('❌ 工作流不存在');
  process.exit(1);
}

console.log('\n📖 当前工作流信息:');
console.log('  ID:', workflow.id);
console.log('  名称:', workflow.name);
console.log('  场景类型:', workflow.scenarioType);

const nodeMapping = workflow.node_mapping ? JSON.parse(workflow.node_mapping) : {};
console.log('\n📋 当前节点映射:');
if (Object.keys(nodeMapping).length === 0) {
  console.log('  (空 - 还没有配置节点映射)');
} else {
  console.log(JSON.stringify(nodeMapping, null, 2));
}

// 添加三个缺失的参数映射
const newMapping = {
  ...nodeMapping,
  'fps': {
    nodeId: '15',
    fieldName: 'fps',
    classType: 'SONICSampler',
    paramLabel: '帧率',
    fieldType: 'FLOAT'
  },
  'dynamic_scale': {
    nodeId: '15',
    fieldName: 'dynamic_scale',
    classType: 'SONICSampler',
    paramLabel: '动态缩放',
    fieldType: 'FLOAT'
  },
  'inference_steps': {
    nodeId: '15',
    fieldName: 'inference_steps',
    classType: 'SONICSampler',
    paramLabel: '推理步数',
    fieldType: 'INT'
  }
};

console.log('\n✨ 新的节点映射:');
console.log(JSON.stringify(newMapping, null, 2));

// 更新数据库
const updateStmt = db.prepare('UPDATE custom_workflows SET node_mapping = ? WHERE id = ?');
const result = updateStmt.run(JSON.stringify(newMapping), 'mjfmdpb9pm28ppx3quo');

console.log('\n✅ 更新成功！');
console.log('  影响行数:', result.changes);
console.log('\n🎯 现在有', Object.keys(newMapping).length, '个参数被映射');

db.close();
console.log('\n✅ 完成！重新测试即可。');
