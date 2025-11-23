/**
 * 测试 /api/novels/polish 接口
 * 验证是否真正调用配置的AI模型API
 */

const http = require('http');

function testPolishAPI(apiId = null) {
    const testContent = '这是一个测试文本，用来验证AI润色功能是否正常工作。';
    
    const requestBody = JSON.stringify({
        content: testContent,
        requirement: '增强文语的认真感和专业性',
        temperature: 0.7,
        apiId: apiId // 如果提供了apiId，将使用该特定的API配置
    });
    
    const options = {
        hostname: 'localhost',
        port: 3002,
        path: '/api/novels/polish',
        method: 'POST',
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Length': Buffer.byteLength(requestBody)
        }
    };
    
    const startTime = Date.now();
    
    const req = http.request(options, (res) => {
        let data = '';
        
        res.on('data', (chunk) => {
            data += chunk;
        });
        
        res.on('end', () => {
            const duration = Date.now() - startTime;
            const responseData = JSON.parse(data);
            
            console.log('\n========== API 响应 ==========');
            console.log(`状态码: ${res.statusCode}`);
            console.log(`耗时: ${duration}ms`);
            console.log(`\n原始文本:\n${testContent}`);
            console.log(`\n润色结果:\n${responseData.polishedContent}`);
            
            if (responseData.message) {
                console.log(`\n错误信息: ${responseData.message}`);
            }
            
            console.log('\n========== 分析 ==========');
            if (responseData.polishedContent === testContent.replace(/\s+/g, ' ').trim()) {
                console.log('❌ 这是简单的文本规范化（模拟结果），并未真正调用AI模型API');
                console.log('   结果只是删除了多余的空白字符');
            } else {
                console.log('✅ 这看起来像是真实的AI处理结果！');
                console.log('   结果与原文不同，说明可能调用了AI模型API');
            }
        });
    });
    
    req.on('error', (error) => {
        console.error('请求失败:', error);
    });
    
    console.log('📡 发送请求...');
    console.log(`目标URL: http://localhost:3002/api/novels/polish`);
    console.log(`API ID: ${apiId || '(自动选择)'}`);
    console.log(`请求内容: ${testContent}`);
    
    req.write(requestBody);
    req.end();
}

// 首先获取所有可用的polish配置
const getConfigsOptions = {
    hostname: 'localhost',
    port: 3002,
    path: '/api/configs?apiType=polish',
    method: 'GET',
    headers: {
        'Content-Type': 'application/json'
    }
};

const configReq = http.request(getConfigsOptions, (res) => {
    let data = '';
    
    res.on('data', (chunk) => {
        data += chunk;
    });
    
    res.on('end', () => {
        const configs = JSON.parse(data);
        
        console.log('\n========== 可用的 Polish API 配置 ==========');
        if (configs.length === 0) {
            console.log('❌ 没有找到任何Polish类型的API配置');
            console.log('   请先在API管理页面添加Polish类型的API配置');
        } else {
            configs.forEach((config, index) => {
                console.log(`\n配置 ${index + 1}:`);
                console.log(`  ID: ${config.id}`);
                console.log(`  名称: ${config.name}`);
                console.log(`  模型: ${config.modelType}`);
                console.log(`  状态: ${config.enabled ? '✅ 启用' : '❌ 禁用'}`);
            });
            
            // 使用第一个可用的配置进行测试
            if (configs[0]) {
                console.log(`\n使用第一个配置进行测试...`);
                setTimeout(() => testPolishAPI(configs[0].id), 1000);
            }
        }
    });
});

configReq.on('error', (error) => {
    console.error('无法连接到服务器:', error);
});

configReq.end();
