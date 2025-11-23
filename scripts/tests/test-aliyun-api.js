#!/usr/bin/env node

/**
 * 阿里云API测试脚本
 * 用于测试阿里云DashScope API的正确调用方式
 */

const axios = require('axios');

// 测试阿里云API的不同调用方式
async function testAlibabaAPI() {
    console.log('\n=== 阿里云API测试 ===');
    
    const endpoint = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation';
    // 请在这里替换为您的实际API Key
    const apiKey = 'sk-xxxxxxxxxxxxxxxxxxxxxxxx';
    
    // 测试方式1: 使用qwen-turbo模型和messages参数
    try {
        console.log('\n--- 测试方式1: 使用qwen-turbo模型和messages参数 ---');
        const response1 = await axios.post(endpoint, {
            model: 'qwen-turbo',
            input: {
                messages: [
                    {
                        role: 'user',
                        content: '你好'
                    }
                ]
            },
            parameters: {
                seed: 12345,
                max_tokens: 8000
            }
        }, {
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            timeout: 15000
        });
        
        console.log('✅ 方式1成功');
        console.log('响应数据:', JSON.stringify(response1.data, null, 2));
        return true;
    } catch (error) {
        console.log('❌ 方式1失败:', error.message);
        if (error.response) {
            console.log('  响应状态:', error.response.status);
            console.log('  响应数据:', JSON.stringify(error.response.data, null, 2));
        }
    }
    
    // 测试方式2: 使用qwen-plus模型和prompt参数
    try {
        console.log('\n--- 测试方式2: 使用qwen-plus模型和prompt参数 ---');
        const response2 = await axios.post(endpoint, {
            model: 'qwen-plus',
            input: {
                prompt: '你好'
            },
            parameters: {
                seed: 12345,
                max_tokens: 8000
            }
        }, {
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            timeout: 15000
        });
        
        console.log('✅ 方式2成功');
        console.log('响应数据:', JSON.stringify(response2.data, null, 2));
        return true;
    } catch (error) {
        console.log('❌ 方式2失败:', error.message);
        if (error.response) {
            console.log('  响应状态:', error.response.status);
            console.log('  响应数据:', JSON.stringify(error.response.data, null, 2));
        }
    }
    
    // 测试方式3: 最简参数测试
    try {
        console.log('\n--- 测试方式3: 最简参数测试 ---');
        const response3 = await axios.post(endpoint, {
            model: 'qwen-turbo',
            input: {
                messages: [
                    {
                        role: 'user',
                        content: 'test'
                    }
                ]
            }
        }, {
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            timeout: 10000
        });
        
        console.log('✅ 方式3成功');
        console.log('响应数据:', JSON.stringify(response3.data, null, 2));
        return true;
    } catch (error) {
        console.log('❌ 方式3失败:', error.message);
        if (error.response) {
            console.log('  响应状态:', error.response.status);
            console.log('  响应数据:', JSON.stringify(error.response.data, null, 2));
        }
    }
    
    return false;
}

// 测试HTTP连接
async function testHttpConnection() {
    console.log('\n=== HTTP连接测试 ===');
    
    const endpoint = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation';
    const apiKey = 'sk-xxxxxxxxxxxxxxxxxxxxxxxx';
    
    try {
        console.log('发送HEAD请求...');
        const response = await axios.head(endpoint, {
            headers: {
                'Authorization': `Bearer ${apiKey}`
            },
            timeout: 5000
        });
        console.log('响应状态:', response.status);
        console.log('✅ HTTP连接成功');
        return true;
    } catch (error) {
        console.log('请求失败:');
        console.log('  错误类型:', error.constructor.name);
        console.log('  错误消息:', error.message);
        
        if (error.response) {
            console.log('  响应状态:', error.response.status);
            console.log('  响应头:', JSON.stringify(error.response.headers, null, 2));
        }
        
        if (error.code) {
            console.log('  错误代码:', error.code);
        }
        
        return false;
    }
}

// 运行所有测试
async function runAllTests() {
    console.log('开始阿里云API详细调试...\n');
    
    try {
        await testAlibabaAPI();
        await testHttpConnection();
    } catch (error) {
        console.error('测试过程中发生错误:', error);
    }
    
    console.log('\n=== 调试完成 ===');
    console.log('\n💡 建议检查事项:');
    console.log('1. 确保您使用的是有效的API Key');
    console.log('2. 检查网络连接是否正常');
    console.log('3. 检查防火墙设置是否阻止了对外连接');
    console.log('4. 确认API端点URL是否正确');
    console.log('5. 检查是否需要为特定模型申请权限');
    console.log('6. 查看阿里云DashScope文档确认请求格式');
}

// 执行测试
runAllTests();