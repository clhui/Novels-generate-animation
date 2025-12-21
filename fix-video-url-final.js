const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'public', 'api-config.html');
let content = fs.readFileSync(filePath, 'utf8');

console.log('🔧 正在修复视频 URL 提取逻辑...\n');

// 关键修改：把  extracted.text = `视频 URL: ...` 改为 extracted.videoUrl = ...
// 需要处理可能的空格和制表符变化

// 方法：使用正则表达式匹配整个 videos 处理块，然后替换
const pattern = /\/\/ 处理 outputs\.videos[\s\S]*?if \(video\.url\) \{[\s\S]*?extracted\.text = `视频 URL: \$\{video\.url\}`;[\s\S]*?console\.log\('✅ 从 outputs\.videos\[0\]\.url 提取'\);/;

if (pattern.test(content)) {
    content = content.replace(pattern, function(match) {
        // 替换为正确的代码
        return `// 处理 outputs.videos
                if (apiResponse?.outputs?.videos && apiResponse.outputs.videos.length > 0) {
                    const video = apiResponse.outputs.videos[0];
                    if (video.url) {
                        extracted.videoUrl = video.url;
                        console.log('✅ 从 outputs.videos[0].url 提取视频:', extracted.videoUrl);
                    }
                }`;
    });
    console.log('✅ 成功修改视频 URL 提取逻辑');
} else {
    console.log('⚠️  未找到完整的 videos 处理块，尝试简单替换...');
    
    // 备选方案：直接查找并替换特定的代码行
    if (content.includes('extracted.text = `视频 URL: ${video.url}`;')) {
        content = content.replace(
            'extracted.text = `视频 URL: ${video.url}`;',
            'extracted.videoUrl = video.url;'
        );
        console.log('✅ 已替换：extracted.text → extracted.videoUrl');
    }
    
    if (content.includes("console.log('✅ 从 outputs.videos[0].url 提取');")) {
        content = content.replace(
            "console.log('✅ 从 outputs.videos[0].url 提取');",
            "console.log('✅ 从 outputs.videos[0].url 提取视频:', extracted.videoUrl);"
        );
        console.log('✅ 已更新 console.log');
    }
}

fs.writeFileSync(filePath, content, 'utf8');

console.log('\n✅ 修复完成！');
console.log('\n验证修改：');

// 验证修改
const updatedContent = fs.readFileSync(filePath, 'utf8');
if (updatedContent.includes('extracted.videoUrl = video.url;')) {
    console.log('✅ videoUrl 赋值已修复');
} else {
    console.log('❌ videoUrl 赋值未成功修复！');
}

if (!updatedContent.includes('extracted.text = `视频 URL:')) {
    console.log('✅ 已移除错误的 text 赋值');
} else {
    console.log('⚠️  仍然存在 extracted.text = `视频 URL`');
}

console.log('\n✨ 现在请刷新浏览器重新测试');
