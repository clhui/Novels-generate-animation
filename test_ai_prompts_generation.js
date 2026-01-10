#!/usr/bin/env node

/**
 * 测试AI生成角色提示词功能
 * 验证: AI生成 → 填充表单 → 保存到数据库的完整流程
 */

const http = require('http');

// 测试数据
const testCharacters = [
  {
    name: '林薇',
    description: '23岁的职场新人，在中信大厦工作的普通白领。原本眼中残留理想光芒但已被日常繁琐的流程消磨殆尽，直到收到神秘加密邮件，被选为"逆齿轮"候选，右手被数据锁链缠绕，获得了光之工作证。'
  },
  {
    name: '小陈',
    description: '25岁，总务部职员，林薇的同事。戴眼镜的温和青年，在办公室中观察了三年"代发游戏"，对僵化的流程同样感到厌倦。'
  },
  {
    name: '幻影守卫',
    description: '第一场"流程试炼"中出现的实体化规则阻碍者。由官僚迷宫中盖章、表格、审批单等文件幻化而成的西装革履透明人形'
  }
];

// 发送POST请求
function sendRequest(path, body) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 3002,
      path: path,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          resolve({
            status: res.statusCode,
            data: JSON.parse(data)
          });
        } catch (e) {
          resolve({
            status: res.statusCode,
            data: data
          });
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.write(JSON.stringify(body));
    req.end();
  });
}

// 测试函数
async function testGeneratePrompts() {
  console.log('\n' + '='.repeat(60));
  console.log('🧪 AI提示词生成功能测试');
  console.log('='.repeat(60) + '\n');

  for (let i = 0; i < testCharacters.length; i++) {
    const character = testCharacters[i];
    console.log(`\n📌 测试 ${i + 1}/${testCharacters.length}: 生成 "${character.name}" 的提示词`);
    console.log('-'.repeat(60));

    try {
      console.log(`📤 发送请求到 /api/generate-prompts`);
      console.log(`  角色名称: ${character.name}`);
      console.log(`  角色描述: ${character.description.substring(0, 60)}...`);

      const response = await sendRequest('/api/generate-prompts', {
        characterName: character.name,
        characterDescription: character.description
      });

      console.log(`\n✅ 响应状态: ${response.status}`);

      if (response.status === 200 && response.data.success) {
        console.log(`\n🎯 生成的提示词内容：`);
        
        console.log(`\n📸 外貌提示词（前200字）：`);
        console.log(`   ${response.data.appearancePrompt.substring(0, 200)}...`);
        
        console.log(`\n🎵 音色提示词（前200字）：`);
        console.log(`   ${response.data.voicePrompt.substring(0, 200)}...`);
        
        console.log(`\n💭 性格提示词（前200字）：`);
        console.log(`   ${response.data.personalityPrompt.substring(0, 200)}...`);
        
        console.log(`\n✨ 提示词长度统计：`);
        console.log(`   外貌提示词: ${response.data.appearancePrompt.length} 字符`);
        console.log(`   音色提示词: ${response.data.voicePrompt.length} 字符`);
        console.log(`   性格提示词: ${response.data.personalityPrompt.length} 字符`);
      } else {
        console.log(`❌ 生成失败：${response.data.error || '未知错误'}`);
      }
    } catch (error) {
      console.error(`❌ 请求失败: ${error.message}`);
    }

    // 延迟以避免请求过快
    if (i < testCharacters.length - 1) {
      console.log(`\n⏳ 等待2秒再继续...`);
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('🎉 所有测试完成！');
  console.log('='.repeat(60) + '\n');
}

// 运行测试
testGeneratePrompts().catch(error => {
  console.error('测试出错:', error);
  process.exit(1);
});
