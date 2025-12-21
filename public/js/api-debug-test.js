/**
 * API配置调试测试脚本
 * 用于诊断选择API类型（厂商）时的问题
 */

// 全局调试函数
window.debugAPIConfig = {
    /**
     * 测试所有关键函数是否存在
     */
    testFunctionsExist() {
        console.log('\n=== 🔍 检查关键函数是否存在 ===\n');
        
        const functions = [
            'updateModelTypes',
            'updateModelNames',
            'toggleConfigSections',
            'showApiTypeInfo',
            'openCreateModal',
            'closeModal',
            'saveConfig'
        ];
        
        functions.forEach(fn => {
            const exists = typeof window[fn] === 'function';
            const status = exists ? '✅' : '❌';
            console.log(`${status} ${fn}: ${exists ? '存在' : '不存在'}`);
        });
        
        console.log('\n=== 🔍 检查关键对象是否存在 ===\n');
        const objects = [
            'window.APIUtils',
            'window.APIUtils.apiTypes',
            'window.APIUtils.modelNames',
            'window.APIUIHelper',
            'window.APIConfigManager'
        ];
        
        objects.forEach(obj => {
            try {
                const parts = obj.split('.');
                let value = window;
                for (let part of parts) {
                    value = value[part];
                }
                const exists = value !== undefined;
                const status = exists ? '✅' : '❌';
                console.log(`${status} ${obj}: ${exists ? '存在' : '不存在'}`);
            } catch (e) {
                console.log(`❌ ${obj}: 不存在`);
            }
        });
    },
    
    /**
     * 测试数据映射是否完整
     */
    testDataMappings() {
        console.log('\n=== 📊 检查数据映射 ===\n');
        
        if (!window.APIUtils || !window.APIUtils.apiTypes) {
            console.error('❌ APIUtils.apiTypes 不存在');
            return;
        }
        
        console.log('📋 可用的API类型:');
        Object.keys(window.APIUtils.apiTypes).forEach(type => {
            const vendors = window.APIUtils.apiTypes[type];
            console.log(`  - ${type}: ${vendors.length} 个厂商 - ${vendors.join(', ')}`);
        });
        
        console.log('\n📋 可用的厂商:');
        if (window.APIUtils.modelNames) {
            Object.keys(window.APIUtils.modelNames).forEach(vendor => {
                console.log(`  - ${vendor}`);
            });
        }
    },
    
    /**
     * 手动测试updateModelTypes流程
     */
    testUpdateModelTypes() {
        console.log('\n=== 🧪 测试updateModelTypes流程 ===\n');
        
        // 模拟选择"文生图"
        const apiTypeSelect = document.getElementById('apiType');
        if (!apiTypeSelect) {
            console.error('❌ 找不到 apiType 下拉框');
            return;
        }
        
        console.log('1️⃣  设置 apiType 为 "text2image"');
        apiTypeSelect.value = 'text2image';
        
        console.log('2️⃣  调用 updateModelTypes()');
        if (typeof updateModelTypes === 'function') {
            updateModelTypes();
            console.log('✅ updateModelTypes() 执行成功');
        } else {
            console.error('❌ updateModelTypes() 不是函数');
            return;
        }
        
        // 检查厂商列表是否被填充
        const modelTypeSelect = document.getElementById('modelType');
        if (!modelTypeSelect) {
            console.error('❌ 找不到 modelType 下拉框');
            return;
        }
        
        const optionCount = modelTypeSelect.options.length - 1; // 减去默认选项
        console.log(`3️⃣  模型类型(厂商)列表填充: ${optionCount} 个选项`);
        
        if (optionCount === 0) {
            console.error('❌ 没有填充任何厂商选项!');
            console.log('  检查 window.APIUtils.apiTypes["text2image"] =', window.APIUtils?.apiTypes?.['text2image']);
        } else {
            console.log('✅ 厂商列表已填充:');
            for (let i = 1; i < modelTypeSelect.options.length; i++) {
                console.log(`  - ${modelTypeSelect.options[i].value}`);
            }
        }
    },
    
    /**
     * 手动测试updateModelNames流程
     */
    testUpdateModelNames() {
        console.log('\n=== 🧪 测试updateModelNames流程 ===\n');
        
        const apiTypeSelect = document.getElementById('apiType');
        const modelTypeSelect = document.getElementById('modelType');
        const modelNameSelect = document.getElementById('modelName');
        
        if (!apiTypeSelect || !modelTypeSelect || !modelNameSelect) {
            console.error('❌ 找不到所需的下拉框');
            return;
        }
        
        console.log('1️⃣  设置 apiType 为 "text2image"');
        apiTypeSelect.value = 'text2image';
        
        console.log('2️⃣  设置 modelType 为 "阿里云"');
        modelTypeSelect.value = '阿里云';
        
        console.log('3️⃣  调用 updateModelNames()');
        if (typeof updateModelNames === 'function') {
            updateModelNames();
            console.log('✅ updateModelNames() 执行成功');
        } else {
            console.error('❌ updateModelNames() 不是函数');
            return;
        }
        
        const optionCount = modelNameSelect.options.length - 1;
        console.log(`4️⃣  模型名称列表填充: ${optionCount} 个选项`);
        
        if (optionCount === 0) {
            console.error('❌ 没有填充任何模型选项!');
            const models = window.APIUtils?.modelNames?.['阿里云']?.['text2image'];
            console.log('  检查 modelNames["阿里云"]["text2image"] =', models);
        } else {
            console.log('✅ 模型列表已填充:');
            for (let i = 1; i < modelNameSelect.options.length && i <= 5; i++) {
                console.log(`  - ${modelNameSelect.options[i].value}`);
            }
            if (optionCount > 5) {
                console.log(`  ... 还有 ${optionCount - 5} 个模型`);
            }
        }
    },
    
    /**
     * 执行完整的诊断
     */
    runFullDiagnostics() {
        console.clear();
        console.log('🔧 开始完整诊断...\n');
        
        this.testFunctionsExist();
        this.testDataMappings();
        this.testUpdateModelTypes();
        this.testUpdateModelNames();
        
        console.log('\n✅ 诊断完成!');
    }
};

// 添加快捷命令到控制台
console.log('%c💡 调试工具已加载', 'color: #667eea; font-size: 14px; font-weight: bold;');
console.log('%c执行以下命令进行诊断:\\nwindow.debugAPIConfig.runFullDiagnostics();', 'color: #666;');
console.log('%c或分别执行:\\nwindow.debugAPIConfig.testFunctionsExist();\\nwindow.debugAPIConfig.testDataMappings();\\nwindow.debugAPIConfig.testUpdateModelTypes();\\nwindow.debugAPIConfig.testUpdateModelNames();', 'color: #999;');
