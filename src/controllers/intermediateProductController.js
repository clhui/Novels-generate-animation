const IntermediateProductManager = require('../modules/intermediateProductManager');

const productManager = new IntermediateProductManager();

exports.saveIntermediateProduct = async (req, res) => {
  try {
    const { novelId, episodeId, sceneId, type, name, description, content, filePath, fileType } = req.body;
    const product = await productManager.saveIntermediateProduct(
      novelId, episodeId, sceneId, type, name, description, content, filePath, fileType
    );
    res.status(201).json(product);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getIntermediateProducts = async (req, res) => {
  try {
    const { novelId, type } = req.query;
    const products = await productManager.getIntermediateProducts(novelId, type);
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getIntermediateProductById = async (req, res) => {
  try {
    const { id } = req.params;
    const product = await productManager.getIntermediateProductById(id);
    if (!product) {
      return res.status(404).json({ message: 'Intermediate product not found' });
    }
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteIntermediateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await productManager.deleteIntermediateProduct(id);
    res.json({ message: 'Intermediate product deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getIntermediateProductsByEpisode = async (req, res) => {
  try {
    const { episodeId } = req.params;
    const products = await productManager.getIntermediateProductsByEpisode(episodeId);
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getIntermediateProductsByScene = async (req, res) => {
  try {
    const { sceneId } = req.params;
    const products = await productManager.getIntermediateProductsByScene(sceneId);
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getIntermediateProductsByType = async (req, res) => {
  try {
    const { type } = req.params;
    const products = await productManager.getIntermediateProductsByType(type);
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};