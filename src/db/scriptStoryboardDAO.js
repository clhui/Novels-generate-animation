/**
 * 剧本与分镜头数据访问层 (Script & Storyboard DAO)
 * 处理第三步的脚本和分镜头相关数据库操作
 */

const db = require('./sqlite');
const { v4: uuidv4 } = require('uuid');

class ScriptStoryboardDAO {
  /**
   * 创建新的脚本与分镜头记录
   */
  static create(adaptationStrategyId, novelId, data = {}) {
    const id = uuidv4();
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      INSERT INTO script_storyboard (
        id, adaptation_strategy_id, novel_id, 
        script_content, storyboard_data, episode_summaries, 
        scene_breakdown, visual_references, dialogue_requirements,
        pacing_notes, status, completed, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      adaptationStrategyId,
      novelId,
      data.scriptContent || '{}',
      data.storyboardData || '{}',
      JSON.stringify(data.episodeSummaries || []),
      JSON.stringify(data.sceneBreakdown || []),
      JSON.stringify(data.visualReferences || []),
      JSON.stringify(data.dialogueRequirements || {}),
      data.pacingNotes || '',
      data.status || 'draft',
      data.completed ? 1 : 0,
      now,
      now
    );

    return this.findById(id);
  }

  /**
   * 根据ID获取脚本与分镜头
   */
  static findById(id) {
    const stmt = db.prepare('SELECT * FROM script_storyboard WHERE id = ?');
    return this._parseRecord(stmt.get(id));
  }

  /**
   * 根据改编策略ID获取脚本与分镜头
   */
  static findByStrategyId(strategyId) {
    const stmt = db.prepare('SELECT * FROM script_storyboard WHERE adaptation_strategy_id = ?');
    return this._parseRecord(stmt.get(strategyId));
  }

  /**
   * 根据小说ID获取脚本与分镜头
   */
  static findByNovelId(novelId) {
    const stmt = db.prepare('SELECT * FROM script_storyboard WHERE novel_id = ? ORDER BY created_at DESC LIMIT 1');
    return this._parseRecord(stmt.get(novelId));
  }

  /**
   * 更新脚本与分镜头
   */
  static update(id, data) {
    const fields = [];
    const values = [];

    if (data.scriptContent !== undefined) {
      fields.push('script_content = ?');
      values.push(typeof data.scriptContent === 'string' ? data.scriptContent : JSON.stringify(data.scriptContent));
    }

    if (data.storyboardData !== undefined) {
      fields.push('storyboard_data = ?');
      values.push(typeof data.storyboardData === 'string' ? data.storyboardData : JSON.stringify(data.storyboardData));
    }

    if (data.episodeSummaries !== undefined) {
      fields.push('episode_summaries = ?');
      values.push(JSON.stringify(data.episodeSummaries));
    }

    if (data.sceneBreakdown !== undefined) {
      fields.push('scene_breakdown = ?');
      values.push(JSON.stringify(data.sceneBreakdown));
    }

    if (data.visualReferences !== undefined) {
      fields.push('visual_references = ?');
      values.push(JSON.stringify(data.visualReferences));
    }

    if (data.dialogueRequirements !== undefined) {
      fields.push('dialogue_requirements = ?');
      values.push(JSON.stringify(data.dialogueRequirements));
    }

    if (data.pacingNotes !== undefined) {
      fields.push('pacing_notes = ?');
      values.push(data.pacingNotes);
    }

    if (data.status !== undefined) {
      fields.push('status = ?');
      values.push(data.status);
    }

    if (data.completed !== undefined) {
      fields.push('completed = ?');
      values.push(data.completed ? 1 : 0);
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);

    const stmt = db.prepare(`
      UPDATE script_storyboard 
      SET ${fields.join(', ')}
      WHERE id = ?
    `);

    stmt.run(...values);
    return this.findById(id);
  }

  /**
   * 删除脚本与分镜头
   */
  static delete(id) {
    const stmt = db.prepare('DELETE FROM script_storyboard WHERE id = ?');
    return stmt.run(id).changes > 0;
  }

  /**
   * 解析数据库记录，自动处理JSON字段
   */
  static _parseRecord(record) {
    if (!record) return null;

    const parsed = { ...record };

    // 解析JSON字段
    const jsonFields = ['episodeSummaries', 'sceneBreakdown', 'visualReferences', 'dialogueRequirements'];
    const dbJsonFields = ['episode_summaries', 'scene_breakdown', 'visual_references', 'dialogue_requirements'];

    dbJsonFields.forEach((dbField, index) => {
      if (record[dbField]) {
        try {
          parsed[jsonFields[index]] = typeof record[dbField] === 'string' ? JSON.parse(record[dbField]) : record[dbField];
        } catch (e) {
          console.warn(`解析 ${dbField} 失败:`, e.message);
          parsed[jsonFields[index]] = [];
        }
      }
    });

    // 转换布尔字段
    parsed.completed = record.completed === 1;

    return parsed;
  }

  /**
   * 安全的JSON解析
   */
  static _parseJSON(str, defaultValue = {}) {
    if (!str) return defaultValue;
    try {
      return JSON.parse(str);
    } catch (e) {
      console.warn('JSON解析失败:', e.message);
      return defaultValue;
    }
  }
}

module.exports = ScriptStoryboardDAO;
