#!/usr/bin/env node

const http = require('http');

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

async function test() {
  try {
    // 测试创建资产
    console.log('测试创建资产...\n');
    const response = await makeRequest('POST', '/api/assets', {
      novelId: '1766832545508',
      type: 'character',
      category: 'character',
      name: '测试角色',
      description: '测试描述',
      appearance_prompt: '测试外貌提示词',
      voice_prompt: '测试音色提示词',
      personality_prompt: '测试性格提示词'
    });

    console.log('状态码:', response.status);
    console.log('响应内容:', JSON.stringify(response.data, null, 2));
  } catch (error) {
    console.error('错误:', error);
  }
}

test();
