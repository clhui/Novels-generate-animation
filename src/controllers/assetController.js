const Asset = require('../models/Asset');
const AssetCategory = require('../models/AssetCategory');
const AssetManager = require('../modules/assetManager');

const assetManager = new AssetManager();

exports.extractAssets = async (req, res) => {
  try {
    const { novelContent } = req.body;
    const assets = await assetManager.extractAssets(novelContent);
    res.json(assets);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.createCategory = async (req, res) => {
  try {
    const { name, parent, description } = req.body;
    const categoryData = await assetManager.createCategory(name, parent);
    
    const category = new AssetCategory({
      name: categoryData.name,
      parent: categoryData.parent,
      description
    });
    
    await category.save();
    res.status(201).json(category);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.generateMedia = async (req, res) => {
  try {
    const { prompt, assetType } = req.body;
    const mediaPath = await assetManager.generateMedia(prompt, assetType);
    res.json({ mediaPath });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getCategories = async (req, res) => {
  try {
    const categories = await AssetCategory.find();
    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAssetsByCategory = async (req, res) => {
  try {
    const { categoryId } = req.params;
    const assets = await assetManager.getAssetsByCategory(categoryId);
    res.json(assets);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};