const NovelContentManager = require('./novelContentManager');

async function testNovelManager() {
  const manager = new NovelContentManager();
  
  try {
    // 测试创建小说
    console.log('测试创建小说...');
    const novel = await manager.createNovel(
      '测试小说', 
      '这是小说的内容。这是一个测试小说的内容段落。'
    );
    console.log('创建的小说:', novel);
    
    // 测试获取小说
    console.log('\n测试获取小说...');
    const retrievedNovel = await manager.getNovel(novel.id);
    console.log('获取的小说:', retrievedNovel);
    
    // 测试更新小说
    console.log('\n测试更新小说...');
    const updatedNovel = await manager.updateNovel(
      novel.id, 
      '这是更新后的小说内容。这是一个测试小说的内容段落。增加了更多细节。'
    );
    console.log('更新后的小说:', updatedNovel);
    
    // 测试获取版本
    console.log('\n测试获取版本...');
    const versions = await manager.getVersions(novel.id);
    console.log('小说版本:', versions);
    
    // 测试AI润色功能
    console.log('\n测试AI润色功能...');
    const polishedContent = await manager.polishContent('  这是   需要润色的  内容。  ');
    console.log('润色后的内容:', polishedContent);
    
    // 测试AI建议功能
    console.log('\n测试AI建议功能...');
    const suggestions = await manager.getSuggestions('这是需要建议的内容。');
    console.log('AI建议:', suggestions);
    
    console.log('\n所有测试完成！');
  } catch (error) {
    console.error('测试过程中出现错误:', error);
  }
}

// 运行测试
testNovelManager();