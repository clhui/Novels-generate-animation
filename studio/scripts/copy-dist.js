const fs = require('fs');
const path = require('path');
const studioRoot = path.resolve(__dirname, '..');
const dist = path.join(studioRoot, 'client', 'dist');
const target = path.join(studioRoot, 'client-dist');
if (!fs.existsSync(dist)) {
  console.error('dist not found:', dist);
  process.exit(1);
}
fs.rmSync(target, { recursive: true, force: true });

// 递归拷贝（copyFileSync 逐文件）。不依赖 fs.cpSync：Node 22.23.2 在某些
// Windows 环境 cpSync 触发 STATUS_STACK_BUFFER_OVERRUN 崩溃（0xC0000409）。
function copyTree(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const sp = path.join(src, ent.name);
    const dp = path.join(dst, ent.name);
    if (ent.isDirectory()) copyTree(sp, dp);
    else if (ent.isFile()) fs.copyFileSync(sp, dp);
  }
}
copyTree(dist, target);
console.log('copied to', target);
console.log('contents:', fs.readdirSync(target).join(', '));
