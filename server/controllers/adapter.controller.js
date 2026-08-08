const { db } = require('../db/sqlite');
const { v4: uuidv4 } = require('uuid');

const PROVIDER_CAPABILITIES = {
  openai: ['text2text', 'text2image', 'text2voice', 'text2music'],
  alibaba: ['text2text', 'text2image', 'text2video', 'image2video', 'text2voice', 'voiceClone'],
  anthropic: ['text2text'],
  deepseek: ['text2text'],
  comfyui: ['text2image', 'image2image', 'text2video', 'image2video', 'lip2video'],
};

module.exports = {
  listConfigs: (req, res) => {
    const configs = db.prepare('SELECT * FROM api_configs ORDER BY created_at DESC').all();
    res.json(configs.map(parseConfig));
  },

  createConfig: (req, res) => {
    const { name, model_type, api_key, endpoint, model } = req.body;
    if (!name || !model_type || !api_key) {
      return res.status(400).json({ error: 'name, model_type, api_key 不能为空' });
    }

    const id = uuidv4();
    const caps = PROVIDER_CAPABILITIES[model_type] || [];

    db.prepare(`
      INSERT INTO api_configs (id, name, model_type, api_key, endpoint, model, capabilities, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, name, model_type, api_key, endpoint || '', model || '', JSON.stringify(caps), new Date().toISOString(), new Date().toISOString());

    const config = db.prepare('SELECT * FROM api_configs WHERE id = ?').get(id);
    res.status(201).json(parseConfig(config));
  },

  updateConfig: (req, res) => {
    const { name, api_key, endpoint, model } = req.body;
    db.prepare(`
      UPDATE api_configs SET name = ?, api_key = ?, endpoint = ?, model = ?, updated_at = ?
      WHERE id = ?
    `).run(name || '', api_key || '', endpoint || '', model || '', new Date().toISOString(), req.params.configId);

    const config = db.prepare('SELECT * FROM api_configs WHERE id = ?').get(req.params.configId);
    res.json(parseConfig(config));
  },

  removeConfig: (req, res) => {
    db.prepare('DELETE FROM api_configs WHERE id = ?').run(req.params.configId);
    res.json({ success: true });
  },

  testConnection: async (req, res) => {
    const { configId } = req.body;
    const config = db.prepare('SELECT * FROM api_configs WHERE id = ?').get(configId);
    if (!config) return res.status(404).json({ error: '配置未找到' });

    const startTime = Date.now();

    try {
      // 动态加载适配器测试连接
      const AdapterFactory = require('../services/adapters/AdapterFactory');
      const adapter = AdapterFactory.getAdapter(config.model_type);
      const result = await adapter.validateConnection(parseConfig(config));

      res.json({
        success: true,
        latency: Date.now() - startTime,
        capabilities: JSON.parse(config.capabilities || '[]'),
        ...result,
      });
    } catch (err) {
      res.json({
        success: false,
        latency: Date.now() - startTime,
        error: err.message,
      });
    }
  },

  getCapabilities: (req, res) => {
    const caps = PROVIDER_CAPABILITIES[req.params.type] || [];
    res.json({ type: req.params.type, capabilities: caps });
  },

  getCoverage: (req, res) => {
    const configs = db.prepare('SELECT * FROM api_configs').all().map(parseConfig);
    const allCaps = new Set();
    configs.forEach((c) => (c.capabilities || []).forEach((cap) => allCaps.add(cap)));
    const total = 10;
    res.json({
      covered: allCaps.size,
      total,
      percentage: Math.round((allCaps.size / total) * 100),
      missing: ['text2text', 'text2image', 'image2image', 'text2video', 'image2video', 'text2voice', 'voiceClone', 'text2music', 'text2sound', 'lip2video'].filter((s) => !allCaps.has(s)),
    });
  },

  // 通用 AI 服务调用（前端直接调用适配器）
  callAIService: async (req, res) => {
    const { scenario, prompt } = req.body;
    if (!scenario || !prompt) {
      return res.status(400).json({ error: 'scenario 和 prompt 不能为空' });
    }

    // 获取最佳可用配置
    const configs = db.prepare("SELECT * FROM api_configs WHERE status = 'active'").all().map(parseConfig);
    const supported = configs.find((c) => (c.capabilities || []).includes(scenario));
    if (!supported) {
      return res.status(400).json({ error: `没有支持 ${scenario} 的 API 配置` });
    }

    try {
      const orchestrator = require('../services/orchestrator');
      const content = await orchestrator.callAI(supported, prompt);
      res.json({ content, model_type: supported.model_type });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },
};

function parseConfig(config) {
  if (!config) return config;
  if (config.capabilities && typeof config.capabilities === 'string') {
    try { config.capabilities = JSON.parse(config.capabilities); } catch { config.capabilities = []; }
  }
  return config;
}
