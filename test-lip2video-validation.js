const axios = require('axios');

async function testLip2VideoValidation() {
  console.log('🧪 测试 lip2video 验证...\n');
  
  try {
    const response = await axios.post('http://127.0.0.1:3002/api/validate-config', {
      endpoint: '',  // 空 endpoint
      apiKey: '',    // 空 apiKey
      modelType: 'ComfyUI',
      modelName: '',
      apiType: 'lip2video',
      workflowTemplate: 'mjfmdpb9pm28ppx3quo'
    });
    
    console.log('✅ 请求成功！');
    console.log('响应状态:', response.status);
    console.log('响应数据:', JSON.stringify(response.data, null, 2));
    
  } catch (error) {
    if (error.response) {
      console.log('❌ 请求失败');
      console.log('状态码:', error.response.status);
      console.log('错误信息:', error.response.data?.message || error.response.data);
      console.log('完整响应:', JSON.stringify(error.response.data, null, 2));
    } else {
      console.log('❌ 网络错误:', error.message);
    }
  }
}

testLip2VideoValidation();
