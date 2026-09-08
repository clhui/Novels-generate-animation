# Studio v3 用 Agnes 云端链路跑通小说→视频（ComfyUI 未启动时）

> 适用：本机 ComfyUI(8191) 没启动，但想用默认档直接跑完整流水线。
> 核心思路：在每一步的「确认弹窗」里，把模型配置从默认的 ComfyUI 改成 Agnes 云端（有真实 key）。
> 若不改，单配置语义下默认档指向死服务 → 直接报错（见文末「为什么」）。

---

## 一、为什么默认配合失败（先懂再操作）

- `api_configs` 里 `text2image` 默认档是 `z-image`（ComfyUI 8191），`text2voice`/`voiceClone`/`text2song`/`ref2va` 默认也全指向本机 ComfyUI。
- **ComfyUI 没在跑 → 这些默认档是"死"的**。
- `withFailover` 是**单配置语义**：只取默认档、失败即抛错、**不跨档 / 跨供应商兜底**（这是当前设计，刻意如此）。
- 所以"用默认档点批量生成"会直接报错。**要么启动 ComfyUI，要么在弹窗里改用 Agnes/阿里云配置。**

> 已修复的一个真 Bug（代码层，已生效）：Agnes 的 seed 契约是 **-1~999**，而 `posSeed()` 产出 0~2147483646 大数，原样透传会被 400 拒绝。`aiClient.js` 已加 `agnesSeed()` 把非空 seed 确定性映射到 `[0,998]`，同 seed 复现语义不变。

---

## 二、前置条件

1. **studio server 在跑**（端口 3100）。启动：`node studio/server/app.js`
2. **Agnes 云端配置在「API 配置」里启用了**。确认这些有真实 key：
   - `text2text`：`Agnes 文生文 (agnes-2.5-flash)`（或 `阿里通义千问` / `deepseek`，都有 key）
   - `text2image`：`Agnes 文生图 (agnes-image-2.1-flash)`
   - `text2video`：`Agnes 文生视频 (agnes-video-2.5-flash)`（默认已是它，可用）
   - `image2image`：`Agnes 图生图 (agnes-image-2.1-flash)`
   - `image2video`：`Agnes 图生视频（agnes-video-2.5-flash）`
   - `text2voice`：`Qwen-TTS`（阿里云，真实 key）——角色声样/台词用语
3. 前端 `client/dist` 已同步 `client-dist`（改了前端才需要：`npm run build:deploy`）。
4. **建议在「API 配置」给 `text2text` 设一个默认**（目前 4 个都非 is_default），否则文本步骤走"最早创建的一条"，可能不是你想要的。设 `Agnes 文生文` 为默认更稳。

---

## 三、在 UI 里每个步骤怎么选

每步底部的确认弹窗都有「选择模型/工作流」下拉，默认选中当前默认档。逐步骤改成 Agnes：

| 步骤 | 弹窗里的「选择模型」应选 | 说明 |
|---|---|---|
| ① AI 分析 | `Agnes 文生文` | text2text |
| ② 改编战略 | `Agnes 文生文` | text2text |
| ③ 改编稿 | `Agnes 文生文` | text2text |
| ④ 角色资产 | `imageConfigId` 选 `Agnes 文生图`；`voiceConfigId` 选 `Qwen-TTS` | image2image/text2image + text2voice |
| ⑤ 场景设计 | `imageConfigId` 选 `Agnes 文生图` | image2image/text2image |
| ⑥ 剧集拆分 | `Agnes 文生文` | text2text |
| ⑦ 分镜脚本 | `Agnes 文生文` | text2text（机位/镜头/H3 都用它） |
| ⑧ 画面生成 | `Agnes 文生图`（弹窗"选择模型"）；勾选不勾可选 | text2image |
| ⑨ 合成导出 | 无模型选择 | FFmpeg 本地 |

> 只有弹窗里选了 Agnes，才会用云端。**不选 = 用默认档（很可能是死的 ComfyUI）。**

### 画面生成弹窗勾选说明（⑧）
- **"参考图生图(img2img)"**：勾选则用绑定角色/场景立绘作输入图走 `image2image` → 选 `Agnes 图生图`；不勾走 `text2image` → 选 `Agnes 文生图`。
- **"同时生成 H3 视频"**：勾选则本镜出首帧后再调参考生视频出 `scenes.video_path`。**⚠️ Agnes 视频只收参考图(≤5)+音频(≤3)，不收参考视频**；且 `ref2va` 能力没有 Agnes 配置（走 ComfyUI），所以勾了会用 `image2video`/`ref_media2video` 的 Agnes 配置，需要你已配好对应 `capKey`。新手建议**先不勾**——不勾也能用图合成静态 slideshow 视频。

---

## 四、api_configs 建议的默认档（可执行，可选）

在「API 配置」页面把这几条设成对应能力的默认（同能力互斥）：
- `text2text` → `Agnes 文生文`
- `text2text` 的替代：若更想走国内文本，可设 `阿里通义千问` 为默认。
- `text2image` → `Agnes 文生图`（**必须在 ComfyUI 未启动时设，否则画面生成默认档是死的**）
- `text2video` → `Agnes 文生视频`（已是默认）
- `text2voice` → `Qwen-TTS`

> 设默认后，弹窗会默认选中它，UI 操作更快。ComfyUI 启动后想切回，再设 ComfyUI 那条为默认即可，Agnes 配置不会被删。

---

## 五、不做 UI，直接用 API 跑（可脚本化）

适合验证/批量。以项目 `1766822226080`（3 集、13 分镜）为例：

```bash
# 1) 画面生成（显式传 Agnes 文生图 configId）
curl -X POST http://127.0.0.1:3100/api/pipeline/project/1766822226080/step \
  -H "Content-Type: application/json" \
  -d '{"step":"generation","params":{"configId":"21592171-1e48-4ddc-938b-b85fedcaa1d2"}}'

# 2) 合成（先 compose 出 timeline）
curl -X POST http://127.0.0.1:3100/api/video/compose \
  -H "Content-Type: application/json" -d '{"projectId":"1766822226080"}'
# → 返回 { clips:[{file_path,duration,media_type,...}], audioClips, subtitleClips, totalDuration }

# 3) 渲染（把 compose 的 clips/audioClips/subtitleClips 原样转发给 render）
curl -X POST http://127.0.0.1:3100/api/video/render \
  -H "Content-Type: application/json" \
  -d '{"projectId":"1766822226080","clips":[...],"audioClips":[...],"subtitleClips":[...],"transitionDuration":0}'

# 4) 轮询渲装状态（taskId 上一步返回）
curl http://127.0.0.1:3100/api/video/render/<taskId>
# status=done 时 result=/downloads/<taskId>.mp4
```

**⚠️ render 不吃 projectId 自动重建 clips**——`routes/video.js` 的 render 用 body 里的 `clips`，必须从 compose 的 timeline 转发，否则报"没有可合成的片段"。

关键配置 ID（你的库）：

| 配置 | id |
|---|---|
| Agnes 文生图 | `21592171-1e48-4ddc-938b-b85fedcaa1d2` |
| Agnes 文生文 | `5868ccc7-8b40-4433-96e0-9e48e931577a` |
| Agnes 文生视频 | `29a36fd8-574f-4ab4-9fe8-72dea7bcb586` |
| Agnes 图生图 | `8f047c56-ba28-4b2e-8a1e-a5d0123fcd72` |
| Agnes 图生视频 | `e1293c3d-002c-430a-8cff-0e9bda3433d2` |
| Agnes 音图视频 | `e08a562c-bc4b-4e19-9297-4d6b8447cd42` |
| Qwen-TTS (text2voice) | `1761490909659` |

---

## 六、已知限制 / 坑

1. **Agnes 视频不收参考视频**：`videos` 字段非空 → 400。参考视频只能走 ComfyUI 工作流。Agnes 走"参考图+音频"外部分支，传了视频会 `console.warn` 丢弃、仍用图+音出片。
2. **`agnesVideoSize()` 永远返回 720P**：用户选 1080P 也无效（Agnes `/videos` 只认 720P，其它值 400）。这是 API 限制，代码里有注释。
3. **`compose` 步在 pipeline 内是空壳**：`case 'compose'` 只返回"请前往视频合成页面"，真正渲染走 `/api/video/render`。
4. **没有参考图时 H3 视频会抛"该分镜没有可用的参考图片"**：H3 参考生视频必须先把该分镜首帧生成（frame 资产）才行。
5. **文本空响应守卫**：模型偶尔回空会覆写已有产物（分析/改编稿），代码已改抛错保留现值。看到"空文本"先看 `adaptation_versions`。
6. **Windows curl 传中文会 GBK 乱码**：用 `node --input-type=module` + fetch 发 UTF-8 更可靠（见参考脚本模式）。

---

## 七、参考

- 代码改动：`studio/server/services/aiClient.js`（`agnesSeed` helper + 4 处 Agnes seed 分支）
- DB：`studio/data/studio.db`（备份 `studio.db.bak.*`）
- 产出目录：`studio/data/downloads/<taskId>.mp4`
- 相关记忆：`studio-agnes-seed-limit`、`studio-agnes-ref-video-limitation`、`studio-failover-chain`
