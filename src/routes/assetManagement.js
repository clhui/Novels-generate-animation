const express = require('express');
const router = express.Router();
const AssetManager = require('../modules/assetManager');
const EpisodeManager = require('../modules/episodeManager');
const SceneManager = require('../modules/sceneManager');

const assetManager = new AssetManager();
const episodeManager = new EpisodeManager();
const sceneManager = new SceneManager();

// ==================== 服装管理 API ====================

/**
 * 创建服装
 * POST /api/asset-management/costumes
 */
router.post('/costumes', async (req, res) => {
  try {
    const { characterId, name, description, occasions, colorScheme, material, prompt, source } = req.body;
    
    if (!characterId || !name) {
      return res.status(400).json({ 
        success: false, 
        error: 'Character ID and name are required' 
      });
    }
    
    const costume = await assetManager.createCostume(characterId, {
      name,
      description,
      occasions,
      color_scheme: colorScheme,
      material,
      prompt,
      source: source || 'manual'
    });
    
    res.json({ success: true, data: costume });
  } catch (error) {
    console.error('Error creating costume:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 获取角色的所有服装
 * GET /api/asset-management/costumes/character/:characterId
 */
router.get('/costumes/character/:characterId', async (req, res) => {
  try {
    const { characterId } = req.params;
    const costumes = await assetManager.getCostumesByCharacter(characterId);
    res.json({ success: true, data: costumes });
  } catch (error) {
    console.error('Error getting costumes:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 更新服装
 * PUT /api/asset-management/costumes/:costumeId
 */
router.put('/costumes/:costumeId', async (req, res) => {
  try {
    const { costumeId } = req.params;
    const updates = req.body;
    
    // 转换字段名
    if (updates.colorScheme !== undefined) {
      updates.color_scheme = updates.colorScheme;
      delete updates.colorScheme;
    }
    if (updates.frontImage !== undefined) {
      updates.front_image = updates.frontImage;
      delete updates.frontImage;
    }
    if (updates.sideImage !== undefined) {
      updates.side_image = updates.sideImage;
      delete updates.sideImage;
    }
    if (updates.backImage !== undefined) {
      updates.back_image = updates.backImage;
      delete updates.backImage;
    }
    if (updates.detailImages !== undefined) {
      updates.detail_images = updates.detailImages;
      delete updates.detailImages;
    }
    
    const costume = await assetManager.updateCostume(costumeId, updates);
    
    if (!costume) {
      return res.status(404).json({ success: false, error: 'Costume not found' });
    }
    
    res.json({ success: true, data: costume });
  } catch (error) {
    console.error('Error updating costume:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 删除服装
 * DELETE /api/asset-management/costumes/:costumeId
 */
router.delete('/costumes/:costumeId', async (req, res) => {
  try {
    const { costumeId } = req.params;
    const success = await assetManager.deleteCostume(costumeId);
    
    if (!success) {
      return res.status(404).json({ success: false, error: 'Costume not found' });
    }
    
    res.json({ success: true, message: 'Costume deleted successfully' });
  } catch (error) {
    console.error('Error deleting costume:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== 角色肖像管理 API ====================

/**
 * 创建角色肖像
 * POST /api/asset-management/portraits
 */
router.post('/portraits', async (req, res) => {
  try {
    const { characterId, angle, expression, imagePath, promptUsed } = req.body;
    
    if (!characterId || !angle) {
      return res.status(400).json({ 
        success: false, 
        error: 'Character ID and angle are required' 
      });
    }
    
    const portrait = await assetManager.createPortrait(characterId, {
      angle,
      expression: expression || 'neutral',
      image_path: imagePath,
      prompt_used: promptUsed
    });
    
    res.json({ success: true, data: portrait });
  } catch (error) {
    console.error('Error creating portrait:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 获取角色的所有肖像
 * GET /api/asset-management/portraits/character/:characterId
 */
router.get('/portraits/character/:characterId', async (req, res) => {
  try {
    const { characterId } = req.params;
    const portraits = await assetManager.getPortraitsByCharacter(characterId);
    res.json({ success: true, data: portraits });
  } catch (error) {
    console.error('Error getting portraits:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 批量生成角色肖像
 * POST /api/asset-management/portraits/generate
 */
router.post('/portraits/generate', async (req, res) => {
  try {
    const { characterId, appearancePrompt, angles, expressions } = req.body;
    
    if (!characterId || !appearancePrompt) {
      return res.status(400).json({ 
        success: false, 
        error: 'Character ID and appearance prompt are required' 
      });
    }
    
    const portraits = await assetManager.generatePortraits(
      characterId, 
      appearancePrompt, 
      angles || ['front', 'profile', 'back'],
      expressions || ['neutral', 'happy']
    );
    
    res.json({ success: true, data: portraits });
  } catch (error) {
    console.error('Error generating portraits:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== 语音样例管理 API ====================

/**
 * 创建语音样例
 * POST /api/asset-management/voice-samples
 */
router.post('/voice-samples', async (req, res) => {
  try {
    const { characterId, sampleType, textContent, audioPath, voicePromptUsed } = req.body;
    
    if (!characterId) {
      return res.status(400).json({ 
        success: false, 
        error: 'Character ID is required' 
      });
    }
    
    const voiceSample = await assetManager.createVoiceSample(characterId, {
      sample_type: sampleType || 'characteristic',
      text_content: textContent,
      audio_path: audioPath,
      voice_prompt_used: voicePromptUsed
    });
    
    res.json({ success: true, data: voiceSample });
  } catch (error) {
    console.error('Error creating voice sample:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 获取角色的所有语音样例
 * GET /api/asset-management/voice-samples/character/:characterId
 */
router.get('/voice-samples/character/:characterId', async (req, res) => {
  try {
    const { characterId } = req.params;
    const voiceSamples = await assetManager.getVoiceSamplesByCharacter(characterId);
    res.json({ success: true, data: voiceSamples });
  } catch (error) {
    console.error('Error getting voice samples:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 批量生成语音样例
 * POST /api/asset-management/voice-samples/generate
 */
router.post('/voice-samples/generate', async (req, res) => {
  try {
    const { characterId, voicePrompt, sampleTypes } = req.body;
    
    if (!characterId || !voicePrompt) {
      return res.status(400).json({ 
        success: false, 
        error: 'Character ID and voice prompt are required' 
      });
    }
    
    const samples = await assetManager.generateVoiceSamples(
      characterId, 
      voicePrompt, 
      sampleTypes || ['greeting', 'characteristic']
    );
    
    res.json({ success: true, data: samples });
  } catch (error) {
    console.error('Error generating voice samples:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== 场景参考图管理 API ====================

/**
 * 创建场景参考图
 * POST /api/asset-management/scene-images
 */
router.post('/scene-images', async (req, res) => {
  try {
    const { sceneId, angle, description, imagePath, promptUsed } = req.body;
    
    if (!sceneId) {
      return res.status(400).json({ 
        success: false, 
        error: 'Scene ID is required' 
      });
    }
    
    const sceneImage = await assetManager.createSceneImage(sceneId, {
      angle,
      description,
      image_path: imagePath,
      prompt_used: promptUsed
    });
    
    res.json({ success: true, data: sceneImage });
  } catch (error) {
    console.error('Error creating scene image:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 获取场景的所有参考图
 * GET /api/asset-management/scene-images/scene/:sceneId
 */
router.get('/scene-images/scene/:sceneId', async (req, res) => {
  try {
    const { sceneId } = req.params;
    const sceneImages = await assetManager.getSceneImagesByScene(sceneId);
    res.json({ success: true, data: sceneImages });
  } catch (error) {
    console.error('Error getting scene images:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 批量生成场景参考图
 * POST /api/asset-management/scene-images/generate
 */
router.post('/scene-images/generate', async (req, res) => {
  try {
    const { sceneId, scenePrompt, angles } = req.body;
    
    if (!sceneId || !scenePrompt) {
      return res.status(400).json({ 
        success: false, 
        error: 'Scene ID and scene prompt are required' 
      });
    }
    
    const images = await assetManager.generateSceneImages(
      sceneId, 
      scenePrompt, 
      angles || ['front', 'side', 'top']
    );
    
    res.json({ success: true, data: images });
  } catch (error) {
    console.error('Error generating scene images:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== 剧集级资产选择 API ====================

/**
 * 设置剧集的主要角色
 * POST /api/asset-management/episodes/:episodeId/characters
 */
router.post('/episodes/:episodeId/characters', async (req, res) => {
  try {
    const { episodeId } = req.params;
    const { characterIds } = req.body;
    
    if (!Array.isArray(characterIds)) {
      return res.status(400).json({ 
        success: false, 
        error: 'Character IDs must be an array' 
      });
    }
    
    const episode = await episodeManager.setMainCharacters(episodeId, characterIds);
    res.json({ success: true, data: episode });
  } catch (error) {
    console.error('Error setting main characters:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 设置剧集的主要场景
 * POST /api/asset-management/episodes/:episodeId/scenes
 */
router.post('/episodes/:episodeId/scenes', async (req, res) => {
  try {
    const { episodeId } = req.params;
    const { sceneIds } = req.body;
    
    if (!Array.isArray(sceneIds)) {
      return res.status(400).json({ 
        success: false, 
        error: 'Scene IDs must be an array' 
      });
    }
    
    const episode = await episodeManager.setMainScenes(episodeId, sceneIds);
    res.json({ success: true, data: episode });
  } catch (error) {
    console.error('Error setting main scenes:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 设置剧集的主要服装
 * POST /api/asset-management/episodes/:episodeId/costumes
 */
router.post('/episodes/:episodeId/costumes', async (req, res) => {
  try {
    const { episodeId } = req.params;
    const { costumeIds } = req.body;
    
    if (!Array.isArray(costumeIds)) {
      return res.status(400).json({ 
        success: false, 
        error: 'Costume IDs must be an array' 
      });
    }
    
    const episode = await episodeManager.setMainCostumes(episodeId, costumeIds);
    res.json({ success: true, data: episode });
  } catch (error) {
    console.error('Error setting main costumes:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 设置剧集的伏笔
 * POST /api/asset-management/episodes/:episodeId/cliffhanger
 */
router.post('/episodes/:episodeId/cliffhanger', async (req, res) => {
  try {
    const { episodeId } = req.params;
    const { cliffhanger } = req.body;
    
    const episode = await episodeManager.setCliffhanger(episodeId, cliffhanger);
    res.json({ success: true, data: episode });
  } catch (error) {
    console.error('Error setting cliffhanger:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 获取剧集的资产选择
 * GET /api/asset-management/episodes/:episodeId/asset-selections
 */
router.get('/episodes/:episodeId/asset-selections', async (req, res) => {
  try {
    const { episodeId } = req.params;
    const selections = await episodeManager.getEpisodeAssetSelections(episodeId);
    res.json({ success: true, data: selections });
  } catch (error) {
    console.error('Error getting episode asset selections:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== 镜头级资产选择 API ====================

/**
 * 设置镜头的角色
 * POST /api/asset-management/scenes/:sceneId/character
 */
router.post('/scenes/:sceneId/character', async (req, res) => {
  try {
    const { sceneId } = req.params;
    const { characterId } = req.body;
    
    const scene = await sceneManager.setSceneCharacter(sceneId, characterId);
    res.json({ success: true, data: scene });
  } catch (error) {
    console.error('Error setting scene character:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 设置镜头的服装
 * POST /api/asset-management/scenes/:sceneId/costume
 */
router.post('/scenes/:sceneId/costume', async (req, res) => {
  try {
    const { sceneId } = req.params;
    const { costumeId } = req.body;
    
    const scene = await sceneManager.setSceneCostume(sceneId, costumeId);
    res.json({ success: true, data: scene });
  } catch (error) {
    console.error('Error setting scene costume:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 设置镜头的场景
 * POST /api/asset-management/scenes/:sceneId/location
 */
router.post('/scenes/:sceneId/location', async (req, res) => {
  try {
    const { sceneId } = req.params;
    const { sceneAssetId } = req.body;
    
    const scene = await sceneManager.setSceneLocation(sceneId, sceneAssetId);
    res.json({ success: true, data: scene });
  } catch (error) {
    console.error('Error setting scene location:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 设置镜头的文本和台词
 * POST /api/asset-management/scenes/:sceneId/text
 */
router.post('/scenes/:sceneId/text', async (req, res) => {
  try {
    const { sceneId } = req.params;
    const { originalText, dialogueText } = req.body;
    
    const scene = await sceneManager.setSceneText(sceneId, originalText, dialogueText);
    res.json({ success: true, data: scene });
  } catch (error) {
    console.error('Error setting scene text:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 设置镜头的提示词
 * POST /api/asset-management/scenes/:sceneId/prompts
 */
router.post('/scenes/:sceneId/prompts', async (req, res) => {
  try {
    const { sceneId } = req.params;
    const { emotionPrompt, visualPrompt } = req.body;
    
    const scene = await sceneManager.setScenePrompts(sceneId, emotionPrompt, visualPrompt);
    res.json({ success: true, data: scene });
  } catch (error) {
    console.error('Error setting scene prompts:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 设置镜头的角色动作
 * POST /api/asset-management/scenes/:sceneId/action
 */
router.post('/scenes/:sceneId/action', async (req, res) => {
  try {
    const { sceneId } = req.params;
    const { expression, action } = req.body;
    
    const scene = await sceneManager.setCharacterAction(sceneId, expression, action);
    res.json({ success: true, data: scene });
  } catch (error) {
    console.error('Error setting character action:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 设置镜头的场景细节
 * POST /api/asset-management/scenes/:sceneId/details
 */
router.post('/scenes/:sceneId/details', async (req, res) => {
  try {
    const { sceneId } = req.params;
    const { sceneObjects, lightingStyle } = req.body;
    
    const scene = await sceneManager.setSceneDetails(sceneId, sceneObjects || [], lightingStyle);
    res.json({ success: true, data: scene });
  } catch (error) {
    console.error('Error setting scene details:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 设置镜头的媒体文件
 * POST /api/asset-management/scenes/:sceneId/media
 */
router.post('/scenes/:sceneId/media', async (req, res) => {
  try {
    const { sceneId } = req.params;
    const mediaPaths = req.body;
    
    const scene = await sceneManager.setSceneMedia(sceneId, mediaPaths);
    res.json({ success: true, data: scene });
  } catch (error) {
    console.error('Error setting scene media:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 获取镜头的资产配置
 * GET /api/asset-management/scenes/:sceneId/asset-config
 */
router.get('/scenes/:sceneId/asset-config', async (req, res) => {
  try {
    const { sceneId } = req.params;
    const config = await sceneManager.getSceneAssetConfig(sceneId);
    res.json({ success: true, data: config });
  } catch (error) {
    console.error('Error getting scene asset config:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ====================  服装图像生成 API ====================

/**
 * 生成服装图像
 * POST /api/asset-management/costumes/generate
 */
router.post('/costumes/generate', async (req, res) => {
  try {
    const { costumeId, costumeName, costumePrompt, characterName } = req.body;
    
    if (!costumeId || !costumePrompt) {
      return res.status(400).json({ 
        success: false, 
        error: 'Costume ID and prompt are required' 
      });
    }
    
    console.log('🎨 开始生成服装图像:', { costumeId, costumeName, costumePrompt });
    
    // 调用 assetManager 生成服装图像
    const costumeImage = await assetManager.generateCostumeImage(
      costumeId,
      costumePrompt,
      costumeName,
      characterName
    );
    
    console.log('✅ 服装图像生成成功:', costumeImage);
    res.json({ success: true, data: costumeImage });
  } catch (error) {
    console.error('❌ 服装图像生成失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 获取服装的所有图像
 * GET /api/costumes/:costumeId/images
 */
router.get('/costumes/:costumeId/images', async (req, res) => {
  try {
    const { costumeId } = req.params;
    const images = await assetManager.getCostumeImages(costumeId);
    res.json({ success: true, data: images });
  } catch (error) {
    console.error('Error getting costume images:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 删除服装图像
 * DELETE /api/costumes/:costumeId/images/:imageId
 */
router.delete('/costumes/:costumeId/images/:imageId', async (req, res) => {
  try {
    const { costumeId, imageId } = req.params;
    await assetManager.deleteCostumeImage(costumeId, imageId);
    res.json({ success: true, message: 'Costume image deleted successfully' });
  } catch (error) {
    console.error('Error deleting costume image:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
