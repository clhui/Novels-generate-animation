const NovelContentManager = require('./novelContentManager');
const AssetManager = require('./assetManager');
const EpisodeManager = require('./episodeManager');
const SceneManager = require('./sceneManager');

async function runIntegrationTest() {
  console.log('开始集成测试...\n');
  
  try {
    // 初始化各个管理器
    const novelManager = new NovelContentManager();
    const assetManager = new AssetManager();
    const episodeManager = new EpisodeManager();
    const sceneManager = new SceneManager();
    
    // 1. 创建小说
    console.log('1. 创建小说...');
    const novel = await novelManager.createNovel(
      '测试小说', 
      '这是一个测试小说的内容。故事发生在一个小村庄里，主角小明在村后的龙王庙门口遇到了神秘人物。这个场景充满了神秘和悲伤的氛围。小明穿着一件秋天的上衣，神情恍惚。'
    );
    console.log('创建的小说:', novel.title, '\n');
    
    // 2. 提取素材
    console.log('2. 提取素材...');
    const assets = await assetManager.extractAssets(novel.content);
    console.log('提取的素材:', assets, '\n');
    
    // 3. 创建素材分类
    console.log('3. 创建素材分类...');
    const characterCategory = await assetManager.createCategory('角色');
    const sceneCategory = await assetManager.createCategory('场景');
    const musicCategory = await assetManager.createCategory('音乐');
    console.log('创建的分类:', characterCategory.name, ',', sceneCategory.name, ',', musicCategory.name, '\n');
    
    // 4. 分割剧集
    console.log('4. 分割剧集...');
    const episodesData = await episodeManager.splitEpisodes(novel.content, 2);
    console.log('分割的剧集数量:', episodesData.length, '\n');
    
    // 5. 创建剧集
    console.log('5. 创建剧集...');
    const episode1 = await episodeManager.createEpisode(
      novel.id, 
      episodesData[0].title, 
      episodesData[0].content, 
      1
    );
    console.log('创建的剧集:', episode1.title, '\n');
    
    // 6. 提取分镜头
    console.log('6. 提取分镜头...');
    const scenesData = await sceneManager.extractScenes(episode1.content);
    console.log('提取的分镜头数量:', scenesData.length, '\n');
    
    // 7. 创建分镜头
    console.log('7. 创建分镜头...');
    const scene1 = await sceneManager.createScene(
      episode1.id, 
      scenesData[0]
    );
    console.log('创建的分镜头:', scene1.title, '\n');
    
    // 8. 生成提示词
    console.log('8. 生成分镜头提示词...');
    const prompt = await sceneManager.generateScenePrompt(scene1);
    console.log('生成的提示词:', prompt, '\n');
    
    // 9. 生成第一帧提示词
    console.log('9. 生成第一帧提示词...');
    const firstFramePrompt = await sceneManager.generateFirstFramePrompt(scene1);
    console.log('生成的第一帧提示词:', firstFramePrompt, '\n');
    
    // 10. 生成概念图
    console.log('10. 生成概念图...');
    const conceptImage = await sceneManager.generateConceptImage(firstFramePrompt);
    console.log('生成的概念图路径:', conceptImage, '\n');
    
    // 11. 匹配素材
    console.log('11. 匹配素材...');
    const matchedAssets = await sceneManager.matchAssets(scene1.id);
    console.log('匹配的素材:', matchedAssets, '\n');
    
    // 12. 获取剧集列表
    console.log('12. 获取剧集列表...');
    const episodes = await episodeManager.getEpisodes(novel.id);
    console.log('剧集数量:', episodes.length, '\n');
    
    // 13. 获取分镜头列表
    console.log('13. 获取分镜头列表...');
    const scenes = await sceneManager.getScenes(episode1.id);
    console.log('分镜头数量:', scenes.length, '\n');
    
    console.log('所有集成测试完成！');
  } catch (error) {
    console.error('集成测试过程中出现错误:', error);
  }
}

// 运行集成测试
runIntegrationTest();