/**
 * 数据迁移脚本：将已有小说的 content 迁移到 original_content
 * 使用场景：在添加 original_content 和 adapted_script 字段后，迁移旧数据
 */

const db = require('../src/db/sqlite');

console.log('🚀 开始数据迁移...\n');

try {
  // 1. 查找所有 original_content 为空但 content 不为空的记录
  const needMigration = db.prepare(`
    SELECT id, title, content 
    FROM novels 
    WHERE content IS NOT NULL 
    AND content != '' 
    AND (original_content IS NULL OR original_content = '')
  `).all();

  console.log(`📊 找到 ${needMigration.length} 条需要迁移的记录\n`);

  if (needMigration.length === 0) {
    console.log('✅ 没有需要迁移的数据');
    process.exit(0);
  }

  // 2. 迁移数据
  const updateStmt = db.prepare(`
    UPDATE novels 
    SET original_content = ?
    WHERE id = ?
  `);

  let successCount = 0;
  let failCount = 0;

  needMigration.forEach((novel, index) => {
    try {
      updateStmt.run(novel.content, novel.id);
      console.log(`✅ [${index + 1}/${needMigration.length}] 迁移成功: ${novel.title} (ID: ${novel.id})`);
      successCount++;
    } catch (error) {
      console.error(`❌ [${index + 1}/${needMigration.length}] 迁移失败: ${novel.title}`, error.message);
      failCount++;
    }
  });

  console.log(`\n📈 迁移完成:`);
  console.log(`   ✅ 成功: ${successCount} 条`);
  console.log(`   ❌ 失败: ${failCount} 条`);

} catch (error) {
  console.error('❌ 数据迁移失败:', error);
  process.exit(1);
}
