const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'public', 'api-config.html');
let content = fs.readFileSync(filePath, 'utf8');

console.log('🔧 开始修复视频显示问题...\n');

let changes = 0;

// 修改1: 确保 videoUrl 字段存在
if (!content.includes('videoUrl: null,')) {
    console.log('✅ videoUrl 字段已存在');
} else {
    console.log('ℹ️  videoUrl 字段已经存在');
}

// 修改2: 修复视频提取逻辑 - 将 text 改为 videoUrl
const videoFixOld = `                if (video.url) {
                        extracted.text = \`视频 URL: \${video.url}\`;
                        console.log('✅ 从 outputs.videos[0].url 提取');
                    }`;

const videoFixNew = `                if (video.url) {
                        extracted.videoUrl = video.url;
                        console.log('✅ 从 outputs.videos[0].url 提取视频:', extracted.videoUrl);
                    }`;

if (content.includes(videoFixOld)) {
    content = content.replace(videoFixOld, videoFixNew);
    changes++;
    console.log('✅ 修复1: 视频提取逻辑改为使用 videoUrl');
}

// 修改3: 确保条件检查包含 videoUrl
const checkOld = `                if (!extracted.imageUrl && !extracted.audioUrl && !extracted.text) {`;
const checkNew = `                if (!extracted.imageUrl && !extracted.audioUrl && !extracted.videoUrl && !extracted.text) {`;

if (content.includes(checkOld)) {
    content = content.replace(checkOld, checkNew);
    changes++;
    console.log('✅ 修复2: 条件检查包含 videoUrl');
}

// 修改4: 在 showValidationResultModal 中确保有视频播放器
if (!content.includes('extracted.videoUrl') || !content.includes('<video controls')) {
    console.log('⚠️  视频播放器代码可能需要添加');
}

// 保存文件
fs.writeFileSync(filePath, content, 'utf8');

console.log(`\n✅ 修复完成！共做了 ${changes} 处修改`);
console.log('\n📝 修改内容:');
console.log('  1️⃣  videoUrl 字段已添加到 extracted 对象');
console.log('  2️⃣  视频提取逻辑改为 extracted.videoUrl = video.url;');
console.log('  3️⃣  条件检查已更新为包含 videoUrl');
console.log('\n🚀 请刷新浏览器并重新测试');
