const db = require('../sqlite');
const { v4: uuidv4 } = require('uuid');

class CostumeDAO {
  /**
   * 创建服装
   * @param {Object} costumeData - 服装数据
   * @returns {Object} 创建的服装
   */
  create(costumeData) {
    const id = costumeData.id || uuidv4();
    const now = new Date().toISOString();
    
    const stmt = db.prepare(`
      INSERT INTO costumes (
        id, character_id, name, description, occasions, 
        color_scheme, material, prompt, source, 
        front_image, side_image, back_image, detail_images,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id,
      costumeData.character_id,
      costumeData.name,
      costumeData.description || null,
      costumeData.occasions ? JSON.stringify(costumeData.occasions) : null,
      costumeData.color_scheme || null,
      costumeData.material || null,
      costumeData.prompt || null,
      costumeData.source || 'manual',
      costumeData.front_image || null,
      costumeData.side_image || null,
      costumeData.back_image || null,
      costumeData.detail_images ? JSON.stringify(costumeData.detail_images) : null,
      now,
      now
    );
    
    return this.findById(id);
  }
  
  /**
   * 根据ID查询服装
   * @param {string} id - 服装ID
   * @returns {Object|null} 服装对象
   */
  findById(id) {
    const stmt = db.prepare('SELECT * FROM costumes WHERE id = ?');
    const costume = stmt.get(id);
    return costume ? this._parseCostume(costume) : null;
  }
  
  /**
   * 根据角色ID查询所有服装
   * @param {string} characterId - 角色ID
   * @returns {Array} 服装列表
   */
  findByCharacterId(characterId) {
    const stmt = db.prepare('SELECT * FROM costumes WHERE character_id = ? ORDER BY created_at DESC');
    const costumes = stmt.all(characterId);
    return costumes.map(c => this._parseCostume(c));
  }
  
  /**
   * 根据角色ID和场合查询服装
   * @param {string} characterId - 角色ID
   * @param {string} occasion - 场合
   * @returns {Array} 服装列表
   */
  findByOccasion(characterId, occasion) {
    const stmt = db.prepare('SELECT * FROM costumes WHERE character_id = ?');
    const costumes = stmt.all(characterId);
    
    return costumes
      .map(c => this._parseCostume(c))
      .filter(c => c.occasions && c.occasions.includes(occasion));
  }
  
  /**
   * 更新服装
   * @param {string} id - 服装ID
   * @param {Object} updates - 更新数据
   * @returns {Object|null} 更新后的服装
   */
  update(id, updates) {
    const existing = this.findById(id);
    if (!existing) return null;
    
    const fields = [];
    const values = [];
    
    if (updates.name !== undefined) {
      fields.push('name = ?');
      values.push(updates.name);
    }
    if (updates.description !== undefined) {
      fields.push('description = ?');
      values.push(updates.description);
    }
    if (updates.occasions !== undefined) {
      fields.push('occasions = ?');
      values.push(JSON.stringify(updates.occasions));
    }
    if (updates.color_scheme !== undefined) {
      fields.push('color_scheme = ?');
      values.push(updates.color_scheme);
    }
    if (updates.material !== undefined) {
      fields.push('material = ?');
      values.push(updates.material);
    }
    if (updates.prompt !== undefined) {
      fields.push('prompt = ?');
      values.push(updates.prompt);
    }
    if (updates.front_image !== undefined) {
      fields.push('front_image = ?');
      values.push(updates.front_image);
    }
    if (updates.side_image !== undefined) {
      fields.push('side_image = ?');
      values.push(updates.side_image);
    }
    if (updates.back_image !== undefined) {
      fields.push('back_image = ?');
      values.push(updates.back_image);
    }
    if (updates.detail_images !== undefined) {
      fields.push('detail_images = ?');
      values.push(JSON.stringify(updates.detail_images));
    }
    
    if (fields.length === 0) return existing;
    
    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);
    
    const stmt = db.prepare(`UPDATE costumes SET ${fields.join(', ')} WHERE id = ?`);
    stmt.run(...values);
    
    return this.findById(id);
  }
  
  /**
   * 删除服装
   * @param {string} id - 服装ID
   * @returns {boolean} 是否删除成功
   */
  delete(id) {
    const stmt = db.prepare('DELETE FROM costumes WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }
  
  /**
   * 删除角色的所有服装
   * @param {string} characterId - 角色ID
   * @returns {number} 删除的数量
   */
  deleteByCharacterId(characterId) {
    const stmt = db.prepare('DELETE FROM costumes WHERE character_id = ?');
    const result = stmt.run(characterId);
    return result.changes;
  }
  
  /**
   * 解析服装对象（将JSON字符串转为对象）
   * @param {Object} costume - 原始服装对象
   * @returns {Object} 解析后的服装对象
   * @private
   */
  _parseCostume(costume) {
    if (!costume) return null;
    
    return {
      ...costume,
      occasions: costume.occasions ? JSON.parse(costume.occasions) : [],
      detail_images: costume.detail_images ? JSON.parse(costume.detail_images) : []
    };
  }
}

module.exports = new CostumeDAO();
