# 前端 API 适配器集成指南

## 🎨 前端交互流程

### 整体流程图

```
┌─────────────────────────────────────────────────┐
│ 用户在 API 配置页面                             │
└──────────────┬──────────────────────────────────┘
               │
        1️⃣ 选择厂商
               │
        ┌──────▼──────────────────────────┐
        │ 选择 API 类型                    │
        │ (文生图 / 文生语音 / 文生音乐)  │
        └──────┬───────────────────────────┘
               │
        2️⃣ 触发 loadAdapterSchema()
               │
        ┌──────▼──────────────────────────┐
        │ 后端返回该厂商的配置字段定义    │
        │ { fields: [...] }              │
        └──────┬───────────────────────────┘
               │
        3️⃣ 动态生成表单字段
               │
        ┌──────▼──────────────────────────┐
        │ 用户填写配置表单                │
        │ (模型 / 温度 / 节点ID 等)      │
        └──────┬───────────────────────────┘
               │
        4️⃣ 点击验证按钮
               │
        ┌──────▼──────────────────────────┐
        │ 调用 /api/validate-config       │
        │ 发送: { modelType, endpoint... }│
        └──────┬───────────────────────────┘
               │
        5️⃣ 显示验证结果
               │
        ├──────▼──────────────────────────┐
        │ ✅ 验证成功                     │
        └──────┬───────────────────────────┘
               │
        6️⃣ 保存 API 配置
```

---

## 📋 HTML 结构设计

### 1. 主要的表单容器

```html
<!-- 主配置表单 -->
<form id="apiConfigForm">
  <!-- 通用字段 -->
  <div class="form-group">
    <label>配置名称</label>
    <input type="text" id="configName" placeholder="例: 我的 Qwen 配置" required>
  </div>

  <!-- API 场景选择 -->
  <div class="form-group">
    <label>API 场景</label>
    <select id="apiScene" required>
      <option value="">请选择...</option>
      <option value="text2text">文本生成</option>
      <option value="text2image">文生图</option>
      <option value="text2voice">文生语音</option>
      <option value="text2music">文生音乐</option>
    </select>
  </div>

  <!-- 厂商选择 -->
  <div class="form-group">
    <label>API 厂商</label>
    <select id="modelType" required>
      <option value="">请选择...</option>
      <option value="alibaba">阿里云</option>
      <option value="openai">OpenAI</option>
      <option value="anthropic">Anthropic (Claude)</option>
      <option value="deepseek">DeepSeek</option>
      <option value="comfyui">ComfyUI (本地)</option>
    </select>
  </div>

  <!-- 通用配置字段 -->
  <div id="commonConfigFields">
    <div class="form-group">
      <label>API 端点 / 服务器地址</label>
      <input type="text" id="endpoint" placeholder="https://... 或 127.0.0.1:8188">
    </div>

    <div class="form-group">
      <label>API Key / 密钥</label>
      <input type="password" id="apiKey" placeholder="sk-xxxxx">
    </div>
  </div>

  <!-- 动态适配器配置字段容器 -->
  <div id="adapterConfigFields"></div>

  <!-- 按钮组 -->
  <div class="button-group">
    <button type="button" id="validateBtn" class="btn btn-primary">
      🔍 验证配置
    </button>
    <button type="submit" class="btn btn-success">
      💾 保存配置
    </button>
    <button type="button" id="resetBtn" class="btn btn-default">
      🔄 重置
    </button>
  </div>
</form>

<!-- 验证结果显示区域 -->
<div id="validationResult" class="validation-result hidden">
  <div id="resultMessage"></div>
  <div id="resultDetails"></div>
</div>
```

---

## 🔧 JavaScript 实现

### 1. 初始化和事件绑定

```javascript
// ===== 页面初始化 =====
document.addEventListener('DOMContentLoaded', () => {
  initializeFormHandlers();
  loadAvailableAdapters();
});

// ===== 初始化表单处理器 =====
function initializeFormHandlers() {
  // 厂商选择变化时
  document.getElementById('modelType').addEventListener('change', (e) => {
    onModelTypeChange(e.target.value);
  });

  // 验证按钮
  document.getElementById('validateBtn').addEventListener('click', async () => {
    await validateAPIConfig();
  });

  // 保存按钮
  document.getElementById('apiConfigForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await saveAPIConfig();
  });

  // 重置按钮
  document.getElementById('resetBtn').addEventListener('click', () => {
    resetForm();
  });
}

// ===== 加载所有可用的适配器信息 =====
async function loadAvailableAdapters() {
  try {
    const response = await fetch('/api/adapters');
    const data = await response.json();
    
    if (data.success) {
      console.log('✅ 可用的适配器:', data.supported);
      // 可用于后续的 UI 优化
    }
  } catch (error) {
    console.error('❌ 加载适配器信息失败:', error);
  }
}
```

### 2. 动态表单字段加载

```javascript
// ===== 当用户选择厂商时 =====
async function onModelTypeChange(modelType) {
  if (!modelType) return;

  try {
    // 1️⃣ 获取该厂商的配置 Schema
    const response = await fetch(`/api/adapter-schema/${modelType}`);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    
    if (data.success) {
      // 2️⃣ 清空现有的适配器字段
      const container = document.getElementById('adapterConfigFields');
      container.innerHTML = '';

      // 3️⃣ 根据 Schema 动态生成表单字段
      renderDynamicFields(data.fields, container);

      // 4️⃣ 如果是 ComfyUI，隐藏 API Key 字段（因为不需要）
      if (modelType === 'comfyui') {
        document.getElementById('apiKey').parentElement.style.display = 'none';
      } else {
        document.getElementById('apiKey').parentElement.style.display = 'block';
      }
    }
  } catch (error) {
    showError(`❌ 加载配置字段失败: ${error.message}`);
  }
}

// ===== 动态渲染表单字段 =====
function renderDynamicFields(fields, container) {
  fields.forEach(field => {
    const fieldElement = createFormField(field);
    container.appendChild(fieldElement);
  });
}

// ===== 根据字段类型创建相应的表单元素 =====
function createFormField(field) {
  const wrapper = document.createElement('div');
  wrapper.className = 'form-group';

  // 标签
  const label = document.createElement('label');
  label.textContent = field.label;
  wrapper.appendChild(label);

  // 帮助文本
  if (field.description) {
    const help = document.createElement('small');
    help.className = 'help-text';
    help.textContent = field.description;
    wrapper.appendChild(help);
  }

  // 根据字段类型创建输入控件
  let input;

  switch (field.type) {
    // ========== 文本输入 ==========
    case 'text':
      input = document.createElement('input');
      input.type = 'text';
      input.name = field.name;
      input.placeholder = field.placeholder || '';
      if (field.default) input.value = field.default;
      break;

    // ========== 数字输入 ==========
    case 'number':
      input = document.createElement('input');
      input.type = 'number';
      input.name = field.name;
      input.min = field.min || '';
      input.max = field.max || '';
      if (field.default) input.value = field.default;
      break;

    // ========== 下拉选择 ==========
    case 'select':
      input = document.createElement('select');
      input.name = field.name;
      
      field.options.forEach(option => {
        const opt = document.createElement('option');
        
        // 支持两种格式: 字符串数组 或 对象数组
        if (typeof option === 'string') {
          opt.value = option;
          opt.textContent = option;
        } else {
          opt.value = option.value;
          opt.textContent = option.label;
        }
        
        if (option === field.default || option.value === field.default) {
          opt.selected = true;
        }
        
        input.appendChild(opt);
      });
      break;

    // ========== 滑块 ==========
    case 'slider':
      // 创建滑块容器
      const sliderWrapper = document.createElement('div');
      sliderWrapper.className = 'slider-wrapper';

      // 滑块
      const slider = document.createElement('input');
      slider.type = 'range';
      slider.name = field.name;
      slider.min = field.min;
      slider.max = field.max;
      slider.step = field.step || 0.1;
      slider.value = field.default || field.min;
      
      // 显示当前值的标签
      const valueDisplay = document.createElement('span');
      valueDisplay.className = 'slider-value';
      valueDisplay.textContent = slider.value;

      slider.addEventListener('input', (e) => {
        valueDisplay.textContent = e.target.value;
      });

      sliderWrapper.appendChild(slider);
      sliderWrapper.appendChild(valueDisplay);
      wrapper.appendChild(sliderWrapper);

      input = slider;
      break;

    // ========== 高级配置（嵌套字段）==========
    case 'advanced':
      const advancedContainer = document.createElement('div');
      advancedContainer.className = 'advanced-config';

      field.fields.forEach(subField => {
        const subElement = createFormField(subField);
        advancedContainer.appendChild(subElement);
      });

      wrapper.appendChild(advancedContainer);
      return wrapper;

    default:
      input = document.createElement('input');
      input.type = 'text';
      input.name = field.name;
  }

  if (input && input.type !== 'range') {
    input.required = field.required || false;
    wrapper.appendChild(input);
  }

  return wrapper;
}
```

### 3. 验证 API 配置

```javascript
// ===== 验证 API 配置 =====
async function validateAPIConfig() {
  try {
    // 1️⃣ 获取表单数据
    const formData = getFormData();
    
    // 2️⃣ 验证必填字段
    if (!formData.modelType || !formData.endpoint) {
      showError('❌ 请填写厂商和 API 端点');
      return;
    }

    // 3️⃣ 显示验证中的状态
    const validateBtn = document.getElementById('validateBtn');
    const originalText = validateBtn.textContent;
    validateBtn.textContent = '⏳ 验证中...';
    validateBtn.disabled = true;

    // 4️⃣ 调用后端验证端点
    const response = await fetch('/api/validate-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        modelType: formData.modelType,
        endpoint: formData.endpoint,
        apiKey: formData.apiKey,
        adapterConfig: extractAdapterConfig()
      })
    });

    const result = await response.json();

    // 5️⃣ 显示验证结果
    if (result.success) {
      showSuccess(result.message);
      // 显示详细信息
      showValidationDetails(result.data);
    } else {
      showError(result.message);
    }

  } catch (error) {
    showError(`❌ 验证失败: ${error.message}`);
  } finally {
    const validateBtn = document.getElementById('validateBtn');
    validateBtn.textContent = '🔍 验证配置';
    validateBtn.disabled = false;
  }
}

// ===== 提取适配器配置参数 =====
function extractAdapterConfig() {
  const container = document.getElementById('adapterConfigFields');
  const formData = new FormData(container);
  const adapterParams = {};

  for (const [key, value] of formData.entries()) {
    adapterParams[key] = isNaN(value) ? value : parseFloat(value);
  }

  return {
    type: document.getElementById('modelType').value,
    params: adapterParams
  };
}

// ===== 显示验证详情 =====
function showValidationDetails(data) {
  const detailsContainer = document.getElementById('resultDetails');
  
  // 根据数据类型显示不同的详情
  if (data.audio_url || data.output?.audio?.url) {
    // TTS API 验证 - 显示音频链接
    const audioUrl = data.audio_url || data.output?.audio?.url;
    detailsContainer.innerHTML = `
      <div class="validation-item">
        <strong>🎵 生成的音频:</strong>
        <audio controls style="width: 100%;">
          <source src="${audioUrl}" type="audio/wav">
        </audio>
        <p>链接: <code>${audioUrl}</code></p>
      </div>
    `;
  } else if (data.output?.results?.[0]?.url) {
    // 文生图 API 验证 - 显示生成的图片
    const imageUrl = data.output.results[0].url;
    detailsContainer.innerHTML = `
      <div class="validation-item">
        <strong>🖼️ 生成的图像:</strong>
        <img src="${imageUrl}" style="max-width: 100%; max-height: 400px;" alt="生成的图片">
        <p>链接: <code>${imageUrl}</code></p>
      </div>
    `;
  } else if (data.output?.text || data.choices?.[0]?.message?.content) {
    // 文本生成 API - 显示生成的文本
    const text = data.output?.text || data.choices?.[0]?.message?.content || '';
    detailsContainer.innerHTML = `
      <div class="validation-item">
        <strong>📝 生成的文本:</strong>
        <pre>${escapeHtml(text)}</pre>
      </div>
    `;
  } else {
    // 显示原始 JSON 数据
    detailsContainer.innerHTML = `
      <div class="validation-item">
        <strong>📊 API 响应数据:</strong>
        <pre>${JSON.stringify(data, null, 2)}</pre>
      </div>
    `;
  }

  // 显示容器
  document.getElementById('validationResult').classList.remove('hidden');
}
```

### 4. 保存配置

```javascript
// ===== 保存 API 配置 =====
async function saveAPIConfig() {
  try {
    const formData = getFormData();

    // 构建完整的配置对象
    const config = {
      name: formData.configName,
      apiType: formData.apiScene,
      modelType: formData.modelType,
      endpoint: formData.endpoint,
      apiKey: formData.apiKey || undefined,
      adapterConfig: extractAdapterConfig()
    };

    // 调用后端保存接口
    const response = await fetch('/api/api-configs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config)
    });

    const result = await response.json();

    if (result.success) {
      showSuccess(`✅ 配置已保存: ${result.data.id}`);
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } else {
      showError(`❌ 保存失败: ${result.message}`);
    }

  } catch (error) {
    showError(`❌ 保存失败: ${error.message}`);
  }
}

// ===== 获取表单所有数据 =====
function getFormData() {
  const form = document.getElementById('apiConfigForm');
  return {
    configName: form.querySelector('#configName').value,
    apiScene: form.querySelector('#apiScene').value,
    modelType: form.querySelector('#modelType').value,
    endpoint: form.querySelector('#endpoint').value,
    apiKey: form.querySelector('#apiKey').value
  };
}

// ===== 重置表单 =====
function resetForm() {
  document.getElementById('apiConfigForm').reset();
  document.getElementById('adapterConfigFields').innerHTML = '';
  document.getElementById('validationResult').classList.add('hidden');
}

// ===== 显示成功消息 =====
function showSuccess(message) {
  const resultDiv = document.getElementById('resultMessage');
  resultDiv.className = 'message success';
  resultDiv.textContent = message;
  resultDiv.parentElement.classList.remove('hidden');
}

// ===== 显示错误消息 =====
function showError(message) {
  const resultDiv = document.getElementById('resultMessage');
  resultDiv.className = 'message error';
  resultDiv.textContent = message;
  resultDiv.parentElement.classList.remove('hidden');
}

// ===== HTML 转义（防止 XSS）=====
function escapeHtml(text) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return text.replace(/[&<>"']/g, m => map[m]);
}
```

---

## 🎨 CSS 样式

```css
/* ========== 动态表单样式 ========== */
.form-group {
  margin-bottom: 1.5rem;
}

.form-group label {
  display: block;
  font-weight: 600;
  margin-bottom: 0.5rem;
  color: #333;
}

.form-group small.help-text {
  display: block;
  color: #666;
  font-size: 0.85rem;
  margin-top: 0.25rem;
  margin-bottom: 0.5rem;
}

.form-group input,
.form-group select {
  width: 100%;
  padding: 10px;
  border: 1px solid #ddd;
  border-radius: 5px;
  font-size: 0.95rem;
  transition: border-color 0.3s ease;
}

.form-group input:focus,
.form-group select:focus {
  outline: none;
  border-color: #667eea;
  box-shadow: 0 0 5px rgba(102, 126, 234, 0.3);
}

/* ========== 滑块样式 ========== */
.slider-wrapper {
  display: flex;
  align-items: center;
  gap: 10px;
}

.slider-wrapper input[type="range"] {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: linear-gradient(to right, #667eea, #764ba2);
  outline: none;
  -webkit-appearance: none;
}

.slider-wrapper input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: white;
  cursor: pointer;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.2);
}

.slider-value {
  min-width: 50px;
  text-align: center;
  font-weight: 600;
  color: #667eea;
}

/* ========== 高级配置样式 ========== */
.advanced-config {
  background: #f9f9f9;
  padding: 1rem;
  border-radius: 5px;
  margin-top: 1rem;
  border-left: 4px solid #667eea;
}

/* ========== 按钮组样式 ========== */
.button-group {
  display: flex;
  gap: 10px;
  margin-top: 2rem;
  flex-wrap: wrap;
}

.button-group button {
  flex: 1;
  min-width: 150px;
}

/* ========== 验证结果样式 ========== */
.validation-result {
  margin-top: 2rem;
  padding: 1rem;
  border-radius: 5px;
  background: #f9f9f9;
}

.validation-result.hidden {
  display: none;
}

.message {
  padding: 1rem;
  border-radius: 5px;
  margin-bottom: 1rem;
  font-weight: 500;
}

.message.success {
  background: #d4edda;
  color: #155724;
  border: 1px solid #c3e6cb;
}

.message.error {
  background: #f8d7da;
  color: #721c24;
  border: 1px solid #f5c6cb;
}

/* ========== 验证详情样式 ========== */
.validation-item {
  margin: 1rem 0;
  padding: 1rem;
  background: white;
  border-radius: 5px;
  border-left: 4px solid #667eea;
}

.validation-item strong {
  display: block;
  margin-bottom: 0.5rem;
  color: #333;
}

.validation-item pre {
  background: #f5f5f5;
  padding: 0.5rem;
  border-radius: 3px;
  overflow-x: auto;
  font-size: 0.85rem;
}

.validation-item audio,
.validation-item img {
  border-radius: 5px;
  margin: 0.5rem 0;
}

/* ========== 响应式设计 ========== */
@media (max-width: 768px) {
  .button-group {
    flex-direction: column;
  }

  .button-group button {
    width: 100%;
  }

  .slider-wrapper {
    flex-direction: column;
    align-items: flex-start;
  }

  .slider-wrapper input[type="range"] {
    width: 100%;
  }
}
```

---

## 📝 完整流程示例

### 用户添加阿里云 Qwen 配置

```
1️⃣ 选择"API 场景" → "文本生成"
2️⃣ 选择"API 厂商" → "阿里云"
   → 前端调用 GET /api/adapter-schema/alibaba
   → 后端返回 Schema:
      {
        fields: [
          { name: 'model', type: 'select', options: ['qwen-turbo', ...] },
          { name: 'temperature', type: 'slider', min: 0, max: 2 },
          ...
        ]
      }
   → 前端渲染表单字段
3️⃣ 用户填写:
   - API 端点: https://dashscope.aliyuncs.com/api/v1/...
   - API Key: sk-xxxxx
   - 模型: qwen-turbo
   - 温度: 0.7
4️⃣ 点击"验证配置"
   → 后端获取 AlibabaAdapter
   → 调用 validateConnection()
   → 测试 API 连接
   → 返回验证结果和生成的文本
5️⃣ 点击"保存配置"
   → 保存配置到数据库
   → 重新加载页面显示新配置
```

### 用户添加 ComfyUI 本地配置

```
1️⃣ 选择"API 场景" → "文生图"
2️⃣ 选择"API 厂商" → "ComfyUI"
   → 前端调用 GET /api/adapter-schema/comfyui
   → 后端返回 Schema:
      {
        fields: [
          { name: 'serverUrl', type: 'text' },
          { name: 'workflowFile', type: 'select', options: [...] },
          { name: 'nodeMapping', type: 'advanced', fields: [...] }
        ]
      }
   → 隐藏 API Key 字段（ComfyUI 不需要）
   → 前端渲染表单字段
3️⃣ 用户填写:
   - ComfyUI 服务器地址: 127.0.0.1:8188
   - 工作流文件: text2image_anime.json
   - 正向提示词节点ID: 6
   - 反向提示词节点ID: 7
   - 种子节点ID: 3
4️⃣ 点击"验证配置"
   → 后端获取 ComfyUIAdapter
   → 检查服务连通性
   → 检查工作流文件
   → 返回验证结果和节点数
5️⃣ 点击"保存配置"
   → 保存配置到数据库
```

---

## 🎯 核心优势总结

✅ **自适应** - 不同厂商自动显示不同的配置字段
✅ **易用** - 用户不需要了解各 API 的细节
✅ **灵活** - 后端新增适配器时前端无需修改
✅ **反馈** - 验证时显示实际的生成结果
✅ **可靠** - 完整的错误处理和用户提示
