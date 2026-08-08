const { Router } = require('express');
const projectController = require('../controllers/project.controller');
const assetController = require('../controllers/asset.controller');
const pipelineController = require('../controllers/pipeline.controller');
const adapterController = require('../controllers/adapter.controller');
const videoController = require('../controllers/video.controller');

const router = Router();

// ── 项目管理 ──────────────────────────────────────────
router.get('/projects', projectController.list);
router.post('/projects', projectController.create);
router.post('/projects/upload', require('../middleware/upload.middleware').single('file'), projectController.uploadFile);
router.get('/projects/:id', projectController.getById);
router.put('/projects/:id', projectController.update);
router.delete('/projects/:id', projectController.remove);

// ── 资产管理 ──────────────────────────────────────────
router.get('/projects/:id/assets', assetController.list);
router.post('/projects/:id/assets', assetController.create);
router.put('/projects/:id/assets/:assetId', assetController.update);
router.delete('/projects/:id/assets/:assetId', assetController.remove);
router.post('/projects/:id/assets/:assetId/regenerate', assetController.regenerate);
router.post('/projects/:id/assets/batch', assetController.batch);
router.get('/projects/:id/assets/search', assetController.search);

// ── 流水线 ──────────────────────────────────────────
router.get('/projects/:id/pipeline', pipelineController.getStatus);
router.post('/projects/:id/pipeline/step', pipelineController.executeStep);
router.post('/projects/:id/pipeline/reset', pipelineController.resetFromStep);

// ── AI 适配器管理 ──────────────────────────────────────────
router.get('/api-configs', adapterController.listConfigs);
router.post('/api-configs', adapterController.createConfig);
router.put('/api-configs/:configId', adapterController.updateConfig);
router.delete('/api-configs/:configId', adapterController.removeConfig);
router.post('/adapters/test', adapterController.testConnection);
router.get('/adapters/:type/capabilities', adapterController.getCapabilities);
router.get('/adapters/coverage', adapterController.getCoverage);
router.post('/adapters/call-ai-service', adapterController.callAIService);

// ── 视频编辑 ──────────────────────────────────────────
router.post('/video/compose', videoController.compose);
router.post('/video/render', videoController.render);
router.get('/video/render/:taskId', videoController.renderStatus);

// ── 健康检查 ──────────────────────────────────────────
router.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

module.exports = router;
