const SceneDAO = require('../db/dao/SceneDAO');

class SceneManager {
  constructor() {
    // 初始化分镜头管理器
  }

  /**
   * 分析剧集内容并提取分镜头要素
   * @param {string} episodeContent - 剧集内容
   * @param {string} episodeId - 剧集ID
   * @returns {array} 分镜头列表
   */
  async extractScenes(episodeContent, episodeId) {
    try {
      // 模拟AI分镜头提取过程
      // 在实际实现中，这里会调用真实的AI API进行分析
      
      // 简单按句号分割内容作为分镜头
      const sentences = episodeContent.split('。').filter(s => s.trim().length > 0);
      const scenes = [];
      
      sentences.forEach((sentence, index) => {
        if (sentence.trim().length > 0) {
          scenes.push({
            sceneNumber: index + 1,
            title: `分镜头 ${index + 1}`,
            description: sentence.trim() + '。',
            prompt: `分镜头描述: ${sentence.trim()}`
          });
        }
      });
      
      // 保存中间产物
      await this.saveIntermediateProduct(null, episodeId, null, 'scene_extraction', 
        '分镜头提取结果', '剧集内容提取分镜头的结果', scenes, null, 'json');
      
      return scenes;
    } catch (error) {
      throw new Error(`Failed to extract scenes: ${error.message}`);
    }
  }

  /**
   * 创建分镜头
   * @param {string} episodeId - 所属剧集ID
   * @param {object} sceneData - 分镜头数据
   * @returns {object} 分镜头对象
   */
  async createScene(episodeId, sceneData) {
    try {
      const sceneObj = new Scene({
        episodeId,
        ...sceneData
      });
      
      const savedScene = await sceneObj.save();
      
      // 保存中间产物
      await this.saveIntermediateProduct(null, episodeId, savedScene._id, 'scene_creation', 
        `创建分镜头: ${sceneData.title}`, '分镜头创建完成', sceneData, null, 'json');
      
      return {
        id: savedScene._id.toString(),
        episodeId: savedScene.episodeId.toString(),
        sceneNumber: savedScene.sceneNumber,
        title: savedScene.title,
        description: savedScene.description,
        prompt: savedScene.prompt,
        firstFramePrompt: savedScene.firstFramePrompt,
        firstFrameImage: savedScene.firstFrameImage,
        videoPath: savedScene.videoPath,
        assets: savedScene.assets,
        createdAt: savedScene.createdAt,
        updatedAt: savedScene.updatedAt
      };
    } catch (error) {
      throw new Error(`Failed to create scene: ${error.message}`);
    }
  }

  /**
   * 生成分镜头提示词
   * @param {object} scene - 分镜头对象
   * @param {string} episodeId - 剧集ID
   * @returns {string} 提示词
   */
  async generateScenePrompt(scene, episodeId) {
    try {
      // 模拟AI提示词生成过程
      // 在实际实现中，这里会调用真实的AI API生成提示词
      
      // 基于分镜头描述生成提示词
      const prompt = `专业的动画场景，${scene.description}, 高质量，细节丰富`;
      
      // 保存中间产物
      await this.saveIntermediateProduct(null, episodeId, scene._id, 'prompt_generation', 
        `分镜头提示词生成`, '分镜头提示词生成完成', { prompt }, null, 'json');
      
      return prompt;
    } catch (error) {
      throw new Error(`Failed to generate scene prompt: ${error.message}`);
    }
  }

  /**
   * 匹配相关素材
   * @param {string} sceneId - 分镜头ID
   * @param {string} episodeId - 剧集ID
   * @returns {array} 匹配的素材列表
   */
  async matchAssets(sceneId, episodeId) {
    try {
      // 模拟素材匹配过程
      // 在实际实现中，这里会分析分镜头内容并匹配相关素材
      
      const scene = await Scene.findById(sceneId);
      if (!scene) {
        throw new Error('Scene not found');
      }
      
      // 模拟匹配的素材
      const matchedAssets = [
        { id: 'asset1', name: '相关角色', type: 'image' },
        { id: 'asset2', name: '场景背景', type: 'image' }
      ];
      
      // 更新分镜头的素材列表
      scene.assets = matchedAssets.map(asset => asset.id);
      await scene.save();
      
      // 保存中间产物
      await this.saveIntermediateProduct(null, episodeId, sceneId, 'asset_matching', 
        `分镜头素材匹配`, '分镜头所需素材匹配完成', matchedAssets, null, 'json');
      
      return matchedAssets;
    } catch (error) {
      throw new Error(`Failed to match assets: ${error.message}`);
    }
  }

  /**
   * 生成第一帧画面提示词
   * @param {object} scene - 分镜头对象
   * @param {string} episodeId - 剧集ID
   * @returns {string} 第一帧提示词
   */
  async generateFirstFramePrompt(scene, episodeId) {
    try {
      // 模拟AI第一帧提示词生成过程
      // 在实际实现中，这里会调用真实的AI API生成提示词
      
      const firstFramePrompt = `第一帧画面: ${scene.description}, 远景视角, 电影质感`;
      
      // 保存中间产物
      await this.saveIntermediateProduct(null, episodeId, scene._id, 'prompt_generation', 
        `第一帧提示词生成`, '第一帧画面提示词生成完成', { firstFramePrompt }, null, 'json');
      
      return firstFramePrompt;
    } catch (error) {
      throw new Error(`Failed to generate first frame prompt: ${error.message}`);
    }
  }

  /**
   * 生成完整分镜头描述
   * @param {object} scene - 分镜头对象
   * @param {string} episodeId - 剧集ID
   * @returns {string} 完整描述
   */
  async generateSceneDescription(scene, episodeId) {
    try {
      // 模拟AI完整描述生成过程
      // 在实际实现中，这里会调用真实的AI API生成描述
      
      const sceneDescription = `完整的分镜头描述: ${scene.description}, 包含详细的动作和表情描述`;
      
      // 保存中间产物
      await this.saveIntermediateProduct(null, episodeId, scene._id, 'scene_description', 
        `分镜头描述生成`, '完整分镜头描述生成完成', { sceneDescription }, null, 'json');
      
      return sceneDescription;
    } catch (error) {
      throw new Error(`Failed to generate scene description: ${error.message}`);
    }
  }

  /**
   * 基于提示词生成第一帧概念图
   * @param {string} prompt - 提示词
   * @param {string} episodeId - 剧集ID
   * @param {string} sceneId - 分镜头ID
   * @returns {string} 图片路径
   */
  async generateConceptImage(prompt, episodeId, sceneId) {
    try {
      // 模拟AI图像生成过程
      // 在实际实现中，这里会调用真实的AI图像生成API
      
      const timestamp = Date.now();
      const imagePath = `/generated/images/concept_${timestamp}.png`;
      
      // 保存中间产物
      await this.saveIntermediateProduct(null, episodeId, sceneId, 'concept_image', 
        `概念图生成`, '第一帧概念图生成完成', { prompt }, imagePath, 'image');
      
      return imagePath;
    } catch (error) {
      throw new Error(`Failed to generate concept image: ${error.message}`);
    }
  }

  /**
   * 生成分镜头视频
   * @param {object} scene - 分镜头对象
   * @param {string} episodeId - 剧集ID
   * @returns {string} 视频路径
   */
  async generateSceneVideo(scene, episodeId) {
    try {
      // 模拟AI视频生成过程
      // 在实际实现中，这里会调用真实的AI视频生成API
      
      const timestamp = Date.now();
      const videoPath = `/generated/videos/scene_${timestamp}.mp4`;
      
      // 更新分镜头的视频路径
      scene.videoPath = videoPath;
      await scene.save();
      
      // 保存中间产物
      await this.saveIntermediateProduct(null, episodeId, scene._id, 'scene_video', 
        `分镜头视频生成`, '分镜头视频生成完成', { videoPath }, videoPath, 'video');
      
      return videoPath;
    } catch (error) {
      throw new Error(`Failed to generate scene video: ${error.message}`);
    }
  }

  /**
   * 获取剧集的所有分镜头
   * @param {string} episodeId - 剧集ID
   * @returns {array} 分镜头列表
   */
  async getScenes(episodeId) {
    try {
      const scenes = await Scene.find({ episodeId }).sort({ sceneNumber: 1 });
      
      return scenes.map(scene => ({
        id: scene._id.toString(),
        episodeId: scene.episodeId.toString(),
        sceneNumber: scene.sceneNumber,
        title: scene.title,
        description: scene.description,
        prompt: scene.prompt,
        firstFramePrompt: scene.firstFramePrompt,
        firstFrameImage: scene.firstFrameImage,
        videoPath: scene.videoPath,
        assets: scene.assets,
        createdAt: scene.createdAt,
        updatedAt: scene.updatedAt
      }));
    } catch (error) {
      throw new Error(`Failed to get scenes: ${error.message}`);
    }
  }
  
  /**
   * 保存中间产物
   * @param {string} novelId - 小说ID
   * @param {string} episodeId - 剧集ID（可选）
   * @param {string} sceneId - 分镜头ID（可选）
   * @param {string} type - 中间产物类型
   * @param {string} name - 中间产物名称
   * @param {string} description - 中间产物描述
   * @param {object} content - 中间产物内容
   * @param {string} filePath - 文件路径（可选）
   * @param {string} fileType - 文件类型（可选）
   * @returns {object} 中间产物对象
   */
  async saveIntermediateProduct(novelId, episodeId, sceneId, type, name, description, content, filePath = null, fileType = null) {
    try {
      const product = new IntermediateProduct({
        novelId,
        episodeId,
        sceneId,
        type,
        name,
        description,
        content,
        filePath,
        fileType
      });
      
      const savedProduct = await product.save();
      return savedProduct;
    } catch (error) {
      throw new Error(`Failed to save intermediate product: ${error.message}`);
    }
  }
  
  /**
   * 获取中间产物
   * @param {string} novelId - 小说ID
   * @param {string} type - 中间产物类型（可选）
   * @returns {array} 中间产物列表
   */
  async getIntermediateProducts(novelId, type = null) {
    try {
      let query = { novelId };
      if (type) {
        query.type = type;
      }
      
      const products = await IntermediateProduct.find(query).sort({ createdAt: -1 });
      return products;
    } catch (error) {
      throw new Error(`Failed to get intermediate products: ${error.message}`);
    }
  }

  // ==================== 镜头级资产选择功能 ====================
  
  /**
   * 设置镜头选择的角色
   * @param {string} sceneId - 镜头ID
   * @param {string} characterId - 角色ID
   * @returns {Object} 更新后的镜头
   */
  async setSceneCharacter(sceneId, characterId) {
    try {
      return SceneDAO.update(sceneId, {
        selected_character_id: characterId
      });
    } catch (error) {
      throw new Error(`Failed to set scene character: ${error.message}`);
    }
  }
  
  /**
   * 设置镜头选择的服装
   * @param {string} sceneId - 镜头ID
   * @param {string} costumeId - 服装ID
   * @returns {Object} 更新后的镜头
   */
  async setSceneCostume(sceneId, costumeId) {
    try {
      return SceneDAO.update(sceneId, {
        selected_costume_id: costumeId
      });
    } catch (error) {
      throw new Error(`Failed to set scene costume: ${error.message}`);
    }
  }
  
  /**
   * 设置镜头选择的场景
   * @param {string} sceneId - 镜头ID
   * @param {string} sceneAssetId - 场景资产ID
   * @returns {Object} 更新后的镜头
   */
  async setSceneLocation(sceneId, sceneAssetId) {
    try {
      return SceneDAO.update(sceneId, {
        selected_scene_id: sceneAssetId
      });
    } catch (error) {
      throw new Error(`Failed to set scene location: ${error.message}`);
    }
  }
  
  /**
   * 设置镜头的原始文本和台词
   * @param {string} sceneId - 镜头ID
   * @param {string} originalText - 原小说文本
   * @param {string} dialogueText - 台词
   * @returns {Object} 更新后的镜头
   */
  async setSceneText(sceneId, originalText, dialogueText) {
    try {
      return SceneDAO.update(sceneId, {
        original_text: originalText,
        dialogue_text: dialogueText
      });
    } catch (error) {
      throw new Error(`Failed to set scene text: ${error.message}`);
    }
  }
  
  /**
   * 设置镜头的情感和画面提示词
   * @param {string} sceneId - 镜头ID
   * @param {string} emotionPrompt - 情感描述提示词
   * @param {string} visualPrompt - 画面提示词
   * @returns {Object} 更新后的镜头
   */
  async setScenePrompts(sceneId, emotionPrompt, visualPrompt) {
    try {
      return SceneDAO.update(sceneId, {
        emotion_prompt: emotionPrompt,
        visual_prompt: visualPrompt
      });
    } catch (error) {
      throw new Error(`Failed to set scene prompts: ${error.message}`);
    }
  }
  
  /**
   * 设置镜头的角色表情和动作
   * @param {string} sceneId - 镜头ID
   * @param {string} expression - 表情
   * @param {string} action - 动作
   * @returns {Object} 更新后的镜头
   */
  async setCharacterAction(sceneId, expression, action) {
    try {
      return SceneDAO.update(sceneId, {
        character_expression: expression,
        character_action: action
      });
    } catch (error) {
      throw new Error(`Failed to set character action: ${error.message}`);
    }
  }
  
  /**
   * 设置镜头的场景物品和光线风格
   * @param {string} sceneId - 镜头ID
   * @param {Array} sceneObjects - 场景物品列表
   * @param {string} lightingStyle - 光线风格
   * @returns {Object} 更新后的镜头
   */
  async setSceneDetails(sceneId, sceneObjects, lightingStyle) {
    try {
      return SceneDAO.update(sceneId, {
        scene_objects: JSON.stringify(sceneObjects),
        lighting_style: lightingStyle
      });
    } catch (error) {
      throw new Error(`Failed to set scene details: ${error.message}`);
    }
  }
  
  /**
   * 设置镜头生成的媒体文件路径
   * @param {string} sceneId - 镜头ID
   * @param {Object} mediaPaths - 媒体文件路径对象
   * @returns {Object} 更新后的镜头
   */
  async setSceneMedia(sceneId, mediaPaths) {
    try {
      const updates = {};
      if (mediaPaths.firstFrameImage) updates.first_frame_image = mediaPaths.firstFrameImage;
      if (mediaPaths.videoClip) updates.video_clip_path = mediaPaths.videoClip;
      if (mediaPaths.voiceAudio) updates.voice_audio_path = mediaPaths.voiceAudio;
      if (mediaPaths.composedVideo) updates.composed_video_path = mediaPaths.composedVideo;
      
      return SceneDAO.update(sceneId, updates);
    } catch (error) {
      throw new Error(`Failed to set scene media: ${error.message}`);
    }
  }
  
  /**
   * 获取镜头的完整资产配置
   * @param {string} sceneId - 镜头ID
   * @returns {Object} 资产配置信息
   */
  async getSceneAssetConfig(sceneId) {
    try {
      const scene = SceneDAO.findById(sceneId);
      if (!scene) {
        throw new Error('Scene not found');
      }
      
      return {
        characterId: scene.selected_character_id,
        costumeId: scene.selected_costume_id,
        sceneId: scene.selected_scene_id,
        originalText: scene.original_text,
        dialogueText: scene.dialogue_text,
        emotionPrompt: scene.emotion_prompt,
        visualPrompt: scene.visual_prompt,
        expression: scene.character_expression,
        action: scene.character_action,
        sceneObjects: scene.scene_objects ? JSON.parse(scene.scene_objects) : [],
        lightingStyle: scene.lighting_style,
        media: {
          firstFrameImage: scene.first_frame_image,
          videoClip: scene.video_clip_path,
          voiceAudio: scene.voice_audio_path,
          composedVideo: scene.composed_video_path
        }
      };
    } catch (error) {
      throw new Error(`Failed to get scene asset config: ${error.message}`);
    }
  }
}

module.exports = SceneManager;