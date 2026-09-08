# RTX 3060 12G + 48G 内存优化工作流说明

对应文件：`rtx3060_12g_text2image_optimized.json`

这份工作流按项目现有的 ComfyUI API 格式生成，目标硬件是 RTX 3060 12GB 显存 + 48GB 内存，默认跑 SDXL 文生图。

## 节点作用

| 节点 | 作用 |
| --- | --- |
| `PatchModelAddDownscale` | Deep Shrink，在采样早期降低 UNet 中间特征分辨率，减少峰值显存 |
| `HyperTile` | 把注意力计算切成小块，降低显存占用，同时减少部分计算量 |
| `TomePatchModel` | ToMeSD Token 合并，减少注意力计算，属于加速节点 |
| `VAEDecodeTiled` | 分块解码，避免大图在 VAE 解码阶段一次性占用过多显存 |
| `KSampler` | 使用 `dpmpp_2m + karras` 快速采样，默认 24 步 |

## 推荐启动方式

如果 ComfyUI 本身不报显存不足，直接用默认启动即可。

```bat
python main.py
```

如果长时间批量生成或跑大图时报 CUDA OOM，可以给 ComfyUI 加低显存参数，模型会更多卸载到 48GB 内存：

```bat
python main.py --normalvram
```

更保守的配置：

```bat
python main.py --lowvram
```

还可以减少显存碎片：

```powershell
$env:PYTORCH_CUDA_ALLOC_CONF="expandable_segments:True"
python main.py
```

## 参数微调

- `downscale_factor`：Deep Shrink 的降采样倍率，默认 `2.0`。爆显存时可提高到 `2.5`，画质敏感时降到 `1.5`。
- `end_percent`：Deep Shrink 生效范围，默认 `0.35`。画质优先可降到 `0.25`，省显存可提到 `0.45`。
- `ratio`：ToMeSD 合并比例，默认 `0.25`。速度优先可调到 `0.35`，质量优先可降到 `0.15`。
- `tile_size`：HyperTile 分块尺寸，默认 `256`。显存紧张时可降到 `128`，速度会变慢。
- `steps`：默认 `24`，赶速度可降到 `20`，质量优先可提到 `30`。
- `cfg`：默认 `6.5`，画风稳定后可以小幅降到 `5.5` 提速。

## 可选 Torch Compile 加速

如果你的 ComfyUI 版本较新，可以在 `TomePatchModel` 和 `KSampler` 之间插入一个 `TorchCompileModel` 节点，`backend` 选 `inductor`。

第一次运行会先编译，速度反而可能更慢；之后的同尺寸生成有机会提速。如果报错或编译时间过长，直接删掉该节点即可。

## 接入当前项目

该工作流已经登记到 `comfyui_workflows/workflows.json`，ID 为 `rtx3060_12g_text2image_optimized`。

在 API 配置里可按现有格式引用：

```json
{
  "workflow_template": "rtx3060_12g_text2image_optimized.json",
  "positive_prompt_node_id": "3",
  "negative_prompt_node_id": "4",
  "checkpoint_loader_node_id": "1"
}
```

如果你不是 SDXL，把 `1` 号节点的 `ckpt_name` 改成自己的模型文件即可。

## 版本要求

`PatchModelAddDownscale`、`HyperTile`、`TomePatchModel`、`VAEDecodeTiled` 都是 ComfyUI 内置节点。建议把 ComfyUI 更新到近期版本后再导入，旧版本可能缺少 `VAEDecodeTiled` 的时间分块参数或新节点定义。
