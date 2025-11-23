# ComfyUI 工作流模板目录

## 📁 目录结构

```
comfyui_workflows/
├── sdxl_base.json          # SDXL基础工作流
├── sdxl_refiner.json       # SDXL优化工作流
├── anime_style.json        # 动漫风格工作流
├── realistic_style.json    # 写实风格工作流
└── custom/                 # 自定义工作流目录
    ├── my_workflow1.json
    └── my_workflow2.json
```

## 📋 工作流模板说明

### SDXL基础工作流 (sdxl_base.json)
适用于大多数文生图场景的基础模板，包含：
- Checkpoint加载器
- CLIP文本编码器（正向/反向提示词）
- K采样器
- VAE解码器
- 图像保存节点

### SDXL优化工作流 (sdxl_refiner.json)
包含基础生成和优化两个阶段的工作流，适合高质量图像生成。

### 动漫风格工作流 (anime_style.json)
专门针对动漫风格优化的工作流模板。

### 写实风格工作流 (realistic_style.json)
专门针对写实风格优化的工作流模板。

## 🎯 使用方法

### 1. 在API配置中引用工作流

```json
{
  "name": "本地ComfyUI-SDXL",
  "apiType": "text2image",
  "modelType": "ComfyUI",
  "endpoint": "http://localhost:8188/prompt",
  "extraConfig": {
    "workflow_template": "sdxl_base.json",
    "positive_prompt_node_id": "6",
    "negative_prompt_node_id": "7",
    "checkpoint_loader_node_id": "4"
  }
}
```

### 2. 工作流模板示例

基础SDXL工作流模板：
```json
{
  "4": {
    "inputs": {
      "ckpt_name": "sd_xl_base_1.0.safetensors"
    },
    "class_type": "CheckpointLoaderSimple"
  },
  "5": {
    "inputs": {
      "width": 1024,
      "height": 1024,
      "batch_size": 1
    },
    "class_type": "EmptyLatentImage"
  },
  "6": {
    "inputs": {
      "text": "",
      "clip": ["4", 1]
    },
    "class_type": "CLIPTextEncode"
  },
  "7": {
    "inputs": {
      "text": "text, watermark",
      "clip": ["4", 1]
    },
    "class_type": "CLIPTextEncode"
  },
  "8": {
    "inputs": {
      "samples": ["3", 0],
      "vae": ["4", 2]
    },
    "class_type": "VAEDecode"
  }
}
```

## 📝 添加新的工作流模板

1. 创建JSON格式的工作流文件
2. 确保包含必要的节点：
   - Checkpoint加载器
   - 正向提示词编码器
   - 反向提示词编码器
   - 采样器
   - VAE解码器
3. 将文件放置在此目录中
4. 在API配置中引用新工作流

## 🔧 工作流验证

使用以下命令验证工作流文件：
```bash
# 验证JSON格式
python -m json.tool sdxl_base.json

# 在ComfyUI中测试工作流
curl -X POST http://localhost:8188/prompt \
  -H "Content-Type: application/json" \
  -d @sdxl_base.json
```

## 📚 相关文档

- [ComfyUI官方文档](https://github.com/comfyanonymous/ComfyUI)
- [API管理系统使用指南.md](../API管理系统使用指南.md)
- [ComfyUI集成指南.md](../ComfyUI集成指南.md)

---
**注意**: 请确保工作流文件中的节点ID与API配置中的节点ID映射保持一致。