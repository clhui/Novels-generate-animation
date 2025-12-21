const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'public', 'api-config.html');
let content = fs.readFileSync(filePath, 'utf8');

console.log('🎬 添加视频播放器显示代码...\n');

// 在displayValidationResultOnPage函数中，在音频处理后添加视频处理
const audioEnd = `            }
            
            // 显示提取的文本`;

const videoCode = `            }
            
            // 显示提取的视频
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
            
            // 显示提取的文本`;

if (content.includes(audioEnd)) {
    content = content.replace(audioEnd, videoCode);
    console.log('✅ 已添加视频处理代码到 displayValidationResultOnPage');
} else {
    console.log('❌ 未找到音频处理的结束位置');
}

// 在showValidationResultModal函数中，在音频处理后添加视频处理
const modalAudioEnd = `            }
            
            // 显示提取的文本
            if (extracted.text) {`;

const modalVideoCode = `            }
            
            // 显示提取的视频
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
            
            // 显示提取的文本
            if (extracted.text) {`;

if (content.includes(modalAudioEnd)) {
    content = content.replace(modalAudioEnd, modalVideoCode);
    console.log('✅ 已添加视频处理代码到 showValidationResultModal');
} else {
    console.log('❌ 未找到模态框音频处理的结束位置');
}

fs.writeFileSync(filePath, content, 'utf8');

console.log('\n✨ 完成！');
console.log('\n📋 修改内容:');
console.log('  1️⃣  displayValidationResultOnPage: 添加视频播放器');
console.log('  2️⃣  showValidationResultModal: 添加视频播放器');
console.log('\n🚀 请重启 Node 服务器并刷新浏览器');
