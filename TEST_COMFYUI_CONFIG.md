# ComfyUI配置项展示问题修复验证

## 问题描述
用户反馈：在API配置页面选择不同模型类型(API场景)，当选择厂商为ComfyUI时，ComfyUI专用配置项没有正确展示。

## 问题分析

### 1. switchTab函数问题
**位置**: `api-config.html` 第1884行  
**问题**: switchTab函数只处理了传统的配置列表渲染，没有处理新增的`api-adapters`和`workflow-management`选项卡的显示/隐藏逻辑。

**原代码**:
```javascript
function switchTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    renderConfigs(); // 只渲染配置，不处理tab内容显示
}
```

**修复后**:
```javascript
function switchTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    
    // 隐藏所有tab内容
    const apiContainer = document.getElementById('apiContainer');
    const apiAdaptersTab = document.getElementById('api-adapters-tab');
    const workflowManagementTab = document.getElementById('workflow-management-tab');
    
    if (tab === 'api-adapters') {
        apiContainer.style.display = 'none';
        apiAdaptersTab.style.display = 'block';
        workflowManagementTab.style.display = 'none';
    } else if (tab === 'workflow-management') {
        apiContainer.style.display = 'none';
        apiAdaptersTab.style.display = 'none';
        workflowManagementTab.style.display = 'block';
    } else {
        apiContainer.style.display = 'grid';
        apiAdaptersTab.style.display = 'none';
        workflowManagementTab.style.display = 'none';
        renderConfigs();
    }
}
```

### 2. updateModelTypes函数问题
**位置**: `api-config.html` 第2014-2044行  
**问题**: 在填充完厂商(modelType)下拉列表后立即调用`toggleConfigSections()`，但此时用户还没有选择具体的厂商，所以`modelType.value`还是空字符串，导致ComfyUI的判断条件不会通过。

**原代码**:
```javascript
function updateModelTypes() {
    // ... 填充厂商列表 ...
    
    // 触发配置区域切换 (此时modelType.value还是空的!)
    toggleConfigSections();
    
    // 如果选择了ComfyUI... (但此时还没选择!)
    if (modelSelect.value === 'ComfyUI') {
        loadWorkflowsByCategory(apiType);
    }
}
```

**修复后**:
```javascript
function updateModelTypes() {
    // ... 填充厂商列表 ...
    
    // 注意：此时modelSelect.value还是空的，所以不要在这里调用toggleConfigSections
    // 当用户选择具体的模型类型时，会触发updateModelNames，那里会处理ComfyUI的特殊逻辑
}
```

### 3. updateModelNames函数增强
**位置**: `api-config.html` 第2317-2362行  
**修复**: 在updateModelNames函数开始处添加`toggleConfigSections()`调用，这样当用户选择厂商时才会真正触发ComfyUI配置区域的显示。

**修复后**:
```javascript
function updateModelNames() {
    const modelType = document.getElementById('modelType').value;
    
    if (!modelType) {
        // ... 
        return;
    }

    // 重要：当选择模型类型时，触发配置区域切换
    toggleConfigSections();

    // 如果选择的是 ComfyUI，加载对应场景的工作流
    if (modelType === 'ComfyUI') {
        loadWorkflows(apiType);
        updateComfyUIParamsSections();
    }
    
    // ...
}
```

## 受影响的API场景

根据代码分析，以下API场景支持ComfyUI厂商:

1. **text2image (文生图)** - ✅ 支持ComfyUI
2. **image2image (图生图)** - ✅ 支持ComfyUI  
3. **text2voice (文生语音)** - ✅ 支持ComfyUI
4. **text2music (文生音乐)** - ✅ 支持ComfyUI
5. **text2sound (文生音效)** - ✅ 支持ComfyUI

## 验证步骤

### 测试1: 图生图 + ComfyUI配置展示
1. 打开 `http://localhost:3002/api-config.html`
2. 点击"添加新API配置"
3. 选择"API使用场景" = "图生图 (image2image)"
4. 选择"API类型(厂商)" = "ComfyUI"
5. **预期结果**: ComfyUI专用配置区域(`comfyuiConfigSection`)应该立即显示

### 测试2: 文生图 + ComfyUI配置展示
1. 选择"API使用场景" = "文生图 (text2image)"
2. 选择"API类型(厂商)" = "ComfyUI"
3. **预期结果**: ComfyUI专用配置区域应该显示，并且根据场景显示对应的参数区域

### 测试3: 文生语音 + ComfyUI配置展示
1. 选择"API使用场景" = "文生语音 (text2voice)"
2. 选择"API类型(厂商)" = "ComfyUI"
3. **预期结果**: ComfyUI专用配置区域显示，textParamsSection显示

### 测试4: 文生音乐 + ComfyUI配置展示
1. 选择"API使用场景" = "文生音乐 (text2music)"
2. 选择"API类型(厂商)" = "ComfyUI"
3. **预期结果**: ComfyUI专用配置区域显示，audioParamsSection显示

### 测试5: 文生音效 + ComfyUI配置展示
1. 选择"API使用场景" = "文生音效 (text2sound)"
2. 选择"API类型(厂商)" = "ComfyUI"
3. **预期结果**: ComfyUI专用配置区域显示，audioParamsSection显示

### 测试6: 切换厂商验证
1. 选择"API使用场景" = "图生图"
2. 选择"API类型(厂商)" = "阿里云"
3. **预期结果**: ComfyUI专用配置区域隐藏，显示普通的模型名称选择和API Key输入框
4. 切换回"ComfyUI"
5. **预期结果**: ComfyUI专用配置区域重新显示

## 关键修复点总结

1. ✅ **switchTab函数**: 正确处理api-adapters和workflow-management选项卡的显示
2. ✅ **updateModelTypes函数**: 移除过早的toggleConfigSections调用
3. ✅ **updateModelNames函数**: 在用户实际选择厂商时才调用toggleConfigSections

## 相关文件
- `public/api-config.html` - 主配置文件，包含所有JavaScript逻辑

## 测试环境
- 服务器: `http://localhost:3002`
- 测试页面: `/api-config.html`
