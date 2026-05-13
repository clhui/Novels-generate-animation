const db = require('better-sqlite3')('data/novels.db');

// 测试插入一条记录，使用真实存在的episode_id
try {
  const id = 'test_' + Date.now();
  // 使用存在的episode_id
  const episode = db.prepare('SELECT id FROM episodes LIMIT 1').get();
  console.log('Using episode_id:', episode ? episode.id : 'none');
  
  if (!episode) {
    console.log('No episodes found, cannot test');
    process.exit(0);
  }
  
  const stmt = db.prepare(`
    INSERT INTO scenes (id, episode_id, scene_number, description, duration, status, assets)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(id, episode.id, 1, '测试镜头', 5, 'pending', '[]');
  console.log('Insert successful, id:', id);
  
  // 查询验证
  const scene = db.prepare('SELECT * FROM scenes WHERE id = ?').get(id);
  console.log('Query result:', scene ? 'Found' : 'Not found');
  console.log('Scene data:', JSON.stringify(scene, null, 2));
  
  // 清理测试数据
  db.prepare('DELETE FROM scenes WHERE id = ?').run(id);
  console.log('Cleanup done');
} catch (error) {
  console.error('Error:', error.message);
}
