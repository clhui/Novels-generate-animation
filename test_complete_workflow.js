#!/usr/bin/env node

/**
 * 测试完整的角色提示词工作流程
 * 1. 测试AI生成提示词API
 * 2. 测试创建角色并保存提示词到数据库
 * 3. 测试从数据库读取提示词
 */

const http = require('http');

// 测试用的小说ID
const novelId = '1766832545508';

// 发送HTTP请求
function makeRequest(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 3002,
      path: path,
      method: method,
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

    req.on('error', reject);

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

async function testCompleteWorkflow() {
  console.log('\n' + '='.repeat(70));
  console.log('🎬 完整工作流程测试：AI生成提示词 → 保存到数据库 → 读取验证');
  console.log('='.repeat(70) + '\n');

  try {
    // 步骤1：生成提示词
    console.log('📌 步骤 1: 调用AI生成角色提示词');
    console.log('-'.repeat(70));
    
    const characterName = '林薇';
    const characterDescription = '23岁的职场新人，在中信大厦工作的普通白领。';
    
    console.log(`正在生成 "${characterName}" 的提示词...`);
    const generateResponse = await makeRequest('POST', '/api/generate-prompts', {
      characterName: characterName,
      characterDescription: characterDescription
    });

    if (generateResponse.status !== 200 || !generateResponse.data.success) {
      throw new Error(`生成失败: ${generateResponse.data.error || '未知错误'}`);
    }

    const generatedPrompts = {
      appearancePrompt: generateResponse.data.appearancePrompt,
      voicePrompt: generateResponse.data.voicePrompt,
      personalityPrompt: generateResponse.data.personalityPrompt
    };

    console.log(`✅ 提示词生成成功`);
    console.log(`   外貌提示词: ${generatedPrompts.appearancePrompt.substring(0, 80)}...`);
    console.log(`   音色提示词: ${generatedPrompts.voicePrompt.substring(0, 80)}...`);
    console.log(`   性格提示词: ${generatedPrompts.personalityPrompt.substring(0, 80)}...`);

    // 步骤2：创建角色并保存提示词
    console.log(`\n📌 步骤 2: 创建角色并保存AI生成的提示词到数据库`);
    console.log('-'.repeat(70));

    const timestamp = Date.now().toString();
    console.log(`正在创建角色 "${characterName}"...`);
    const createResponse = await makeRequest('POST', '/api/assets', {
      novelId: novelId,
      type: 'character',
      category: 'character',
      name: characterName,
      description: characterDescription,
      appearance_prompt: generatedPrompts.appearancePrompt,
      voice_prompt: generatedPrompts.voicePrompt,
      personality_prompt: generatedPrompts.personalityPrompt
    });

    if (createResponse.status !== 200 || !createResponse.data.success) {
      throw new Error(`创建失败: ${createResponse.data.error || '未知错误'}`);
    }

    const createdCharacterId = createResponse.data.asset.id;
    console.log(`✅ 角色创建成功`);
    console.log(`   角色ID: ${createdCharacterId}`);
    console.log(`   角色名称: ${createResponse.data.asset.name}`);

    // 步骤3：从数据库读取角色并验证提示词
    console.log(`\n📌 步骤 3: 从数据库读取角色并验证提示词`);
    console.log('-'.repeat(70));

    console.log(`正在读取角色数据...`);
    const readResponse = await makeRequest('GET', `/api/assets/${createdCharacterId}`);

    if (readResponse.status !== 200 || !readResponse.data.success) {
      throw new Error(`读取失败: ${readResponse.data.error || '未知错误'}`);
    }

    const retrievedCharacter = readResponse.data.asset;
    console.log(`✅ 角色数据读取成功`);
    console.log(`   角色ID: ${retrievedCharacter.id}`);
    console.log(`   角色名称: ${retrievedCharacter.name}`);
    console.log(`   外貌提示词: ${(retrievedCharacter.appearance_prompt || '').substring(0, 80)}...`);
    console.log(`   音色提示词: ${(retrievedCharacter.voice_prompt || '').substring(0, 80)}...`);
    console.log(`   性格提示词: ${(retrievedCharacter.personality_prompt || '').substring(0, 80)}...`);

    // 步骤4：验证数据一致性
    console.log(`\n📌 步骤 4: 验证数据一致性`);
    console.log('-'.repeat(70));

    const isAppearanceMatch = retrievedCharacter.appearance_prompt === generatedPrompts.appearancePrompt;
    const isVoiceMatch = retrievedCharacter.voice_prompt === generatedPrompts.voicePrompt;
    const isPersonalityMatch = retrievedCharacter.personality_prompt === generatedPrompts.personalityPrompt;

    console.log(`✅ 外貌提示词一致: ${isAppearanceMatch ? '✓' : '✗'}`);
    console.log(`✅ 音色提示词一致: ${isVoiceMatch ? '✓' : '✗'}`);
    console.log(`✅ 性格提示词一致: ${isPersonalityMatch ? '✓' : '✗'}`);

    if (isAppearanceMatch && isVoiceMatch && isPersonalityMatch) {
      console.log(`\n🎉 完整工作流程测试成功！`);
      console.log(`\n✨ 功能验证总结：`);
      console.log(`   ✓ AI可以根据角色信息生成详细的提示词`);
      console.log(`   ✓ 生成的提示词可以正确保存到数据库`);
      console.log(`   ✓ 从数据库读取的提示词与保存的内容完全一致`);
      console.log(`   ✓ 完整的工作流程：生成 → 保存 → 读取 都正常工作`);
    } else {
      console.log(`\n⚠️ 数据一致性检查失败！`);
    }

  } catch (error) {
    console.error(`\n❌ 测试失败: ${error.message}`);
    console.error(error);
    process.exit(1);
  }

  console.log('\n' + '='.repeat(70) + '\n');
}

testCompleteWorkflow();
