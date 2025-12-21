/**
 * API验证相关方法
 * 包含API配置验证、连接测试等功能
 */

/**
 * 保存配置(包含验证)
 */
function saveConfig(event) {
    event.preventDefault();

    const configId = document.getElementById('configId').value;
    const modelType = document.getElementById('modelType').value;
    
    let selectedModel;
    
    // 如果是ComfyUI，需要检查是否选择了工作流
    if (modelType === 'ComfyUI') {
        const savedWorkflowConfigId = document.getElementById('savedWorkflowConfigId');
        
        if (!savedWorkflowConfigId || !savedWorkflowConfigId.value) {
            window.APIUIHelper.showAlert('请选择一个已保存的ComfyUI工作流配置', 'error');
            return;
        }
        selectedModel = savedWorkflowConfigId.value;
    } else {
        const modelName = document.getElementById('modelName').value;
        const customModelName = document.getElementById('customModelName').value;
        selectedModel = modelName || customModelName;
    }

    const formData = {
        name: document.getElementById('configName').value,
        apiType: document.getElementById('apiType').value, // API使用场景
        modelType: modelType, // API类型（厂商）
        modelName: selectedModel, // 模型名称（ComfyUI为工作流名称）
        endpoint: document.getElementById('endpoint').value,
        apiKey: document.getElementById('apiKey').value,
        secretKey: document.getElementById('secretKey').value,
        enabled: document.getElementById('enabled').checked
    };

    // 检查必要字段
    if (!formData.name) {
        window.APIUIHelper.showAlert('请输入配置名称', 'error');
        return;
    }
    if (!formData.apiType) {
        window.APIUIHelper.showAlert('请选择API使用场景', 'error');
        return;
    }
    if (!formData.modelType) {
        window.APIUIHelper.showAlert('请选择API类型', 'error');
        return;
    }
    
    // 对ComfyUI和非 ComfyUI的验证不同
    if (formData.modelType === 'ComfyUI') {
        const savedWorkflowConfigId = document.getElementById('savedWorkflowConfigId');
                    
        if (!savedWorkflowConfigId || !savedWorkflowConfigId.value) {
            window.APIUIHelper.showAlert('请选择一个已保存的ComfyUI工作流配置', 'error');
            return;
        }
    } else {
        if (!formData.modelName) {
            window.APIUIHelper.showAlert('请选择模型或输入模型名称', 'error');
            return;
        }
    }
    
    // ComfyUI不需要验证endpoint和API Key
    if (formData.modelType !== 'ComfyUI') {
        if (!formData.endpoint) {
            window.APIUIHelper.showAlert('请输入API端点', 'error');
            return;
        }
        
        if (!formData.apiKey) {
            window.APIUIHelper.showAlert('请输入API Key', 'error');
            return;
        }
    }

    // 根据模型类型处理额外配置
    if (formData.modelType === 'ComfyUI') {
        // ComfyUI专用配置
        const apiType = document.getElementById('apiType').value;
        const savedWorkflowElem = document.getElementById('savedWorkflowConfigId');
        const workflowId = (savedWorkflowElem && savedWorkflowElem.value) || '';
        
        formData.workflowId = workflowId;
        
        formData.extraConfig = {
            workflow_source: 'saved', // 由于我们使用已保存的工作流
        };
    } else {
        // 云端 API配置
        const extraConfigText = document.getElementById('extraConfig').value.trim();
        if (extraConfigText) {
            try {
                formData.extraConfig = JSON.parse(extraConfigText);
                // 将模型名称添加到额外配置中
                formData.extraConfig.model = formData.modelName;
            } catch (e) {
                window.APIUIHelper.showAlert('额外配置JSON格式错误: ' + e.message, 'error');
                return;
            }
        } else {
            // 如果没有额外配置，创建一个包含模型名称的配置
            formData.extraConfig = { model: formData.modelName };
        }
    }

    // 先验证API，验证成功后只是批准了配置，不自动保存
    validateApiConfig(formData).then(isValid => {
        if (!isValid) {
            return;
        }

        // API验证成功，等待用户手动保存
        console.log('✅ API验证成功，等待用户执行保存');
        
        // 将formData放到全局对象中，不会丢失，且允许用户继续修改
        window.pendingFormData = formData;
        
        // 启用保存按钮
        const saveBtn = document.getElementById('saveBtn') || document.querySelector('button[type=submit]');
        if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.style.opacity = '1';
            saveBtn.style.cursor = 'pointer';
        }
    });
}

/**
 * 验证并准备配置
 */
function executeValidateAndPrepare() {
    // 收集模型选择
    const modelType = document.getElementById('modelType').value;
    const modelName = document.getElementById('modelName').value;
    const customModelName = document.getElementById('customModelName').value;
    let selectedModel = modelName || customModelName;

    const formData = {
        name: document.getElementById('configName').value,
        apiType: document.getElementById('apiType').value, // API使用场景
        modelType: modelType, // API类型（厂商）
        modelName: selectedModel, // 模型名称（ComfyUI为工作流名称）
        endpoint: document.getElementById('endpoint').value,
        apiKey: document.getElementById('apiKey').value,
        secretKey: document.getElementById('secretKey').value,
        enabled: document.getElementById('enabled').checked
    };

    // 检查必要字段
    if (!formData.name) {
        window.APIUIHelper.showAlert('请输入配置名称', 'error');
        return;
    }
    if (!formData.apiType) {
        window.APIUIHelper.showAlert('请选择API使用场景', 'error');
        return;
    }
    if (!formData.modelType) {
        window.APIUIHelper.showAlert('请选择API类型', 'error');
        return;
    }
    
    // 对ComfyUI和非 ComfyUI的验证不同
    if (formData.modelType === 'ComfyUI') {
        const savedWorkflowConfigId = document.getElementById('savedWorkflowConfigId');
                    
        if (!savedWorkflowConfigId || !savedWorkflowConfigId.value) {
            window.APIUIHelper.showAlert('请选择一个已保存的ComfyUI工作流配置', 'error');
            return;
        }
    } else {
        if (!formData.modelName) {
            window.APIUIHelper.showAlert('请选择模型或输入模型名称', 'error');
            return;
        }
    }
    
    // ComfyUI不需要验证endpoint和API Key
    if (formData.modelType !== 'ComfyUI') {
        if (!formData.endpoint) {
            window.APIUIHelper.showAlert('请输入API端点', 'error');
            return;
        }
        
        if (!formData.apiKey) {
            window.APIUIHelper.showAlert('请输入API Key', 'error');
            return;
        }
    }

    // 根据模型类型处理额外配置
    if (formData.modelType === 'ComfyUI') {
        // ComfyUI专用配置
        const apiType = document.getElementById('apiType').value;
        const savedWorkflowElem = document.getElementById('savedWorkflowConfigId');
        const workflowId = (savedWorkflowElem && savedWorkflowElem.value) || '';
        
        formData.workflowId = workflowId;
        
        formData.extraConfig = {
            workflow_source: 'saved', // 由于我们使用已保存的工作流
        };
    } else {
        // 云端 API配置
        const extraConfigText = document.getElementById('extraConfig').value.trim();
        if (extraConfigText) {
            try {
                formData.extraConfig = JSON.parse(extraConfigText);
                // 将模型名称添加到额外配置中
                formData.extraConfig.model = formData.modelName;
            } catch (e) {
                window.APIUIHelper.showAlert('额外配置JSON格式错误: ' + e.message, 'error');
                return;
            }
        } else {
            // 如果没有额外配置，创建一个包含模型名称的配置
            formData.extraConfig = { model: formData.modelName };
        }
    }

    // 先验证API，验证成功后只是批准了配置，不自动保存
    validateApiConfig(formData).then(isValid => {
        if (!isValid) {
            return;
        }

        // API验证成功，等待用户手动保存
        console.log('✅ API验证成功，等待用户执行保存');
        
        // 将formData放到全局对象中，不会丢失
        window.pendingFormData = formData;
        
        // 启用保存按钮
        const saveBtn = document.getElementById('saveBtn') || document.querySelector('button[type=submit]');
        if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.style.opacity = '1';
            saveBtn.style.cursor = 'pointer';
        }
    });
}

/**
 * 验证API配置
 */
async function validateApiConfig(formData) {
    if (!formData.name) {
        window.APIUIHelper.showAlert('请输入配置名称', 'error');
        return false;
    }
    if (!formData.apiType) {
        window.APIUIHelper.showAlert('请选择API使用场景', 'error');
        return false;
    }
    if (!formData.modelType) {
        window.APIUIHelper.showAlert('请选择API类型', 'error');
        return false;
    }
    
    // ComfyUI需要工作流，其他API需要模型名称
    if (formData.modelType === 'ComfyUI') {
        const savedWorkflowElem = document.getElementById('savedWorkflowConfigId');
        const workflowValue = (savedWorkflowElem && savedWorkflowElem.value) || '';
        if (!workflowValue || workflowValue.trim() === '') {
            window.APIUIHelper.showAlert('请选择工作流', 'error');
            return false;
        }
    } else {
        if (!formData.modelName) {
            window.APIUIHelper.showAlert('请选择模型或输入模型名称', 'error');
            return false;
        }
    }
    
    // ComfyUI不一定需要API端点（可以使用默认值），其他API需要端点
    if (formData.modelType !== 'ComfyUI' && !formData.endpoint) {
        window.APIUIHelper.showAlert('请输入API端点', 'error');
        return false;
    }
    
    // ComfyUI不需要API Key
    if (formData.modelType !== 'ComfyUI' && !formData.apiKey) {
        window.APIUIHelper.showAlert('请输入API Key', 'error');
        return false;
    }

    // 显示验证中的提示
    const validateBtn = document.getElementById('validateBtn');
    const originalText = validateBtn.textContent;
    validateBtn.disabled = true;
    validateBtn.textContent = '🔄 验证中...';

    // 立即连接 WebSocket（在验证流程最开始）
    if (formData.modelType === 'ComfyUI') {
        console.log('🔌 验证开始 - 触发 WebSocket 连接...');
        if (window.comfyUIMonitorPanel) {
            console.log('✔️ comfyUIMonitorPanel 已存在，调用 connect()...');
            window.comfyUIMonitorPanel.connect();
        } else {
            console.warn('⚠️ comfyUIMonitorPanel 尚未初始化');
        }
    }

    try {
        // 调用后端验证API
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 45000); // 45秒超时
                        
        const requestBody = {
            endpoint: formData.endpoint,
            apiKey: formData.apiKey,
            modelType: formData.modelType, // 使用厂商类型进行验证
            modelName: formData.modelName, // 传递模型名称
            secretKey: formData.secretKey || null,
            apiType: formData.apiType, // 传递场景类型
            workflowTemplate: formData.modelType === 'ComfyUI' ? (document.getElementById('savedWorkflowConfigId') && document.getElementById('savedWorkflowConfigId').value) : undefined
        };
        
        const response = await fetch('/api/validate-config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody),
            signal: controller.signal
        });
                        
        clearTimeout(timeoutId);

        const result = await response.json();

        if (result.success) {
            console.log('✅ 验证成功，完整响应:', JSON.stringify(result, null, 2));
            
            // ComfyUI 特殊处理：需要用户输入参数
            if (formData.modelType === 'ComfyUI' && (result.data?.requiresParams || result.data?.status === 'connected')) {
                console.log('🎎 ComfyUI需要用户输入参数进行验证');
                validateBtn.textContent = originalText;
                validateBtn.disabled = false;
                
                // 显示参数输入对话框
                const workflowConfigIdElem = document.getElementById('savedWorkflowConfigId');
                const workflowId = workflowConfigIdElem ? workflowConfigIdElem.value : '';
                
                // 准备默认值（随机种子）
                const randomSeed = Math.floor(Math.random() * 1000000);
                const defaultValues = {
                    prompt: `一个美丽的风景，清澈水面，和漂浮的云 [seed:${randomSeed}]`,
                    negative_prompt: '模糊，低质量，失真'
                };
                
                // 显示参数输入对话框
                if (window.comfyUITaskDialog) {
                    window.comfyUITaskDialog.showTaskDialog(
                        formData.apiType,
                        result.data.endpoint,
                        { 
                            scenarioType: formData.apiType,
                            id: workflowId
                        },
                        async (params) => {
                            // 用户输入参数后，再次调用验证
                            try {
                                // 关闭对话框
                                window.comfyUITaskDialog.close && window.comfyUITaskDialog.close();
                                
                                // 显示"⏳ 任务处理中"提示
                                window.comfyUITaskDialog.showProcessingToast(null);

                                // 自动触发连接功能
                                if (window.comfyUIMonitorPanel) {
                                    console.log('🔌 即将调用 comfyUIMonitorPanel.connect() 打开 WebSocket...');
                                    window.comfyUIMonitorPanel.connect();
                                    
                                    // 等待 WebSocket 连接成功或超时(5秒)
                                    console.log('⏳ 正在等待 WebSocket 连接就绪...');
                                    await new Promise((resolve) => {
                                        let waitCount = 0;
                                        const checkConnection = setInterval(() => {
                                            if (window.comfyUIMonitorPanel && window.comfyUIMonitorPanel.isConnected) {
                                                console.log('✅ WebSocket 已连接');
                                                clearInterval(checkConnection);
                                                resolve();
                                            } else if (waitCount >= 50) { // 5秒(50 * 100ms)
                                                console.warn('⚠️ WebSocket 连接超时,但继续执行验证');
                                                clearInterval(checkConnection);
                                                resolve();
                                            }
                                            waitCount++;
                                        }, 100);
                                    });
                                } else {
                                    console.warn('❌ comfyUIMonitorPanel 未找到,跳过 WebSocket 连接');
                                }
                                
                                // 调用后台接口
                                console.log('📤 发送验证请求：');
                                console.log('  端点:', formData.endpoint);
                                console.log('  场景类型:', formData.apiType);
                                console.log('  工作流配置:', workflowId);
                                console.log('  接收到的参数:', params);
                                
                                const submitResponse = await fetch('/api/validate-config', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                        endpoint: formData.endpoint,
                                        apiKey: formData.apiKey,
                                        modelType: formData.modelType,
                                        apiType: formData.apiType,
                                        workflowTemplate: workflowId,
                                        params: params
                                    })
                                });

                                const submitResult = await submitResponse.json();

                                if (submitResult.success) {
                                    console.log('✅ 任务输出:', submitResult.data.outputs);
                                    
                                    // 收到验证结果后关闭toast
                                    if (window.comfyuiProcessingToast) {
                                        window.comfyuiProcessingToast.close();
                                    }
                                    
                                    // 设置 pendingFormData
                                    window.pendingFormData = formData;
                                    
                                    // 启用保存按钮
                                    const saveBtn = document.getElementById('saveBtn');
                                    if (saveBtn) {
                                        saveBtn.disabled = false;
                                        saveBtn.style.opacity = '1';
                                        saveBtn.style.cursor = 'pointer';
                                    }
                                    
                                    // 在结果预览区域显示任务输出
                                    if (submitResult.data) {
                                        console.log('📊 准备显示验证结果，数据:', submitResult.data);
                                        window.APIUIHelper.displayValidationResultOnPage(submitResult.data, formData.modelName, formData.modelType, submitResult.localFiles);
                                    }

                                } else {
                                    window.comfyUITaskDialog.showResult(
                                        false,
                                        submitResult.message || '任务执行失败'
                                    );
                                }
                            } catch (error) {
                                window.comfyUITaskDialog.showResult(
                                    false,
                                    error.message || '任务执行出错'
                                );
                            }
                        },
                        defaultValues
                    );
                }
                return true;
            }

            // 正常验证流程
            let successMessage = `✅ API验证成功！\n${result.message || '配置有效'}`;
            
            // 如果有生成内容，添加内容预览
            if (result.data) {
                const extracted = window.APIUtils.extractContentFromAPIResponse(result.data, formData.modelType, formData.modelName);
                
                successMessage += '\n\n📊 生成内容预览:';
                
                if (extracted.audioUrl) {
                    successMessage += `\n🎵 音频: ${extracted.audioUrl}`;
                }
                if (extracted.text) {
                    const textPreview = extracted.text.substring(0, 100);
                    successMessage += `\n📝 内容: ${textPreview}${extracted.text.length > 100 ? '...' : ''}`;
                }
                if (extracted.taskId) {
                    successMessage += `\n📋 任务ID: ${extracted.taskId}`;
                }
            }
            
            window.APIUIHelper.showAlert(successMessage, 'success');
            
            // 设置 pendingFormData
            window.pendingFormData = formData;
            
            // 启用保存按钮
            const saveBtn = document.getElementById('saveBtn');
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.style.opacity = '1';
                saveBtn.style.cursor = 'pointer';
            }
            
            // 在结果预览区域显示验证结果
            if (result.data) {
                console.log('📊 准备显示验证结果，数据:', result.data);
                window.APIUIHelper.displayValidationResultOnPage(result.data, formData.modelName, formData.modelType, result.localFiles);
            }
            
            validateBtn.textContent = '✅ 验证成功';
            validateBtn.disabled = true;
            setTimeout(() => {
                validateBtn.textContent = originalText;
                validateBtn.disabled = false;
            }, 3000);
            
            // ComfyUI验证成功后自动触发连接功能
            if (formData.modelType === 'ComfyUI') {
                console.log('✅ ComfyUI验证成功,自动触发连接功能');
                if (window.monitorPanel) {
                    console.log('🔌 即将调用 monitorPanel.connect() 打开 WebSocket...');
                    window.monitorPanel.connect();
                    console.log('✔️ WebSocket 连接已触发');
                } else {
                    console.warn('⚠️ monitorPanel 未找到,无法建立 WebSocket 连接');
                }
            }
            
            return true;
        } else {
            let errorMsg = `❌ API验证失败\n${result.message || '请检查API Key和端点是否正确'}`;
            
            // 如果是 ComfyUI，提供更详细的提示
            if (formData.modelType === 'ComfyUI') {
                errorMsg += '\n\n💡 ComfyUI 配置提示:\n' +
                    '• 确保 ComfyUI 服务器正在运行\n' +
                    '• 检查 API 端点（默认: http://127.0.0.1:8188）\n' +
                    '• 检查网络连接';
            }
            
            window.APIUIHelper.showAlert(errorMsg, 'error');
            validateBtn.textContent = originalText;
            validateBtn.disabled = false;
            return false;
        }
    } catch (error) {
        console.error('API验证出错:', error);
        let errorMsg = '❌ API验证出错';
        
        if (error.name === 'AbortError') {
            errorMsg = '❌ 验证超时（超过45秒）。对于 DeepSeek 等响应较慢的 API，请稍后重试';
        } else if (error.message.includes('Failed to fetch')) {
            errorMsg = '❌ 网络错误，无法连接到 API 服务器，请检查网络连接';
        } else {
            errorMsg = '❌ ' + error.message;
        }
        
        window.APIUIHelper.showAlert(errorMsg, 'error');
        validateBtn.textContent = originalText;
        validateBtn.disabled = false;
        return false;
    }
}

/**
 * 使用默认端点 - 根据选中的模型名称填充端点
 */
function useDefaultEndpoint() {
    const modelName = document.getElementById('modelName').value;
    const customModelName = document.getElementById('customModelName').value;
    const endpointInput = document.getElementById('endpoint');
    
    // 优先使用选择的模型名称，然后是自定义输入的模型名称
    const selectedModel = modelName || customModelName;
    
    if (!selectedModel) {
        window.APIUIHelper.showAlert('请先选择模型或输入模型名称', 'warning');
        return;
    }
    
    if (window.APIUtils.endpointMap[selectedModel]) {
        endpointInput.value = window.APIUtils.endpointMap[selectedModel];
        window.APIUIHelper.showAlert('默认端点已填充', 'success');
    } else {
        window.APIUIHelper.showAlert('此模型没有默认端点配置', 'warning');
    }
}

/**
 * 模型选择变化时的处理
 */
function onModelSelectChange() {
    const modelName = document.getElementById('modelName').value;
    const customModelInput = document.getElementById('customModelName');
    const endpointInput = document.getElementById('endpoint');
    
    if (modelName) {
        // 如果选择了预定义模型，清空自定义输入
        customModelInput.value = '';
        
        // 自动填充对应的端点
        if (window.APIUtils.endpointMap[modelName]) {
            endpointInput.value = window.APIUtils.endpointMap[modelName];
        }
    }
}

/**
 * 自定义模型名称输入时的处理
 */
function onCustomModelInput() {
    const customModelName = document.getElementById('customModelName').value;
    const modelNameSelect = document.getElementById('modelName');
    const endpointInput = document.getElementById('endpoint');
    
    if (customModelName) {
        // 如果输入了自定义模型名称，清空下拉选择
        modelNameSelect.value = '';
        
        // 尝试自动填充端点
        if (window.APIUtils.endpointMap[customModelName]) {
            endpointInput.value = window.APIUtils.endpointMap[customModelName];
        }
    }
}

/**
 * 更新端点
 */
function updateEndpoint() {
    const modelName = document.getElementById('modelName').value;
    const endpointInput = document.getElementById('endpoint');
    const customModelInput = document.getElementById('customModelName');
    
    if (modelName && window.APIUtils.endpointMap[modelName]) {
        endpointInput.value = window.APIUtils.endpointMap[modelName];
        customModelInput.value = modelName; // 同步到自定义输入框
    }
}

// 导出到全局作用域
window.APIValidation = {
    saveConfig,
    executeValidateAndPrepare,
    validateApiConfig,
    useDefaultEndpoint,
    onModelSelectChange,
    onCustomModelInput,
    updateEndpoint
};

// 暴露给全局作用域的方法
window.saveConfig = saveConfig;
window.executeValidateAndPrepare = executeValidateAndPrepare;
window.validateApiConfig = validateApiConfig;
window.useDefaultEndpoint = useDefaultEndpoint;
window.onModelSelectChange = onModelSelectChange;
window.onCustomModelInput = onCustomModelInput;
window.updateEndpoint = updateEndpoint;
