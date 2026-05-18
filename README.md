# 小说动画创作工作台

这是一个把小说内容转成动画生产素材的本地创作系统。当前版本将项目管理、制作流程和专业工具统一到首页工作台。

## 核心流程

1. 导入小说并生成改编稿
2. 分析故事结构、角色和世界观
3. 管理角色、服装、声音和场景资产
4. 拆分剧集并关联素材
5. 设计场景、分镜和镜头提示词
6. 调用 ComfyUI、TTS 和其他 AI 服务生成图片、视频、音频
7. 检查任务状态和素材缺口，准备合成导出

## 常用命令

```bash
npm start
```

默认服务端口来自 `PORT` 环境变量，未配置时使用 `3002`。

```bash
npm run dev
```

使用 `nodemon` 启动开发服务。

## 主要入口

- `/`：统一创作工作台
- `/api-config.html`：AI API 配置
- `/workflow-manager.html`：ComfyUI 工作流管理
- `/assets.html`：资产库
- `/scene-manager.html`：场景管理
- `/comfyui-server-config.html`：ComfyUI 服务配置

## 数据目录

- `data/`：SQLite 数据库和运行数据
- `uploads/`：用户上传文件
- `downloads/`：生成或下载结果
- `public/assets/`：可被前端访问的媒体素材

## 说明

旧版阶段报告、临时总结和重复快速参考文档已清理。后续设计、运行和维护信息优先更新本文件。
