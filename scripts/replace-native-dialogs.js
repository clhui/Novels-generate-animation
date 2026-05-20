/**
 * 批量替换 alert/confirm/prompt 为自定义弹窗
 * 用法: node scripts/replace-native-dialogs.js
 */
const fs = require('fs');
const path = require('path');

const publicDir = path.join(__dirname, '..', 'public');
const files = [];

function collectFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory() && e.name !== 'css' && e.name !== 'images') collectFiles(full);
    else if (e.isFile() && (e.name.endsWith('.html') || e.name.endsWith('.js'))) files.push(full);
  }
}
collectFiles(publicDir);

console.log(`Found ${files.length} files\n`);

let totalA = 0, totalC = 0, totalP = 0;

for (const file of files) {
  let content = fs.readFileSync(file, 'utf8');
  const original = content;

  // Count original
  const alertCount = (content.match(/(?<![a-zA-Z._])alert\s*\(/g) || []).length;
  const confirmCount = (content.match(/(?<![a-zA-Z._])confirm\s*\(/g) || []).length;
  const promptCount = (content.match(/(?<![a-zA-Z._])prompt\s*\(/g) || []).length;
  if (alertCount + confirmCount + promptCount === 0) continue;

  // === 1. Add script tag for HTML files ===
  if (file.endsWith('.html') && !content.includes('custom-dialogs.js')) {
    const tag = '  <script src="/js/custom-dialogs.js"></script>\n';
    if (content.includes('</head>')) {
      content = content.replace('</head>', tag + '</head>');
    } else if (content.includes('</body>')) {
      content = content.replace('</body>', tag + '</body>');
    }
  }

  // === 2. Replace alert( → showToast( ===
  // Simple: alert -> showToast (same control flow, no async needed)
  content = content.replace(/(?<![a-zA-Z._])alert\s*\(/g, 'showToast(');

  // === 3. Replace confirm( → await showConfirm( ===
  content = content.replace(/(?<![a-zA-Z._])confirm\s*\(/g, 'await showConfirm(');

  // === 4. Replace prompt( → await showPrompt( ===
  content = content.replace(/(?<![a-zA-Z._])prompt\s*\(/g, 'await showPrompt(');

  // === 5. Fix onclick with await → wrap in async IIFE ===
  content = content.replace(
    /onclick="([^"]*?await\s+show(?:Confirm|Prompt)[^"]*?)"/g,
    'onclick="(async function(){ $1 })()"'
  );
  content = content.replace(
    /onclick='([^']*?await\s+show(?:Confirm|Prompt)[^']*?)'/g,
    "onclick='(async function(){ $1 })()'"
  );

  if (content !== original) {
    fs.writeFileSync(file, content, 'utf8');
    const rel = path.relative(publicDir, file);
    console.log(`${rel}`);
    console.log(`  alerts:${alertCount}  confirms:${confirmCount}  prompts:${promptCount}`);
    totalA += alertCount;
    totalC += confirmCount;
    totalP += promptCount;
  }
}

console.log(`\n=== Summary ===`);
console.log(`alert→showToast: ${totalA}`);
console.log(`confirm→await showConfirm: ${totalC}`);
console.log(`prompt→await showPrompt: ${totalP}`);
console.log(`Total: ${totalA + totalC + totalP}`);
console.log(`\n⚠️  Manual review needed:`);
console.log(`  - Functions using 'await showConfirm'/'await showPrompt' may need 'async' keyword`);
console.log(`  - Verify all confirm/prompt replacements work correctly`);
