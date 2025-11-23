#!/usr/bin/env node

/**
 * 详细调试API验证功能
 * 用于检查API验证过程中的具体问题
 */

const axios = require('axios');

// 测试阿里云API验证逻辑
async function testAlibabaAPI() {
    console.log('\n=== 阿里云API验证测试 ===');
    
    const endpoint = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation';
    const apiKey = 'sk-xxxxxxxxxxxxxxxxxxxxxxxx'; // 测试用的无效key
    
    try {
        console.log('发送请求到阿里云API...');
        const response = await axios.post(endpoint, {
            model: 'qwen-plus',
            messages: [
                {
                    role: 'user',
                    content: '简单测试'
                }
            ]
        }, {
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            timeout: 10000
        });
        
        console.log('响应状态:', response.status);
        console.log('响应数据:', JSON.stringify(response.data, null, 2));
        
        if (response.data?.output?.text || response.data?.output?.finish_reason) {
            console.log('✅ 验证成功');
            return true;
        } else {
            console.log('❌ 响应格式不符合预期');
            return false;
        }
    } catch (error) {
        console.log('请求失败:');
        console.log('  错误类型:', error.constructor.name);
        console.log('  错误消息:', error.message);
        
        if (error.response) {
            console.log('  响应状态:', error.response.status);
            console.log('  响应头:', JSON.stringify(error.response.headers, null, 2));
            console.log('  响应数据:', JSON.stringify(error.response.data, null, 2));
        }
        
        if (error.code) {
            console.log('  错误代码:', error.code);
        }
        
        return false;
    }
}

// 测试HTTP连接
async function testHttpConnection() {
    console.log('\n=== HTTP连接测试 ===');
    
    const endpoint = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation';
    
    try {
        console.log('发送HEAD请求...');
        const response = await axios.head(endpoint, { timeout: 5000 });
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
    console.log('开始API验证功能详细调试...\n');
    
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
    console.log('5. 检查API服务商的文档确认请求格式');
}

// 执行测试
runAllTests();