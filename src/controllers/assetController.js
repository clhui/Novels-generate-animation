const { AssetDAO } = require('../db/dao');
const AssetManager = require('../modules/assetManager');
const AIService = require('../utils/aiService');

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

/**
 * 生成角色提示词
 * 使用LLM根据角色信息生成：外貌提示词、音色提示词、性格提示词
 */
exports.generateCharacterPrompts = async (req, res) => {
  try {
    const { characterName, characterDescription } = req.body;
    
    if (!characterName) {
      return res.status(400).json({ error: '角色名称不能为空' });
    }
    
    // 构建用于LLM的提示
    const systemPrompt = `你是一个专业的角色设定专家。你需要为一个角色生成三种类型的详细提示词，用于AI绘画、语音生成和性格刻画。

请为以下角色生成三种提示词。返回结果必须是有效的JSON格式，包含三个字段：
- appearancePrompt: 详细的外貌描述提示词（用于生成肖像）
- voicePrompt: 声音特征描述提示词（用于语音生成）
- personalityPrompt: 性格特征描述提示词（用于角色表现）

每个提示词都应该：
1. 详细具体
2. 包含关键特征
3. 易于AI理解和执行
4. 保持风格一致性

请返回有效的JSON，不要包含任何其他文字。`;
    
    const userPrompt = `角色名称：${characterName}
${characterDescription ? `角色描述：${characterDescription}` : ''}

请基于以上信息生成三种提示词。必须返回有效的JSON格式。`;
    
    // 调用AI服务生成提示词
    const result = await AIService.callAI(userPrompt, {
      apiType: 'text2text',
      systemPrompt: systemPrompt,
      temperature: 0.8,
      max_tokens: 2000
    });
    
    // 解析LLM返回的JSON
    let promptData = {};
    try {
      // 尝试从返回内容中提取JSON
      const jsonMatch = result.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        promptData = JSON.parse(jsonMatch[0]);
      } else {
        // 如果无法解析JSON，返回完整的响应内容作为外貌提示词
        promptData = {
          appearancePrompt: result,
          voicePrompt: `基于${characterName}的性格特征生成语音：${characterDescription?.substring(0, 100) || ''}`,
          personalityPrompt: `${characterName}的性格：${characterDescription?.substring(0, 100) || ''}`
        };
      }
    } catch (parseError) {
      // 如果JSON解析失败，使用默认格式
      promptData = {
        appearancePrompt: result,
        voicePrompt: `基于${characterName}的性格特征生成语音：${characterDescription?.substring(0, 100) || ''}`,
        personalityPrompt: `${characterName}的性格：${characterDescription?.substring(0, 100) || ''}`
      };
    }
    
    res.json({
      success: true,
      appearancePrompt: promptData.appearancePrompt || '',
      voicePrompt: promptData.voicePrompt || '',
      personalityPrompt: promptData.personalityPrompt || ''
    });
  } catch (error) {
    console.error('生成提示词失败:', error);
    res.status(500).json({ 
      success: false,
      error: error.message || '生成提示词失败' 
    });
  }
};