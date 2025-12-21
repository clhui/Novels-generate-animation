/**
 * API配置工作流辅助方法
 * 包含工作流加载、选择、配置等功能
 */

// 工作流列表缓存
let workflowsCache = null;
let workflowsCacheTime = 0;
const WORKFLOWS_CACHE_DURATION = 5 * 60 * 1000; // 5分钟（毫秒）

/**
 * 刷新已保存的工作流配置列表
 * @param {boolean} force - 是否强制刷新（忽略缓存）
 */
async function refreshSavedWorkflowConfigs(force = false) {
    try {
        // 保存当前选中的值
        const select = document.getElementById('savedWorkflowConfigId');
        const previousValue = select ? select.value : null;
        
        // 检查缓存是否有效
        const now = Date.now();
        if (!force && workflowsCache && (now - workflowsCacheTime) < WORKFLOWS_CACHE_DURATION) {
            console.log('📋 使用缓存的工作流列表');
            updateWorkflowSelectFromCache();
            // 恢复之前的选中值
            if (previousValue && select) {
                select.value = previousValue;
            }
            return;
        }
        
        console.log('🔄 正在加载已保存的工作流...');
        const response = await fetch('/api/workflows-all');
        if (!response.ok) {
            console.error('✖ 获取工作流失败:', response.status);
            if (select) select.innerHTML = '<option value="">获取工作流失败</option>';
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        const workflows = data.workflows || [];
        
        // 保存到缓存
        workflowsCache = workflows;
        workflowsCacheTime = Date.now();
        
        updateWorkflowSelectFromCache();
        // 恢复之前的选中值
        if (previousValue && select) {
            select.value = previousValue;
        }
    } catch (error) {
        console.error('❌ 加载工作流失败:', error);
        const select = document.getElementById('savedWorkflowConfigId');
        if (select) select.innerHTML = '<option value="">加载失败</option>';
        throw error;
    }
}

/**
 * 从缓存更新工作流选择下拉菜单
 */
function updateWorkflowSelectFromCache() {
    const select = document.getElementById('savedWorkflowConfigId');
    
    if (!select) {
        console.error('✖ 未找到savedWorkflowConfigId元素');
        return;
    }
    
    if (!workflowsCache || workflowsCache.length === 0) {
        console.log('ℹ️ 暂无已保存的工作流');
        select.innerHTML = '<option value="">暂无已保存的工作流</option>';
        return;
    }

    select.innerHTML = [
        '<option value="">请选择已保存的工作流</option>',
        ...workflowsCache.map(workflow => `<option value="${workflow.id}" data-scenario="${workflow.scenarioType}">${workflow.name} (${workflow.apiType || workflow.category || '自定义'})</option>`)
    ].join('');

    console.log(`✅ 已加载 ${workflowsCache.length} 个工作流`);
}

/**
 * 清除缓存（应用于保存新工作流后）
 */
function clearWorkflowsCache() {
    workflowsCache = null;
    workflowsCacheTime = 0;
    console.log('🗑️ 工作流缓存已清除');
}

/**
 * 加载已保存的工作流配置
 */
async function loadSavedWorkflowConfig() {
    const configId = document.getElementById('savedWorkflowConfigId').value;
    if (!configId) {
        document.getElementById('savedWorkflowConfigInfo').style.display = 'none';
        return;
    }

    try {
        const response = await fetch(`/api/workflows/${configId}`);
        if (!response.ok) {
            console.error('获取工作流失败:', response.status);
            return;
        }

        const data = await response.json();
        const workflow = data.workflow || data;
        
        // 显示配置信息
        document.getElementById('savedConfigTitle').textContent = `📋 ${workflow.name}`;
        document.getElementById('savedConfigDesc').innerHTML = `
            <strong>场景类型:</strong> ${workflow.scenarioType}<br>
            <strong>节点总数:</strong> ${workflow.nodeCount}<br>
            <strong>已配置参数:</strong> ${Object.keys(workflow.nodeMapping || {}).join(', ') || '无'}
        `;
        document.getElementById('savedWorkflowConfigInfo').style.display = 'block';

        // 自动显示节点配置信息
        console.log('🔄 正在展示工作流节点配置...');
        displayWorkflowNodeIds(workflow);

        // 将工作流配置保存到表单中（用于后续提交）
        document.getElementById('currentWorkflowConfig').value = JSON.stringify(workflow);

        console.log('✅ 已加载工作流:', workflow.name);
    } catch (error) {
        console.error('加载工作流失败:', error);
        if (window.APIUIHelper) {
            window.APIUIHelper.showAlert('加载工作流失败: ' + error.message, 'error');
        }
    }
}

/**
 * 显示工作流节点配置信息（只读）
 */
function displayWorkflowNodeIds(config) {
    if (!config.nodeMapping) {
        console.warn('⚠️ 没有节点映射信息');
        return;
    }

    // 不填充表单字段（这些不再有了），而是在配置信息区域显示
    console.log('✅ 已加载工作流节点配置信息');
}

/**
 * 打开工作流配置指南
 */
function openWorkflowConfigGuide() {
    window.open('/workflow-manager.html', '_blank');
}

/**
 * 打开工作流管理器
 */
function showWorkflowManager() {
    window.open('/workflow-manager.html', '_blank');
}

/**
 * 加载所有工作流（初始化时使用）
 */
async function loadAllWorkflows() {
    try {
        const response = await fetch('/api/workflows');
        if (response.ok) {
            const workflows = await response.json();
            // 存储所有工作流以供后续使用
            window.allWorkflows = workflows;
            console.log('✅ 已加载工作流:', workflows.length);
        }
    } catch (error) {
        console.error('加载工作流失败:', error);
    }
}

/**
 * 根据类别加载工作流
 */
async function loadWorkflowsByCategory(category) {
    try {
        const response = await fetch(`/api/workflows/category/${category}`);
        if (response.ok) {
            const workflows = await response.json();
            updateWorkflowSelect(workflows);
        } else {
            console.warn(`无法加载类别 ${category} 的工作流`);
            updateWorkflowSelect([]);
        }
    } catch (error) {
        console.error('加载工作流失败:', error);
        updateWorkflowSelect([]);
    }
}

/**
 * 更新工作流选择器
 */
function updateWorkflowSelect(workflows) {
    const select = document.getElementById('workflowTemplate');
    if (!select) return;

    if (workflows.length === 0) {
        select.innerHTML = '<option value="">暂无可用工作流</option>';
        return;
    }

    select.innerHTML = [
        '<option value="">请选择工作流</option>',
        ...workflows.map(w => `<option value="${w.filename}" data-id="${w.id}" data-name="${w.name}" data-desc="${w.description || ''}">${w.name}</option>`)
    ].join('');
}

/**
 * 更新工作流信息显示
 */
function updateWorkflowInfo() {
    const select = document.getElementById('workflowTemplate');
    const selectedOption = select.options[select.selectedIndex];
    const infoDiv = document.getElementById('workflowInfo');
    const titleSpan = document.getElementById('workflowTitle');
    const descSpan = document.getElementById('workflowDesc');
    
    if (!selectedOption || !selectedOption.value) {
        infoDiv.style.display = 'none';
        return;
    }
    
    const workflowName = selectedOption.getAttribute('data-name') || selectedOption.text;
    const workflowDesc = selectedOption.getAttribute('data-desc') || '无描述';
    
    titleSpan.textContent = `工作流: ${workflowName}`;
    descSpan.textContent = workflowDesc;
    infoDiv.style.display = 'block';
}

/**
 * 从全局 ComfyUI 配置加载服务器地址
 */
async function loadComfyUIServerConfig() {
    try {
        const response = await fetch('/api/comfyui/config');
        const data = await response.json();
        
        if (data.success && data.config.serverUrl) {
            document.getElementById('endpoint').value = data.config.serverUrl;
            if (window.APIUIHelper) {
                window.APIUIHelper.showAlert(`✅ ComfyUI 服务器地址已加载: ${data.config.serverUrl}`, 'success');
            }
        } else {
            if (window.APIUIHelper) {
                window.APIUIHelper.showAlert('❌ ComfyUI 配置未找到，请先在服务器配置页面设置', 'warning');
            }
        }
    } catch (error) {
        console.error('❌ 加载ComfyUI配置失败:', error);
        if (window.APIUIHelper) {
            window.APIUIHelper.showAlert('❌ 加载ComfyUI配置失败: ' + error.message, 'error');
        }
    }
}

// 导出到全局作用域
window.APIWorkflowHelper = {
    refreshSavedWorkflowConfigs,
    updateWorkflowSelectFromCache,
    clearWorkflowsCache,
    loadSavedWorkflowConfig,
    displayWorkflowNodeIds,
    openWorkflowConfigGuide,
    showWorkflowManager,
    loadAllWorkflows,
    loadWorkflowsByCategory,
    updateWorkflowSelect,
    updateWorkflowInfo,
    loadComfyUIServerConfig
};

// 暴露给全局作用域的方法
window.refreshSavedWorkflowConfigs = refreshSavedWorkflowConfigs;
window.clearWorkflowsCache = clearWorkflowsCache;
window.loadSavedWorkflowConfig = loadSavedWorkflowConfig;
window.openWorkflowConfigGuide = openWorkflowConfigGuide;
window.showWorkflowManager = showWorkflowManager;
window.loadAllWorkflows = loadAllWorkflows;
window.loadWorkflowsByCategory = loadWorkflowsByCategory;
window.updateWorkflowSelect = updateWorkflowSelect;
window.updateWorkflowInfo = updateWorkflowInfo;
window.loadComfyUIServerConfig = loadComfyUIServerConfig;
