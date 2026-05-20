/**
 * API配置管理方法
 * 包含配置的增删改查、渲染等功能
 */

// 全局变量
let currentTab = 'all';
let currentConfigs = [];

/**
 * 加载API配置列表
 */
function loadApiConfigs() {
    console.log('📥 开始加载API配置...');
    fetch('/api/configs')
        .then(response => {
            console.log('✅ 收到响应，状态码:', response.status);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            return response.json();
        })
        .then(configs => {
            console.log('✅ 配置JSON解析成功，数量:', configs.length);
            currentConfigs = configs;
            console.log('🎨 开始渲染配置卡片...');
            renderConfigs();
            console.log('✅ 配置加载完成');
        })
        .catch(error => {
            console.error('❌ 获取API配置失败:', error);
            console.error('错误详情:', error.message);
            window.APIUIHelper.showAlert('获取API配置失败: ' + error.message, 'error');
        });
}

/**
 * 渲染API配置卡片
 */
function renderConfigs() {
    const container = document.getElementById('apiContainer');
    let filtered = currentConfigs;

    // 按标签过滤
    if (currentTab !== 'all') {
        filtered = currentConfigs.filter(config => config.apiType === currentTab);
    }

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1;">
                <div class="empty-state-icon">📋</div>
                <p>${currentTab === 'all' ? '暂无API配置' : '此类型暂无API配置'}，点击"添加新API配置"开始</p>
            </div>
        `;
        return;
    }

    container.innerHTML = filtered.map(config => `
        <div class="api-card">
            <div class="api-card-header">
                <div>
                    <div class="api-card-title">${config.name}</div>
                    <span class="api-type-badge">${window.APIUtils.getApiTypeLabel(config.apiType)}</span>
                    <span class="model-badge">${config.modelType}</span>
                </div>
            </div>

            <div class="api-info">
                <div class="api-info-item">
                    <span class="api-status-dot ${config.enabled ? 'status-enabled' : 'status-disabled'}"></span>
                    <span>${config.enabled ? '已启用' : '已禁用'}</span>
                </div>
                <div class="api-info-item">
                    <span class="api-info-label">端点:</span>
                    <span class="api-info-value" title="${config.endpoint}">${window.APIUtils.truncate(config.endpoint, 40)}</span>
                </div>
                <div class="api-info-item">
                    <span class="api-info-label">API Key:</span>
                    <span class="api-info-value">****${config.apiKey ? config.apiKey.slice(-4) : '(未设置)'}</span>
                </div>
                ${config.secretKey ? `
                <div class="api-info-item">
                    <span class="api-info-label">Secret:</span>
                    <span class="api-info-value">****${config.secretKey.slice(-4)}</span>
                </div>
                ` : ''}
                <div class="api-info-item">
                    <span class="api-info-label">创建时间:</span>
                    <span class="api-info-value">${window.APIUtils.formatDate(config.createdAt)}</span>
                </div>
            </div>

            <div class="api-actions">
                <button class="action-btn action-btn-edit" onclick="editConfig('${config.id}')">编辑</button>
                <button class="action-btn action-btn-toggle" onclick="toggleConfig('${config.id}')">${config.enabled ? '禁用' : '启用'}</button>
                <button class="action-btn action-btn-delete" onclick="deleteConfig('${config.id}')">删除</button>
            </div>
        </div>
    `).join('');
}

/**
 * 切换标签
 */
function switchTab(tab) {
    currentTab = tab;
    const containerElement = document.querySelector('.container');
    
    // 移除所有按钮的 active 类
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // 根据 tab 参数找到对应的按钮并添加 active 类
    const tabBtnMap = {
        'all': '全部配置',
        'text2image': '文生图',
        'image2image': '图生图',
        'text2video': '文生视频',
        'image2video': '图生视频',
        'lip2video': '🎬 对口型',
        'text2text': '文生文',
        'text2voice': '🎤 文生语音',
        'text2music': '🎵 文生音乐',
        'text2sound': '🔊 文生音效',
        'api-adapters': '⚡ API适配器',
        'comfyui-monitor': '🤖 ComfyUI监控'
    };
    
    // 查找并激活对应的按钮
    const tabName = tabBtnMap[tab];
    if (tabName) {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            if (btn.textContent.includes(tabName)) {
                btn.classList.add('active');
            }
        });
    }
    
    // 隐藏所有tab内容
    const apiContainer = document.getElementById('apiContainer');
    const apiAdaptersTab = document.getElementById('api-adapters-tab');
    const comfyuiMonitorTab = document.getElementById('comfyui-monitor-tab');
    const workflowManagementTab = document.getElementById('workflow-management-tab');
    
    if (tab === 'comfyui-monitor') {
        // 显示 ComfyUI 监控选项卡
        if (apiContainer) apiContainer.style.display = 'none';
        if (apiAdaptersTab) apiAdaptersTab.style.display = 'none';
        if (comfyuiMonitorTab) comfyuiMonitorTab.style.display = 'block';
        if (workflowManagementTab) workflowManagementTab.style.display = 'none';
        // 添加样式类
        if (containerElement) {
            containerElement.classList.add('with-sidebar');
        }
        // 初始化 ComfyUI 监控面板
        initComfyUIMonitor();
    } else if (tab === 'api-adapters') {
        // 显示API适配器选项卡
        if (apiContainer) apiContainer.style.display = 'none';
        if (apiAdaptersTab) apiAdaptersTab.style.display = 'block';
        if (workflowManagementTab) workflowManagementTab.style.display = 'none';
        // 移除样式类
        if (containerElement) containerElement.classList.remove('with-sidebar');
    } else if (tab === 'workflow-management') {
        // 显示工作流管理选项卡
        if (apiContainer) apiContainer.style.display = 'none';
        if (apiAdaptersTab) apiAdaptersTab.style.display = 'none';
        if (workflowManagementTab) workflowManagementTab.style.display = 'block';
        // 移除样式类
        if (containerElement) containerElement.classList.remove('with-sidebar');
        renderConfigs();
    } else {
        // 显示传统配置列表
        if (apiContainer) apiContainer.style.display = 'grid';
        if (apiAdaptersTab) apiAdaptersTab.style.display = 'none';
        if (workflowManagementTab) workflowManagementTab.style.display = 'none';
        // 移除样式类
        if (containerElement) containerElement.classList.remove('with-sidebar');
        renderConfigs();
    }
}

/**
 * 初始化 ComfyUI 监控面板
 */
function initComfyUIMonitor() {
    const container = document.getElementById('comfyui-monitor-container');
    if (!container) return;
    
    // 检查是否已经初始化
    if (window.comfyUIMonitorPanel) {
        console.log('🤖 ComfyUI 监控面板已经初始化');
        return;
    }
    
    // 加载 ComfyUI 监控面板
    if (typeof ComfyUIMonitorPanel !== 'undefined') {
        console.log('🤖 创建 ComfyUI 监控面板实例');
        window.comfyUIMonitorPanel = new ComfyUIMonitorPanel();
        
        // 将监控面板的HTML移动到容器中
        const panelElement = document.getElementById('comfyuiMonitorPanel');
        if (panelElement) {
            container.innerHTML = '';
            container.appendChild(panelElement);
            console.log('✅ ComfyUI 监控面板已添加到页面');
        }
    } else {
        console.warn('⚠️ ComfyUIMonitorPanel 类未加载');
        container.innerHTML = '<div style="padding: 20px; color: #e74c3c;"><p>⚠️ ComfyUI 监控面板加载失败</p><p style="color: #666; font-size: 0.9rem; margin-top: 10px;">请检查是否包含 comfyui-monitor-panel.js 脚本</p></div>';
    }
}

/**
 * 编辑配置
 */
async function editConfig(configId) {
    console.log('🔧 编辑配置，ID:', configId);
    console.log('📊 当前配置列表数量:', currentConfigs.length);
    
    const config = currentConfigs.find(c => c.id === configId);
    console.log('🎯 查找结果:', config ? `找到配置: ${config.name}` : '❌ 未找到配置');
    
    if (!config) {
        console.error('❌ 编辑失败：配置不存在，ID:', configId);
        window.APIUIHelper.showAlert('❌ 配置不存在，请刷新后重试', 'error');
        return;
    }

    document.getElementById('configId').value = config.id;
    document.getElementById('configName').value = config.name;
    document.getElementById('apiType').value = config.apiType;
    // 编辑模式下，禁用apiType下拉框，不允许修改场景类型
    document.getElementById('apiType').disabled = true;
    
    // 触发API类型更新以填充厂商选项
    updateModelTypes();
    document.getElementById('modelType').value = config.modelType;
    
    // 触发厂商更新以填充模型选项
    updateModelNames();
    
    // 设置模型名称
    if (config.extraConfig && config.extraConfig.model) {
        // 检查是否是预定义模型
        const modelNameSelect = document.getElementById('modelName');
        const options = Array.from(modelNameSelect.options);
        const modelOption = options.find(option => option.value === config.extraConfig.model);
        
        if (modelOption) {
            document.getElementById('modelName').value = config.extraConfig.model;
            document.getElementById('customModelName').value = '';
        } else {
            document.getElementById('modelName').value = '';
            document.getElementById('customModelName').value = config.extraConfig.model;
        }
    }
    
    document.getElementById('endpoint').value = config.endpoint;
    document.getElementById('apiKey').value = config.apiKey;
    document.getElementById('secretKey').value = config.secretKey || '';
    document.getElementById('enabled').checked = config.enabled;

    // 根据模型类型设置额外配置
    if (config.modelType === 'ComfyUI') {
        // 兼容旧数据：兼容存储在extraConfig中的workflow_template
        const workflowId = config.workflowId || (config.extraConfig && config.extraConfig.workflow_template) || '';
        const workflowSource = (config.extraConfig && config.extraConfig.workflow_source) || 'builtin';
        
        console.log('📄 ComfyUI配置模式，工作流源:', workflowSource);
        console.log('📄 WorkflowId:', workflowId);
        
        // 先加载工作流列表并等待完成
        if (typeof refreshSavedWorkflowConfigs === 'function') {
            try {
                console.log('⏳ 等待工作流列表加载...');
                await refreshSavedWorkflowConfigs();
                
                // 工作流列表加载完成后，设置选中的工作流
                const select = document.getElementById('savedWorkflowConfigId');
                if (select && workflowId) {
                    console.log('✅ 工作流列表加载完成，设置选中值:', workflowId);
                    select.value = workflowId;
                    // 触发加载工作流配置信息
                    if (typeof loadSavedWorkflowConfig === 'function') {
                        loadSavedWorkflowConfig();
                    }
                }
            } catch (err) {
                console.error('❌ 加载工作流列表失败:', err);
            }
        }
    } else {
        document.getElementById('extraConfig').value = JSON.stringify(config.extraConfig || {}, null, 2);
    }

    // 切换显示区域（注意：ComfyUI已在上面处理过工作流加载，这里不会重复加载）
    await toggleConfigSections();

    document.getElementById('modalTitle').textContent = '编辑API配置';
    const modal = document.getElementById('configModal');
    if (modal) {
        modal.classList.add('active');
        console.log('✅ 模态框已打开');
    } else {
        console.error('❌ 找不到配置模态框元素');
    }
}

/**
 * 切换启用/禁用
 */
async function toggleConfig(configId) {
    const config = currentConfigs.find(c => c.id === configId);
    if (!config) return;

    fetch(`/api/configs/${configId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !config.enabled })
    })
    .then(response => response.json())
    .then(result => {
        window.APIUIHelper.showAlert(result.enabled ? '已启用' : '已禁用', 'success');
        loadApiConfigs();
    })
    .catch(error => {
        console.error('切换配置状态失败:', error);
        window.APIUIHelper.showAlert('操作失败', 'error');
    });
}

/**
 * 删除配置
 */
async function deleteConfig(configId) {
    if (!await showConfirm('确定要删除这个API配置吗？此操作无法撤销。')) return;

    fetch(`/api/configs/${configId}`, {
        method: 'DELETE'
    })
    .then(response => response.json())
    .then(result => {
        window.APIUIHelper.showAlert('API配置已删除', 'success');
        loadApiConfigs();
    })
    .catch(error => {
        console.error('删除API配置失败:', error);
        window.APIUIHelper.showAlert('删除API配置失败', 'error');
    });
}

/**
 * 保存配置数据
 */
function saveFormData() {
    if (!window.pendingFormData) {
        window.APIUIHelper.showAlert('请先验证API', 'warning');
        return;
    }

    const formData = window.pendingFormData;
    const configId = document.getElementById('configId').value;
    const url = configId ? `/api/configs/${configId}` : '/api/configs';
    const method = configId ? 'PUT' : 'POST';

    console.log('💾 准备保存配置数据:');
    console.log('  ID:', formData.id);
    console.log('  名称:', formData.name);
    console.log('  API类型:', formData.apiType);
    console.log('  模型类型:', formData.modelType);
    console.log('  完整数据:', JSON.stringify(formData, null, 2));

    fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
    })
    .then(response => {
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        return response.json();
    })
    .then(result => {
        console.log('💾 后端保存响应:', result);
        // 检查多种成功响应格式
        const isSuccess = result.success === true || result.id !== undefined || result.code === 201 || result.code === 200 || (result.status !== 'error' && result.message !== 'Invalid request');
        
        if (isSuccess) {
            window.APIUIHelper.showAlert(configId ? 'API配置更新成功' : 'API配置创建成功', 'success');
            console.log('✅ 保存成功，关闭窗口并重新加载列表');
            window.APIUIHelper.closeModal();
            loadApiConfigs();
            window.pendingFormData = null;  // 清理保存的数据
        } else {
            console.error('❌ 保存失败，响应:', result);
            throw new Error(result.message || result.error || '保存失败');
        }
    })
    .catch(error => {
        console.error('保存API配置失败:', error);
        window.APIUIHelper.showAlert('保存API配置失败: ' + (error.message || error), 'error');
    });
}

/**
 * 更新模型类型列表
 */
function updateModelTypes() {
    const apiType = document.getElementById('apiType').value;
    const modelTypeSelect = document.getElementById('modelType');
    
    console.log('🔄 updateModelTypes 被调用');
    console.log('  apiType:', apiType);
    
    if (!apiType) {
        console.warn('⚠️ apiType 未选择');
        modelTypeSelect.innerHTML = '<option value="">请先选择API使用场景</option>';
        return;
    }
    
    const types = window.APIUtils.apiTypes[apiType] || [];
    console.log('📋 可用厂商数量:', types.length);
    console.log('  厂商列表:', types);
    modelTypeSelect.innerHTML = [
        '<option value="">请选择API类型</option>',
        ...types.map(type => `<option value="${type}">${type}</option>`)
    ].join('');
    console.log('✅ 厂商列表已更新');
    
    // 触发模型名称更新
    console.log('🔄 调用 updateModelNames');
    updateModelNames();
    
    // 触发配置区域切换（异步，不需要 await）
    if (typeof toggleConfigSections === 'function') {
        console.log('🔄 调用 toggleConfigSections');
        toggleConfigSections();
    }
}

/**
 * 更新模型名称列表
 */
function updateModelNames() {
    const apiType = document.getElementById('apiType').value;
    const modelType = document.getElementById('modelType').value;
    const modelNameSelect = document.getElementById('modelName');
    
    console.log('🔄 updateModelNames 被调用');
    console.log('  apiType:', apiType);
    console.log('  modelType:', modelType);
    
    if (!apiType || !modelType) {
        console.warn('⚠️ apiType 或 modelType 未选择');
        modelNameSelect.innerHTML = '<option value="">请先选择API类型</option>';
        return;
    }
    
    // ComfyUI 特殊处理：模型名称是可选的
    if (modelType === 'ComfyUI') {
        console.log('🎨 ComfyUI 模式 - 模型名称不是必填');
        modelNameSelect.innerHTML = '<option value="">无需选择（日后学会配置工作流）</option>';
    } else {
        const names = (window.APIUtils.modelNames[modelType] && window.APIUtils.modelNames[modelType][apiType]) || [];
        console.log('📋 可用模型数量:', names.length);
        modelNameSelect.innerHTML = [
            '<option value="">请选择模型或手动输入</option>',
            ...names.map(name => `<option value="${name}">${name}</option>`)
        ].join('');
        console.log('✅ 模型列表已更新');
    }
    
    // 需要根据模型类型切换显示区域（异步，不需要 await）
    if (typeof toggleConfigSections === 'function') {
        console.log('🔄 调用 toggleConfigSections');
        toggleConfigSections();
    }
}

/**
 * 切换配置区域显示/隐藏
 */
async function toggleConfigSections() {
    const modelType = document.getElementById('modelType').value;
    const apiType = document.getElementById('apiType').value;
    const configId = document.getElementById('configId').value; // 判断是否是编辑模式
    
    // ComfyUI和云端API的区域切换
    const cloudSection = document.getElementById('cloudConfigSection');
    const savedWorkflowSection = document.getElementById('savedWorkflowConfigSection');
    const modelNameGroup = document.getElementById('modelNameGroup');
    const modelNameSelect = document.getElementById('modelName');
    const apiKeyInput = document.getElementById('apiKey');
    
    if (modelType === 'ComfyUI') {
        console.log('🎨 ComfyUI 模式 - 隐藏云端API配置，显示工作流配置');
        if (cloudSection) cloudSection.style.display = 'none';
        if (savedWorkflowSection) savedWorkflowSection.style.display = 'block';
        if (modelNameGroup) modelNameGroup.style.display = 'none';
        
        // ComfyUI 不需要 API Key
        if (apiKeyInput) {
            apiKeyInput.removeAttribute('required');
        }
        
        // ComfyUI 不需要模型名称
        if (modelNameSelect) {
            modelNameSelect.removeAttribute('required');
        }
        
        // 注意：只有在新增配置时才加载工作流序列
        // 编辑配置时的工作流加载已经在 editConfig 中处理
        if (!configId) { // 不是编辑模式，是新增配置
            // 刷新工作流列表 - 等待加载完成
            if (typeof refreshSavedWorkflowConfigs === 'function') {
                try {
                    console.log('⏳ 等待工作流列表加载...');
                    await refreshSavedWorkflowConfigs();
                    console.log('✅ 工作流列表加载完成');
                } catch (error) {
                    console.error('❌ 工作流加载失败:', error);
                }
            }
        } else {
            console.log('💫 编辑模式 - 工作流列表已在 editConfig 中加载');
        }
    } else {
        console.log('☁️ 云端API模式 - 显示云端API配置，隐藏工作流配置');
        if (cloudSection) cloudSection.style.display = 'block';
        if (savedWorkflowSection) savedWorkflowSection.style.display = 'none';
        if (modelNameGroup) modelNameGroup.style.display = 'block';
        
        // 云端API 需要 API Key
        if (apiKeyInput) {
            apiKeyInput.setAttribute('required', 'required');
        }
        
        // 云端API 需要模型名称
        if (modelNameSelect) {
            modelNameSelect.setAttribute('required', 'required');
        }
    }
}

// 导出到全局作用域
window.APIConfigManager = {
    loadApiConfigs,
    renderConfigs,
    switchTab,
    initComfyUIMonitor,
    editConfig,
    toggleConfig,
    deleteConfig,
    saveFormData,
    updateModelTypes,
    updateModelNames,
    toggleConfigSections
};

// 暴露给全局作用域的方法
window.loadApiConfigs = loadApiConfigs;
window.renderConfigs = renderConfigs;
window.switchTab = switchTab;
window.editConfig = editConfig;
window.toggleConfig = toggleConfig;
window.deleteConfig = deleteConfig;
window.saveFormData = saveFormData;
window.updateModelTypes = updateModelTypes;
window.updateModelNames = updateModelNames;
window.toggleConfigSections = toggleConfigSections;

