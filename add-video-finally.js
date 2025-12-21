const fs = require('fs');

const filePath = 'd:\\Projects\\QoderProjects\\小说生成动画片\\public\\api-config.html';
let content = fs.readFileSync(filePath, 'utf8');

console.log('🎬 添加视频显示代码...\n');

// 找到第3730行前后的位置
const lines = content.split('\n');
let insertIndex = -1;

for (let i = 0; i < lines.length; i++) {
    // 查找"// 显示提取的音频"注释
    if (lines[i].includes('// 显示提取的音频') && lines[i+1].includes('if (extracted.audioUrl)')) {
        insertIndex = i;
        break;
    }
}

if (insertIndex > -1) {
    console.log(`✅ 找到插入位置: 第 ${insertIndex + 1} 行`);
    
    // 构建视频显示代码
    const videoCode = [
        '            ',
        '            // 显示提取的视频',
        '            if (extracted.videoUrl) {',
        '                console.log(\'🎬 检测到视频URL:\', extracted.videoUrl);',
        '                contentHtml += `',
        '                    <div class="result-section">',
        '                        <div class="result-section-title">🎬 生成的视频</div>',
        '                        <div style="margin-bottom: 1rem;">',
        '                            <video controls style="width: 100%; max-height: 400px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">',
        '                                <source src="${extracted.videoUrl}" type="video/mp4">',
        '                                你的浏览器不支持 video 元素',
        '                            </video>',
        '                        </div>',
        '                        <div class="result-image-url">',
        '                            <strong>URL:</strong> ${extracted.videoUrl}',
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
    
    console.log('✅ 已添加视频显示代码！\n');
} else {
    console.log('❌ 未找到插入位置\n');
}

// 验证修改
const updated = fs.readFileSync(filePath, 'utf8');
if (updated.includes('// 显示提取的视频') && updated.includes('extracted.videoUrl')) {
    console.log('✅ 验证成功: 视频显示代码已添加');
    const videoMatches = updated.match(/extracted\.videoUrl/g) || [];
    console.log(`📊 found ${videoMatches.length} 处视频URL引用`);
} else {
    console.log('❌ 验证失败');
}

console.log('\n🚀 请重启 Node 服务器并刷新浏览器');
