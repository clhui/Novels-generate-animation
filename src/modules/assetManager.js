const Asset = require('../models/Asset');
const AssetCategory = require('../models/AssetCategory');
const IntermediateProduct = require('../models/IntermediateProduct');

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
}

module.exports = AssetManager;