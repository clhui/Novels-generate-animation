/**
 * 改编策略数据访问层 (Adaptation Strategy DAO)
 * 处理所有与改编策略相关的数据库操作
 */

const db = require('./sqlite');
const { v4: uuidv4 } = require('uuid');

class AdaptationStrategyDAO {
  /**
   * 创建新的改编策略
   */
  static create(novelId, data = {}) {
    const id = uuidv4();
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      INSERT INTO adaptation_strategies (
        id, novel_id, medium_type, target_audience, status,
        created_at, updated_at, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      novelId,
      data.mediumType || 'series12',
      data.targetAudience || 'all',
      'draft',
      now,
      now,
      data.createdBy || 'system'
    );

    return this.findById(id);
  }

  /**
   * 根据ID获取改编策略
   */
  static findById(id) {
    const stmt = db.prepare('SELECT * FROM adaptation_strategies WHERE id = ?');
    return stmt.get(id);
  }

  /**
   * 根据小说ID获取改编策略
   */
  static findByNovelId(novelId) {
    const stmt = db.prepare('SELECT * FROM adaptation_strategies WHERE novel_id = ? ORDER BY created_at DESC LIMIT 1');
    return stmt.get(novelId);
  }

  /**
   * 更新改编策略
   */
  static update(id, data) {
    const fields = [];
    const values = [];

    if (data.mediumType !== undefined) {
      fields.push('medium_type = ?');
      values.push(data.mediumType);
    }
    if (data.targetAudience !== undefined) {
      fields.push('target_audience = ?');
      values.push(data.targetAudience);
    }
    if (data.status !== undefined) {
      fields.push('status = ?');
      values.push(data.status);
    }

    // 模块完成状态
    if (data.module1Completed !== undefined) {
      fields.push('module1_capacity_completed = ?');
      values.push(data.module1Completed ? 1 : 0);
    }
    if (data.module2Completed !== undefined) {
      fields.push('module2_narrative_completed = ?');
      values.push(data.module2Completed ? 1 : 0);
    }
    if (data.module3Completed !== undefined) {
      fields.push('module3_medium_completed = ?');
      values.push(data.module3Completed ? 1 : 0);
    }
    if (data.module4Completed !== undefined) {
      fields.push('module4_worldbuilding_completed = ?');
      values.push(data.module4Completed ? 1 : 0);
    }
    if (data.module5Completed !== undefined) {
      fields.push('module5_style_completed = ?');
      values.push(data.module5Completed ? 1 : 0);
    }
    if (data.module6Completed !== undefined) {
      fields.push('module6_plot_completed = ?');
      values.push(data.module6Completed ? 1 : 0);
    }
    if (data.module7Completed !== undefined) {
      fields.push('module7_theme_completed = ?');
      values.push(data.module7Completed ? 1 : 0);
    }

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());

    values.push(id);

    const stmt = db.prepare(`
      UPDATE adaptation_strategies 
      SET ${fields.join(', ')}
      WHERE id = ?
    `);

    stmt.run(...values);
    return this.findById(id);
  }

  /**
   * 删除改编策略
   */
  static delete(id) {
    const stmt = db.prepare('DELETE FROM adaptation_strategies WHERE id = ?');
    return stmt.run(id).changes > 0;
  }
}

// ================== 容量规划 DAO ==================

class CapacityPlanningDAO {
  static create(adaptationStrategyId, data = {}) {
    const id = uuidv4();

    const stmt = db.prepare(`
      INSERT INTO capacity_planning (
        id, adaptation_strategy_id, medium_type, estimated_duration,
        total_scenes, selected_chapters, used_screen_time, remaining_screen_time
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      adaptationStrategyId,
      data.mediumType || 'series12',
      data.estimatedDuration || 0,
      data.totalScenes || 0,
      JSON.stringify(data.selectedChapters || []),
      data.usedScreenTime || 0,
      data.remainingScreenTime || 0
    );

    return this.findById(id);
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM capacity_planning WHERE id = ?');
    const result = stmt.get(id);
    if (result && result.selected_chapters) {
      result.selectedChapters = JSON.parse(result.selected_chapters);
    }
    return result;
  }

  static findByStrategyId(strategyId) {
    const stmt = db.prepare('SELECT * FROM capacity_planning WHERE adaptation_strategy_id = ?');
    const result = stmt.get(strategyId);
    if (result && result.selected_chapters) {
      result.selectedChapters = JSON.parse(result.selected_chapters);
    }
    return result;
  }

  static update(id, data) {
    const fields = [];
    const values = [];

    if (data.selectedChapters !== undefined) {
      fields.push('selected_chapters = ?');
      values.push(JSON.stringify(data.selectedChapters));
    }
    if (data.usedScreenTime !== undefined) {
      fields.push('used_screen_time = ?');
      values.push(data.usedScreenTime);
    }
    if (data.remainingScreenTime !== undefined) {
      fields.push('remaining_screen_time = ?');
      values.push(data.remainingScreenTime);
    }
    if (data.utilizationRate !== undefined) {
      fields.push('utilization_rate = ?');
      values.push(data.utilizationRate);
    }

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);

    const stmt = db.prepare(`
      UPDATE capacity_planning 
      SET ${fields.join(', ')}
      WHERE id = ?
    `);

    stmt.run(...values);
    return this.findById(id);
  }
}

// ================== 叙事重构 DAO ==================

class NarrativeRestructuringDAO {
  static create(adaptationStrategyId, data = {}) {
    const id = uuidv4();

    const stmt = db.prepare(`
      INSERT INTO narrative_restructuring (
        id, adaptation_strategy_id, main_pov, other_povs,
        pacing_curve, opening_strategy, monologue_transformations, plot_adjustments
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      adaptationStrategyId,
      data.mainPOV || '',
      JSON.stringify(data.otherPOVs || []),
      JSON.stringify(data.pacingCurve || []),
      JSON.stringify(data.openingStrategy || {}),
      JSON.stringify(data.monologueTransformations || []),
      JSON.stringify(data.plotAdjustments || [])
    );

    return this.findById(id);
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM narrative_restructuring WHERE id = ?');
    const result = stmt.get(id);
    if (result) {
      result.otherPOVs = JSON.parse(result.other_povs || '[]');
      result.pacingCurve = JSON.parse(result.pacing_curve || '[]');
      result.openingStrategy = JSON.parse(result.opening_strategy || '{}');
      result.monologueTransformations = JSON.parse(result.monologue_transformations || '[]');
      result.plotAdjustments = JSON.parse(result.plot_adjustments || '[]');
    }
    return result;
  }

  static findByStrategyId(strategyId) {
    const stmt = db.prepare('SELECT * FROM narrative_restructuring WHERE adaptation_strategy_id = ?');
    const result = stmt.get(strategyId);
    if (result) {
      result.otherPOVs = JSON.parse(result.other_povs || '[]');
      result.pacingCurve = JSON.parse(result.pacing_curve || '[]');
      result.openingStrategy = JSON.parse(result.opening_strategy || '{}');
      result.monologueTransformations = JSON.parse(result.monologue_transformations || '[]');
      result.plotAdjustments = JSON.parse(result.plot_adjustments || '[]');
    }
    return result;
  }

  static update(id, data) {
    const fields = [];
    const values = [];

    if (data.mainPOV !== undefined) {
      fields.push('main_pov = ?');
      values.push(data.mainPOV);
    }
    if (data.otherPOVs !== undefined) {
      fields.push('other_povs = ?');
      values.push(JSON.stringify(data.otherPOVs));
    }
    if (data.pacingCurve !== undefined) {
      fields.push('pacing_curve = ?');
      values.push(JSON.stringify(data.pacingCurve));
    }
    if (data.openingStrategy !== undefined) {
      fields.push('opening_strategy = ?');
      values.push(JSON.stringify(data.openingStrategy));
    }
    if (data.monologueTransformations !== undefined) {
      fields.push('monologue_transformations = ?');
      values.push(JSON.stringify(data.monologueTransformations));
    }
    if (data.plotAdjustments !== undefined) {
      fields.push('plot_adjustments = ?');
      values.push(JSON.stringify(data.plotAdjustments));
    }

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);

    const stmt = db.prepare(`
      UPDATE narrative_restructuring 
      SET ${fields.join(', ')}
      WHERE id = ?
    `);

    stmt.run(...values);
    return this.findById(id);
  }
}

// ================== 其他模块 DAO (简化版本) ==================

class MediumAdaptationDAO {
  static create(adaptationStrategyId, data = {}) {
    const id = uuidv4();
    const stmt = db.prepare(`
      INSERT INTO medium_adaptation (
        id, adaptation_strategy_id, visual_elements, selected_art_style,
        style_references, highlight_scenes
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      adaptationStrategyId,
      JSON.stringify(data.visualElements || []),
      JSON.stringify(data.selectedArtStyle || {}),
      JSON.stringify(data.styleReferences || []),
      JSON.stringify(data.highlightScenes || [])
    );

    return this.findById(id);
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM medium_adaptation WHERE id = ?');
    return stmt.get(id);
  }

  static findByStrategyId(strategyId) {
    const stmt = db.prepare('SELECT * FROM medium_adaptation WHERE adaptation_strategy_id = ?');
    return stmt.get(strategyId);
  }

  static update(id, data) {
    const fields = [];
    const values = [];

    if (data.visualElements !== undefined) {
      fields.push('visual_elements = ?');
      values.push(JSON.stringify(data.visualElements));
    }
    if (data.selectedArtStyle !== undefined) {
      fields.push('selected_art_style = ?');
      values.push(JSON.stringify(data.selectedArtStyle));
    }
    if (data.styleReferences !== undefined) {
      fields.push('style_references = ?');
      values.push(JSON.stringify(data.styleReferences));
    }
    if (data.highlightScenes !== undefined) {
      fields.push('highlight_scenes = ?');
      values.push(JSON.stringify(data.highlightScenes));
    }

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);

    const stmt = db.prepare(`
      UPDATE medium_adaptation 
      SET ${fields.join(', ')}
      WHERE id = ?
    `);

    stmt.run(...values);
    return this.findById(id);
  }
}

class WorldbuildingDefinitionDAO {
  static create(adaptationStrategyId, data = {}) {
    const id = uuidv4();
    const stmt = db.prepare(`
      INSERT INTO worldbuilding_definition (
        id, adaptation_strategy_id, rules, locations, location_map,
        timeline, faction_structure, presentation_strategy
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      adaptationStrategyId,
      JSON.stringify(data.rules || []),
      JSON.stringify(data.locations || []),
      JSON.stringify(data.locationMap || {}),
      JSON.stringify(data.timeline || {}),
      JSON.stringify(data.factionStructure || {}),
      JSON.stringify(data.presentationStrategy || {})
    );

    return this.findById(id);
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM worldbuilding_definition WHERE id = ?');
    return stmt.get(id);
  }

  static findByStrategyId(strategyId) {
    const stmt = db.prepare('SELECT * FROM worldbuilding_definition WHERE adaptation_strategy_id = ?');
    return stmt.get(strategyId);
  }

  static update(id, data) {
    const fields = [];
    const values = [];

    if (data.rules !== undefined) {
      fields.push('rules = ?');
      values.push(JSON.stringify(data.rules));
    }
    if (data.locations !== undefined) {
      fields.push('locations = ?');
      values.push(JSON.stringify(data.locations));
    }
    if (data.timeline !== undefined) {
      fields.push('timeline = ?');
      values.push(JSON.stringify(data.timeline));
    }
    if (data.factionStructure !== undefined) {
      fields.push('faction_structure = ?');
      values.push(JSON.stringify(data.factionStructure));
    }
    if (data.presentationStrategy !== undefined) {
      fields.push('presentation_strategy = ?');
      values.push(JSON.stringify(data.presentationStrategy));
    }

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);

    const stmt = db.prepare(`
      UPDATE worldbuilding_definition 
      SET ${fields.join(', ')}
      WHERE id = ?
    `);

    stmt.run(...values);
    return this.findById(id);
  }
}

class AnimationStyleDefinitionDAO {
  static create(adaptationStrategyId, data = {}) {
    const id = uuidv4();
    const stmt = db.prepare(`
      INSERT INTO animation_style_definition (
        id, adaptation_strategy_id, style_dimensions, style_proposals,
        color_palette, typography_style, sound_design_direction,
        music_genre, consistency_checklist, style_evolution
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      adaptationStrategyId,
      JSON.stringify(data.styleDimensions || {}),
      JSON.stringify(data.styleProposals || []),
      JSON.stringify(data.colorPalette || {}),
      data.typographyStyle || '',
      data.soundDesignDirection || '',
      JSON.stringify(data.musicGenre || []),
      JSON.stringify(data.consistencyChecklist || []),
      JSON.stringify(data.styleEvolution || {})
    );

    return this.findById(id);
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM animation_style_definition WHERE id = ?');
    return stmt.get(id);
  }

  static findByStrategyId(strategyId) {
    const stmt = db.prepare('SELECT * FROM animation_style_definition WHERE adaptation_strategy_id = ?');
    return stmt.get(strategyId);
  }

  static update(id, data) {
    const fields = [];
    const values = [];

    if (data.styleDimensions !== undefined) {
      fields.push('style_dimensions = ?');
      values.push(JSON.stringify(data.styleDimensions));
    }
    if (data.styleProposals !== undefined) {
      fields.push('style_proposals = ?');
      values.push(JSON.stringify(data.styleProposals));
    }
    if (data.colorPalette !== undefined) {
      fields.push('color_palette = ?');
      values.push(JSON.stringify(data.colorPalette));
    }
    if (data.consistencyChecklist !== undefined) {
      fields.push('consistency_checklist = ?');
      values.push(JSON.stringify(data.consistencyChecklist));
    }
    if (data.styleEvolution !== undefined) {
      fields.push('style_evolution = ?');
      values.push(JSON.stringify(data.styleEvolution));
    }

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);

    const stmt = db.prepare(`
      UPDATE animation_style_definition 
      SET ${fields.join(', ')}
      WHERE id = ?
    `);

    stmt.run(...values);
    return this.findById(id);
  }
}

class PlotStructureDefinitionDAO {
  static create(adaptationStrategyId, data = {}) {
    const id = uuidv4();
    const stmt = db.prepare(`
      INSERT INTO plot_structure_definition (
        id, adaptation_strategy_id, mainline, subplots,
        interweaving, merging_proposals
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      adaptationStrategyId,
      JSON.stringify(data.mainline || {}),
      JSON.stringify(data.subplots || []),
      JSON.stringify(data.interweaving || {}),
      JSON.stringify(data.mergingProposals || [])
    );

    return this.findById(id);
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM plot_structure_definition WHERE id = ?');
    return stmt.get(id);
  }

  static findByStrategyId(strategyId) {
    const stmt = db.prepare('SELECT * FROM plot_structure_definition WHERE adaptation_strategy_id = ?');
    return stmt.get(strategyId);
  }

  static update(id, data) {
    const fields = [];
    const values = [];

    if (data.mainline !== undefined) {
      fields.push('mainline = ?');
      values.push(JSON.stringify(data.mainline));
    }
    if (data.subplots !== undefined) {
      fields.push('subplots = ?');
      values.push(JSON.stringify(data.subplots));
    }
    if (data.interweaving !== undefined) {
      fields.push('interweaving = ?');
      values.push(JSON.stringify(data.interweaving));
    }
    if (data.mergingProposals !== undefined) {
      fields.push('merging_proposals = ?');
      values.push(JSON.stringify(data.mergingProposals));
    }

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);

    const stmt = db.prepare(`
      UPDATE plot_structure_definition 
      SET ${fields.join(', ')}
      WHERE id = ?
    `);

    stmt.run(...values);
    return this.findById(id);
  }
}

class ThemeAndCoreDAO {
  static create(adaptationStrategyId, data = {}) {
    const id = uuidv4();
    const stmt = db.prepare(`
      INSERT INTO theme_and_core (
        id, adaptation_strategy_id, core_theme, theme_description,
        theme_to_content, theme_coherence, value_system, ethics_assessment
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      adaptationStrategyId,
      data.coreTheme || '',
      data.themeDescription || '',
      JSON.stringify(data.themeToContent || []),
      JSON.stringify(data.themeCoherence || {}),
      JSON.stringify(data.valueSystem || {}),
      JSON.stringify(data.ethicsAssessment || {})
    );

    return this.findById(id);
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM theme_and_core WHERE id = ?');
    return stmt.get(id);
  }

  static findByStrategyId(strategyId) {
    const stmt = db.prepare('SELECT * FROM theme_and_core WHERE adaptation_strategy_id = ?');
    return stmt.get(strategyId);
  }

  static update(id, data) {
    const fields = [];
    const values = [];

    if (data.coreTheme !== undefined) {
      fields.push('core_theme = ?');
      values.push(data.coreTheme);
    }
    if (data.themeDescription !== undefined) {
      fields.push('theme_description = ?');
      values.push(data.themeDescription);
    }
    if (data.themeToContent !== undefined) {
      fields.push('theme_to_content = ?');
      values.push(JSON.stringify(data.themeToContent));
    }
    if (data.ethicsAssessment !== undefined) {
      fields.push('ethics_assessment = ?');
      values.push(JSON.stringify(data.ethicsAssessment));
    }

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);

    const stmt = db.prepare(`
      UPDATE theme_and_core 
      SET ${fields.join(', ')}
      WHERE id = ?
    `);

    stmt.run(...values);
    return this.findById(id);
  }
}

class AdaptationDecisionLogDAO {
  static create(adaptationStrategyId, data = {}) {
    const id = uuidv4();
    const stmt = db.prepare(`
      INSERT INTO adaptation_decision_log (
        id, adaptation_strategy_id, module, module_title,
        decision_point, ai_suggestion, user_decision, user_reasoning,
        impact_level, impact_description, alternative_options,
        created_at, decided_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      adaptationStrategyId,
      data.module || 0,
      data.moduleTitle || '',
      data.decisionPoint || '',
      data.aiSuggestion || '',
      data.userDecision || '',
      data.userReasoning || '',
      data.impactLevel || 'medium',
      data.impactDescription || '',
      JSON.stringify(data.alternativeOptions || []),
      new Date().toISOString(),
      data.decidedBy || 'system'
    );

    return this.findById(id);
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM adaptation_decision_log WHERE id = ?');
    return stmt.get(id);
  }

  static findByStrategyId(strategyId) {
    const stmt = db.prepare('SELECT * FROM adaptation_decision_log WHERE adaptation_strategy_id = ? ORDER BY created_at ASC');
    return stmt.all(strategyId);
  }

  static findByModule(strategyId, module) {
    const stmt = db.prepare('SELECT * FROM adaptation_decision_log WHERE adaptation_strategy_id = ? AND module = ?');
    return stmt.all(strategyId, module);
  }
}

module.exports = {
  AdaptationStrategyDAO,
  CapacityPlanningDAO,
  NarrativeRestructuringDAO,
  MediumAdaptationDAO,
  WorldbuildingDefinitionDAO,
  AnimationStyleDefinitionDAO,
  PlotStructureDefinitionDAO,
  ThemeAndCoreDAO,
  AdaptationDecisionLogDAO
};
