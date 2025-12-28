const db = require('../sqlite');

class EpisodeDAO {
  static findAll() {
    const stmt = db.prepare('SELECT * FROM episodes ORDER BY episode_number ASC');
    return stmt.all();
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM episodes WHERE id = ?');
    return stmt.get(id);
  }

  static findByNovelId(novelId) {
    const stmt = db.prepare('SELECT * FROM episodes WHERE novel_id = ? ORDER BY episode_number ASC');
    return stmt.all(novelId);
  }

  static create(episodeData) {
    const id = Date.now().toString();
    const now = new Date().toISOString();
    
    const stmt = db.prepare(`
      INSERT INTO episodes (
        id, novel_id, episode_number, title, content, summary, duration, status,
        cliffhanger, main_characters, main_scenes, main_costumes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      episodeData.novelId || episodeData.novel_id,
      episodeData.episodeNumber || episodeData.episode_number,
      episodeData.title || null,
      episodeData.content || null,
      episodeData.summary || null,
      episodeData.duration || null,
      episodeData.status || 'pending',
      episodeData.cliffhanger || null,
      episodeData.main_characters ? JSON.stringify(episodeData.main_characters) : null,
      episodeData.main_scenes ? JSON.stringify(episodeData.main_scenes) : null,
      episodeData.main_costumes ? JSON.stringify(episodeData.main_costumes) : null,
      now,
      now
    );

    return this.findById(id);
  }

  static update(id, updates) {
    const fields = [];
    const values = [];

    const fieldMap = {
      title: 'title',
      content: 'content',
      summary: 'summary',
      duration: 'duration',
      status: 'status',
      cliffhanger: 'cliffhanger',
      main_characters: 'main_characters',
      mainCharacters: 'main_characters',
      main_scenes: 'main_scenes',
      mainScenes: 'main_scenes',
      main_costumes: 'main_costumes',
      mainCostumes: 'main_costumes'
    };

    for (const [key, value] of Object.entries(updates)) {
      const dbField = fieldMap[key];
      if (dbField) {
        fields.push(`${dbField} = ?`);
        if (['main_characters', 'main_scenes', 'main_costumes'].includes(dbField) && typeof value === 'object') {
          values.push(JSON.stringify(value));
        } else {
          values.push(value);
        }
      }
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);

    const stmt = db.prepare(`UPDATE episodes SET ${fields.join(', ')} WHERE id = ?`);
    stmt.run(...values);

    return this.findById(id);
  }

  static delete(id) {
    const stmt = db.prepare('DELETE FROM episodes WHERE id = ?');
    return stmt.run(id);
  }
}

module.exports = EpisodeDAO;
