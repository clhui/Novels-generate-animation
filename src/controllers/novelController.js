const Novel = require('../models/Novel');
const NovelContentManager = require('../modules/novelContentManager');

const novelManager = new NovelContentManager();

exports.createNovel = async (req, res) => {
  try {
    const { title, content } = req.body;
    const novelData = await novelManager.createNovel(title, content);
    
    const novel = new Novel({
      title: novelData.title,
      content: novelData.content,
      versions: [{
        versionNumber: 1,
        content: novelData.content,
        author: 'system'
      }]
    });
    
    await novel.save();
    res.status(201).json(novel);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getNovel = async (req, res) => {
  try {
    const novel = await Novel.findById(req.params.id);
    if (!novel) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    res.json(novel);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateNovel = async (req, res) => {
  try {
    const { content } = req.body;
    const novel = await Novel.findById(req.params.id);
    
    if (!novel) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    
    // 添加新版本
    const versionNumber = novel.versions.length + 1;
    novel.versions.push({
      versionNumber,
      content,
      author: 'user'
    });
    
    novel.content = content;
    await novel.save();
    
    res.json(novel);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.polishContent = async (req, res) => {
  try {
    const { content, requirement, temperature, apiId } = req.body;
    
    // 传递配置选项给AIService
    const options = {
      apiType: 'text2text',
      requirement: requirement || '',
      temperature: temperature || 0.7
    };
    
    if (apiId) {
      options.apiId = apiId;
    }
    
    const polishedContent = await novelManager.polishContent(content, options);
    res.json({ polishedContent });
  } catch (error) {
    // 检查是否是API配置相关的错误
    if (error.message.includes('未配置') || error.message.includes('API') || error.message.includes('配置')) {
      // API配置错误返回400
      res.status(400).json({ 
        message: error.message,
        type: 'config_error'
      });
    } else {
      // 其他错误返回500
      res.status(500).json({ message: error.message });
    }
  }
};

exports.getSuggestions = async (req, res) => {
  try {
    const { content } = req.body;
    const suggestions = await novelManager.getSuggestions(content);
    res.json({ suggestions });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};