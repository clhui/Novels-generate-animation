/**
 * 构建前端并部署到 client-dist（server 托管目录）。
 * 用法：node scripts/deploy-client.mjs 或在 studio/client 下 npm run build:deploy
 * 已知陷阱：vite build 输出到 client/dist，但 server/config.js 托管 client-dist，
 * 忘记拷贝会一直服务旧 bundle。
 */
import { execSync } from 'node:child_process';
import { rmSync, existsSync, mkdirSync, copyFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.resolve(here, '..', 'studio', 'client');
const distDir = path.join(clientDir, 'dist');
const targetDir = path.resolve(clientDir, '..', 'client-dist');

console.log('[deploy-client] vite build...');
execSync('npx vite build', { cwd: clientDir, stdio: 'inherit' });

if (!existsSync(distDir)) {
  console.error('[deploy-client] client/dist 不存在，构建可能失败');
  process.exit(1);
}

console.log('[deploy-client] 清理并拷贝到 client-dist...');
rmSync(targetDir, { recursive: true, force: true });

// 逐文件递归拷贝。fs.cpSync 在 Node 22.23.2 的部分 Windows 环境会触发
// STATUS_STACK_BUFFER_OVERRUN（0xC0000409）fail-fast 崩溃（try/catch 拦不住），
// 故直接走 copyFileSync 逐文件拷贝，保证部署脚本在任何环境可跑。
function copyTree(src, dst) {
  mkdirSync(dst, { recursive: true });
  for (const ent of readdirSync(src, { withFileTypes: true })) {
    const sp = path.join(src, ent.name);
    const dp = path.join(dst, ent.name);
    if (ent.isDirectory()) copyTree(sp, dp);
    else if (ent.isFile()) copyFileSync(sp, dp);
  }
}
copyTree(distDir, targetDir);
console.log('[deploy-client] 完成 →', targetDir);
