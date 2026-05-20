const state = {
  projects: [],
  selectedProject: null,
};

const statusMap = {
  draft: { label: '草稿', badge: 'warn' },
  analyzing: { label: '分析中', badge: '' },
  designing: { label: '设计中', badge: '' },
  generating: { label: '生成中', badge: 'warn' },
  completed: { label: '已完成', badge: 'done' },
};

const pipeline = [
  {
    title: '导入与改编',
    description: '录入小说正文，生成影视化改编稿，保留原文与改编版本。',
    url: id => `/project-novel-upload.html?id=${id}`,
  },
  {
    title: '结构分析',
    description: '提取摘要、人物、世界观和关键情节，为后续生产定调。',
    url: id => `/project-novel-analysis.html?id=${id}`,
  },
  {
    title: '角色资产',
    description: '管理角色设定、形象提示词、立绘、声音样本和服装。',
    url: id => `/project-character.html?id=${id}`,
  },
  {
    title: '剧集拆分',
    description: '把长篇内容切成可生产的剧集，并为每集关联资产。',
    url: id => `/project-episode-breakdown.html?id=${id}`,
  },
  {
    title: '场景设计',
    description: '沉淀地点、镜头场景、首帧图和生成参数。',
    url: id => `/project-scene.html?id=${id}`,
  },
  {
    title: '分镜脚本',
    description: '生成镜头表、对白、动作和镜头运动说明。',
    url: id => `/project-storyboard.html?id=${id}`,
  },
  {
    title: '动画与音频',
    description: '调用 ComfyUI、TTS 和音效工作流，批量生成片段。',
    url: id => `/project-animation.html?id=${id}`,
  },
  {
    title: '导出检查',
    description: '检查素材缺口、任务状态和最终合成前的交付清单。',
    url: id => `/project-audio.html?id=${id}`,
  },
];

const tools = [
  { title: 'API 配置', description: '管理大模型、图像、视频、语音等服务密钥和默认模型。', url: '/api-config.html' },
  { title: '工作流管理', description: '维护 ComfyUI 工作流、节点映射、参数预设和分类。', url: '/workflow-manager.html' },
  { title: '资产库', description: '查看全局资产、角色、服装、场景、音频和生成结果。', url: '/assets.html' },
  { title: '场景管理', description: '统一浏览场景拆分、首帧图、视频片段和镜头任务。', url: '/scene-manager.html' },
  { title: 'ComfyUI 服务', description: '连接本地或远程 ComfyUI，检查服务和工作流状态。', url: '/comfyui-server-config.html' },
  { title: '适配器测试', description: '调试多供应商 AI 适配器和单次调用参数。', url: '/adapter-demo.html' },
];

document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  renderPipeline();
  renderTools();
  loadProjects();
});

function bindEvents() {
  document.getElementById('newProjectBtn').addEventListener('click', openCreateModal);
  document.getElementById('refreshBtn').addEventListener('click', loadProjects);
  document.getElementById('statusFilter').addEventListener('change', loadProjects);
  document.getElementById('sortFilter').addEventListener('change', loadProjects);
  document.getElementById('createForm').addEventListener('submit', createProject);

  document.querySelectorAll('[data-close-modal]').forEach(element => {
    element.addEventListener('click', closeCreateModal);
  });

  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      document.querySelectorAll('.nav-item').forEach(link => link.classList.remove('active'));
      item.classList.add('active');
    });
  });
}

async function loadProjects() {
  const grid = document.getElementById('projectGrid');
  grid.innerHTML = '<div class="empty-state">正在加载项目...</div>';
  setSystemStatus('连接中');

  try {
    const params = new URLSearchParams();
    const status = document.getElementById('statusFilter').value;
    const [sortBy, order] = document.getElementById('sortFilter').value.split('-');
    if (status) params.set('status', status);
    params.set('sortBy', sortBy);
    params.set('order', order);

    const response = await fetch(`/api/novels?${params.toString()}`);
    if (!response.ok) throw new Error(`项目接口返回 ${response.status}`);

    const data = await response.json();
    state.projects = normalizeList(data);
    state.selectedProject = state.projects[0] || null;
    renderProjects();
    renderMetrics();
    renderInspector();
    setSystemStatus('可用');
  } catch (error) {
    console.error(error);
    grid.innerHTML = '<div class="empty-state">项目加载失败，请确认服务已启动。</div>';
    setSystemStatus('离线');
    showToast(error.message || '加载失败');
  }
}

function normalizeList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.data)) return data.data;
  if (Array.isArray(data.projects)) return data.projects;
  if (Array.isArray(data.novels)) return data.novels;
  return [];
}

function renderProjects() {
  const grid = document.getElementById('projectGrid');
  if (!state.projects.length) {
    grid.innerHTML = `
      <div class="empty-state">
        暂无项目。创建第一个项目后，工作台会自动生成制作路线。
      </div>
    `;
    return;
  }

  grid.innerHTML = state.projects.map(project => {
    const id = getProjectId(project);
    const step = clampStep(project.currentStep);
    const status = statusMap[project.status] || statusMap.draft;
    const summary = project.analysis?.summary || project.summary || textPreview(project.content) || '还没有项目摘要。';
    return `
      <article class="project-card" data-project-id="${escapeHtml(id)}">
        <div class="project-title-row">
          <h3>${escapeHtml(project.title || '未命名项目')}</h3>
          <span class="badge ${status.badge}">${status.label}</span>
        </div>
        <p class="summary">${escapeHtml(summary)}</p>
        <div>
          <div class="meta-row">
            <span>第 ${step} 步：${pipeline[step - 1].title}</span>
            <span>${Math.round((step - 1) / (pipeline.length - 1) * 100)}%</span>
          </div>
          <div class="progress-track" aria-hidden="true">
            <div class="progress-fill" style="width:${Math.round((step - 1) / (pipeline.length - 1) * 100)}%"></div>
          </div>
        </div>
        <div class="meta-row">
          <span>创建 ${formatDate(project.createdAt)}</span>
          <span>更新 ${formatDate(project.updatedAt)}</span>
        </div>
        <div class="card-actions">
          <button class="btn primary" type="button" data-action="select" data-id="${escapeHtml(id)}">继续制作</button>
          <a class="btn secondary" href="${pipeline[step - 1].url(id)}">打开步骤</a>
        </div>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('[data-action="select"]').forEach(button => {
    button.addEventListener('click', () => selectProject(button.dataset.id));
  });
}

function renderMetrics() {
  const projects = state.projects;
  const active = projects.filter(project => !['completed'].includes(project.status)).length;
  const done = projects.filter(project => project.status === 'completed').length;
  const latest = projects
    .map(project => project.updatedAt || project.createdAt)
    .filter(Boolean)
    .sort()
    .pop();

  document.getElementById('metricProjects').textContent = projects.length;
  document.getElementById('metricActive').textContent = active;
  document.getElementById('metricDone').textContent = done;
  document.getElementById('metricUpdated').textContent = formatDate(latest);
}

function renderInspector() {
  const target = document.getElementById('projectInspector');
  const project = state.selectedProject;

  if (!project) {
    target.innerHTML = '<p class="muted">选择一个项目后，可在这里继续制作、运行 AI 步骤或进入专业工具页。</p>';
    return;
  }

  const id = getProjectId(project);
  const step = clampStep(project.currentStep);
  target.innerHTML = `
    <div>
      <h3>${escapeHtml(project.title || '未命名项目')}</h3>
      <p class="muted">${escapeHtml(project.analysis?.summary || textPreview(project.content) || '还没有摘要，建议先运行结构分析。')}</p>
    </div>
    <div class="quick-list">
      ${pipeline.map((item, index) => `
        <a class="quick-action" href="${item.url(id)}">
          <span>${index + 1}. ${item.title}</span>
          <span>${index + 1 === step ? '当前' : '进入'}</span>
        </a>
      `).join('')}
    </div>
    <div class="inspector-actions">
      <button class="btn primary" type="button" data-run="analyze" data-id="${escapeHtml(id)}">运行分析</button>
      <button class="btn secondary" type="button" data-run="adapt" data-id="${escapeHtml(id)}">生成改编稿</button>
      <button class="btn secondary" type="button" data-run="assets" data-id="${escapeHtml(id)}">提取资产</button>
      <button class="btn danger" type="button" data-run="delete" data-id="${escapeHtml(id)}">删除项目</button>
    </div>
  `;

  target.querySelectorAll('[data-run]').forEach(button => {
    button.addEventListener('click', () => runProjectAction(button.dataset.run, button.dataset.id));
  });
}

function renderPipeline() {
  document.getElementById('pipelineSteps').innerHTML = pipeline.map((item, index) => `
    <article class="step">
      <span class="step-number">${index + 1}</span>
      <h3>${item.title}</h3>
      <p>${item.description}</p>
    </article>
  `).join('');
}

async function renderTools() {
  document.getElementById('toolGrid').innerHTML = tools.map(tool => `
    <article class="tool-card">
      <div>
        <h3>${tool.title}</h3>
        <p>${tool.description}</p>
      </div>
      <a class="btn secondary" href="${tool.url}">打开</a>
    </article>
  `).join('');
}

async function createProject(event) {
  event.preventDefault();
  const title = document.getElementById('projectTitle').value.trim();
  const content = document.getElementById('projectContent').value.trim();
  if (!title || !content) return;

  try {
    const response = await fetch('/api/novels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, content }),
    });
    if (!response.ok) throw new Error(`创建失败：${response.status}`);

    const project = await response.json();
    const id = getProjectId(project);
    closeCreateModal();
    showToast('项目已创建');
    window.location.href = id ? `/project-novel-upload.html?id=${id}` : '/';
  } catch (error) {
    showToast(error.message || '创建失败');
  }
}

async function runProjectAction(action, id) {
  const actionConfig = {
    analyze: { url: `/api/novels/${id}/analyze`, method: 'POST', label: '分析任务已提交' },
    adapt: { url: `/api/novels/${id}/adapt-script`, method: 'POST', label: '改编任务已提交' },
    assets: { url: `/api/extract-assets/${id}`, method: 'POST', label: '资产提取已提交' },
  };

  if (action === 'delete') {
    if (!await showConfirm('确定删除这个项目吗？此操作不可恢复。')) return;
    try {
      const response = await fetch(`/api/novels/${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error(`删除失败：${response.status}`);
      showToast('项目已删除');
      await loadProjects();
    } catch (error) {
      showToast(error.message || '删除失败');
    }
    return;
  }

  const config = actionConfig[action];
  if (!config) return;
  showToast('正在提交任务...');
  try {
    const response = await fetch(config.url, { method: config.method });
    if (!response.ok) throw new Error(`任务失败：${response.status}`);
    showToast(config.label);
    await loadProjects();
  } catch (error) {
    showToast(error.message || '任务失败');
  }
}

function selectProject(id) {
  state.selectedProject = state.projects.find(project => getProjectId(project) === id) || null;
  renderInspector();
  document.getElementById('projects').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function openCreateModal() {
  const modal = document.getElementById('createModal');
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.getElementById('projectTitle').focus();
}

function closeCreateModal() {
  const modal = document.getElementById('createModal');
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.getElementById('createForm').reset();
}

function setSystemStatus(text) {
  document.getElementById('systemStatus').textContent = text;
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove('show'), 2800);
}

function getProjectId(project) {
  return String(project?.id || project?._id || '');
}

function clampStep(step) {
  const numeric = Number(step) || 1;
  return Math.min(Math.max(numeric, 1), pipeline.length);
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' });
}

function textPreview(text) {
  if (!text) return '';
  const compact = String(text).replace(/\s+/g, ' ').trim();
  return compact.length > 88 ? `${compact.slice(0, 88)}...` : compact;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}
