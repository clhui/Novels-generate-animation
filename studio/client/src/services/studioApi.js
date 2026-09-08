import api from './api';

// ============ 项目 ============
export const projectApi = {
  list: () => api.get('/api/projects').then((r) => r.data),
  get: (id) => api.get(`/api/projects/${id}`).then((r) => r.data),
  create: (data) => api.post('/api/projects', data).then((r) => r.data),
  update: (id, data) => api.put(`/api/projects/${id}`, data).then((r) => r.data),
  updateSettings: (id, data) => api.put(`/api/projects/${id}/settings`, data).then((r) => r.data),
  remove: (id) => api.delete(`/api/projects/${id}`).then((r) => r.data),
  upload: (file, genre) => {
    const fd = new FormData();
    fd.append('file', file);
    if (genre) fd.append('genre', genre);
    return api.post('/api/projects/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
  },
  // 上传参考图（AI 分析弹窗用），返回 { url: '/uploads/xxx' }
  uploadImage: (file) => {
    const fd = new FormData();
    fd.append('image', file);
    return api.post('/api/projects/upload-image', fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
  },
  // 上传任意媒体（图片/视频/音频），返回 { url: '/uploads/xxx' }
  uploadMedia: (fd) => api.post('/api/projects/upload-media', fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  prompts: (id) => api.get(`/api/projects/${id}/prompts`).then((r) => r.data),
  updatePrompts: (id, data) => api.put(`/api/projects/${id}/prompts`, data).then((r) => r.data),
  // 各 AI 步骤实际使用的系统提示词（确认弹窗展示用）；传 projectId 时 analysis/adaptation 取该项目覆盖值
  systemPrompts: (projectId) => api.get('/api/system-prompts', { params: projectId ? { projectId } : {} }).then((r) => r.data),
  // 某步骤实际发送内容的分块预览（系统提示词 + 可编辑正文 + 各注入上下文块），与后端真实注入同源
  // assetType：批量资产场景（无单资产 assetId）按类型列出将处理的资产；sceneId：单镜 H3 预览该镜脚本细节与参考资产
  stepPromptPreview: (projectId, step, assetId, assetType, episodeId, sceneId) => api.get('/api/prompt-preview', { params: { projectId, step, ...(assetId ? { assetId } : {}), ...(assetType ? { assetType } : {}), ...(episodeId ? { episodeId } : {}), ...(sceneId ? { sceneId } : {}) } }).then((r) => r.data),
  analyze: (id) => api.post(`/api/projects/${id}/analyze`).then((r) => r.data),
  adaptation: (id) => api.post(`/api/projects/${id}/adaptation`).then((r) => r.data),
  adaptationMeta: (id) => api.get(`/api/projects/${id}/adaptation-meta`).then((r) => r.data),
  adaptationHistory: (id) => api.get(`/api/projects/${id}/adaptation-history`).then((r) => r.data),
  adaptationRestore: (id, versionId) => api.post(`/api/projects/${id}/adaptation/restore`, { versionId }).then((r) => r.data),
  episodes: (id) => api.get(`/api/projects/${id}/episodes`).then((r) => r.data),
  scenes: (id) => api.get(`/api/projects/${id}/scenes`).then((r) => r.data),
};

// ============ 机位管理 ============
export const cameraPosApi = {
  list: (projectId) => api.get(`/api/camera-positions/${projectId}`).then((r) => r.data),
  create: (data) => api.post('/api/camera-positions', data).then((r) => r.data),
  update: (id, data) => api.put(`/api/camera-positions/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/api/camera-positions/${id}`).then((r) => r.data),
  bind: (id, sceneId, action) => api.patch(`/api/camera-positions/${id}/bind`, { scene_id: sceneId, action }).then((r) => r.data),
  batchBind: (id, sceneIds) => api.post(`/api/camera-positions/${id}/batch-bind`, { scene_ids: sceneIds }).then((r) => r.data),
};

// ============ 镜头级资产绑定（分镜→角色/场景/服装） ============
export const sceneAssetsApi = {
  projectAssets: (projectId) => api.get(`/api/scene-assets/${projectId}`).then((r) => r.data),
  bind: (sceneId, role, assetId) => api.patch(`/api/scene-assets/${sceneId}/bind`, { role, assetId }).then((r) => r.data),
  update: (sceneId, data) => api.put(`/api/scene-assets/${sceneId}`, data).then((r) => r.data),
};

// ============ 流水线 ============
export const pipelineApi = {
  get: (projectId) => api.get(`/api/pipeline/project/${projectId}`).then((r) => r.data),
  runStep: (projectId, step, options) => api.post(`/api/pipeline/project/${projectId}/step`, { step, ...(options || {}) }).then((r) => r.data),
  storyboardEpisode: (projectId, episodeId, opts) => api.post(`/api/pipeline/project/${projectId}/episode/${episodeId}/storyboard`, { ...(opts || {}) }).then((r) => r.data),
  reposition: (projectId, opts) => api.post(`/api/pipeline/project/${projectId}/reposition`, { ...(opts || {}) }).then((r) => r.data),
  generateH3: (projectId, params) => api.post(`/api/pipeline/project/${projectId}/storyboard-h3`, { params: params || {} }).then((r) => r.data),
  regenerateSceneH3: (sceneId, params) => api.post(`/api/pipeline/scene/${sceneId}/h3-prompt`, { params: params || {} }).then((r) => r.data),
  // H3 弹窗「自动挂载参考图 + 提示词引用对账」预览（与生成注入同源）
  sceneH3Refs: (sceneId) => api.get(`/api/pipeline/scene/${sceneId}/h3-refs`).then((r) => r.data),
  generateSceneH3Video: (sceneId, params) => api.post(`/api/pipeline/scene/${sceneId}/h3-video`, { params: params || {} }).then((r) => r.data),
  // 单镜画面生成（分镜卡片「生成画面」按钮）
  generateSceneImage: (sceneId, params) => api.post(`/api/pipeline/scene/${sceneId}/image`, { params: params || {} }).then((r) => r.data),
};

// ============ 资产 ============
export const assetApi = {
  list: (projectId, params = {}) => api.get(`/api/assets/project/${projectId}`, { params }).then((r) => r.data),
  extract: (projectId, opts = {}) => api.post(`/api/assets/project/${projectId}/extract`, opts).then((r) => r.data),
  get: (id) => api.get(`/api/assets/${id}`).then((r) => r.data),
  create: (projectId, data) => api.post(`/api/assets/project/${projectId}`, data).then((r) => r.data),
  update: (id, data) => api.put(`/api/assets/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/api/assets/${id}`).then((r) => r.data),
  promptPreview: (id) => api.get(`/api/assets/${id}/prompt-preview`).then((r) => r.data),
  generate: (id, opts = {}) => api.post(`/api/assets/${id}/generate`, opts).then((r) => r.data),
  generateVoice: (id, opts = {}) => api.post(`/api/assets/${id}/generate-voice`, opts).then((r) => r.data),
  generateMusic: (id, opts = {}) => api.post(`/api/assets/${id}/generate-music`, opts).then((r) => r.data),
  generateVideo: (id, opts = {}) => api.post(`/api/assets/${id}/generate-video`, opts).then((r) => r.data),
  generatePortraits: (id, opts = {}) => api.post(`/api/assets/${id}/generate-portraits`, opts).then((r) => r.data),
  generateVoiceSamples: (id, opts = {}) => api.post(`/api/assets/${id}/generate-voice-samples`, opts).then((r) => r.data),
  generateSceneImages: (id, opts = {}) => api.post(`/api/assets/${id}/generate-scene-images`, opts).then((r) => r.data),
  autoPrompt: (id, opts) => api.post(`/api/assets/${id}/auto-prompt`, opts || {}).then((r) => r.data),
  autoPromptProject: (projectId, opts) => api.post(`/api/assets/project/${projectId}/auto-prompts`, opts || {}).then((r) => r.data),
  // AI 从参考音色库匹配并绑定角色音色（不生成语音文件）
  matchVoice: (id, opts = {}) => api.post(`/api/assets/${id}/match-voice`, opts || {}).then((r) => r.data),
  matchProjectVoices: (projectId, opts = {}) => api.post(`/api/assets/project/${projectId}/match-voices`, opts || {}).then((r) => r.data),
  scanDuplicates: (projectId) => api.get(`/api/assets/project/${projectId}/scan-duplicates`).then((r) => r.data),
  mergeDuplicates: (projectId) => api.post(`/api/assets/project/${projectId}/merge-duplicates`).then((r) => r.data),
  contentHistory: (id) => api.get(`/api/assets/${id}/content-history`).then((r) => r.data),
  rollbackContent: (id, historyId) => api.post(`/api/assets/${id}/rollback`, { historyId }).then((r) => r.data),
};

// ============ API 配置 ============
export const apiConfigApi = {
  list: () => api.get('/api/api-configs').then((r) => r.data),
  effective: () => api.get('/api/api-configs/effective').then((r) => r.data),
  capabilities: () => api.get('/api/api-configs/capabilities').then((r) => r.data),
  create: (data) => api.post('/api/api-configs', data).then((r) => r.data),
  update: (id, data) => api.put(`/api/api-configs/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/api/api-configs/${id}`).then((r) => r.data),
  setDefault: (id) => api.post(`/api/api-configs/${id}/default`).then((r) => r.data),
  test: (data) => api.post('/api/api-configs/test', data).then((r) => r.data),
  models: (data) => api.post('/api/api-configs/models', data).then((r) => r.data),
  // 能力清单自定义管理（增删改排序）
  saveCapabilities: (list) => api.put('/api/api-configs/capabilities', list).then((r) => r.data),
  resetCapabilities: () => api.delete('/api/api-configs/capabilities').then((r) => r.data),
  // debug 可能轮询 H3 视频等长任务（实测 1000s+），超时放宽到 1 小时
  debug: (data) => api.post('/api/api-configs/debug', data, { timeout: 3600000 }).then((r) => r.data),
};

// ============ 视频 ============
export const videoApi = {
  compose: (projectId, opts = {}) => api.post('/api/video/compose', { projectId, ...opts }).then((r) => r.data),
  // 异步渲染：立即返回 { taskId, status, progress }，ffmpeg 后台跑
  render: (payload) => api.post('/api/video/render', payload).then((r) => r.data),
  renderStatus: (taskId) => api.get(`/api/video/render/${taskId}`).then((r) => r.data),
};

// ============ 任务 ============
export const taskApi = {
  list: (params = {}) => api.get('/api/tasks', { params }).then((r) => r.data),
  cancel: (taskId) => api.post(`/api/tasks/${taskId}/cancel`).then((r) => r.data),
};

// ============ 生成历史记录 ============
export const generationLogApi = {
  list: (params = {}) => api.get('/api/generation-logs', { params }).then((r) => r.data),
  history: (targetType, targetId, contentType) => api.get(`/api/generation-logs/history/${targetType}/${targetId}`, { params: contentType ? { content_type: contentType } : {} }).then((r) => r.data),
  apply: (id) => api.post(`/api/generation-logs/${id}/apply`).then((r) => r.data),
  cleanup: (targetType, targetId, contentType) => api.post(`/api/generation-logs/cleanup/${targetType}/${targetId}`, null, { params: contentType ? { content_type: contentType } : {} }).then((r) => r.data),
};

// ============ ComfyUI 工作流 ============
export const workflowApi = {
  list: (params = {}) => api.get('/api/workflows', { params }).then((r) => r.data),
  get: (id) => api.get(`/api/workflows/${id}`).then((r) => r.data),
  create: (data) => api.post('/api/workflows', data).then((r) => r.data),
  update: (id, data) => api.put(`/api/workflows/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/api/workflows/${id}`).then((r) => r.data),
  duplicate: (id) => api.post(`/api/workflows/${id}/duplicate`).then((r) => r.data),
  syncBuiltin: () => api.post('/api/workflows/import-builtin').then((r) => r.data),
  history: (endpoint) => api.get('/api/workflows/history', { params: { endpoint } }).then((r) => r.data),
  importHistory: (promptId, data) => api.post(`/api/workflows/history/${promptId}/import`, data).then((r) => r.data),
  getHistoryWorkflow: (promptId, endpoint) => api.get(`/api/workflows/history/${promptId}/raw`, { params: { endpoint } }).then((r) => r.data),
  nodeInfo: (nodeType, endpoint) => api.get(`/api/workflows/node-info/${nodeType}`, { params: { endpoint } }).then((r) => r.data),
  userTemplates: () => api.get('/api/workflows/user-templates').then((r) => r.data),
  userTemplate: (filename) => api.get(`/api/workflows/user-templates/${encodeURIComponent(filename)}`).then((r) => r.data),
  // 能力必填参数 × 工作流注入目标体检（保存前预检 / 生成弹窗、调试页阻断）
  coverage: (data) => api.post('/api/workflows/coverage', data).then((r) => r.data),
  workflowCoverage: (id, cap) => api.get(`/api/workflows/${id}/coverage`, { params: { cap } }).then((r) => r.data),
};

// ============ ComfyUI 运行时管理 ============
export const comfyuiApi = {
  queue: (endpoint) => api.get('/api/comfyui/queue', { params: endpoint ? { endpoint } : {} }).then((r) => r.data),
  interrupt: (endpoint) => api.post('/api/comfyui/interrupt', { endpoint }).then((r) => r.data),
  freeMemory: (endpoint) => api.post('/api/comfyui/free-memory', { endpoint }).then((r) => r.data),
  clearQueue: (endpoint) => api.post('/api/comfyui/queue/clear', { endpoint }).then((r) => r.data),
  uploadImage: (file, endpoint) => {
    const fd = new FormData();
    fd.append('image', file);
    if (endpoint) fd.append('endpoint', endpoint);
    return api.post('/api/comfyui/upload-image', fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
  },
  objectInfo: (cls, endpoint) => api.get(`/api/comfyui/object-info/${encodeURIComponent(cls)}`, { params: endpoint ? { endpoint } : {} }).then((r) => r.data),
};

// ============ 参考音色（ComfyUI input/exampleAudio） ============
export const voiceReferenceApi = {
  list: () => api.get('/api/voice-references').then((r) => r.data),
  // <audio> 预览地址（走 studio 服务端流式代理，避免跨域）
  audioUrl: (file) => `/api/voice-references/audio?file=${encodeURIComponent(file)}`,
};

// ============ 工作流参数预设 ============
export const presetApi = {
  list: (params = {}) => api.get('/api/workflow-presets', { params }).then((r) => r.data),
  get: (id) => api.get(`/api/workflow-presets/${id}`).then((r) => r.data),
  stats: () => api.get('/api/workflow-presets/stats').then((r) => r.data),
  create: (data) => api.post('/api/workflow-presets', data).then((r) => r.data),
  update: (id, data) => api.put(`/api/workflow-presets/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/api/workflow-presets/${id}`).then((r) => r.data),
};

// ============ 全局设置 ============
export const settingsApi = {
  get: (key) => api.get(`/api/settings/${key}`).then((r) => r.data),
  all: () => api.get('/api/settings').then((r) => r.data),
  set: (key, value) => api.put(`/api/settings/${key}`, { value }).then((r) => r.data),
};

// ============ 场景参数规则 ============
export const scenarioRulesApi = {
  get: () => api.get('/api/scenario-rules').then((r) => r.data),
  save: (data) => api.put('/api/scenario-rules', data).then((r) => r.data),
  reset: () => api.delete('/api/scenario-rules').then((r) => r.data),
};

// ============ 参数注册表（唯一能力×参数定义源） ============
export const paramRegistryApi = {
  get: () => api.get('/api/param-registry').then((r) => r.data),
};

// ============ 改编战略（企划书 + 决策日志） ============
export const strategyApi = {
  summary: (projectId) => api.get(`/api/strategy/${projectId}`).then((r) => r.data),
  // 7 模块串行生成可超过全局 300s 超时，这里放宽到 10 分钟
  generate: (projectId, data) => api.post(`/api/strategy/${projectId}/generate`, data || {}, { timeout: 600000 }).then((r) => r.data),
  regenerateModule: (projectId, moduleKey, data) => api.post(`/api/strategy/${projectId}/modules/${moduleKey}/regenerate`, data || {}, { timeout: 600000 }).then((r) => r.data),
  decisions: (projectId, params = {}) => api.get(`/api/strategy/${projectId}/decisions`, { params }).then((r) => r.data),
  // 下游产物过期检测（改编稿/拆分/资产提示词/分镜 是否早于战略最后修订时间）
  staleness: (projectId) => api.get(`/api/strategy/${projectId}/downstream-staleness`).then((r) => r.data),
  decide: (projectId, data) => api.post(`/api/strategy/${projectId}/decisions`, data).then((r) => r.data),
  updateMeta: (projectId, data) => api.put(`/api/strategy/${projectId}/meta`, data).then((r) => r.data),
  exportDoc: (projectId, format = 'json') => api.post(`/api/strategy/${projectId}/export`, { format }).then((r) => r.data),
};
