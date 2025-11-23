const fs = require('fs');
const path = require('path');

/**
 * ComfyUI 工作流预设管理器
 * 支持预设的保存、加载、删除、导入、导出
 */
class PresetManager {
  constructor(presetDir = path.join(__dirname, '../../data/presets')) {
    this.presetDir = presetDir;
    this.presetsCache = null;
    this.ensurePresetsDir();
  }

  /**
   * 确保预设目录存在
   */
  ensurePresetsDir() {
    if (!fs.existsSync(this.presetDir)) {
      fs.mkdirSync(this.presetDir, { recursive: true });
    }
  }

  /**
   * 保存预设
   */
  savePreset(presetData) {
    const {
      name,
      workflowId,
      parameters = {},
      loraConfig = {},
      controlNetConfig = {},
      nodeMapping = {},
      description = '',
      tags = []
    } = presetData;

    // 验证必填字段
    if (!name || !name.trim()) {
      throw new Error('预设名称不能为空');
    }

    if (!workflowId || !workflowId.trim()) {
      throw new Error('工作流ID不能为空');
    }

    const presetId = this._generatePresetId();
    const preset = {
      id: presetId,
      name: name.trim(),
      workflowId,
      description: description.trim(),
      tags: Array.isArray(tags) ? tags : [],
      parameters,
      loraConfig,
      controlNetConfig,
      nodeMapping,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      const presetPath = path.join(this.presetDir, `${presetId}.json`);
      fs.writeFileSync(presetPath, JSON.stringify(preset, null, 2), 'utf-8');
      
      // 清除缓存
      this.presetsCache = null;

      console.log(`✅ 预设已保存: ${name} (ID: ${presetId})`);
      return preset;
    } catch (error) {
      throw new Error(`保存预设失败: ${error.message}`);
    }
  }

  /**
   * 更新预设
   */
  updatePreset(presetId, presetData) {
    const existingPreset = this.getPreset(presetId);
    if (!existingPreset) {
      throw new Error(`预设不存在: ${presetId}`);
    }

    const updatedPreset = {
      ...existingPreset,
      ...presetData,
      id: presetId, // 保持ID不变
      createdAt: existingPreset.createdAt, // 保持创建时间
      updatedAt: new Date().toISOString()
    };

    try {
      const presetPath = path.join(this.presetDir, `${presetId}.json`);
      fs.writeFileSync(presetPath, JSON.stringify(updatedPreset, null, 2), 'utf-8');
      
      // 清除缓存
      this.presetsCache = null;

      console.log(`✅ 预设已更新: ${updatedPreset.name}`);
      return updatedPreset;
    } catch (error) {
      throw new Error(`更新预设失败: ${error.message}`);
    }
  }

  /**
   * 获取单个预设
   */
  getPreset(presetId) {
    try {
      const presetPath = path.join(this.presetDir, `${presetId}.json`);
      if (!fs.existsSync(presetPath)) {
        return null;
      }
      const content = fs.readFileSync(presetPath, 'utf-8');
      return JSON.parse(content);
    } catch (error) {
      console.error(`读取预设失败: ${error.message}`);
      return null;
    }
  }

  /**
   * 获取所有预设
   */
  getAllPresets() {
    if (this.presetsCache) {
      return this.presetsCache;
    }

    try {
      const presets = [];
      const files = fs.readdirSync(this.presetDir);

      files.forEach(file => {
        if (file.endsWith('.json')) {
          const presetId = file.replace('.json', '');
          const preset = this.getPreset(presetId);
          if (preset) {
            presets.push(preset);
          }
        }
      });

      // 按创建时间倒序排序
      presets.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      
      this.presetsCache = presets;
      return presets;
    } catch (error) {
      console.error(`获取预设列表失败: ${error.message}`);
      return [];
    }
  }

  /**
   * 按工作流ID获取预设
   */
  getPresetsByWorkflow(workflowId) {
    const allPresets = this.getAllPresets();
    return allPresets.filter(p => p.workflowId === workflowId);
  }

  /**
   * 按标签获取预设
   */
  getPresetsByTags(tags) {
    const allPresets = this.getAllPresets();
    if (!Array.isArray(tags) || tags.length === 0) {
      return allPresets;
    }
    
    return allPresets.filter(preset => 
      tags.some(tag => preset.tags && preset.tags.includes(tag))
    );
  }

  /**
   * 删除预设
   */
  deletePreset(presetId) {
    try {
      const presetPath = path.join(this.presetDir, `${presetId}.json`);
      if (!fs.existsSync(presetPath)) {
        throw new Error(`预设不存在: ${presetId}`);
      }

      const preset = this.getPreset(presetId);
      fs.unlinkSync(presetPath);
      
      // 清除缓存
      this.presetsCache = null;

      console.log(`✅ 预设已删除: ${preset?.name || presetId}`);
      return { success: true, presetId };
    } catch (error) {
      throw new Error(`删除预设失败: ${error.message}`);
    }
  }

  /**
   * 清空所有预设
   */
  clearAllPresets() {
    try {
      const files = fs.readdirSync(this.presetDir);
      let deletedCount = 0;

      files.forEach(file => {
        if (file.endsWith('.json')) {
          fs.unlinkSync(path.join(this.presetDir, file));
          deletedCount++;
        }
      });

      this.presetsCache = null;
      console.log(`✅ 已清空所有预设 (共删除 ${deletedCount} 个)`);
      
      return { success: true, deletedCount };
    } catch (error) {
      throw new Error(`清空预设失败: ${error.message}`);
    }
  }

  /**
   * 导出预设为JSON
   */
  exportPreset(presetId) {
    const preset = this.getPreset(presetId);
    if (!preset) {
      throw new Error(`预设不存在: ${presetId}`);
    }

    return {
      ...preset,
      exportedAt: new Date().toISOString()
    };
  }

  /**
   * 导入预设
   */
  importPreset(presetData) {
    // 移除ID和时间戳，使用新的
    const { id, createdAt, updatedAt, ...importData } = presetData;
    return this.savePreset(importData);
  }

  /**
   * 获取预设统计信息
   */
  getStatistics() {
    const allPresets = this.getAllPresets();
    const workflowCount = new Set(allPresets.map(p => p.workflowId)).size;
    const tagCount = new Set(allPresets.flatMap(p => p.tags || [])).size;

    return {
      totalPresets: allPresets.length,
      totalWorkflows: workflowCount,
      totalTags: tagCount,
      byWorkflow: this._countByWorkflow(allPresets),
      byTag: this._countByTag(allPresets)
    };
  }

  /**
   * 生成预设ID
   */
  _generatePresetId() {
    return `preset_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 按工作流计数
   */
  _countByWorkflow(presets) {
    const count = {};
    presets.forEach(p => {
      count[p.workflowId] = (count[p.workflowId] || 0) + 1;
    });
    return count;
  }

  /**
   * 按标签计数
   */
  _countByTag(presets) {
    const count = {};
    presets.forEach(p => {
      (p.tags || []).forEach(tag => {
        count[tag] = (count[tag] || 0) + 1;
      });
    });
    return count;
  }

  /**
   * 复制预设
   */
  duplicatePreset(presetId, newName) {
    const original = this.getPreset(presetId);
    if (!original) {
      throw new Error(`预设不存在: ${presetId}`);
    }

    const { id, createdAt, updatedAt, ...presetData } = original;
    return this.savePreset({
      ...presetData,
      name: newName || `${original.name} (副本)`
    });
  }

  /**
   * 搜索预设
   */
  searchPresets(keyword) {
    const allPresets = this.getAllPresets();
    const lowerKeyword = keyword.toLowerCase();

    return allPresets.filter(p =>
      p.name.toLowerCase().includes(lowerKeyword) ||
      p.description.toLowerCase().includes(lowerKeyword) ||
      p.workflowId.toLowerCase().includes(lowerKeyword) ||
      (p.tags || []).some(tag => tag.toLowerCase().includes(lowerKeyword))
    );
  }
}

module.exports = PresetManager;

