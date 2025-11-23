# ComfyUI工作流选择功能优化总结

## 优化内容

根据用户需求,对API配置界面的ComfyUI配置流程进行了优化,使其更加直观和符合ComfyUI的使用习惯。

### 核心改进

**之前的流程**:
1. 选择API使用场景(如文生图)
2. 选择API类型(厂商) → ComfyUI
3. 选择模型名称(从预设列表或手动输入)
4. 在ComfyUI专用配置中选择工作流

**优化后的流程**:
1. 选择API使用场景(如文生图)
2. 选择API类型(厂商) → ComfyUI
3. **模型名称字段自动隐藏** ✨
4. **直接在ComfyUI专用配置中选择工作流** ✨
5. 系统自动使用工作流名称作为模型标识

### 具体修改

#### 1. 前端界面优化

**文件**: `public/api-config.html`

- 为模型名称字段添加ID: `modelNameGroup`
- 为厂商字段添加ID: `modelTypeGroup`

#### 2. 配置区域切换逻辑

**函数**: `toggleConfigSections()`

```javascript
if (modelType === 'ComfyUI') {
    comfyuiSection.style.display = 'block';
    cloudSection.style.display = 'block'; // ComfyUI也需要端点配置
    modelNameGroup.style.display = 'none'; // 隐藏模型名称选择
    // ComfyUI不需要API Key,设置为可选
    document.getElementById('apiKey').removeAttribute('required');
} else {
    comfyuiSection.style.display = 'none';
    cloudSection.style.display = 'block';
    modelNameGroup.style.display = 'block'; // 显示模型名称选择
    // 其他API需要API Key
    document.getElementById('apiKey').setAttribute('required', 'required');
}
```

#### 3. 保存配置逻辑优化

**函数**: `saveConfig()`

ComfyUI的模型名称现在从工作流名称获取:

```javascript
let selectedModel;

// 如果是ComfyUI,使用工作流名称作为modelName
if (modelType === 'ComfyUI') {
    const workflowTemplate = document.getElementById('workflowTemplate').value;
    const workflowSelect = document.getElementById('workflowTemplate');
    const selectedOption = workflowSelect.options[workflowSelect.selectedIndex];
    selectedModel = selectedOption.getAttribute('data-name') || workflowTemplate;
} else {
    const modelName = document.getElementById('modelName').value;
    const customModelName = document.getElementById('customModelName').value;
    selectedModel = modelName || customModelName;
}
```

#### 4. 验证逻辑调整

**函数**: `validateApiConfig()`

- ComfyUI验证工作流是否选择,不验证模型名称
- 其他API验证模型名称是否填写
- ComfyUI不需要API Key验证

```javascript
// ComfyUI需要工作流,其他API需要模型名称
if (formData.modelType === 'ComfyUI') {
    const workflowTemplate = document.getElementById('workflowTemplate').value;
    if (!workflowTemplate) {
        showAlert('请选择工作流模板', 'error');
        return false;
    }
} else {
    if (!formData.modelName) {
        showAlert('请选择模型或输入模型名称', 'error');
        return false;
    }
}

// ComfyUI不需要API Key
if (formData.modelType !== 'ComfyUI' && !formData.apiKey) {
    showAlert('请输入API Key', 'error');
    return false;
}
```

## 用户体验改进

### 配置ComfyUI时

1. ✅ **简化了配置步骤** - 不再需要填写模型名称
2. ✅ **更直观** - 直接选择工作流,避免概念混淆
3. ✅ **自动化** - 工作流名称自动作为模型标识
4. ✅ **智能验证** - 不要求填写API Key(ComfyUI是本地服务)

### 配置云端API时

1. ✅ **保持原有流程** - 需要选择具体的模型名称
2. ✅ **必填验证** - 必须提供API Key和模型名称
3. ✅ **清晰分离** - ComfyUI和云端API的配置流程明确区分

## 技术细节

### 数据存储

- ComfyUI配置的`modelName`字段存储的是工作流名称
- 工作流文件路径存储在`extraConfig.workflow_template`
- 其他配置项保持不变

### 兼容性

- 已有的ComfyUI配置仍然可以正常编辑
- 编辑时会正确加载工作流列表并选中对应工作流
- 与其他API类型的配置互不影响

### 工作流选择流程

```
选择API场景(text2voice)
    ↓
选择API类型(ComfyUI)
    ↓
[模型名称字段隐藏]
    ↓
ComfyUI配置区域显示
    ↓
自动加载该场景的工作流列表
    ↓
选择工作流(如: IndexTTS高质量中文语音)
    ↓
显示工作流描述信息
    ↓
填写端点地址(默认: http://localhost:8188/prompt)
    ↓
验证ComfyUI服务和工作流
    ↓
保存(工作流名称作为modelName)
```

## 使用示例

### 配置ComfyUI文生语音

1. **添加新配置**
   - 配置名称: "本地ComfyUI语音合成"
   - API使用场景: 文生语音
   - API类型: ComfyUI

2. **选择工作流**
   - 工作流模板: "IndexTTS高质量中文语音"
   - 查看描述: "使用IndexTTS模型生成高质量中文语音,支持多种发音人"

3. **填写配置**
   - API端点: http://localhost:8188/prompt
   - (API Key自动设为可选,无需填写)

4. **验证并保存**
   - 点击"验证API" → 检查ComfyUI服务和工作流文件
   - 验证成功后保存

5. **配置结果**
   ```json
   {
     "name": "本地ComfyUI语音合成",
     "apiType": "text2voice",
     "modelType": "ComfyUI",
     "modelName": "IndexTTS高质量中文语音",  // 来自工作流名称
     "endpoint": "http://localhost:8188/prompt",
     "extraConfig": {
       "workflow_template": "voice_generation_indextts.json",
       ...
     }
   }
   ```

## 相关文件

- ✅ `/public/api-config.html` - 前端界面和逻辑
- ✅ `/server-simple.js` - 后端验证逻辑
- ✅ `/API配置工作流选择功能说明.md` - 用户文档
- ✅ `/comfyui_workflows/workflows.json` - 工作流列表

## 测试建议

1. **ComfyUI配置测试**
   - 创建ComfyUI配置,验证模型名称字段是否隐藏
   - 验证工作流选择是否正常工作
   - 验证保存后modelName是否为工作流名称

2. **云端API配置测试**
   - 创建阿里云/OpenAI配置,验证模型名称字段是否显示
   - 验证必填项验证是否正常

3. **编辑配置测试**
   - 编辑已有ComfyUI配置,验证工作流是否正确加载
   - 切换API类型,验证界面切换是否正常

4. **混合配置测试**
   - 同时存在ComfyUI和云端API配置
   - 验证列表显示和筛选功能
