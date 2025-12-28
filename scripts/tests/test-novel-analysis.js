/**
 * 测试小说分析API
 */

const axios = require('axios');

async function testAnalysisAPI() {
  try {
    console.log('📝 开始测试小说分析API...\n');

    // 1. 创建测试项目
    console.log('步骤1: 创建测试项目...');
    const createResponse = await axios.post('http://localhost:3002/api/novels', {
      title: '测试小说 - 小狐狸的冒险',
      content: `在一个宁静的森林里，住着一只名叫小红的狐狸。她有着一身火红的毛发和一双明亮的眼睛。

小红是个好奇心很强的小狐狸，她总是想探索森林外面的世界。

有一天，小红遇到了一只受伤的小鸟，名叫小蓝。小蓝告诉小红，森林外面有一个神奇的花园，那里开满了各种颜色的花。

小红决定帮助小蓝，她们一起踏上了寻找花园的旅程。在路上，她们遇到了很多困难，但都克服了。

最后，她们终于找到了那个神奇的花园。小红意识到，最美的风景不在远方，而在于旅途中的友谊和勇气。`
    });

    const projectId = createResponse.data._id;
    console.log(`✅ 项目创建成功，ID: ${projectId}\n`);

    // 2. 执行小说分析（不使用特定API，使用默认配置）
    console.log('步骤2: 执行AI分析（使用默认配置）...');
    console.log('⚠️  注意：此步骤需要配置可用的text2text API（如通义千问）');
    console.log('⚠️  如果没有配置API，将会失败。请先在API配置页面添加text2text类型的配置。\n');

    try {
      const analyzeResponse = await axios.post(`http://localhost:3002/api/novels/${projectId}/analyze`, {
        // apiId: '可以指定具体的API配置ID'
      });

      console.log('✅ 分析完成！\n');
      console.log('📊 分析结果：');
      console.log(JSON.stringify(analyzeResponse.data, null, 2));

    } catch (analyzeError) {
      if (analyzeError.response) {
        console.log('❌ 分析失败：');
        console.log('   状态码:', analyzeError.response.status);
        console.log('   错误信息:', analyzeError.response.data.message);
        console.log('\n💡 提示：请确保已配置text2text类型的API（如通义千问、GPT等）');
      } else {
        console.log('❌ 请求失败:', analyzeError.message);
      }
    }

    // 3. 获取分析结果
    console.log('\n步骤3: 获取分析结果...');
    const getAnalysisResponse = await axios.get(`http://localhost:3002/api/novels/${projectId}/analysis`);
    console.log('分析数据：');
    console.log(JSON.stringify(getAnalysisResponse.data, null, 2));

    // 4. 获取项目详情
    console.log('\n步骤4: 获取项目详情...');
    const projectResponse = await axios.get(`http://localhost:3002/api/novels/${projectId}`);
    console.log('项目状态:', projectResponse.data.status);
    console.log('当前步骤:', projectResponse.data.currentStep);

    console.log('\n✅ 测试完成！');
    console.log('\n📝 下一步：');
    console.log('1. 在浏览器访问: http://localhost:3002/projects.html');
    console.log('2. 点击刚创建的项目进入分析页面');
    console.log('3. 在分析页面点击"开始分析"按钮测试AI分析功能');

  } catch (error) {
    console.error('❌ 测试失败:', error.message);
    if (error.response) {
      console.error('响应数据:', error.response.data);
    }
  } finally {
    process.exit(0);
  }
}

// 运行测试
testAnalysisAPI();
