const http = require('http');

const body = {
  novelId: '1766832545508',
  type: 'character',
  category: 'character',
  name: '测试角色3',
  description: '测试描述',
  appearance_prompt: '这是外貌提示词',
  voice_prompt: '这是音色提示词',
  personality_prompt: '这是性格提示词'
};

console.log('发送的数据:');
console.log(JSON.stringify(body, null, 2));

const options = {
  hostname: 'localhost',
  port: 3002,
  path: '/api/assets',
  method: 'POST',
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
    const response = JSON.parse(data);
    console.log('\n返回的提示词字段:');
    console.log('appearance_prompt:', response.asset.appearance_prompt);
    console.log('voice_prompt:', response.asset.voice_prompt);
    console.log('personality_prompt:', response.asset.personality_prompt);
  });
});

req.write(JSON.stringify(body));
req.end();
