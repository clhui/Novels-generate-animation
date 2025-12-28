/**
 * 剧本与分镜头控制器 (Script & Storyboard Controller)
 * 处理第三步的所有API业务逻辑
 */

const ScriptStoryboardDAO = require('../db/scriptStoryboardDAO');
const { AdaptationStrategyDAO } = require('../db/adaptationDAO');
const { NovelDAO } = require('../db/dao');

/**
 * 获取脚本与分镜头
 */
exports.getScriptStoryboard = async (req, res) => {
  try {
    const { novelId } = req.params;

    const scriptStoryboard = ScriptStoryboardDAO.findByNovelId(novelId);

    if (!scriptStoryboard) {
      return res.json({
        success: true,
        data: null,
        message: '还未开始第三步'
      });
    }

    res.json({
      success: true,
      data: scriptStoryboard
    });
  } catch (error) {
    console.error('❌ 获取脚本分镜头失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

/**
 * 创建脚本与分镜头
 */
exports.createScriptStoryboard = async (req, res) => {
  try {
    const { novelId } = req.params;

    // 获取改编策略
    const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
    if (!strategy) {
      return res.status(400).json({ message: '未找到改编策略，请先完成第二步' });
    }

    // 检查是否已存在
    const existing = ScriptStoryboardDAO.findByStrategyId(strategy.id);
    if (existing) {
      return res.json({
        success: true,
        data: existing,
        message: '脚本分镜头已存在'
      });
    }

    // 创建新记录
    const scriptStoryboard = ScriptStoryboardDAO.create(strategy.id, novelId, {
      status: 'draft',
      completed: false
    });

    res.json({
      success: true,
      data: scriptStoryboard,
      message: '脚本分镜头已创建'
    });
  } catch (error) {
    console.error('❌ 创建脚本分镜头失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

/**
 * 更新脚本内容
 */
exports.updateScriptContent = async (req, res) => {
  try {
    const { novelId } = req.params;
    const { script_content, episode_summaries, dialogue_requirements, pacing_notes } = req.body;

    const scriptStoryboard = ScriptStoryboardDAO.findByNovelId(novelId);
    if (!scriptStoryboard) {
      return res.status(404).json({ message: '脚本分镜头不存在' });
    }

    const updated = ScriptStoryboardDAO.update(scriptStoryboard.id, {
      scriptContent: script_content,
      episodeSummaries: episode_summaries || [],
      dialogueRequirements: dialogue_requirements || {},
      pacingNotes: pacing_notes || ''
    });

    res.json({
      success: true,
      data: updated
    });
  } catch (error) {
    console.error('❌ 更新脚本内容失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

/**
 * 更新分镜头数据
 */
exports.updateStoryboardData = async (req, res) => {
  try {
    const { novelId } = req.params;
    const { storyboard_data, scene_breakdown, visual_references } = req.body;

    const scriptStoryboard = ScriptStoryboardDAO.findByNovelId(novelId);
    if (!scriptStoryboard) {
      return res.status(404).json({ message: '脚本分镜头不存在' });
    }

    const updated = ScriptStoryboardDAO.update(scriptStoryboard.id, {
      storyboardData: storyboard_data,
      sceneBreakdown: scene_breakdown || [],
      visualReferences: visual_references || []
    });

    res.json({
      success: true,
      data: updated
    });
  } catch (error) {
    console.error('❌ 更新分镜头数据失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

/**
 * 完成第三步
 */
exports.completePhase3 = async (req, res) => {
  try {
    const { novelId } = req.params;

    const scriptStoryboard = ScriptStoryboardDAO.findByNovelId(novelId);
    if (!scriptStoryboard) {
      return res.status(404).json({ message: '脚本分镜头不存在' });
    }

    // 检查必填数据
    if (!scriptStoryboard.script_content || !scriptStoryboard.storyboard_data) {
      return res.json({
        success: false,
        message: '请填写完整的脚本和分镜头信息'
      });
    }

    // 标记完成
    const updated = ScriptStoryboardDAO.update(scriptStoryboard.id, {
      completed: true,
      status: 'completed'
    });

    // 更新改编策略中的状态
    const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
    if (strategy) {
      AdaptationStrategyDAO.update(strategy.id, {
        status: 'phase3_completed'
      });
    }

    res.json({
      success: true,
      data: updated,
      message: '第三步已完成'
    });
  } catch (error) {
    console.error('❌ 完成第三步失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

/**
 * 验证第三步的输出
 */
exports.validatePhase3Output = async (req, res) => {
  try {
    const { novelId } = req.params;

    const scriptStoryboard = ScriptStoryboardDAO.findByNovelId(novelId);
    if (!scriptStoryboard) {
      return res.json({
        success: false,
        message: '脚本分镜头不存在',
        validation: { isValid: false, issues: ['未创建脚本分镜头'] }
      });
    }

    const issues = [];

    // 验证脚本
    if (!scriptStoryboard.script_content || scriptStoryboard.script_content === '{}') {
      issues.push('❌ 脚本内容为空');
    }

    // 验证分镜头
    if (!scriptStoryboard.storyboard_data || scriptStoryboard.storyboard_data === '{}') {
      issues.push('❌ 分镜头数据为空');
    }

    // 验证场景分解
    if (!scriptStoryboard.scene_breakdown || scriptStoryboard.scene_breakdown === '[]') {
      issues.push('⚠️ 场景分解信息不完整');
    }

    const isValid = issues.length === 0 && scriptStoryboard.completed === 1;

    res.json({
      success: true,
      data: {
        isValid,
        completed: scriptStoryboard.completed === 1,
        issues,
        summary: {
          scriptContentExists: scriptStoryboard.script_content && scriptStoryboard.script_content !== '{}',
          storyboardDataExists: scriptStoryboard.storyboard_data && scriptStoryboard.storyboard_data !== '{}',
          sceneBreakdownCount: scriptStoryboard.scene_breakdown ? ScriptStoryboardDAO._parseJSON(scriptStoryboard.scene_breakdown, []).length : 0,
          visualReferencesCount: scriptStoryboard.visual_references ? ScriptStoryboardDAO._parseJSON(scriptStoryboard.visual_references, []).length : 0
        }
      }
    });
  } catch (error) {
    console.error('❌ 验证第三步输出失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};

/**
 * 为第四步生成资产包（接口预留）
 */
exports.generatePhase4Assets = async (req, res) => {
  try {
    const { novelId } = req.params;

    const scriptStoryboard = ScriptStoryboardDAO.findByNovelId(novelId);
    if (!scriptStoryboard || !scriptStoryboard.completed) {
      return res.status(400).json({ message: '第三步尚未完成' });
    }

    const strategy = AdaptationStrategyDAO.findByNovelId(novelId);
    if (!strategy) {
      return res.status(404).json({ message: '改编策略不存在' });
    }

    // 生成Phase4输入
    const phase4Assets = {
      metadata: {
        sourcePhase: 3,
        sourceId: scriptStoryboard.id,
        novelId: novelId,
        strategyId: strategy.id,
        generatedAt: new Date().toISOString()
      },
      scriptAndStoryboard: {
        scriptContent: scriptStoryboard.script_content,
        storyboardData: scriptStoryboard.storyboard_data,
        episodeSummaries: ScriptStoryboardDAO._parseJSON(scriptStoryboard.episode_summaries, []),
        sceneBreakdown: ScriptStoryboardDAO._parseJSON(scriptStoryboard.scene_breakdown, []),
        visualReferences: ScriptStoryboardDAO._parseJSON(scriptStoryboard.visual_references, []),
        dialogueRequirements: ScriptStoryboardDAO._parseJSON(scriptStoryboard.dialogue_requirements, {})
      },
      stylingGuidance: {
        // 从第二步的风格定义继承
        message: '从改编策略中继承风格指导'
      }
    };

    res.json({
      success: true,
      data: phase4Assets,
      message: 'Phase 4 资产已生成'
    });
  } catch (error) {
    console.error('❌ 生成Phase4资产失败:', error.message);
    res.status(500).json({ message: error.message });
  }
};
