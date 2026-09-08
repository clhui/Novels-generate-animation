# 旧版工程「值得借鉴」综合扫描报告

> 扫描对象：仓库根（旧版 `src/` 后端 + `client/` 前端 + `comfyui_workflows/`）vs `studio/`（v3）。
> 方法：4 路并行 Explore 代理（适配器/生成链路、ComfyUI 工具集、视频编辑器/状态管理、后端业务模块）+ 第一手代码阅读。
> 日期：2026-08-29

## 结论先行

旧版工程**不是纯废弃代码**——它的 `comfyui_workflows/*.json` 是 v3 运行的活依赖（见 [[studio-workflow-dir-dependency]]）。除此之外，真正值得 v3 借鉴的按「对 v3 的价值 × 移植成本」分三梯队：

- **第一梯队**：直接提升 v3 生产链路，建议优先移植
- **第二梯队**：增强产品形态，按需移植
- **不必借鉴**：旧版明显缺陷，v3 已更好

---

## 第一梯队：直接提升 v3 生产链路

### 1. ComfyUI DAG→API 格式转换器（`src/utils/comfyuiTaskService.js` `convertToApiFormat`，约 321-643 行）

完整实现：**nodes 数组格式检测 → links 推导 → PrimitiveNode 值内联 → widgets_values→inputs 按 object_info 节点定义映射（`_mergeWidgetValuesUsingDefinition`）→ 链接有效性验证**。

- **对 v3 的价值**：直接对症 `studio/server/services/seedBuiltin.js` `normalizeWorkflow`（25-38 行）的确认 bug——对数组输入把 `node.widgets_values` **整段塞进 inputs**，位置数组 vs 键值对象错位，从工作流管理/向导保存的模板参数很可能落错节点。
- **依赖**：`getNodeDefinition`（`src/utils/comfyuiApiConstants.js:344`，请求 `/object_info/<class>`）。ComfyUI 未启动时可用降级方案（DAG 格式 inputs 数组 + widget.name 映射）。
- **实现要点**（已移植到 v3，见 `studio/server/services/workflowConverter.js`）：
  - `links` 数组 `[linkId, srcNodeId, srcOutIdx, tgtNodeId, tgtInIdx, type]` → `linkMap`
  - 跳过 `Note/Reroute/PrimitiveNode/Comment` 辅助节点；PrimitiveNode 取 `widgets_values[0]` 内联到目标 input
  - `inputs` 数组格式：`{name, link}` → 经 linkMap 解析为 `[srcNodeId, srcOutIdx]`，PrimitiveNode 源则直接取值
  - `widgets_values` → inputs：优先 object_info 节点定义（`input_order.required` 决定顺序，链接类型字段不填充，`control_after_generate` 占两个位置），降级用 DAG inputs 数组的 `widget.name`

### 2. ComfyUI WebSocket 实时链路 + REST 管理（`src/utils/comfyUIWebSocket.js`、`src/routes/comfyui.js`）

- **WS 链路**：连 `/ws?clientId=xxx`，接收 `status`（`exec_info.queue_remaining`）、`executing`、`progress`、`executed`、`execution_error` 报文。
- **REST 管理**：`interrupt`（POST `/interrupt`）、`freeMemory`（POST `/free`）、`uploadImage`（POST `/upload/image`，FormData）、queue 查看（GET `/queue`）/清空（POST `/queue`）、object_info `verifyWorkflow`。
- **对 v3 的价值**：v3 只有轮询 `/history` + 应用级广播（`/ws-progress`），无 preview 流、无 interrupt、无 uploadImage。RTX3060 上一张图几十秒，轮询干等也不能取消。
- **已移植**：`studio/server/services/comfyuiMonitor.js`（上游 WS 连接 + 事件 → 复用现有 `/ws-progress` broadcast 转发 `comfyui-progress` 事件）、`studio/server/routes/comfyui.js`（interrupt/freeMemory/uploadImage/queue/queue-clear/verify-workflow）。

### 3. 批量一致性素材生成（`src/services/assetManager.js`）

- `generatePortraits`（344-408）：按 **角度 × 表情** 全组合批量出角色多视角肖像（front/profile/back × neutral/happy/sad…），失败也落库留空路径（便于重试）。
- `generateVoiceSamples`（449-517）：批量角色语音样例（greeting/laugh/cry/characteristic）。
- `generateSceneImages`（558-576）：多角度场景参考图。`generateCostumeImage`（588-651）：服装参考图（带 prompt 记录）。
- **对 v3 的价值**：v3 是「每资产单张图」，「一组一致资产集」的生产方式（角色一致性）是动画质量的关键短板。

### 4. 镜头级资产绑定字段集 + 剧集-素材关联表

- `sceneManager`（`src/services/sceneManager.js` 323-499）：每分镜绑定 `selected_character/costume/scene + expression/action/lighting/scene_objects + first_frame/video/voice/composed` 并组装提示词。v3 `scenes` 表只有 image/video 路径，缺细粒度「镜头→资产绑定 + 提示词组装」。
- `EpisodeAssetDAO`（`src/db/dao/EpisodeAssetDAO.js`）：`episode_assets` 表带 `asset_type / sort_order / is_main`，`batchCreate` 事务批量 + `replaceByType` 按类型整体替换。v3 无剧集级资产指派。

### 5. 资产生命周期（`src/db/globalAssetDAO.js`）

`asset_versions / asset_dependencies / asset_selections` 三表 + `getAssetChain`（跨步骤流转链）+ `getAvailableAssetsForStep`（步骤门控：当前步骤只能用更早步骤产出的资产）+ 版本历史（content_hash/step_number/source_type/created_by）+ AI 与人工选择分开审计（selector_type/confidence_score）。

- **对 v3 的价值**：v3 的 `generation_logs` 版本系统是它的扁平雏形。建议后续在 generation_logs 之上补**依赖图 + 选择审计**，而不是另起一套。

---

## 第二梯队：增强产品形态，按需移植

| # | 能力 | 说明 |
|---|---|---|
| 6 | **Scenario 适配器协议 + `getFormSchema`** | 统一 result envelope `{success, data, errors}` + schema 驱动参数面板（`src/utils/ScenarioAdapter.js`）。v3 aiClient 按 api_type 分发已有等价结构，适配器协议更利于扩展 |
| 7 | ~~改编战略模板 + 决策日志 + 阶段校验~~ ✅ | v3 已实现 `/project/:id/strategy`：`strategyService.js` 7 模块企划（容量/叙事/载体/世界观/风格/主线/主题）+ `strategy_decisions` 决策日志（AI 建议→人工采纳/修改/拒绝，`field` 点路径回写 module.data，capacity 镜像顶层 mediumType/targetAudience）+ completionStatus/validation + json/markdown 导出。按 v3 重新设计，未照搬 9 表 |
| 8 | **交互式时间轴**（`client/src/pages/VideoEditor.jsx`，dnd-kit） | 拖拽排序、左右手柄裁剪、缩放、7 种转场（fade/dissolve/wipe/zoom…）。v3 VideoComposePage 是 compose→render 列表驱动。**注意旧版渲染忽略 audio/subtitle 的 bug 别一起抄进来** |
| 9 | **validationService 多供应商请求契约 + ComfyUI 端到端验证器** | v3 api-configs/debug 已覆盖大半，值得对照补全请求形状校验 |
| 10 | **流水线产物自动入库**（`assetAutoCreator.js`） | 每步产物自动注册 assets 并打 `type/category/tags`（`["分镜","auto"]`…），把「日志」升级为「资产」。v3 generation_logs 存了 result_path 但没有每步自动建 asset 记录 |
| 11 | **能力路由 + 降级**（`orchestrator.js` `getBestConfig` + 直连 HTTP 降级） | v3 aiClient 已有能力路由/默认优先，缺「多供应商失败降级链」 |
| 12 | **领域产物分类枚举 + 软引用** | 旧版 9 类产物词表（novel_analysis/asset_extraction/episode_split/…）可并入 v3 content_type 语义；005 迁移教训——「AI 产物 ID 未确认前不强制外键」是真实业务约束 |

---

## 不必借鉴（旧版明显缺陷，v3 已更好）

- **中间产物 IntermediateProduct 体系**：两套实现（Mongo 模型 vs SQLite 表）互不连通且全部是死的——manager 里 `new IntermediateProduct` 从未 import、REST 路由未挂载、枚举不匹配。v3 的 generation_logs 已是正确形态。
- **migrations 组织**：无台账、up/down 从不执行、004/005 手写 SQLite 表重建。v3 schema.sql 单一来源更干净，但值得补一个带台账的迁移运行器防未来 schema 变更重蹈覆辙。
- **死代码/桩**：sceneManager 大量模拟桩、assetManager `generateSceneImages` 的 TODO + 写死 `imagePath=null`、controller 层基本原型死代码。

---

## 与 v3 现有能力的重叠对照（避免重复建设）

| 能力 | v3 覆盖状态 |
|---|---|
| 工作流预设层 | ✅ `workflow_presets` 已覆盖 |
| 能力路由/默认优先 | ✅ aiClient 已覆盖 |
| 版本系统 | ✅ `generation_logs` 已覆盖且更强 |
| vendor 请求校验 | ⚠️ api-configs/debug 部分覆盖 |

---

## 建议优先级（已按此实施）

1. **ComfyUI WS + REST**（#2）——体验差距最大：interrupt/preview/uploadImage 是缺失的硬能力
2. **convertToApiFormat**（#1）——顺手修掉 normalizeWorkflow 的 widgets_values bug，影响所有工作流导入
3. **批量一致性素材**（#3）——角色一致性是动画质量关键短板
4. 其余按需

## 实施状态

- [x] 文档整理（本文件）
- [x] `studio/server/services/workflowConverter.js`：DAG→API 转换器（含 object_info 节点定义映射 + 降级）
- [x] `seedBuiltin.normalizeWorkflow` 接入转换器，修复 widgets_values bug（async 化，app.js/workflows.js 调用点同步更新）
- [x] `studio/server/services/comfyuiMonitor.js`：ComfyUI WS 上游连接 → `/ws-progress` 转发（progress/executing/executed/status/execution_error）
- [x] `studio/server/routes/comfyui.js`：interrupt / free-memory / upload-image / queue / queue-clear / object-info（+ multer/form-data 依赖）
- [x] **底模自动修复**（`comfyuiClient.repairCheckpoints`）：模板硬编码 ckpt 不在本机时自动替换为可用底模（修复全站文生图 400 根因）
- [x] 前端：`comfyuiApi`（studioApi.js）+ ApiConfigPage debug 弹窗 ComfyUI 控制栏（在线状态/队列/中断/清空/释放显存）
- [x] **批量一致性素材生成**（`assetService.generatePortraitBatch` + `POST /assets/:id/generate-portraits` + AssetCenter「批量肖像」按钮 + 详情多视角网格）：角度×表情全组合逐张生成，失败不中断，metadata.variants 存全部组合，每张落一条 generation_log 历史版本
- [x] **角色语音样例批量**（`assetService.generateVoiceSamples` + `POST /assets/:id/generate-voice-samples` + AssetCenter「语音样例」按钮 + 详情音频样例列表）：greeting/laugh/cry/characteristic 用角色 voice_prompt 音色逐条合成，失败不中断，metadata.voiceSamples + 每条 generation_log（**注意**：qwen3-tts-flash 等只认注册音色 id，角色描述式 voice_prompt 需作为 `parameters.timbre` hint 传递，否则 400 InvalidParameter）
- [x] **场景多角度参考图批量**（`assetService.generateSceneImages` + `POST /assets/:id/generate-scene-images` + AssetCenter「多角度参考」按钮）：平视/全景/俯视 逐张生成，失败不中断，metadata.variants + generation_logs
- [x] **镜头级资产绑定**（分镜→角色/场景/服装 + 提示词合成）：scenes 加 4 列（character_id/costume_id/scene_asset_id/expression）；`generateStoryboards` 携带资产清单、AI 返回资产名后按名字回查 id 绑定（未命中留空不误绑）；`routes/scene-assets.js` GET 分组/PATCH bind/PUT 整组更新；`buildBoundPrompt` 在 generation 步骤合成 `Character (角色): 外貌, 表情 expression / Costume / Scene (场景): 描述 + 镜头提示词 + 机位一致性后缀`，genLog.params.boundPrompt 落完整合成 prompt；EpisodesPage 资产下拉 + 绑定摘要 + 编辑弹窗，GenerationStepPanel 绑定标签。端到端已验证（角色林风 + 场景青云宗山门 + happy 表情 → 合成 prompt 进 genLog → 画面生成）
- [x] **交互式时间轴**（第二梯队 #8，视频合成页升级）：`Timeline/{DraggableClip,TrackRow,constants}`（dnd-kit 拖拽排序 + 左右手柄裁剪 + 缩放 0.5x/1x/2x）+ 转场选择（none/fade/dissolve/wipe_left/wipe_right/zoom_in/zoom_out）；`videoService` 加 `XFADE_MAP` + `buildTransitionFilter`（xfade 滤镜链替代 concat 硬切，offset=acc−T，总时长=Σd−(N−1)×T，失败回退硬切）+ `onProgress` 回调；`POST /render` 改**异步**（立即返回 taskId，ffmpeg 后台跑），`GET /render/:taskId` 状态查询；前端 `useWebSocket(['video-progress'])` + 轮询兜底显示渲染进度。端到端已验证：3 段（5+5+4s）带 dissolve+wipe 转场 → 输出 14.0s（15−1，转场真实生效，帧 MD5 确认混合帧），全 none → 15.0s（纯 concat 向后兼容）
- [x] **多供应商失败降级链**（第二梯队 #11）：`aiClient` 加 `getConfigChain(apiType)`（enabled 按 is_default DESC、created_at ASC）+ `withFailover` 包装器（结果附 `config` 供 pollTask 用对的配置轮询、`configInfo.failoverChain` 落失败尝试数组、空结果也判失败）+ 导出 `*Auto` 接口（textToImage/textToVoice/textToVideo/imageToVideo/chatWithInfo）；生产调用点全接入（assetService 5 处、pipelineService image+2 chat、projectService 2 chat），debug 路由保持单配置不走链；ApiConfigPage 调试弹窗展示整条可用降级链（★=默认）。端到端已验证：默认配置 endpoint 改坏（ECONNREFUSED）→ 自动降级到阿里万相出图成功，metadata.generatedBy.failoverChain 记录 z-image 失败；恢复默认后 happy path 无降级记录
- [x] **流水线产物自动入库**（第二梯队 #10，完全资产化）：新建 `assetAutoCreator.js`（`registerFrame` 按 metadata.sourceSceneId 幂等 upsert / `registerFinalVideo` 每次渲染新行）；`assetService` 加 `AUTO_TYPES=['frame','video']` + `ALL_TYPES`（list 过滤放开、create 校验仍拒手动创建）；接线 3 处（pipeline generation 步骤、generation-logs apply 路由 + 空 result_path 400 守卫、videoService render 末尾）；前端 AssetCenter 加「画面」「视频」tab（`TYPE_META` auto 标记隐藏新建/编辑/删除、video 渲染 `<video>`、frame 历史按钮改查来源 scene 的版本历史）。端到端已验证：apply 幂等同步 frame、pipeline 重生成 upsert 不重复、渲染成片出 video 资产、apply 回退版本反向同步 frame、cleanup 不误删 frame 引用文件
- [x] **部署脚本 cpSync 崩溃修复**：Node 22.23.2 在本机 `fs.cpSync` 触发 `STATUS_STACK_BUFFER_OVERRUN`（0xC0000409，fail-fast，try/catch 拦不住）→ `scripts/copy-dist.js` 与根 `scripts/deploy-client.mjs` 改逐文件 `copyFileSync` 递归拷贝，`npm run build:deploy` 恢复可用
- [ ] 其余第二梯队按需移植
