/**
 * 适配器前端集成脚本
 * 用于在 api-config.html 中集成所有 5 个 API 适配器
 * 
 * 功能：
 * - 动态加载和渲染适配器表单
 * - 处理表单验证和提交
 * - 管理配置历史记录
 * - ComfyUI 工作流特殊处理
 */

class AdapterIntegration {
  constructor() {
    this.currentAdapter = null;
    this.formEngine = null;
    this.configManager = new ConfigurationManager();
    this.init();
  }

  /**
   * 初始化集成
   */
  init() {
    console.log('初始化适配器集成...');
    this.setupTabHandlers();
    this.setupAdapterSelectors();
  }

  /**
   * 设置选项卡切换处理
   */
  setupTabHandlers() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tabName = e.target.closest('.tab-btn').dataset.tab;
        this.switchTab(tabName);
      });
    });
  }

  /**
   * 切换选项卡
   */
  switchTab(tabName) {
    // 隐藏所有选项卡内容
    document.querySelectorAll('.tab-content').forEach(tab => {
      tab.style.display = 'none';
    });

    // 移除所有活动按钮
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.remove('active');
    });

    // 显示选中的选项卡
    const tabContent = document.getElementById(`${tabName}-tab`);
    if (tabContent) {
      tabContent.style.display = 'block';
    }

    // 激活选中的按钮
    const activeBtn = document.querySelector(`.tab-btn[data-tab="${tabName}"]`);
    if (activeBtn) {
      activeBtn.classList.add('active');
    }

    // 如果是适配器选项卡，初始化表单引擎
    if (tabName === 'api-adapters' && !this.formEngine) {
      this.initializeFormEngine();
    }
  }

  /**
   * 设置适配器选择器
   */
  setupAdapterSelectors() {
    document.querySelectorAll('.adapter-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const adapterType = btn.dataset.adapter;
        await this.selectAdapter(adapterType);
      });
    });
  }

  /**
   * 初始化表单引擎
   */
  initializeFormEngine() {
    const wrapper = document.getElementById('adapter-form-wrapper');
    if (wrapper && typeof AdapterFormEngine !== 'undefined') {
      this.formEngine = new AdapterFormEngine(wrapper);
    }
  }

  /**
   * 选择适配器
   */
  async selectAdapter(adapterType) {
    try {
      this.showLoading(`正在加载 ${adapterType} 适配器...`);

      // 更新按钮状态
      document.querySelectorAll('.adapter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.adapter === adapterType);
      });

      // 获取适配器 Schema
      const response = await fetch(`/api/adapters/schema/${adapterType}`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const schema = await response.json();
      console.log(`已加载 ${adapterType} Schema:`, schema);

      // 初始化表单引擎（如果还没初始化）
      if (!this.formEngine) {
        this.initializeFormEngine();
      }

      // 清空并渲染表单
      const wrapper = document.getElementById('adapter-form-wrapper');
      if (wrapper) {
        wrapper.innerHTML = '';
        this.formEngine.renderForm(schema, adapterType);
        this.currentAdapter = adapterType;

        // ComfyUI 特殊处理
        if (adapterType === 'comfyui') {
          setTimeout(() => this.setupComfyUIHandlers(), 100);
        }

        // 设置表单提交处理
        this.setupFormSubmitHandler(adapterType);
      }

      this.hideLoading();
      this.showSuccess(`${adapterType} 适配器已加载！`);
    } catch (error) {
      this.hideLoading();
      console.error('Adapter loading error:', error);
      this.showError(`加载适配器失败: ${error.message}`);
    }
  }

  /**
   * ComfyUI 特殊处理：工作流动态加载
   */
  setupComfyUIHandlers() {
    const categorySelect = document.querySelector('[name="workflowCategory"]');
    if (categorySelect) {
      console.log('设置 ComfyUI 工作流类别选择处理...');
      categorySelect.addEventListener('change', async (e) => {
        await this.updateWorkflowOptions(e.target.value);
      });
      
      // 初始加载默认类别的工作流
      if (categorySelect.value) {
        this.updateWorkflowOptions(categorySelect.value).catch(err => {
          console.error('Failed to load workflows:', err);
        });
      }
    }
  }

  /**
   * 更新工作流选项
   * 任务 4：根据选择的工作流类别动态加载工作流选项
   */
  async updateWorkflowOptions(category) {
    try {
      console.log(`🔄 正在更新工作流列表，类别: ${category}`);
      this.showLoading(`加载 ${category} 工作流...`);
      
      // 从后端获取 ComfyUI Schema
      const response = await fetch(`/api/adapters/schema/comfyui`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const schema = await response.json();
      console.log('ComfyUI Schema:', schema);

      // 从 schema 中找到 workflowId 字段的 options
      const workflowField = schema.find ? schema.find(field => field.name === 'workflowId') : null;
      
      if (workflowField && workflowField.options && Array.isArray(workflowField.options)) {
        // 按类别过滤工作流
        const filteredWorkflows = workflowField.options.filter(w => {
          return w.category === category || w.group === category;
        });

        console.log(`📊 找到 ${filteredWorkflows.length} 个匹配的工作流`);

        const workflowSelect = document.querySelector('[name="workflowId"]');
        if (workflowSelect) {
          // 清空旧选项（保留首个空白选项）
          const emptyOption = workflowSelect.querySelector('option[value=""]');
          workflowSelect.innerHTML = '';
          if (emptyOption) {
            workflowSelect.appendChild(emptyOption);
          } else {
            const empty = document.createElement('option');
            empty.value = '';
            empty.textContent = '请选择工作流...';
            workflowSelect.appendChild(empty);
          }

          // 添加过滤后的工作流选项
          filteredWorkflows.forEach(w => {
            const option = document.createElement('option');
            option.value = w.value || w.id;
            option.textContent = w.label || w.name;
            if (w.description) {
              option.title = w.description;
            }
            workflowSelect.appendChild(option);
          });

          this.hideLoading();
          this.showSuccess(`✅ 已加载 ${filteredWorkflows.length} 个工作流`);
          console.log(`✅ 已更新工作流选项`);
        } else {
          console.warn('⚠️ 未找到工作流选择框');
          this.hideLoading();
        }
      } else {
        console.warn('⚠️ Schema 中未找到工作流字段或选项为空');
        this.hideLoading();
        this.showError('未找到可用的工作流列表');
      }
    } catch (error) {
      this.hideLoading();
      console.error('❌ 更新工作流选项失败:', error);
      this.showError(`更新工作流列表失败: ${error.message}`);
    }
  }

  /**
   * 设置表单提交处理
   */
  setupFormSubmitHandler(adapterType) {
    // 监听表单引擎的提交事件
    const wrapper = document.getElementById('adapter-form-wrapper');
    if (wrapper) {
      // 查找提交按钮（如果是由 AdapterFormEngine 创建的）
      const submitBtn = wrapper.querySelector('button[type="submit"]') || 
                       wrapper.querySelector('[data-action="submit"]');
      
      if (submitBtn) {
        submitBtn.addEventListener('click', async (e) => {
          e.preventDefault();
          
          // 收集表单数据
          const formData = {};
          const inputs = wrapper.querySelectorAll('input, select, textarea');
          inputs.forEach(input => {
            if (input.name) {
              if (input.type === 'checkbox') {
                formData[input.name] = input.checked;
              } else if (input.type === 'number') {
                formData[input.name] = parseFloat(input.value);
              } else {
                formData[input.name] = input.value;
              }
            }
          });

          console.log(`提交 ${adapterType} 配置:`, formData);
          await this.submitConfiguration(adapterType, formData);
        });
      }
    }
  }

  /**
   * 提交配置
   */
  async submitConfiguration(adapterType, config) {
    try {
      this.showLoading('正在验证配置...');

      // 验证配置
      const validateResponse = await fetch('/api/adapters/validate-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adapterType,
          config
        })
      });

      if (!validateResponse.ok) {
        throw new Error(`HTTP ${validateResponse.status}`);
      }

      const validateResult = await validateResponse.json();
      console.log('验证结果:', validateResult);

      if (!validateResult.success) {
        this.hideLoading();
        this.showError(`配置验证失败: ${validateResult.message}`);
        return;
      }

      // 保存配置到历史记录
      const configId = this.configManager.saveConfiguration(adapterType, config);
      console.log(`配置已保存，ID: ${configId}`);

      this.hideLoading();
      this.showSuccess('✅ 配置验证成功并已保存！');
      
      // 更新历史记录显示
      this.updateConfigHistory();
    } catch (error) {
      this.hideLoading();
      console.error('Submit error:', error);
      this.showError(`提交配置失败: ${error.message}`);
    }
  }

  /**
   * 更新配置历史显示
   */
  updateConfigHistory() {
    const historyContainer = document.getElementById('config-history');
    if (!historyContainer) return;

    const configs = this.configManager.getConfigurations();

    if (configs.length === 0) {
      historyContainer.innerHTML = '<p style="color: #999;">暂无配置历史</p>';
      return;
    }

    historyContainer.innerHTML = `
      <h3>📋 配置历史 (${configs.length})</h3>
      <div class="config-list">
        ${configs.reverse().map(c => `
          <div class="config-item">
            <div class="config-info">
              <span class="adapter-tag">${c.adapterType}</span>
              <span class="config-name">${c.name}</span>
              <span class="config-time">${new Date(c.timestamp).toLocaleString('zh-CN')}</span>
            </div>
            <div class="config-actions">
              <button onclick="adapterIntegration.loadConfiguration(${c.id})" class="btn-load">📤 使用</button>
              <button onclick="adapterIntegration.deleteConfiguration(${c.id})" class="btn-delete">🗑️ 删除</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  /**
   * 加载配置
   * 任务 5：根据保存的配置自动反填表单
   */
  async loadConfiguration(id) {
    try {
      const config = this.configManager.loadConfiguration(id);
      if (!config) {
        this.showError('配置不存在或已删除');
        return;
      }

      console.log('📄 正在加载配置:', config);
      this.showLoading(`正在加载 ${config.adapterType} 配置...`);

      // 选择適配器
      await this.selectAdapter(config.adapterType);

      // 等待表单渲架完成
      await new Promise(resolve => setTimeout(resolve, 500));

      // 在表单中填充配置数据
      if (this.formEngine) {
        console.log('✅ 正在填充表单数据...');
        this.formEngine.setFormData(config.config);
        console.log('✅ 表单数据填充完成');
      }

      this.hideLoading();
      this.showSuccess(`✅ 配置已加载！你可以修改后验证`);
    } catch (error) {
      this.hideLoading();
      console.error('❌ 加载配置失败:', error);
      this.showError(`加载配置失败: ${error.message}`);
    }
  }

  /**
   * 删除配置
   */
  deleteConfiguration(id) {
    if (await showConfirm('确定要删除此配置吗？')) {
      this.configManager.deleteConfiguration(id);
      this.updateConfigHistory();
      this.showSuccess('✅ 配置已删除');
    }
  }

  /**
   * 显示加载状态
   */
  showLoading(message = '加载中...') {
    const wrapper = document.getElementById('adapter-form-wrapper');
    if (wrapper) {
      wrapper.innerHTML = `
        <div class="loading-container">
          <div class="spinner"></div>
          <p>${message}</p>
        </div>
      `;
    }
  }

  /**
   * 隐藏加载状态
   */
  hideLoading() {
    const loader = document.querySelector('.loading-container');
    if (loader) loader.remove();
  }

  /**
   * 显示成功消息
   */
  showSuccess(message) {
    this.showAlert(message, 'success');
  }

  /**
   * 显示错误消息
   */
  showError(message) {
    this.showAlert(message, 'error');
  }

  /**
   * 显示提示框
   * 任务 6：优化用户交互 - 增强提示框
   */
  showAlert(message, type = 'info') {
    const alert = document.createElement('div');
    alert.className = `alert alert-${type}`;
    
    // 区分不同类型的提示框
    let icon = 'ℹ️';
    if (type === 'success') {
      icon = '✅';
    } else if (type === 'error') {
      icon = '❌';
    } else if (type === 'warning') {
      icon = '⚠️';
    }

    alert.innerHTML = `
      <div class="alert-content">
        <span class="alert-icon">${icon}</span>
        <span class="alert-message">${message}</span>
        <button onclick="this.closest('.alert').remove()" class="alert-close" title="关闭me">×</button>
      </div>
    `;
    
    // 插入到下方（支持多个提示框堆叠）
    const alertContainer = document.getElementById('alert-container');
    if (alertContainer) {
      alertContainer.appendChild(alert);
    } else {
      // 没有专用容器，插入到表单容器下方
      const wrapper = document.getElementById('adapter-form-wrapper');
      if (wrapper && wrapper.parentElement) {
        const container = document.createElement('div');
        container.className = 'alert-container';
        container.style.marginTop = '1rem';
        container.appendChild(alert);
        wrapper.parentElement.insertBefore(container, wrapper.nextSibling);
      } else {
        document.body.appendChild(alert);
      }
    }

    // 自动关闭成功提示（作业是保持，可以手动关闭）
    if (type === 'success') {
      const autoCloseTimer = setTimeout(() => alert.remove(), 4000);
      // 鼠标悬停时取消自动关闭
      alert.addEventListener('mouseenter', () => clearTimeout(autoCloseTimer));
      alert.addEventListener('mouseleave', () => {
        setTimeout(() => alert.remove(), 4000);
      });
    }
  }
}

/**
 * 配置管理器
 * 使用 LocalStorage 存储配置历史
 */
class ConfigurationManager {
  constructor() {
    this.storageKey = 'adapter_configs';
  }

  /**
   * 保存配置
   */
  saveConfiguration(adapterType, config) {
    const configs = this.getConfigurations();
    
    const configRecord = {
      id: Date.now(),
      adapterType,
      config,
      timestamp: new Date().toISOString(),
      name: `${adapterType} - ${new Date().toLocaleString('zh-CN')}`
    };

    configs.push(configRecord);
    localStorage.setItem(this.storageKey, JSON.stringify(configs));
    
    return configRecord.id;
  }

  /**
   * 获取所有配置
   */
  getConfigurations() {
    try {
      const stored = localStorage.getItem(this.storageKey);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error('Failed to load configurations from localStorage:', error);
      return [];
    }
  }

  /**
   * 删除配置
   */
  deleteConfiguration(id) {
    let configs = this.getConfigurations();
    configs = configs.filter(c => c.id !== id);
    localStorage.setItem(this.storageKey, JSON.stringify(configs));
  }

  /**
   * 加载单个配置
   */
  loadConfiguration(id) {
    const configs = this.getConfigurations();
    return configs.find(c => c.id === id);
  }

  /**
   * 清空所有配置
   */
  clearAll() {
    if (await showConfirm('确定要清空所有配置吗？')) {
      localStorage.removeItem(this.storageKey);
    }
  }
}

// 全局实例
let adapterIntegration = null;

// 页面加载完成后初始化
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    adapterIntegration = new AdapterIntegration();
    console.log('适配器集成初始化完成');
  });
} else {
  adapterIntegration = new AdapterIntegration();
  console.log('适配器集成初始化完成');
}
