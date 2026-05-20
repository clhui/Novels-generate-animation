/**
 * ComfyUI 工作流管理器
 * 管理工作流浏览、预设创建、编辑和删除
 */
class WorkflowManager {
  constructor() {
    this.workflows = [];
    this.presets = [];
    this.stats = {};
    this.init();
  }

  /**
   * 初始化
   */
  async init() {
    await this.loadWorkflows();
    await this.loadPresets();
    await this.loadStats();
    this.render();
  }

  /**
   * 加载工作流列表
   */
  async loadWorkflows() {
    try {
      const response = await fetch('/comfyui_workflows/workflows.json');
      this.workflows = await response.json();
      console.log('✅ 已加载工作流:', this.workflows.length);
    } catch (error) {
      console.error('❌ 加载工作流失败:', error);
      this.workflows = [];
    }
  }

  /**
   * 加载预设列表
   */
  async loadPresets() {
    try {
      const response = await fetch('/api/presets');
      const data = await response.json();
      this.presets = data.success ? data.presets : [];
      console.log('✅ 已加载预设:', this.presets.length);
    } catch (error) {
      console.error('❌ 加载预设失败:', error);
      this.presets = [];
    }
  }

  /**
   * 加载预设统计
   */
  async loadStats() {
    try {
      const response = await fetch('/api/presets-stats');
      const data = await response.json();
      this.stats = data.success ? data.stats : {};
      console.log('✅ 已加载统计:', this.stats);
    } catch (error) {
      console.error('❌ 加载统计失败:', error);
      this.stats = {};
    }
  }

  /**
   * 渲染工作流列表
   */
  renderWorkflows() {
    const container = document.getElementById('workflow-list');
    if (!container) return;

    container.innerHTML = '';

    if (this.workflows.length === 0) {
      container.innerHTML = '<p style="color: #999;">暂无工作流</p>';
      return;
    }

    this.workflows.forEach(workflow => {
      const card = document.createElement('div');
      card.className = 'workflow-card';
      card.style.cssText = `
        padding: 1.5rem;
        border: 1px solid #ddd;
        border-radius: 8px;
        background: white;
        transition: all 0.3s ease;
      `;
      card.onmouseover = () => card.style.boxShadow = '0 4px 12px rgba(0,0,0,0.1)';
      card.onmouseout = () => card.style.boxShadow = 'none';

      const categoryLabel = this.getCategoryLabel(workflow.category);
      const presetsCount = this.presets.filter(p => p.workflowId === workflow.id).length;

      card.innerHTML = `
        <div style="margin-bottom: 1rem;">
          <h4 style="margin: 0 0 0.5rem 0; color: #333;">${workflow.name}</h4>
          <span style="display: inline-block; background: #e8e8ff; color: #5555cc; padding: 2px 8px; border-radius: 3px; font-size: 0.85rem; margin-right: 0.5rem;">${categoryLabel}</span>
          <span style="display: inline-block; background: #f0f0f0; color: #666; padding: 2px 8px; border-radius: 3px; font-size: 0.85rem;">${presetsCount} 个预设</span>
        </div>
        <p style="margin: 0.5rem 0 1rem 0; color: #666; font-size: 0.9rem;">${workflow.description}</p>
        <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
          ${workflow.tags ? workflow.tags.map(tag => `<span style="background: #fff3cd; color: #856404; padding: 2px 6px; border-radius: 3px; font-size: 0.8rem;">${tag}</span>`).join('') : ''}
        </div>
        <button class="btn btn-success" onclick="workflowManager.createPresetFromWorkflow('${workflow.id}')" style="margin-top: 1rem; width: 100%;">创建预设</button>
      `;

      container.appendChild(card);
    });
  }

  /**
   * 渲染预设列表
   */
  renderPresets() {
    const container = document.getElementById('preset-list');
    const emptyMsg = document.getElementById('preset-empty');

    if (!container) return;

    container.innerHTML = '';

    if (this.presets.length === 0) {
      if (emptyMsg) emptyMsg.style.display = 'block';
      return;
    }

    if (emptyMsg) emptyMsg.style.display = 'none';

    this.presets.forEach(preset => {
      const workflow = this.workflows.find(w => w.id === preset.workflowId);
      const card = document.createElement('div');
      card.className = 'preset-card';
      card.style.cssText = `
        padding: 1.5rem;
        border: 2px solid #e8d7f1;
        border-radius: 8px;
        background: linear-gradient(135deg, #f9f5ff 0%, #f5f0ff 100%);
        transition: all 0.3s ease;
      `;
      card.onmouseover = () => {
        card.style.borderColor = '#c9a0dd';
        card.style.boxShadow = '0 4px 12px rgba(201,160,221,0.3)';
      };
      card.onmouseout = () => {
        card.style.borderColor = '#e8d7f1';
        card.style.boxShadow = 'none';
      };

      const createdDate = new Date(preset.createdAt).toLocaleDateString('zh-CN');

      card.innerHTML = `
        <div style=\"margin-bottom: 1rem;\">
          <h4 style=\"margin: 0 0 0.5rem 0; color: #333;\">${preset.name}</h4>
          <p style=\"margin: 0; font-size: 0.85rem; color: #999;\">工作流: ${workflow?.name || preset.workflowId}</p>
          <p style=\"margin: 0.3rem 0; font-size: 0.85rem; color: #999;\">创建: ${createdDate}</p>
        </div>
        ${preset.description ? `<p style=\"margin: 0.5rem 0; color: #666; font-size: 0.9rem;\">${preset.description}</p>` : ''}
        ${preset.tags && preset.tags.length > 0 ? `<div style=\"margin: 0.5rem 0;\">${preset.tags.map(tag => `<span style=\"background: #fff3cd; color: #856404; padding: 2px 6px; border-radius: 3px; font-size: 0.8rem; margin-right: 0.3rem;\">${tag}</span>`).join('')}</div>` : ''}
        <div style=\"display: flex; gap: 0.5rem; margin-top: 1rem;\">
          <button class=\"btn btn-success\" onclick=\"workflowManager.editPreset('${preset.id}')\" style=\"flex: 1; padding: 0.5rem; font-size: 0.9rem;\">编辑</button>
          <button class=\"btn btn-danger\" onclick=\"workflowManager.deletePreset('${preset.id}')\" style=\"flex: 1; padding: 0.5rem; font-size: 0.9rem;\">删除</button>
        </div>
      `;

      container.appendChild(card);
    });
  }

  /**
   * 渲染预设统计
   */
  renderStats() {
    const container = document.getElementById('stats-container');
    if (!container) return;

    const stats = [
      { label: '总预设数', value: this.stats.totalPresets || 0 },
      { label: '工作流数', value: this.stats.totalWorkflows || 0 },
      { label: '标签数', value: this.stats.totalTags || 0 }
    ];

    container.innerHTML = stats.map(stat => `
      <div style=\"padding: 1rem; background: white; border-radius: 5px; text-align: center;\">
        <div style=\"font-size: 1.5rem; font-weight: bold; color: #667eea;\">${stat.value}</div>
        <div style=\"color: #666; font-size: 0.9rem;\">${stat.label}</div>
      </div>
    `).join('');
  }

  /**
   * 渲染所有内容
   */
  render() {
    this.renderWorkflows();
    this.renderPresets();
    this.renderStats();
  }

  /**
   * 创建新预设
   */
  createPresetFromWorkflow(workflowId) {
    const workflow = this.workflows.find(w => w.id === workflowId);
    if (!workflow) return;

    // 填充预设表单
    document.getElementById('presetId').value = '';
    document.getElementById('presetName').value = `${workflow.name} - ${new Date().toLocaleDateString()}`;
    document.getElementById('presetWorkflow').value = workflowId;
    document.getElementById('presetDescription').value = '';
    document.getElementById('presetTags').value = '';

    this.updatePresetWorkflowParams();
    this.openPresetModal(`创建 ${workflow.name} 预设`);
  }

  /**
   * 编辑预设
   */
  editPreset(presetId) {
    const preset = this.presets.find(p => p.id === presetId);
    if (!preset) return;

    // 填充预设表单
    document.getElementById('presetId').value = presetId;
    document.getElementById('presetName').value = preset.name;
    document.getElementById('presetWorkflow').value = preset.workflowId;
    document.getElementById('presetDescription').value = preset.description || '';
    document.getElementById('presetTags').value = (preset.tags || []).join(', ');

    this.updatePresetWorkflowParams();
    this.openPresetModal(`编辑预设: ${preset.name}`);
  }

  /**
   * 删除预设
   */
  async deletePreset(presetId) {
    const preset = this.presets.find(p => p.id === presetId);
    if (!preset) return;

    if (!await showConfirm(`确定删除预设 \"${preset.name}\" 吗？`)) return;

    try {
      const response = await fetch(`/api/presets/${presetId}`, {
        method: 'DELETE'
      });
      const data = await response.json();

      if (data.success) {
        console.log('✅ 预设已删除');
        await this.loadPresets();
        await this.loadStats();
        this.render();
      } else {
        showToast('删除失败: ' + data.message);
      }
    } catch (error) {
      console.error('❌ 删除失败:', error);
      showToast('删除失败: ' + error.message);
    }
  }

  /**
   * 更新预设工作流参数
   */
  updatePresetWorkflowParams() {
    const workflowId = document.getElementById('presetWorkflow')?.value;
    if (!workflowId) return;

    const container = document.getElementById('presetParamsContainer');
    if (!container) return;

    container.innerHTML = '';

    // 获取工作流信息
    const workflow = this.workflows.find(w => w.id === workflowId);
    if (!workflow) return;

    // 根据工作流类型显示不同的参数
    const params = [];

    if (workflowId.includes('text2image')) {
      params.push(
        { name: 'seed', label: '随机种子', type: 'number', value: -1 },
        { name: 'steps', label: '采样步数', type: 'number', value: 20 },
        { name: 'cfg', label: 'CFG值', type: 'number', value: 8, step: 0.5 }
      );
    } else if (workflowId.includes('text2voice')) {
      params.push(
        { name: 'speaker', label: '发音人', type: 'text', value: 'default' },
        { name: 'speed', label: '语速', type: 'number', value: 1.0, step: 0.1 }
      );
    } else if (workflowId.includes('text2music')) {
      params.push(
        { name: 'duration', label: '时长(秒)', type: 'number', value: 30 },
        { name: 'style', label: '风格', type: 'text', value: 'ambient' }
      );
    }

    params.forEach(param => {
      const group = document.createElement('div');
      group.className = 'form-group';
      group.style.marginBottom = '1rem';

      const input = document.createElement('input');
      input.type = param.type;
      input.name = param.name;
      input.value = param.value;
      if (param.step) input.step = param.step;
      input.style.width = '100%';
      input.style.padding = '8px';
      input.style.border = '1px solid #ddd';
      input.style.borderRadius = '4px';

      const label = document.createElement('label');
      label.textContent = param.label;
      label.style.display = 'block';
      label.style.marginBottom = '0.5rem';
      label.style.fontWeight = '600';

      group.appendChild(label);
      group.appendChild(input);
      container.appendChild(group);
    });
  }

  /**
   * 打开预设模态框
   */
  openPresetModal(title) {
    const modal = document.getElementById('presetModal');
    const modalTitle = document.getElementById('presetModalTitle');
    if (modal && modalTitle) {
      modalTitle.textContent = title;
      modal.classList.add('active');
    }
  }

  /**
   * 关闭预设模态框
   */
  closePresetModal() {
    const modal = document.getElementById('presetModal');
    if (modal) {
      modal.classList.remove('active');
    }
  }

  /**
   * 保存预设
   */
  async savePreset(event) {
    event.preventDefault();

    const presetId = document.getElementById('presetId')?.value;
    const name = document.getElementById('presetName')?.value;
    const workflowId = document.getElementById('presetWorkflow')?.value;
    const description = document.getElementById('presetDescription')?.value || '';
    const tagsStr = document.getElementById('presetTags')?.value || '';

    if (!name || !workflowId) {
      showToast('请填写必填项');
      return;
    }

    // 收集参数
    const parameters = {};
    const paramsContainer = document.getElementById('presetParamsContainer');
    if (paramsContainer) {
      paramsContainer.querySelectorAll('input').forEach(input => {
        const value = input.type === 'number' ? parseFloat(input.value) : input.value;
        parameters[input.name] = value;
      });
    }

    const presetData = {
      name,
      workflowId,
      description,
      tags: tagsStr.split(',').map(t => t.trim()).filter(t => t),
      parameters,
      loraConfig: {},
      controlNetConfig: {},
      nodeMapping: {}
    };

    try {
      const url = presetId ? `/api/presets/${presetId}` : '/api/presets';
      const method = presetId ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(presetData)
      });

      const data = await response.json();

      if (data.success) {
        console.log('✅ 预设已保存');
        this.closePresetModal();
        await this.loadPresets();
        await this.loadStats();
        this.render();
      } else {
        showToast('保存失败: ' + data.message);
      }
    } catch (error) {
      console.error('❌ 保存失败:', error);
      showToast('保存失败: ' + error.message);
    }
  }

  /**
   * 获取分类标签
   */
  getCategoryLabel(category) {
    const labels = {
      'text2image': '📸 文生图',
      'text2voice': '🎤 文生语音',
      'text2music': '🎵 文生音乐',
      'text2sound': '🔊 文生音效',
      'text2video': '🎬 文生视频',
      'image2video': '🎥 图生视频',
      'image2image': '🖼️ 图生图',
      'lip2video': '🗣️ 对口型'
    };
    return labels[category] || category;
  }
}

// 全局实例
let workflowManager = null;

// 页面加载时初始化
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('workflow-management-tab')) {
      workflowManager = new WorkflowManager();
    }
  });
} else {
  if (document.getElementById('workflow-management-tab')) {
    workflowManager = new WorkflowManager();
  }
}

// 导出全局函数供HTML调用
function openNewPresetModal() {
  if (workflowManager) {
    document.getElementById('presetId').value = '';
    document.getElementById('presetName').value = '';
    document.getElementById('presetWorkflow').value = '';
    document.getElementById('presetDescription').value = '';
    document.getElementById('presetTags').value = '';
    workflowManager.updatePresetWorkflowParams();
    workflowManager.openPresetModal('新建工作流预设');
  }
}

function closePresetModal() {
  if (workflowManager) {
    workflowManager.closePresetModal();
  }
}

function savePreset(event) {
  if (workflowManager) {
    workflowManager.savePreset(event);
  }
}
