const Database = require('better-sqlite3');
const path = require('path');
const db = new Database(path.join(__dirname, 'data/novels.db'));

// 查询最近保存的角色数据，特别关注提示词字段
const results = db.prepare('SELECT * FROM assets WHERE novel_id = ? AND name = ? ORDER BY created_at DESC LIMIT 1').all('1766832545508', '小陈');
console.log('最近保存的角色数据:', JSON.stringify(results, null, 2));

// 检查数据库表结构
const tableInfo = db.prepare('PRAGMA table_info(assets)').all();
console.log('\nassets表结构:');
tableInfo.forEach(col => {
  console.log(`  ${col.name}: ${col.type} (notnull: ${col.notnull})`);
});

// 检查最新的所有资产数据
console.log('\n最新的5条资产记录:');
const allAssets = db.prepare('SELECT id, novel_id, type, name, appearance_prompt, voice_prompt, personality_prompt FROM assets ORDER BY created_at DESC LIMIT 5').all();
allAssets.forEach(asset => {
  console.log(`  ID: ${asset.id}, Novel: ${asset.novel_id}, Type: ${asset.type}, Name: ${asset.name}`);
  console.log(`    appearance_prompt: ${asset.appearance_prompt ? '✓' : '✗'}`);
  console.log(`    voice_prompt: ${asset.voice_prompt ? '✓' : '✗'}`);
  console.log(`    personality_prompt: ${asset.personality_prompt ? '✓' : '✗'}`);
});