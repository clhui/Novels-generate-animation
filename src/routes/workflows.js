/**
 * ComfyUI 工作流管理路由
 */
const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { CustomWorkflowDAO } = require('../db/customWorkflowDAO');
const WorkflowManager = require('../utils/WorkflowManager');

// 工作流存储目录
const WORKFLOW_DIR = path.join(__dirname, '../../comfyui_workflows');
const WORKFLOW_META_FILE = path.join(WORKFLOW_DIR, 'workflows.json');

// 确保工作流目录存在
if (!fs.existsSync(WORKFLOW_DIR)) {
    fs.mkdirSync(WORKFLOW_DIR, { recursive: true });
}

// 确保元数据文件存在
if (!fs.existsSync(WORKFLOW_META_FILE)) {
    fs.writeFileSync(WORKFLOW_META_FILE, JSON.stringify([], null, 2));
}

// 获取所有工作流
router.get('/', (req, res) => {
    try {
        const workflows = JSON.parse(fs.readFileSync(WORKFLOW_META_FILE, 'utf-8'));
        res.json(workflows);
    } catch (error) {
        console.error('获取工作流列表失败:', error);
        res.status(500).json({ error: '获取工作流列表失败' });
    }
});

// 根据分类获取工作流
router.get('/category/:category', (req, res) => {
    try {
        const { category } = req.params;
        const workflows = JSON.parse(fs.readFileSync(WORKFLOW_META_FILE, 'utf-8'));
        const filtered = workflows.filter(w => w.category === category);
        res.json(filtered);
    } catch (error) {
        console.error('获取工作流失败:', error);
        res.status(500).json({ error: '获取工作流失败' });
    }
});

// 获取内置工作流
router.get('/builtin', (req, res) => {
    try {
        const workflows = JSON.parse(fs.readFileSync(WORKFLOW_META_FILE, 'utf-8'));
        // 应有定义的内置工作流标志（一般为 isBuiltin 或 type === 'builtin'）
        // 暂时返回所有工作流（后续可以根据需要筛选）
        const builtinWorkflows = workflows.filter(w => w.isBuiltin || w.category === 'builtin');
        // 如果没有应用过滤器，则返回所有
        res.json(builtinWorkflows.length > 0 ? builtinWorkflows : workflows);
    } catch (error) {
        console.error('内置工作流获取失败:', error);
        res.status(500).json({ error: '内置工作流获取失败' });
    }
});

// 获取单个工作流
router.get('/:id', (req, res) => {
    res.set('Content-Type', 'application/json; charset=utf-8');
    try {
        const { id } = req.params;
        
        // 首先尝试从数据库查询（新方式）
        try {
            const workflow = CustomWorkflowDAO.findById(id);
            if (workflow) {
                return res.json({ success: true, ...workflow, content: workflow.content });
            }
        } catch (err) {
            // 数据库查询失败，继续查询文件系统
        }

        // 再从文件系统查询（旧方式，兼容）
        const WORKFLOW_DIR = path.join(__dirname, '../../comfyui_workflows');
        const WORKFLOW_META_FILE = path.join(WORKFLOW_DIR, 'workflows.json');
        
        if (!fs.existsSync(WORKFLOW_META_FILE)) {
            return res.status(404).json({ error: '工作流不存在' });
        }
        
        const workflows = JSON.parse(fs.readFileSync(WORKFLOW_META_FILE, 'utf-8'));
        const workflow = workflows.find(w => w.id === id);
        
        if (!workflow) {
            return res.status(404).json({ error: '工作流不存在' });
        }

        // 读取工作流文件内容
        const filePath = path.join(WORKFLOW_DIR, workflow.filename);
        if (fs.existsSync(filePath)) {
            const content = fs.readFileSync(filePath, 'utf-8');
            res.json({ ...workflow, content });
        } else {
            res.status(404).json({ error: '工作流文件不存在' });
        }
    } catch (error) {
        console.error('获取工作流失败:', error);
        res.status(500).json({ error: '获取工作流失败' });
    }
});

// 创建新工作流
router.post('/', (req, res) => {
    try {
        const { name, category, description, content } = req.body;

        if (!name || !category || !content) {
            return res.status(400).json({ error: '缺少必要参数' });
        }

        // 验证 JSON 格式
        try {
            JSON.parse(content);
        } catch (e) {
            return res.status(400).json({ error: 'JSON 格式错误' });
        }

        // 读取现有工作流列表
        const workflows = JSON.parse(fs.readFileSync(WORKFLOW_META_FILE, 'utf-8'));

        // 生成新ID
        const id = Date.now().toString(36) + Math.random().toString(36).substr(2);
        const filename = `${category}_${id}.json`;

        // 创建工作流元数据
        const newWorkflow = {
            id,
            name,
            category,
            description: description || '',
            filename,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        // 保存工作流文件
        const filePath = path.join(WORKFLOW_DIR, filename);
        fs.writeFileSync(filePath, content);

        // 更新元数据文件
        workflows.push(newWorkflow);
        fs.writeFileSync(WORKFLOW_META_FILE, JSON.stringify(workflows, null, 2));

        res.json({ success: true, workflow: newWorkflow });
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

        // 首先尝试从数据库更新（新方式）
        try {
            const existing = CustomWorkflowDAO.findById(id);
            if (existing) {
                // 处理 content 可能是字符串或对象
                let parsedContent = content;
                if (typeof content === 'string') {
                    try {
                        parsedContent = JSON.parse(content);
                    } catch (e) {
                        parsedContent = content;
                    }
                }
                
                const updated = CustomWorkflowDAO.update(id, {
                    name: name || existing.name,
                    description: description !== undefined ? description : existing.description,
                    category: existing.category,
                    apiType: existing.apiType,
                    content: parsedContent,
                    nodeCount: parsedContent ? Object.keys(parsedContent).length : existing.nodeCount,
                    version: existing.version,
                    tags: existing.tags,
                    author: existing.author,
                    scenarioType: scenarioType || existing.scenarioType,
                    nodeMapping: nodeMapping || existing.nodeMapping,
                    mappedParams: mappedParams || existing.mappedParams
                });
                return res.json({ success: true, workflow: updated });
            }
        } catch (err) {
            console.error('数据库更新失败:', err.message);
            // 数据库更新失败，继续尝试文件系统
        }

        // 再从文件系统更新（旧方式，兼容）
        const WORKFLOW_DIR = path.join(__dirname, '../../comfyui_workflows');
        const WORKFLOW_META_FILE = path.join(WORKFLOW_DIR, 'workflows.json');
        
        if (!fs.existsSync(WORKFLOW_META_FILE)) {
            return res.status(404).json({ error: '工作流不存在' });
        }
        
        // 读取现有工作流列表
        const workflows = JSON.parse(fs.readFileSync(WORKFLOW_META_FILE, 'utf-8'));
        const index = workflows.findIndex(w => w.id === id);

        if (index === -1) {
            return res.status(404).json({ error: '工作流不存在' });
        }

        // 更新元数据
        if (name) workflows[index].name = name;
        if (description !== undefined) workflows[index].description = description;
        workflows[index].updatedAt = new Date().toISOString();

        // 更新工作流文件内容
        if (content) {
            try {
                const contentStr = typeof content === 'string' ? content : JSON.stringify(content);
                JSON.parse(contentStr);
                const filePath = path.join(WORKFLOW_DIR, workflows[index].filename);
                fs.writeFileSync(filePath, contentStr);
            } catch (e) {
                return res.status(400).json({ error: 'JSON 格式错误' });
            }
        }

        // 保存元数据
        fs.writeFileSync(WORKFLOW_META_FILE, JSON.stringify(workflows, null, 2));

        res.json({ success: true, workflow: workflows[index] });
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

        // 首先尝试从数据库删除（新方式）
        try {
            const deleted = CustomWorkflowDAO.delete(id);
            if (deleted) {
                return res.json({ success: true, message: '工作流已删除' });
            }
        } catch (err) {
            // 数据库删除失败，继续
        }
        
        // 如果直接ID删除失败，尝试通过名称查找
        try {
            const allWorkflows = CustomWorkflowDAO.findAll();
            const workflow = allWorkflows.find(w => w.name === id || w.id === id);
            if (workflow) {
                const deleted = CustomWorkflowDAO.delete(workflow.id);
                if (deleted) {
                    return res.json({ success: true, message: '工作流已删除' });
                }
            }
        } catch (err) {
            // 名称查找失败，继续尝试文件系统
        }

        // 再从文件系统删除（旧方式，兼容）
        const WORKFLOW_DIR = path.join(__dirname, '../../comfyui_workflows');
        const WORKFLOW_META_FILE = path.join(WORKFLOW_DIR, 'workflows.json');
        
        if (!fs.existsSync(WORKFLOW_META_FILE)) {
            return res.status(404).json({ error: '工作流不存在' });
        }
        
        // 读取现有工作流列表
        const workflows = JSON.parse(fs.readFileSync(WORKFLOW_META_FILE, 'utf-8'));
        const workflow = workflows.find(w => w.id === id || w.name === id);

        if (!workflow) {
            return res.status(404).json({ error: '工作流不存在' });
        }

        // 删除工作流文件
        const filePath = path.join(WORKFLOW_DIR, workflow.filename);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        // 更新元数据文件
        const updatedWorkflows = workflows.filter(w => w.id !== id && w.name !== id);
        fs.writeFileSync(WORKFLOW_META_FILE, JSON.stringify(updatedWorkflows, null, 2));

        res.json({ success: true, message: '工作流已删除' });
    } catch (error) {
        console.error('删除工作流失败:', error);
        res.status(500).json({ error: '删除工作流失败' });
    }
});

module.exports = router;
