/**
 * API 配置路由
 */
const { Router } = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const ai = require('../services/aiClient');
const comfyuiClient = require('../services/comfyuiClient');
const { saveRemoteToUploads, saveBufferToUploads } = require('../services/fileStorage');
const { capabilityMetas, mediaAggregate, computeIgnored, providerOf, buildInjectableParams, paramsOf, MOCK_PROMPTS } = require('../services/paramRegistry');
const axios = require('axios');

const router = Router();

/**
 * 把异常转成可读错误信息：axios 的网络错误只有"Request failed with status code 400"，
 * 上游（Agnes/OpenAI 等）的真实错误在 e.response.data 里，尽量透出。
 * 兼容各种上游响应形态：字符串 / {error:{message}} / {error:"..."} / {message} /
 * {detail} / 其他小对象序列化兜底，避免「调试失败」面板显示空错误。
 */
function describeError(e) {
  let msg = e.message || String(e);
  const data = e.response?.data;
  const pick = (v) => typeof v === 'string' && v.trim() ? v.trim().slice(0, 500) : '';
  if (typeof data === 'string' && data.trim()) {
    msg = `${msg}（${pick(data)}）`;
  } else if (typeof data === 'object' && data) {
    const inner = pick(data?.error?.message)
      || pick(data?.error)
      || pick(data?.message)
      || pick(data?.detail)
      || pick(data?.msg)
      || pick(data?.reason);
    if (inner) msg = `${msg}（${inner}）`;
    else {
      try { const j = JSON.stringify(data).slice(0, 500); if (j && j !== '{}') msg = `${msg}（${j}）`; } catch {}
    }
  }
  return msg;
}

// 配置列表（附带工作流尺寸范式 + 消费参数清单，供弹窗按所选配置过滤展示）
router.get('/', (req, res) => {
  res.json(ai.getAllConfigs().map((c) => ({ ...c, resolution_style: ai.resolutionStyleOf(c), consumed_params: ai.consumedParamsOf(c) })));
});

// 内置能力清单（默认项，用户可在「能力管理」增删改排序；settings 覆盖合并，仿 scenario_rules）
// 默认项现派生自 paramRegistry.CAPABILITIES（唯一注册表），本页不再自行维护键/名/图标/顺序。

// 能力声明的输出类型（能力管理页可覆盖内置默认）；未配置回退 fallback，决定调试响应的 mediaType（前端预览按它渲染）
function registryOutputType(apiType, fallback) {
  try {
    return capabilityMetas().find((c) => c.key === apiType)?.output_type || fallback;
  } catch { return fallback; }
}

// 以落盘文件扩展名为准判定媒体类型（比上游返回值可靠：视频曾被误判成 image 导致前端按图片渲染 .mp4 破图）
const extMediaTypeOf = (url) => {
  const ext = String(url || '').split('?')[0].match(/\.([a-z0-9]+)$/i)?.[1] || '';
  if (/^(mp4|webm|mov|mkv|avi|m4v)$/i.test(ext)) return 'video';
  if (/^(mp3|wav|ogg|m4a|flac|aac|aiff)$/i.test(ext)) return 'audio';
  if (/^(png|jpe?g|webp|gif|bmp)$/i.test(ext)) return 'image';
  return '';
};
// 媒体类型优先级：扩展名推断 > 上游 result.mediaType > 能力声明
const mediaTypeOf = (url, upstream, capKey, fallback) => extMediaTypeOf(url) || upstream || registryOutputType(capKey, fallback);

// ref 家族必填媒体槽位校验：读能力注册表里 required:true 的 media_ref 参数，
// 按 role 聚合判空，返回缺失的中文标签（如「音频」），空数组表示必填槽位齐全。
function requiredSlotLabels(capKey, agg) {
  const roleLabel = { images: '图片', videos: '视频', audios: '音频' };
  const roleKey = { images: 'imageAssetIds', videos: 'videoAssetIds', audios: 'audioAssetIds' };
  const requiredRoles = new Set(
    (paramsOf(capKey) || []).filter((p) => p.type === 'media_ref' && p.required).map((p) => p.role)
  );
  const missing = [];
  for (const role of requiredRoles) {
    if ((agg[roleKey[role]] || []).length === 0) missing.push(roleLabel[role] || role);
  }
  return missing;
}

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
  res.json(ai.getEffectiveConfigs().map((e) => ({ ...e, resolution_style: ai.resolutionStyleOf(e.config), consumed_params: ai.consumedParamsOf(e.config) })));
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
      // F11：无连通测试项的能力不再回「已验证」错觉，指引用 debug 真实调用
      res.json({ success: false, error: '该能力无连通测试项，请用「调试」发起真实调用验证' });
    }
  } catch (e) {
    res.json({ success: false, error: describeError(e) });
  }
});

/**
 * 获取供应商模型列表（OpenAI 兼容：GET {base}/models，兼容 DeepSeek / OpenAI / 阿里 DashScope）
 * endpoint 常带 /chat/completions（如 https://api.deepseek.com/v1/chat/completions），剥掉后拼 /models。
 * DashScope 原生端点（/api/v1/services/...）没有 OpenAI 兼容 /models，切到 compatible-mode 拉取。
 * Anthropic 不走 Bearer（需 x-api-key + anthropic-version），单独分支。
 * 返回 [{ id, owned_by }]，id 即模型名。
 */
router.post('/models', async (req, res) => {
  const { endpoint, api_key } = req.body || {};
  if (!api_key) return res.status(400).json({ success: false, error: '需要 API Key 才能获取模型列表' });
  const base = String(endpoint || '').replace(/\/$/, '').replace(/\/chat\/completions$/i, '');
  const url = /\/api\/v1\/services\//.test(base)
    ? 'https://dashscope.aliyuncs.com/compatible-mode/v1/models'
    : `${base}/models`;
  // Anthropic 的 /models 不走 OpenAI Bearer，需 x-api-key + anthropic-version 头；响应 data[].id 与兼容映射一致
  const isAnthropic = /anthropic\.com/i.test(base);
  const headers = isAnthropic
    ? { 'x-api-key': api_key, 'anthropic-version': '2023-06-01' }
    : { Authorization: `Bearer ${api_key}` };
  try {
    const r = await axios.get(url, { headers, timeout: 15000 });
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
    const provider = providerOf({ ...ai.parseExtra(config), endpoint: config.endpoint }, model_type);
    ignored = computeIgnored(api_type, provider, canonical);

    if (api_type === 'text2text') {
      log('调用聊天接口…');
      const system = canonical.system ?? '你是调试助手。';
      // 空 user 用注册表示例提示词兜底（前端调试表单预填同一 mock 源）
      const user = canonical.user ?? MOCK_PROMPTS.text2text ?? '你好，请自我介绍一下。';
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
      // 空 prompt 不再报错：用注册表示例提示词兜底（前后端共用 MOCK_PROMPTS，与其它能力一致）
      const prompt = String(canonical.prompt || '').trim() || MOCK_PROMPTS[api_type] || '';
      if (!prompt) throw new Error('请先填写正向提示词再调用调试');
      const fn = api_type === 'image2image' ? ai.imageToImage : ai.textToImage;
      log(`调用${api_type === 'image2image' ? '图生图' : '文生图'}（${config.model_type}）…`);
      const result = await fn(config, prompt, {
        negativePrompt: canonical.negative_prompt,
        width: canonical.width,
        height: canonical.height,
        steps: canonical.steps,
        cfg: canonical.cfg,
        n: canonical.n,
        seed: canonical.seed,
        refImages: canonical.image_input,
        ratio: canonical.ratio,
      });
      mappingApplied = result.mappingApplied || [];
      if (result.url) {
        log('生成完成，已落盘到 uploads');
        return finish({ success: true, provider: result.provider, mediaType: mediaTypeOf(result.url, result.mediaType, api_type, 'image'), mediaUrls: [result.url], previewUrl: result.url });
      }
      if (result.taskId || result.id) {
        log(`异步任务已提交：${result.taskId || result.id}，轮询中…`);
        const output = await ai.pollTask(config, result.taskId || result.id, { interval: 3000, timeout: 240000 });
        raw.push({ polled: trunc(output) });
        const url = output?.results?.[0]?.url || output?.url || output?.output?.results?.[0]?.url || '';
        if (url) {
          log('任务完成，下载结果…');
          const local = await saveRemoteToUploads(url, { prefix: 'debug' });
          return finish({ success: true, provider: result.provider, mediaType: mediaTypeOf(local, result.mediaType, api_type, 'image'), mediaUrls: [local], previewUrl: local });
        }
        throw new Error('异步任务完成但未找到输出 URL');
      }
      throw new Error('生成未返回结果');
    }

    if (api_type === 'text2video' || api_type === 'image2video') {
      const prompt = canonical.prompt || MOCK_PROMPTS[api_type] || 'a calm ocean wave rolling toward the shore, cinematic';
      const fn = api_type === 'image2video' ? ai.imageToVideo : ai.textToVideo;
      log(`调用${api_type === 'image2video' ? '图生视频' : '文生视频'}（${config.model_type}）…`);
      // 图生视频/文生视频媒体槽位聚合收口到后端（前端只传 image_input/reference_video 槽位字段）
      const agg = mediaAggregate(api_type, canonical);
      const result = await fn(config, prompt, {
        duration: canonical.duration,
        width: canonical.width,
        height: canonical.height,
        aspect_ratio: canonical.aspect_ratio,
        seed: canonical.seed,
        negative_prompt: canonical.negative_prompt,
        image_input: agg.imageAssetIds,
        reference_video: agg.videoAssetIds,
        reference_audio: agg.audioAssetIds,
      });
      mappingApplied = result.mappingApplied || [];
      if (result.url) {
        return finish({ success: true, provider: result.provider, mediaType: mediaTypeOf(result.url, result.mediaType, api_type, 'video'), mediaUrls: [result.url], previewUrl: result.url });
      }
      if (result.taskId || result.id) {
        const tid = result.taskId || result.id;
        log(`视频任务已提交：${tid}，轮询中…`);
        // Agnes 视频出片可达 10 分钟以上，调试轮询上限与前端一致放宽到 1 小时（pollTask 内部已做 429 退避）
        const output = await ai.pollTask(config, tid, { interval: 3000, timeout: 3600000 });
        raw.push({ polled: trunc(output) });
        const url = output?.video_url || output?.url || output?.result_url
          || output?.output?.video_url || output?.results?.[0]?.url
          || output?.data?.video_url || output?.video?.url || '';
        if (url) {
          log('任务完成，下载结果…');
          const local = await saveRemoteToUploads(url, { prefix: 'debug', ext: 'mp4' });
          return finish({ success: true, provider: result.provider, mediaType: registryOutputType(api_type, 'video'), mediaUrls: [local], previewUrl: local });
        }
        throw new Error('视频任务完成但未找到输出 URL');
      }
      throw new Error('生成未返回任务');
    }

    if (api_type === 'text2voice') {
      const text = canonical.text || MOCK_PROMPTS.text2voice || '你好，这是一段语音合成测试。';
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
      return finish({ success: true, provider: result.provider, mediaType: registryOutputType('text2voice', 'audio'), mediaUrls: [webPath], previewUrl: webPath });
    }

    if (api_type === 'voiceClone') {
      const text = String(canonical.text || '').trim() || MOCK_PROMPTS.voiceClone || '你好，这是一段声音克隆测试。';
      // 参考音频槽位聚合（媒体引用/资产 id/音色库文件名均可，解析在 ai.voiceClone 内收口）
      const agg = mediaAggregate(api_type, canonical);
      const ref = (agg.audioAssetIds || [])[0] || '';
      log(`调用声音克隆（${config.model_type}）…`);
      const result = await ai.voiceClone(config, text, {
        audio: ref,
        lang: canonical.lang,
        duration_factor: canonical.duration_factor,
        seed: canonical.seed,
      });
      mappingApplied = result.mappingApplied || [];
      if (!result.url) throw new Error('声音克隆未返回音频');
      log('声音克隆完成，已落盘到 uploads');
      return finish({ success: true, provider: result.provider, mediaType: registryOutputType('voiceClone', 'audio'), mediaUrls: [result.url], previewUrl: result.url });
    }

    if (api_type === 'text2song') {
      const prompt = String(canonical.prompt || '').trim() || MOCK_PROMPTS.text2song?.prompt || 'j-pop, bright, cheerful, piano';
      const lyrics = String(canonical.lyrics || '').trim() || MOCK_PROMPTS.text2song?.lyrics || '';
      if (!lyrics) throw new Error('请先在调试参数中填写歌词');
      log(`调用歌曲生成（${config.model_type}）…`);
      const result = await ai.textToSong(config, prompt, {
        lyrics,
        duration: canonical.duration,
        bpm: canonical.bpm,
        language: canonical.language,
        keyscale: canonical.keyscale,
        steps: canonical.steps,
        cfg: canonical.cfg,
        seed: canonical.seed,
      });
      mappingApplied = result.mappingApplied || [];
      if (!result.url) throw new Error('歌曲生成未返回音频');
      log('歌曲生成完成，已落盘到 uploads');
      return finish({ success: true, provider: result.provider, mediaType: registryOutputType('text2song', 'audio'), mediaUrls: [result.url], previewUrl: result.url });
    }

    if (api_type === 'text2music') {
      const prompt = canonical.prompt || MOCK_PROMPTS.text2music || 'upbeat lo-fi hip hop, soft piano, warm vinyl crackle, 90 bpm';
      log(`调用文生音乐（${config.model_type}）…`);
      const result = await ai.textToMusic(config, prompt, { duration: canonical.duration, seed: canonical.seed, steps: canonical.steps, cfg: canonical.cfg });
      mappingApplied = result.mappingApplied || [];
      if (result.url) {
        log('音乐生成完成，已落盘到 uploads');
        return finish({ success: true, provider: result.provider, mediaType: mediaTypeOf(result.url, result.mediaType, 'text2music', 'audio'), mediaUrls: [result.url], previewUrl: result.url });
      }
      throw new Error('音乐生成未返回结果');
    }

    // ref 家族：参考生视频 / 多图生视频 / 图+音频生视频 / 视频+图+音乐生视频，共用同一套槽位聚合 + 注入链
    const REF_FAMILY = {
      ref2va: { fn: ai.referenceToVideo, label: '参考生视频' },
      images2video: { fn: ai.imagesToVideo, label: '多图生视频' },
      image_audio2video: { fn: ai.imageAudioToVideo, label: '图+音频生视频' },
      ref_media2video: { fn: ai.refMediaToVideo, label: '视频/图/音乐生视频' },
    };
    if (REF_FAMILY[api_type]) {
      const { fn, label } = REF_FAMILY[api_type];
      const prompt = canonical.prompt || MOCK_PROMPTS[api_type] || '';
      // 槽位聚合收口到后端：image_input(_N)/reference_video(_N)/audio(_N) → 各角色 id 列表
      const agg = mediaAggregate(api_type, canonical);
      const { imageAssetIds, videoAssetIds, audioAssetIds } = agg;
      const missing = requiredSlotLabels(api_type, agg);
      if (missing.length) throw new Error(`${label}需要至少${missing.join('+')}`);
      log(`调用${label}（${config.model_type}）：${imageAssetIds.length} 图 / ${videoAssetIds.length} 视频 / ${audioAssetIds.length} 音频`);
      const result = await fn(config, prompt, {
        negativePrompt: canonical.negative_prompt,
        width: canonical.width,
        height: canonical.height,
        duration: canonical.duration,
        steps: canonical.steps,
        seed: canonical.seed,
        imageAssetIds,
        videoAssetIds,
        audioAssetIds,
        onProgress: (p, m) => log(`生成中 ${p}%：${m}`),
      });
      mappingApplied = result.mappingApplied || [];
      if (result.url) {
        log('视频生成完成，已落盘到 uploads');
        return finish({ success: true, provider: result.provider, mediaType: mediaTypeOf(result.url, result.mediaType, api_type, 'video'), mediaUrls: [result.url], previewUrl: result.url });
      }
      throw new Error(`${label}未返回结果`);
    }

    throw new Error(`该能力暂不支持调试：${api_type}`);
  } catch (e) {
    finish({ success: false, error: describeError(e) });
  }
});

module.exports = router;
