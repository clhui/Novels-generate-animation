/**
 * API 路由汇总
 */
const { Router } = require('express');
const projectRoutes = require('./projects');
const assetRoutes = require('./assets');
const pipelineRoutes = require('./pipeline');
const apiConfigRoutes = require('./api-configs');
const videoRoutes = require('./video');
const taskRoutes = require('./tasks');
const workflowRoutes = require('./workflows');
const workflowPresetRoutes = require('./workflow-presets');
const settingsRoutes = require('./settings');
const scenarioRulesRoutes = require('./scenario-rules');
const paramRegistryRoutes = require('./param-registry');
const cameraPositionsRoutes = require('./camera-positions');
const generationLogRoutes = require('./generation-logs');
const comfyuiRoutes = require('./comfyui');
const sceneAssetsRoutes = require('./scene-assets');
const strategyRoutes = require('./strategy');
const systemPromptsRoutes = require('./system-prompts');
const promptPreviewRoutes = require('./promptPreview');
const voiceReferencesRoutes = require('./voice-references');

const router = Router();

router.get('/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

router.use('/projects', projectRoutes);
router.use('/assets', assetRoutes);
router.use('/pipeline', pipelineRoutes);
router.use('/api-configs', apiConfigRoutes);
router.use('/video', videoRoutes);
router.use('/tasks', taskRoutes);
router.use('/workflows', workflowRoutes);
router.use('/workflow-presets', workflowPresetRoutes);
router.use('/settings', settingsRoutes);
router.use('/scenario-rules', scenarioRulesRoutes.router);
router.use('/param-registry', paramRegistryRoutes.router);
router.use('/camera-positions', cameraPositionsRoutes);
router.use('/generation-logs', generationLogRoutes);
router.use('/comfyui', comfyuiRoutes);
router.use('/scene-assets', sceneAssetsRoutes);
router.use('/strategy', strategyRoutes);
router.use('/system-prompts', systemPromptsRoutes);
router.use('/prompt-preview', promptPreviewRoutes);
router.use('/voice-references', voiceReferencesRoutes);

module.exports = router;
