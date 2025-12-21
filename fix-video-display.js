/**
 * 修复 api-config.html 中的视频预览显示问题
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'public', 'api-config.html');
let content = fs.readFileSync(filePath, 'utf8');

console.log('开始修复视频预览显示问题...\n');

// 1. 修复 extractContentFromAPIResponse 函数：添加 videoUrl 字段
console.log('1️⃣ 添加 videoUrl 字段到 extracted 对象...');
content = content.replace(
  /const extracted = \{\s+audioUrl: null,\s+text: null,\s+imageUrl: null,\s+taskId: null,\s+rawData: apiResponse\s+\};/,
  `const extracted = {
                audioUrl: null,
                videoUrl: null,
                text: null,
                imageUrl: null,
                taskId: null,
                rawData: apiResponse
            };`
);

// 2. 修复视频提取逻辑：从 text 改为 videoUrl
console.log('2️⃣ 修复视频提取逻辑（从text改为videoUrl）...');
content = content.replace(
  /\/\/ 处理 outputs\.videos\s+if \(apiResponse\?\.\outputs\?\.\videos && apiResponse\.outputs\.videos\.length > 0\) \{\s+const video = apiResponse\.outputs\.videos\[0\];\s+if \(video\.url\) \{\s+extracted\.text = `视频 URL: \${video\.url}`;\s+console\.log\('✅ 从 outputs\.videos\[0\]\.url 提取'\);\s+\}\s+\}/,
  `// 处理 outputs.videos
                if (apiResponse?.outputs?.videos && apiResponse.outputs.videos.length > 0) {
                    const video = apiResponse.outputs.videos[0];
                    if (video.url) {
                        extracted.videoUrl = video.url;
                        console.log('✅ 从 outputs.videos[0].url 提取视频:', extracted.videoUrl);
                    }
                }`
);

// 3. 修复条件检查：包括 videoUrl
console.log('3️⃣ 修复条件检查（包括videoUrl）...');
content = content.replace(
  /if \(!extracted\.imageUrl && !extracted\.audioUrl && !extracted\.text\) \{\s+extracted\.text = '✅ ComfyUI 验证成功！任务已完成。';\s+\}/,
  `if (!extracted.imageUrl && !extracted.audioUrl && !extracted.videoUrl && !extracted.text) {
                    extracted.text = '✅ ComfyUI 验证成功！任务已完成。';
                }`
);

// 4. 在 showValidationResultModal 函数中添加视频播放器
console.log('4️⃣ 在 showValidationResultModal 中添加视频播放器...');

// 找到音频显示代码之前，添加视频显示代码
const videoPlayerCode = `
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
            `;

// 在 "// 显示提取的音频" 之前插入视频代码
const audioMarker = "            // 显示提取的音频";
if (content.includes(audioMarker)) {
    const insertPoint = content.indexOf(audioMarker, content.indexOf('showValidationResultModal'));
    if (insertPoint > 0) {
        content = content.slice(0, insertPoint) + videoPlayerCode + content.slice(insertPoint);
    }
}

// 保存文件
fs.writeFileSync(filePath, content, 'utf8');

console.log('\n✅ 修复完成！');
console.log('   - 添加了 videoUrl 字段');
console.log('   - 修复了视频提取逻辑');
console.log('   - 在模态框中添加了视频播放器');
console.log('\n请重新加载浏览器页面以查看效果。');
