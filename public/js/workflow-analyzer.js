/**
 * ComfyUI 工作流分析工具
 * 自动识别工作流中的关键节点ID
 */

// 🔍 工作流节点分析功能
async function analyzeWorkflow() {
    const resultDiv = document.getElementById('analysisResult');
    const workflowSelect = document.getElementById('workflowTemplate');
    const customWorkflowSelect = document.getElementById('customWorkflowId');
    
    // 确定当前选择的工作流
    let workflowId = null;
    if (workflowSelect && workflowSelect.value) {
        workflowId = workflowSelect.value;
    } else if (customWorkflowSelect && customWorkflowSelect.value) {
        workflowId = customWorkflowSelect.value;
    }
    
    if (!workflowId) {
        showToast('请先选择一个工作流');
        return;
    }
    
    resultDiv.style.display = 'block';
    resultDiv.innerHTML = '<div style="color: #0ea5e9;">🔄 正在分析工作流...</div>';
    
    try {
        // 获取工作流内容
        const response = await fetch(`/api/workflows/${workflowId}`);
        const data = await response.json();
        
        if (!data.content) {
            throw new Error('无法读取工作流内容');
        }
        
        const workflow = typeof data.content === 'string' ? JSON.parse(data.content) : data.content;
        
        // 分析节点
        const analysis = {
            promptNodes: [],
            negativePromptNodes: [],
            samplerNodes: [],
            saveImageNodes: [],
            checkpointNodes: [],
            loraNodes: [],
            controlNetNodes: [],
            totalNodes: Object.keys(workflow).length
        };
        
        for (const [nodeId, node] of Object.entries(workflow)) {
            if (!node.class_type) continue;
            
            const classType = node.class_type.toLowerCase();
            
            // 识别提示词节点
            if (classType.includes('clip') && classType.includes('text')) {
                if (node.inputs && node.inputs.text) {
                    const text = node.inputs.text.toLowerCase();
                    if (text.includes('negative') || text.includes('bad') || text.includes('low')) {
                        analysis.negativePromptNodes.push({ id: nodeId, text: node.inputs.text.substring(0, 50) });
                    } else {
                        analysis.promptNodes.push({ id: nodeId, text: node.inputs.text.substring(0, 50) });
                    }
                }
            }
            
            // 识别采样器
            if (classType.includes('sampler') || classType.includes('ksampler')) {
                analysis.samplerNodes.push({ 
                    id: nodeId, 
                    steps: node.inputs?.steps || 'N/A',
                    cfg: node.inputs?.cfg || 'N/A',
                    sampler: node.inputs?.sampler_name || 'N/A'
                });
            }
            
            // 识别输出节点
            if (classType.includes('save') && (classType.includes('image') || classType.includes('audio'))) {
                analysis.saveImageNodes.push({ 
                    id: nodeId,
                    prefix: node.inputs?.filename_prefix || 'ComfyUI'
                });
            }
            
            // 识别模型加载器
            if (classType.includes('checkpoint') && classType.includes('loader')) {
                analysis.checkpointNodes.push({ 
                    id: nodeId,
                    model: node.inputs?.ckpt_name || 'N/A'
                });
            }
            
            // 识别 LoRA 节点
            if (classType.includes('lora') && classType.includes('loader')) {
                analysis.loraNodes.push({
                    id: nodeId,
                    lora: node.inputs?.lora_name || 'N/A'
                });
            }
            
            // 识别 ControlNet 节点
            if (classType.includes('controlnet')) {
                analysis.controlNetNodes.push({
                    id: nodeId,
                    type: classType
                });
            }
        }
        
        // 显示分析结果
        let html = `<div style="background: white; padding: 12px; border-radius: 6px; margin-top: 10px;">`;
        html += `<div style="font-weight: 600; margin-bottom: 10px; color: #0369a1;">📊 分析结果（总计 ${analysis.totalNodes} 个节点）</div>`;
        
        if (analysis.promptNodes.length > 0) {
            html += `<div style="margin: 8px 0; padding: 8px; background: #dbeafe; border-radius: 4px;">`;
            html += `<strong>📝 正向提示词节点:</strong><br>`;
            analysis.promptNodes.forEach(n => {
                html += `<span style="cursor: pointer; color: #0ea5e9; text-decoration: underline;" onclick="document.getElementById('positivePromptNodeId').value='${n.id}'; updateConfigChecklist();">节点 ${n.id}</span> - "${n.text}..."<br>`;
            });
            html += `</div>`;
        }
        
        if (analysis.negativePromptNodes.length > 0) {
            html += `<div style="margin: 8px 0; padding: 8px; background: #fecaca; border-radius: 4px;">`;
            html += `<strong>❌ 负向提示词节点:</strong><br>`;
            analysis.negativePromptNodes.forEach(n => {
                html += `<span style="cursor: pointer; color: #dc2626; text-decoration: underline;" onclick="document.getElementById('negativePromptNodeId').value='${n.id}'; updateConfigChecklist();">节点 ${n.id}</span> - "${n.text}..."<br>`;
            });
            html += `</div>`;
        }
        
        if (analysis.samplerNodes.length > 0) {
            html += `<div style="margin: 8px 0; padding: 8px; background: #d1fae5; border-radius: 4px;">`;
            html += `<strong>⚙️ 采样器节点:</strong><br>`;
            analysis.samplerNodes.forEach(n => {
                html += `<span style="cursor: pointer; color: #059669; text-decoration: underline;" onclick="document.getElementById('samplerNodeId').value='${n.id}'; updateConfigChecklist();">节点 ${n.id}</span> (Steps: ${n.steps}, CFG: ${n.cfg}, Sampler: ${n.sampler})<br>`;
            });
            html += `</div>`;
        }
        
        if (analysis.saveImageNodes.length > 0) {
            html += `<div style="margin: 8px 0; padding: 8px; background: #fef3c7; border-radius: 4px;">`;
            html += `<strong>💾 输出节点:</strong><br>`;
            analysis.saveImageNodes.forEach(n => {
                html += `<span style="cursor: pointer; color: #d97706; text-decoration: underline;" onclick="if(document.getElementById('saveImageNodeId')) document.getElementById('saveImageNodeId').value='${n.id}'; updateConfigChecklist();">节点 ${n.id}</span> (前缀: ${n.prefix})<br>`;
            });
            html += `</div>`;
        }
        
        if (analysis.checkpointNodes.length > 0) {
            html += `<div style="margin: 8px 0; padding: 8px; background: #e9d5ff; border-radius: 4px;">`;
            html += `<strong>📦 模型加载器:</strong><br>`;
            analysis.checkpointNodes.forEach(n => {
                html += `<span style="cursor: pointer; color: #7c3aed; text-decoration: underline;" onclick="document.getElementById('checkpointLoaderNodeId').value='${n.id}'; updateConfigChecklist();">节点 ${n.id}</span> (${n.model})<br>`;
            });
            html += `</div>`;
        }
        
        if (analysis.loraNodes.length > 0) {
            html += `<div style="margin: 8px 0; padding: 8px; background: #fce7f3; border-radius: 4px;">`;
            html += `<strong>🎨 LoRA 节点:</strong><br>`;
            analysis.loraNodes.forEach(n => {
                html += `节点 ${n.id} (${n.lora})<br>`;
            });
            html += `</div>`;
        }
        
        if (analysis.controlNetNodes.length > 0) {
            html += `<div style="margin: 8px 0; padding: 8px; background: #ddd6fe; border-radius: 4px;">`;
            html += `<strong>🎮 ControlNet 节点:</strong><br>`;
            analysis.controlNetNodes.forEach(n => {
                html += `节点 ${n.id} (${n.type})<br>`;
            });
            html += `</div>`;
        }
        
        html += `<div style="margin-top: 10px; padding: 8px; background: #f0f9ff; border-left: 3px solid #0ea5e9; font-size: 0.85rem;">`;
        html += `💡 <strong>提示:</strong> 点击节点ID可自动填入到对应的输入框`;
        html += `</div>`;
        
        html += `</div>`;
        
        resultDiv.innerHTML = html;
        
        // 自动填充第一个发现的节点
        if (analysis.promptNodes.length > 0) {
            document.getElementById('positivePromptNodeId').value = analysis.promptNodes[0].id;
        }
        if (analysis.negativePromptNodes.length > 0) {
            document.getElementById('negativePromptNodeId').value = analysis.negativePromptNodes[0].id;
        }
        if (analysis.samplerNodes.length > 0 && document.getElementById('samplerNodeId')) {
            document.getElementById('samplerNodeId').value = analysis.samplerNodes[0].id;
        }
        if (analysis.saveImageNodes.length > 0 && document.getElementById('saveImageNodeId')) {
            document.getElementById('saveImageNodeId').value = analysis.saveImageNodes[0].id;
        }
        if (analysis.checkpointNodes.length > 0) {
            document.getElementById('checkpointLoaderNodeId').value = analysis.checkpointNodes[0].id;
        }
        
        // 更新检查清单
        updateConfigChecklist();
        
        if (typeof showAlert === 'function') {
            showAlert('✅ 工作流分析完成，关键节点ID已自动填充', 'success');
        }
        
    } catch (error) {
        console.error('分析工作流失败:', error);
        resultDiv.innerHTML = `<div style="color: #dc2626; padding: 10px; background: #fee2e2; border-radius: 4px;">❌ 分析失败: ${error.message}</div>`;
    }
}

// 🔄 更新配置检查清单
function updateConfigChecklist() {
    const check1 = document.getElementById('check1');
    const check2 = document.getElementById('check2');
    const check3 = document.getElementById('check3');
    const check4 = document.getElementById('check4');
    const check5 = document.getElementById('check5');
    
    if (!check1) return; // 检查清单可能不存在（非 ComfyUI 配置）
    
    // 检查工作流文件
    const workflowTemplate = document.getElementById('workflowTemplate');
    const customWorkflowId = document.getElementById('customWorkflowId');
    check1.checked = (workflowTemplate && workflowTemplate.value) || (customWorkflowId && customWorkflowId.value);
    
    // 检查节点ID
    check2.checked = !!document.getElementById('positivePromptNodeId')?.value;
    check3.checked = !!document.getElementById('negativePromptNodeId')?.value;
    check4.checked = !!document.getElementById('samplerNodeId')?.value;
    
    // 检查默认参数
    const hasDefaultParams = (
        document.getElementById('defaultSteps')?.value ||
        document.getElementById('defaultCfg')?.value ||
        document.getElementById('defaultSampler')?.value
    );
    check5.checked = !!hasDefaultParams;
}

// 监听输入框变化更新检查清单
if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function() {
        // 绑定输入框变化事件
        const fieldsToWatch = [
            'workflowTemplate',
            'customWorkflowId',
            'positivePromptNodeId',
            'negativePromptNodeId',
            'samplerNodeId',
            'defaultSteps',
            'defaultCfg',
            'defaultSampler'
        ];
        
        fieldsToWatch.forEach(fieldId => {
            const field = document.getElementById(fieldId);
            if (field) {
                field.addEventListener('change', updateConfigChecklist);
                field.addEventListener('input', updateConfigChecklist);
            }
        });
    });
}
