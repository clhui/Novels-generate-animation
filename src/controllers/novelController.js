const { NovelDAO } = require('../db/dao');
const NovelContentManager = require('../modules/novelContentManager');

const novelManager = new NovelContentManager();

exports.createNovel = async (req, res) => {
  try {
    const { title, content } = req.body;
    const novelData = await novelManager.createNovel(title, content);
    
    // 📝 原文保存到 original_content，content 在改编后更新为改编剧本
    const novel = NovelDAO.create({
      title: novelData.title,
      content: novelData.content,       // 初始时也是原文
      original_content: novelData.content,  // 保存原文
      adapted_script: null,              // 改编剧本初始为null
      adaptation_type: null,             // 改编类型初始为null
      status: 'draft',
      currentStep: 1
    });
    
    res.status(201).json(novel);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getNovel = async (req, res) => {
  try {
    const novel = NovelDAO.findById(req.params.id);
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
    const novel = NovelDAO.findById(req.params.id);
    
    if (!novel) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    
    // 支持更新任意字段
    const updateData = {};
    const allowedFields = [
      'content', 'title', 'original_content', 'adapted_script', 
      'adaptation_type', 'status', 'currentStep',
      'adaptation_analysis', 'worldbuilding_data', 'art_style_data', 'plot_summary_data',
      'analysis_data'
    ];
    
    // 只更新请求体中包含的允许字段
    allowedFields.forEach(field => {
      if (req.body.hasOwnProperty(field)) {
        updateData[field] = req.body[field];
      }
    });
    
    console.log(`✅ 更新小说 ${req.params.id}:`, Object.keys(updateData));
    
    const updatedNovel = NovelDAO.update(req.params.id, updateData);
    res.json(updatedNovel);
  } catch (error) {
    console.error('❌ 更新小说失败:', error);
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

// ====================  项目管理相关API ====================

// 获取所有项目（小说）列表
exports.getAllNovels = async (req, res) => {
  try {
    const { status, sortBy = 'updatedAt', order = 'desc' } = req.query;
    
    const filters = {};
    if (status) {
      filters.status = status;
    }
    filters.sortBy = sortBy === 'updatedAt' ? 'updated_at' : 
                     sortBy === 'createdAt' ? 'created_at' : sortBy;
    filters.order = order;
    
    const novels = NovelDAO.findAll(filters);
    res.json(novels);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// 删除项目
exports.deleteNovel = async (req, res) => {
  try {
    const deleted = NovelDAO.delete(req.params.id);
    
    if (!deleted) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    
    // TODO: 同时删除关联的Episode、Scene、Asset等
    
    res.json({ message: 'Novel deleted successfully', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// 更新项目步骤
exports.updateStep = async (req, res) => {
  try {
    const { step } = req.body;
    
    if (!step || step < 1 || step > 7) {
      return res.status(400).json({ message: 'Invalid step value. Must be between 1 and 7' });
    }
    
    const novel = NovelDAO.findById(req.params.id);
    
    if (!novel) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    
    // 根据步骤更新状态
    let status = novel.status;
    if (step === 1) {
      status = 'draft';
    } else if (step <= 3) {
      status = 'analyzing';
    } else if (step <= 5) {
      status = 'designing';
    } else if (step === 6) {
      status = 'generating';
    } else if (step === 7) {
      status = 'completed';
    }
    
    const updatedNovel = NovelDAO.update(req.params.id, {
      currentStep: step,
      status: status
    });
    
    res.json(updatedNovel);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// 获取分析结果
exports.getAnalysis = async (req, res) => {
  try {
    const novel = NovelDAO.findById(req.params.id);
    
    if (!novel) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    
    res.json(novel.analysis || {});
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// 更新分析结果
exports.updateAnalysis = async (req, res) => {
  try {
    const { summary, characters, keyScenes, adaptedScript } = req.body;
    
    const novel = NovelDAO.findById(req.params.id);
    
    if (!novel) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    
    const analysis = novel.analysis || {};
    
    if (summary !== undefined) analysis.summary = summary;
    if (characters !== undefined) analysis.characters = characters;
    if (keyScenes !== undefined) analysis.keyScenes = keyScenes;
    if (adaptedScript !== undefined) analysis.adaptedScript = adaptedScript;
    analysis.analyzedAt = new Date().toISOString();
    
    const updatedNovel = NovelDAO.update(req.params.id, { analysis });
    
    res.json(updatedNovel.analysis);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ==================== 小说改编API ====================

// AI改编小说内容（第一步：上传和改编）
exports.adaptNovelScript = async (req, res) => {
  try {
    const { apiId, adaptationType, systemPrompt, temperature, max_tokens, useOriginal, preview } = req.body;
    const novelId = req.params.id;
    
    console.log('📝 收到改编请求:', {
      novelId,
      apiId,
      adaptationType,
      useOriginal,
      preview,  // 新增：预览模式
      systemPromptLength: systemPrompt?.length,
      temperature,
      max_tokens
    });
    
    const novel = NovelDAO.findById(novelId);
    
    if (!novel) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    
    // 如果用户选择直接使用原文，不进行改编
    if (useOriginal === true) {
      // 如果是预览模式，不保存到数据库
      if (preview) {
        return res.json({
          success: true,
          message: '原文预览',
          adaptedScript: novel.original_content || novel.content
        });
      }
      
      // 非预览模式，保存到数据库
      const updatedNovel = NovelDAO.update(novelId, {
        content: novel.original_content || novel.content,
        adapted_script: null,
        adaptation_type: 'original',
        currentStep: 2  // 进入下一步
      });
      
      return res.json({
        success: true,
        message: '已选择使用原文作为剧本',
        novel: updatedNovel,
        adaptedScript: updatedNovel.content
      });
    }
    
    // 更新状态为改编中（非预览模式才更新）
    if (!preview) {
      NovelDAO.update(novelId, {
        status: 'adapting'
      });
    }
    
    try {
      // 获取原文内容
      const originalContent = novel.original_content || novel.content;
      
      // 构建小说内容
      const novelContent = `小说标题：${novel.title}

小说内容：
${originalContent.substring(0, 5000)}...`;  // 最多取5000字用于改编
      
      // 调用AI服务进行改编
      const AIService = require('../utils/aiService');
      const options = {
        apiType: 'text2text',
        temperature: temperature || 0.7,
        max_tokens: max_tokens || 4000,
        novelContent: novelContent,
        systemPrompt: systemPrompt
      };
      
      if (apiId) options.apiId = apiId;
      
      console.log('🤖 开始 AI 改编小说...');
      
      // 使用 polishContent 进行改编
      const adaptedScript = await AIService.polishContent(novelContent, options);
      
      console.log('✅ AI 改编完成，结果长度:', adaptedScript?.length);
      
      // 如果是预览模式，只返回结果，不保存到数据库
      if (preview) {
        return res.json({
          success: true,
          message: '改编预览完成',
          adaptedScript: adaptedScript
        });
      }
      
      // 非预览模式，保存改编结果
      const updatedNovel = NovelDAO.update(novelId, {
        content: adaptedScript,          // 更新 content 为改编后的剧本
        adapted_script: adaptedScript,   // 同时保存到 adapted_script
        adaptation_type: adaptationType, // 保存改编类型
        status: 'draft',                 // 改编完成，返回草稿状态
        currentStep: 2                   // 进入下一步
      });
      
      res.json({
        success: true,
        message: '小说改编完成',
        novel: updatedNovel,
        adaptedScript: adaptedScript,
        adaptationType: adaptationType
      });
      
    } catch (aiError) {
      // 改编失败，恢复状态（只在非预览模式下）
      if (!preview) {
        NovelDAO.update(novelId, { status: 'draft', currentStep: 1 });
      }
      throw aiError;
    }
  } catch (error) {
    console.error('❌ 小说改编失败:', error.message);
    if (error.message.includes('未配置') || error.message.includes('API')) {
      res.status(400).json({ message: error.message, type: 'config_error' });
    } else {
      res.status(500).json({ message: error.message });
    }
  }
};

// 保存已有的改编结果（不调用AI）
exports.saveAdaptedScript = async (req, res) => {
  try {
    const { adaptedScript, adaptationType } = req.body;
    const novelId = req.params.id;
    
    console.log('💾 保存改编结果:', {
      novelId,
      adaptationType,
      scriptLength: adaptedScript?.length
    });
    
    const novel = NovelDAO.findById(novelId);
    
    if (!novel) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    
    if (!adaptedScript) {
      return res.status(400).json({ message: '缺少改编结果' });
    }
    
    // 直接保存前端传来的改编结果
    const updatedNovel = NovelDAO.update(novelId, {
      content: adaptedScript,          // 更新 content 为改编后的剧本
      adapted_script: adaptedScript,   // 同时保存到 adapted_script
      adaptation_type: adaptationType || 'custom', // 保存改编类型
      status: 'draft',                 // 返回草稿状态
      currentStep: 2                   // 进入下一步
    });
    
    console.log('✅ 改编结果已保存');
    
    res.json({
      success: true,
      message: '改编结果已保存',
      novel: updatedNovel
    });
    
  } catch (error) {
    console.error('❌ 保存改编结果失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// ==================== 小说分析API ====================

// 分析小说内容（使用AI）
exports.analyzeNovel = async (req, res) => {
  try {
    const { apiId, novelContent, systemPrompt, temperature, max_tokens } = req.body;
    
    console.log('📬 收到分析请求:', {
      apiId,
      novelContentLength: novelContent?.length,
      systemPromptLength: systemPrompt?.length,
      temperature,
      max_tokens
    });
    
    const novel = NovelDAO.findById(req.params.id);
    
    if (!novel) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    
    // 更新状态为分析中
    NovelDAO.update(req.params.id, {
      status: 'analyzing',
      currentStep: 2
    });
    
    try {
      // 💡 如果前端没有传递，使用默认值
      const finalNovelContent = novelContent || `小说标题：${novel.title}

小说内容：
${novel.content.substring(0, 3000)}...`;
      
      const finalSystemPrompt = systemPrompt || `请分析以下小说内容，提取关键信息。

请按照以下JSON格式返回分析结果（只返回JSON，不要其他说明）：
{
  "summary": "故事摘要（200字以内）",
  "characters": [
    {
      "name": "角色名称",
      "description": "角色描述（包括外貌、性格、特征等，50-100字）",
      "importance": 5
    }
  ],
  "keyScenes": [
    "关键场景描述1",
    "关键场景描述2"
  ],
  "adaptedScript": "改编剧本（将小说改写为适合动画的分镜脚本，包含场景、动作、对话等）"
}

要求：
1. 提取3-5个主要角色，重要性用1-5评分（5最重要）
2. 提取3-5个关键场景
3. 改编剧本要详细描述每个场景的画面、角色动作和对话
4. 角色描述要便于生成角色形象图
5. 场景描述要便于生成场景背景图`;
      
      // 🔧 调用AI服务进行分析
      const AIService = require('../utils/aiService');
      const options = {
        apiType: 'text2text',
        temperature: temperature || 0.3,
        max_tokens: max_tokens || 3000,
        // 💡 关键：传递分开的内容，由 aiService 根据不同AI模型组装
        novelContent: finalNovelContent,
        systemPrompt: finalSystemPrompt
      };
      
      if (apiId) {
        options.apiId = apiId;
      }
      
      console.log('📊 开始分析小说...');
      console.log('📝 小说内容长度:', finalNovelContent.length);
      console.log('🤖 系统提示词长度:', finalSystemPrompt.length);
      
      // 💡 polishContent 会根据不同AI模型组装 prompt
      const analysisResult = await AIService.polishContent(
        finalNovelContent,  // 主要内容
        options            // 包含 systemPrompt 等配置
      );
      
      console.log('📊 AI分析结果长度:', analysisResult?.length);
      
      let parsedAnalysis;
      try {
        const jsonMatch = analysisResult.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsedAnalysis = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('AI返回结果中未找到JSON格式数据');
        }
      } catch (parseError) {
        console.error('❌ 解析AI分析结果失败:', parseError.message);
        console.log('原始AI返回:', analysisResult);
        return res.status(400).json({
          message: 'AI分析结果格式异常，请检查AI配置或重试',
          rawResult: analysisResult,
          parseError: parseError.message
        });
      }
      
      const analysis = {
        summary: parsedAnalysis.summary || '',
        characters: (parsedAnalysis.characters || []).map(char => ({
          name: char.name || '',
          description: char.description || '',
          importance: char.importance || 3
        })),
        keyScenes: parsedAnalysis.keyScenes || [],
        adaptedScript: parsedAnalysis.adaptedScript || '',
        analyzedAt: new Date().toISOString()
      };
      
      const updatedNovel = NovelDAO.update(req.params.id, {
        status: 'analyzing',
        currentStep: 2,
        analysis: analysis
      });
      
      res.json({
        success: true,
        analysis: updatedNovel.analysis
      });
      
    } catch (aiError) {
      NovelDAO.update(req.params.id, {
        status: 'draft',
        currentStep: 1
      });
      throw aiError;
    }
    
  } catch (error) {
    console.error('❌ 小说分析失败:', error.message);
    if (error.message.includes('未配置') || error.message.includes('API') || error.message.includes('配置')) {
      res.status(400).json({ 
        message: error.message,
        type: 'config_error'
      });
    } else {
      res.status(500).json({ message: error.message });
    }
  }
};

// ==================== 角色设计相关API ====================

// 生成角色形象图
exports.generateCharacterImage = async (req, res) => {
  try {
    const { characterId, characterName, description, apiId, temperature } = req.body;
    const novelId = req.params.id;
    
    const novel = NovelDAO.findById(novelId);
    if (!novel) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    
    // 检查必要的参数
    if (!characterName || !description) {
      return res.status(400).json({ message: '缺少角色名称或描述信息' });
    }
    
    // 获取 API 配置，以便获取工作流信息
    const { ApiConfigDAO } = require('../db/apiConfig');
    let config = null;
    
    if (apiId) {
      config = ApiConfigDAO.findById(apiId);
      if (!config) {
        return res.status(400).json({ message: '指定的API配置不存在' });
      }
    } else {
      // 如果未指定 apiId，获取第一个可用的 text2image 配置
      const configs = ApiConfigDAO.findByApiType('text2image');
      const enabledConfigs = configs.filter(c => c.enabled);
      if (enabledConfigs.length === 0) {
        return res.status(400).json({ message: '没有可用的文生图 API 配置' });
      }
      config = enabledConfigs[0];
    }
    
    // 构建AI提示词（基于角色描述生成图像提示词）
    const imagePrompt = `${characterName}是一个动画角色。外观特征：${description}。请生成一个高质量、精细的2D动画风格角色形象。`;
    
    console.log('🎨 开始生成角色形象...');
    console.log('使用API配置:', config.name);
    
    // 为 ComfyUI 准备工作流和节点映射信息
    const generateOptions = {
      configId: config.id,
      size: '1024x1024',
      temperature: temperature || 0.7
    };
    
    // 如果API配置包含工作流信息，传递给生成服务
    if (config.workflowId) {
      console.log('📋 找到工作流ID:', config.workflowId);
      // 传递 workflowId，让 aiService 从数据库加载
      generateOptions.workflowId = config.workflowId;
      // 同时检查是否有直接的工作流模板在 extraConfig 中
      if (config.extraConfig && config.extraConfig.workflow) {
        generateOptions.workflowTemplate = config.extraConfig.workflow;
        console.log('✅ 从API配置中获取了工作流模板');
      }
    }
    
    // 调用图像生成服务
    const AIService = require('../utils/aiService');
    const imageBuffer = await AIService.generateImageFromPrompt(imagePrompt, generateOptions);
    
    // 设置响应头
    res.set('Content-Type', 'image/png');
    res.set('Content-Length', imageBuffer.length);
    res.send(imageBuffer);
    
  } catch (error) {
    console.error('❌ 角色生成失败:', error.message);
    if (error.message.includes('未配置') || error.message.includes('API') || error.message.includes('工作流')) {
      res.status(400).json({ 
        message: error.message,
        type: 'config_error'
      });
    } else {
      res.status(500).json({ message: error.message });
    }
  }
};

// 保存角色数据
exports.saveCharacterData = async (req, res) => {
  try {
    const { characters } = req.body;
    const novelId = req.params.id;
    
    const novel = NovelDAO.findById(novelId);
    if (!novel) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    
    // 更新分析数据中的角色信息
    const analysis = novel.analysis || {};
    analysis.characters = characters;
    analysis.characterDesignCompleted = true;
    analysis.characterDesignAt = new Date().toISOString();
    
    const updatedNovel = NovelDAO.update(novelId, {
      analysis: analysis,
      currentStep: 3,
      status: 'designing'
    });
    
    res.json({
      success: true,
      message: '角色数据已保存',
      characters: updatedNovel.analysis.characters
    });
    
  } catch (error) {
    console.error('❌ 保存角色失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// 获取角色列表
exports.getCharacters = async (req, res) => {
  try {
    const novelId = req.params.id;
    const novel = NovelDAO.findById(novelId);
    
    if (!novel) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    
    const characters = novel.analysis?.characters || [];
    res.json({ characters });
    
  } catch (error) {
    console.error('❌ 获取角色失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// ==================== 地点管理相关API ====================

// 执行地点提取与设计
exports.designScene = async (req, res) => {
  try {
    const { scenes, apiId } = req.body;
    const novelId = req.params.id;
    
    const novel = NovelDAO.findById(novelId);
    if (!novel) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    
    if (!novel.analysis) {
      return res.status(400).json({ message: '请先执行小说分析' });
    }
    
    // 更新场景信息
    const analysis = novel.analysis || {};
    analysis.scenes = scenes;
    analysis.sceneDesignCompleted = true;
    analysis.sceneDesignAt = new Date().toISOString();
    
    const updatedNovel = NovelDAO.update(novelId, {
      analysis: analysis,
      currentStep: 4,
      status: 'designing'
    });
    
    res.json({
      success: true,
      message: '场景数据已保存',
      scenes: updatedNovel.analysis.scenes
    });
    
  } catch (error) {
    console.error('❌ 场景设计失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// 获取场景叨提词
exports.getScenePrompts = async (req, res) => {
  try {
    const novelId = req.params.id;
    const novel = NovelDAO.findById(novelId);
    
    if (!novel) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    
    const scenes = novel.analysis?.scenes || [];
    const prompts = novel.analysis?.scenePrompts || [];
    
    res.json({ scenes, prompts });
    
  } catch (error) {
    console.error('❌ 获取场景失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// 更新场景提示词
exports.updateScenePrompts = async (req, res) => {
  try {
    const { prompts } = req.body;
    const novelId = req.params.id;
    
    const novel = NovelDAO.findById(novelId);
    if (!novel) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    
    const analysis = novel.analysis || {};
    analysis.scenePrompts = prompts;
    
    const updatedNovel = NovelDAO.update(novelId, {
      analysis: analysis
    });
    
    res.json({
      success: true,
      message: '场景提示词已更新',
      prompts: updatedNovel.analysis.scenePrompts
    });
    
  } catch (error) {
    console.error('❌ 更新场景失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// ==================== 分镜头设计相关API ====================

// 保存分镜头数据
exports.saveStoryboard = async (req, res) => {
  try {
    const { storyboards } = req.body;
    const novelId = req.params.id;
    
    const novel = NovelDAO.findById(novelId);
    if (!novel) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    
    // 更新分镜头数据
    const analysis = novel.analysis || {};
    analysis.storyboards = storyboards;
    analysis.storyboardDesignCompleted = true;
    analysis.storyboardDesignAt = new Date().toISOString();
    
    const updatedNovel = NovelDAO.update(novelId, {
      analysis: analysis,
      currentStep: 5,
      status: 'designing'
    });
    
    res.json({
      success: true,
      message: '分镜头数据已保存',
      storyboards: updatedNovel.analysis.storyboards
    });
    
  } catch (error) {
    console.error('❌ 保存分镜头失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

// 获取分镜头数据
exports.getStoryboards = async (req, res) => {
  try {
    const novelId = req.params.id;
    const novel = NovelDAO.findById(novelId);
    
    if (!novel) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    
    const storyboards = novel.analysis?.storyboards || [];
    res.json({ storyboards });
    
  } catch (error) {
    console.error('❌ 获取分镜头失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};