/**
 * ComfyUI 工作流管理路由
 * 仅使用数据库存储，不使用文件系统
 */
const express = require('express');
const router = express.Router();
const { CustomWorkflowDAO } = require('../db/customWorkflowDAO');
const WorkflowManager = require('../utils/WorkflowManager');

/**
 * 标准化工作流格式
 * 将任何格式的工作流转换为标准的ComfyUI格式
 * 最终格式：{ id, revision, last_node_id, last_link_id, nodes, links }
 */
function normalizeWorkflowFormat(workflow) {
  // 如果已经是标准格式，直接返回
  if (workflow && typeof workflow === 'object' && workflow.nodes && Array.isArray(workflow.nodes)) {
    console.log('✅ 工作流已是标准格式（nodes数组）');
    return {
      id: workflow.id || `workflow_${Date.now()}`,
      revision: workflow.revision || 0,
      last_node_id: workflow.last_node_id || 0,
      last_link_id: workflow.last_link_id || 0,
      nodes: workflow.nodes || [],
      links: workflow.links || []
    };
  }

  // 如果是对象格式（节点ID映射到节点数据）
  if (workflow && typeof workflow === 'object' && !Array.isArray(workflow)) {
    const isNodeMapping = Object.values(workflow).some(item => 
      item && typeof item === 'object' && (item.class_type || item.type)
    );

    if (isNodeMapping) {
      console.log('✅ 工作流是对象格式（节点映射），正在转换为数组格式...');
      
      // 转换为标准格式
      const nodes = [];
      let maxNodeId = 0;
      let maxLinkId = 0;

      Object.entries(workflow).forEach(([nodeId, nodeData]) => {
        if (nodeData && typeof nodeData === 'object') {
          const numId = parseInt(nodeId);
          if (!isNaN(numId)) {
            maxNodeId = Math.max(maxNodeId, numId);
          }

          // 从links中找到最大的linkId
          if (nodeData.links && Array.isArray(nodeData.links)) {
            nodeData.links.forEach(link => {
              if (Array.isArray(link) && link[1] !== undefined) {
                maxLinkId = Math.max(maxLinkId, link[1]);
              }
            });
          }

          nodes.push({
            id: nodeId,
            type: nodeData.class_type || nodeData.type || 'unknown',
            title: nodeData._meta?.title || nodeData.title || '',
            class_type: nodeData.class_type || nodeData.type,
            inputs: nodeData.inputs || []
          });
        }
      });

      return {
        id: `workflow_${Date.now()}`,
        revision: 0,
        last_node_id: maxNodeId,
        last_link_id: maxLinkId,
        nodes: nodes,
        links: []
      };
    }
  }

  // 降级处理：返回基础格式
  console.warn('⚠️ 无法识别工作流格式，使用默认格式');
  return {
    id: `workflow_${Date.now()}`,
    revision: 0,
    last_node_id: 0,
    last_link_id: 0,
    nodes: [],
    links: []
  };
}

// 获取所有自定义工作流
router.get('/', (req, res) => {
    res.set('Content-Type', 'application/json; charset=utf-8');
    try {
        const workflows = CustomWorkflowDAO.findAll();
        res.json(workflows);
    } catch (error) {
        console.error('获取工作流列表失败:', error);
        res.status(500).json({ error: '获取工作流列表失败' });
    }
});

// 根据分类获取工作流
router.get('/category/:category', (req, res) => {
    res.set('Content-Type', 'application/json; charset=utf-8');
    try {
        const { category } = req.params;
        const workflows = CustomWorkflowDAO.findByCategory(category);
        res.json(workflows);
    } catch (error) {
        console.error('获取工作流失败:', error);
        res.status(500).json({ error: '获取工作流失败' });
    }
});

// 获取单个工作流（支持内置和自定义）
router.get('/:id', (req, res) => {
    res.set('Content-Type', 'application/json; charset=utf-8');
    try {
        const { id } = req.params;
        const workflowManager = new WorkflowManager();
        
        // 使用 WorkflowManager 查找工作流（同时支持内置和自定义）
        const workflow = workflowManager.getWorkflow(id);
        
        if (!workflow) {
            return res.status(404).json({ error: '工作流不存在' });
        }
        
        // 确保返回完整的工作流内容
        if (workflow && workflow.content) {
            const contentStr = typeof workflow.content === 'string' ? workflow.content : JSON.stringify(workflow.content);
            console.log(`✅ 返回工作流 ${id}（${workflow.type}），content 大小: ${contentStr.length} 字符`);
        }
        res.json({ success: true, ...workflow, content: workflow.content });
    } catch (error) {
        console.error('获取工作流失败:', error);
        res.status(500).json({ error: '获取工作流失败' });
    }
});

// 创建新工作流
router.post('/', (req, res) => {
    res.set('Content-Type', 'application/json; charset=utf-8');
    try {
        const { name, category, description, content, tags, author, version } = req.body;

        if (!name || !category || !content) {
            return res.status(400).json({ error: '缺少必要参数' });
        }

        // 验证 JSON 格式
        let parsedContent = content;
        if (typeof content === 'string') {
            try {
                parsedContent = JSON.parse(content);
            } catch (e) {
                return res.status(400).json({ error: 'JSON 格式错误' });
            }
        } else if (typeof content !== 'object') {
            return res.status(400).json({ error: 'JSON 格式错误' });
        }

        // 标准化工作流格式
        const normalizedContent = normalizeWorkflowFormat(parsedContent);
        console.log(`✅ 工作流已标准化为: { id, revision, last_node_id, last_link_id, nodes[], links[] }`);
        console.log(`   节点数: ${normalizedContent.nodes.length}`);

        // 保存到数据库
        const workflow = CustomWorkflowDAO.create({
            name: name.trim(),
            category: category.trim(),
            apiType: category.trim(),
            description: description || '',
            content: normalizedContent,  // 保存标准化后的工作流
            nodeCount: normalizedContent.nodes.length,
            tags: tags || [],
            author: author || 'anonymous',
            version: version || '1.0.0'
        });

        res.status(201).json({ success: true, workflow });
    } catch (error) {
        console.error('创建工作流失败:', error);
        res.status(500).json({ error: '创建工作流失败' });
    }
});

// 更新工作流
router.put('/:id', (req, res) => {
    res.set('Content-Type', 'application/json; charset=utf-8');
    try {
        const { id } = req.params;
        const { name, description, content, scenarioType, nodeMapping, mappedParams } = req.body;

        // 查找工作流（支持ID和名称）
        let workflow = CustomWorkflowDAO.findById(id);
        if (!workflow) {
            const allWorkflows = CustomWorkflowDAO.findAll();
            workflow = allWorkflows.find(w => w.name === id);
        }
        
        if (!workflow) {
            return res.status(404).json({ error: '工作流不存在' });
        }

        // 处理 content 可能是字符串或对象
        let parsedContent = content;
        if (content !== undefined) {
            if (typeof content === 'string') {
                try {
                    parsedContent = JSON.parse(content);
                } catch (e) {
                    return res.status(400).json({ error: 'JSON 格式错误' });
                }
            } else if (typeof content !== 'object') {
                return res.status(400).json({ error: 'JSON 格式错误' });
            }
        }
        
        // 标准化工作流格式
        let normalizedContent = workflow.content;  // 默认使用旧的标准化内容
        if (parsedContent !== undefined) {
            normalizedContent = normalizeWorkflowFormat(parsedContent);
            console.log(`✅ 工作流已标准化为: { id, revision, last_node_id, last_link_id, nodes[], links[] }`);
            console.log(`   节点数: ${normalizedContent.nodes.length}`);
        }
        
        // 更新数据库
        const updated = CustomWorkflowDAO.update(workflow.id, {
            name: name !== undefined ? name : workflow.name,
            description: description !== undefined ? description : workflow.description,
            category: workflow.category,
            apiType: workflow.apiType,
            content: normalizedContent,
            nodeCount: normalizedContent.nodes?.length || Object.keys(normalizedContent).length,
            version: workflow.version,
            tags: workflow.tags,
            author: workflow.author,
            scenarioType: scenarioType !== undefined ? scenarioType : workflow.scenarioType,
            nodeMapping: nodeMapping !== undefined ? nodeMapping : workflow.nodeMapping,
            mappedParams: mappedParams !== undefined ? mappedParams : workflow.mappedParams
        });

        res.json({ success: true, workflow: updated });
    } catch (error) {
        console.error('更新工作流失败:', error);
        res.status(500).json({ error: '更新工作流失败' });
    }
});

// 删除工作流
router.delete('/:id', (req, res) => {
    res.set('Content-Type', 'application/json; charset=utf-8');
    try {
        const { id } = req.params;

        // 尝试通过ID删除
        let deleted = CustomWorkflowDAO.delete(id);
        
        // 如果未删除，尝试通过名称查找后删除
        if (!deleted) {
            const allWorkflows = CustomWorkflowDAO.findAll();
            const workflow = allWorkflows.find(w => w.name === id);
            if (workflow) {
                deleted = CustomWorkflowDAO.delete(workflow.id);
            }
        }
        
        if (!deleted) {
            return res.status(404).json({ error: '工作流不存在' });
        }

        res.json({ success: true, message: '工作流已删除' });
    } catch (error) {
        console.error('删除工作流失败:', error);
        res.status(500).json({ error: '删除工作流失败' });
    }
});

module.exports = router;
