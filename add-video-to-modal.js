const fs = require('fs');

const filePath = 'd:\\Projects\\QoderProjects\\小说生成动画片\\public\\api-config.html';
let content = fs.readFileSync(filePath, 'utf8');

console.log('🎬 在 showValidationResultModal 中添加视频显示...\n');

// 找到位置：showValidationResultModal 中的音频显示代码之前
const lines = content.split('\n');
let insertIndex = -1;

for (let i = 0; i < lines.length; i++) {
    // 查找 showValidationResultModal 函数中的"// 显示提取的音频"
    const lineContent = lines[i];
    if (lineContent.includes('// 显示提取的音频') && 
        i > 3900 &&  // 确保在 showValidationResultModal 函数中（大约在3900行之后）
        lines[i+1].includes('if (extracted.audioUrl)') &&
        lines[i+2].includes('contentHtml += `')) {
        insertIndex = i;
        console.log(`✅ 找到插入位置: 第 ${i + 1} 行`);
        break;
    }
}

if (insertIndex > -1) {
    // 构建视频显示代码
    const videoCode = [
        '            ',
        '            // 显示提取的视频',
        '            if (extracted.videoUrl) {',
        '                contentHtml += `',
        '                    <div style="margin-bottom: 20px;">',
        '                        <strong>🎬 生成的视频:</strong>',
        '                        <div style="margin-top: 10px;">',
        '                            <video controls style="width: 100%; max-height: 400px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">',
        '                                <source src="${extracted.videoUrl}" type="video/mp4">',
        '                                你的浏览器不支持 video 元素',
        '                            </video>',
        '                        </div>',
        '                        <div style="margin-top: 10px; padding: 10px; background: #f5f5f5; border-radius: 4px; word-break: break-all;">',
        '                            <small><strong>URL:</strong> ${extracted.videoUrl}</small>',
        '                        </div>',
        '                        <div style="margin-top: 8px; padding: 8px; background: #fff3cd; border-radius: 4px; font-size: 12px; color: #856404;">',
        '                            <strong>⚠️ 提示:</strong> 视频链接有效期24小时，建议及时下载或保存',
        '                        </div>',
        '                    </div>',
        '                `;',
        '            }'
    ];
    
    // 在此位置之前插入视频代码
    lines.splice(insertIndex, 0, ...videoCode);
    
    // 写回文件
    content = lines.join('\n');
    fs.writeFileSync(filePath, content, 'utf8');
    
    console.log('✅ 已在 showValidationResultModal 添加视频显示代码！\n');
} else {
    console.log('❌ 未找到插入位置\n');
}

// 验证修改
const updated = fs.readFileSync(filePath, 'utf8');
const videoCount = (updated.match(/if \(extracted\.videoUrl\)/g) || []).length;
console.log(`✅ 验证: 现在有 ${videoCount} 处视频 if 语句`);

if (videoCount >= 2) {
    console.log('✅ 两个函数都已添加视频显示代码');
} else {
    console.log('⚠️  可能还有一处未完成');
}

console.log('\n🚀 请刷新浏览器并再次测试');
