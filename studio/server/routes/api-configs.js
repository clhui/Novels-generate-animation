/**
 * API 配置路由
 */
const { Router } = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const ai = require('../services/aiClient');
const comfyuiClient = require('../services/comfyuiClient');
const { saveRemoteToUploads, saveBufferToUploads } = require('../services/fileStorage');
const { capabilityMetas, mediaAggregate, computeIgnored, providerOf, buildInjectableParams } = require('../services/paramRegistry');
const axios = require('axios');

const router = Router();

/**
 * 把异常转成可读错误信息：axios 的网络错误只有"Request failed with status code 400"，
 * 上游（Agnes/OpenAI 等）的真实错误在 e.response.data 里，尽量透出。
 */
function describeError(e) {
  let msg = e.message || String(e);
  const data = e.response?.data;
  if (typeof data === 'string' && data.trim()) {
    msg = `${msg}（${data.trim().slice(0, 500)}）`;
  } else if (data?.error?.message) {
    msg = `${msg}（${data.error.message.slice(0, 500)}）`;
  } else if (data?.message) {
    msg = `${msg}（${data.message.slice(0, 500)}）`;
  }
  return msg;
}

// 配置列表
router.get('/', (req, res) => {
  res.json(ai.getAllConfigs());
});

// 内置能力清单（默认项，用户可在「能力管理」增删改排序；settings 覆盖合并，仿 scenario_rules）
// 默认项现派生自 paramRegistry.CAPABILITIES（唯一注册表），本页不再自行维护键/名/图标/顺序。

// 能力清单：默认 + 用户自定义合并（按 key，用户项覆盖默认项；纯新增项追加）
router.get('/capabilities', (req, res) => {
  res.json(capabilityMetas());
});

// 保存能力清单（整体覆盖，含新增项；用户项覆盖默认项）
router.put('/capabilities', (req, res) => {
  const settingsService = require('../services/settingsService');
  const list = Array.isArray(req.body) ? req.body : (req.body?.list || []);
  settingsService.set('capabilities', JSON.stringify(list));
  res.json(capabilityMetas());
});

// 重置能力清单为默认
router.delete('/capabilities', (req, res) => {
  const settingsService = require('../services/settingsService');
  settingsService.set('capabilities', '');
  res.json(capabilityMetas());
});

// 各能力当前生效配置（默认优先）——供全局模型切换器展示
router.get('/effective', (req, res) => {
  res.json(ai.getEffectiveConfigs());
});

// 设为某能力的默认配置（同能力互斥）
router.post('/:id/default', (req, res) => {
  const cfg = db.prepare('SELECT * FROM api_configs WHERE id = ?').get(req.params.id);
  if (!cfg) return res.status(404).json({ error: '配置不存在' });
  // 同能力其他配置取消默认
  db.prepare('UPDATE api_configs SET is_default = 0, updated_at = datetime(\'now\',\'localtime\') WHERE api_type = ? AND id != ?')
    .run(cfg.api_type, cfg.id);
  db.prepare('UPDATE api_configs SET is_default = 1, enabled = 1, updated_at = datetime(\'now\',\'localtime\') WHERE id = ?')
    .run(cfg.id);
  res.json({ ok: true, api_type: cfg.api_type, id: cfg.id });
});

// 新增配置
router.post('/', (req, res) => {
  const { name, api_type, model_type, endpoint, api_key, secret_key, extra_config, enabled } = req.body || {};
  if (!name || !api_type) return res.status(400).json({ error: 'name 和 api_type 不能为空' });

  const id = uuidv4();
  db.prepare(`
    INSERT INTO api_configs (id, name, api_type, model_type, endpoint, api_key, secret_key, extra_config, enabled)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, name, api_type, model_type || '', endpoint || '', api_key || '', secret_key || '',
    typeof extra_config === 'object' ? JSON.stringify(extra_config) : (extra_config || '{}'),
    enabled === 0 ? 0 : 1);

  res.status(201).json(db.prepare('SELECT * FROM api_configs WHERE id = ?').get(id));
});

// 更新配置
router.put('/:id', (req, res) => {
  const { name, api_type, model_type, endpoint, api_key, secret_key, extra_config, enabled } = req.body || {};
  db.prepare(`
    UPDATE api_configs SET name = ?, api_type = ?, model_type = ?, endpoint = ?, api_key = ?,
      secret_key = ?, extra_config = ?, enabled = ?, updated_at = datetime('now','localtime')
    WHERE id = ?
  `).run(
    name || '', api_type || '', model_type || '', endpoint || '', api_key || '', secret_key || '',
    typeof extra_config === 'object' ? JSON.stringify(extra_config) : (extra_config || '{}'),
    enabled === 0 ? 0 : 1,
    req.params.id
  );
  res.json(db.prepare('SELECT * FROM api_configs WHERE id = ?').get(req.params.id));
});

// 删除配置
router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM api_configs WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// 测试连接
router.post('/test', async (req, res) => {
  const { api_type, model_type, endpoint, api_key, extra_config } = req.body || {};
  const config = {
    api_type, model_type, endpoint, api_key,
    extra_config: typeof extra_config === 'object' ? JSON.stringify(extra_config || {}) : (extra_config || '{}'),
  };
  try {
    // 兼容大小写：DB 存量配置存 'ComfyUI'（大写），前端新建存 'comfyui'
    if (api_type === 'text2image' && String(model_type).toLowerCase() === 'comfyui') {
      const alive = await comfyuiClient.checkAlive(endpoint);
      if (!alive) return res.json({ success: false, error: `无法连接 ComfyUI: ${endpoint}` });
      res.json({ success: true, message: `ComfyUI 在线 (${endpoint})` });
      return;
    }
    if (api_type === 'text2text') {
      const reply = await ai.chat(config, { system: '只回复两个字：正常', user: '测试', maxTokens: 10 });
      res.json({ success: true, reply: String(reply).slice(0, 50) });
    } else {
      res.json({ success: true, message: '配置已保存，生成时验证' });
    }
  } catch (e) {
    res.json({ success: false, error: describeError(e) });
  }
});

/**
 * 获取供应商模型列表（OpenAI 兼容：GET {base}/models，兼容 DeepSeek / OpenAI / 阿里 DashScope）
 * endpoint 常带 /chat/completions（如 https://api.deepseek.com/v1/chat/completions），剥掉后拼 /models。
 * DashScope 原生端点（/api/v1/services/...）没有 OpenAI 兼容 /models，切到 compatible-mode 拉取。
 * 返回 [{ id, owned_by }]，id 即模型名。
 */
router.post('/models', async (req, res) => {
  const { endpoint, api_key } = req.body || {};
  if (!api_key) return res.status(400).json({ success: false, error: '需要 API Key 才能获取模型列表' });
  const base = String(endpoint || '').replace(/\/$/, '').replace(/\/chat\/completions$/i, '');
  const url = /\/api\/v1\/services\//.test(base)
    ? 'https://dashscope.aliyuncs.com/compatible-mode/v1/models'
    : `${base}/models`;
  try {
    const r = await axios.get(url, {
      headers: { Authorization: `Bearer ${api_key}` },
      timeout: 15000,
    });
    const models = (r.data?.data || [])
      .filter((m) => m && m.id)
      .map((m) => ({ id: m.id, owned_by: m.owned_by || '' }));
    res.json({ success: true, models, url });
  } catch (e) {
    res.json({ success: false, error: describeError(e), url });
  }
});

/**
 * 调试：对某条配置做一次真实生成调用（复用 ai.* 生成链路），返回媒体/原始响应/日志/耗时。
 * 请求体：{ api_type, model_type, endpoint, api_key, secret_key, extra_config, params }
 *   params: 按能力的前端调试参数（prompt/negativePrompt/size/seed/duration/refImages/text/...）
 */
router.post('/debug', async (req, res) => {
  const { api_type, model_type, endpoint, api_key, secret_key, extra_config, params = {} } = req.body || {};
  const config = {
    api_type, model_type, endpoint, api_key, secret_key,
    extra_config: typeof extra_config === 'object' ? JSON.stringify(extra_config || {}) : (extra_config || '{}'),
  };
  const logs = [];
  const raw = [];
  const trunc = (o) => {
    const s = JSON.stringify(o) ?? '';
    return s.length > 2000 ? s.slice(0, 2000) + `…（截断，共 ${s.length} 字符）` : s;
  };
  const t0 = Date.now();

  const log = (m) => logs.push(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${m}`);
  let ignored = [];
  let mappingApplied = [];
  const finish = (payload) => res.json({ elapsedMs: Date.now() - t0, logs, raw, ignored, mappingApplied, ...payload });

  try {
    // ComfyUI 是本地服务，不需要 API Key；其他供应商必须有 key
    if (String(model_type || '').toLowerCase() !== 'comfyui' && !config.api_key) {
      throw new Error('该配置未填写 API Key，请先在「API 配置」中补全后再调试');
    }

    // 参数预设（presetId）+ 规范键清洗：预设基座 + 运行时显式覆盖（runtime 优先）
    const { presetId, ...runtime } = params;
    let presetParams = {};
    if (presetId) {
      const preset = db.prepare(
        `SELECT p.parameters, w.scenario_type FROM workflow_presets p LEFT JOIN workflows w ON p.workflow_id = w.id WHERE p.id = ?`
      ).get(presetId);
      if (!preset) throw new Error('参数预设不存在');
      if (preset.scenario_type && preset.scenario_type !== api_type) {
        throw new Error(`预设场景(${preset.scenario_type})与调试能力(${api_type})不匹配`);
      }
      try { presetParams = JSON.parse(preset.parameters || '{}'); } catch {}
    }
    const canonical = buildInjectableParams(api_type, { ...presetParams, ...runtime });
    const provider = providerOf(ai.parseExtra(config), model_type);
    ignored = computeIgnored(api_type, provider, canonical);

    if (api_type === 'text2text') {
      log('调用聊天接口…');
      const system = canonical.system ?? '你是调试助手。';
      const user = canonical.user ?? '你好，请自我介绍一下。';
      // 图片：URL/data URI/本地路径，每行一个或逗号分隔（支持 DeepSeek 视觉等多模态）
      const images = (Array.isArray(canonical.images) ? canonical.images : String(canonical.images || '').split(/[\n,]+/))
        .map((s) => String(s).trim()).filter(Boolean);
      if (images.length) log(`带 ${images.length} 张图片`);
      const reply = await ai.chat(config, { system, user, temperature: canonical.temperature ?? 0.7, maxTokens: canonical.max_tokens ?? 1024, images });
      log('聊天返回');
      raw.push({ request: { model: JSON.parse(config.extra_config || '{}').model, images: images.length }, reply });
      return finish({ success: true, provider: config.model_type, mediaType: 'text', text: reply });
    }

    if (api_type === 'text2image' || api_type === 'image2image') {
      const prompt = canonical.prompt || 'a serene mountain lake at sunset, photorealistic';
      const fn = api_type === 'image2image' ? ai.imageToImage : ai.textToImage;
      log(`调用${api_type === 'image2image' ? '图生图' : '文生图'}（${config.model_type}）…`);
      const result = await fn(config, prompt, {
        negativePrompt: canonical.negative_prompt,
        resolution: canonical.resolution,
        size: canonical.resolution,
        seed: canonical.seed,
        megapixels: canonical.megapixels,
        refImages: canonical.image_input,
        ratio: canonical.ratio,
      });
      mappingApplied = result.mappingApplied || [];
      if (result.url) {
        log('生成完成，已落盘到 uploads');
        return finish({ success: true, provider: result.provider, mediaType: 'image', mediaUrls: [result.url], previewUrl: result.url });
      }
      if (result.taskId || result.id) {
        log(`异步任务已提交：${result.taskId || result.id}，轮询中…`);
        const output = await ai.pollTask(config, result.taskId || result.id, { interval: 3000, timeout: 240000 });
        raw.push({ polled: trunc(output) });
        const url = output?.results?.[0]?.url || output?.url || output?.output?.results?.[0]?.url || '';
        if (url) {
          log('任务完成，下载结果…');
          const local = await saveRemoteToUploads(url, { prefix: 'debug' });
          return finish({ success: true, provider: result.provider, mediaType: 'image', mediaUrls: [local], previewUrl: local });
        }
        throw new Error('异步任务完成但未找到输出 URL');
      }
      throw new Error('生成未返回结果');
    }

    if (api_type === 'text2video' || api_type === 'image2video') {
      const prompt = canonical.prompt || 'a calm ocean wave rolling toward the shore, cinematic';
      const fn = api_type === 'image2video' ? ai.imageToVideo : ai.textToVideo;
      log(`调用${api_type === 'image2video' ? '图生视频' : '文生视频'}（${config.model_type}）…`);
      // 图生视频/文生视频媒体槽位聚合收口到后端（前端只传 image_input/reference_video 槽位字段）
      const agg = mediaAggregate(api_type, canonical);
      const result = await fn(config, prompt, {
        duration: canonical.duration,
        resolution: canonical.resolution,
        aspect_ratio: canonical.aspect_ratio,
        seed: canonical.seed,
        megapixels: canonical.megapixels,
        negative_prompt: canonical.negative_prompt,
        image_input: agg.imageAssetIds,
        reference_video: agg.videoAssetIds,
      });
      mappingApplied = result.mappingApplied || [];
      if (result.url) {
        return finish({ success: true, provider: result.provider, mediaType: 'video', mediaUrls: [result.url], previewUrl: result.url });
      }
      if (result.taskId || result.id) {
        const tid = result.taskId || result.id;
        log(`视频任务已提交：${tid}，轮询中…`);
        // Agnes 视频实测约 6 分钟出片，轮询超时放宽到 10 分钟（pollTask 内部已做 429 退避）
        const output = await ai.pollTask(config, tid, { interval: 3000, timeout: 600000 });
        raw.push({ polled: trunc(output) });
        const url = output?.video_url || output?.url || output?.result_url
          || output?.output?.video_url || output?.results?.[0]?.url
          || output?.data?.video_url || output?.video?.url || '';
        if (url) {
          log('任务完成，下载结果…');
          const local = await saveRemoteToUploads(url, { prefix: 'debug', ext: 'mp4' });
          return finish({ success: true, provider: result.provider, mediaType: 'video', mediaUrls: [local], previewUrl: local });
        }
        throw new Error('视频任务完成但未找到输出 URL');
      }
      throw new Error('生成未返回任务');
    }

    if (api_type === 'text2voice') {
      const text = canonical.text || '你好，这是一段语音合成测试。';
      log('调用语音合成…');
      const result = await ai.textToVoice(config, text, { voice: canonical.voice, voiceHint: canonical.voice_hint });
      let webPath = '';
      if (result.buffer) {
        webPath = await saveBufferToUploads(result.buffer, { ext: 'mp3', prefix: 'debug' });
      } else if (result.audioUrl) {
        webPath = await saveRemoteToUploads(result.audioUrl, { ext: 'mp3', prefix: 'debug' });
      } else if (result.taskId || result.id) {
        log(`TTS 异步任务已提交：${result.taskId || result.id}，轮询中…`);
        const output = await ai.pollTask(config, result.taskId || result.id, { interval: 2000, timeout: 120000 });
        raw.push({ polled: trunc(output) });
        const url = output?.audio?.url || output?.results?.[0]?.url || output?.audio_url || '';
        if (url) webPath = await saveRemoteToUploads(url, { ext: 'mp3', prefix: 'debug' });
      }
      if (!webPath) throw new Error('语音合成未返回音频');
      log('语音合成完成');
      return finish({ success: true, provider: result.provider, mediaType: 'audio', mediaUrls: [webPath], previewUrl: webPath });
    }

    if (api_type === 'text2music') {
      const prompt = canonical.prompt || 'upbeat lo-fi hip hop, soft piano, warm vinyl crackle, 90 bpm';
      log(`调用文生音乐（${config.model_type}）…`);
      const result = await ai.textToMusic(config, prompt, { duration: canonical.duration, seed: canonical.seed, steps: canonical.steps, cfg: canonical.cfg });
      mappingApplied = result.mappingApplied || [];
      if (result.url) {
        log('音乐生成完成，已落盘到 uploads');
        return finish({ success: true, provider: result.provider, mediaType: 'audio', mediaUrls: [result.url], previewUrl: result.url });
      }
      throw new Error('音乐生成未返回结果');
    }

    if (api_type === 'ref2va') {
      const prompt = canonical.prompt || '';
      // 槽位聚合收口到后端：image_input(_N)/reference_video(_N)/audio(_N) → 各角色 id 列表
      const agg = mediaAggregate('ref2va', canonical);
      const { imageAssetIds, videoAssetIds, audioAssetIds } = agg;
      if (imageAssetIds.length === 0) throw new Error('参考生视频需要至少一张参考图片');
      log(`调用参考生视频（${config.model_type}）：${imageAssetIds.length} 图 / ${videoAssetIds.length} 视频 / ${audioAssetIds.length} 音频`);
      const result = await ai.referenceToVideo(config, prompt, {
        negativePrompt: canonical.negative_prompt,
        resolution: canonical.resolution,
        duration: canonical.duration,
        steps: canonical.steps,
        seed: canonical.seed,
        megapixels: canonical.megapixels,
        imageAssetIds,
        videoAssetIds,
        audioAssetIds,
        onProgress: (p, m) => log(`生成中 ${p}%：${m}`),
      });
      mappingApplied = result.mappingApplied || [];
      if (result.url) {
        log('视频生成完成，已落盘到 uploads');
        return finish({ success: true, provider: result.provider, mediaType: 'video', mediaUrls: [result.url], previewUrl: result.url });
      }
      throw new Error('参考生视频未返回结果');
    }

    throw new Error(`该能力暂不支持调试：${api_type}`);
  } catch (e) {
    finish({ success: false, error: describeError(e) });
  }
});

module.exports = router;
