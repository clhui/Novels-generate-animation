const { NovelDAO, IntermediateProductDAO } = require('../db/dao');
const AIService = require('../utils/aiService');

class NovelContentManager {
  constructor() {
    // 初始化小说内容管理器
  }

  /**
   * 创建新的小说项目
   * @param {string} title - 小说标题
   * @param {string} content - 小说内容
   * @returns {object} 小说对象
   */
  async createNovel(title, content) {
    try {
      const novel = NovelDAO.create({
        title,
        content,
        status: 'draft',
        currentStep: 1
      });
      
      // 保存中间产物
      await this.saveIntermediateProduct(novel.id, null, null, 'novel_analysis', 
        `小说创建: ${title}`, '小说创建完成', { title, content }, null, 'json');
      
      return {
        id: novel.id,
        title: novel.title,
        content: novel.content,
        createdAt: novel.createdAt,
        updatedAt: novel.updatedAt
      };
    } catch (error) {
      throw new Error(`Failed to create novel: ${error.message}`);
    }
  }

  /**
   * 获取小说内容
   * @param {string} novelId - 小说ID
   * @returns {object} 小说对象
   */
  async getNovel(novelId) {
    try {
      const novel = NovelDAO.findById(novelId);
      if (!novel) {
        throw new Error('Novel not found');
      }
      
      return {
        id: novel.id,
        title: novel.title,
        content: novel.content,
        createdAt: novel.createdAt,
        updatedAt: novel.updatedAt
      };
    } catch (error) {
      throw new Error(`Failed to get novel: ${error.message}`);
    }
  }

  /**
   * 更新小说内容
   * @param {string} novelId - 小说ID
   * @param {string} content - 更新后的内容
   * @returns {object} 更新后的小说对象
   */
  async updateNovel(novelId, content) {
    try {
      const novel = NovelDAO.findById(novelId);
      if (!novel) {
        throw new Error('Novel not found');
      }
      
      const updatedNovel = NovelDAO.update(novelId, { content });
      
      // 保存中间产物
      await this.saveIntermediateProduct(novelId, null, null, 'novel_analysis', 
        `小说更新: ${novel.title}`, '小说内容更新完成', { content }, null, 'json');
      
      return {
        id: updatedNovel.id,
        title: updatedNovel.title,
        content: updatedNovel.content,
        createdAt: updatedNovel.createdAt,
        updatedAt: updatedNovel.updatedAt
      };
    } catch (error) {
      throw new Error(`Failed to update novel: ${error.message}`);
    }
  }

  /**
   * 获取小说的所有版本
   * @param {string} novelId - 小说ID
   * @returns {array} 版本列表
   */
  async getVersions(novelId) {
    try {
      const novel = NovelDAO.findById(novelId);
      if (!novel) {
        throw new Error('Novel not found');
      }
      
      // SQLite版本暂不支持版本历史，返回空数组
      return [];
    } catch (error) {
      throw new Error(`Failed to get versions: ${error.message}`);
    }
  }

  /**
   * 调用AI模型进行内容润色
   * @param {string} content - 原始内容
   * @param {Object} options - 配置选项
   * @returns {string} 润色后的内容
   */
  async polishContent(content, options = {}) {
    try {
      // 调用AI服务进行内容润色，传递配置选项
      const polishedContent = await AIService.polishContent(content, options);
      return polishedContent;
    } catch (error) {
      throw new Error(`Failed to polish content: ${error.message}`);
    }
  }

  /**
   * 获取AI修改建议
   * @param {string} content - 原始内容
   * @returns {array} 修改建议列表
   */
  async getSuggestions(content) {
    try {
      // 调用AI服务获取修改建议
      const suggestions = await AIService.getSuggestions(content, 'polish');
      return suggestions;
    } catch (error) {
      throw new Error(`Failed to get suggestions: ${error.message}`);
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
      const product = IntermediateProductDAO.create({
        sourceId: novelId,
        sourceType: 'novel',
        productType: type,
        data: { name, description, content, filePath, fileType },
        metadata: { episodeId, sceneId }
      });
      
      return product;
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

module.exports = NovelContentManager;