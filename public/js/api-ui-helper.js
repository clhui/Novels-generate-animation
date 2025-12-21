/**
 * API配置UI辅助方法
 * 包含模态框、提示信息、页面渲染等UI相关方法
 */

/**
 * 显示提示信息
 */
function showAlert(message, type = 'success') {
    const alertContainer = document.getElementById('alertContainer');
    const alertHTML = `
        <div class="alert alert-${type}" style="display: none;">
            ${message}
        </div>
    `;
    alertContainer.insertAdjacentHTML('beforeend', alertHTML);

    // 获取刚插入的alert元素并显示
    const alerts = alertContainer.querySelectorAll('.alert');
    const lastAlert = alerts[alerts.length - 1];
    
    // 触发动画
    setTimeout(() => {
        lastAlert.style.display = 'block';
    }, 10);

    // 3秒后自动消失并移除
    setTimeout(() => {
        lastAlert.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => {
            lastAlert.remove();
        }, 300);
    }, 3000);
}

/**
 * 打开创建模态框
 */
async function openCreateModal() {
    console.log('🔐 打开新增配置弹窗');
    document.getElementById('configId').value = '';
    document.getElementById('configForm').reset();
    // 创建新配置模式，启用apiType下拉框
    document.getElementById('apiType').disabled = false;
    document.getElementById('modalTitle').textContent = '添加新API配置';
    document.getElementById('configModal').classList.add('active');
    
    // 注：不在这里调用toggleConfigSections，因为表单已经重置。
    // toggleConfigSections会在用户选择了modelType后上不调用
    console.log('✅ 新剂可以开始选择API了');
}

/**
 * 关闭API配置模态框
 */
function closeModal() {
    document.getElementById('configModal').classList.remove('active');
    // 关闭时，启用apiType下拉框，为下次添加准备
    document.getElementById('apiType').disabled = false;
    document.getElementById('configForm').reset();
    
    // 重置保存按钮
    const saveBtn = document.getElementById('saveBtn');
    if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.style.opacity = '0.5';
        saveBtn.style.cursor = 'not-allowed';
    }
    
    // 清理待保存的数据
    window.pendingFormData = null;
}

/**
 * 切换密码可见性
 */
function togglePasswordVisibility(inputId, btnId) {
    const input = document.getElementById(inputId);
    const btn = document.getElementById(btnId);
    
    if (input.type === 'password') {
        input.type = 'text';
        btn.textContent = '🙈';
    } else {
        input.type = 'password';
        btn.textContent = '👁️';
    }
}

/**
 * 在页面的结果容器中显示 API 验证结果
 */
function displayValidationResultOnPage(data, modelName, modelType, localFiles = null) {
    console.log('📊 displayValidationResultOnPage 被调用，参数:', {data, modelName, modelType, localFiles});
    // 智能提取内容
    const extracted = window.APIUtils.extractContentFromAPIResponse(data, modelType, modelName);
    console.log('📊 提取后的数据:', extracted);
    
    const resultContainer = document.getElementById('validationResultContainer');
    const resultContent = document.getElementById('validationResultContent');
    
    let contentHtml = '';
    
    // 模型信息
    contentHtml += `
        <div class="result-section">
            <div style="padding: 10px; background: #f0f9ff; border-left: 4px solid #3498db; border-radius: 4px; margin-bottom: 1rem;">
                <strong>🔹 模型名称:</strong> ${modelName || '未指定'}
            </div>
        </div>
    `;

    
    // 先显示本地下载的文件
    if (localFiles && localFiles.files && localFiles.files.length > 0) {
        console.log('🎉 检测到本地文件:', localFiles.files);
        
        // 按文件类型分组
        const imageFiles = localFiles.files.filter(f => f.type === 'image');
        const audioFiles = localFiles.files.filter(f => f.type === 'audio');
        const videoFiles = localFiles.files.filter(f => f.type === 'video');
        
        // 显示本地图片
        if (imageFiles.length > 0) {
            contentHtml += `
                <div class="result-section">
                    <div class="result-section-title">🖼️ 本地可访问图片 (${imageFiles.length} 张)</div>
            `;
            
            for (const file of imageFiles) {
                contentHtml += `
                    <div style="margin-bottom: 15px;">
                        <div style="text-align: center; margin-bottom: 10px;">
                            <img src="${file.accessiblePath}" 
                                 class="result-image" 
                                 alt="本地图片"
                                 style="max-width: 100%; max-height: 300px; border-radius: 6px; box-shadow: 0 2px 8px rgba(0,0,0,0.15);"
                                 onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22200%22%3E%3Crect fill=%22%23f0f0f0%22 width=%22200%22 height=%22200%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 font-family=%22Arial%22%3E图片加载失败%3C/text%3E%3C/svg%3E'">
                        </div>
                        <div style="margin-top: 8px; padding: 8px; background: #e8f5e9; border-left: 3px solid #27ae60; border-radius: 4px; font-size: 12px;">
                            <strong>✅ 本地路径:</strong> ${file.localPath}
                        </div>
                        <div style="margin-top: 6px; padding: 8px; background: #f5f5f5; border-radius: 4px; font-size: 11px; word-break: break-all;">
                            <strong>🔗 访问路径:</strong> ${file.accessiblePath}
                        </div>
                    </div>
                `;
            }
            
            contentHtml += `</div>`;
        }
        
        // 显示本地音频
        if (audioFiles.length > 0) {
            contentHtml += `
                <div class="result-section">
                    <div class="result-section-title">🎵 本地可访问音频 (${audioFiles.length} 个)</div>
            `;
            
            for (const file of audioFiles) {
                contentHtml += `
                    <div style="margin-bottom: 15px;">
                        <audio controls class="result-audio" style="width: 100%;">
                            <source src="${file.accessiblePath}" type="audio/mpeg">
                            你的浏览器不支持 audio 元素
                        </audio>
                        <div style="margin-top: 8px; padding: 8px; background: #e8f5e9; border-left: 3px solid #27ae60; border-radius: 4px; font-size: 12px;">
                            <strong>✅ 本地路径:</strong> ${file.localPath}
                        </div>
                    </div>
                `;
            }
            
            contentHtml += `</div>`;
        }
        
        // 显示本地视频
        if (videoFiles.length > 0) {
            contentHtml += `
                <div class="result-section">
                    <div class="result-section-title">🎬 本地可访问视频 (${videoFiles.length} 个)</div>
            `;
            
            for (const file of videoFiles) {
                contentHtml += `
                    <div style="margin-bottom: 15px;">
                        <video controls style="width: 100%; max-height: 400px; border-radius: 6px;">
                            <source src="${file.accessiblePath}" type="video/mp4">
                            你的浏览器不支持 video 元素
                        </video>
                        <div style="margin-top: 8px; padding: 8px; background: #e8f5e9; border-left: 3px solid #27ae60; border-radius: 4px; font-size: 12px;">
                            <strong>✅ 本地路径:</strong> ${file.localPath}
                        </div>
                    </div>
                `;
            }
            
            contentHtml += `</div>`;
        }
    }
    
    // 显示提取的图片
    if (extracted.imageUrl) {
        console.log('🖼️ 检测到图片URL:', extracted.imageUrl);
        contentHtml += `
            <div class="result-section">
                <div class="result-section-title">🖼️ 生成的图像</div>
                <div style="text-align: center; margin-bottom: 1rem;">
                    <img src="${extracted.imageUrl}" 
                         class="result-image" 
                         alt="生成的图片"
                         onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22200%22%3E%3Crect fill=%22%23f0f0f0%22 width=%22200%22 height=%22200%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 font-family=%22Arial%22%3E图片加载失败%3C/text%3E%3C/svg%3E'">
                </div>
                <div class="result-image-url">
                    <strong>URL:</strong> ${extracted.imageUrl}
                </div>
                <div style="margin-top: 8px; padding: 8px; background: #fff3cd; border-radius: 4px; font-size: 12px; color: #856404;">
                    <strong>⚠️ 提示:</strong> 图片链接有效期24小时，建议及时下载或保存
                </div>
            </div>
        `;
    }
    
    // 显示提取的视频
    if (extracted.videoUrl) {
        console.log('🎬 检测到视频URL:', extracted.videoUrl);
        contentHtml += `
            <div class="result-section">
                <div class="result-section-title">🎬 生成的视频</div>
                <div style="margin-bottom: 1rem;">
                    <video controls style="width: 100%; max-height: 400px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                        <source src="${extracted.videoUrl}" type="video/mp4">
                        你的浏览器不支持 video 元素
                    </video>
                </div>
                <div class="result-image-url">
                    <strong>URL:</strong> ${extracted.videoUrl}
                </div>
                <div style="margin-top: 8px; padding: 8px; background: #fff3cd; border-radius: 4px; font-size: 12px; color: #856404;">
                    <strong>⚠️ 提示:</strong> 视频链接有效期24小时，建议及时下载或保存
                </div>
            </div>
        `;
    }
    
    // 显示提取的音频
    if (extracted.audioUrl) {
        console.log('🎵 检测到音频URL:', extracted.audioUrl);
        contentHtml += `
            <div class="result-section">
                <div class="result-section-title">🎵 生成的音频</div>
                <div style="margin-bottom: 1rem;">
                    <audio controls style="width: 100%; height: 40px;">
                        <source src="${extracted.audioUrl}" type="audio/mpeg">
                        你的浏览器不支持 audio 元素
                    </audio>
                </div>
                <div class="result-image-url">
                    <strong>URL:</strong> ${extracted.audioUrl}
                </div>
                <div style="margin-top: 8px; padding: 8px; background: #fff3cd; border-radius: 4px; font-size: 12px; color: #856404;">
                    <strong>⚠️ 提示:</strong> 音频链接有效期24小时，建议及时下载或保存
                </div>
            </div>
        `;
    }
    
    // 显示提取的文本
    if (extracted.text) {
        console.log('📝 检测到文本内容');
        // 检查是否是任务处理中的状态
        const isProcessing = extracted.text.includes('任务处理中');
        let resultText = extracted.text.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
        
        // 如果是任务处理中，添加加载动画符号
        if (isProcessing) {
            contentHtml += `
                <div class="result-section">
                    <div class="result-section-title">📝 验证结果</div>
                    <div class="result-text" style="display: flex; align-items: center; gap: 15px;">
                        <div class="spinner" style="width: 30px; height: 30px; border: 3px solid #f3f3f3; border-top: 3px solid #667eea; flex-shrink: 0;"></div>
                        <div>${resultText}</div>
                    </div>
                </div>
            `;
        } else {
            contentHtml += `
                <div class="result-section">
                    <div class="result-section-title">📝 验证结果</div>
                    <div class="result-text">${resultText}</div>
                </div>
            `;
        }
    }
    
    // 显示 JSON 格式的原始数据
    if (Object.keys(extracted.rawData).length > 0) {
        contentHtml += `
            <div class="result-section">
                <details style="cursor: pointer;">
                    <summary style="padding: 10px; background: #f0f0f0; border-radius: 4px; font-weight: bold; margin-bottom: 1rem;">
                        📄 查看完整API响应数据 (JSON)
                    </summary>
                    <pre class="result-json">${JSON.stringify(extracted.rawData, null, 2)}</pre>
                </details>
            </div>
        `;
    }
    
    // 显示 JSON 格式的原始数据
    if (Object.keys(data).length > 0) {
        contentHtml += `
            <div class="result-section">
                <details style="cursor: pointer;">
                    <summary style="padding: 10px; background: #f0f0f0; border-radius: 4px; font-weight: bold; margin-bottom: 1rem;">
                        📄 查看详细数据 (JSON)
                    </summary>
                    <pre class="result-json">${JSON.stringify(data, null, 2)}</pre>
                </details>
            </div>
        `;
    }
    
    resultContent.innerHTML = contentHtml;
    resultContainer.classList.add('show');
    
    // 滚动到结果区域
    resultContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/**
 * 关闭validation结果容器
 */
function closeValidationResult() {
    const resultContainer = document.getElementById('validationResultContainer');
    resultContainer.classList.remove('show');
}

/**
 * 显示API类型信息
 */
function showApiTypeInfo() {
    const apiType = document.getElementById('apiType').value;
    const infoDiv = document.getElementById('apiTypeInfo');
    const titleSpan = document.getElementById('apiTypeTitle');
    const descSpan = document.getElementById('apiTypeDesc');
    
    if (!apiType) {
        infoDiv.style.display = 'none';
        return;
    }
    
    const descriptions = {
        'text2image': {
            title: '文生图',
            desc: '根据文本描述生成图像，支持多种风格和尺寸'
        },
        'image2image': {
            title: '图生图',
            desc: '基于已有图片进行风格转换或内容修改'
        },
        'text2video': {
            title: '文生视频',
            desc: '根据文本描述生成视频内容'
        },
        'image2video': {
            title: '图生视频',
            desc: '将静态图片转换为动态视频'
        },
        'text2text': {
            title: '文生文',
            desc: 'AI文本生成、对话、润色等功能'
        },
        'text2voice': {
            title: '文生语音',
            desc: '将文本转换为自然语音'
        },
        'text2music': {
            title: '文生音乐',
            desc: '根据描述生成音乐片段'
        },
        'text2sound': {
            title: '文生音效',
            desc: '根据描述生成音效'
        },
        'lip2video': {
            title: '对口型',
            desc: '让视频中的人物说话与音频同步'
        }
    };
    
    const info = descriptions[apiType];
    if (info) {
        titleSpan.textContent = info.title;
        descSpan.textContent = info.desc;
        infoDiv.style.display = 'block';
    }
}

// 导出到全局作用域
window.APIUIHelper = {
    showAlert,
    openCreateModal,
    closeModal,
    togglePasswordVisibility,
    displayValidationResultOnPage,
    closeValidationResult,
    showApiTypeInfo
};
