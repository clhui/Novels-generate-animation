const express = require('express');
const router = express.Router();
const novelController = require('../controllers/novelController');

// ==================== 项目管理 ====================

// 获取所有项目列表
router.get('/', novelController.getAllNovels);

// 创建项目
router.post('/', novelController.createNovel);

// ==================== 内容管理 ====================

// AI润色内容 (必须在 /:id 之前)
router.post('/polish', novelController.polishContent);

// 获取AI建议 (必须在 /:id 之前)
router.post('/suggestions', novelController.getSuggestions);

// ==================== 单个项目操作 ====================

// 获取项目详情
router.get('/:id', novelController.getNovel);

// 更新项目内容
router.put('/:id', (req, res, next) => {
  console.log(`📥 PUT /api/novels/${req.params.id}`);
  console.log('请求体字段:', Object.keys(req.body));
  next();
}, novelController.updateNovel);

// 删除项目
router.delete('/:id', novelController.deleteNovel);

// 更新项目步骤
router.put('/:id/step', novelController.updateStep);

// ==================== 小说改编 ====================

// AI改编小说内容（第一步）
router.post('/:id/adapt-script', novelController.adaptNovelScript);

// 保存已有的改编结果（不调用AI）
router.post('/:id/save-adapted-script', novelController.saveAdaptedScript);

// ==================== 分析管理 ====================

// 执行AI分析
router.post('/:id/analyze', novelController.analyzeNovel);

// 获取分析结果
router.get('/:id/analysis', novelController.getAnalysis);

// 更新分析结果
router.put('/:id/analysis', novelController.updateAnalysis);

// ==================== 角色设计 ====================

// 生成角色形象图
router.post('/:id/characters/generate', novelController.generateCharacterImage);

// 保存角色数据
router.put('/:id/characters', novelController.saveCharacterData);

// 获取角色列表
router.get('/:id/characters', novelController.getCharacters);

// ==================== 地点管理 ====================

// 执行地点提取与管理
router.post('/:id/scenes/design', novelController.designScene);

// 获取场景信息和提示词
router.get('/:id/scenes/prompts', novelController.getScenePrompts);

// 更新场景提示词
router.put('/:id/scenes/prompts', novelController.updateScenePrompts);

// ==================== 分镜头设计 ====================

// 保存分镜头数据
router.post('/:id/storyboards', novelController.saveStoryboard);

// 获取分镜头数据
router.get('/:id/storyboards', novelController.getStoryboards);

module.exports = router;