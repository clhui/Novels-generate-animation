# ⚡ 文生视频和图生视频工作流快速参考

## 🎯 快速查询

### 文生视频工作流
| 字段 | 值 |
|------|-----|
| **ID** | `text2video_svd` |
| **文件** | `comfyui_workflows/text2video.json` |
| **类别** | `text2video` |
| **模型** | Stable Video Diffusion (SVD_xt) |
| **节点数** | 8 |
| **分辨率** | 768x432 |
| **帧数** | 25 |

### 图生视频工作流
| 字段 | 值 |
|------|-----|
| **ID** | `image2video_svd` |
| **文件** | `comfyui_workflows/image2video.json` |
| **类别** | `image2video` |
| **模型** | Stable Video Diffusion (SVD_xt) |
| **节点数** | 10 |
| **分辨率** | 768x432 |
| **帧数** | 25 |

## 📡 API 端点

```bash
# 获取文生视频工作流
curl http://localhost:3002/api/workflows-by-category/text2video

# 获取图生视频工作流
curl http://localhost:3002/api/workflows-by-category/image2video

# 获取所有工作流
curl http://localhost:3002/api/workflows-all
```

## 🔧 文生视频配置示例

```json
{
  "name": "本地ComfyUI-文生视频",
  "apiType": "text2video",
  "modelType": "ComfyUI",
  "endpoint": "http://127.0.0.1:8188/prompt",
  "extraConfig": {
    "workflow_template": "text2video.json",
    "positive_prompt_node_id": "2",
    "negative_prompt_node_id": "3",
    "sampler_node_id": "5",
    "default_steps": 25,
    "default_cfg": 7.5,
    "default_sampler": "euler"
  }
}
```

## 🔧 图生视频配置示例

```json
{
  "name": "本地ComfyUI-图生视频",
  "apiType": "image2video",
  "modelType": "ComfyUI",
  "endpoint": "http://127.0.0.1:8188/prompt",
  "extraConfig": {
    "workflow_template": "image2video.json",
    "image_node_id": "4",
    "positive_prompt_node_id": "2",
    "negative_prompt_node_id": "3",
    "sampler_node_id": "7",
    "default_steps": 25,
    "default_cfg": 7.5,
    "default_sampler": "euler"
  }
}
```

## 📋 工作流节点映射

### 文生视频节点
| 节点ID | 类型 | 参数 | 说明 |
|--------|------|------|------|
| 1 | CheckpointLoaderSimple | `ckpt_name` | 加载SVD模型 |
| 2 | CLIPTextEncode | `text` | 正向提示词（`[TEXT_PROMPT]`） |
| 3 | CLIPTextEncode | `text` | 负向提示词 |
| 4 | SVD_img2vid_Conditioning | `width`, `height`, `length` | 视频生成条件 |
| 5 | KSamplerSimple | `cfg`, `steps`, `sampler_name` | 采样生成 |
| 6 | VAEDecode | - | 解码视频 |
| 7 | VHS_VideoCombine | `frame_rate` | 视频合成输出 |
| 8 | PreviewImage | - | 预览 |

### 图生视频节点
| 节点ID | 类型 | 参数 | 说明 |
|--------|------|------|------|
| 1 | CheckpointLoaderSimple | `ckpt_name` | 加载SVD模型 |
| 2 | CLIPTextEncode | `text` | 运动提示词（可选） |
| 3 | CLIPTextEncode | `text` | 负向提示词 |
| 4 | LoadImage | `image` | 参考图像（`[IMAGE_URL]`） |
| 5 | SVD_img2vid_Conditioning | `width`, `height`, `length` | 视频条件 |
| 6 | RepeatImageBatch | - | 重复图像 |
| 7 | KSamplerSimple | `cfg`, `steps`, `sampler_name` | 采样生成 |
| 8 | VAEDecode | - | 解码视频 |
| 9 | VHS_VideoCombine | `frame_rate` | 视频合成输出 |
| 10 | PreviewImage | - | 预览 |

## 🎨 推荐提示词

### 文生视频提示词示例

#### 动画风格
```
A girl walking through an enchanted forest, birds flying around,
magical glowing lights, beautiful anime art style, smooth animation
```

#### 现实风格
```
A person walking on a beach at sunset, waves in the background,
cinematic quality, professional photography, smooth motion
```

#### 抽象风格
```
Colorful particles floating and morphing, digital art, smooth transitions,
3D animation style, vibrant colors
```

### 图生视频运动提示词示例

#### 摄像机运动
```
camera slowly zooming in, cinematic movement
```

#### 角色动作
```
character walking, natural motion, smooth movement
```

#### 环境变化
```
clouds moving across the sky, light changing, natural transitions
```

## ⚙️ 参数优化

### 快速生成（低配置）
```
steps: 15
cfg: 7.0
sampler: euler
frame_rate: 6
```

### 标准生成（推荐）
```
steps: 25
cfg: 7.5
sampler: euler
frame_rate: 8
```

### 高质量生成（高配置）
```
steps: 40
cfg: 8.0
sampler: dpmpp_2m_sde
frame_rate: 10
```

## 🛠️ 故障排除

### 问题: 工作流不显示
**解决方案**:
1. 检查 `workflows.json` 是否包含新工作流
2. 重启服务器: `node server-simple.js`
3. 检查浏览器缓存（Ctrl+Shift+Delete）

### 问题: 生成失败 - SVD模型不存在
**解决方案**:
```bash
# 在ComfyUI models目录下
cd ComfyUI/models/checkpoints/
# 下载SVD_xt.safetensors
wget https://huggingface.co/stabilityai/stable-video-diffusion-img2vid/resolve/main/svd_xt.safetensors
```

### 问题: VHS扩展错误
**解决方案**:
```bash
cd ComfyUI/custom_nodes
git clone https://github.com/Kosinkadink/ComfyUI-VideoHelperSuite.git
cd ComfyUI-VideoHelperSuite
pip install -r requirements.txt
```

## 📊 工作流对比

| 特性 | 文生视频 | 图生视频 |
|------|--------|--------|
| 输入 | 文本描述 | 图像 + 文本(可选) |
| 推荐场景 | 全新动画生成 | 图像运动化 |
| 创意度 | 高 | 中等 |
| 生成速度 | 快 | 中等 |
| 输出可控性 | 中等 | 高 |
| 计算资源 | 高 | 中等 |

## 🚀 使用场景

### 文生视频适用于：
- ✅ 全新创意视频生成
- ✅ 动画风格视频创作
- ✅ 特效和视觉效果生成
- ✅ 概念视频原型制作

### 图生视频适用于：
- ✅ 静态图像的动化
- ✅ 角色和物体运动
- ✅ 场景动画化
- ✅ 图像到视频的转换

## 📞 更多帮助

查看完整文档: [VIDEO_WORKFLOWS_ADDITION.md](VIDEO_WORKFLOWS_ADDITION.md)

官方参考:
- ComfyUI: https://github.com/comfyanonymous/ComfyUI
- SVD: https://huggingface.co/stabilityai/stable-video-diffusion-img2vid
