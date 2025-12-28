const db = require('./sqlite');

/**
 * 全局资产管理DAO
 * 负责资产版本、依赖关系、选择记录的数据操作
 */
class GlobalAssetDAO {
  /**
   * 为资产创建版本记录
   */
  static createAssetVersion(assetId, novelId, stepNumber, versionData) {
    try {
      const versionId = `av_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      // 查询该资产已有的版本数
      const existingVersions = db.prepare(`
        SELECT COUNT(*) as count FROM asset_versions WHERE asset_id = ?
      `).get(assetId);
      const versionNumber = (existingVersions?.count || 0) + 1;

      const stmt = db.prepare(`
        INSERT INTO asset_versions (
          id, asset_id, version_number, novel_id, step_number, 
          source_type, content_hash, metadata, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const contentHash = this._generateHash(JSON.stringify(versionData));
      const metadata = JSON.stringify(versionData.metadata || {});

      stmt.run(
        versionId,
        assetId,
        versionNumber,
        novelId,
        stepNumber,
        versionData.sourceType || 'extracted',
        contentHash,
        metadata,
        versionData.createdBy || 'system'
      );

      return this.getAssetVersionById(versionId);
    } catch (error) {
      console.error('❌ 创建资产版本失败:', error.message);
      throw error;
    }
  }

  /**
   * 获取资产的所有版本
   */
  static getAssetVersions(assetId, novelId = null) {
    try {
      let query = `
        SELECT * FROM asset_versions 
        WHERE asset_id = ?
      `;
      const params = [assetId];

      if (novelId) {
        query += ` AND novel_id = ?`;
        params.push(novelId);
      }

      query += ` ORDER BY version_number DESC`;
      
      const stmt = db.prepare(query);
      const versions = stmt.all(...params);
      
      return versions.map(v => this._normalizeVersion(v));
    } catch (error) {
      console.error('❌ 查询资产版本失败:', error.message);
      throw error;
    }
  }

  /**
   * 获取单个资产版本
   */
  static getAssetVersionById(versionId) {
    try {
      const stmt = db.prepare(`
        SELECT * FROM asset_versions WHERE id = ?
      `);
      const version = stmt.get(versionId);
      return version ? this._normalizeVersion(version) : null;
    } catch (error) {
      console.error('❌ 查询资产版本失败:', error.message);
      throw error;
    }
  }

  /**
   * 获取某步骤的所有资产版本
   */
  static getAssetsByStep(novelId, stepNumber) {
    try {
      const stmt = db.prepare(`
        SELECT DISTINCT av.*, a.name, a.category, a.description
        FROM asset_versions av
        JOIN assets a ON av.asset_id = a.id
        WHERE av.novel_id = ? AND av.step_number = ?
        ORDER BY av.created_at DESC
      `);
      
      const versions = stmt.all(novelId, stepNumber);
      return versions.map(v => this._normalizeVersion(v));
    } catch (error) {
      console.error('❌ 查询步骤资产失败:', error.message);
      throw error;
    }
  }

  /**
   * 创建资产依赖关系
   */
  static createDependency(dependentAssetId, dependencyAssetId, dependencyType, novelId) {
    try {
      const depId = `dep_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      const stmt = db.prepare(`
        INSERT OR IGNORE INTO asset_dependencies (
          id, dependent_asset_id, dependency_asset_id, dependency_type, novel_id
        ) VALUES (?, ?, ?, ?, ?)
      `);

      stmt.run(depId, dependentAssetId, dependencyAssetId, dependencyType || 'related', novelId);
      return this.getDependency(depId);
    } catch (error) {
      console.error('❌ 创建资产依赖失败:', error.message);
      throw error;
    }
  }

  /**
   * 获取资产的所有依赖
   */
  static getAssetDependencies(assetId, novelId = null) {
    try {
      let query = `
        SELECT ad.*, 
               a1.name as dependent_asset_name,
               a2.name as dependency_asset_name,
               a2.category, a2.description
        FROM asset_dependencies ad
        JOIN assets a1 ON ad.dependent_asset_id = a1.id
        JOIN assets a2 ON ad.dependency_asset_id = a2.id
        WHERE ad.dependent_asset_id = ?
      `;
      const params = [assetId];

      if (novelId) {
        query += ` AND ad.novel_id = ?`;
        params.push(novelId);
      }

      const stmt = db.prepare(query);
      return stmt.all(...params);
    } catch (error) {
      console.error('❌ 查询资产依赖失败:', error.message);
      throw error;
    }
  }

  /**
   * 获取依赖某资产的所有资产
   */
  static getDependentAssets(assetId, novelId = null) {
    try {
      let query = `
        SELECT ad.*, 
               a1.name as dependent_asset_name,
               a2.name as dependency_asset_name,
               a1.category, a1.description
        FROM asset_dependencies ad
        JOIN assets a1 ON ad.dependent_asset_id = a1.id
        JOIN assets a2 ON ad.dependency_asset_id = a2.id
        WHERE ad.dependency_asset_id = ?
      `;
      const params = [assetId];

      if (novelId) {
        query += ` AND ad.novel_id = ?`;
        params.push(novelId);
      }

      const stmt = db.prepare(query);
      return stmt.all(...params);
    } catch (error) {
      console.error('❌ 查询依赖资产失败:', error.message);
      throw error;
    }
  }

  /**
   * 删除依赖关系
   */
  static deleteDependency(dependencyId) {
    try {
      const stmt = db.prepare(`
        DELETE FROM asset_dependencies WHERE id = ?
      `);
      const result = stmt.run(dependencyId);
      return result.changes > 0;
    } catch (error) {
      console.error('❌ 删除资产依赖失败:', error.message);
      throw error;
    }
  }

  /**
   * 记录资产选择
   */
  static recordAssetSelection(novelId, stepNumber, assetId, selectionData) {
    try {
      const selectionId = `sel_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      const stmt = db.prepare(`
        INSERT INTO asset_selections (
          id, novel_id, step_number, asset_id, asset_version_id,
          selection_type, selector_type, selected_by, confidence_score, metadata
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      stmt.run(
        selectionId,
        novelId,
        stepNumber,
        assetId,
        selectionData.assetVersionId || null,
        selectionData.selectionType || 'manual',
        selectionData.selectorType || 'user',
        selectionData.selectedBy || 'unknown',
        selectionData.confidenceScore || 1.0,
        JSON.stringify(selectionData.metadata || {})
      );

      return this.getAssetSelection(selectionId);
    } catch (error) {
      console.error('❌ 记录资产选择失败:', error.message);
      throw error;
    }
  }

  /**
   * 获取单个选择记录
   */
  static getAssetSelection(selectionId) {
    try {
      const stmt = db.prepare(`
        SELECT * FROM asset_selections WHERE id = ?
      `);
      const selection = stmt.get(selectionId);
      return selection ? this._normalizeSelection(selection) : null;
    } catch (error) {
      console.error('❌ 查询选择记录失败:', error.message);
      throw error;
    }
  }

  /**
   * 获取某步骤的所有选择记录
   */
  static getStepSelections(novelId, stepNumber) {
    try {
      const stmt = db.prepare(`
        SELECT sel.*, a.name, a.category, a.description,
               av.version_number
        FROM asset_selections sel
        LEFT JOIN assets a ON sel.asset_id = a.id
        LEFT JOIN asset_versions av ON sel.asset_version_id = av.id
        WHERE sel.novel_id = ? AND sel.step_number = ?
        ORDER BY sel.created_at DESC
      `);

      const selections = stmt.all(novelId, stepNumber);
      return selections.map(s => this._normalizeSelection(s));
    } catch (error) {
      console.error('❌ 查询步骤选择失败:', error.message);
      throw error;
    }
  }

  /**
   * 获取资产的所有选择记录
   */
  static getAssetSelections(assetId, novelId = null) {
    try {
      let query = `
        SELECT sel.*, a.name, a.category, a.description
        FROM asset_selections sel
        LEFT JOIN assets a ON sel.asset_id = a.id
        WHERE sel.asset_id = ?
      `;
      const params = [assetId];

      if (novelId) {
        query += ` AND sel.novel_id = ?`;
        params.push(novelId);
      }

      query += ` ORDER BY sel.step_number, sel.created_at DESC`;
      
      const stmt = db.prepare(query);
      return stmt.all(...params).map(s => this._normalizeSelection(s));
    } catch (error) {
      console.error('❌ 查询资产选择失败:', error.message);
      throw error;
    }
  }

  /**
   * 删除选择记录
   */
  static deleteSelection(selectionId) {
    try {
      const stmt = db.prepare(`
        DELETE FROM asset_selections WHERE id = ?
      `);
      const result = stmt.run(selectionId);
      return result.changes > 0;
    } catch (error) {
      console.error('❌ 删除选择记录失败:', error.message);
      throw error;
    }
  }

  /**
   * 获取跨步骤的资产流转链
   * 用于分析资产从第几步生成，到第几步使用
   */
  static getAssetChain(assetId, novelId) {
    try {
      const stmt = db.prepare(`
        SELECT 
          'version' as chain_type,
          av.step_number,
          av.version_number,
          av.created_at,
          'generated' as action
        FROM asset_versions av
        WHERE av.asset_id = ? AND av.novel_id = ?
        
        UNION ALL
        
        SELECT
          'selection' as chain_type,
          sel.step_number,
          NULL as version_number,
          sel.created_at,
          'used' as action
        FROM asset_selections sel
        WHERE sel.asset_id = ? AND sel.novel_id = ?
        
        ORDER BY step_number, created_at
      `);

      return stmt.all(assetId, novelId, assetId, novelId);
    } catch (error) {
      console.error('❌ 查询资产链失败:', error.message);
      throw error;
    }
  }

  /**
   * 规范化版本数据
   */
  static _normalizeVersion(version) {
    if (!version) return null;

    let metadata = {};
    try {
      if (typeof version.metadata === 'string') {
        metadata = JSON.parse(version.metadata);
      } else {
        metadata = version.metadata || {};
      }
    } catch (e) {
      metadata = {};
    }

    return {
      id: version.id,
      assetId: version.asset_id,
      versionNumber: version.version_number,
      novelId: version.novel_id,
      stepNumber: version.step_number,
      sourceType: version.source_type,
      contentHash: version.content_hash,
      metadata: metadata,
      createdAt: version.created_at,
      createdBy: version.created_by,
      // 包含资产名称和分类（如果有）
      assetName: version.name,
      assetCategory: version.category,
      assetDescription: version.description
    };
  }

  /**
   * 规范化选择数据
   */
  static _normalizeSelection(selection) {
    if (!selection) return null;

    let metadata = {};
    try {
      if (typeof selection.metadata === 'string') {
        metadata = JSON.parse(selection.metadata);
      } else {
        metadata = selection.metadata || {};
      }
    } catch (e) {
      metadata = {};
    }

    return {
      id: selection.id,
      novelId: selection.novel_id,
      stepNumber: selection.step_number,
      assetId: selection.asset_id,
      assetVersionId: selection.asset_version_id,
      selectionType: selection.selection_type,
      selectorType: selection.selector_type,
      selectedBy: selection.selected_by,
      confidenceScore: selection.confidence_score,
      metadata: metadata,
      createdAt: selection.created_at,
      updatedAt: selection.updated_at,
      // 包含资产信息
      assetName: selection.name,
      assetCategory: selection.category,
      assetDescription: selection.description,
      versionNumber: selection.version_number
    };
  }

  /**
   * 生成内容哈希（用于版本检测）
   */
  static _generateHash(content) {
    const crypto = require('crypto');
    return crypto.createHash('md5').update(content).digest('hex');
  }

  /**
   * 查询某个小说在某步骤可用的资产列表
   * （包括来自前面步骤的所有资产）
   */
  static getAvailableAssetsForStep(novelId, currentStep) {
    try {
      const stmt = db.prepare(`
        SELECT DISTINCT 
          av.asset_id,
          a.name,
          a.category,
          a.description,
          a.prompt,
          MAX(av.version_number) as latest_version,
          MAX(av.step_number) as generated_at_step,
          MAX(av.created_at) as last_updated
        FROM asset_versions av
        JOIN assets a ON av.asset_id = a.id
        WHERE av.novel_id = ? AND av.step_number < ?
        GROUP BY av.asset_id
        ORDER BY av.step_number DESC, a.category, a.name
      `);

      return stmt.all(novelId, currentStep);
    } catch (error) {
      console.error('❌ 查询可用资产失败:', error.message);
      throw error;
    }
  }

  /**
   * 清理资产历史
   * 保留最新的N个版本，删除旧版本
   */
  static cleanupOldVersions(assetId, keepVersions = 3) {
    try {
      const stmt = db.prepare(`
        DELETE FROM asset_versions
        WHERE asset_id = ? AND version_number <= (
          SELECT MAX(version_number) - ? FROM asset_versions WHERE asset_id = ?
        )
      `);

      const result = stmt.run(assetId, keepVersions, assetId);
      return result.changes;
    } catch (error) {
      console.error('❌ 清理旧版本失败:', error.message);
      throw error;
    }
  }
}

module.exports = GlobalAssetDAO;
