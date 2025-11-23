# ⚡ ComfyUI 文生图配置快速参考

## 🎯 30 秒快速开始

```bash
# 1. 启动 ComfyUI
cd ComfyUI && python main.py

# 2. 启动系统
node server-simple.js

# 3. 打开配置页面
http://localhost:3000

# 4. 添加配置
# 配置名称: \"My ComfyUI\"
# API场景: \"文生图\"
# API类型: \"ComfyUI\"
# 端点: \"http://localhost:8188/prompt\"
# 工作流: \"动画风格文生图\"

# 5. 验证 → 保存
```

## 📋 核心配置参数

### 必需参数
```json
{
  \"配置名称\": \"自定义名称\",
  \"apiType\": \"text2image\",
  \"modelType\": \"ComfyUI\",
  \"endpoint\": \"http://localhost:8188/prompt\",
  \"extraConfig\": {
    \"workflow_template\": \"text2image_anime.json\"
  }
}
```

### 可选参数
```json
{
  \"positive_prompt_node_id\": \"6\",
  \"negative_prompt_node_id\": \"7\",
  \"checkpoint_loader_node_id\": \"4\",
  \"default_checkpoint\": \"sd_xl_base_1.0.safetensors\",
  \"default_steps\": 20,
  \"default_cfg\": 7.0,
  \"default_sampler\": \"euler\"
}
```

## 🎨 4 个预设工作流

| 工作流 | 文件 | 采样器 | 步数 | 用途 |
|--------|------|--------|------|------|
| 通用 | sdxl_base.json | Euler | 20 | 测试、学习 |
| 动画 | text2image_anime.json | Euler | 20 | 日式动画、人物 |
| 现实 | text2image_realistic.json | DPM++ 2M SDE | 25 | 逼真场景 |
| 艺术 | text2image_highquality.json | DPM++ 2M SDE | 30 | 高端创作 |

## 💬 推荐提示词

### 动画风格
```
beautiful anime girl, masterpiece, best quality, 
detailed face, colorful, vibrant
```

### 现实风格
```
photorealistic, professional photography, 
cinematic composition, 4k ultra hd
```

### 高质量艺术
```
masterpiece, best quality, ultra detailed, 
professional art, intricate design
```

## ⚙️ 参数调整

### 加快速度
```json
{
  \"default_steps\": 15,
  \"default_sampler\": \"euler\",
  \"default_cfg\": 7.0
}
```

### 提高质量
```json
{
  \"default_steps\": 30,
  \"default_sampler\": \"dpmpp_2m_sde\",
  \"default_cfg\": 7.5
}
```

### 平衡方案
```json
{
  \"default_steps\": 20,
  \"default_sampler\": \"dpmpp_2m_sde\",
  \"default_cfg\": 7.0
}
```

## 🔍 验证清单

- [ ] ComfyUI 已启动 (`http://localhost:8188`)
- [ ] 模型已下载 (`sd_xl_base_1.0.safetensors`)
- [ ] 系统已启动 (`node server-simple.js`)
- [ ] 配置页面可访问 (`http://localhost:3000`)
- [ ] 工作流文件存在
- [ ] 验证通过（显示 ✅）
- [ ] 配置已保存

## ❌ 故障排除

| 问题 | 原因 | 解决方案 |
|------|------|----------|
| 无法连接到服务器 | ComfyUI 未启动 | `python main.py` |
| 工作流文件不存在 | 文件路径错误 | 检查 `comfyui_workflows/` 目录 |
| API Key 无效 | ComfyUI 不需要 Key | 留空或任意值 |
| 生成缓慢 | 步数太多 | 降低 `default_steps` |
| 质量差 | 步数太少 | 提高 `default_steps` |

## 📁 文件位置

```
项目根目录/
├── public/api-config.html          ← 配置页面
├── server-simple.js                ← 后端服务
├── comfyui_workflows/
│   ├── sdxl_base.json              ← 通用模板
│   ├── text2image_anime.json       ← 动画模板
│   ├── text2image_realistic.json   ← 现实模板
│   ├── text2image_highquality.json ← 艺术模板
│   └── workflows.json              ← 元数据
└── docs/
    ├── COMFYUI_TEXT2IMAGE_GUIDE.md
    └── COMFYUI_TEXT2IMAGE_TESTING_GUIDE.md
```

## 🎯 常用命令

```bash
# 启动 ComfyUI
cd ComfyUI && python main.py

# 启动系统服务
node server-simple.js

# 检查 ComfyUI 状态
curl http://localhost:8188/system/stats

# 获取配置列表
curl http://localhost:3000/api/configs?apiType=text2image

# 获取工作流列表
curl http://localhost:3000/api/workflows/category/text2image
```

## 📚 完整文档

- **配置指南**: [COMFYUI_TEXT2IMAGE_GUIDE.md](docs/COMFYUI_TEXT2IMAGE_GUIDE.md) (411 行)
- **测试指南**: [COMFYUI_TEXT2IMAGE_TESTING_GUIDE.md](docs/COMFYUI_TEXT2IMAGE_TESTING_GUIDE.md) (235 行)
- **工作总结**: [ComfyUI文生图配置完善工作总结.md](ComfyUI文生图配置完善工作总结.md) (400 行)

## ⏱️ 预计时间

| 任务 | 时间 |
|------|------|
| 启动服务 | 2 分钟 |
| 添加配置 | 3 分钟 |
| 验证配置 | 1 分钟 |
| 保存配置 | 1 分钟 |
| **总计** | **7 分钟** |

## ✅ 成功标志

当看到这个信息时，配置完成 ✅：

```
✅ ComfyUI服务正常，工作流\"动画风格文生图\"已加载 (包含 9 个节点)
```

---

**快速参考版本**: 1.0  
**最后更新**: 2025-10-26
"