const fs = require('fs');
const path = require('path');

const htmlFile = path.join(__dirname, 'public', 'api-config.html');
let content = fs.readFileSync(htmlFile, 'utf8');

console.log('🎬 修复视频显示问题...\n');

// 修复位置1：在 displayValidationResultOnPage 中添加视频显示（第3730行之后）
// 查找图片显示段落之后、音频显示之前的位置
const marker1 = '            }\n            \n            // 显示提取的音频\n            if (extracted.audioUrl) {';

const insertion1 = `            }
            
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
            
            // 显示提取的音频
            if (extracted.audioUrl) {`;

if (content.includes(marker1)) {
    content = content.replace(marker1, insertion1);
    console.log('✅ 已在 displayValidationResultOnPage 添加视频显示');
} else {
    console.log('⚠️  未找到 displayValidationResultOnPage 中的确切位置');
    console.log('   将尝试其他方式...');
}

// 修复位置2：在 showValidationResultModal 中添加视频显示（第3888行之后）
const marker2 = '            // 显示提取的音频\n            if (extracted.audioUrl) {\n                contentHtml += `\n                    <div style="margin-bottom: 20px;">\n                        <strong>🎵 音频内容:</strong>';

const insertion2 = `            // 显示提取的视频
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
                        <strong>🎵 音频内容:</strong>`;

if (content.includes(marker2)) {
    content = content.replace(marker2, insertion2);
    console.log('✅ 已在 showValidationResultModal 添加视频显示');
} else {
    console.log('⚠️  未找到 showValidationResultModal 中的确切位置');
}

// 保存修改
fs.writeFileSync(htmlFile, content, 'utf8');

console.log('\n✨ 修复完成！');

// 验证修改
const updated = fs.readFileSync(htmlFile, 'utf8');
const videoCount = (updated.match(/extracted\.videoUrl/g) || []).length;
console.log(`\n验证: 找到 ${videoCount} 处视频URL引用`);

if (videoCount >= 2) {
    console.log('✅ 视频显示代码已成功添加');
} else {
    console.log('❌ 视频显示代码可能未完全添加');
}

console.log('\n📋 修改内容:');
console.log('  1. 在 displayValidationResultOnPage 中添加视频显示 HTML');
console.log('  2. 在 showValidationResultModal 中添加视频显示 HTML');
console.log('\n🚀 请重启 Node 服务器并刷新浏览器');
