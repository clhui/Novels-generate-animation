/**
 * 资产服务：角色/场景/道具/服装/音频 管理 + AI 生成
 */
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const ai = require('./aiClient');
const genLog = require('./generationLogService');
const { BASE_PROMPTS } = require('./systemPrompts');

const ASSET_TYPES = ['character', 'scene', 'prop', 'costume', 'audio']; // 手动创建 + 生成能力校验
const AUTO_TYPES  = ['frame', 'video'];                                 // 仅自动入库（流水线产物）
const ALL_TYPES   = [...ASSET_TYPES, ...AUTO_TYPES];                    // list() 过滤用

/**
 * 读取项目级「艺术风格 + 世界观」注入上下文，供资产生成/分镜 prompt 统一替换硬编码风格。
 * 权威源优先级：改编战略拍板(strategy.style / strategy.worldbuilding) > AI 分析(art_style / worldbuilding)。
 * 战略是导演意图，拍板后应覆盖 AI 分析的初值。
 */
function loadStyleContext(projectId) {
  if (!projectId) return { artStyle: '', worldRules: '', locations: [], timeline: '' };
  const p = db.prepare('SELECT art_style, worldbuilding, strategy_data FROM projects WHERE id = ?').get(projectId);
  const art = p?.art_style || '';
  let wb = {};
  try { wb = (typeof p?.worldbuilding === 'string' ? JSON.parse(p.worldbuilding) : p?.worldbuilding) || {}; } catch { wb = {}; }
  let style = {}, swb = {};
  try {
    const sd = (typeof p?.strategy_data === 'string' ? JSON.parse(p.strategy_data) : p?.strategy_data) || {};
    style = sd.modules?.style?.data || {};
    swb = sd.modules?.worldbuilding?.data || {};
  } catch { /* 战略数据未就绪时回退 art_style */ }

  // art_style 可能是 JSON 字符串（旧分析），此时提取可读风格字段而非整段塞入
  let artText = art;
  if (art && art.trim().startsWith('{')) {
    try {
      const obj = JSON.parse(art);
      artText = obj.selectedArtStyle || obj.styleDirection || obj.color_tone || obj.music_style || '';
    } catch { artText = art; }
  }

  const artStyle = style.selectedArtStyle || style.styleDirection || artText;
  const worldRules = swb.rules || wb.rules || '';
  // locations 统一归一为字符串数组（战略/世界观的 locations 可能是字符串或对象数组，直接 .join 会抛「join is not a function」，
  // 导致分镜生成与预览整体失败——按来源时优先战略拍板，其次 AI 分析）。
  const rawLocations = (swb.locations && Array.isArray(swb.locations) && swb.locations.length) ? swb.locations : (Array.isArray(wb.locations) ? wb.locations : []);
  const locations = rawLocations.map((l) => (typeof l === 'string' ? l : (l?.name || ''))).filter(Boolean);
  const timeline = swb.timeline || wb.timeline || '';
  return { artStyle, worldRules, locations, timeline };
}

function list(projectId, { type, q } = {}) {
  let sql = 'SELECT * FROM assets WHERE project_id = ?';
  const params = [projectId];
  if (type && ALL_TYPES.includes(type)) {
    sql += ' AND type = ?';
    params.push(type);
  }
  if (q) {
    sql += ' AND (name LIKE ? OR description LIKE ?)';
    params.push(`%${q}%`, `%${q}%`);
  }
  sql += ' ORDER BY created_at DESC';
  return db.prepare(sql).all(...params);
}

function getById(assetId) {
  return db.prepare('SELECT * FROM assets WHERE id = ?').get(assetId);
}

function create(projectId, data) {
  const { type, name, description, prompt, appearance_prompt, voice_prompt, personality_prompt, costume_prompt, scene_overview_prompt, scene_objects_prompt, related_asset_id } = data;
  if (!ASSET_TYPES.includes(type)) throw new Error(`不支持的资产类型: ${type}`);
  if (!name) throw new Error('资产名称不能为空');

  const id = uuidv4();
  db.prepare(`
    INSERT INTO assets (id, project_id, type, name, description, prompt,
      appearance_prompt, voice_prompt, personality_prompt, costume_prompt,
      scene_overview_prompt, scene_objects_prompt, related_asset_id, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
  `).run(id, projectId, type, name, description || '', prompt || '',
    appearance_prompt || '', voice_prompt || '', personality_prompt || '', costume_prompt || '',
    scene_overview_prompt || '', scene_objects_prompt || '', related_asset_id || '');
  const createdAsset = getById(id);
  archiveContent(id, 'created'); // 记录初始内容（v1），作为可回滚的基线
  return createdAsset;
}

// 资产内容快照：文字设定字段（name/description/prompt/各 *_prompt）。变化时把旧值归档，便于回滚。
const CONTENT_FIELDS = ['name', 'description', 'prompt', 'appearance_prompt', 'voice_prompt', 'personality_prompt', 'costume_prompt', 'scene_overview_prompt', 'scene_objects_prompt'];

/**
 * 归档一条资产当前内容到历史表（调用前 assets 的这版内容仍在库中）。
 * @param {string} assetId
 * @param {string} changeType created/manual/auto_extract/auto_prompt/merge/rollback
 */
function archiveContent(assetId, changeType = 'update') {
  try {
    const row = db.prepare('SELECT * FROM assets WHERE id = ?').get(assetId);
    if (!row) return;
    const content = {};
    for (const f of CONTENT_FIELDS) content[f] = row[f] || '';
    const latest = db.prepare(
      'SELECT MAX(version) as v FROM asset_content_history WHERE asset_id = ?'
    ).get(assetId);
    const version = (latest?.v || 0) + 1;
    db.prepare(`
      INSERT INTO asset_content_history (id, asset_id, project_id, content, change_type, version)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(uuidv4(), assetId, row.project_id, JSON.stringify(content), changeType, version);
  } catch (e) {
    console.warn('[ContentHistory] 归档失败:', e.message);
  }
}

function update(assetId, data) {
  const allowed = ['name', 'description', 'prompt', 'appearance_prompt', 'voice_prompt', 'personality_prompt', 'costume_prompt', 'scene_overview_prompt', 'scene_objects_prompt', 'related_asset_id', 'file_path', 'thumb_path', 'status', 'error', 'metadata'];
  // 先判断内容字段是否真的变化：任一 CONTENT_FIELD 存在于 data 且值不同 → 留史后再更新
  const before = db.prepare('SELECT * FROM assets WHERE id = ?').get(assetId);
  if (before) {
    let contentChanged = false;
    for (const f of CONTENT_FIELDS) {
      if (data[f] !== undefined && (data[f] || '') !== (before[f] || '')) { contentChanged = true; break; }
    }
    if (contentChanged) archiveContent(assetId, data.__changeType || 'manual');
  }
  const sets = [];
  const vals = [];
  for (const k of allowed) {
    if (data[k] !== undefined) {
      sets.push(`${k} = ?`);
      vals.push(typeof data[k] === 'object' ? JSON.stringify(data[k]) : data[k]);
    }
  }
  if (sets.length === 0) return getById(assetId);
  sets.push('updated_at = datetime(\'now\',\'localtime\')');
  vals.push(assetId);
  db.prepare(`UPDATE assets SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
  return getById(assetId);
}

function remove(assetId) {
  db.prepare('DELETE FROM assets WHERE id = ?').run(assetId);
  return { success: true };
}

/**
 * 查询某资产的内容历史版本（倒序）。每条含 content JSON（已解析）、change_type、version、created_at。
 * @param {string} assetId
 */
function contentHistory(assetId) {
  const rows = db.prepare(
    'SELECT id, content, change_type, version, created_at FROM asset_content_history WHERE asset_id = ? ORDER BY version DESC'
  ).all(assetId);
  return rows.map((r) => {
    let content = {};
    try { content = JSON.parse(r.content || '{}'); } catch {}
    return { ...r, content };
  });
}

/**
 * 把资产回滚到某个内容历史版本：将 assets 的文字字段改为该版本快照，并追加一条 rollback 历史。
 * 不影响 file_path / metadata / status / generation_logs（图与生成版本保留）。
 * @param {string} assetId
 * @param {string} historyId asset_content_history.id
 */
function rollbackAsset(assetId, historyId) {
  const h = db.prepare('SELECT * FROM asset_content_history WHERE id = ? AND asset_id = ?').get(historyId, assetId);
  if (!h) throw new Error('该内容历史版本不存在');
  const content = JSON.parse(h.content || '{}');
  const patch = { __changeType: 'rollback' };
  for (const f of CONTENT_FIELDS) {
    if (content[f] !== undefined) patch[f] = content[f];
  }
  update(assetId, patch);
  return { success: true, version: h.version };
}

/**
 * 把「一条资产」的非空字段迁移到 keepId 指向的主资产（空字段不覆盖主条已有内容）。
 * @param {object} src 组员资产行
 */
function takeoverFields(keepId, src) {
  const keep = db.prepare('SELECT * FROM assets WHERE id = ?').get(keepId);
  if (!keep) return;
  const fields = ['description', 'prompt', 'appearance_prompt', 'voice_prompt', 'personality_prompt', 'costume_prompt', 'scene_overview_prompt', 'scene_objects_prompt'];
  const patch = {};
  for (const f of fields) {
    const sv = (src[f] || '').trim();
    const kv = (keep[f] || '').trim();
    // 主条为空才补，避免覆盖主条更完整内容；若组员有图而主条没图，则一并接管 file_path/thumb_path
    if (sv && !kv) patch[f] = sv;
  }
  if (!keep.file_path && src.file_path) patch.file_path = src.file_path;
  if (!keep.thumb_path && src.thumb_path) patch.thumb_path = src.thumb_path;
  if (Object.keys(patch).length) {
    update(keepId, { ...patch, __changeType: 'merge' });
    console.log(`[MergeAsset] ${src.type}「${src.name}」字段并入 ${keepId}: ${Object.keys(patch).join(', ')}`);
  }
}

/**
 * 主条打分：有 file_path 优先、有生成历史优先、非空字段多者优先。
 */
function keepScore(r) {
  let s = (r.file_path ? 10 : 0) + (r.status === 'completed' ? 5 : 0);
  s += db.prepare('SELECT COUNT(*) FROM generation_logs WHERE target_id = ?').get(r.id).c * 3;
  for (const f of ['description', 'prompt', 'appearance_prompt', 'voice_prompt', 'personality_prompt', 'costume_prompt', 'scene_overview_prompt', 'scene_objects_prompt']) {
    if ((r[f] || '').trim()) s += 1;
  }
  return s;
}

/**
 * 只读扫描项目内重复资产（同 project_id + type + 名称去空格后相同）。
 * 不改数据，返回每组明细供前端预览确认：会保留哪条、会删除哪几条、被删除者是否带图/有历史。
 * @param {string} projectId
 * @returns {object} { groups: [{ type, name, count, keepId, keep:{id,name,file_path,status}, removed: [{id,name,file_path,status,hasLog}] }], total }
 */
function scanDuplicates(projectId) {
  const dups = db.prepare(
    `SELECT type, TRIM(name) as nm, GROUP_CONCAT(id) as ids FROM assets
     WHERE project_id = ? AND name IS NOT NULL AND TRIM(name) != ''
     GROUP BY type, TRIM(name) HAVING COUNT(*) > 1`
  ).all(projectId);

  const groups = [];
  let total = 0;
  for (const d of dups) {
    const ids = d.ids.split(',');
    const rows = ids.map(getById).filter(Boolean);
    const keep = [...rows].sort((a, b) => keepScore(b) - keepScore(a))[0];
    const removed = rows.filter((r) => r.id !== keep.id);
    const keepObj = {
      id: keep.id, name: keep.name, file_path: keep.file_path, status: keep.status,
      hasLog: (db.prepare('SELECT COUNT(*) c FROM generation_logs WHERE target_id = ?').get(keep.id).c) > 0,
    };
    groups.push({
      type: d.type,
      name: d.nm,
      count: rows.length,
      keepId: keep.id,
      keep: keepObj,
      removed: removed.map((r) => ({
        id: r.id, name: r.name, file_path: r.file_path, status: r.status,
        hasLog: db.prepare('SELECT COUNT(*) FROM generation_logs WHERE target_id = ?').get(r.id).c > 0,
      })),
    });
    total += removed.length;
  }
  return { groups, total };
}

/**
 * 合并一个同名资产组：保留主条（有图/有历史/字段最全），其余组员的字段 + 生成日志 target_id + scenes 引用迁移到主条后删除。
 * @param {Array<string>} ids 同一 project_id+type+name 下的一组资产 id
 * @returns {object} { keepId, removedIds }
 */
function mergeAssetGroup(ids) {
  const rows = ids.map(getById).filter(Boolean);
  if (rows.length < 2) return { keepId: ids[0], removedIds: [] };

  const keep = [...rows].sort((a, b) => keepScore(b) - keepScore(a))[0];
  const removed = rows.filter((r) => r.id !== keep.id);

  // 组员字段并入主条
  for (const r of removed) takeoverFields(keep.id, r);

  // 迁移生成历史 target_id → 主条
  for (const r of removed) {
    db.prepare('UPDATE generation_logs SET target_id = ? WHERE target_id = ? AND project_id = ?').run(keep.id, r.id, keep.project_id);
  }
  // 迁移分镜引用
  for (const r of removed) {
    db.prepare('UPDATE scenes SET character_id = ? WHERE character_id = ?').run(keep.id, r.id);
    db.prepare('UPDATE scenes SET costume_id = ? WHERE costume_id = ?').run(keep.id, r.id);
    db.prepare('UPDATE scenes SET scene_asset_id = ? WHERE scene_asset_id = ?').run(keep.id, r.id);
  }
  // 删除组员
  for (const r of removed) remove(r.id);

  return { keepId: keep.id, removedIds: removed.map((r) => r.id) };
}

/**
 * 合并项目内重复资产：保留主条（有图/有历史/字段最全），其余组员字段 + 生成日志 target_id + scenes 引用迁移到主条后删除。
 * 这是破坏性操作，建议先调用 scanDuplicates 让用户预览确认。
 * @param {string} projectId
 * @returns {object} { groups, merged, kept, removed }
 */
function mergeDuplicates(projectId) {
  const dups = db.prepare(
    `SELECT type, TRIM(name) as nm, GROUP_CONCAT(id) as ids FROM assets
     WHERE project_id = ? AND name IS NOT NULL AND TRIM(name) != ''
     GROUP BY type, TRIM(name) HAVING COUNT(*) > 1`
  ).all(projectId);

  const groups = [];
  let merged = 0, kept = 0, removed = 0;
  for (const d of dups) {
    const ids = d.ids.split(',');
    const result = mergeAssetGroup(ids, projectId);
    groups.push({ type: d.type, name: d.nm, count: ids.length, keepId: result.keepId, removedIds: result.removedIds });
    merged += 1;
    kept += 1;
    removed += result.removedIds.length;
  }
  return { groups, merged, kept, removed };
}

const EXTRACT_TYPE_ZH = { character: '角色', scene: '场景', prop: '道具', costume: '服装', audio: '音频' };

/**
 * 已有资产名清单文本（提取设定防近似重名）：只列可提取的五类资产。
 * extractFromScript 的 prompt 注入与 promptPreview「提示词组成」展示共用此函数，保证「展示 = 实际注入」。
 * 返回 '' 表示项目尚无资产。
 */
function existingAssetNamesText(projectId) {
  const rows = db.prepare(
    "SELECT type, name FROM assets WHERE project_id = ? AND type IN ('character','scene','prop','costume','audio')"
  ).all(projectId);
  const byType = {};
  for (const a of rows) {
    const n = (a.name || '').trim();
    if (!n) continue;
    (byType[a.type] ||= []).push(n);
  }
  return Object.entries(byType)
    .filter(([, names]) => names.length > 0)
    .map(([type, names]) => `- ${EXTRACT_TYPE_ZH[type] || type}：${names.join('、')}`)
    .join('\n');
}

/**
 * 从「改编稿」提取角色/场景/道具/服装/音频设定并自动建档。
 * 改编稿是后续所有步骤的权威文本源（workingTextOf 优先它），比 AI 分析更贴近最终可制作设定。
 * 幂等：同 type+name 已存在则跳过，只新增缺的资产；返回 { created, skipped, byType }。
 * 提取结果落各资产类型相应提示词列，供逐个生成（立绘/场景图/道具/服装/音频）使用。
 */
async function extractFromScript(projectId, { onProgress, configId, temperature, contentOverride } = {}) {
  const p = db.prepare('SELECT id, title, adapted_script, content FROM projects WHERE id = ?').get(projectId);
  if (!p) throw new Error('项目不存在');
  const script = (contentOverride || p.adapted_script || '').trim();
  if (!script) throw new Error('项目还没有改编稿，请先在「改编稿」步骤生成');

  onProgress?.(10, '正在读取改编稿设定...');

  // 已有资产名清单：注入 prompt 让 AI 沿用确切已有名称。判重是 type+name 精确匹配，
  // 「林远」vs「林远舟」差一个字就会重复建档——必须显式禁止近似改名。
  const existingList = existingAssetNamesText(projectId);
  const existingBlock = existingList
    ? `\n本项目【已存在】的资产如下（按类型）。重新提取时必须遵守：
1. 与下面清单同名/同实体的设定无需重复提取（同名会被跳过，不会重复建档）；
2. 若稿件中的实体与已有资产是同一个（哪怕称呼略有差异：别名、简称、敬称、多一字少一字、加前后缀），name 必须原样沿用下面列出的已有确切名称，禁止改写成近似名或另起新名；
3. 只有全新的实体才使用新名称。
已存在清单：
${existingList}
`
    : '';

  const system = require('./projectService').systemPromptFor(projectId, 'asset_extract');
  const user = `以下是一份动画剧集改编稿。请通读后提取其中明确出现的人物、场景、关键道具、服装、以及适合配音/音乐/音效的音频设定，供后续逐项生成立绘、场景图、道具图、服装图、音频。
${existingBlock}
提取规则：
- characters：出现姓名且有戏份的主要人物。name 必填；appearance_prompt（外貌）、personality_prompt（性格）、voice_prompt（声音特征）、costume_prompt（着装）尽量详实。
- scenes：有明确场景地点（如「云隐山·青崖峰顶」「藏经阁地下室」）。name 必填；scene_overview_prompt（整体氛围与布局）、scene_objects_prompt（场景物件）。
- props：贯穿剧情的关键实体道具（法宝、信物、盛具等）。name 必填；description（作用/样子）。
- costumes：有明确描述的服装（角色常服/战袍/道袍等）。name 必填；description（款式/配色/材质）。
- audios：适合作为配音/背景/音效的声音设定（如人物独白台词、环境音、配乐需求）。name 必填；voice_prompt（声音描述或朗读文本）、description。

输出 JSON（五个字段都是数组，缺省空数组）：
{
  "characters": [{"name":"","appearance_prompt":"","personality_prompt":"","voice_prompt":"","costume_prompt":""}],
  "scenes": [{"name":"","scene_overview_prompt":"","scene_objects_prompt":""}],
  "props": [{"name":"","description":""}],
  "costumes": [{"name":"","description":""}],
  "audios": [{"name":"","voice_prompt":"","description":""}]
}

改编稿：
${script.slice(0, 12000)}`;

  onProgress?.(30, '正在调用 AI 提取设定...');
  const resp = await ai.chatWithInfoAuto({ system, user, temperature: temperature ?? 0.7 }, configId ? { configId } : undefined);
  const data = ai.extractJson(resp.text, { characters: [], scenes: [], props: [], costumes: [], audios: [] });

  try {
    genLog.log({
      project_id: projectId, content_type: 'asset_extract', target_type: 'project', target_id: projectId,
      configInfo: resp.configInfo, prompt: user,
      summary: `提取 ${(data.characters || []).length}角色/${(data.scenes || []).length}场景/${(data.props || []).length}道具/${(data.costumes || []).length}服装/${(data.audios || []).length}音频`,
    });
  } catch (e) { console.warn('[GenLog] 提取记录失败:', e.message); }

  onProgress?.(55, '正在对比已有资产档案...');

  // 按 type 归一化提取结果 → 插入字段映射
  const groups = {
    character: (data.characters || []).map((c) => ({
      name: (c.name || '').trim(),
      description: (c.personality_prompt || '').trim(),
      appearance_prompt: (c.appearance_prompt || '').trim(),
      personality_prompt: (c.personality_prompt || '').trim(),
      voice_prompt: (c.voice_prompt || '').trim(),
      costume_prompt: (c.costume_prompt || '').trim(),
    })),
    scene: (data.scenes || []).map((s) => ({
      name: (s.name || '').trim(),
      description: (s.scene_overview_prompt || '').trim(),
      scene_overview_prompt: (s.scene_overview_prompt || '').trim(),
      scene_objects_prompt: (s.scene_objects_prompt || '').trim(),
    })),
    prop: (data.props || []).map((x) => ({ name: (x.name || '').trim(), description: (x.description || '').trim() })),
    costume: (data.costumes || []).map((x) => ({ name: (x.name || '').trim(), description: (x.description || '').trim() })),
    audio: (data.audios || []).map((x) => ({ name: (x.name || '').trim(), description: (x.description || '').trim(), voice_prompt: (x.voice_prompt || '').trim() })),
  };

  // 现有资产：type+name → 已有资产 id（同名时直接更新该资产，保留其生成历史，不再新建重复）
  const existingRows = db.prepare('SELECT id, type, name FROM assets WHERE project_id = ?').all(projectId);
  const existing = new Map(
    existingRows.map((a) => [`${a.type}::${(a.name || '').trim()}`, a.id])
  );

  let created = 0;
  let updated = 0;
  let skipped = 0;
  const byType = { character: 0, scene: 0, prop: 0, costume: 0, audio: 0 };

  for (const type of Object.keys(groups)) {
    const rows = groups[type];
    for (const r of rows) {
      if (!r.name) continue;
      const key = `${type}::${r.name}`;
      const c = { type, ...r };
      const existingId = existing.get(key);
      if (existingId) {
        // 同名已有：用新提取的内容覆盖文字描述字段（真正替换），但保留 file_path / metadata / status / 生成历史版本
        try {
          const patch = {};
          for (const f of ['description', 'prompt', 'appearance_prompt', 'voice_prompt', 'personality_prompt', 'costume_prompt', 'scene_overview_prompt', 'scene_objects_prompt']) {
            if ((r[f] || '').trim()) patch[f] = r[f]; // 新提取内容覆盖（空字段则不写，避免清掉已有内容）
          }
          update(existingId, { ...patch, __changeType: 'auto_extract' }); // file_path / metadata / status / 生成历史（generation_logs 挂在 id 上）均保留，内容替换前自动留史
          updated++;
          byType[type]++;
        } catch (e) {
          console.warn(`[AssetExtract] ${type}「${r.name}」更新失败:`, e.message);
        }
        continue;
      }
      try {
        const createdAsset = create(projectId, c);
        existing.set(key, createdAsset.id); // 避免同轮重复提取同名时再建一条
        created++;
        byType[type]++;
      } catch (e) {
        console.warn(`[AssetExtract] ${type}「${r.name}」建档失败:`, e.message);
      }
    }
  }

  onProgress?.(100, `提取完成：新增 ${created} 个资产，更新 ${updated} 个已有（保留历史），跳过 ${skipped} 个`);
  return { created, updated, skipped, byType, total: created + updated + skipped };
}

/**
 * 根据资产类型构造 AI 生成提示词
 * @param {object} asset 资产
 * @param {object} [styleCtx] 项目级风格/世界观上下文，来自 loadStyleContext
 */
function buildPrompt(asset, styleCtx = {}) {
  const art = (styleCtx.artStyle || '').trim();
  const styleTag = art ? `, ${art}` : '';            // 有艺术风格则注入，否则回退硬编码
  // 不把 worldRules（战略世界观的叙事规则）拼进画面提示词：那是剧情呈现层面的元规则，
  // 常含角色名/台词（如「通过第7集林晚台词…保持云笙独特性」），喂给文生图会让图里长出
  // 文字和多余主体，与「no characters」自相矛盾。世界观只供 autoPrompt 等文本步骤参考，
  // 资产字段里需要哪些视觉细节由优化步骤落笔，这里只信字段本体 + 艺术风格。
  switch (asset.type) {
    case 'character': {
      const parts = [];
      if (asset.appearance_prompt) parts.push(`外貌: ${asset.appearance_prompt}`);
      if (asset.personality_prompt) parts.push(`性格: ${asset.personality_prompt}`);
      if (asset.costume_prompt) parts.push(`服装: ${asset.costume_prompt}`);
      if (asset.prompt) parts.push(asset.prompt);
      const base = parts.join('\n') || asset.description || asset.name;
      return `${base}, full-body character design, full body visible from head to toe, full-length standing pose, entire figure in frame${styleTag || ', anime style'}, high quality, detailed, 8k, single character, clean background`;
    }
    case 'scene': {
      const parts = [];
      if (asset.scene_overview_prompt) parts.push(asset.scene_overview_prompt);
      if (asset.scene_objects_prompt) parts.push(`场景物件: ${asset.scene_objects_prompt}`);
      if (asset.prompt) parts.push(asset.prompt);
      const base = parts.join('\n') || asset.description || asset.name;
      return `${base}, environment concept art${styleTag || ', anime background'}, cinematic lighting, high quality, detailed, 8k, no characters`;
    }
    case 'prop': {
      return `${asset.prompt || asset.description || asset.name}, prop design${styleTag || ', anime style'}, high quality, detailed, clean background`;
    }
    case 'costume': {
      return `${asset.prompt || asset.description || asset.name}, costume design sheet${styleTag || ', anime style'}, high quality, detailed, front view, clean background`;
    }
    default:
      return asset.prompt || asset.description || asset.name;
  }
}

/**
 * 资产生成成功收尾：合并 metadata.generatedBy + 写 assets 状态 + 落一条生成日志（历史版本）
 */
function completeWithMeta(asset, url, configInfo) {
  let metadata = {};
  try { metadata = JSON.parse(asset.metadata || '{}'); } catch {}
  metadata.generatedBy = configInfo || {};
  update(asset.id, { status: 'completed', file_path: url, thumb_path: url, metadata });
  try {
    genLog.log({
      project_id: asset.project_id, content_type: asset.type === 'audio' ? 'audio' : 'image',
      target_type: 'asset', target_id: asset.id, configInfo, result_path: url,
      summary: asset.name,
    });
  } catch (e) { console.warn('[GenLog] 资产生成记录失败:', e.message); }
  return url;
}

/**
 * 生成资产图片（异步）
 */
async function generateAsset(assetId, { onProgress, configId, params = {}, promptOverride } = {}) {
  const asset = getById(assetId);
  if (!asset) throw new Error('资产不存在');
  if (!['character', 'scene', 'prop', 'costume'].includes(asset.type)) {
    throw new Error(`资产类型 ${asset.type} 不支持图片生成`);
  }

  update(assetId, { status: 'generating', error: '' });
  onProgress?.(10, '准备提示词...');
  const explicit = configId ? { configId } : undefined;

  try {
    onProgress?.(40, '正在调用 AI 生成...');
    const styleCtx = loadStyleContext(asset.project_id);
    const prompt = promptOverride || buildPrompt(asset, styleCtx);
    // params.imageAssetIds 非空数组 → 走图生图：参考图清单按 imageToImage 真实参数形状映射为 params.images
    // （aiClient 的 stageMedia 负责把资产 id / web 路径解析为 ComfyUI 文件）。带参考图但厂商不支持时 imageToImage
    // 会直接抛错（不静默降级为文生图）。imageAssetIds 为空/未传 → 文生图，行为完全不变。
    const refAssetIds = Array.isArray(params.imageAssetIds) ? params.imageAssetIds.filter(Boolean) : [];
    const result = refAssetIds.length
      ? await ai.imageToImageAuto(prompt, { ...params, images: refAssetIds }, explicit)
      : await ai.textToImageAuto(prompt, params, explicit);

    if (result.url) {
      await completeWithMeta(asset, result.url, result.configInfo);
      onProgress?.(100, '生成完成');
      return { success: true, url: result.url };
    }

    // 异步任务：轮询
    if (result.taskId || result.id) {
      const taskId = result.taskId || result.id;
      onProgress?.(50, '任务提交成功，等待生成...');
      const output = await ai.pollTask(result.config, taskId);
      const urls = output?.results?.map((r) => r.url).filter(Boolean) || [];
      if (urls[0]) {
        await completeWithMeta(asset, urls[0], result.configInfo);
        onProgress?.(100, '生成完成');
        return { success: true, url: urls[0] };
      }
    }

    update(assetId, { status: 'failed', error: '未获取到生成结果' });
    throw new Error('未获取到生成结果');
  } catch (e) {
    update(assetId, { status: 'failed', error: e.message || String(e) });
    throw e;
  }
}

const PORTRAIT_ANGLES = ['front', 'profile', 'back'];
const PORTRAIT_EXPRESSIONS = ['neutral', 'happy', 'sad', 'angry', 'surprised'];
const PORTRAIT_ANGLE_ZH = { front: '正面', profile: '侧面', back: '背面' };
const PORTRAIT_EXPR_ZH = { neutral: '平静', happy: '微笑', sad: '难过', angry: '生气', surprised: '惊讶' };

/**
 * 批量生成角色多视角/多表情肖像（一致性素材集）
 * 按 角度 × 表情 全组合逐张生成；单张失败不中断，落库留空继续。
 * 成功后写 metadata.variants 存全部组合，file_path 指向第一张成功图（主图）。
 * @param {string} assetId 角色资产 id
 * @param {{angles?: string[], expressions?: string[], onProgress?: Function}} opts
 */
async function generatePortraitBatch(assetId, { angles = PORTRAIT_ANGLES, expressions = PORTRAIT_EXPRESSIONS, onProgress, configId, params = {}, promptOverride } = {}) {
  const asset = getById(assetId);
  if (!asset) throw new Error('资产不存在');
  if (asset.type !== 'character') throw new Error('只有角色资产支持批量肖像生成');

  update(assetId, { status: 'generating', error: '' });

  const styleCtx = loadStyleContext(asset.project_id);
  const basePrompt = promptOverride || buildPrompt(asset, styleCtx); // 角色基础外貌描述（已注入艺术风格）
  const explicit = configId ? { configId } : undefined;
  const combos = [];
  for (const angle of angles) for (const expression of expressions) combos.push({ angle, expression });
  const total = combos.length;

  const variants = [];
  let firstUrl = '';
  let done = 0;

  for (const { angle, expression } of combos) {
    const label = `${PORTRAIT_ANGLE_ZH[angle] || angle} · ${PORTRAIT_EXPR_ZH[expression] || expression}`;
    try {
      onProgress?.(5 + Math.round((done / total) * 90), `生成肖像 ${done + 1}/${total}: ${label}`);
      const prompt = `${basePrompt}, ${angle} view, ${expression} expression, detailed character portrait, high quality${styleCtx.artStyle ? `, ${styleCtx.artStyle}` : ', 2D animation style'}`;
      // seed：用户显式填了则用 seed+idx（尊重用户），否则回退 1000+idx 确定性序列
      const seed = params.seed != null ? Number(params.seed) + done : 1000 + done;
      const result = await ai.textToImageAuto(prompt, { ...params, seed }, explicit);
      let url = result.url || '';
      if (!url && (result.taskId || result.id)) {
        const output = await ai.pollTask(result.config, result.taskId || result.id);
        url = output?.results?.map((r) => r.url).filter(Boolean)[0] || '';
      }
      variants.push({ angle, expression, url });
      if (url) {
        if (!firstUrl) firstUrl = url;
        // 每张成功图落一条生成日志 = 肖像历史版本
        try {
          genLog.log({
            project_id: asset.project_id, content_type: 'image', target_type: 'asset', target_id: asset.id,
            configInfo: result.configInfo, prompt, params: { angle, expression, seed }, result_path: url,
            summary: `${asset.name} 肖像 ${label}`,
          });
        } catch (e) { console.warn('[GenLog] 肖像记录失败:', e.message); }
      }
    } catch (e) {
      variants.push({ angle, expression, url: '' });
      console.warn(`[Batch] ${asset.name} ${label} 生成失败: ${e.message}`);
    }
    done++;
  }

  // 合并生成来源（取最后成功那张的 configInfo）
  let metadata = {};
  try { metadata = JSON.parse(asset.metadata || '{}'); } catch {}
  metadata.variants = variants;
  const okCount = variants.filter((v) => v.url).length;

  if (okCount === 0) {
    metadata.generatedBy = metadata.generatedBy || {};
    update(assetId, { status: 'failed', error: '全部肖像生成失败', metadata });
    throw new Error('全部肖像生成失败');
  }
  metadata.generatedBy = metadata.generatedBy || {};
  update(assetId, { status: 'completed', file_path: firstUrl, thumb_path: firstUrl, metadata });
  onProgress?.(100, `肖像生成完成（${okCount}/${total} 张成功）`);
  return { success: true, url: firstUrl, variants, okCount, total };
}

/**
 * 从 voice_prompt 解析【参考音色】行（VoiceReferenceSelect 选中时写入，格式「【参考音色】文件名｜介绍」）。
 * 有该行 = 用户为角色指定了音色克隆参考 → 配音应走 voiceClone（IndexTTS）而非注册音色 TTS。
 * 返回参考文件名（可能含扩展名），无则 ''。
 */
function parseVoiceRef(voicePrompt) {
  const m = /【参考音色】\s*(.+?)(?:\s*[｜|]\s*|\s*$)/m.exec(String(voicePrompt || ''));
  return (m?.[1] || '').trim();
}

/**
 * 生成配音（TTS）—— audio 类型资产
 * 文本优先级: 传入 text > voice_prompt > description > name
 */
async function generateVoice(assetId, { text, onProgress, configId, params = {}, promptOverride } = {}) {
  const asset = getById(assetId);
  if (!asset) throw new Error('资产不存在');
  if (asset.type !== 'audio') throw new Error('只有音频资产支持配音生成');

  const speechText = (promptOverride || text || asset.voice_prompt || asset.description || asset.name || '').trim();
  if (!speechText) throw new Error('缺少配音文本，请在描述/声音提示词中填写，或在生成时传入');

  update(assetId, { status: 'generating', error: '' });
  onProgress?.(10, '准备配音文本...');
  const explicit = configId ? { configId } : undefined;
  // voice_prompt 带【参考音色】行 → 走声音克隆（IndexTTS）；否则走注册音色 TTS 降级链
  const voiceRef = parseVoiceRef(asset.voice_prompt);

  try {
    onProgress?.(40, voiceRef ? '正在克隆音色合成语音...' : '正在合成语音...');
    // 音色提示词：显式传入的 voice_hint/voiceHint 优先，否则用资产 voice_prompt（对齐 generateVoiceSamples）
    const result = voiceRef
      ? await ai.voiceCloneAuto(speechText, { ...params, audio: voiceRef }, explicit)
      : await ai.textToVoiceAuto(speechText, { ...params, voiceHint: params.voice_hint || params.voiceHint || asset.voice_prompt || '' }, explicit);

    let webPath = result.url || '';
    // OpenAI TTS 同步返回 buffer
    if (!webPath && result.buffer) {
      const { saveBufferToUploads } = require('./fileStorage');
      webPath = await saveBufferToUploads(result.buffer, { ext: 'mp3', prefix: 'tts' });
    }
    // qwen3-tts-flash 等模型同步返回 audio.url
    if (!webPath && result.audioUrl) {
      const { saveRemoteToUploads } = require('./fileStorage');
      webPath = await saveRemoteToUploads(result.audioUrl, { ext: 'mp3', prefix: 'tts' });
    }
    // 阿里 CosyVoice 异步任务
    if (!webPath && (result.taskId || result.id)) {
      onProgress?.(50, '任务已提交，等待语音合成...');
      const output = await ai.pollTask(result.config, result.taskId || result.id, { interval: 3000, timeout: 180000 });
      const url = output?.audio?.url || output?.results?.[0]?.url || '';
      if (url) {
        const { saveRemoteToUploads } = require('./fileStorage');
        webPath = await saveRemoteToUploads(url, { ext: 'mp3', prefix: 'tts' });
      }
    }

    if (!webPath) {
      update(assetId, { status: 'failed', error: '未获取到配音结果' });
      throw new Error('未获取到配音结果');
    }

    // metadata：sub_type 缺省记为 dialogue；合并生成来源
    let metadata = {};
    try { metadata = JSON.parse(asset.metadata || '{}'); } catch {}
    if (!metadata.sub_type) metadata.sub_type = 'dialogue';
    if (result.configInfo) metadata.generatedBy = result.configInfo;
    if (voiceRef) metadata.voiceRef = voiceRef;

    db.prepare(`
      UPDATE assets SET status = 'completed', file_path = ?, metadata = ?, error = '', updated_at = datetime('now','localtime')
      WHERE id = ?
    `).run(webPath, JSON.stringify(metadata), assetId);

    // 落一条生成日志（配音历史版本）
    try {
      genLog.log({
        project_id: asset.project_id, content_type: 'audio', target_type: 'asset', target_id: assetId,
        configInfo: result.configInfo, result_path: webPath, summary: speechText.slice(0, 100),
      });
    } catch (e) { console.warn('[GenLog] 配音记录失败:', e.message); }

    onProgress?.(100, '配音生成完成');
    return { success: true, url: webPath };
  } catch (e) {
    update(assetId, { status: 'failed', error: e.message || String(e) });
    throw e;
  }
}

/**
 * 生成场景音乐（BGM）—— audio 类型资产。
 * 无歌词：走 text2music 能力（ComfyUI AceStep / Stable Audio），metadata.sub_type 记 bgm。
 * 传了 params.lyrics：改走 text2song（风格=音乐描述，歌词=lyrics），sub_type 记 song。
 * 音乐描述优先级: 传入 text > description > name
 */
async function generateMusic(assetId, { text, onProgress, configId, params = {}, promptOverride } = {}) {
  const asset = getById(assetId);
  if (!asset) throw new Error('资产不存在');
  if (asset.type !== 'audio') throw new Error('只有音频资产支持音乐生成');

  const musicDesc = (promptOverride || text || asset.description || asset.name || '').trim();
  if (!musicDesc) throw new Error('缺少音乐描述，请在描述中填写或生成时传入');

  const lyrics = String(params.lyrics || '').trim();
  const isSong = lyrics.length > 0;

  update(assetId, { status: 'generating', error: '' });
  onProgress?.(10, isSong ? '准备歌曲提示词...' : '准备音乐提示词...');
  const explicit = configId ? { configId } : undefined;

  try {
    onProgress?.(40, isSong ? '正在生成歌曲...' : '正在生成音乐...');
    const result = isSong
      ? await ai.textToSongAuto(musicDesc, { ...params, lyrics }, explicit)
      : await ai.textToMusicAuto(musicDesc, params, explicit);
    let webPath = result.url || '';
    // 云端返回 http → 落盘本地
    if (webPath && /^https?:\/\//i.test(webPath)) {
      const { saveRemoteToUploads } = require('./fileStorage');
      webPath = await saveRemoteToUploads(webPath, { ext: 'mp3', prefix: 'music' });
    }
    if (!webPath) {
      update(assetId, { status: 'failed', error: '未获取到音乐结果' });
      throw new Error('未获取到音乐结果');
    }

    // metadata：sub_type=bgm（背景音乐）或 song（歌曲）；合并生成来源
    let metadata = {};
    try { metadata = JSON.parse(asset.metadata || '{}'); } catch {}
    metadata.sub_type = isSong ? 'song' : 'bgm';
    if (isSong) metadata.lyrics = lyrics;
    if (result.configInfo) metadata.generatedBy = result.configInfo;

    db.prepare(`
      UPDATE assets SET status = 'completed', file_path = ?, metadata = ?, error = '', updated_at = datetime('now','localtime')
      WHERE id = ?
    `).run(webPath, JSON.stringify(metadata), assetId);

    try {
      genLog.log({
        project_id: asset.project_id, content_type: 'audio', target_type: 'asset', target_id: assetId,
        configInfo: result.configInfo, result_path: webPath, summary: `bgm：${musicDesc.slice(0, 100)}`,
      });
    } catch (e) { console.warn('[GenLog] 音乐记录失败:', e.message); }

    onProgress?.(100, '音乐生成完成');
    return { success: true, url: webPath };
  } catch (e) {
    update(assetId, { status: 'failed', error: e.message || String(e) });
    throw e;
  }
}

/** 注册一条「资产视频」资产（type=video，关联源资产），返回资产 id。 */
function registerAssetVideo({ projectId, name, url, sourceAssetId, configInfo = {} }) {
  const id = uuidv4();
  const metadata = { autoCreated: true, category: 'asset_video', sub_type: 'visual', sourceAssetId, tags: ['视频', 'auto'], generatedBy: configInfo || {} };
  db.prepare(`
    INSERT INTO assets (id, project_id, type, name, description, file_path,
      thumb_path, related_asset_id, metadata, status, error)
    VALUES (?, ?, 'video', ?, ?, ?, '', ?, ?, 'completed', '')
  `).run(id, projectId, name, name, url, JSON.stringify(metadata), sourceAssetId);
  return id;
}

/**
 * 资产生成视频（images2video：多张参考图 → 视频）。
 * 参考图 = 源资产主图 + metadata.variants 里的图片（web 路径，stageMedia 直接接受）。
 * 产物注册为 type=video 资产并关联源资产。返回 { url, assetId }。
 */
async function generateVideo(assetId, { onProgress, configId, params = {}, promptOverride } = {}) {
  const asset = getById(assetId);
  if (!asset) throw new Error('资产不存在');
  if (!['character', 'scene'].includes(asset.type)) throw new Error('只有角色/场景资产支持生成视频');
  if (!asset.file_path) throw new Error('资产还没有图片，请先生成');
  const speech = (promptOverride || asset.appearance_prompt || asset.scene_overview_prompt || asset.prompt || asset.name || '').trim();
  if (!speech) throw new Error('缺少提示词，请在生成时传入或填写资产描述');

  let meta = {}; try { meta = JSON.parse(asset.metadata || '{}'); } catch {}
  let variants = []; try { variants = Array.isArray(meta.variants) ? meta.variants : []; } catch {}
  // 参考图来源：params.imageAssetIds 非空数组时用它替换默认集合（主图 + variants 图）；否则维持原行为。
  // 资产 id / web 路径均由 aiClient stageMedia 按现有路径解析，注入链路不变，只换来源清单。
  const overrideRefs = Array.isArray(params.imageAssetIds) ? params.imageAssetIds.filter(Boolean) : [];
  const refImgs = overrideRefs.length
    ? overrideRefs
    : [asset.file_path, ...(variants.map((v) => v.file_path).filter(Boolean))];
  const imageAssetIds = [...new Set(refImgs)].slice(0, 4);

  onProgress?.(10, '生成视频中（需要数分钟）...');
  const explicit = configId ? { configId } : undefined;
  const result = await ai.imagesToVideoAuto(speech, {
    imageAssetIds,
    duration: params.duration,
    width: params.width,
    height: params.height,
    steps: params.steps,
    seed: params.seed,
    negativePrompt: params.negative_prompt || params.negativePrompt,
  }, explicit);
  const url = result.url || '';
  if (!url) throw new Error('视频生成未返回结果');
  const vidId = registerAssetVideo({ projectId: asset.project_id, name: `${asset.name} · 视频`, url, sourceAssetId: asset.id, configInfo: result.configInfo });
  try {
    genLog.log({
      project_id: asset.project_id, content_type: 'video', target_type: 'asset', target_id: vidId,
      configInfo: result.configInfo, result_path: url, summary: `${asset.name} 生视频（${imageAssetIds.length} 参考图）`,
    });
  } catch (e) { console.warn('[GenLog] 资产视频记录失败:', e.message); }
  onProgress?.(100, '视频生成完成');
  return { success: true, url, assetId: vidId };
}

/** 各资产类型 → 可 AI 优化的提示词字段 key */
const PROMPT_FIELDS = {
  character: ['appearance_prompt', 'personality_prompt', 'voice_prompt', 'costume_prompt'],
  scene: ['scene_overview_prompt', 'scene_objects_prompt'],
  prop: ['prompt', 'description'],
  costume: ['prompt', 'description'],
  audio: ['description', 'voice_prompt', 'prompt'],
};
const TYPE_ZH = { character: '角色', scene: '场景', prop: '道具', costume: '服装', audio: '音频' };

/**
 * 根据资产信息 + 项目风格/世界观，AI 自动生成/优化该资产的提示词描述字段（写回原字段）。
 * 用于提取/分析后把粗糙提示词打磨得更具体、一致、可直接用于生成。
 */
/**
 * 改编稿中与资产相关的片段（步骤5/6 ← 步骤4 衔接）：取改编稿里出现该资产名的前 2 处上下文，
 * 一处都没有则回退稿子开头总览。让提示词优化落在剧本实际描写上，而不是只凭分析档案的只言片语。
 */
function adaptationExcerptsOf(projectId, name, span = 200) {
  const p = db.prepare('SELECT adapted_script FROM projects WHERE id = ?').get(projectId) || {};
  const script = String(p.adapted_script || '').trim();
  if (!script) return [];
  const excerpts = [];
  if (name) {
    let from = 0;
    while (excerpts.length < 2) {
      const idx = script.indexOf(name, from);
      if (idx < 0) break;
      excerpts.push(script.slice(Math.max(0, idx - span), idx + span).trim());
      from = idx + name.length;
    }
  }
  if (excerpts.length === 0) excerpts.push(script.slice(0, span * 2));
  return excerpts;
}

async function autoPrompt(assetId, { onProgress, temperature, configId } = {}) {
  const asset = getById(assetId);
  if (!asset) throw new Error('资产不存在');
  const fields = PROMPT_FIELDS[asset.type];
  if (!fields) throw new Error(`资产类型 ${asset.type} 不支持提示词优化`);
  const styleCtx = loadStyleContext(asset.project_id);
  const label = TYPE_ZH[asset.type] || asset.type;

  onProgress?.(20, '读取项目风格/世界观...');
  const excerpts = adaptationExcerptsOf(asset.project_id, asset.name);
  const system = require('./projectService').systemPromptFor(asset.project_id, 'asset_optimize');
  const user = `为以下${label}资产优化提示词描述（保留原有合理内容、补足细节、风格统一）。
硬性要求：各字段只写「画面可直接呈现」的视觉描述；项目艺术风格/世界观只是参考基调，禁止把世界观设定原文、剧情呈现规则、台词、角色间关系等元信息照抄进字段（它们喂给文生图会让图里出现文字和多余主体）。
名称：${asset.name}
已有描述：${asset.description || ''}
${asset.appearance_prompt ? '已有外貌：' + asset.appearance_prompt : ''}
${asset.personality_prompt ? '已有性格：' + asset.personality_prompt : ''}
${asset.voice_prompt ? '已有声音：' + asset.voice_prompt : ''}
${asset.costume_prompt ? '已有服装：' + asset.costume_prompt : ''}
${asset.scene_overview_prompt ? '已有场景概览：' + asset.scene_overview_prompt : ''}
${asset.scene_objects_prompt ? '已有场景物件：' + asset.scene_objects_prompt : ''}
${asset.prompt ? '已有绘画提示词：' + asset.prompt : ''}
项目艺术风格：${styleCtx.artStyle || '（未定）'}
项目世界观：${styleCtx.worldRules || '（未定）'}
${excerpts.length ? `\n改编稿相关片段（本资产的提示词优先与这些剧本描写保持一致）：\n${excerpts.map((s, i) => `(${i + 1}) …${s}…`).join('\n')}` : ''}

输出 JSON 对象（字段名用下划线，只输出存在的字段，多项用英文分号连接，覆盖旧值）：
${JSON.stringify(Object.fromEntries(fields.map((f) => [f, ''])))}`;

  onProgress?.(45, '正在生成/优化提示词...');
  const resp = await ai.chatWithInfoAuto({ system, user, temperature: temperature != null ? Number(temperature) : 0.7 }, configId ? { configId } : undefined);
  const data = ai.extractJson(resp.text, {});
  const patch = {};
  for (const f of fields) {
    if (typeof data[f] === 'string' && data[f].trim()) patch[f] = data[f].trim();
  }
  if (Object.keys(patch).length === 0) throw new Error('提示词生成未返回有效内容');
  // 标记提示词已基于改编稿优化过（批量生成据此跳过重复优化，不覆盖后续手工调整）
  let meta = {}; try { meta = JSON.parse(asset.metadata || '{}'); } catch {}
  meta.promptSource = 'adapted';
  update(assetId, { ...patch, metadata: meta, __changeType: 'auto_prompt' });
  onProgress?.(100, '提示词已更新');

  try {
    genLog.log({
      project_id: asset.project_id, content_type: 'prompt', target_type: 'asset', target_id: assetId,
      configInfo: resp.configInfo, prompt: user, summary: `${asset.name} 提示词优化（${Object.keys(patch).length} 字段）`,
    });
  } catch (e) { console.warn('[GenLog] 提示词优化记录失败:', e.message); }
  return { success: true, updated: Object.keys(patch) };
}

/** 全项目批量优化的目标资产（非 frame/video）。autoPromptProject 执行与 promptPreview「提示词组成」展示共用此函数，保证「展示 = 实际注入」。 */
function autoPromptTargets(projectId) {
  return db.prepare(
    `SELECT id, name, type FROM assets WHERE project_id = ? AND type NOT IN ('frame','video') ORDER BY type, created_at`
  ).all(projectId);
}

/** 批量优化项目内所有非自动资产的提示词。返回处理数。
 *  逐资产进度带「(序号/总数) 资产名：」前缀——autoPrompt 内部的通用消息（如「正在生成/优化提示词...」）
 *  不再覆盖批量上下文，能看出在优化哪个/第几个/还剩几个；百分比映射整体区间且只前进不回退。 */
async function autoPromptProject(projectId, { onProgress, temperature, configId } = {}) {
  const rows = autoPromptTargets(projectId);
  if (!rows.length) return 0;
  onProgress?.(4, `共 ${rows.length} 个资产待优化提示词`);
  let done = 0;
  for (let i = 0; i < rows.length; i++) {
    const a = rows[i];
    let high = 0;
    const prog = (p, m) => {
      const ratio = Math.min(1, Math.max(0, (p || 0) / 100));
      high = Math.max(high, 5 + Math.round(((i + ratio) / Math.max(1, rows.length)) * 90));
      onProgress?.(high, `(${i + 1}/${rows.length}) ${a.name}：${m || '优化中'}`);
    };
    prog(0, '开始优化');
    try { await autoPrompt(a.id, { onProgress: prog, temperature, configId }); done++; } catch (e) { console.warn(`[提示词] ${a.name} 优化失败:`, e.message); }
  }
  return done;
}

/**
 * 步骤衔接（步骤5/6 ← 步骤4）：批量生成前确保资产提示词已基于改编稿+战略优化过一次。
 * metadata.promptSource === 'adapted' 时跳过（autoPrompt 成功即置标记；用户后续手动优化不会被重复覆盖）。
 * 优化失败不抛出——降级用现有档案继续生成。
 */
async function ensureAdaptedPrompts(assetId, { onProgress, configId, temperature } = {}) {
  const asset = getById(assetId);
  if (!asset) return false;
  let meta = {}; try { meta = JSON.parse(asset.metadata || '{}'); } catch {}
  if (meta.promptSource === 'adapted') return false;
  try {
    await autoPrompt(assetId, { onProgress, configId, temperature });
    return true;
  } catch (e) {
    console.warn(`[资产] ${asset.name} 提示词优化失败（用现有档案继续）:`, e.message);
    return false;
  }
}

const VOICE_SAMPLE_TYPES = ['greeting', 'laugh', 'cry', 'characteristic'];
const VOICE_SAMPLE_TEXT = {
  greeting: '你好，很高兴认识你。',
  laugh: '哈哈哈哈哈，太好笑了！',
  cry: '呜……呜呜呜……',
  characteristic: '这是我的招牌台词，记住了吗？',
};
const VOICE_SAMPLE_ZH = { greeting: '问候', laugh: '大笑', cry: '哭泣', characteristic: '招牌台词' };

// 单样本总时长上限：textToVoiceAuto 走失败降级链，链上每个配置各等满超时（120s×N），
// 实测把任务锁卡了 14 分钟。超时按失败落空继续；在途请求自然结束后结果被丢弃（不落库，无副作用）。
const VOICE_SAMPLE_TIMEOUT_MS = 180000;
function withTimeout(p, ms, label) {
  return Promise.race([
    p,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`${label}超时（${Math.round(ms / 1000)}s）`)), ms)),
  ]);
}

/**
 * 角色性别推断（按性别选注册音色用）：voice_prompt 的声音描述最权威（男声/少女/磁性/male voice…），
 * 其次 description 的自指身份词（男主/少年/小姐…）。刻意不看 personality_prompt 和亲属称呼——
 * 「为救妹妹」「母亲被害」这类背景故事是误判的主要来源。都命中或都无命中返回 ''——不猜，回落配置默认音色。
 */
function inferGender(asset) {
  const voiceText = String(asset?.voice_prompt || '');
  if (/男声|男音|男嗓|少年|大叔|老年男|磁性/.test(voiceText)) return 'male';
  if (/女声|女音|女嗓|少女|御姐|萝莉|女郎/.test(voiceText)) return 'female';
  if (/male voice|masculine|young male|deep male/i.test(voiceText)) return 'male';
  if (/female voice|feminine|soft female/i.test(voiceText)) return 'female';
  const text = String(asset?.description || '');
  const male = /男主|男主角|男性|男人|男孩|青年男子|中年男子|老者|老翁|王爷|公子|王子|先生/.test(text);
  const female = /女主|女主角|女性|女人|女孩|青年女子|中年女子|老妪|王妃|夫人|小姐|公主|女郎/.test(text);
  if (male && !female) return 'male';
  if (female && !male) return 'female';
  return '';
}

/** 从 LLM 返回的候选中，精确解析出一个真实存在于参考库的音色条目 */
function pickVoiceRef(items, data) {
  // 1) 直接给 file（含/不含扩展名）
  const file = String(data.file || data.voice || '').trim();
  if (file) {
    const direct = items.find((r) => r.file.toLowerCase() === file.toLowerCase());
    if (direct) return direct;
    const stem = file.replace(/\.[^.]+$/, '').toLowerCase();
    const byStem = items.find((r) => r.name.toLowerCase() === stem);
    if (byStem) return byStem;
  }
  // 2) 按 name 包含匹配
  const name = String(data.name || '').trim().toLowerCase();
  if (name) {
    const hit = items.find((r) => r.name.toLowerCase().includes(name) || name.includes(r.name.toLowerCase()));
    if (hit) return hit;
  }
  return null;
}

/**
 * AI 为角色从「参考音色库」挑选最合适的音色并绑定（不生成新的语音文件）。
 * 用大语言模型根据角色性格/外貌/声音描述，从 ComfyUI input/exampleAudio 的现成参考音色里选一个最贴合的，
 * 写入声音特征的【参考音色】行（保留其余描述）。下游给角色配音时即用该音色做声音克隆。
 */
async function matchVoice(assetId, { onProgress, temperature, configId } = {}) {
  const asset = getById(assetId);
  if (!asset) throw new Error('资产不存在');
  if (asset.type !== 'character') throw new Error('只有角色支持 AI 匹配音色');
  const { items } = require('./voiceReferenceService').listVoiceReferences();
  if (!items.length) throw new Error('参考音色库为空：请在 ComfyUI input/exampleAudio 放入音频文件');

  onProgress?.(20, '读取参考音色库...');
  const catalog = items.map((r) => `- ${r.name}：${r.intro}`).join('\n');
  const existingVoice = String(asset.voice_prompt || '').replace(/^【参考音色】.*$/gm, '').trim();
  const system = `你是一名动画配音选角指导。根据角色的特征，从给定的参考音色库中挑选一个【最贴合】的音色（性别、年龄、声线、气质都要匹配角色人设）。只输出 JSON：{"file":"文件名（含扩展名）","name":"音色名","intro":"该音色介绍"}。file 必须原样取自下列列表。`;
  const user = `角色名：${asset.name}
性格：${asset.personality_prompt || '（未定）'}
外貌/身份：${asset.appearance_prompt || asset.description || '（未定）'}
声音描述：${existingVoice || '（无）'}

可选参考音色：
${catalog}

请选一个最贴合该角色的音色，只输出 JSON。`;

  onProgress?.(45, 'AI 正在挑选音色...');
  const resp = await ai.chatWithInfoAuto({ system, user, temperature: temperature != null ? Number(temperature) : 0.3 }, configId ? { configId } : undefined);
  const data = ai.extractJson(resp.text, {});
  const chosen = pickVoiceRef(items, data);
  if (!chosen) throw new Error('AI 未能从参考音色库匹配到合适音色，请稍后重试或手动选择');

  // 绑定：写入声音特征的【参考音色】行
  const bindLine = `【参考音色】${chosen.file}｜${chosen.intro}`;
  const newVoice = [existingVoice, bindLine].filter(Boolean).join('\n');
  update(assetId, { voice_prompt: newVoice, __changeType: 'manual' });
  onProgress?.(100, `已绑定音色：${chosen.name}`);

  try {
    genLog.log({
      project_id: asset.project_id, content_type: 'asset', target_type: 'asset', target_id: assetId,
      configInfo: resp.configInfo, prompt: user, summary: `${asset.name} AI 匹配音色 → ${chosen.name}`,
    });
  } catch (e) { console.warn('[GenLog] 音色匹配记录失败:', e.message); }
  return { file: chosen.file, name: chosen.name, intro: chosen.intro, voice_prompt: newVoice };
}

/** 批量给项目所有角色 AI 匹配音色（单条失败不中断）。返回处理数。 */
async function matchAllCharacterVoices(projectId, { onProgress, temperature, configId } = {}) {
  const chars = db.prepare(
    "SELECT id, name FROM assets WHERE project_id = ? AND type = 'character' ORDER BY created_at"
  ).all(projectId);
  if (!chars.length) return 0;
  let done = 0;
  for (let i = 0; i < chars.length; i++) {
    const a = chars[i];
    const prog = (p, m) => onProgress?.(Math.min(99, Math.round(((i + (p || 0) / 100) / chars.length) * 100)), `(${i + 1}/${chars.length}) ${a.name}：${m || '处理中'}`);
    try {
      await matchVoice(a.id, { onProgress: prog, temperature, configId });
    } catch (e) { console.warn(`[资产] 音色匹配失败 ${a.name}:`, e.message); }
    done++;
  }
  return done;
}

/**
 * 批量生成角色语音样例（一致性素材集）
 * 用角色 voice_prompt（音色）作为语音参数合成样例；单条失败不中断，落库留空继续。成功写 metadata.voiceSamples。
 * 默认只生成 1 条「问候」——样例的用途是后期参考音色，一条即可；全量 4 类可用 opts.types 显式指定。
 * @param {string} assetId 角色资产 id
 * @param {{types?: string[], onProgress?: Function}} opts
 */
async function generateVoiceSamples(assetId, { types = ['greeting'], onProgress, configId, params = {}, promptOverride } = {}) {
  const asset = getById(assetId);
  if (!asset) throw new Error('资产不存在');
  if (asset.type !== 'character') throw new Error('只有角色资产支持语音样例生成');

  const explicit = configId ? { configId } : undefined;

  const { saveBufferToUploads, saveRemoteToUploads } = require('./fileStorage');
  // 音色：必须用配置里注册的 voice id（qwen3-tts 等只认注册音色）。
  // 角色 voice_prompt（描述式）作为音色提示词 hint 一并传给 TTS，用于 CosyVoice 等支持描述式音色的模型。
  // 音色按角色性别解析（aiClient：显式voice > 配置voice_male/voice_female > 厂商性别默认 > extra.voice），
  // 推断不出性别传空 → 各配置走自己的默认 voice；降级链上每家按自身 extra 解析，不串用别家注册 id。
  // voice_prompt 带【参考音色】行时改走 voiceClone（IndexTTS 音色克隆）——
  // 克隆失败直接记该样例失败，不回退注册音色（回退会产出与参考无关的音色，误导用户）。
  const voiceHint = asset.voice_prompt || '';
  const gender = inferGender(asset);
  const voiceRef = parseVoiceRef(asset.voice_prompt);

  update(assetId, { status: 'generating', error: '' });

  const samples = [];
  let okCount = 0;

  for (const type of types) {
    const label = VOICE_SAMPLE_ZH[type] || type;
    try {
      onProgress?.(5 + Math.round((okCount / types.length) * 90), `生成语音样例 ${samples.length + 1}/${types.length}: ${label}`);
      const text = VOICE_SAMPLE_TEXT[type] || '这是语音样例。';
      const result = await withTimeout(
        voiceRef
          ? ai.voiceCloneAuto(text, { ...params, audio: voiceRef }, explicit)
          : ai.textToVoiceAuto(text, { ...params, voiceHint, gender }, explicit),
        VOICE_SAMPLE_TIMEOUT_MS,
        `语音样例 ${label}`,
      );

      let webPath = result.url || '';
      if (!webPath && result.buffer) {
        webPath = await saveBufferToUploads(result.buffer, { ext: 'mp3', prefix: 'sample' });
      } else if (result.audioUrl) {
        webPath = await saveRemoteToUploads(result.audioUrl, { ext: 'mp3', prefix: 'sample' });
      } else if (result.taskId || result.id) {
        const output = await ai.pollTask(result.config, result.taskId || result.id, { interval: 3000, timeout: 120000 });
        const url = output?.audio?.url || output?.results?.[0]?.url || output?.output?.audio?.url || '';
        if (url) webPath = await saveRemoteToUploads(url, { ext: 'mp3', prefix: 'sample' });
      }

      samples.push({ type, label, url: webPath, text });
      if (webPath) {
        okCount++;
        try {
          genLog.log({
            project_id: asset.project_id, content_type: 'audio', target_type: 'asset', target_id: asset.id,
            configInfo: result.configInfo, result_path: webPath, summary: `${asset.name} 语音样例 ${label}`,
          });
        } catch (e) { console.warn('[GenLog] 语音样例记录失败:', e.message); }
      }
    } catch (e) {
      samples.push({ type, label, url: '', text: VOICE_SAMPLE_TEXT[type] || '' });
      console.warn(`[Batch] ${asset.name} 语音样例 ${label} 失败: ${e.message}`);
    }
  }

  let metadata = {};
  try { metadata = JSON.parse(asset.metadata || '{}'); } catch {}
  metadata.voiceSamples = samples;
  metadata.voiceGender = gender || ''; // 记录本次音色按什么性别解析的（''=没推断出，用配置默认），便于排查与重生成对比
  if (voiceRef) metadata.voiceRef = voiceRef; // 记录本次走音色克隆用的参考文件，便于排查与重生成对比

  if (okCount === 0) {
    metadata.generatedBy = metadata.generatedBy || {};
    update(assetId, { status: 'failed', error: '全部语音样例生成失败', metadata });
    throw new Error('全部语音样例生成失败');
  }
  metadata.generatedBy = metadata.generatedBy || {};
  update(assetId, { status: 'completed', metadata });
  onProgress?.(100, `语音样例生成完成（${okCount}/${types.length} 条成功）`);
  return { success: true, samples, okCount, total: types.length };
}

const SCENE_ANGLES = ['front', 'wide', 'top'];
const SCENE_ANGLE_ZH = { front: '平视', wide: '全景', top: '俯视' };

/**
 * 批量生成场景多角度参考图（一致性素材集）
 * 按 平视/全景/俯视 逐张生成；单张失败不中断，落库留空继续。
 * 成功后写 metadata.variants（携带 angle），file_path 指向第一张成功图（主图）。
 * @param {string} assetId 场景资产 id
 * @param {{angles?: string[], onProgress?: Function}} opts
 */
async function generateSceneImages(assetId, { angles = SCENE_ANGLES, onProgress, configId, params = {}, promptOverride } = {}) {
  const asset = getById(assetId);
  if (!asset) throw new Error('资产不存在');
  if (asset.type !== 'scene') throw new Error('只有场景资产支持多角度参考图生成');

  update(assetId, { status: 'generating', error: '' });

  const basePrompt = promptOverride || buildPrompt(asset);
  const explicit = configId ? { configId } : undefined;
  const total = angles.length;
  const variants = [];
  let firstUrl = '';
  let done = 0;

  for (const angle of angles) {
    const label = SCENE_ANGLE_ZH[angle] || angle;
    try {
      onProgress?.(5 + Math.round((done / total) * 90), `生成场景参考图 ${done + 1}/${total}: ${label}`);
      const prompt = `${basePrompt}, ${angle} view, ${label} angle, environment concept art, cinematic lighting, high quality, detailed, no characters`;
      // seed：用户显式填了则用 seed+idx（尊重用户），否则回退 1000+idx 确定性序列
      const seed = params.seed != null ? Number(params.seed) + done : 1000 + done;
      const result = await ai.textToImageAuto(prompt, { ...params, seed }, explicit);
      let url = result.url || '';
      if (!url && (result.taskId || result.id)) {
        const output = await ai.pollTask(result.config, result.taskId || result.id);
        url = output?.results?.map((r) => r.url).filter(Boolean)[0] || '';
      }
      variants.push({ angle, label, url });
      if (url) {
        if (!firstUrl) firstUrl = url;
        try {
          genLog.log({
            project_id: asset.project_id, content_type: 'image', target_type: 'asset', target_id: asset.id,
            configInfo: result.configInfo, prompt, params: { angle, seed }, result_path: url,
            summary: `${asset.name} 场景参考图 ${label}`,
          });
        } catch (e) { console.warn('[GenLog] 场景参考图记录失败:', e.message); }
      }
    } catch (e) {
      variants.push({ angle, label, url: '' });
      console.warn(`[Batch] ${asset.name} 场景 ${label} 生成失败: ${e.message}`);
    }
    done++;
  }

  let metadata = {};
  try { metadata = JSON.parse(asset.metadata || '{}'); } catch {}
  metadata.variants = variants;
  const okCount = variants.filter((v) => v.url).length;

  if (okCount === 0) {
    metadata.generatedBy = metadata.generatedBy || {};
    update(assetId, { status: 'failed', error: '全部参考图生成失败', metadata });
    throw new Error('全部参考图生成失败');
  }
  metadata.generatedBy = metadata.generatedBy || {};
  update(assetId, { status: 'completed', file_path: firstUrl, thumb_path: firstUrl, metadata });
  onProgress?.(100, `场景参考图生成完成（${okCount}/${total} 张成功）`);
  return { success: true, url: firstUrl, variants, okCount, total };
}

/**
 * 生成前提示词预览：返回本次将发给 AI 的真实 prompt（后端汇编，含注入艺术风格/世界规则），
 * 供前端弹窗展示/编辑；编辑值作 promptOverride 覆盖 buildPrompt。
 * @param {string} assetId
 * @returns {{prompt: string, apiType: string, material: object}}
 */
function promptPreview(assetId) {
  const asset = getById(assetId);
  if (!asset) throw new Error('资产不存在');
  const material = {};
  if (asset.type === 'audio') {
    let meta = {};
    try { meta = JSON.parse(asset.metadata || '{}'); } catch {}
    const sub = meta.sub_type || 'dialogue';
    const apiType = sub === 'bgm' ? 'text2music' : sub === 'song' ? 'text2song' : 'text2voice';
    const prompt = sub === 'bgm' || sub === 'song'
      ? (asset.description || asset.name || '')
      : (asset.voice_prompt || asset.description || asset.name || '');
    return { prompt, apiType, material: { sub_type: sub, voice_prompt: asset.voice_prompt || '', lyrics: meta.lyrics || '' } };
  }
  // 图片类（character/scene/prop/costume/frame）：用 buildPrompt 汇编真实提示词
  return {
    prompt: buildPrompt(asset, loadStyleContext(asset.project_id)),
    apiType: 'text2image',
    material: {
      appearance_prompt: asset.appearance_prompt || '',
      scene_overview_prompt: asset.scene_overview_prompt || '',
      scene_objects_prompt: asset.scene_objects_prompt || '',
      costume_prompt: asset.costume_prompt || '',
      prompt: asset.prompt || '',
    },
  };
}

module.exports = { list, getById, create, update, remove, contentHistory, rollbackAsset, scanDuplicates, mergeDuplicates, mergeAssetGroup, generateAsset, generateVoice, generateMusic, generateVideo, generateVoiceSamples, generatePortraitBatch, generateSceneImages, buildPrompt, loadStyleContext, extractFromScript, promptPreview, autoPrompt, autoPromptProject, autoPromptTargets, ensureAdaptedPrompts, adaptationExcerptsOf, existingAssetNamesText, inferGender, matchVoice, matchAllCharacterVoices, PROMPT_FIELDS, ASSET_TYPES, AUTO_TYPES, ALL_TYPES, PORTRAIT_ANGLES, PORTRAIT_EXPRESSIONS, VOICE_SAMPLE_TYPES, SCENE_ANGLES };
