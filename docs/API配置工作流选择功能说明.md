# API配置工作流选择功能说明

## 功能概述

在API配置界面中,为ComfyUI类型的API添加了工作流选择功能,使用户能够:

1. **选择工作流模板**: 根据API使用场景(如文生图、文生语音、文生音乐等)自动加载相应的工作流列表
2. **查看工作流信息**: 选择工作流后显示工作流的名称和描述
3. **使用工作流验证**: 点击验证按钮时,使用选定的工作流验证ComfyUI API的可用性

## 使用说明

### 1. 配置ComfyUI API

访问API配置页面: `http://localhost:3002/api-config.html`

**步骤:**

1. 点击"添加新API配置"按钮
2. 填写配置名称(如: "本地ComfyUI文生图")
3. 选择API使用场景(如: 文生图、文生语音、文生音乐等)
4. 选择API类型: **ComfyUI**
5. **注意**: 选择ComfyUI后,不需要选择模型名称,模型名称字段会自动隐藏

### 2. 选择工作流模板

当选择ComfyUI作为API类型后:

- **模型名称字段隐藏**: ComfyUI使用工作流,不需要单独的模型名称
- **工作流模板下拉列表显示**: 会自动加载与所选API场景匹配的工作流
  - 例如,选择"文生语音"场景时,会显示可用的TTS工作流
  - 选择"文生音乐"场景时,会显示音乐生成工作流
  - 选择"文生图"场景时,会显示图像生成工作流
- **工作流信息**: 选择工作流后,下方会显示:
  - 工作流名称
  - 工作流描述
- **工作流名称将作为模型标识**: 系统会自动使用工作流名称作为该配置的模型标识

### 3. 填写ComfyUI配置信息

- **API端点**: ComfyUI服务地址(默认: `http://localhost:8188/prompt`)
- **API Key**: ComfyUI不需要API Key,该字段自动设置为可选
- 其他ComfyUI专用配置(节点ID、默认参数等)

### 4. 验证API配置

点击"🔍 验证API"按钮:

- 系统会检查ComfyUI服务是否运行
- 如果选择了工作流模板,会尝试加载该工作流文件
- 验证成功后显示: "✅ ComfyUI服务正常,工作流模板已加载 (文件名)"
- 如果工作流文件不存在,会显示警告但仍标记为验证成功

### 5. 保存配置

验证成功后,点击"保存配置"按钮保存API配置。

## 工作流文件位置

工作流模板文件存储在: `comfyui_workflows/`

当前可用的工作流:
- `voice_generation.json` - 通用TTS语音生成
- `voice_generation_indextts.json` - IndexTTS高质量中文语音
- `music_generation.json` - Stable Audio背景音乐生成
- `sound_generation.json` - AudioLDM音效生成
- `sdxl_base.json` - SDXL图像生成

## API场景与工作流映射

| API场景 | 工作流类别 | 可用工作流 |
|---------|-----------|-----------|
| 文生语音 (text2voice) | text2voice | 通用TTS、IndexTTS |
| 文生音乐 (text2music) | text2music | Stable Audio |
| 文生音效 (text2sound) | text2sound | AudioLDM |
| 文生图 (text2image) | text2image | SDXL Base |
| 图生图 (image2image) | image2image | (待添加) |

## 技术实现

### 前端改进

1. **动态加载工作流**: 
   - 页面加载时调用`loadAllWorkflows()`获取所有工作流
   - 选择API场景后调用`loadWorkflowsByCategory(category)`加载对应工作流

2. **工作流信息显示**:
   - 选择工作流后调用`updateWorkflowInfo()`显示工作流详情

3. **验证增强**:
   - 验证ComfyUI配置时,会检查是否选择了工作流
   - 将工作流模板和API场景信息传递给后端

### 后端验证逻辑

```javascript
case 'ComfyUI':
  // 检查ComfyUI服务是否运行
  const baseUrl = endpoint.replace('/prompt', '');
  const historyResponse = await axios.get(`${baseUrl}/history`, { timeout: 5000 });
  
  // 如果提供了工作流模板,尝试加载并验证
  if (jsonData.workflowTemplate) {
    const workflowPath = path.join(__dirname, 'comfyui_workflows', jsonData.workflowTemplate);
    if (fs.existsSync(workflowPath)) {
      const workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));
      message = '✅ ComfyUI服务正常,工作流模板已加载';
    } else {
      message = '⚠️ ComfyUI服务正常,但工作流文件不存在';
    }
  }
  break;
```

## 注意事项

1. **ComfyUI必须运行**: 验证前确保ComfyUI服务正在运行(默认端口8188)
2. **工作流文件**: 确保所选工作流文件存在于`comfyui_workflows`目录
3. **API Key可选**: ComfyUI是本地服务,不需要API Key,该字段为可选
4. **工作流类别**: 工作流的category字段必须与API场景匹配才能正确显示
5. **模型名称自动填充**: ComfyUI的模型名称会自动使用选定的工作流名称
6. **区分与其他API**: 选择其他厂商(如阿里云、OpenAI)时,需要选择具体的模型名称

## 未来扩展

- 支持上传自定义工作流文件
- 在线预览工作流结构
- 工作流参数可视化编辑
- 工作流测试运行功能
