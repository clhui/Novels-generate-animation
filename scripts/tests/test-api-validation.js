#!/usr/bin/env node

/**
 * API 验证功能快速测试脚本
 * 用于测试 /api/validate-config 端点
 */

const http = require('http');

// 测试用例
const testCases = [
    {
        name: '❌ 缺少API Key',
        data: {
            endpoint: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
            apiKey: '',
            modelType: '通义千问'
        },
        expectSuccess: false
    },
    {
        name: '❌ 缺少端点',
        data: {
            endpoint: '',
            apiKey: 'sk-xxxxx',
            modelType: '通义千问'
        },
        expectSuccess: false
    },
    {
        name: '❌ 无效的API Key (阿里云)',
        data: {
            endpoint: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
            apiKey: 'sk-invalid-key-12345',
            modelType: '通义千问'
        },
        expectSuccess: false
    },
    {
        name: '❌ 错误的端点URL',
        data: {
            endpoint: 'https://invalid-api-endpoint-12345.com/api',
            apiKey: 'sk-xxxxx',
            modelType: '通义千问'
        },
        expectSuccess: false
    },
    {
        name: '✅ ComfyUI本地端点 (应该超时或连接失败)',
        data: {
            endpoint: 'http://localhost:8188/prompt',
            apiKey: 'not-required',
            modelType: 'ComfyUI'
        },
        expectSuccess: false // 因为本地没有运行ComfyUI
    }
];

// 执行测试
async function runTests() {
    console.log('\n╔════════════════════════════════════════════════════════╗');
    console.log('║     API 验证功能测试                                    ║');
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
        } catch (error) {
            console.log(`❌ 测试异常: ${error.message}`);
        }
    }
    
    console.log('\n╔════════════════════════════════════════════════════════╗');
    console.log('║     测试完成                                            ║');
    console.log('╚════════════════════════════════════════════════════════╝\n');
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
        
        const req = http.request(options, (res) => {
            let body = '';
            
            res.on('data', (chunk) => {
                body += chunk;
            });
            
            res.on('end', () => {
                try {
                    const result = JSON.parse(body);
                    resolve(result);
                } catch (e) {
                    reject(new Error('响应不是有效的JSON: ' + body));
                }
            });
        });
        
        req.on('error', (error) => {
            reject(error);
        });
        
        req.write(postData);
        req.end();
    });
}

// 运行测试
runTests();
