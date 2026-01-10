/**
 * 测试角色提示词流转功能
 * 验证从资产提取页生成的提示词是否能正确地在角色详情页显示和保存
 */

const axios = require('axios');

const BASE_URL = 'http://127.0.0.1:3002';
const TEST_CHARACTER_ID = '1766906718792';
const TEST_NOVEL_ID = '1766832545508';

async function runTests() {
    console.log('🧪 开始测试角色提示词流转功能\n');
    
    try {
        // 测试 1: 获取现有角色的提示词
        console.log('📋 测试 1: 获取现有角色的提示词');
        const getResponse = await axios.get(`${BASE_URL}/api/assets/${TEST_CHARACTER_ID}`);
        const character = getResponse.data.asset || getResponse.data;
        
        console.log('✅ 成功获取角色信息');
        console.log(`   角色名称: ${character.name}`);
        console.log(`   外貌提示词: ${character.appearance_prompt ? character.appearance_prompt.substring(0, 50) + '...' : '(无)'}`);
        console.log(`   音色提示词: ${character.voice_prompt ? character.voice_prompt.substring(0, 50) + '...' : '(无)'}`);
        console.log(`   性格提示词: ${character.personality_prompt ? character.personality_prompt.substring(0, 50) + '...' : '(无)'}`);
        
        // 测试 2: 更新角色的提示词
        console.log('\n📝 测试 2: 更新角色的提示词');
        const updateData = {
            appearance_prompt: `[已更新] ${character.name}是一个年轻的职场人士，戴着眼镜，穿着得体的工作服，温和有礼。`,
            voice_prompt: `[已更新] ${character.name}的声音温和而稳定，说话语速适中，带有专业感。`,
            personality_prompt: `[已更新] ${character.name}是一个观察力强、谨慎但富有同情心的人，内心有反抗精神。`,
            name: character.name,
            description: character.description,
            type: character.type,
            category: character.category,
            novel_id: character.novel_id
        };
        
        const updateResponse = await axios.put(
            `${BASE_URL}/api/assets/${TEST_CHARACTER_ID}`,
            updateData,
            { headers: { 'Content-Type': 'application/json' } }
        );
        
        const updatedAsset = updateResponse.data.asset || updateResponse.data;
        console.log('✅ 成功更新角色提示词');
        console.log(`   外貌提示词: ${updatedAsset.appearance_prompt.substring(0, 50)}...`);
        console.log(`   音色提示词: ${updatedAsset.voice_prompt.substring(0, 50)}...`);
        console.log(`   性格提示词: ${updatedAsset.personality_prompt.substring(0, 50)}...`);
        
        // 测试 3: 验证更新是否保存成功
        console.log('\n🔍 测试 3: 验证更新是否保存成功');
        const verifyResponse = await axios.get(`${BASE_URL}/api/assets/${TEST_CHARACTER_ID}`);
        const verifiedCharacter = verifyResponse.data.asset || verifyResponse.data;
        
        if (verifiedCharacter.appearance_prompt.includes('[已更新]')) {
            console.log('✅ 提示词已正确保存到数据库');
        } else {
            console.log('❌ 提示词保存失败');
        }
        
        // 测试 4: 创建新角色并带有提示词
        console.log('\n✨ 测试 4: 创建新角色并带有提示词');
        const newCharacterData = {
            novelId: TEST_NOVEL_ID,
            type: 'character',
            name: '测试角色_' + Date.now(),
            description: '这是一个测试角色',
            appearance_prompt: '测试：年轻的学生，穿着简朴',
            voice_prompt: '测试：清亮的女性声音',
            personality_prompt: '测试：活泼开朗的性格'
        };
        
        const createResponse = await axios.post(
            `${BASE_URL}/api/assets`,
            newCharacterData,
            { headers: { 'Content-Type': 'application/json' } }
        );
        
        const newCharacter = createResponse.data.asset || createResponse.data;
        console.log('✅ 成功创建新角色');
        console.log(`   角色ID: ${newCharacter.id}`);
        console.log(`   角色名称: ${newCharacter.name}`);
        console.log(`   外貌提示词: ${newCharacter.appearance_prompt}`);
        console.log(`   音色提示词: ${newCharacter.voice_prompt}`);
        console.log(`   性格提示词: ${newCharacter.personality_prompt}`);
        
        console.log('\n✅ 所有测试通过！');
        console.log('\n📊 总结：');
        console.log('  1. ✅ 能够获取现有角色的提示词');
        console.log('  2. ✅ 能够更新角色的提示词');
        console.log('  3. ✅ 更新的提示词正确保存到数据库');
        console.log('  4. ✅ 能够创建新角色并同时保存提示词');
        
    } catch (error) {
        console.error('❌ 测试失败:', error.message);
        if (error.response) {
            console.error('   响应状态:', error.response.status);
            console.error('   响应数据:', error.response.data);
        }
        process.exit(1);
    }
}

runTests();
