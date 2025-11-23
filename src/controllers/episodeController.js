const Episode = require('../models/Episode');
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
    const { novelId, title, content, episodeNumber } = req.body;
    const episodeData = await episodeManager.createEpisode(title, content, episodeNumber);
    
    const episode = new Episode({
      novelId,
      title: episodeData.title,
      content: episodeData.content,
      episodeNumber: episodeData.episodeNumber
    });
    
    await episode.save();
    res.status(201).json(episode);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getEpisode = async (req, res) => {
  try {
    const episode = await Episode.findById(req.params.id).populate('assets scenes');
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
    const episodes = await Episode.find({ novelId }).sort({ episodeNumber: 1 });
    res.json(episodes);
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