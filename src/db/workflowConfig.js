const db = require('./sqlite');

/**
 * 工作流配置 DAO
 * 处理 ComfyUI 工作流配置的持久化
 */
class WorkflowConfigDAO {
  /**
   * 创建工作流配置
   */
  static create(configData) {
    try {
      const stmt = db.prepare(`
        INSERT INTO custom_workflows (
          id, name, category, scenario_type, workflow_json, node_mapping,
          node_count, mapped_params, description, enabled
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const id = Date.now().toString(36) + Math.random().toString(36).substr(2);

      stmt.run(
        id,
        configData.workflowName,
        configData.scenarioType || 'general',
        configData.scenarioType,
        JSON.stringify(configData.workflow),
        JSON.stringify(configData.nodeMapping),
        configData.nodeCount || Object.keys(configData.workflow).length,
        JSON.stringify(Object.keys(configData.nodeMapping)),
        configData.description || '',
        1
      );

      return this.findById(id);
    } catch (error) {
      console.error('创建工作流配置失败:', error.message);
      throw error;
    }
  }

  /**
   * 根据ID查找工作流配置
   */
  static findById(id) {
    try {
      const stmt = db.prepare('SELECT * FROM custom_workflows WHERE id = ?');
      const config = stmt.get(id);
      return this.normalize(config);
    } catch (error) {
      console.error('查询工作流配置失败:', error.message);
      throw error;
    }
  }

  /**
   * 获取所有工作流配置
   */
  static findAll() {
    try {
      const stmt = db.prepare('SELECT * FROM custom_workflows WHERE enabled = 1 ORDER BY created_at DESC');
      const configs = stmt.all();
      return configs.map(config => this.normalize(config));
    } catch (error) {
      console.error('查询所有工作流配置失败:', error.message);
      throw error;
    }
  }

  /**
   * 按场景类型查找工作流配置
   */
  static findByScenarioType(scenarioType) {
    try {
      const stmt = db.prepare('SELECT * FROM custom_workflows WHERE scenario_type = ? AND enabled = 1 ORDER BY created_at DESC');
      const configs = stmt.all(scenarioType);
      return configs.map(config => this.normalize(config));
    } catch (error) {
      console.error('按场景类型查询工作流配置失败:', error.message);
      throw error;
    }
  }

  /**
   * 更新工作流配置
   */
  static update(id, configData) {
    try {
      const stmt = db.prepare(`
        UPDATE custom_workflows
        SET name = ?, description = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `);

      stmt.run(
        configData.name || configData.workflowName,
        configData.description || '',
        id
      );

      return this.findById(id);
    } catch (error) {
      console.error('更新工作流配置失败:', error.message);
      throw error;
    }
  }

  /**
   * 删除工作流配置
   */
  static delete(id) {
    try {
      const stmt = db.prepare('DELETE FROM custom_workflows WHERE id = ?');
      const result = stmt.run(id);
      return result.changes > 0;
    } catch (error) {
      console.error('删除工作流配置失败:', error.message);
      throw error;
    }
  }

  /**
   * 规范化数据库记录
   */
  static normalize(config) {
    if (!config) return null;

    return {
      id: config.id,
      name: config.name,
      scenarioType: config.scenario_type,
      workflow: JSON.parse(config.workflow_json),
      nodeMapping: JSON.parse(config.node_mapping),
      nodeCount: config.node_count,
      mappedParams: JSON.parse(config.mapped_params || '[]'),
      description: config.description,
      enabled: config.enabled === 1,
      createdAt: config.created_at,
      updatedAt: config.updated_at
    };
  }
}

module.exports = { WorkflowConfigDAO };
