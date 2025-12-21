/**
 * 添加视频显示到 displayValidationResultOnPage 函数
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'public', 'api-config.html');
let content = fs.readFileSync(filePath, 'utf8');

console.log('添加视频显示到 displayValidationResultOnPage 函数...\n');

// 在 displayValidationResultOnPage 函数中，在音频显示之前添加视频显示
const videoPlayerHTML = `            // 显示提取的视频
            if (extracted.videoUrl) {
                console.log('🎬 检测到视频URL:', extracted.videoUrl);
                contentHtml += \`
                    <div class="result-section">
                        <div class="result-section-title">🎬 生成的视频</div>
                        <div style="margin-bottom: 1rem;">
                            <video controls style="width: 100%; max-height: 400px; border-radius: 6px;">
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
            
`;

// 找到 displayValidationResultOnPage 函数中的 "// 显示提取的图片" 之后，"// 显示提取的音频" 之前的位置
const displayFuncStart = content.indexOf('function displayValidationResultOnPage');
if (displayFuncStart > 0) {
    const audioMarker = '            // 显示提取的音频';
    const audioMarkerPos = content.indexOf(audioMarker, displayFuncStart);
    
    if (audioMarkerPos > 0) {
        // 检查是否已经有视频处理代码
        const checkArea = content.substring(audioMarkerPos - 500, audioMarkerPos);
        if (!checkArea.includes('extracted.videoUrl')) {
            // 在音频之前插入视频处理代码
            content = content.slice(0, audioMarkerPos) + videoPlayerHTML + content.slice(audioMarkerPos);
            console.log('✅ 已添加视频显示代码到 displayValidationResultOnPage 函数');
        } else {
            console.log('ℹ️  视频显示代码已存在');
        }
    }
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('✅ 修复完成！');
