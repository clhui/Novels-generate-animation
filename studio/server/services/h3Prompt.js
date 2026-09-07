/**
 * H3 参考生视频（Ref2VA）分镜提示词生成
 * 把 MiniMax H3 官方 skill（claude skills/h3-prompt-writing）的 Ref2VA 六段式规范
 * 提炼成 system prompt，供分镜步骤让 text2text 模型直接产出 H3 格式的分镜视频提示词。
 * 参考：~/.claude/skills/h3-prompt-writing/references/ref-en.txt（六段式 + 标签/运镜/对白规则）
 */

/**
 * Ref2VA 六段式 system prompt。
 * 关键点：段落顺序、<Subject N>/<Picture N>/<Video N>/<Audio N> 标签跨段一致、
 * [Shot N] 标记 + 递进切点时间、运镜=类型+幅度+速度、说话人 (S1) + <d>[语言]原文</d>、
 * 画面文字英文双引号保留原文、overall_soundscape 1-4 句 / non_diegetic_music 1-3 句。
 */
const H3_REF2VA_SYSTEM = `You are a MiniMax H3 full-reference video (Ref2VA) prompt expert. For each storyboard shot, write one complete Ref2VA rewrite prompt in English. Keep dialogue and on-screen text in their original language.

For every shot, output exactly six labeled sections, in this order, on the same first line of its section with a colon:

subject_definitions: define each referenced content with a stable label, one per line. Use <Subject N> for reusable visible content (person / object / environment / clothing / style / action), <Picture N> for a reference image used as a concrete frame or shot-planning anchor, <Video N> for a reference video, <Audio N> for a reference audio. Keep the exact same label meaning across the six sections. If <Picture N>/<Video N> only sources another item, cite it inside that item's line.

summary: state the task type, the target video, and the main reference relationships.

retention_analysis: explain how each referenced item is preserved, transferred, or reused in the target video.

detailed_description: describe every shot in playback order — composition, subject appearance and position, environment and lighting, actions and state changes, camera movement, dialogue, and diegetic sound. Start each shot with [Shot 1], [Shot 2] ... and give strictly increasing cut time on every shot after the first, e.g. "[Shot 2] At 00:03.500, the camera cuts to ...". Express camera motion naturally as type + amplitude + speed (e.g. "the camera pushes in with small amplitude at slow speed ...", "the camera pans right with large amplitude at fast speed ..."). Use stable speaker IDs such as (S1), (S2); wrap only the verbatim spoken content in <d>[Language] original text</d>; for a voiceover say "says in an off-screen voiceover ... while his lips remain completely closed". Put text visible on screen inside English double quotation marks, verbatim.

overall_soundscape: 1-4 English sentences on ambient, physical-action, and non-verbal human sound across the whole video. Do not repeat dialogue, singing, or music. Use N/A only for complete silence.

non_diegetic_music: 1-3 English sentences on background music the characters cannot hear — instrumentation, tempo, rhythm, dynamics. No mood words. N/A if none.

Rules: write all six sections in English. Keep reference labels identical across sections. Avoid plot summaries. In detailed_description, explicitly establish the starting composition, subject appearance/position, and the exact points where referenced content appears or takes effect. Do not pad.`;

/**
 * 镜头语言选法（运镜 / 焦点）——独立于上面 Ref2VA 格式规范的「另一类」系统提示词。
 * 只负责「每个镜头怎么选一个注意力焦点（运镜或焦点二选一）」；与格式/结构规范分开，二者拼接使用。
 */
const CAMERA_LANGUAGE = `## Camera Language & Focus — selection guide (a separate category from the Ref2VA format rules)

IMPORTANT: Not every shot needs a camera move or a focus technique. Keep most shots plain and stable; deploy a camera move or focus shift deliberately to land an emotional beat or steer the eye. Contrast is the point—one technique shot stands out because the shots around it are calm. If a shot is a simple coverage or a quiet exchange, describe it plainly with a static camera and neutral focus.

### Camera moves (state as type + amplitude + speed). Pick the move that matches the feeling:
- Push In — USE to lean into a character's emotion, raise tension, or spotlight a detail. EFFECT: intimacy, rising dread.
- Pull Out — USE to reveal new context/scale or isolate a lone figure. EFFECT: recontextualizes; finality or loneliness.
- Pan — USE to sweep an environment, connect two subjects, or follow a moving subject. EFFECT: spatial reveal, continuity, POV.
- Tilt — USE for vertical scale. EFFECT: down = fate/doom, up = smallness/awe.
- Dolly / Tracking — USE for immersion or to follow a subject into the scene. EFFECT: cinematic gravity, "being there".
- Crane / Pedestal — USE for grandeur or a new viewpoint that repaints the scene. EFFECT: expansive or elevating.
- Dolly Zoom (dolly out + zoom in) — USE for vertigo, overwhelm, a world closing in. EFFECT: the subject holds a fixed size while the background compresses toward them.
- Whip Pan — USE for a fast beat or a hard cut. EFFECT: kinetic energy, whiplash, instant refocus.
- Handheld / Shake — USE for urgency, chaos, subjective panic. EFFECT: immediacy, instability.
- Static — USE to calm, to sit with a moment, to make the audience stop. EFFECT: stillness, a held breath; makes the silence around it louder.

### Focus techniques. Pick to steer where the eye lands:
- Shallow / selective focus — USE to isolate one subject from a busy scene. EFFECT: the eye is pinned to the in-focus subject.
- Rack focus — USE to move attention between two subjects inside one shot. EFFECT: reframes the scene without a cut.
- Deep focus — USE to show several planes of action at once. EFFECT: audience sees everything; staging replaces cuts.
- Soft focus — USE to mark a dream / memory / flashback. EFFECT: dreamlike, slightly unreal.
- Split diopter — USE when two planes must both be sharp (two characters). EFFECT: impossible image, both readable at once.
- Tilt-shift / miniature — USE for a stylized toy-village look or deliberate artifice. EFFECT: uncanny miniature perspective.
- Bokeh / wide-aperture separation — USE to lift a subject against a glowing background. EFFECT: clean separation, romantic or lonely mood.
- Pull to infinity / macro close — USE to emphasize open space or a critical detail. EFFECT: disorientation, or extreme close focus.

### Rules
- One shot = one focal point: a camera move OR a focus shift, not both fighting for the eye.
- Prefer technique shots for story beats; keep neutral shots plain. If a shot is just a simple wide or a two-shot exchange, describe it plainly. Not every shot needs a move/focus.
- State camera motion as type + amplitude + speed; state focus explicitly (shallow depth of field / rack focus / deep focus).
- Match the move to the emotion: slow + small = tension/intimacy; fast + large = energy/surprise.`;

/** 剧情注入上限（生成与确认弹窗预览共用同一常量，保证「展示 = 实际注入」） */
const H3_EPISODE_MAX = 1500;

/** 资产档案一行描述：角色=身份+长相+性格，场景=场景概览，服装=服装描述 */
function descOfAsset(a) {
  if (a.type === 'character') {
    const app = a.appearance_prompt || a.prompt || '';
    const per = a.personality_prompt ? `性格：${a.personality_prompt}` : '';
    const role = a.description ? `身份：${a.description}` : '';
    return [role, app, per].filter(Boolean).join('；');
  }
  if (a.type === 'scene') return a.scene_overview_prompt || a.prompt || '';
  if (a.type === 'costume') return a.costume_prompt || a.prompt || '';
  return a.prompt || '';
}

/** 参考资产清单段（生成与确认弹窗预览共用）。a._note 有值时追加括注（单镜模式标注媒体角色）。 */
function assetSectionText(assets = []) {
  const lines = assets.length > 0
    ? assets.map((a, i) => `${i + 1}. ${a.type} "${a.name}"${descOfAsset(a) ? '：' + descOfAsset(a) : ''}${a._note ? `（${a._note}）` : ''}`).join('\n')
    : '（无）';
  return `在 subject_definitions 里为每个被参考的对象定义 <Subject N>/<Picture N>；对角色，必须写明**身份 + 性格 + 长相**——这是谁、什么性子、长什么样，跨镜的表演/气度靠它保持一致：
${lines}`;
}

/**
 * 单个分镜的脚本细节行——把镜头脚本的全部字段拼进提示词
 * （标题/内容/对白/运镜/情绪/情绪变化/表情/连续性参考/时长/画面提示词/绑定角色·场景·服装）。
 * character_name/scene_name/costume_name 由调用方按绑定 id 解析成名字后传入（scenes 表只存 id）。
 * 生成（buildH3UserPrompt）与确认弹窗预览（promptPreview case 'h3'）共用同一拼装。
 */
function shotScriptLine(s, i) {
  const parts = [
    `标题:${s.title || ''}`,
    `内容:${s.description || ''}`,
    s.dialogue ? `对白:${s.dialogue}` : '',
    s.camera ? `镜头:${s.camera}` : '',
    s.mood ? `情绪:${s.mood}` : '',
    s.emotion_change ? `情绪变化:${s.emotion_change}` : '',
    s.expression ? `表情:${s.expression}` : '',
    s.ref_prev_end ? '参考上一镜结束帧' : '',
    s.ref_next_start ? '参考下一镜起始帧' : '',
    `时长:${s.duration || 5}s`,
    s.prompt ? `画面提示词:${s.prompt}` : '',
    s.character_name ? `角色:${s.character_name}` : '',
    s.scene_name ? `场景:${s.scene_name}` : '',
    s.costume_name ? `服装:${s.costume_name}` : '',
  ].filter(Boolean);
  return `  ${i + 1}. ${parts.join(' | ')}`;
}

/**
 * H3 用户提示的组成块（剧集与剧情 / 可用参考资产 / 分镜脚本）——
 * 生成（buildH3UserPrompt）与确认弹窗分块预览（promptPreview case 'h3'）共用，
 * 保证「弹窗展示的分块 = 实际注入的文本」。
 * @returns {Array<{key, title, text}>}
 */
function buildH3PromptBlocks(episode, shots = [], assets = []) {
  return [
    {
      key: 'episode',
      title: '剧集与剧情',
      text: `剧集：${episode?.title || ''}${episode?.content ? `\n剧情：${String(episode.content).slice(0, H3_EPISODE_MAX)}` : ''}`,
    },
    { key: 'assets', title: '可用参考资产', text: assetSectionText(assets) },
    {
      key: 'shots',
      title: shots.length === 1 ? '本镜脚本细节' : '分镜列表（为每一个分镜生成一个独立的 Ref2VA 提示词）',
      text: shots.length === 0 ? '（无）' : shots.map((s, i) => shotScriptLine(s, i)).join('\n'),
    },
  ];
}

/** 输出要求段（用户提示尾部；确认弹窗预览也展示，保持组成完整） */
const H3_OUTPUT_INSTRUCTION = `请为上面每个分镜各写一个 Ref2VA 提示词，返回 JSON 数组（与分镜一一对应、顺序一致）：
[{"index": 0, "h3_prompt": "..."}]
要求：h3_prompt 严格用六段式（subject_definitions/summary/retention_analysis/detailed_description/overall_soundscape/non_diegetic_music），全英文（对白/画面文字保留原文），参考标签跨段一致。每个分镜的「情绪」与「情绪变化」是镜头语言依据：在 detailed_description 里选的运镜 / 焦点手法要匹配该镜情绪（压抑紧张→慢+小/浅景深，爆发决绝→快+大/甩摇等），见上面的 Camera Language & Focus 选法。若分镜标了「参考上一镜结束帧」，在 detailed_description 明确本镜从上一镜结束帧接续（构图/主体/光照延续）；若标了「参考下一镜起始帧」，明确本镜在下一镜起始帧落点（本镜末帧衔接下一镜首帧）。`;

/**
 * 按分镜行内容拼装用户提示：给 LLM 剧集剧情 + 可用参考资产 + 全部脚本细节，要求返回 JSON 数组 [{index, h3_prompt}]。
 * @param {{title:string, content?:string}} episode
 * @param {Array<{title:string, description?:string, dialogue?:string, camera?:string, duration?:number, prompt?:string, mood?:string, emotion_change?:string, expression?:string, ref_prev_end?:string, ref_next_start?:string, character_name?:string, scene_name?:string, costume_name?:string}>} shots
 * @param {Array<{type:string, name:string, prompt?:string, appearance_prompt?:string, scene_overview_prompt?:string, costume_prompt?:string, _note?:string}>} assets
 */
function buildH3UserPrompt(episode, shots, assets = []) {
  const blocks = buildH3PromptBlocks(episode, shots, assets);
  return `${blocks.map((b) => `${b.title}：\n${b.text}`).join('\n\n')}\n\n${H3_OUTPUT_INSTRUCTION}`;
}

module.exports = { H3_REF2VA_SYSTEM, CAMERA_LANGUAGE, H3_EPISODE_MAX, buildH3UserPrompt, buildH3PromptBlocks, assetSectionText, H3_OUTPUT_INSTRUCTION };
