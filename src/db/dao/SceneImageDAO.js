const db = require('../sqlite');
const { v4: uuidv4 } = require('uuid');

class SceneImageDAO {
  /**
   * 创建场景参考图
   * @param {Object} imageData - 参考图数据
   * @returns {Object} 创建的参考图
   */
  create(imageData) {
    const id = imageData.id || uuidv4();
    const now = new Date().toISOString();
    
    const stmt = db.prepare(`
      INSERT INTO scene_reference_images (
        id, scene_id, angle, description, 
        image_path, prompt_used, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      id,
      imageData.scene_id,
      imageData.angle || null,
      imageData.description || null,
      imageData.image_path || null,
      imageData.prompt_used || null,
      now
    );
    
    return this.findById(id);
  }
  
  /**
   * 根据ID查询参考图
   * @param {string} id - 参考图ID
   * @returns {Object|null} 参考图对象
   */
  findById(id) {
    const stmt = db.prepare('SELECT * FROM scene_reference_images WHERE id = ?');
    return stmt.get(id);
  }
  
  /**
   * 根据场景ID查询所有参考图
   * @param {string} sceneId - 场景ID
   * @returns {Array} 参考图列表
   */
  findBySceneId(sceneId) {
    const stmt = db.prepare('SELECT * FROM scene_reference_images WHERE scene_id = ? ORDER BY created_at DESC');
    return stmt.all(sceneId);
  }
  
  /**
   * 根据场景ID和角度查询参考图
   * @param {string} sceneId - 场景ID
   * @param {string} angle - 角度 ('front', 'side', 'top', 'special')
   * @returns {Array} 参考图列表
   */
  findByAngle(sceneId, angle) {
    const stmt = db.prepare('SELECT * FROM scene_reference_images WHERE scene_id = ? AND angle = ? ORDER BY created_at DESC');
    return stmt.all(sceneId, angle);
  }
  
  /**
   * 更新参考图
   * @param {string} id - 参考图ID
   * @param {Object} updates - 更新数据
   * @returns {Object|null} 更新后的参考图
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
    if (updates.description !== undefined) {
      fields.push('description = ?');
      values.push(updates.description);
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
    
    const stmt = db.prepare(`UPDATE scene_reference_images SET ${fields.join(', ')} WHERE id = ?`);
    stmt.run(...values);
    
    return this.findById(id);
  }
  
  /**
   * 删除参考图
   * @param {string} id - 参考图ID
   * @returns {boolean} 是否删除成功
   */
  delete(id) {
    const stmt = db.prepare('DELETE FROM scene_reference_images WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }
  
  /**
   * 删除场景的所有参考图
   * @param {string} sceneId - 场景ID
   * @returns {number} 删除的数量
   */
  deleteBySceneId(sceneId) {
    const stmt = db.prepare('DELETE FROM scene_reference_images WHERE scene_id = ?');
    const result = stmt.run(sceneId);
    return result.changes;
  }
}

module.exports = new SceneImageDAO();
