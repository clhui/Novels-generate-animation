const db = require('../sqlite');
const { v4: uuidv4 } = require('uuid');

class VoiceSampleDAO {
  /**
   * 创建语音样例
   * @param {Object} sampleData - 语音样例数据
   * @returns {Object} 创建的语音样例
   */
  create(sampleData) {
    const id = sampleData.id || uuidv4();
    const now = new Date().toISOString();
    
    const stmt = db.prepare(`
      INSERT INTO character_voice_samples (
        id, character_id, sample_type, text_content, 
        audio_path, voice_prompt_used, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id,
      sampleData.character_id,
      sampleData.sample_type || 'characteristic',
      sampleData.text_content || null,
      sampleData.audio_path || null,
      sampleData.voice_prompt_used || null,
      now
    );
    
    return this.findById(id);
  }
  
  /**
   * 根据ID查询语音样例
   * @param {string} id - 语音样例ID
   * @returns {Object|null} 语音样例对象
   */
  findById(id) {
    const stmt = db.prepare('SELECT * FROM character_voice_samples WHERE id = ?');
    return stmt.get(id);
  }
  
  /**
   * 根据角色ID查询所有语音样例
   * @param {string} characterId - 角色ID
   * @returns {Array} 语音样例列表
   */
  findByCharacterId(characterId) {
    const stmt = db.prepare('SELECT * FROM character_voice_samples WHERE character_id = ? ORDER BY created_at DESC');
    return stmt.all(characterId);
  }
  
  /**
   * 根据角色ID和样例类型查询语音样例
   * @param {string} characterId - 角色ID
   * @param {string} sampleType - 样例类型 ('greeting', 'laugh', 'cry', 'characteristic')
   * @returns {Array} 语音样例列表
   */
  findBySampleType(characterId, sampleType) {
    const stmt = db.prepare('SELECT * FROM character_voice_samples WHERE character_id = ? AND sample_type = ? ORDER BY created_at DESC');
    return stmt.all(characterId, sampleType);
  }
  
  /**
   * 更新语音样例
   * @param {string} id - 语音样例ID
   * @param {Object} updates - 更新数据
   * @returns {Object|null} 更新后的语音样例
   */
  update(id, updates) {
    const existing = this.findById(id);
    if (!existing) return null;
    
    const fields = [];
    const values = [];
    
    if (updates.sample_type !== undefined) {
      fields.push('sample_type = ?');
      values.push(updates.sample_type);
    }
    if (updates.text_content !== undefined) {
      fields.push('text_content = ?');
      values.push(updates.text_content);
    }
    if (updates.audio_path !== undefined) {
      fields.push('audio_path = ?');
      values.push(updates.audio_path);
    }
    if (updates.voice_prompt_used !== undefined) {
      fields.push('voice_prompt_used = ?');
      values.push(updates.voice_prompt_used);
    }
    
    if (fields.length === 0) return existing;
    
    values.push(id);
    
    const stmt = db.prepare(`UPDATE character_voice_samples SET ${fields.join(', ')} WHERE id = ?`);
    stmt.run(...values);
    
    return this.findById(id);
  }
  
  /**
   * 删除语音样例
   * @param {string} id - 语音样例ID
   * @returns {boolean} 是否删除成功
   */
  delete(id) {
    const stmt = db.prepare('DELETE FROM character_voice_samples WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }
  
  /**
   * 删除角色的所有语音样例
   * @param {string} characterId - 角色ID
   * @returns {number} 删除的数量
   */
  deleteByCharacterId(characterId) {
    const stmt = db.prepare('DELETE FROM character_voice_samples WHERE character_id = ?');
    const result = stmt.run(characterId);
    return result.changes;
  }
}

module.exports = new VoiceSampleDAO();
