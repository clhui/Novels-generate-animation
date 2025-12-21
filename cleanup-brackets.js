const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'public', 'api-config.html');
let content = fs.readFileSync(filePath, 'utf8');

console.log('🧹 清理重复的闭合括号...\n');

// 移除3479-3480的重复闭合
const oldPattern = `                }
                    }
                }
                
                // 处理 outputs.audios`;

const newPattern = `                }
                
                // 处理 outputs.audios`;

if (content.includes(oldPattern)) {
    content = content.replace(oldPattern, newPattern);
    console.log('✅ 已清理重复的括号');
} else {
    console.log('ℹ️  未发现重复括号或已处理');
}

fs.writeFileSync(filePath, content, 'utf8');

console.log('\n✅ 清理完成！');

// 语法检查
const fs2 = require('fs');
const content2 = fs2.readFileSync(filePath, 'utf8');

// 检查括号匹配
let openBraces = 0;
for (let i = 0; i < content2.length; i++) {
    if (content2[i] === '{') openBraces++;
    if (content2[i] === '}') openBraces--;
}

console.log(`\n括号平衡检查: ${openBraces === 0 ? '✅ 通过' : '❌ 失败 (差 ' + openBraces + ' 个)'}`);
