# ComfyUI 服务器配置与 API 配置整合

## 概述

ComfyUI 服务器配置系统已成功集成到 API 配置页面。现在用户在配置 ComfyUI 类型的模型 API 时，可以：

1. **自动加载全局配置** - 当选择 ComfyUI 模型时，自动从全局配置加载服务器地址
2. **快速跳转** - 从 API 配置页面快速跳转到 ComfyUI 服务器配置页面
3. **一体化管理** - 服务器配置和 API 配置在同一个生态中管理

## 集成点

### 1. API 配置页面导航按钮
**位置**: `public/api-config.html` 第 770-773 行

新增了一个导航按钮，用户可以直接跳转到 ComfyUI 服务器配置页面：

```html
<a href="/comfyui-server-config.html" class="btn" title="配置 ComfyUI 服务器地址和测试连通性">
    ⚙️ ComfyUI 服务器配置
</a>
```

### 2. 自动加载配置函数
**位置**: `public/api-config.html` 第 1854-1891 行

新增 `loadComfyUIServerConfig()` 函数，从全局配置加载 ComfyUI 服务器地址：

```javascript
async function loadComfyUIServerConfig() {
    try {
        const response = await fetch('/api/comfyui/config');
        const data = await response.json();
        
        if (data.success && data.config.serverUrl) {
            document.getElementById('endpoint').value = data.config.serverUrl;
            showAlert(`✅ ComfyUI 服务器地址已加载: ${data.config.serverUrl}`, 'success');
        } else {
            showAlert('❌ ComfyUI 配置未找到，请先在服务器配置页面设置', 'warning');
        }
    } catch (error) {
        console.error('加载 ComfyUI 配置失败:', error);
        showAlert('❌ 加载 ComfyUI 配置失败: ' + error.message, 'error');
    }
}
```

### 3. 增强的 useDefaultEndpoint 函数
**位置**: `public/api-config.html` 第 1854-1877 行

修改了 `useDefaultEndpoint()` 函数，当选择 ComfyUI 时自动调用 `loadComfyUIServerConfig()`：

```javascript
function useDefaultEndpoint() {
    const modelType = document.getElementById('modelType').value;
    const endpointInput = document.getElementById('endpoint');
    
    if (!modelType) {
        showAlert('请先选择模型类型', 'warning');
        return;
    }
    
    // 如果是 ComfyUI，尝试从全局配置加载服务器地址
    if (modelType === 'ComfyUI') {
        loadComfyUIServerConfig();
    } else if (modelType && endpointMap[modelType]) {
        endpointInput.value = endpointMap[modelType];
        showAlert('默认端点已填充', 'success');
    } else {
        showAlert('此模型类型不有默认端点配置', 'warning');
    }
}
```

### 4. 自动触发配置加载
**位置**: `public/api-config.html` 第 1909-1932 行

在 `toggleConfigSections()` 函数中添加了自动加载逻辑：

```javascript
if (modelType === 'ComfyUI') {
    comfyuiSection.style.display = 'block';
    cloudSection.style.display = 'block';
    modelNameGroup.style.display = 'none';
    document.getElementById('apiKey').removeAttribute('required');
    updateComfyUIParamsSections();
    // 自动从全局配置加载ComfyUI服务器地址
    loadComfyUIServerConfig();
}
```

## 使用流程

### 第一步：配置 ComfyUI 服务器
1. 在 API 配置页面点击 **"⚙️ ComfyUI 服务器配置"** 按钮
2. 设置服务器地址（默认: `http://127.0.0.1:8188`）
3. 运行连通性测试验证
4. 点击"保存配置"

### 第二步：添加 ComfyUI API 配置
1. 点击 **"+ 添加新API配置"** 按钮
2. 选择 API 使用场景（如：文生图）
3. 选择 API 类型为 **"ComfyUI"**
   - **自动触发**：系统会从全局配置加载服务器地址到端点字段
4. 选择工作流模板
5. 配置其他参数
6. 点击"验证配置"或"保存配置"

### 第三步：使用配置
配置保存后，可以在生成任务时使用此 ComfyUI 配置。

## 关键特性

✅ **自动加载** - 选择 ComfyUI 时自动从全局配置加载服务器地址  
✅ **一键跳转** - 导航按钮方便快速访问 ComfyUI 服务器配置页面  
✅ **错误提示** - 如果全局配置不存在，会有明确的提示  
✅ **向后兼容** - 不影响其他 API 类型的配置  
✅ **用户友好** - 简化了 ComfyUI 配置的流程  

## API 端点

ComfyUI 服务器配置使用以下 API 端点：

| 方法 | 端点 | 功能 |
|------|------|------|
| GET | `/api/comfyui/config` | 获取全局 ComfyUI 配置 |
| PUT | `/api/comfyui/config` | 更新全局 ComfyUI 配置 |
| POST | `/api/comfyui/test-connection` | 测试服务器连通性 |
| GET | `/api/comfyui/stats` | 获取配置统计信息 |
| POST | `/api/comfyui/verify-workflow` | 验证工作流 |
| POST | `/api/comfyui/reset` | 重置为默认配置 |

## 文件修改清单

### 修改的文件
- `public/api-config.html` - 集成 ComfyUI 配置加载逻辑（新增 35 行代码）

### 创建的文件
- `src/utils/ComfyUIServerConfig.js` - ComfyUI 服务器配置管理器（365 行）
- `public/comfyui-server-config.html` - ComfyUI 服务器配置前端页面（828 行）
- `COMFYUI_CONFIG_QUICKSTART.md` - 快速开始指南
- `COMFYUI_SERVER_CONFIG_GUIDE.md` - 详细使用指南

## 总结

ComfyUI 服务器配置系统现已完全集成到 API 配置工作流中。用户可以：

1. 在专门的配置页面管理 ComfyUI 服务器
2. 测试服务器连通性
3. 在添加 ComfyUI API 配置时自动加载已保存的配置
4. 获得清晰的错误提示和用户指导

这使得整个系统更加 **专业化、集成化和易用化**。

---

**版本**: 1.0  
**创建日期**: 2025-11-22  
**相关文档**: COMFYUI_CONFIG_QUICKSTART.md, COMFYUI_SERVER_CONFIG_GUIDE.md
