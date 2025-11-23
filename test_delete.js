const http = require('http');

function makeRequest(path, method = 'GET') {
  return new Promise((resolve, reject) => {
    const opts = { hostname: '127.0.0.1', port: 3002, path, method };
    const req = http.request(opts, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          resolve({ raw: data });
        }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

async function test() {
  // 1. 获取所有工作流
  console.log('=== 获取所有工作流 ===');
  const allWfs = await makeRequest('/api/workflows-all');
  const customWfs = allWfs.workflows.filter(w => w.type === 'custom');
  console.log(`总数: ${allWfs.workflows.length}, 自定义: ${customWfs.length}`);
  
  if (customWfs.length > 0) {
    const testWf = customWfs[0];
    console.log(`\n选择工作流进行删除: ${testWf.id} - ${testWf.name}`);
    
    // 2. 删除工作流
    console.log('\n=== 删除工作流 ===');
    const deleteResult = await makeRequest(`/api/workflows/${testWf.id}`, 'DELETE');
    console.log('删除结果:', deleteResult);
    
    // 3. 等待后重新查询
    await new Promise(r => setTimeout(r, 1000));
    
    console.log('\n=== 删除后再次查询 ===');
    const afterWfs = await makeRequest('/api/workflows-all');
    const afterCustomWfs = afterWfs.workflows.filter(w => w.type === 'custom');
    console.log(`总数: ${afterWfs.workflows.length}, 自定义: ${afterCustomWfs.length}`);
    
    const stillExists = afterCustomWfs.some(w => w.id === testWf.id);
    console.log(`\n工作流是否还存在: ${stillExists ? '❌ YES (BUG!)' : '✅ NO (OK!)'}`);
  }
}

test().catch(console.error);

