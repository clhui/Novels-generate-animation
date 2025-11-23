const db = require('./sqlite');

/**
 * 自定义工作流 DAO
 * 处理自定义工作流的数据库操作
 */
class CustomWorkflowDAO {
  /**
   * 创建自定义工作流
   */
  static create(workflowData) {
    try {
      const stmt = db.prepare(`
        INSERT INTO custom_workflows (
          id, name, category, api_type, description, tags,
          author, version, workflow_json, node_count, enabled,
          scenario_type, node_mapping, mapped_params
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      // 如果提供了 ID（执行迁移时），直接使用；否则生成新 ID
      const id = workflowData.id || (Date.now().toString(36) + Math.random().toString(36).substr(2));
      const tags = Array.isArray(workflowData.tags) ? JSON.stringify(workflowData.tags) : '[]';
      const content = typeof workflowData.content === 'string' ? workflowData.content : JSON.stringify(workflowData.content);
      const nodeMapping = typeof workflowData.nodeMapping === 'string' ? workflowData.nodeMapping : JSON.stringify(workflowData.nodeMapping || {});
      const mappedParams = typeof workflowData.mappedParams === 'string' ? workflowData.mappedParams : JSON.stringify(workflowData.mappedParams || {});

      stmt.run(
        id,
        workflowData.name,
        workflowData.category || workflowData.apiType,
        workflowData.apiType || workflowData.category,
        workflowData.description || '',
        tags,
        workflowData.author || 'anonymous',
        workflowData.version || '1.0.0',
        content,
        workflowData.nodeCount || 0,
        1,
        workflowData.scenarioType || '',  // 场景类型
        nodeMapping,   // 节点映射
        mappedParams   // 参数映射
      );

      return this.findById(id);
    } catch (error) {
      console.error('创建自定义工作流失败:', error.message);
      throw error;
    }
  }

  /**
   * 根据ID查找工作流
   */
  static findById(id) {
    try {
      const stmt = db.prepare('SELECT * FROM custom_workflows WHERE id = ?');
      const workflow = stmt.get(id);
      return this.normalize(workflow);
    } catch (error) {
      console.error('查询自定义工作流失败:', error.message);
      throw error;
    }
  }

  /**
   * 获取所有自定义工作流
   */
  static findAll() {
    try {
      const stmt = db.prepare('SELECT * FROM custom_workflows WHERE enabled = 1 ORDER BY created_at DESC');
      const workflows = stmt.all();
      return workflows.map(w => this.normalize(w));
    } catch (error) {
      console.error('查询所有自定义工作流失败:', error.message);
      throw error;
    }
  }

  /**
   * 按分类获取工作流
   */
  static findByCategory(category) {
    try {
      const stmt = db.prepare('SELECT * FROM custom_workflows WHERE category = ? AND enabled = 1 ORDER BY created_at DESC');
      const workflows = stmt.all(category);
      return workflows.map(w => this.normalize(w));
    } catch (error) {
      console.error('按分类查询工作流失败:', error.message);
      throw error;
    }
  }

  /**
   * 搜索工作流
   */
  static search(keyword) {
    try {
      const stmt = db.prepare(`
        SELECT * FROM custom_workflows 
        WHERE enabled = 1 AND (name LIKE ? OR description LIKE ? OR tags LIKE ?)
        ORDER BY created_at DESC
      `);
      const searchTerm = `%${keyword}%`;
      const workflows = stmt.all(searchTerm, searchTerm, searchTerm);
      return workflows.map(w => this.normalize(w));
    } catch (error) {
      console.error('搜索工作流失败:', error.message);
      throw error;
    }
  }

  /**
   * 更新工作流
   * 支持部分更新，只更新提供的字段
   */
  static update(id, workflowData) {
    try {
      // 先获取现有的工作流数据
      const existing = this.findById(id);
      if (!existing) {
        throw new Error('工作流不存在');
      }

      // 合并现有数据和新数据
      const mergedData = {
        name: workflowData.name !== undefined ? workflowData.name : existing.name,
        description: workflowData.description !== undefined ? workflowData.description : existing.description,
        apiType: workflowData.apiType !== undefined ? workflowData.apiType : existing.apiType,
        tags: workflowData.tags !== undefined ? workflowData.tags : existing.tags,
        version: workflowData.version !== undefined ? workflowData.version : existing.version,
        content: workflowData.content !== undefined ? workflowData.content : existing.content,
        nodeCount: workflowData.nodeCount !== undefined ? workflowData.nodeCount : existing.nodeCount,
        scenarioType: workflowData.scenarioType !== undefined ? workflowData.scenarioType : existing.scenarioType,
        nodeMapping: workflowData.nodeMapping !== undefined ? workflowData.nodeMapping : existing.nodeMapping,
        mappedParams: workflowData.mappedParams !== undefined ? workflowData.mappedParams : existing.mappedParams
      };

      const stmt = db.prepare(`
        UPDATE custom_workflows 
        SET name = ?, description = ?, api_type = ?, tags = ?, version = ?, workflow_json = ?, node_count = ?, 
            scenario_type = ?, node_mapping = ?, mapped_params = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `);

      const tags = Array.isArray(mergedData.tags) ? JSON.stringify(mergedData.tags) : (mergedData.tags || '[]');
      const content = typeof mergedData.content === 'string' ? mergedData.content : JSON.stringify(mergedData.content);
      const nodeMapping = typeof mergedData.nodeMapping === 'string' ? mergedData.nodeMapping : JSON.stringify(mergedData.nodeMapping || {});
      const mappedParams = typeof mergedData.mappedParams === 'string' ? mergedData.mappedParams : JSON.stringify(mergedData.mappedParams || {});

      stmt.run(
        mergedData.name,
        mergedData.description || '',
        mergedData.apiType,
        tags,
        mergedData.version || '1.0.0',
        content,
        mergedData.nodeCount || 0,
        mergedData.scenarioType || '',
        nodeMapping,
        mappedParams,
        id
      );

      return this.findById(id);
    } catch (error) {
      console.error('更新工作流失败:', error.message);
      throw error;
    }
  }

  /**
   * 删除工作流
   */
  static delete(id) {
    try {
      const stmt = db.prepare('DELETE FROM custom_workflows WHERE id = ?');
      const result = stmt.run(id);
      return result.changes > 0;
    } catch (error) {
      console.error('删除工作流失败:', error.message);
      throw error;
    }
  }

  /**
   * 规范化数据库记录
   */
  static normalize(workflow) {
    if (!workflow) return null;

    const content = workflow.workflow_json;
    let parsedContent = content;
    try {
      if (typeof content === 'string') {
        console.log(`📝 正在解析工作流 ${workflow.id}，JSON 长度: ${content.length} 字符`);
        parsedContent = JSON.parse(content);
        console.log(`✅ 解析成功，得到的对象键数: ${Object.keys(parsedContent).length}`);
      }
    } catch (e) {
      console.error(`❌ 解析 ${workflow.id} 的 JSON 失败:`, e.message);
      parsedContent = content;
    }

    const tags = workflow.tags;
    let parsedTags = [];
    try {
      if (typeof tags === 'string') {
        parsedTags = JSON.parse(tags);
      } else if (Array.isArray(tags)) {
        parsedTags = tags;
      }
    } catch (e) {
      parsedTags = [];
    }

    // 解析 workflow_configs 相关字段
    let nodeMapping = {};
    try {
      if (workflow.node_mapping && typeof workflow.node_mapping === 'string') {
        nodeMapping = JSON.parse(workflow.node_mapping);
      }
    } catch (e) {
      nodeMapping = {};
    }

    let mappedParams = {};
    try {
      if (workflow.mapped_params && typeof workflow.mapped_params === 'string') {
        mappedParams = JSON.parse(workflow.mapped_params);
      }
    } catch (e) {
      mappedParams = {};
    }

    return {
      id: workflow.id,
      name: workflow.name,
      category: workflow.category,
      apiType: workflow.api_type,
      description: workflow.description,
      tags: parsedTags,
      author: workflow.author,
      version: workflow.version,
      content: parsedContent,
      nodeCount: workflow.node_count,
      enabled: workflow.enabled === 1,
      createdAt: workflow.created_at,
      updatedAt: workflow.updated_at,
      type: 'custom',
      source: 'database',
      // workflow_configs 字段
      scenarioType: workflow.scenario_type,
      nodeMapping: nodeMapping,
      mappedParams: mappedParams
    };
  }
}

module.exports = { CustomWorkflowDAO };
