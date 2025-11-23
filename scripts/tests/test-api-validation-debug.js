#!/usr/bin/env node

/**
 * API 验证功能调试脚本
 * 用于调试 /api/validate-config 端点的问题
 */

const http = require('http');

// 测试用例 - 使用用户提供的配置
const testCases = [
    {
        name: '阿里云通义千问测试',
        data: {
            endpoint: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
            apiKey: 'sk-xxxxxxxxxxxxxxxxxxxxxxxx', // 请替换为实际的API Key
            modelType: '通义千问'
        },
        expectSuccess: false // 由于使用的是无效的测试key，预期会失败
    },
    {
        name: 'HTTP连接测试',
        data: {
            endpoint: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
            apiKey: 'sk-xxxxxxxxxxxxxxxxxxxxxxxx',
            modelType: '未知模型'
        },
        expectSuccess: false
    }
];

// 执行测试
async function runTests() {
    console.log('\n╔════════════════════════════════════════════════════════╗');
    console.log('║     API 验证功能调试                                    ║');
    console.log('╚════════════════════════════════════════════════════════╝\n');

    for (let i = 0; i < testCases.length; i++) {
        const testCase = testCases[i];
        console.log(`\n📝 测试 ${i + 1}: ${testCase.name}`);
        console.log('━'.repeat(60));
        
        try {
            const result = await validateConfig(testCase.data);
            
            console.log(`状态: ${result.success ? '✅ 成功' : '❌ 失败'}`);
            console.log(`消息: ${result.message}`);
            
            if (result.success === testCase.expectSuccess) {
                console.log('📊 测试结果: ✅ 符合预期');
            } else {
                console.log('📊 测试结果: ⚠️ 与预期不符');
                console.log(`   预期: ${testCase.expectSuccess ? '成功' : '失败'}`);
                console.log(`   实际: ${result.success ? '成功' : '失败'}`);
            }
            
            // 显示详细响应信息
            if (result.details) {
                console.log(`详细信息: ${JSON.stringify(result.details, null, 2)}`);
            }
        } catch (error) {
            console.log(`❌ 测试异常: ${error.message}`);
            console.log(`堆栈信息: ${error.stack}`);
        }
    }
    
    console.log('\n╔════════════════════════════════════════════════════════╗');
    console.log('║     调试完成                                            ║');
    console.log('╚════════════════════════════════════════════════════════╝\n');
    
    console.log('\n💡 使用说明:');
    console.log('1. 请将测试用例中的 apiKey 替换为您的实际API Key');
    console.log('2. 确保您的API Key在对应的服务商平台上是有效的');
    console.log('3. 检查网络连接是否正常');
    console.log('4. 检查防火墙设置是否阻止了对外连接');
}

// 调用验证API
function validateConfig(data) {
    return new Promise((resolve, reject) => {
        const postData = JSON.stringify(data);
        
        const options = {
            hostname: 'localhost',
            port: 3002,
            path: '/api/validate-config',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(postData)
            }
        };
        
        console.log(`发送请求到: http://${options.hostname}:${options.port}${options.path}`);
        console.log(`请求数据: ${postData}`);
        
        const req = http.request(options, (res) => {
            let body = '';
            
            res.on('data', (chunk) => {
                body += chunk;
            });
            
            res.on('end', () => {
                console.log(`响应状态码: ${res.statusCode}`);
                console.log(`响应头: ${JSON.stringify(res.headers)}`);
                console.log(`响应体: ${body}`);
                
                try {
                    const result = JSON.parse(body);
                    resolve(result);
                } catch (e) {
                    reject(new Error('响应不是有效的JSON: ' + body));
                }
            });
        });
        
        req.on('error', (error) => {
            console.log(`请求错误: ${error.message}`);
            reject(error);
        });
        
        req.write(postData);
        req.end();
    });
}

// 运行测试
runTests();