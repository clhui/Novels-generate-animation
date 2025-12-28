const db = require('../sqlite');
const { v4: uuidv4 } = require('uuid');

class CharacterPortraitDAO {
  /**
   * 创建角色肖像
   * @param {Object} portraitData - 肖像数据
   * @returns {Object} 创建的肖像
   */
  create(portraitData) {
    const id = portraitData.id || uuidv4();
    const now = new Date().toISOString();
    
    const stmt = db.prepare(`
      INSERT INTO character_portraits (
        id, character_id, angle, expression, 
        image_path, prompt_used, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id,
      portraitData.character_id,
      portraitData.angle,
      portraitData.expression || 'neutral',
      portraitData.image_path || null,
      portraitData.prompt_used || null,
      now
    );
    
    return this.findById(id);
  }
  
  /**
   * 根据ID查询肖像
   * @param {string} id - 肖像ID
   * @returns {Object|null} 肖像对象
   */
  findById(id) {
    const stmt = db.prepare('SELECT * FROM character_portraits WHERE id = ?');
    return stmt.get(id);
  }
  
  /**
   * 根据角色ID查询所有肖像
   * @param {string} characterId - 角色ID
   * @returns {Array} 肖像列表
   */
  findByCharacterId(characterId) {
    const stmt = db.prepare('SELECT * FROM character_portraits WHERE character_id = ? ORDER BY created_at DESC');
    return stmt.all(characterId);
  }
  
  /**
   * 根据角色ID和角度查询肖像
   * @param {string} characterId - 角色ID
   * @param {string} angle - 角度 ('front', 'profile', 'back')
   * @returns {Array} 肖像列表
   */
  findByAngle(characterId, angle) {
    const stmt = db.prepare('SELECT * FROM character_portraits WHERE character_id = ? AND angle = ? ORDER BY created_at DESC');
    return stmt.all(characterId, angle);
  }
  
  /**
   * 根据角色ID和表情查询肖像
   * @param {string} characterId - 角色ID
   * @param {string} expression - 表情 ('neutral', 'happy', 'sad', 'angry', 'surprised')
   * @returns {Array} 肖像列表
   */
  findByExpression(characterId, expression) {
    const stmt = db.prepare('SELECT * FROM character_portraits WHERE character_id = ? AND expression = ? ORDER BY created_at DESC');
    return stmt.all(characterId, expression);
  }
  
  /**
   * 根据角色ID、角度和表情查询肖像
   * @param {string} characterId - 角色ID
   * @param {string} angle - 角度
   * @param {string} expression - 表情
   * @returns {Object|null} 肖像对象
   */
  findByAngleAndExpression(characterId, angle, expression) {
    const stmt = db.prepare('SELECT * FROM character_portraits WHERE character_id = ? AND angle = ? AND expression = ? ORDER BY created_at DESC LIMIT 1');
    return stmt.get(characterId, angle, expression);
  }
  
  /**
   * 更新肖像
   * @param {string} id - 肖像ID
   * @param {Object} updates - 更新数据
   * @returns {Object|null} 更新后的肖像
   */
  update(id, updates) {
    const existing = this.findById(id);
    if (!existing) return null;
    
    const fields = [];
    const values = [];
    
    if (updates.angle !== undefined) {
      fields.push('angle = ?');
      values.push(updates.angle);
    }
    if (updates.expression !== undefined) {
      fields.push('expression = ?');
      values.push(updates.expression);
    }
    if (updates.image_path !== undefined) {
      fields.push('image_path = ?');
      values.push(updates.image_path);
    }
    if (updates.prompt_used !== undefined) {
      fields.push('prompt_used = ?');
      values.push(updates.prompt_used);
    }
    
    if (fields.length === 0) return existing;
    
    values.push(id);
    
    const stmt = db.prepare(`UPDATE character_portraits SET ${fields.join(', ')} WHERE id = ?`);
    stmt.run(...values);
    
    return this.findById(id);
  }
  
  /**
   * 删除肖像
   * @param {string} id - 肖像ID
   * @returns {boolean} 是否删除成功
   */
  delete(id) {
    const stmt = db.prepare('DELETE FROM character_portraits WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }
  
  /**
   * 删除角色的所有肖像
   * @param {string} characterId - 角色ID
   * @returns {number} 删除的数量
   */
  deleteByCharacterId(characterId) {
    const stmt = db.prepare('DELETE FROM character_portraits WHERE character_id = ?');
    const result = stmt.run(characterId);
    return result.changes;
  }
}

module.exports = new CharacterPortraitDAO();
