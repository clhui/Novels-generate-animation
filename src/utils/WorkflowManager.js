const fs = require('fs');
const path = require('path');
const { CustomWorkflowDAO } = require('../db/customWorkflowDAO');

/**
 * ComfyUI 工作流管理器
 * 支持内置工作流和自定义工作流的统一管理
 */
class WorkflowManager {
  constructor() {
    this.builtinWorkflowsPath = path.join(__dirname, '../../comfyui_workflows');
    this.customWorkflowsDir = path.join(__dirname, '../../data/workflows/custom');
    this.workflowsMetaPath = path.join(this.builtinWorkflowsPath, 'workflows.json');
    this.workflowsCache = null;
    this.customWorkflowsCache = null;
    this.ensureCustomWorkflowsDir();
  }

  /**
   * 确保自定义工作流目录存在
   */
  ensureCustomWorkflowsDir() {
    if (!fs.existsSync(this.customWorkflowsDir)) {
      fs.mkdirSync(this.customWorkflowsDir, { recursive: true });
    }
  }

  /**
   * 获取所有工作流（内置 + 自定义 + 数据库配置）
   */
  getAllWorkflows(includeMetadata = false) {
    const builtinWorkflows = this.getBuiltinWorkflows();
    const customWorkflows = this.getCustomWorkflows();
    
    let allWorkflows = [...builtinWorkflows, ...customWorkflows];
    
    // 按创建时间倒序排序
    allWorkflows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    return allWorkflows;
  }

  /**
   * 获取内置工作流列表
   */
  getBuiltinWorkflows() {
    if (this.workflowsCache !== null) {
      return this.workflowsCache;
    }

    try {
      if (!fs.existsSync(this.workflowsMetaPath)) {
        this.workflowsCache = [];
        return [];
      }

      const content = fs.readFileSync(this.workflowsMetaPath, 'utf-8');
      const workflows = JSON.parse(content);

      // 标记为内置工作流
      const builtinWorkflows = workflows.map(w => ({
        ...w,
        type: 'builtin',
        source: 'system'
      }));

      this.workflowsCache = builtinWorkflows;
      return builtinWorkflows;
    } catch (error) {
      console.error(`❌ 加载内置工作流失败: ${error.message}`);
      this.workflowsCache = [];
      return [];
    }
  }

  /**
   * 获取自定义工作流列表（从数据库为准，自动迁移旧工作流）
   */
  getCustomWorkflows() {
    try {
      // 首先，尝试迁移文件系统中的旧工作流到数据库
      this._migrateOldWorkflows();
      
      // 然后从数据库加载
      const customWorkflows = CustomWorkflowDAO.findAll();
      console.log(`✅ 从数据库加载了 ${customWorkflows.length} 个自定义工作流`);
      return customWorkflows;
    } catch (error) {
      console.error(`❌ 加载自定义工作流列表失败: ${error.message}`);
      return [];
    }
  }

  /**
   * 迁移旧的文件系统工作流到数据库
   */
  _migrateOldWorkflows() {
    try {
      if (!fs.existsSync(this.customWorkflowsDir)) {
        return;
      }

      const files = fs.readdirSync(this.customWorkflowsDir);
      const metaFiles = files.filter(f => f.startsWith('meta_') && f.endsWith('.json'));

      for (const metaFile of metaFiles) {
        try {
          const metaPath = path.join(this.customWorkflowsDir, metaFile);
          const metaContent = fs.readFileSync(metaPath, 'utf-8');
          const metadata = JSON.parse(metaContent);

          // 检查该工作流是否已经在数据库中
          try {
            const existing = CustomWorkflowDAO.findById(metadata.id);
            if (existing) {
              // 已经存在，跳过
              continue;
            }
          } catch (e) {
            // 不存在，继续迁移
          }

          // 读取工作流内容
          const contentPath = path.join(this.customWorkflowsDir, `${metadata.id}.json`);
          let content = {};
          if (fs.existsSync(contentPath)) {
            const contentStr = fs.readFileSync(contentPath, 'utf-8');
            content = JSON.parse(contentStr);
          }

          // 迁移到数据库
          CustomWorkflowDAO.create({
            id: metadata.id,
            name: metadata.name,
            category: metadata.category,
            apiType: metadata.category,
            description: metadata.description || '',
            tags: metadata.tags || [],
            author: metadata.author || 'anonymous',
            version: metadata.version || '1.0.0',
            content: content,
            nodeCount: metadata.nodeCount || 0
          });
          console.log(`✅ 迁移工作流到数据库: ${metadata.name} (${metadata.id})`);
        } catch (err) {
          console.warn(`⚠️ 迁移工作流失败: ${metaFile}, ${err.message}`);
        }
      }
    } catch (error) {
      console.warn(`⚠️ 迁移旧工作流失败: ${error.message}`);
    }
  }

  /**
   * 获取配置类工作流
   */
  getConfigWorkflows() {
    // 现在所有工作流配置都已迁移到 custom_workflows 表
    // 直接返回自定义工作流即可
    return this.getCustomWorkflows();
  }

  /**
   * 解析配置工作流 JSON
   */
  _parseConfigWorkflow(workflow) {
    if (typeof workflow === 'string') {
      try {
        return JSON.parse(workflow);
      } catch (e) {
        return workflow;
      }
    }
    return workflow;
  }

  /**
   * 按类别获取工作流
   */
  getWorkflowsByCategory(category) {
    const allWorkflows = this.getAllWorkflows();
    return allWorkflows.filter(w => w.category === category);
  }

  /**
   * 按类型获取工作流
   */
  getWorkflowsByType(type) {
    const allWorkflows = this.getAllWorkflows();
    return allWorkflows.filter(w => w.type === type);
  }

  /**
   * 获取工作流详细信息
   */
  getWorkflow(workflowId) {
    // 先查找自定义工作流（数据库）
    try {
      const workflow = CustomWorkflowDAO.findById(workflowId);
      if (workflow) {
        return workflow; // 已经包含 content
      }
    } catch (error) {
      console.warn(`⚠️ 查找自定义工作流失败: ${error.message}`);
    }

    // 再查找内置工作流
    const builtinWorkflows = this.getBuiltinWorkflows();
    let workflow = builtinWorkflows.find(w => w.id === workflowId);
    
    if (workflow) {
      return {
        ...workflow,
        content: this._loadBuiltinWorkflowContent(workflow.filename)
      };
    }

    return null;
  }

  /**
   * 上传自定义工作流（保存到数据库）
   */
  uploadCustomWorkflow(workflowData) {
    const {
      name,
      filename,
      content,
      category,
      description = '',
      tags = [],
      author = 'anonymous',
      version = '1.0.0'
    } = workflowData;

    // 验证必填字段
    if (!name || !name.trim()) {
      throw new Error('工作流名称不能为空');
    }

    if (!category || !category.trim()) {
      throw new Error('工作流分类不能为空');
    }

    if (!content || typeof content !== 'object') {
      throw new Error('工作流内容必须是有效的JSON对象');
    }

    // 验证工作流内容有效性
    try {
      JSON.stringify(content);
    } catch (err) {
      throw new Error(`工作流内容格式错误: ${err.message}`);
    }

    try {
      // 直接保存到数据库
      const workflow = CustomWorkflowDAO.create({
        name: name.trim(),
        category: category.trim(),
        apiType: category.trim(),
        description: description.trim(),
        tags: Array.isArray(tags) ? tags : [],
        author: author.trim(),
        version: version.trim(),
        content: content,
        nodeCount: Object.keys(content).length
      });

      console.log(`✅ 自定义工作流已保存到数据库: ${name} (ID: ${workflow.id})`);
      return workflow;
    } catch (error) {
      throw new Error(`保存工作流失败: ${error.message}`);
    }
  }

  /**
   * 更新自定义工作流（数据库）
   */
  updateCustomWorkflow(workflowId, updates) {
    try {
      const workflow = CustomWorkflowDAO.update(workflowId, updates);
      console.log(`✅ 自定义工作流已更新: ${workflow.name}`);
      return workflow;
    } catch (error) {
      throw new Error(`更新工作流失败: ${error.message}`);
    }
  }

  /**
   * 删除自定义工作流（数据库）
   * 支持通过ID或名称查找并删除工作流
   */
  deleteCustomWorkflow(workflowId) {
    try {
      // 先尝试直接通过ID删除
      let actualId = workflowId;
      let success = CustomWorkflowDAO.delete(workflowId);
      
      // 如果直接ID删除失败，尝试通过名称查找
      if (!success) {
        try {
          const allWorkflows = CustomWorkflowDAO.findAll();
          const workflow = allWorkflows.find(w => w.name === workflowId || w.id === workflowId);
          if (workflow) {
            actualId = workflow.id;
            success = CustomWorkflowDAO.delete(actualId);
          }
        } catch (searchError) {
          console.warn(`⚠️ 通过名称查找工作流失败: ${searchError.message}`);
        }
      }
      
      if (success) {
        // 同时删除对应的旧文件（如果存在）
        try {
          const metaPath = path.join(this.customWorkflowsDir, `meta_${actualId}.json`);
          const contentPath = path.join(this.customWorkflowsDir, `${actualId}.json`);
          
          if (fs.existsSync(metaPath)) {
            fs.unlinkSync(metaPath);
            console.log(`✅ 删除工作流元数据文件: ${actualId}`);
          }
          
          if (fs.existsSync(contentPath)) {
            fs.unlinkSync(contentPath);
            console.log(`✅ 删除工作流内容文件: ${actualId}`);
          }
        } catch (fileError) {
          console.warn(`⚠️ 删除工作流文件失败: ${fileError.message}`);
        }
        
        console.log(`✅ 自定义工作流已删除: ${actualId}`);
        return { success: true, workflowId: actualId };
      } else {
        throw new Error(`工作流不存在或删除失败 (查询参数: ${workflowId})`);
      }
    } catch (error) {
      throw new Error(`删除工作流失败: ${error.message}`);
    }
  }

  /**
   * 复制工作流（内置工作流可复制成自定义）
   */
  duplicateWorkflow(workflowId, newName) {
    const workflow = this.getWorkflow(workflowId);

    if (!workflow) {
      throw new Error(`工作流不存在: ${workflowId}`);
    }

    return this.uploadCustomWorkflow({
      name: newName || `${workflow.name} (副本)`,
      filename: `${workflowId}_copy.json`,
      content: workflow.content || {},
      category: workflow.category,
      description: `副本自: ${workflow.name}`,
      tags: workflow.tags || [],
      author: 'duplicated',
      version: workflow.version || '1.0.0'
    });
  }

  /**
   * 导出工作流
   */
  exportWorkflow(workflowId) {
    const workflow = this.getWorkflow(workflowId);

    if (!workflow) {
      throw new Error(`工作流不存在: ${workflowId}`);
    }

    return {
      metadata: {
        id: workflow.id,
        name: workflow.name,
        category: workflow.category,
        description: workflow.description,
        tags: workflow.tags,
        author: workflow.author,
        version: workflow.version,
        type: workflow.type,
        exportedAt: new Date().toISOString()
      },
      content: workflow.content
    };
  }

  /**
   * 搜索工作流
   */
  searchWorkflows(keyword) {
    const allWorkflows = this.getAllWorkflows();
    const lowerKeyword = keyword.toLowerCase();

    return allWorkflows.filter(w =>
      w.name.toLowerCase().includes(lowerKeyword) ||
      w.description.toLowerCase().includes(lowerKeyword) ||
      w.id.toLowerCase().includes(lowerKeyword) ||
      (w.tags || []).some(tag => tag.toLowerCase().includes(lowerKeyword))
    );
  }

  /**
   * 获取工作流统计信息
   */
  getStatistics() {
    const allWorkflows = this.getAllWorkflows();
    const builtinCount = allWorkflows.filter(w => w.type === 'builtin').length;
    const customCount = allWorkflows.filter(w => w.type === 'custom').length;
    
    const categoryStats = {};
    allWorkflows.forEach(w => {
      if (!categoryStats[w.category]) {
        categoryStats[w.category] = { builtin: 0, custom: 0, total: 0 };
      }
      if (w.type === 'builtin') {
        categoryStats[w.category].builtin++;
      } else if (w.type === 'custom') {
        categoryStats[w.category].custom++;
      }
      categoryStats[w.category].total++;
    });

    return {
      totalWorkflows: allWorkflows.length,
      builtinWorkflows: builtinCount,
      customWorkflows: customCount,
      categories: categoryStats,
      byType: {
        builtin: builtinCount,
        custom: customCount
      }
    };
  }

  /**
   * 批量导入工作流
   */
  batchImportWorkflows(workflowsData) {
    if (!Array.isArray(workflowsData)) {
      throw new Error('工作流数据必须是数组');
    }

    const results = {
      success: [],
      failed: []
    };

    for (const wfData of workflowsData) {
      try {
        const metadata = this.uploadCustomWorkflow(wfData);
        results.success.push({
          id: metadata.id,
          name: metadata.name,
          message: '导入成功'
        });
      } catch (error) {
        results.failed.push({
          name: wfData.name || '未知',
          error: error.message
        });
      }
    }

    console.log(`✅ 批量导入完成: 成功 ${results.success.length}, 失败 ${results.failed.length}`);
    return results;
  }

  /**
   * 加载内置工作流内容
   */
  _loadBuiltinWorkflowContent(filename) {
    try {
      const filePath = path.join(this.builtinWorkflowsPath, filename);
      if (!fs.existsSync(filePath)) {
        console.warn(`⚠️ 内置工作流文件不存在: ${filename}`);
        return null;
      }
      const content = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(content);
    } catch (error) {
      console.error(`❌ 加载内置工作流内容失败: ${error.message}`);
      return null;
    }
  }

  /**
   * 加载自定义工作流内容
   */
  _loadCustomWorkflowContent(workflowId) {
    try {
      const filePath = path.join(this.customWorkflowsDir, `${workflowId}.json`);
      if (!fs.existsSync(filePath)) {
        console.warn(`⚠️ 自定义工作流文件不存在: ${workflowId}`);
        return null;
      }
      const content = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(content);
    } catch (error) {
      console.error(`❌ 加载自定义工作流内容失败: ${error.message}`);
      return null;
    }
  }

  /**
   * 清除上载的自定义工作流缓存（不再使用）
   */
  clearCache() {
    // 数据库不需要缓存
    this.workflowsCache = null;
    console.log('✅ 工作流缓存已清除');
  }
}

module.exports = WorkflowManager;























