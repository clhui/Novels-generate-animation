const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'public', 'api-config.html');
let content = fs.readFileSync(filePath, 'utf8');

console.log('🎯 执行三个关键修改：\n');

let changeCount = 0;

// 修改1: 修复视频URL提取 - extracted.text → extracted.videoUrl
const change1 = {
    find: 'extracted.text = `视频 URL: ${video.url}`;',
    replace: 'extracted.videoUrl = video.url;',
    desc: '修改1: videoUrl 赋值'
};

if (content.includes(change1.find)) {
    content = content.replace(change1.find, change1.replace);
    changeCount++;
    console.log(`✅ ${change1.desc}`);
} else {
    console.log(`❌ ${change1.desc} - 未找到源代码`);
}

// 修改2: 更新 console.log
const change2 = {
    find: `console.log('✅ 从 outputs.videos[0].url 提取');`,
    replace: `console.log('✅ 从 outputs.videos[0].url 提取视频:', extracted.videoUrl);`,
    desc: '修改2: console.log 输出'
};

if (content.includes(change2.find)) {
    content = content.replace(change2.find, change2.replace);
    changeCount++;
    console.log(`✅ ${change2.desc}`);
} else {
    console.log(`❌ ${change2.desc} - 未找到源代码`);
}

// 修改3: 更新条件检查以包含 videoUrl（防止重复提示）
const change3_old = '!extracted.imageUrl && !extracted.audioUrl && !extracted.text';
const change3_new = '!extracted.imageUrl && !extracted.audioUrl && !extracted.videoUrl && !extracted.text';

if (content.includes(change3_old) && !content.includes(change3_new)) {
    content = content.replace(change3_old, change3_new);
    changeCount++;
    console.log(`✅ 修改3: 条件检查添加 videoUrl`);
} else if (content.includes(change3_new)) {
    console.log(`ℹ️  修改3: 条件检查已包含 videoUrl`);
} else {
    console.log(`❌ 修改3: 未找到源代码`);
}

// 保存文件
fs.writeFileSync(filePath, content, 'utf8');

console.log(`\n✨ 完成！共做了 ${changeCount} 处修改\n`);

// 验证
const verify = fs.readFileSync(filePath, 'utf8');
console.log('📋 修改验证:');
console.log(`  - extracted.videoUrl = video.url;   ${verify.includes('extracted.videoUrl = video.url;') ? '✅' : '❌'}`);
console.log(`  - console.log(...extracted.videoUrl) ${verify.includes('extracted.videoUrl)') ? '✅' : '❌'}`);
console.log(`  - videoUrl 条件检查            ${verify.includes('!extracted.videoUrl') ? '✅' : '❌'}`);

// 括号平衡检查
let openCount = 0, closeCount = 0;
for (let i = 0; i < verify.length; i++) {
    if (verify[i] === '{') openCount++;
    if (verify[i] === '}') closeCount++;
}
console.log(`  - 括号平衡 ({${openCount}} vs }${closeCount})     ${openCount === closeCount ? '✅' : '❌'}`);

console.log('\n🚀 修改完成！请重启 Node 服务器并刷新浏览器');
