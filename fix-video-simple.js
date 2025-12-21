const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'public', 'api-config.html');
let content = fs.readFileSync(filePath, 'utf8');

console.log('开始修复视频提取逻辑...\n');

// 修复：将 extracted.text = `视频 URL:... 改为 extracted.videoUrl = video.url;
const oldCode = `                if (video.url) {
                        extracted.text = \`视频 URL: \${video.url}\`;
                        console.log('✅ 从 outputs.videos[0].url 提取');
                    }`;

const newCode = `                if (video.url) {
                        extracted.videoUrl = video.url;
                        console.log('✅ 从 outputs.videos[0].url 提取视频:', extracted.videoUrl);
                    }`;

if (content.includes(oldCode)) {
    content = content.replace(oldCode, newCode);
    console.log('✅ 已修复视频提取逻辑');
    console.log('   从: extracted.text = `视频 URL:...`');
    console.log('   到: extracted.videoUrl = video.url;');
} else {
    console.log('ℹ️  视频提取逻辑已经是正确的');
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('\n✅ 完成！');
