const EpisodeDAO = require('../db/dao/EpisodeDAO');

class EpisodeManager {
  constructor() {
    // 初始化剧集管理器
  }

  /**
   * 使用AI模型智能分割剧集
   * @param {string} novelContent - 小说内容
   * @param {number} episodeCount - 期望的剧集数量
   * @param {string} novelId - 小说ID
   * @returns {array} 分割后的剧集列表
   */
  async splitEpisodes(novelContent, episodeCount = null, novelId) {
    try {
      // 模拟AI剧集分割过程
      // 在实际实现中，这里会调用真实的AI API进行分析
      
      // 如果没有指定剧集数量，根据内容长度自动确定
      if (!episodeCount) {
        const wordCount = novelContent.split(' ').length;
        episodeCount = Math.max(1, Math.min(10, Math.floor(wordCount / 500)));
      }
      
      // 简单按段落分割内容
      const paragraphs = novelContent.split('\n\n').filter(p => p.trim().length > 0);
      const episodes = [];
      
      // 计算每个剧集应包含的段落数
      const paragraphsPerEpisode = Math.ceil(paragraphs.length / episodeCount);
      
      for (let i = 0; i < episodeCount; i++) {
        const startIdx = i * paragraphsPerEpisode;
        const endIdx = Math.min(startIdx + paragraphsPerEpisode, paragraphs.length);
        
        if (startIdx < paragraphs.length) {
          const episodeContent = paragraphs.slice(startIdx, endIdx).join('\n\n');
          
          episodes.push({
            title: `剧集 ${i + 1}`,
            content: episodeContent,
            episodeNumber: i + 1
          });
        }
      }
      
      // 保存中间产物
      await this.saveIntermediateProduct(novelId, null, null, 'episode_split', 
        '剧集分割结果', '小说内容分割为剧集的结果', episodes, null, 'json');
      
      return episodes;
    } catch (error) {
      throw new Error(`Failed to split episodes: ${error.message}`);
    }
  }

  /**
   * 创建剧集
   * @param {string} novelId - 小说ID
   * @param {string} title - 剧集标题
   * @param {string} content - 剧集内容
   * @param {number} episodeNumber - 剧集编号
   * @returns {object} 剧集对象
   */
  async createEpisode(novelId, title, content, episodeNumber) {
    try {
      const episode = new Episode({
        novelId,
        title,
        content,
        episodeNumber,
        assets: [],
        scenes: []
      });
      
      const savedEpisode = await episode.save();
      
      // 保存中间产物
      await this.saveIntermediateProduct(novelId, savedEpisode._id, null, 'episode_split', 
        `创建剧集: ${title}`, '剧集创建完成', { title, content, episodeNumber }, null, 'json');
      
      return {
        id: savedEpisode._id.toString(),
        novelId: savedEpisode.novelId.toString(),
        title: savedEpisode.title,
        content: savedEpisode.content,
        episodeNumber: savedEpisode.episodeNumber,
        assets: savedEpisode.assets,
        scenes: savedEpisode.scenes,
        createdAt: savedEpisode.createdAt,
        updatedAt: savedEpisode.updatedAt
      };
    } catch (error) {
      throw new Error(`Failed to create episode: ${error.message}`);
    }
  }

  /**
   * 获取剧集信息
   * @param {string} episodeId - 剧集ID
   * @returns {object} 剧集对象
   */
  async getEpisode(episodeId) {
    try {
      const episode = await Episode.findById(episodeId).populate('assets scenes');
      
      if (!episode) {
        throw new Error('Episode not found');
      }
      
      return {
        id: episode._id.toString(),
        novelId: episode.novelId.toString(),
        title: episode.title,
        content: episode.content,
        episodeNumber: episode.episodeNumber,
        assets: episode.assets,
        scenes: episode.scenes,
        createdAt: episode.createdAt,
        updatedAt: episode.updatedAt
      };
    } catch (error) {
      throw new Error(`Failed to get episode: ${error.message}`);
    }
  }

  /**
   * 更新剧集信息
   * @param {string} episodeId - 剧集ID
   * @param {object} updates - 更新内容
   * @returns {object} 更新后的剧集对象
   */
  async updateEpisode(episodeId, updates) {
    try {
      const episode = await Episode.findByIdAndUpdate(
        episodeId, 
        { $set: updates }, 
        { new: true }
      ).populate('assets scenes');
      
      if (!episode) {
        throw new Error('Episode not found');
      }
      
      return {
        id: episode._id.toString(),
        novelId: episode.novelId.toString(),
        title: episode.title,
        content: episode.content,
        episodeNumber: episode.episodeNumber,
        assets: episode.assets,
        scenes: episode.scenes,
        createdAt: episode.createdAt,
        updatedAt: episode.updatedAt
      };
    } catch (error) {
      throw new Error(`Failed to update episode: ${error.message}`);
    }
  }

  /**
   * 识别并关联剧集所需素材
   * @param {string} episodeId - 剧集ID
   * @param {string} novelId - 小说ID
   * @returns {array} 关联的素材列表
   */
  async linkRequiredAssets(episodeId, novelId) {
    try {
      // 模拟素材识别和关联过程
      // 在实际实现中，这里会分析剧集内容并关联相关素材
      
      const episode = await Episode.findById(episodeId);
      if (!episode) {
        throw new Error('Episode not found');
      }
      
      // 模拟关联的素材
      const linkedAssets = [
        { id: 'asset1', name: '主角A角色设定', type: 'image' },
        { id: 'asset2', name: '龙王庙场景', type: 'image' },
        { id: 'asset3', name: '背景音乐', type: 'audio' }
      ];
      
      // 更新剧集的素材列表
      episode.assets = linkedAssets.map(asset => asset.id);
      await episode.save();
      
      // 保存中间产物
      await this.saveIntermediateProduct(novelId, episodeId, null, 'asset_linking', 
        `剧集素材关联: ${episode.title}`, '剧集所需素材关联完成', linkedAssets, null, 'json');
      
      return linkedAssets;
    } catch (error) {
      throw new Error(`Failed to link required assets: ${error.message}`);
    }
  }

  /**
   * 获取剧集列表
   * @param {string} novelId - 小说ID
   * @returns {array} 剧集列表
   */
  async getEpisodes(novelId) {
    try {
      const episodes = await Episode.find({ novelId }).sort({ episodeNumber: 1 });
      
      return episodes.map(episode => ({
        id: episode._id.toString(),
        novelId: episode.novelId.toString(),
        title: episode.title,
        content: episode.content,
        episodeNumber: episode.episodeNumber,
        assets: episode.assets,
        scenes: episode.scenes,
        createdAt: episode.createdAt,
        updatedAt: episode.updatedAt
      }));
    } catch (error) {
      throw new Error(`Failed to get episodes: ${error.message}`);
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

  // ==================== 剧集级资产选择功能 ====================
  
  /**
   * 设置剧集的主要角色
   * @param {string} episodeId - 剧集ID
   * @param {Array} characterIds - 角色ID列表
   * @returns {Object} 更新后的剧集
   */
  async setMainCharacters(episodeId, characterIds) {
    try {
      return EpisodeDAO.update(episodeId, {
        main_characters: JSON.stringify(characterIds)
      });
    } catch (error) {
      throw new Error(`Failed to set main characters: ${error.message}`);
    }
  }
  
  /**
   * 设置剧集的主要场景
   * @param {string} episodeId - 剧集ID
   * @param {Array} sceneIds - 场景ID列表
   * @returns {Object} 更新后的剧集
   */
  async setMainScenes(episodeId, sceneIds) {
    try {
      return EpisodeDAO.update(episodeId, {
        main_scenes: JSON.stringify(sceneIds)
      });
    } catch (error) {
      throw new Error(`Failed to set main scenes: ${error.message}`);
    }
  }
  
  /**
   * 设置剧集的主要服装
   * @param {string} episodeId - 剧集ID
   * @param {Array} costumeIds - 服装ID列表
   * @returns {Object} 更新后的剧集
   */
  async setMainCostumes(episodeId, costumeIds) {
    try {
      return EpisodeDAO.update(episodeId, {
        main_costumes: JSON.stringify(costumeIds)
      });
    } catch (error) {
      throw new Error(`Failed to set main costumes: ${error.message}`);
    }
  }
  
  /**
   * 设置剧集结尾的伏笔
   * @param {string} episodeId - 剧集ID
   * @param {string} cliffhanger - 伏笔描述
   * @returns {Object} 更新后的剧集
   */
  async setCliffhanger(episodeId, cliffhanger) {
    try {
      return EpisodeDAO.update(episodeId, { cliffhanger });
    } catch (error) {
      throw new Error(`Failed to set cliffhanger: ${error.message}`);
    }
  }
  
  /**
   * 获取剧集的所有资产选择
   * @param {string} episodeId - 剧集ID
   * @returns {Object} 资产选择信息
   */
  async getEpisodeAssetSelections(episodeId) {
    try {
      const episode = EpisodeDAO.findById(episodeId);
      if (!episode) {
        throw new Error('Episode not found');
      }
      
      return {
        main_characters: episode.main_characters ? JSON.parse(episode.main_characters) : [],
        main_scenes: episode.main_scenes ? JSON.parse(episode.main_scenes) : [],
        main_costumes: episode.main_costumes ? JSON.parse(episode.main_costumes) : [],
        cliffhanger: episode.cliffhanger || null
      };
    } catch (error) {
      throw new Error(`Failed to get episode asset selections: ${error.message}`);
    }
  }
}

module.exports = EpisodeManager;