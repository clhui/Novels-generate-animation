const IntermediateProduct = require('../models/IntermediateProduct');

class IntermediateProductManager {
  constructor() {
    // 初始化中间产物管理器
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
  
  /**
   * 根据ID获取中间产物
   * @param {string} productId - 中间产物ID
   * @returns {object} 中间产物对象
   */
  async getIntermediateProductById(productId) {
    try {
      const product = await IntermediateProduct.findById(productId);
      return product;
    } catch (error) {
      throw new Error(`Failed to get intermediate product: ${error.message}`);
    }
  }
  
  /**
   * 删除中间产物
   * @param {string} productId - 中间产物ID
   * @returns {boolean} 是否删除成功
   */
  async deleteIntermediateProduct(productId) {
    try {
      await IntermediateProduct.findByIdAndDelete(productId);
      return true;
    } catch (error) {
      throw new Error(`Failed to delete intermediate product: ${error.message}`);
    }
  }
  
  /**
   * 获取指定剧集的中间产物
   * @param {string} episodeId - 剧集ID
   * @returns {array} 中间产物列表
   */
  async getIntermediateProductsByEpisode(episodeId) {
    try {
      const products = await IntermediateProduct.find({ episodeId }).sort({ createdAt: -1 });
      return products;
    } catch (error) {
      throw new Error(`Failed to get intermediate products by episode: ${error.message}`);
    }
  }
  
  /**
   * 获取指定分镜头的中间产物
   * @param {string} sceneId - 分镜头ID
   * @returns {array} 中间产物列表
   */
  async getIntermediateProductsByScene(sceneId) {
    try {
      const products = await IntermediateProduct.find({ sceneId }).sort({ createdAt: -1 });
      return products;
    } catch (error) {
      throw new Error(`Failed to get intermediate products by scene: ${error.message}`);
    }
  }
  
  /**
   * 获取指定类型的中间产物
   * @param {string} type - 中间产物类型
   * @returns {array} 中间产物列表
   */
  async getIntermediateProductsByType(type) {
    try {
      const products = await IntermediateProduct.find({ type }).sort({ createdAt: -1 });
      return products;
    } catch (error) {
      throw new Error(`Failed to get intermediate products by type: ${error.message}`);
    }
  }
}

module.exports = IntermediateProductManager;