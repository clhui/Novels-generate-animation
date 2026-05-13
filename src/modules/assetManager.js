const { AssetDAO } = require('../db/dao');
const CostumeDAO = require('../db/dao/CostumeDAO');
const CharacterPortraitDAO = require('../db/dao/CharacterPortraitDAO');
const VoiceSampleDAO = require('../db/dao/VoiceSampleDAO');
const SceneImageDAO = require('../db/dao/SceneImageDAO');

class AssetManager {
  constructor() {
    // 初始化素材管理器
  }

  /**
   * 智能分析小说内容并提取素材要素
   * @param {string} novelContent - 小说内容
   * @param {string} novelId - 小说ID
   * @returns {object} 提取的素材要素
   */
  async extractAssets(novelContent, novelId) {
    try {
      // 模拟AI分析过程
      // 在实际实现中，这里会调用真实的AI API进行分析
      
      // 简单示例：基于关键词提取素材
      const prompts = [];
      const descriptions = [];
      const scenes = [];
      const music = [];
      
      // 角色相关提示词
      if (novelContent.includes('主角') || novelContent.includes('人物')) {
        prompts.push('主角A的角色设定');
        descriptions.push('主要角色的外观和性格特征');
      }
      
      // 场景相关
      if (novelContent.includes('庙') || novelContent.includes('场景')) {
        scenes.push('村后龙王庙门口');
      }
      
      // 音乐相关
      if (novelContent.includes('悲伤') || novelContent.includes('高兴')) {
        music.push('悲伤的背景音乐');
      }
      
      // 物品相关
      if (novelContent.includes('衣服') || novelContent.includes('衣物')) {
        descriptions.push('小明的秋天上衣');
      }
      
      const extractedAssets = {
        prompts,       // 素材提示词
        descriptions,  // 详细素材描述
        scenes,        // 场景描述
        music          // 音乐需求
      };
      
      // 保存中间产物
      await this.saveIntermediateProduct(novelId, null, null, 'asset_extraction', 
        '素材提取结果', '从小说内容中提取的素材要素', extractedAssets, null, 'json');
      
      return extractedAssets;
    } catch (error) {
      throw new Error(`Failed to extract assets: ${error.message}`);
    }
  }

  /**
   * 创建素材分类
   * @param {string} categoryName - 分类名称
   * @param {string} parentCategory - 父级分类（可选）
   * @returns {object} 分类对象
   */
  async createCategory(categoryName, parentCategory = null) {
    try {
      const category = new AssetCategory({
        name: categoryName,
        parent: parentCategory
      });
      
      const savedCategory = await category.save();
      
      return {
        id: savedCategory._id.toString(),
        name: savedCategory.name,
        parent: savedCategory.parent,
        createdAt: savedCategory.createdAt
      };
    } catch (error) {
      throw new Error(`Failed to create category: ${error.message}`);
    }
  }

  /**
   * 根据提示词调用AI生成媒体文件
   * @param {string} prompt - 提示词
   * @param {string} assetType - 素材类型（image/audio/video）
   * @param {string} novelId - 小说ID
   * @returns {string} 生成的媒体文件路径
   */
  async generateMedia(prompt, assetType, novelId) {
    try {
      // 模拟AI生成媒体文件过程
      // 在实际实现中，这里会调用真实的AI生成API
      
      // 生成模拟文件路径
      const timestamp = Date.now();
      let extension = '';
      
      switch (assetType) {
        case 'image':
          extension = '.png';
          break;
        case 'audio':
          extension = '.mp3';
          break;
        case 'video':
          extension = '.mp4';
          break;
        default:
          extension = '.bin';
      }
      
      const filePath = `/generated/${assetType}/${timestamp}${extension}`;
      
      // 创建素材记录
      const asset = new Asset({
        name: `Generated ${assetType} from prompt`,
        type: assetType,
        description: `Generated ${assetType} based on prompt: ${prompt}`,
        prompt: prompt,
        filePath: filePath
      });
      
      await asset.save();
      
      // 保存中间产物
      await this.saveIntermediateProduct(novelId, null, null, 'concept_image', 
        `生成的${assetType}`, `根据提示词生成的${assetType}`, { prompt, assetType }, filePath, assetType);
      
      return filePath;
    } catch (error) {
      throw new Error(`Failed to generate media: ${error.message}`);
    }
  }

  /**
   * 获取指定分类下的所有素材
   * @param {string} categoryId - 分类ID
   * @returns {array} 素材列表
   */
  async getAssetsByCategory(categoryId) {
    try {
      const assets = await Asset.find({ category: categoryId });
      
      return assets.map(asset => ({
        id: asset._id.toString(),
        name: asset.name,
        type: asset.type,
        description: asset.description,
        prompt: asset.prompt,
        filePath: asset.filePath,
        categoryId: asset.category ? asset.category.toString() : null,
        createdAt: asset.createdAt
      }));
    } catch (error) {
      throw new Error(`Failed to get assets by category: ${error.message}`);
    }
  }

  /**
   * 关联素材到剧集或分镜头
   * @param {string} assetId - 素材ID
   * @param {string} targetId - 目标ID（剧集或分镜头）
   * @param {string} targetType - 目标类型
   * @returns {boolean} 是否关联成功
   */
  async linkAsset(assetId, targetId, targetType) {
    try {
      // 在实际实现中，这里会更新相应的剧集或分镜头文档，
      // 将素材ID添加到其assets数组中
      
      // 模拟关联操作
      console.log(`Linked asset ${assetId} to ${targetType} ${targetId}`);
      
      return true;
    } catch (error) {
      throw new Error(`Failed to link asset: ${error.message}`);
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

  // ==================== 服装管理 ====================
  
  /**
   * 创建服装
   * @param {string} characterId - 角色ID
   * @param {Object} costumeData - 服装数据
   * @returns {Object} 创建的服装
   */
  async createCostume(characterId, costumeData) {
    try {
      return CostumeDAO.create({
        character_id: characterId,
        ...costumeData
      });
    } catch (error) {
      throw new Error(`Failed to create costume: ${error.message}`);
    }
  }
  
  /**
   * 获取角色的所有服装
   * @param {string} characterId - 角色ID
   * @returns {Array} 服装列表
   */
  async getCostumesByCharacter(characterId) {
    try {
      return CostumeDAO.findByCharacterId(characterId);
    } catch (error) {
      throw new Error(`Failed to get costumes: ${error.message}`);
    }
  }
  
  /**
   * 更新服装
   * @param {string} costumeId - 服装ID
   * @param {Object} updates - 更新数据
   * @returns {Object} 更新后的服装
   */
  async updateCostume(costumeId, updates) {
    try {
      return CostumeDAO.update(costumeId, updates);
    } catch (error) {
      throw new Error(`Failed to update costume: ${error.message}`);
    }
  }
  
  /**
   * 删除服装
   * @param {string} costumeId - 服装ID
   * @returns {boolean} 是否删除成功
   */
  async deleteCostume(costumeId) {
    try {
      return CostumeDAO.delete(costumeId);
    } catch (error) {
      throw new Error(`Failed to delete costume: ${error.message}`);
    }
  }

  // ==================== 角色肖像管理 ====================
  
  /**
   * 创建角色肖像
   * @param {string} characterId - 角色ID
   * @param {Object} portraitData - 肖像数据
   * @returns {Object} 创建的肖像
   */
  async createPortrait(characterId, portraitData) {
    try {
      return CharacterPortraitDAO.create({
        character_id: characterId,
        ...portraitData
      });
    } catch (error) {
      throw new Error(`Failed to create portrait: ${error.message}`);
    }
  }
  
  /**
   * 获取角色的所有肖像
   * @param {string} characterId - 角色ID
   * @returns {Array} 肖像列表
   */
  async getPortraitsByCharacter(characterId) {
    try {
      return CharacterPortraitDAO.findByCharacterId(characterId);
    } catch (error) {
      throw new Error(`Failed to get portraits: ${error.message}`);
    }
  }
  
  /**
   * 批量生成角色肖像（多角度、多表情）
   * @param {string} characterId - 角色ID
   * @param {string} appearancePrompt - 外貌提示词
   * @param {Array} angles - 角度列表 ['front', 'profile', 'back']
   * @param {Array} expressions - 表情列表 ['neutral', 'happy', 'sad', 'angry', 'surprised']
   * @returns {Array} 生成的肖像列表
   */
  async generatePortraits(characterId, appearancePrompt, angles = ['front', 'profile', 'back'], expressions = ['neutral', 'happy']) {
    try {
      const portraits = [];
      const AIService = require('../utils/aiService');
      
      for (const angle of angles) {
        for (const expression of expressions) {
          try {
            // 构建针对角度和表情的提示词
            const prompt = `${appearancePrompt}, ${angle} view, ${expression} expression, detailed character portrait, high quality, 2D animation style`;
            
            // 调用AI服务生成图片
            const imageBuffer = await AIService.generateImageFromPrompt(prompt, {
              size: '1024x1024',
              temperature: 0.7
            });
            
            // 保存图片到服务器
            const fs = require('fs');
            const path = require('path');
            const uploadDir = path.join(__dirname, '..', '..', 'public', 'uploads');
            
            // 确保目录存在
            if (!fs.existsSync(uploadDir)) {
              fs.mkdirSync(uploadDir, { recursive: true });
            }
            
            // 生成唯一的文件名
            const fileName = `portrait_${characterId}_${angle}_${expression}_${Date.now()}.png`;
            const filePath = path.join(uploadDir, fileName);
            
            // 保存图片
            fs.writeFileSync(filePath, imageBuffer);
            
            // 使用相对路径存储
            const imagePath = `/uploads/${fileName}`;
            
            const portrait = await this.createPortrait(characterId, {
              angle,
              expression,
              image_path: imagePath,
              prompt_used: `${appearancePrompt}, ${angle} view, ${expression} expression`
            });
            
            portraits.push(portrait);
          } catch (imageError) {
            console.error(`Failed to generate portrait for ${angle} ${expression}:`, imageError);
            
            // 即使生成失败也创建记录，但image_path为null
            const portrait = await this.createPortrait(characterId, {
              angle,
              expression,
              image_path: null,
              prompt_used: `${appearancePrompt}, ${angle} view, ${expression} expression`
            });
            
            portraits.push(portrait);
          }
        }
      }
      return portraits;
    } catch (error) {
      throw new Error(`Failed to generate portraits: ${error.message}`);
    }
  }

  // ==================== 语音样例管理 ====================
  
  /**
   * 创建语音样例
   * @param {string} characterId - 角色ID
   * @param {Object} voiceData - 语音数据
   * @returns {Object} 创建的语音样例
   */
  async createVoiceSample(characterId, voiceData) {
    try {
      return VoiceSampleDAO.create({
        character_id: characterId,
        ...voiceData
      });
    } catch (error) {
      throw new Error(`Failed to create voice sample: ${error.message}`);
    }
  }
  
  /**
   * 获取角色的所有语音样例
   * @param {string} characterId - 角色ID
   * @returns {Array} 语音样例列表
   */
  async getVoiceSamplesByCharacter(characterId) {
    try {
      return VoiceSampleDAO.findByCharacterId(characterId);
    } catch (error) {
      throw new Error(`Failed to get voice samples: ${error.message}`);
    }
  }
  
  /**
   * 批量生成角色语音样例
   * @param {string} characterId - 角色ID
   * @param {string} voicePrompt - 音色提示词
   * @param {Array} sampleTypes - 样例类型列表 ['greeting', 'laugh', 'cry', 'characteristic']
   * @returns {Array} 生成的语音样例列表
   */
  async generateVoiceSamples(characterId, voicePrompt, sampleTypes = ['greeting', 'characteristic']) {
    try {
      const samples = [];
      const sampleTexts = {
        greeting: '你好，很高兴见到你。',
        laugh: '哈哈哈哈！',
        cry: '呜呜呜...',
        characteristic: '这是我的特色台词。'
      };
      
      for (const type of sampleTypes) {
        try {
          // 获取要转换的文本
          const text = sampleTexts[type] || '这是语音样例。';
          
          // 调用AI服务生成语音
          const AIService = require('../utils/aiService');
          const audioBuffer = await AIService.generateAudioFromText(text, {
            voicePrompt: voicePrompt,
            sampleType: type
          });
          
          // 保存音频到服务器
          const fs = require('fs');
          const path = require('path');
          const uploadDir = path.join(__dirname, '..', '..', 'public', 'uploads');
          
          // 确保目录存在
          if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
          }
          
          // 生成唯一的文件名
          const fileName = `voice_${characterId}_${type}_${Date.now()}.wav`;
          const filePath = path.join(uploadDir, fileName);
          
          // 保存音频
          fs.writeFileSync(filePath, audioBuffer);
          
          // 使用相对路径存储
          const audioPath = `/uploads/${fileName}`;
          
          const sample = await this.createVoiceSample(characterId, {
            sample_type: type,
            text_content: text,
            audio_path: audioPath,
            voice_prompt_used: voicePrompt
          });
          
          samples.push(sample);
        } catch (audioError) {
          console.error(`Failed to generate voice sample for ${type}:`, audioError);
          
          // 即使生成失败也创建记录，但audio_path为null
          const sample = await this.createVoiceSample(characterId, {
            sample_type: type,
            text_content: sampleTexts[type] || '',
            audio_path: null,
            voice_prompt_used: voicePrompt
          });
          
          samples.push(sample);
        }
      }
      return samples;
    } catch (error) {
      throw new Error(`Failed to generate voice samples: ${error.message}`);
    }
  }

  // ==================== 场景参考图管理 ====================
  
  /**
   * 创建场景参考图
   * @param {string} sceneId - 场景ID
   * @param {Object} imageData - 参考图数据
   * @returns {Object} 创建的参考图
   */
  async createSceneImage(sceneId, imageData) {
    try {
      return SceneImageDAO.create({
        scene_id: sceneId,
        ...imageData
      });
    } catch (error) {
      throw new Error(`Failed to create scene image: ${error.message}`);
    }
  }
  
  /**
   * 获取场景的所有参考图
   * @param {string} sceneId - 场景ID
   * @returns {Array} 参考图列表
   */
  async getSceneImagesByScene(sceneId) {
    try {
      return SceneImageDAO.findBySceneId(sceneId);
    } catch (error) {
      throw new Error(`Failed to get scene images: ${error.message}`);
    }
  }
  
  /**
   * 批量生成场景参考图（多角度）
   * @param {string} sceneId - 场景ID
   * @param {string} scenePrompt - 场景整体提示词
   * @param {Array} angles - 角度列表 ['front', 'side', 'top', 'special']
   * @returns {Array} 生成的参考图列表
   */
  async generateSceneImages(sceneId, scenePrompt, angles = ['front', 'side', 'top']) {
    try {
      const images = [];
      for (const angle of angles) {
        // TODO: 调用ComfyUI生成图片
        const imagePath = null; // 生成后的图片路径
        const image = await this.createSceneImage(sceneId, {
          angle,
          description: `${angle} view of the scene`,
          image_path: imagePath,
          prompt_used: `${scenePrompt}, ${angle} view`
        });
        images.push(image);
      }
      return images;
    } catch (error) {
      throw new Error(`Failed to generate scene images: ${error.message}`);
    }
  }

  // ====================  服装图像生成 ====================

  /**
   * 生成服装图像
   * @param {string} costumeId - 服装ID
   * @param {string} costumePrompt - 服装提示词
   * @param {string} costumeName - 服装名称
   * @param {string} characterName - 角色名称
   * @returns {Object} 生成的服装图像记录
   */
  async generateCostumeImage(costumeId, costumePrompt, costumeName = '', characterName = '') {
    try {
      const AIService = require('../utils/aiService');
      const fs = require('fs');
      const path = require('path');
      
      console.log('🎨 AssetManager: 开始生成服装图像', { costumeId, costumePrompt });
      
      // 构建完整的提示词
      const fullPrompt = `${costumePrompt}, detailed costume design, high quality, 2D animation style, clothing reference sheet`;
      
      // 调用AI服务生成图片
      const imageBuffer = await AIService.generateImageFromPrompt(fullPrompt, {
        size: '1024x1024',
        temperature: 0.7
      });
      
      console.log('✅ AI服务生成图像成功');
      
      // 保存图片到服务器
      const uploadDir = path.join(__dirname, '..', '..', 'public', 'uploads', 'costumes');
      
      // 确保目录存在
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      
      // 生成唯一的文件名
      const timestamp = Date.now();
      const fileName = `costume_${costumeId}_${timestamp}.png`;
      const filePath = path.join(uploadDir, fileName);
      
      // 保存图片
      fs.writeFileSync(filePath, imageBuffer);
      console.log('💾 图片已保存到:', filePath);
      
      // 使用相对路径存储
      const imagePath = `/uploads/costumes/${fileName}`;
      
      // 保存到数据库（创建 costume_images 记录）
      const imageRecord = {
        id: `costume_img_${timestamp}`,
        costume_id: costumeId,
        image_path: imagePath,
        prompt: costumePrompt,
        created_at: new Date().toISOString()
      };
      
      // 这里假设有一个 costume_images 表，如果没有就直接返回
      const CostumeImageDAO = require('../dao/AssetDAO');
      try {
        // 尝试保存到数据库，如果表不存在就跳过
        await CostumeImageDAO.saveCostumeImage(imageRecord);
        console.log('✅ 图像记录已保存到数据库');
      } catch (dbError) {
        console.warn('⚠️ 无法保存到数据库，但图片已生成:', dbError.message);
      }
      
      return imageRecord;
    } catch (error) {
      console.error('❌ 生成服装图像失败:', error);
      throw new Error(`Failed to generate costume image: ${error.message}`);
    }
  }

  /**
   * 获取服装的所有图像
   * @param {string} costumeId - 服装ID
   * @returns {Array} 服装图像列表
   */
  async getCostumeImages(costumeId) {
    try {
      const CostumeImageDAO = require('../dao/AssetDAO');
      const images = await CostumeImageDAO.getCostumeImages(costumeId);
      return images || [];
    } catch (error) {
      console.warn('⚠️ 获取服装图像失败:', error.message);
      return [];
    }
  }

  /**
   * 删除服装图像
   * @param {string} costumeId - 服装ID
   * @param {string} imageId - 图像ID
   */
  async deleteCostumeImage(costumeId, imageId) {
    try {
      const fs = require('fs');
      const path = require('path');
      const CostumeImageDAO = require('../dao/AssetDAO');
      
      // 获取图像记录
      const image = await CostumeImageDAO.getCostumeImageById(imageId);
      
      if (image && image.image_path) {
        // 删除文件
        const filePath = path.join(__dirname, '..', '..', 'public', image.image_path);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
          console.log('🗑️ 已删除文件:', filePath);
        }
      }
      
      // 从数据库删除记录
      await CostumeImageDAO.deleteCostumeImage(imageId);
      console.log('✅ 服装图像已删除');
    } catch (error) {
      console.error('❌ 删除服装图像失败:', error);
      throw new Error(`Failed to delete costume image: ${error.message}`);
    }
  }
}

module.exports = AssetManager;