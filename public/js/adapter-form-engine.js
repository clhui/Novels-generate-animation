/**
 * 适配器动态表单引擎
 * 根据 API 适配器的 Schema 动态生成和渲染表单
 * 
 * 使用方式：
 * const engine = new AdapterFormEngine(containerId);
 * engine.loadSchema('alibaba');
 * engine.renderForm();
 */

class AdapterFormEngine {
  constructor(containerId, apiBaseUrl = 'http://localhost:3002') {
    this.containerId = containerId;
    this.container = document.getElementById(containerId);
    this.apiBaseUrl = apiBaseUrl;
    this.currentSchema = null;
    this.formData = {};
    this.validators = {};
  }

  /**
   * 从服务器加载指定模型类型的 Schema
   */
  async loadSchema(modelType) {
    try {
      const response = await fetch(`${this.apiBaseUrl}/api/adapters/schema/${modelType}`);
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || '加载 Schema 失败');
      }

      const data = await response.json();
      this.currentSchema = data.schema;
      this.modelType = modelType;
      
      console.log(`✅ 加载 ${modelType} Schema 成功:`, this.currentSchema);
      return this.currentSchema;
    } catch (error) {
      console.error('❌ 加载 Schema 失败:', error);
      throw error;
    }
  }

  /**
   * 根据 Schema 动态渲染表单
   */
  renderForm() {
    if (!this.currentSchema) {
      console.error('❌ 尚未加载 Schema，请先调用 loadSchema()');
      return;
    }

    // 清空容器
    this.container.innerHTML = '';

    // 创建表单
    const form = document.createElement('form');
    form.id = 'adapter-form';
    form.className = 'adapter-form';

    // 遍历 Schema 字段并渲染
    this.currentSchema.forEach(field => {
      const fieldGroup = this._createFieldGroup(field);
      form.appendChild(fieldGroup);
    });

    // 添加提交按钮
    const buttonGroup = document.createElement('div');
    buttonGroup.className = 'form-buttons';
    buttonGroup.innerHTML = `
      <button type="button" class="btn btn-success" id="validateBtn">
        ✓ 验证配置
      </button>
      <button type="button" class="btn btn-default" id="resetBtn">
        ↻ 重置
      </button>
    `;
    form.appendChild(buttonGroup);

    this.container.appendChild(form);

    // 绑定事件
    this._bindFormEvents();
  }

  /**
   * 创建单个表单字段组
   */
  _createFieldGroup(field) {
    const group = document.createElement('div');
    group.className = 'form-group';
    group.dataset.fieldName = field.name;

    // 创建标签
    const label = document.createElement('label');
    label.textContent = field.label || field.name;
    if (field.required) {
      label.innerHTML += ' <span class="required">*</span>';
    }
    group.appendChild(label);

    // 根据字段类型创建输入控件
    let fieldElement;
    switch (field.type) {
      case 'text':
        fieldElement = this._createTextInput(field);
        break;
      case 'number':
        fieldElement = this._createNumberInput(field);
        break;
      case 'select':
        fieldElement = this._createSelectInput(field);
        break;
      case 'slider':
        fieldElement = this._createSliderInput(field);
        break;
      case 'textarea':
        fieldElement = this._createTextarea(field);
        break;
      case 'advanced':
        fieldElement = this._createAdvancedSection(field);
        break;
      default:
        fieldElement = this._createTextInput(field);
    }

    // 添加字段描述
    if (field.description) {
      const desc = document.createElement('small');
      desc.className = 'field-description';
      desc.textContent = field.description;
      group.appendChild(fieldElement);
      group.appendChild(desc);
    } else {
      group.appendChild(fieldElement);
    }

    return group;
  }

  /**
   * 创建文本输入框
   */
  _createTextInput(field) {
    const input = document.createElement('input');
    input.type = 'text';
    input.name = field.name;
    input.className = 'form-control';
    input.placeholder = field.placeholder || '';
    input.value = field.default || '';
    input.required = field.required || false;

    if (field.pattern) {
      input.pattern = field.pattern;
    }

    return input;
  }

  /**
   * 创建数字输入框
   */
  _createNumberInput(field) {
    const input = document.createElement('input');
    input.type = 'number';
    input.name = field.name;
    input.className = 'form-control';
    input.value = field.default || '';
    input.required = field.required || false;

    if (field.min !== undefined) input.min = field.min;
    if (field.max !== undefined) input.max = field.max;
    if (field.step !== undefined) input.step = field.step;

    return input;
  }

  /**
   * 创建下拉选择框
   */
  _createSelectInput(field) {
    const select = document.createElement('select');
    select.name = field.name;
    select.className = 'form-control';
    select.required = field.required || false;

    // 添加默认选项
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = '请选择...';
    select.appendChild(defaultOption);

    // 添加选项
    if (field.options && Array.isArray(field.options)) {
      field.options.forEach(opt => {
        const option = document.createElement('option');
        option.value = typeof opt === 'string' ? opt : opt.value;
        option.textContent = typeof opt === 'string' ? opt : opt.label;
        if (opt.value === field.default) {
          option.selected = true;
        }
        select.appendChild(option);
      });
    }

    return select;
  }

  /**
   * 创建滑块输入
   */
  _createSliderInput(field) {
    const container = document.createElement('div');
    container.className = 'slider-container';

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.name = field.name;
    slider.className = 'form-slider';
    slider.value = field.default || 0;
    slider.min = field.min !== undefined ? field.min : 0;
    slider.max = field.max !== undefined ? field.max : 100;
    slider.step = field.step || 1;

    const valueDisplay = document.createElement('span');
    valueDisplay.className = 'slider-value';
    valueDisplay.textContent = slider.value;

    // 更新显示值
    slider.addEventListener('input', (e) => {
      valueDisplay.textContent = e.target.value;
    });

    container.appendChild(slider);
    container.appendChild(valueDisplay);

    return container;
  }

  /**
   * 创建文本区域
   */
  _createTextarea(field) {
    const textarea = document.createElement('textarea');
    textarea.name = field.name;
    textarea.className = 'form-control';
    textarea.placeholder = field.placeholder || '';
    textarea.value = field.default || '';
    textarea.rows = field.rows || 4;
    textarea.required = field.required || false;

    return textarea;
  }

  /**
   * 创建高级配置折叠区
   */
  _createAdvancedSection(field) {
    const section = document.createElement('div');
    section.className = 'advanced-section';

    // 折叠标题
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'advanced-toggle';
    toggle.innerHTML = `
      <span class="toggle-icon">▼</span>
      <span>${field.label || '高级配置'}</span>
    `;

    // 内容容器
    const content = document.createElement('div');
    content.className = 'advanced-content';
    content.style.display = 'none';

    // 递归渲染子字段
    if (field.fields && Array.isArray(field.fields)) {
      field.fields.forEach(subField => {
        const subGroup = this._createFieldGroup(subField);
        subGroup.className += ' advanced-field';
        content.appendChild(subGroup);
      });
    }

    // 折叠事件
    toggle.addEventListener('click', (e) => {
      e.preventDefault();
      const isOpen = content.style.display !== 'none';
      content.style.display = isOpen ? 'none' : 'block';
      toggle.querySelector('.toggle-icon').style.transform = 
        isOpen ? 'rotate(0deg)' : 'rotate(-90deg)';
    });

    section.appendChild(toggle);
    section.appendChild(content);

    return section;
  }

  /**
   * 绑定表单事件
   */
  _bindFormEvents() {
    const validateBtn = document.getElementById('validateBtn');
    const resetBtn = document.getElementById('resetBtn');
    const form = document.getElementById('adapter-form');

    if (validateBtn) {
      validateBtn.addEventListener('click', () => this.validateAndSubmit());
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => this.reset());
    }

    // 实时收集表单数据
    if (form) {
      form.addEventListener('change', () => this.collectFormData());
      form.addEventListener('input', () => this.collectFormData());
    }
  }

  /**
   * 收集表单数据
   */
  collectFormData() {
    const form = document.getElementById('adapter-form');
    if (!form) return null;

    const formData = new FormData(form);
    this.formData = {};

    for (const [key, value] of formData.entries()) {
      // 跳过按钮
      if (key === 'submit' || key === 'reset') continue;

      // 处理嵌套的高级配置
      if (!this.formData[key]) {
        this.formData[key] = value;
      }
    }

    console.log('📋 当前表单数据:', this.formData);
    return this.formData;
  }

  /**
   * 验证并提交配置
   */
  async validateAndSubmit() {
    try {
      // 收集数据
      this.collectFormData();

      // 验证必填字段
      if (!this._validateRequired()) {
        return;
      }

      console.log('🔍 验证配置...');
      this._showLoading('验证中...');

      // 发送验证请求
      const response = await fetch(`${this.apiBaseUrl}/api/adapters/validate-config`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          modelType: this.modelType,
          ...this.formData
        })
      });

      const result = await response.json();

      this._hideLoading();

      if (result.success) {
        this._showSuccess('✅ 配置验证成功！', result.data);
      } else {
        this._showError('❌ 验证失败', result.message);
      }
    } catch (error) {
      this._hideLoading();
      this._showError('❌ 验证出错', error.message);
      console.error('验证错误:', error);
    }
  }

  /**
   * 验证必填字段
   */
  _validateRequired() {
    const form = document.getElementById('adapter-form');
    if (!form) return false;

    const requiredFields = form.querySelectorAll('[required]');
    let allValid = true;

    requiredFields.forEach(field => {
      if (!field.value || field.value.trim() === '') {
        field.classList.add('error');
        allValid = false;
      } else {
        field.classList.remove('error');
      }
    });

    if (!allValid) {
      this._showError('❌ 验证失败', '请填写所有必填字段');
    }

    return allValid;
  }

  /**
   * 重置表单
   */
  reset() {
    const form = document.getElementById('adapter-form');
    if (form) {
      form.reset();
      this.formData = {};
      console.log('🔄 表单已重置');
    }
  }

  /**
   * 显示成功消息
   */
  _showSuccess(title, data) {
    const message = document.createElement('div');
    message.className = 'alert alert-success';
    message.innerHTML = `
      <h4>${title}</h4>
      <p>配置已验证，可以开始使用此 API。</p>
      ${data ? `<pre>${JSON.stringify(data, null, 2).substring(0, 200)}...</pre>` : ''}
      <button class="btn btn-default btn-small" onclick="this.parentElement.remove()">关闭</button>
    `;

    const container = document.getElementById(this.containerId);
    container.parentElement.insertBefore(message, container);
  }

  /**
   * 显示错误消息
   */
  _showError(title, message) {
    const alert = document.createElement('div');
    alert.className = 'alert alert-error';
    alert.innerHTML = `
      <h4>${title}</h4>
      <p>${message}</p>
      <button class="btn btn-default btn-small" onclick="this.parentElement.remove()">关闭</button>
    `;

    const container = document.getElementById(this.containerId);
    container.parentElement.insertBefore(alert, container);
  }

  /**
   * 显示加载状态
   */
  _showLoading(message = '加载中...') {
    let loadingDiv = document.getElementById('loading-indicator');
    if (!loadingDiv) {
      loadingDiv = document.createElement('div');
      loadingDiv.id = 'loading-indicator';
      loadingDiv.className = 'loading-indicator';
      document.body.appendChild(loadingDiv);
    }
    loadingDiv.innerHTML = `
      <div class="spinner"></div>
      <p>${message}</p>
    `;
    loadingDiv.style.display = 'flex';
  }

  /**
   * 隐藏加载状态
   */
  _hideLoading() {
    const loadingDiv = document.getElementById('loading-indicator');
    if (loadingDiv) {
      loadingDiv.style.display = 'none';
    }
  }

  /**
   * 获取当前表单数据
   */
  getFormData() {
    return this.formData;
  }

  /**
   * 设置表单数据
   */
  setFormData(data) {
    this.formData = data;
    const form = document.getElementById('adapter-form');
    if (form) {
      Object.keys(data).forEach(key => {
        const field = form.elements[key];
        if (field) {
          field.value = data[key];
        }
      });
    }
  }
}

// 导出用于浏览器和 Node.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = AdapterFormEngine;
}
