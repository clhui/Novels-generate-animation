const SceneDAO = require('../db/dao/SceneDAO');
const SceneManager = require('../modules/sceneManager');

const sceneManager = new SceneManager();

exports.extractScenes = async (req, res) => {
  try {
    const { episodeContent } = req.body;
    const scenes = await sceneManager.extractScenes(episodeContent);
    res.json(scenes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.createScene = async (req, res) => {
  try {
    const scene = SceneDAO.create(req.body);
    res.status(201).json(scene);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getScenes = async (req, res) => {
  try {
    const { episodeId } = req.query;
    const scenes = episodeId ? SceneDAO.findByEpisodeId(episodeId) : SceneDAO.findAll();
    res.json({ success: true, scenes });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.generateScenePrompt = async (req, res) => {
  try {
    const { scene } = req.body;
    const prompt = await sceneManager.generateScenePrompt(scene);
    res.json({ prompt });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.matchAssets = async (req, res) => {
  try {
    const { sceneId } = req.params;
    const matchedAssets = await sceneManager.matchAssets(sceneId);
    res.json(matchedAssets);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.generateConceptImage = async (req, res) => {
  try {
    const { prompt } = req.body;
    const imagePath = await sceneManager.generateConceptImage(prompt);
    res.json({ imagePath });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};