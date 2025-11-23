const db = require('./sqlite');

// 创建 API 配置表
const initApiConfigTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS api_configs (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      api_type TEXT NOT NULL,
      model_type TEXT NOT NULL,
      vendor TEXT,                       -- 新增：厂商名称（阿里云、OpenAI等）
      model_series TEXT,                 -- 新增：模型系列（qwen、gpt、claude等）
      category TEXT,                     -- 新增：细分类（voice、music、sound等）
      endpoint TEXT NOT NULL,
      api_key TEXT NOT NULL,
      secret_key TEXT,
      extra_config TEXT,
      enabled INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_api_type ON api_configs(api_type);
    CREATE INDEX IF NOT EXISTS idx_model_type ON api_configs(model_type);
    CREATE INDEX IF NOT EXISTS idx_vendor ON api_configs(vendor);
    CREATE INDEX IF NOT EXISTS idx_category ON api_configs(category);
  `);

  console.log('✅ API配置表初始化完成');
};

class ApiConfigDAO {

  // 数据库字段值映射：将数据库的 'polish' 转换为前端的 'text2text'
  static mapApiTypeFromDb(dbApiType) {
    // 向后兼容：将旧的 'polish' 自动转换为 'text2text'
    if (dbApiType === 'polish') {
      return 'text2text';
    }
    return dbApiType;
  }

  // 前端字段值映射：将前端的 'text2text' 转换为数据库的 'polish'
  static mapApiTypeToDb(frontendApiType) {
    // 暂时保持一致，不做转换
    // 如果需要将 'text2text' 存储为 'polish'，可以在这里实现
    return frontendApiType;
  }

  // 🆕 将数据库记录规范化为统一对象格式（支持新字段）
  static normalizeConfig(config) {
    if (!config) return null;
    
    return {
      id: config.id,
      name: config.name,
      apiType: this.mapApiTypeFromDb(config.api_type),
      modelType: config.model_type,
      vendor: config.vendor,                 // 新增
      modelSeries: config.model_series,      // 新增
      category: config.category,             // 新增
      modelName: config.extra_config && JSON.parse(config.extra_config).model ? JSON.parse(config.extra_config).model : '',
      endpoint: config.endpoint,
      apiKey: config.api_key,
      secretKey: config.secret_key,
      extraConfig: JSON.parse(config.extra_config || '{}'),
      enabled: config.enabled === 1,
      createdAt: config.created_at,
      updatedAt: config.updated_at
    };
  }

  // 创建API配置
  static create(configData) {
    console.log('  [DAO] 开始创建配置...');
    console.log('  [DAO] 输入数据:', JSON.stringify(configData, null, 2));
    
    try {
      const stmt = db.prepare(`
        INSERT INTO api_configs (id, name, api_type, model_type, vendor, model_series, category, endpoint, api_key, secret_key, extra_config, enabled)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      const id = Date.now().toString();
      console.log('  [DAO] 生成ID:', id);
      console.log('  [DAO] 执行 INSERT 语句...');
      
      stmt.run(
        id,
        configData.name,
        configData.apiType,
        configData.modelType,
        configData.vendor,                 // 新增
        configData.modelSeries,            // 新增
        configData.category,               // 新增
        configData.endpoint,
        configData.apiKey,
        configData.secretKey || '',
        JSON.stringify(configData.extraConfig || {}),
        configData.enabled !== false ? 1 : 0
      );
      
      console.log('  [DAO] INSERT 执行成功');
      console.log('  [DAO] 查询新建配置...');
      const result = this.findById(id);
      console.log('  [DAO] 查询结果 ID:', result?.id);
      console.log('  [DAO] 创建完成\n');
      return result;
    } catch (error) {
      console.error('  [DAO] ❌ 创建失败:', error.message);
      console.error('  [DAO] 完整错误:', error);
      throw error;
    }
  }

  // 查找所有API配置
  static findAll() {
    const stmt = db.prepare('SELECT * FROM api_configs ORDER BY api_type, created_at DESC');
    const configs = stmt.all();
    return configs.map(config => this.normalizeConfig(config));
  }

  // 根据 API 类型查找配置
  static findByApiType(apiType) {
    const stmt = db.prepare('SELECT * FROM api_configs WHERE api_type = ? ORDER BY created_at DESC');
    const configs = stmt.all(apiType);
    return configs.map(config => this.normalizeConfig(config));
  }

  // 根据模型类型查找配置
  static findByModelType(modelType) {
    const stmt = db.prepare('SELECT * FROM api_configs WHERE model_type = ? ORDER BY created_at DESC');
    const configs = stmt.all(modelType);
    return configs.map(config => this.normalizeConfig(config));
  }

  // 根据ID查找
  static findById(id) {
    const stmt = db.prepare('SELECT * FROM api_configs WHERE id = ?');
    const config = stmt.get(id);
    return this.normalizeConfig(config);
  }

  // 获取启用的配置
  static findEnabled() {
    const stmt = db.prepare('SELECT * FROM api_configs WHERE enabled = 1 ORDER BY api_type');
    const configs = stmt.all();
    return configs.map(config => this.normalizeConfig(config));
  }

  // 🆕 根据厂商查找配置
  static findByVendor(vendor) {
    const stmt = db.prepare('SELECT * FROM api_configs WHERE vendor = ? ORDER BY created_at DESC');
    const configs = stmt.all(vendor);
    return configs.map(config => this.normalizeConfig(config));
  }

  // 🆕 根据细分类查找配置
  static findByCategory(category) {
    const stmt = db.prepare('SELECT * FROM api_configs WHERE category = ? ORDER BY created_at DESC');
    const configs = stmt.all(category);
    return configs.map(config => this.normalizeConfig(config));
  }

  // 🆕 根据 API 类型和厂商查找配置
  static findByApiTypeAndVendor(apiType, vendor) {
    const stmt = db.prepare('SELECT * FROM api_configs WHERE api_type = ? AND vendor = ? ORDER BY created_at DESC');
    const configs = stmt.all(apiType, vendor);
    return configs.map(config => this.normalizeConfig(config));
  }

  // 更新API配置
  static update(id, configData) {
    console.log('  [DAO] 开始更新配置...');
    console.log('  [DAO] 配置ID:', id);
    console.log('  [DAO] 输入数据:', JSON.stringify(configData, null, 2));
    
    try {
      const stmt = db.prepare(`
        UPDATE api_configs 
        SET name = ?, api_type = ?, model_type = ?, vendor = ?, model_series = ?, category = ?, endpoint = ?, api_key = ?, secret_key = ?, extra_config = ?, enabled = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `);
      
      console.log('  [DAO] 执行 UPDATE 语句...');
      stmt.run(
        configData.name,
        configData.apiType,
        configData.modelType,
        configData.vendor,                 // 新增
        configData.modelSeries,            // 新增
        configData.category,               // 新增
        configData.endpoint,
        configData.apiKey,
        configData.secretKey || '',
        JSON.stringify(configData.extraConfig || {}),
        configData.enabled !== false ? 1 : 0,
        id
      );
      
      console.log('  [DAO] UPDATE 执行成功');
      console.log('  [DAO] 查询更新后的配置...');
      const result = this.findById(id);
      console.log('  [DAO] 查询结果 ID:', result?.id);
      console.log('  [DAO] 更新完成\n');
      return result;
    } catch (error) {
      console.error('  [DAO] ❌ 更新失败:', error.message);
      console.error('  [DAO] 完整错误:', error);
      throw error;
    }
  }

  // 删除API配置
  static delete(id) {
    console.log('  [DAO] 开始削除配置...');
    console.log('  [DAO] 配置ID:', id);
    
    try {
      const stmt = db.prepare('DELETE FROM api_configs WHERE id = ?');
      console.log('  [DAO] 执行 DELETE 语句...');
      const result = stmt.run(id);
      
      console.log('  [DAO] DELETE 执行成功, 威变更改数:', result.changes);
      const success = result.changes > 0;
      if (success) {
        console.log('  [DAO] 配置削除成功\n');
      } else {
        console.log('  [DAO] 配置不存在\n');
      }
      return success;
    } catch (error) {
      console.error('  [DAO] ❌ 削除失败:', error.message);
      console.error('  [DAO] 完整错误:', error);
      throw error;
    }
  }

  // 切换启用状态
  static toggleEnabled(id) {
    const config = this.findById(id);
    if (config) {
      const stmt = db.prepare('UPDATE api_configs SET enabled = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
      stmt.run(config.enabled ? 0 : 1, id);
      return this.findById(id);
    }
    return null;
  }
}

module.exports = {
  initApiConfigTable,
  ApiConfigDAO
};
