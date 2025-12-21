/**
 * API配置页面初始化脚本
 * 页面加载完成后执行初始化操作
 */

// 全局错误处理 - 防止浏览器插件问题导致的错误
window.addEventListener('unhandledrejection', function(event) {
    if (event.reason && typeof event.reason === 'object') {
        if (event.reason.message && event.reason.message.includes('port closed')) {
            event.preventDefault();
            return;
        }
    }
});

// 处理扩展相关的错误
window.addEventListener('error', function(event) {
    // 捕获 "Could not establish connection. Receiving end does not exist." 错误
    if (event.message && (event.message.includes('Could not establish connection') || event.message.includes('Receiving end does not exist'))) {
        // 这是浏览器扩展的错误，不影响功能，忽略它
        event.preventDefault();
        console.log('⚠️ 浏览器扩展通信错误被忽略');
        return true;
    }
}, true);

// 点击灯箱外部关闭API Key指南
document.addEventListener('click', function(event) {
    const guide = document.getElementById('apiKeyGuide');
    if (event.target === guide) {
        closeApiKeyGuide();
    }
});

// 页面加载完成后执行初始化
document.addEventListener('DOMContentLoaded', async function() {
    console.log('🚀 API配置页面初始化开始...');
    
    // 1. 加载API配置列表
    if (typeof loadApiConfigs === 'function') {
        loadApiConfigs();
    } else {
        console.error('❌ loadApiConfigs 方法未找到');
    }
    
    // 2. 更新模型类型列表
    if (typeof updateModelTypes === 'function') {
        updateModelTypes();
    } else {
        console.error('❌ updateModelTypes 方法未找到');
    }
    
    // 3. 加载所有工作流
    if (typeof loadAllWorkflows === 'function') {
        loadAllWorkflows();
    } else {
        console.warn('⚠️ loadAllWorkflows 方法未找到');
    }
    
    // 4. 切换配置区域显示 - 等待工作流列表加载完成
    if (typeof toggleConfigSections === 'function') {
        try {
            await toggleConfigSections();
            console.log('✅ 配置区域刐换完成');
        } catch (error) {
            console.warn('⚠️ toggleConfigSections 执行失败:', error);
        }
    } else {
        console.warn('⚠️ toggleConfigSections 方法未找到');
    }
    
    // 5. 绑定验证按钮点击事件
    const validateBtn = document.getElementById('validateBtn');
    if (validateBtn) {
        validateBtn.addEventListener('click', function() {
            if (typeof executeValidateAndPrepare === 'function') {
                executeValidateAndPrepare();
            } else {
                console.error('❌ executeValidateAndPrepare 方法未找到');
            }
        });
    }
    
    // 6. 初始化API適配器
    if (typeof initializeAdapterTab === 'function') {
        initializeAdapterTab();
    } else {
        console.warn('⚠️ initializeAdapterTab 方法未找到');
    }
    
    console.log('✅ API配置页面初始化完成');
});
