/**
 * 数据库迁移：创建第二步改编策略所需的表
 * 执行时间：Phase 2
 */

const db = require('../sqlite');

function createAdaptationStrategyTables() {
  console.log('🔧 创建改编策略相关表...');

  try {
    // 1. 主表：adaptationStrategy
    db.exec(`
      CREATE TABLE IF NOT EXISTS adaptation_strategies (
        id TEXT PRIMARY KEY,
        novel_id TEXT NOT NULL,
        
        -- 基础信息
        medium_type TEXT DEFAULT 'series12', -- movie | short | series12 | series24 | series52
        target_audience TEXT, -- children | teen | adult | all
        status TEXT DEFAULT 'draft', -- draft | in_progress | review | finalized
        
        -- 模块完成状态
        module1_capacity_completed INTEGER DEFAULT 0,
        module2_narrative_completed INTEGER DEFAULT 0,
        module3_medium_completed INTEGER DEFAULT 0,
        module4_worldbuilding_completed INTEGER DEFAULT 0,
        module5_style_completed INTEGER DEFAULT 0,
        module6_plot_completed INTEGER DEFAULT 0,
        module7_theme_completed INTEGER DEFAULT 0,
        
        -- 输出
        final_document_path TEXT,
        exported_at DATETIME,
        
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        created_by TEXT,
        
        FOREIGN KEY (novel_id) REFERENCES novels(id) ON DELETE CASCADE
      )
    `);
    console.log('✅ 创建表: adaptation_strategies');

    // 2. 模块1：容量规划
    db.exec(`
      CREATE TABLE IF NOT EXISTS capacity_planning (
        id TEXT PRIMARY KEY,
        adaptation_strategy_id TEXT NOT NULL,
        
        medium_type TEXT,
        estimated_duration INTEGER, -- 分钟数
        total_scenes INTEGER,
        
        -- 章节取舍（JSON格式）
        selected_chapters TEXT, -- JSON array
        
        -- 容量统计
        used_screen_time INTEGER DEFAULT 0,
        remaining_screen_time INTEGER DEFAULT 0,
        utilization_rate REAL DEFAULT 0,
        
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        
        FOREIGN KEY (adaptation_strategy_id) REFERENCES adaptation_strategies(id) ON DELETE CASCADE
      )
    `);
    console.log('✅ 创建表: capacity_planning');

    // 3. 模块2：叙事重构
    db.exec(`
      CREATE TABLE IF NOT EXISTS narrative_restructuring (
        id TEXT PRIMARY KEY,
        adaptation_strategy_id TEXT NOT NULL,
        
        -- POV策略
        main_pov TEXT,
        other_povs TEXT, -- JSON
        
        -- 节奏设计
        pacing_curve TEXT, -- JSON
        opening_strategy TEXT, -- JSON
        
        -- 心理描写转化
        monologue_transformations TEXT, -- JSON
        
        -- 情节增删
        plot_adjustments TEXT, -- JSON
        
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        
        FOREIGN KEY (adaptation_strategy_id) REFERENCES adaptation_strategies(id) ON DELETE CASCADE
      )
    `);
    console.log('✅ 创建表: narrative_restructuring');

    // 4. 模块3：载体适配
    db.exec(`
      CREATE TABLE IF NOT EXISTS medium_adaptation (
        id TEXT PRIMARY KEY,
        adaptation_strategy_id TEXT NOT NULL,
        
        -- 视觉化清单
        visual_elements TEXT, -- JSON
        
        -- 美术风格
        selected_art_style TEXT, -- JSON
        
        -- 参考图库
        style_references TEXT, -- JSON
        
        -- 高光场景强化
        highlight_scenes TEXT, -- JSON
        
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        
        FOREIGN KEY (adaptation_strategy_id) REFERENCES adaptation_strategies(id) ON DELETE CASCADE
      )
    `);
    console.log('✅ 创建表: medium_adaptation');

    // 5. 模块4：世界观确立
    db.exec(`
      CREATE TABLE IF NOT EXISTS worldbuilding_definition (
        id TEXT PRIMARY KEY,
        adaptation_strategy_id TEXT NOT NULL,
        
        -- 规则库
        rules TEXT, -- JSON
        
        -- 地理与地点
        locations TEXT, -- JSON
        location_map TEXT, -- JSON
        
        -- 时间线与历史
        timeline TEXT, -- JSON
        
        -- 势力/阶级结构
        faction_structure TEXT, -- JSON
        
        -- 世界观展现策略
        presentation_strategy TEXT, -- JSON
        
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        
        FOREIGN KEY (adaptation_strategy_id) REFERENCES adaptation_strategies(id) ON DELETE CASCADE
      )
    `);
    console.log('✅ 创建表: worldbuilding_definition');

    // 6. 模块5：动画风格定位
    db.exec(`
      CREATE TABLE IF NOT EXISTS animation_style_definition (
        id TEXT PRIMARY KEY,
        adaptation_strategy_id TEXT NOT NULL,
        
        -- 多维度风格定义
        style_dimensions TEXT, -- JSON
        
        -- 风格匹配矩阵
        style_proposals TEXT, -- JSON
        
        -- 详细的视觉参考
        color_palette TEXT, -- JSON
        typography_style TEXT,
        sound_design_direction TEXT,
        music_genre TEXT, -- JSON array
        
        -- 风格一致性清单
        consistency_checklist TEXT, -- JSON
        
        -- 风格演变
        style_evolution TEXT, -- JSON
        
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        
        FOREIGN KEY (adaptation_strategy_id) REFERENCES adaptation_strategies(id) ON DELETE CASCADE
      )
    `);
    console.log('✅ 创建表: animation_style_definition');

    // 7. 模块6：主线与支线管理
    db.exec(`
      CREATE TABLE IF NOT EXISTS plot_structure_definition (
        id TEXT PRIMARY KEY,
        adaptation_strategy_id TEXT NOT NULL,
        
        -- 主线定义
        mainline TEXT, -- JSON
        
        -- 支线清单
        subplots TEXT, -- JSON
        
        -- 主支线交织
        interweaving TEXT, -- JSON
        
        -- 支线融合方案
        merging_proposals TEXT, -- JSON
        
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        
        FOREIGN KEY (adaptation_strategy_id) REFERENCES adaptation_strategies(id) ON DELETE CASCADE
      )
    `);
    console.log('✅ 创建表: plot_structure_definition');

    // 8. 模块7：主题与内核
    db.exec(`
      CREATE TABLE IF NOT EXISTS theme_and_core (
        id TEXT PRIMARY KEY,
        adaptation_strategy_id TEXT NOT NULL,
        
        -- 核心主题
        core_theme TEXT,
        theme_description TEXT,
        
        -- 主题与内容的映射
        theme_to_content TEXT, -- JSON
        
        -- 主题凝聚度
        theme_coherence TEXT, -- JSON
        
        -- 价值观体系
        value_system TEXT, -- JSON
        
        -- 伦理评估
        ethics_assessment TEXT, -- JSON
        
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        
        FOREIGN KEY (adaptation_strategy_id) REFERENCES adaptation_strategies(id) ON DELETE CASCADE
      )
    `);
    console.log('✅ 创建表: theme_and_core');

    // 9. 改编决策日志
    db.exec(`
      CREATE TABLE IF NOT EXISTS adaptation_decision_log (
        id TEXT PRIMARY KEY,
        adaptation_strategy_id TEXT NOT NULL,
        
        module INTEGER, -- 1-7
        module_title TEXT,
        
        decision_point TEXT,
        ai_suggestion TEXT,
        user_decision TEXT,
        user_reasoning TEXT,
        
        impact_level TEXT, -- high | medium | low
        impact_description TEXT,
        
        alternative_options TEXT, -- JSON
        
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        decided_at DATETIME,
        decided_by TEXT,
        
        FOREIGN KEY (adaptation_strategy_id) REFERENCES adaptation_strategies(id) ON DELETE CASCADE
      )
    `);
    console.log('✅ 创建表: adaptation_decision_log');

    // 创建索引
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_adaptation_novel ON adaptation_strategies(novel_id);
      CREATE INDEX IF NOT EXISTS idx_capacity_strategy ON capacity_planning(adaptation_strategy_id);
      CREATE INDEX IF NOT EXISTS idx_narrative_strategy ON narrative_restructuring(adaptation_strategy_id);
      CREATE INDEX IF NOT EXISTS idx_medium_strategy ON medium_adaptation(adaptation_strategy_id);
      CREATE INDEX IF NOT EXISTS idx_worldbuilding_strategy ON worldbuilding_definition(adaptation_strategy_id);
      CREATE INDEX IF NOT EXISTS idx_style_strategy ON animation_style_definition(adaptation_strategy_id);
      CREATE INDEX IF NOT EXISTS idx_plot_strategy ON plot_structure_definition(adaptation_strategy_id);
      CREATE INDEX IF NOT EXISTS idx_theme_strategy ON theme_and_core(adaptation_strategy_id);
      CREATE INDEX IF NOT EXISTS idx_decision_log_strategy ON adaptation_decision_log(adaptation_strategy_id);
      CREATE INDEX IF NOT EXISTS idx_decision_log_module ON adaptation_decision_log(module);
    `);
    console.log('✅ 创建索引');

    console.log('✅ 改编策略表创建完成！');
    return true;

  } catch (error) {
    console.error('❌ 创建改编策略表失败:', error.message);
    throw error;
  }
}

module.exports = {
  up: createAdaptationStrategyTables,
  name: '002_adaptation_strategy_tables'
};
