const db = require('better-sqlite3')('./data/novels.db');
const stmt = db.prepare('SELECT id, name, enabled FROM custom_workflows');
const results = stmt.all();
results.forEach(r => {
  console.log(`ID: ${r.id}, Name: ${r.name}, Enabled: ${r.enabled}`);
});
db.close();
