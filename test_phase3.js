/**
 * 第三步API测试脚本
 */

const http = require('http');

const API_HOST = 'localhost';
const API_PORT = 3002;

function makeRequest(method, path, data = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: API_HOST,
      port: API_PORT,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve({
            status: res.statusCode,
            body: JSON.parse(body)
          });
        } catch (e) {
          resolve({
            status: res.statusCode,
            body: body
          });
        }
      });
    });

    req.on('error', reject);

    if (data) {
      req.write(JSON.stringify(data));
    }

    req.end();
  });
}

async function test() {
  console.log('🧪 开始测试第三步API...\n');

  try {
    // 测试1: 获取脚本分镜头（应该返回null）
    console.log('1️⃣ 测试获取不存在的脚本分镜头');
    let res = await makeRequest('GET', '/api/novels/test-novel-1/script-storyboard');
    console.log(`状态码: ${res.status}`);
    console.log(`结果:`, JSON.stringify(res.body, null, 2));
    console.log('');

    // 测试2: 创建脚本分镜头
    console.log('2️⃣ 测试创建脚本分镜头');
    res = await makeRequest('POST', '/api/novels/test-novel-1/script-storyboard');
    console.log(`状态码: ${res.status}`);
    if (res.status === 200 || res.status === 201) {
      console.log('✓ 脚本分镜头创建成功');
    } else {
      console.log('✗ 创建失败:', res.body.message || res.body);
    }
    console.log('');

    // 测试3: 再次获取脚本分镜头
    console.log('3️⃣ 测试再次获取脚本分镜头');
    res = await makeRequest('GET', '/api/novels/test-novel-1/script-storyboard');
    console.log(`状态码: ${res.status}`);
    if (res.body.data) {
      console.log('✓ 脚本分镜头获取成功');
      console.log('  ID:', res.body.data.id);
      console.log('  状态:', res.body.data.status);
    }
    console.log('');

    // 测试4: 更新脚本内容
    console.log('4️⃣ 测试更新脚本内容');
    const scriptData = {
      script_content: {
        outline: '这是一个测试脚本大纲',
        content: '详细的脚本内容...',
        notes: '一些注释'
      },
      episode_summaries: [{ episode: 1, summary: '第一集摘要' }],
      dialogue_requirements: { character1: '说话方式1' }
    };
    res = await makeRequest('PUT', '/api/novels/test-novel-1/script-storyboard/script', scriptData);
    console.log(`状态码: ${res.status}`);
    if (res.status === 200) {
      console.log('✓ 脚本内容更新成功');
    } else {
      console.log('✗ 更新失败:', res.body.message || res.body);
    }
    console.log('');

    // 测试5: 更新分镜头数据
    console.log('5️⃣ 测试更新分镜头数据');
    const storyboardData = {
      storyboard_data: {
        sceneCount: 3,
        scenes: [
          { sceneId: 1, description: '开场场景', duration: 5 },
          { sceneId: 2, description: '中间场景', duration: 8 },
          { sceneId: 3, description: '结尾场景', duration: 4 }
        ]
      },
      scene_breakdown: [{ description: '场景分解信息' }]
    };
    res = await makeRequest('PUT', '/api/novels/test-novel-1/script-storyboard/storyboard', storyboardData);
    console.log(`状态码: ${res.status}`);
    if (res.status === 200) {
      console.log('✓ 分镜头数据更新成功');
    } else {
      console.log('✗ 更新失败:', res.body.message || res.body);
    }
    console.log('');

    // 测试6: 验证第三步输出
    console.log('6️⃣ 测试验证第三步输出');
    res = await makeRequest('POST', '/api/novels/test-novel-1/script-storyboard/validate');
    console.log(`状态码: ${res.status}`);
    if (res.body.data) {
      console.log('✓ 验证成功');
      console.log('  验证结果:', res.body.data.isValid ? '✓ 有效' : '✗ 无效');
      console.log('  完成状态:', res.body.data.completed);
      if (res.body.data.issues.length > 0) {
        console.log('  问题列表:');
        res.body.data.issues.forEach(issue => console.log('    -', issue));
      }
    }
    console.log('');

    // 测试7: 获取Phase4资产包
    console.log('7️⃣ 测试生成Phase4资产包');
    res = await makeRequest('POST', '/api/novels/test-novel-1/script-storyboard/generate-phase4-assets');
    console.log(`状态码: ${res.status}`);
    if (res.body.data) {
      console.log('✓ Phase4资产包生成成功');
      console.log('  元数据:');
      console.log('    sourcePhase:', res.body.data.metadata.sourcePhase);
      console.log('    targetPhase:', res.body.data.metadata.targetPhase);
      console.log('  包含内容:');
      console.log('    - 脚本内容');
      console.log('    - 分镜头数据');
      console.log('    - 视觉参考');
      console.log('    - 对话要求');
    } else {
      console.log('✗ 生成失败:', res.body.message || res.body);
    }
    console.log('');

    console.log('✅ 所有测试完成！');

  } catch (error) {
    console.error('❌ 测试出错:', error.message);
  }
}

test();
