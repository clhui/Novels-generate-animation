const fs = require('fs');

const filePath = 'd:\\Projects\\QoderProjects\\小说生成动画片\\public\\api-config.html';
let content = fs.readFileSync(filePath, 'utf8');

console.log('🎬 删除重复的视频显示代码...\n');

// 删除重复的视频显示块（第3755-3775行的重复）
const lines = content.split('\n');
let startIndex = -1;
let endIndex = -1;

// 找到重复的视频代码块的开始（第一个是要保留的，第二个是要删除的）
let videoCount = 0;
for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('// 显示提取的视频') && lines[i+1].includes('if (extracted.videoUrl)')) {
        videoCount++;
        if (videoCount === 2) {
            startIndex = i;
            // 找到这个块的结束位置（找到下一个// 注释）
            for (let j = i + 1; j < lines.length; j++) {
                if (lines[j].includes('// 显示提取的音频')) {
                    endIndex = j - 1;
                    break;
                }
            }
            break;
        }
    }
}

if (startIndex > -1 && endIndex > -1) {
    console.log(`✅ 找到重复块: 第 ${startIndex + 1} 行 ~ 第 ${endIndex + 1} 行`);
    
    // 删除重复的块
    lines.splice(startIndex, endIndex - startIndex + 1);
    
    // 写回文件
    content = lines.join('\n');
    fs.writeFileSync(filePath, content, 'utf8');
    
    console.log('✅ 已删除重复的视频显示代码！\n');
} else {
    console.log(`❌ 未找到重复块 (videoCount: ${videoCount}, startIndex: ${startIndex}, endIndex: ${endIndex})\n`);
}

// 验证修改
const updated = fs.readFileSync(filePath, 'utf8');
const videoIfCount = (updated.match(/if \(extracted\.videoUrl\)/g) || []).length;
console.log(`✅ 验证: 现在有 ${videoIfCount} 处视频 if 语句`);

if (videoIfCount === 2) {
    console.log('✅ 完美！只保留了两个位置的视频显示（displayValidationResultOnPage 和 showValidationResultModal）');
} else if (videoIfCount === 1) {
    console.log('⚠️  只有一个视频显示位置');
} else {
    console.log(`⚠️  有 ${videoIfCount} 个视频显示位置`);
}

console.log('\n🚀 请刷新浏览器重新测试');
