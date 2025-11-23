# 🎨 ComfyUI 文生图配置完整指南

本指南将帮助您在系统中配置和使用 ComfyUI 本地部署的文生图功能。

## 📋 目录

1. [快速开始](#快速开始)
2. [环境准备](#环境准备)
3. [前端配置流程](#前端配置流程)
4. [工作流模板说明](#工作流模板说明)
5. [高级配置](#高级配置)
6. [常见问题](#常见问题)
7. [性能优化](#性能优化)

## 🚀 快速开始

### 最小化配置步骤

1. **安装 ComfyUI** (如未安装)
2. **启动 ComfyUI 服务** → `http://localhost:8188`
3. **在配置页面添加 ComfyUI 文生图配置**
4. **选择合适的工作流模板**
5. **验证配置并保存**

预计时间: **5-10 分钟**

## 🔧 环境准备

### ComfyUI 安装与启动

```bash
# 克隆ComfyUI仓库
git clone https://github.com/comfyanonymous/ComfyUI.git
cd ComfyUI

# 安装依赖（Python 3.10+）
pip install -r requirements.txt

# 启动服务
python main.py

# 服务启动成功后，访问: http://localhost:8188
```

### 所需的模型文件

#### 核心模型
- **SDXL Base**: `sd_xl_base_1.0.safetensors` (约 7GB)
  - 下载地址: https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0/

#### 可选模型
- **SDXL Refiner**: `sd_xl_refiner_1.0.safetensors` (约 7GB) - 用于优化生成结果
- **自定义检查点**: 其他 Checkpoint 模型

### 模型文件放置位置

```
ComfyUI/
├── models/
│   ├── checkpoints/
│   │   ├── sd_xl_base_1.0.safetensors        ← 放在这里
│   │   └── sd_xl_refiner_1.0.safetensors
│   ├── vae/
│   └── loras/
```

## 📝 前端配置流程

### 第一步：进入 API 配置页面

1. 打开系统 → **AI大模型API管理**
2. 点击 **"添加新API配置"** 按钮

### 第二步：填写基础信息

| 字段 | 值 | 说明 |
|------|-----|------|
| **配置名称** | 本地ComfyUI-SDXL | 自定义名称，建议标注模型类型 |
| **API使用场景** | 文生图 | 必须选择 |
| **API类型** | ComfyUI | 本地部署 |

### 第三步：ComfyUI 专用配置

#### 工作流模板选择

系统预置了 4 种工作流模板，按生成风格分类:

1. **SDXL 通用文生图** 
   - 适合场景: 通用文生图
   - 推荐用途: 测试和学习
   - 采样器: Euler
   - 步数: 20

2. **动画风格文生图**
   - 适合场景: 日式动画、卡通人物、二次元场景
   - 推荐提示词: `beautiful anime girl, masterpiece, best quality`
   - 采样器: Euler
   - 步数: 20
   - 特点: 优化的提示词模板，更适合动画风格

3. **现实风格文生图**
   - 适合场景: 逼真人物、真实场景、环境渲染
   - 推荐提示词: `photorealistic, 4k, cinematic`
   - 采样器: DPM++ 2M SDE (高级采样器，质量更好)
   - 步数: 25
   - 特点: 使用高级采样器，输出质量更高

4. **高质量艺术风格文生图**
   - 适合场景: 高端插画、艺术创作、关键帧设计
   - 推荐提示词: `masterpiece, best quality, ultra detailed`
   - 采样器: DPM++ 2M SDE
   - 步数: 30 (最高精细度)
   - 特点: 最长采样步数，细节最丰富

#### 可选配置项

| 配置项 | 说明 | 示例 | 推荐值 |
|--------|------|------|--------|
| 正向提示词节点ID | 主文本编码节点编号 | `6` | 查看工作流图 |
| 反向提示词节点ID | 反向编码节点编号 | `7` | 查看工作流图 |
| 模型加载器节点ID | Checkpoint加载节点 | `4` | 查看工作流图 |
| 默认模型文件 | 使用的checkpoint | `sd_xl_base_1.0.safetensors` | 已安装的模型 |
| 默认采样步数 | 采样迭代次数 | 20 | 20-30 |
| 默认CFG值 | 提示词遵守度 | 7.0-8.0 | 7.0 |
| 默认采样器 | 采样算法 | euler, dpmpp_2m_sde | euler |

#### 采样器说明

| 采样器 | 速度 | 质量 | 推荐用途 |
|--------|------|------|---------|
| **Euler** | 🔥 快 | ⭐⭐⭐ | 快速测试 |
| **Euler Ancestral** | 🔥 快 | ⭐⭐⭐⭐ | 多样性强 |
| **DPM 2** | 中等 | ⭐⭐⭐⭐ | 平衡方案 |
| **DPM++ 2M SDE** | 中等 | ⭐⭐⭐⭐⭐ | 最高质量 ✅ |
| **DDIM** | 快 | ⭐⭐⭐ | 快速输出 |
| **UniPC** | 中等 | ⭐⭐⭐⭐ | 现代采样器 |

### 第四步：本地部署配置

| 字段 | 值 | 说明 |
|------|-----|------|
| **API端点/URL** | `http://localhost:8188/prompt` | ComfyUI默认地址 |
| **API Key** | (留空) | ComfyUI本地部署不需要 |
| **Secret Key** | (留空) | ComfyUI本地部署不需要 |

### 第五步：验证配置

1. 点击 **"🔍 验证API"** 按钮
2. 系统将:
   - ✅ 检查ComfyUI服务是否运行
   - ✅ 验证工作流模板是否存在
   - ✅ 统计工作流节点数量
   - 📝 提供配置建议（仅文生图）

成功提示: `✅ ComfyUI服务正常，工作流"动画风格文生图"已加载 (包含 9 个节点)`

### 第六步：保存配置

点击 **"保存配置"** 按钮，完成配置。

## 📚 工作流模板说明

### 工作流结构

所有文生图工作流都遵循标准的 Stable Diffusion 生成流程:

```
Checkpoint加载器 (节点4)
    ↓
正向提示词编码 (节点6) ← 接收正向提示词
    ↓
负向提示词编码 (节点7) ← 接收负向提示词
    ↓
KSampler采样 (节点3) ← 根据参数进行推理
    ↓
VAE解码 (节点8) ← 将隐空间转换为图像
    ↓
保存输出 (节点9) → 生成的图像
```

### 节点ID查找方法

1. 在 ComfyUI Web UI 中打开工作流
2. 鼠标悬停在节点上，查看节点编号
3. 在配置中填写对应的编号

### 工作流自定义

如需自定义工作流:

1. 在 ComfyUI 中编辑工作流
2. 导出为 JSON
3. 放入 `comfyui_workflows/` 目录
4. 更新 `workflows.json` 元数据:

```json
{
  "id": "custom_workflow_id",
  "name": "自定义工作流名称",
  "category": "text2image",
  "description": "工作流描述",
  "filename": "your_workflow.json",
  "createdAt": "2025-01-01T00:00:00.000Z",
  "updatedAt": "2025-01-01T00:00:00.000Z"
}
```

## ⚙️ 高级配置

### 提示词优化

#### 动画风格推荐提示词

```
美女，最佳质量，高分辨率，精致细节，色彩鲜艳，日式动画风格，
masterpiece, best quality, detailed, colorful, anime style
```

#### 现实风格推荐提示词

```
逼真照片，专业摄影，电影级别光影，4K分辨率，细节精致
photorealistic, professional photography, cinematic lighting, 4k, intricate detail
```

#### 反向提示词（通用）

```
低质量，模糊，扭曲，水印，文字，噪点，伪影
worst quality, low quality, blurry, watermark, text, artifact
```

### 批量生成配置

对于需要快速迭代的场景，推荐配置:

```json
{
  "default_steps": 15,
  "default_cfg": 7.0,
  "default_sampler": "euler"
}
```

### 高质量生成配置

对于关键场景（如角色设计、海报等），推荐配置:

```json
{
  "default_steps": 30,
  "default_cfg": 7.5,
  "default_sampler": "dpmpp_2m_sde"
}
```

## ❓ 常见问题

### Q: ComfyUI 服务无法连接

**A:** 检查以下几点:

1. ComfyUI 是否已启动: `http://localhost:8188`
2. 防火墙是否阻止了 8188 端口
3. 是否有其他程序占用 8188 端口

```bash
# 检查端口占用 (Windows)
netstat -ano | findstr :8188

# 检查端口占用 (Linux/Mac)
lsof -i :8188
```

### Q: 工作流文件不存在

**A:** 确保工作流文件在正确位置:

```
comfyui_workflows/
├── text2image_anime.json
├── text2image_realistic.json
├── text2image_highquality.json
└── sdxl_base.json
```

### Q: 生成速度太慢

**A:** 尝试以下优化:

1. **减少采样步数**: 从 30 改为 20
2. **更换采样器**: 使用 Euler 而非 DPM++ 2M SDE
3. **启用加速**: 如果有 GPU，使用 NVIDIA/AMD 加速
4. **扩大显存**: 减少图片分辨率或批次大小

### Q: 生成质量不理想

**A:** 尝试以下改进:

1. **增加采样步数**: 20 → 30
2. **优化提示词**: 更详细、更具体的描述
3. **调整CFG值**: 尝试 6.0-8.5 之间的值
4. **更换采样器**: 使用 DPM++ 2M SDE

### Q: 如何更换生成模型？

**A:** 修改配置中的 **"默认模型文件"** 字段:

```json
{
  "default_checkpoint": "another_model.safetensors"
}
```

确保模型文件已在 `ComfyUI/models/checkpoints/` 目录中。

### Q: 能否使用 LoRA 和控制网络？

**A:** 需要自定义工作流:

1. 在 ComfyUI 中添加 LoRA 节点或 ControlNet 节点
2. 导出修改后的工作流
3. 上传到 `comfyui_workflows/` 目录
4. 在配置页面选择新工作流

## 📊 性能优化

### GPU 加速

确保 ComfyUI 使用 GPU 加速：

```bash
# 启动时指定 GPU
python main.py --gpu-device 0  # 使用第一块GPU

# 检查 GPU 使用情况
nvidia-smi  # NVIDIA GPU
rocm-smi    # AMD GPU
```

### 内存优化

对于 8GB 显存的 GPU，推荐配置:

```json
{
  "default_steps": 20,
  "default_sampler": "euler",
  "batch_size": 1
}
```

### 批量处理

如需要生成多张图片:

1. 保存多个配置（不同的提示词和参数）
2. 使用 API 批量调用
3. ComfyUI 会自动队列处理

### 缓存优化

ComfyUI 自动缓存:
- 加载的模型
- CLIP 编码结果
- VAE 编码结果

首次生成会较慢，后续生成会更快。

## 🎯 使用示例

### 示例1: 生成动画人物

```
配置: 动画风格文生图
提示词: "beautiful anime girl with blue eyes, long silver hair, 
         detailed face, masterpiece, best quality, 
         in a mystical forest with magical lights"
反向提示词: "worst quality, low quality, watermark"
参数: 步数20, CFG 7.5, Euler采样器
```

### 示例2: 生成逼真场景

```
配置: 现实风格文生图
提示词: "photorealistic urban street at sunset, 
         professional photography, cinematic composition,
         4k ultra hd, volumetric lighting"
反向提示词: "blurry, artifact, watermark, text"
参数: 步数25, CFG 8.0, DPM++ 2M SDE采样器
```

### 示例3: 高质量艺术创作

```
配置: 高质量艺术风格文生图
提示词: "masterpiece illustration, concept art,
         highly detailed, intricate design,
         professional art, studio lighting"
反向提示词: "amateur, unfinished, low quality, noise"
参数: 步数30, CFG 7.0, DPM++ 2M SDE采样器
```

---

**最后更新**: 2025-10-26  
**版本**: 1.0  
**作者**: AI系统  
**相关文档**: [ComfyUI集成指南](COMFYUI_INTEGRATION_GUIDE.md) | [API配置管理](API_CONFIG_GUIDE.md)
