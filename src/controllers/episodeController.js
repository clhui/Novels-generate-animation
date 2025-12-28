const EpisodeDAO = require('../db/dao/EpisodeDAO');
const EpisodeManager = require('../modules/episodeManager');

const episodeManager = new EpisodeManager();

exports.splitEpisodes = async (req, res) => {
  try {
    const { novelContent, episodeCount } = req.body;
    const episodes = await episodeManager.splitEpisodes(novelContent, episodeCount);
    res.json(episodes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.createEpisode = async (req, res) => {
  try {
    const episode = EpisodeDAO.create(req.body);
    res.status(201).json(episode);
  } catch (error) {
    res.status(500).json({ message: `Failed to create episode: ${error.message}` });
  }
};

exports.getEpisode = async (req, res) => {
  try {
    const episode = EpisodeDAO.findById(req.params.id);
    if (!episode) {
      return res.status(404).json({ message: 'Episode not found' });
    }
    res.json(episode);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getEpisodes = async (req, res) => {
  try {
    const { novelId } = req.query;
    const episodes = novelId ? EpisodeDAO.findByNovelId(novelId) : EpisodeDAO.findAll();
    res.json({ success: true, episodes });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.linkRequiredAssets = async (req, res) => {
  try {
    const { episodeId } = req.params;
    const linkedAssets = await episodeManager.linkRequiredAssets(episodeId);
    res.json(linkedAssets);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};