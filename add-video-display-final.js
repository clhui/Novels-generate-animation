const fs = require('fs');

const filePath = 'd:\\Projects\\QoderProjects\\小说生成动画片\\public\\api-config.html';
let content = fs.readFileSync(filePath, 'utf8');

console.log('🎬 添加视频显示代码到 displayValidationResultOnPage...\n');

// 在displayValidationResultOnPage中添加视频显示
const searchInDisplay = `            // 显示提取的音频
            if (extracted.audioUrl) {
                console.log('🎵 检测到音频URL:', extracted.audioUrl);
                contentHtml += \`
                    <div class="result-section">
                        <div class="result-section-title">🎵 生成的音频</div>
                        <div style="margin-bottom: 1rem;">
                            <audio controls style="width: 100%; height: 40px;">
                                <source src="\${extracted.audioUrl}" type="audio/mpeg">
                                你的浏览器不支持 audio 元素
                            </audio>
                        </div>
                        <div class="result-image-url">
                            <strong>URL:</strong> \${extracted.audioUrl}
                        </div>
                        <div style="margin-top: 8px; padding: 8px; background: #fff3cd; border-radius: 4px; font-size: 12px; color: #856404;">
                            <strong>⚠️ 提示:</strong> 音频链接有效期24小时，建议及时下载或保存
                        </div>
                    </div>
                \`;
            }`;

const replaceInDisplay = `            // 显示提取的视频
            if (extracted.videoUrl) {
                console.log('🎬 检测到视频URL:', extracted.videoUrl);
                contentHtml += \`
                    <div class="result-section">
                        <div class="result-section-title">🎬 生成的视频</div>
                        <div style="margin-bottom: 1rem;">
                            <video controls style="width: 100%; max-height: 400px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                                <source src="\${extracted.videoUrl}" type="video/mp4">
                                你的浏览器不支持 video 元素
                            </video>
                        </div>
                        <div class="result-image-url">
                            <strong>URL:</strong> \${extracted.videoUrl}
                        </div>
                        <div style="margin-top: 8px; padding: 8px; background: #fff3cd; border-radius: 4px; font-size: 12px; color: #856404;">
                            <strong>⚠️ 提示:</strong> 视频链接有效期24小时，建议及时下载或保存
                        </div>
                    </div>
                \`;
            }
            
            // 显示提取的音频
            if (extracted.audioUrl) {
                console.log('🎵 检测到音频URL:', extracted.audioUrl);
                contentHtml += \`
                    <div class="result-section">
                        <div class="result-section-title">🎵 生成的音频</div>
                        <div style="margin-bottom: 1rem;">
                            <audio controls style="width: 100%; height: 40px;">
                                <source src="\${extracted.audioUrl}" type="audio/mpeg">
                                你的浏览器不支持 audio 元素
                            </audio>
                        </div>
                        <div class="result-image-url">
                            <strong>URL:</strong> \${extracted.audioUrl}
                        </div>
                        <div style="margin-top: 8px; padding: 8px; background: #fff3cd; border-radius: 4px; font-size: 12px; color: #856404;">
                            <strong>⚠️ 提示:</strong> 音频链接有效期24小时，建议及时下载或保存
                        </div>
                    </div>
                \`;
            }`;

if (content.includes(searchInDisplay)) {
    content = content.replace(searchInDisplay, replaceInDisplay);
    console.log('✅ 已在 displayValidationResultOnPage 添加视频显示代码');
} else {
    console.log('❌ 未找到 displayValidationResultOnPage 的音频处理代码');
}

// 在showValidationResultModal中添加视频显示
const searchInModal = `            // 显示提取的音频
            if (extracted.audioUrl) {
                contentHtml += \`
                    <div style="margin-bottom: 20px;">
                        <strong>🎵 音频内容:</strong>
                        <div style="margin-top: 10px;">
                            <audio controls style="width: 100%; height: 40px;">
                                <source src="\${extracted.audioUrl}" type="audio/mpeg">
                                你的浏览器不支持 audio 元素
                            </audio>
                        </div>
                        <div style="margin-top: 10px; padding: 10px; background: #f5f5f5; border-radius: 4px; word-break: break-all;">
                            <small><strong>URL:</strong> \${extracted.audioUrl}</small>
                        </div>
                    </div>
                \`;
            }`;

const replaceInModal = `            // 显示提取的视频
            if (extracted.videoUrl) {
                contentHtml += \`
                    <div style="margin-bottom: 20px;">
                        <strong>🎬 生成的视频:</strong>
                        <div style="margin-top: 10px;">
                            <video controls style="width: 100%; max-height: 400px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                                <source src="\${extracted.videoUrl}" type="video/mp4">
                                你的浏览器不支持 video 元素
                            </video>
                        </div>
                        <div style="margin-top: 10px; padding: 10px; background: #f5f5f5; border-radius: 4px; word-break: break-all;">
                            <small><strong>URL:</strong> \${extracted.videoUrl}</small>
                        </div>
                        <div style="margin-top: 8px; padding: 8px; background: #fff3cd; border-radius: 4px; font-size: 12px; color: #856404;">
                            <strong>⚠️ 提示:</strong> 视频链接有效期24小时，建议及时下载或保存
                        </div>
                    </div>
                \`;
            }
            
            // 显示提取的音频
            if (extracted.audioUrl) {
                contentHtml += \`
                    <div style="margin-bottom: 20px;">
                        <strong>🎵 音频内容:</strong>
                        <div style="margin-top: 10px;">
                            <audio controls style="width: 100%; height: 40px;">
                                <source src="\${extracted.audioUrl}" type="audio/mpeg">
                                你的浏览器不支持 audio 元素
                            </audio>
                        </div>
                        <div style="margin-top: 10px; padding: 10px; background: #f5f5f5; border-radius: 4px; word-break: break-all;">
                            <small><strong>URL:</strong> \${extracted.audioUrl}</small>
                        </div>
                    </div>
                \`;
            }`;

if (content.includes(searchInModal)) {
    content = content.replace(searchInModal, replaceInModal);
    console.log('✅ 已在 showValidationResultModal 添加视频显示代码');
} else {
    console.log('❌ 未找到 showValidationResultModal 的音频处理代码');
}

fs.writeFileSync(filePath, content, 'utf8');

console.log('\n✨ 完成！');
console.log('\n验证修改：');

const updated = fs.readFileSync(filePath, 'utf8');
if (updated.includes('🎬 生成的视频') && updated.includes('extracted.videoUrl')) {
    console.log('✅ 视频显示代码已成功添加');
} else {
    console.log('❌ 视频显示代码添加可能失败');
}

console.log('\n🚀 请重启 Node 服务器并刷新浏览器');
