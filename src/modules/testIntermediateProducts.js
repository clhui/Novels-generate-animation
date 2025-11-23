const IntermediateProductManager = require('./intermediateProductManager');

async function testIntermediateProducts() {
  const manager = new IntermediateProductManager();
  
  try {
    // 测试保存中间产物
    console.log('测试保存中间产物...');
    const novelId = 'novel123';
    const episodeId = 'episode456';
    const sceneId = 'scene789';
    
    // 保存不同类型中间产物
    const product1 = await manager.saveIntermediateProduct(
      novelId, 
      null, 
      null, 
      'novel_analysis', 
      '小说分析结果', 
      '小说内容分析的中间结果', 
      { wordCount: 1000, chapters: 10 }, 
      null, 
      'json'
    );
    console.log('保存的小说分析产物:', product1.name);
    
    const product2 = await manager.saveIntermediateProduct(
      novelId, 
      episodeId, 
      null, 
      'episode_split', 
      '剧集分割结果', 
      '小说分割为剧集的结果', 
      { episodeCount: 5, episodes: ['ep1', 'ep2', 'ep3', 'ep4', 'ep5'] }, 
      null, 
      'json'
    );
    console.log('保存的剧集分割产物:', product2.name);
    
    const product3 = await manager.saveIntermediateProduct(
      novelId, 
      episodeId, 
      sceneId, 
      'concept_image', 
      '概念图', 
      '根据提示词生成的概念图', 
      { prompt: '一个美丽的场景' }, 
      '/generated/images/concept_123456.png', 
      'image'
    );
    console.log('保存的概念图产物:', product3.name);
    
    // 测试获取中间产物
    console.log('\n测试获取中间产物...');
    const allProducts = await manager.getIntermediateProducts(novelId);
    console.log('获取到的中间产物数量:', allProducts.length);
    
    const novelAnalysisProducts = await manager.getIntermediateProducts(novelId, 'novel_analysis');
    console.log('小说分析类产物数量:', novelAnalysisProducts.length);
    
    const episodeProducts = await manager.getIntermediateProductsByEpisode(episodeId);
    console.log('指定剧集的产物数量:', episodeProducts.length);
    
    const sceneProducts = await manager.getIntermediateProductsByScene(sceneId);
    console.log('指定分镜头的产物数量:', sceneProducts.length);
    
    const typeProducts = await manager.getIntermediateProductsByType('concept_image');
    console.log('概念图类产物数量:', typeProducts.length);
    
    // 测试根据ID获取中间产物
    console.log('\n测试根据ID获取中间产物...');
    const productById = await manager.getIntermediateProductById(product1._id);
    console.log('根据ID获取的产物:', productById.name);
    
    console.log('\n所有测试完成！');
  } catch (error) {
    console.error('测试过程中出现错误:', error);
  }
}

// 运行测试
testIntermediateProducts();