/**
 * 测试重构后的新功能
 * 测试三步流程：小说分析 → 素材提取 → 剧集拆解
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:3002';
let testNovelId = null;
let testCharacterId = null;
let testCostumeId = null;
let testSceneAssetId = null;
let testEpisodeId = null;
let testSceneId = null;

// 颜色输出
const colors = {
    green: '\x1b[32m',
    red: '\x1b[31m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    reset: '\x1b[0m'
};

function log(message, color = 'reset') {
    console.log(`${colors[color]}${message}${colors.reset}`);
}

function logSection(title) {
    console.log('\n' + '='.repeat(60));
    log(title, 'blue');
    console.log('='.repeat(60));
}

async function test() {
    try {
        // ==================== 准备测试数据 ====================
        logSection('📝 步骤0：准备测试数据');
        
        // 创建测试小说
        log('创建测试小说...', 'yellow');
        const novelRes = await axios.post(`${BASE_URL}/api/novels`, {
            title: '测试小说：剑仙传说',
            content: '一个关于修仙少年的故事...',
            author: '测试作者',
            genre: 'fantasy'
        });
        testNovelId = novelRes.data.id;
        log(`✅ 小说创建成功 - ID: ${testNovelId}`, 'green');

        // 创建测试角色
        log('创建测试角色...', 'yellow');
        const charRes = await axios.post(`${BASE_URL}/api/assets`, {
            novelId: testNovelId,
            type: 'character',
            name: '李云天',
            description: '主角，修仙天才',
            appearance_prompt: 'young man with black hair, wearing traditional Chinese robe, determined eyes',
            voice_prompt: 'confident, youthful male voice',
            personality_prompt: 'brave, determined, kind-hearted'
        });
        testCharacterId = charRes.data.id;
        log(`✅ 角色创建成功 - ID: ${testCharacterId}`, 'green');

        // 创建测试场景
        log('创建测试场景...', 'yellow');
        const sceneAssetRes = await axios.post(`${BASE_URL}/api/assets`, {
            novelId: testNovelId,
            type: 'scene',
            name: '云霄峰',
            description: '修仙宗门的主峰',
            scene_overview_prompt: 'majestic mountain peak, ancient Chinese architecture, misty clouds',
            scene_objects_prompt: 'stone pavilion, pine trees, stone steps'
        });
        testSceneAssetId = sceneAssetRes.data.id;
        log(`✅ 场景创建成功 - ID: ${testSceneAssetId}`, 'green');

        // 创建测试剧集
        log('创建测试剧集...', 'yellow');
        const episodeRes = await axios.post(`${BASE_URL}/api/episodes`, {
            novelId: testNovelId,
            episodeNumber: 1,
            title: '初入仙门',
            content: '李云天第一次来到云霄峰...',
            summary: '主角加入修仙宗门'
        });
        testEpisodeId = episodeRes.data.id;
        log(`✅ 剧集创建成功 - ID: ${testEpisodeId}`, 'green');

        // 创建测试镜头
        log('创建测试镜头...', 'yellow');
        const sceneRes = await axios.post(`${BASE_URL}/api/scenes`, {
            episodeId: testEpisodeId,
            sceneNumber: 1,
            description: '李云天站在云霄峰下仰望',
            duration: 5
        });
        testSceneId = sceneRes.data.id;
        log(`✅ 镜头创建成功 - ID: ${testSceneId}`, 'green');

        // ==================== 测试服装管理 ====================
        logSection('👔 测试1：服装管理API');
        
        log('1.1 创建服装...', 'yellow');
        const costumeRes = await axios.post(`${BASE_URL}/api/asset-management/costumes`, {
            characterId: testCharacterId,
            name: '白色修仙袍',
            description: '日常修炼时穿的白色长袍',
            occasions: ['日常', '修炼'],
            colorScheme: '白色为主，蓝色点缀',
            prompt: 'white traditional Chinese robe with blue trim, flowing sleeves'
        });
        testCostumeId = costumeRes.data.data.id;
        log(`✅ 服装创建成功 - ID: ${testCostumeId}`, 'green');

        log('1.2 获取角色的所有服装...', 'yellow');
        const costumesRes = await axios.get(`${BASE_URL}/api/asset-management/costumes/character/${testCharacterId}`);
        log(`✅ 获取成功 - 找到 ${costumesRes.data.data.length} 个服装`, 'green');

        log('1.3 更新服装...', 'yellow');
        await axios.put(`${BASE_URL}/api/asset-management/costumes/${testCostumeId}`, {
            colorScheme: '白色为主，金色点缀'
        });
        log('✅ 服装更新成功', 'green');

        // ==================== 测试角色肖像 ====================
        logSection('🎭 测试2：角色肖像管理API');
        
        log('2.1 创建单个肖像...', 'yellow');
        const portraitRes = await axios.post(`${BASE_URL}/api/asset-management/portraits`, {
            characterId: testCharacterId,
            angle: 'front',
            expression: 'neutral',
            promptUsed: 'front view, neutral expression'
        });
        log(`✅ 肖像创建成功 - ID: ${portraitRes.data.data.id}`, 'green');

        log('2.2 批量生成肖像...', 'yellow');
        const batchPortraitsRes = await axios.post(`${BASE_URL}/api/asset-management/portraits/generate`, {
            characterId: testCharacterId,
            appearancePrompt: 'young man with black hair, wearing traditional Chinese robe',
            angles: ['front', 'profile'],
            expressions: ['happy', 'angry']
        });
        log(`✅ 批量生成成功 - 生成了 ${batchPortraitsRes.data.data.length} 个肖像`, 'green');

        log('2.3 获取角色的所有肖像...', 'yellow');
        const allPortraitsRes = await axios.get(`${BASE_URL}/api/asset-management/portraits/character/${testCharacterId}`);
        log(`✅ 获取成功 - 共有 ${allPortraitsRes.data.data.length} 个肖像`, 'green');

        // ==================== 测试语音样例 ====================
        logSection('🎤 测试3：语音样例管理API');
        
        log('3.1 创建单个语音样例...', 'yellow');
        const voiceRes = await axios.post(`${BASE_URL}/api/asset-management/voice-samples`, {
            characterId: testCharacterId,
            sampleType: 'greeting',
            text: '师兄好！',
            promptUsed: 'confident, youthful male voice'
        });
        log(`✅ 语音样例创建成功 - ID: ${voiceRes.data.data.id}`, 'green');

        log('3.2 批量生成语音样例...', 'yellow');
        const batchVoicesRes = await axios.post(`${BASE_URL}/api/asset-management/voice-samples/generate`, {
            characterId: testCharacterId,
            voicePrompt: 'confident, youthful male voice',
            sampleTypes: ['laugh', 'cry']
        });
        log(`✅ 批量生成成功 - 生成了 ${batchVoicesRes.data.data.length} 个语音样例`, 'green');

        log('3.3 获取角色的所有语音样例...', 'yellow');
        const allVoicesRes = await axios.get(`${BASE_URL}/api/asset-management/voice-samples/character/${testCharacterId}`);
        log(`✅ 获取成功 - 共有 ${allVoicesRes.data.data.length} 个语音样例`, 'green');

        // ==================== 测试场景参考图 ====================
        logSection('🏞️ 测试4：场景参考图管理API');
        
        log('4.1 创建单个场景参考图...', 'yellow');
        const sceneImgRes = await axios.post(`${BASE_URL}/api/asset-management/scene-images`, {
            sceneId: testSceneAssetId,
            angle: 'front',
            promptUsed: 'majestic mountain peak, front view'
        });
        log(`✅ 场景参考图创建成功 - ID: ${sceneImgRes.data.data.id}`, 'green');

        log('4.2 批量生成场景参考图...', 'yellow');
        const batchSceneImgsRes = await axios.post(`${BASE_URL}/api/asset-management/scene-images/generate`, {
            sceneId: testSceneAssetId,
            scenePrompt: 'majestic mountain peak, ancient Chinese architecture',
            angles: ['side', 'top']
        });
        log(`✅ 批量生成成功 - 生成了 ${batchSceneImgsRes.data.data.length} 个场景参考图`, 'green');

        log('4.3 获取场景的所有参考图...', 'yellow');
        const allSceneImgsRes = await axios.get(`${BASE_URL}/api/asset-management/scene-images/scene/${testSceneAssetId}`);
        log(`✅ 获取成功 - 共有 ${allSceneImgsRes.data.data.length} 个场景参考图`, 'green');

        // ==================== 测试剧集级资产选择 ====================
        logSection('📺 测试5：剧集级资产选择API');
        
        log('5.1 设置主要角色...', 'yellow');
        await axios.post(`${BASE_URL}/api/asset-management/episodes/${testEpisodeId}/characters`, {
            characterIds: [testCharacterId]
        });
        log('✅ 主要角色设置成功', 'green');

        log('5.2 设置主要场景...', 'yellow');
        await axios.post(`${BASE_URL}/api/asset-management/episodes/${testEpisodeId}/scenes`, {
            sceneIds: [testSceneAssetId]
        });
        log('✅ 主要场景设置成功', 'green');

        log('5.3 设置主要服装...', 'yellow');
        await axios.post(`${BASE_URL}/api/asset-management/episodes/${testEpisodeId}/costumes`, {
            costumeIds: [testCostumeId]
        });
        log('✅ 主要服装设置成功', 'green');

        log('5.4 设置剧集伏笔...', 'yellow');
        await axios.post(`${BASE_URL}/api/asset-management/episodes/${testEpisodeId}/cliffhanger`, {
            cliffhanger: '李云天发现了一个神秘洞穴...'
        });
        log('✅ 剧集伏笔设置成功', 'green');

        log('5.5 获取剧集资产选择...', 'yellow');
        const episodeAssetsRes = await axios.get(`${BASE_URL}/api/asset-management/episodes/${testEpisodeId}/asset-selections`);
        log(`✅ 获取成功:`, 'green');
        console.log('   - 主要角色数:', episodeAssetsRes.data.data.main_characters.length);
        console.log('   - 主要场景数:', episodeAssetsRes.data.data.main_scenes.length);
        console.log('   - 主要服装数:', episodeAssetsRes.data.data.main_costumes.length);
        console.log('   - 伏笔:', episodeAssetsRes.data.data.cliffhanger);

        // ==================== 测试镜头级资产选择 ====================
        logSection('🎥 测试6：镜头级资产选择API');
        
        log('6.1 设置镜头角色...', 'yellow');
        await axios.post(`${BASE_URL}/api/asset-management/scenes/${testSceneId}/character`, {
            characterId: testCharacterId
        });
        log('✅ 镜头角色设置成功', 'green');

        log('6.2 设置镜头服装...', 'yellow');
        await axios.post(`${BASE_URL}/api/asset-management/scenes/${testSceneId}/costume`, {
            costumeId: testCostumeId
        });
        log('✅ 镜头服装设置成功', 'green');

        log('6.3 设置镜头场景...', 'yellow');
        await axios.post(`${BASE_URL}/api/asset-management/scenes/${testSceneId}/location`, {
            sceneAssetId: testSceneAssetId
        });
        log('✅ 镜头场景设置成功', 'green');

        log('6.4 设置镜头文本...', 'yellow');
        await axios.post(`${BASE_URL}/api/asset-management/scenes/${testSceneId}/text`, {
            originalText: '李云天站在山脚下，仰望云霄峰。',
            dialogueText: '这就是传说中的云霄峰吗？好壮观！'
        });
        log('✅ 镜头文本设置成功', 'green');

        log('6.5 设置镜头提示词...', 'yellow');
        await axios.post(`${BASE_URL}/api/asset-management/scenes/${testSceneId}/prompts`, {
            emotionPrompt: 'excited, amazed, hopeful',
            visualPrompt: 'wide shot, mountain in background, character small in foreground'
        });
        log('✅ 镜头提示词设置成功', 'green');

        log('6.6 设置角色动作...', 'yellow');
        await axios.post(`${BASE_URL}/api/asset-management/scenes/${testSceneId}/action`, {
            expression: 'amazed',
            action: 'looking up'
        });
        log('✅ 角色动作设置成功', 'green');

        log('6.7 设置场景细节...', 'yellow');
        await axios.post(`${BASE_URL}/api/asset-management/scenes/${testSceneId}/details`, {
            sceneObjects: ['mountain peak', 'clouds', 'stone steps'],
            lightingStyle: 'morning light, soft and warm'
        });
        log('✅ 场景细节设置成功', 'green');

        log('6.8 获取镜头资产配置...', 'yellow');
        const sceneConfigRes = await axios.get(`${BASE_URL}/api/asset-management/scenes/${testSceneId}/asset-config`);
        log(`✅ 获取成功:`, 'green');
        console.log('   - 角色ID:', sceneConfigRes.data.data.characterId);
        console.log('   - 服装ID:', sceneConfigRes.data.data.costumeId);
        console.log('   - 场景ID:', sceneConfigRes.data.data.sceneId);
        console.log('   - 表情:', sceneConfigRes.data.data.expression);
        console.log('   - 动作:', sceneConfigRes.data.data.action);
        console.log('   - 情感提示词:', sceneConfigRes.data.data.emotionPrompt);

        // ==================== 测试总结 ====================
        logSection('✅ 测试完成总结');
        
        log('所有测试通过！系统功能正常：', 'green');
        console.log('\n📊 测试统计：');
        console.log('  ✅ 服装管理API - 3个端点测试通过');
        console.log('  ✅ 角色肖像API - 3个端点测试通过');
        console.log('  ✅ 语音样例API - 3个端点测试通过');
        console.log('  ✅ 场景参考图API - 3个端点测试通过');
        console.log('  ✅ 剧集级资产选择API - 5个端点测试通过');
        console.log('  ✅ 镜头级资产选择API - 8个端点测试通过');
        console.log('\n  📈 总计: 25个API端点全部测试通过！');

        console.log('\n🌐 前端页面访问地址：');
        console.log(`  📚 第一步-小说分析: http://localhost:3002/project-novel-analysis.html?novelId=${testNovelId}`);
        console.log(`  📦 第二步-素材提取: http://localhost:3002/project-asset-extraction.html?novelId=${testNovelId}`);
        console.log(`  🎬 第三步-剧集拆解: http://localhost:3002/project-episode-breakdown.html?novelId=${testNovelId}`);

    } catch (error) {
        log('\n❌ 测试失败:', 'red');
        if (error.response) {
            console.error('响应错误:', error.response.status);
            console.error('错误信息:', error.response.data);
        } else if (error.request) {
            console.error('请求错误:', error.message);
        } else {
            console.error('错误:', error.message);
        }
        process.exit(1);
    }
}

// 运行测试
log('🚀 开始测试小说生成动画系统重构功能...', 'blue');
test();
