/**
 * 视频合成服务：读取分镜+音频，编排时间轴，FFmpeg 合成
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const config = require('../config');
const { ensureLocalFile, fsPathFromWeb } = require('./fileStorage');

/**
 * 运行 ffmpeg 命令（spawn，不捕获子进程管道输出）
 * @returns {Promise<void>}
 */
function runFfmpeg(args, { timeout = 120000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn('ffmpeg', args, { stdio: 'ignore', timeout });
    child.on('error', (err) => reject(err));
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg 退出码 ${code}`));
    });
  });
}

/** ffprobe 取媒体时长（秒）；失败返回 null */
async function ffprobeDur(srcPath) {
  return new Promise((resolve) => {
    const child = spawn('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', srcPath], { stdio: ['ignore', 'pipe', 'ignore'] });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.on('error', () => resolve(null));
    child.on('close', (code) => {
      if (code !== 0) return resolve(null);
      const d = parseFloat(String(out || '').trim());
      resolve(isFinite(d) && d > 0 ? d : null);
    });
  });
}

/**
 * 将字幕文本转为 .ass 字幕文件（用于 ffmpeg subtitles filter 烧录）
 * @param {Array<{text: string, start: number, duration: number}>} subtitleClips
 * @param {string} assPath 输出路径
 */
function buildAss(subtitleClips, assPath) {
  const lines = [
    '[Script Info]',
    'ScriptType: v4.00+',
    'PlayResX: 1280',
    'PlayResY: 720',
    'WrapStyle: 2',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    'Style: Default,Microsoft YaHei,36,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,2,1,2,40,40,40,1',
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];
  const fmt = (sec) => {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return `${String(h).padStart(1, '0')}:${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
  };
  for (const s of subtitleClips) {
    if (!s.text) continue;
    const start = Math.max(0, s.start || 0);
    const dur = Math.max(0.5, s.duration || 3);
    // 长文本自动按 20 字折行，避免超出屏幕
    const text = String(s.text).replace(/\r?\n/g, ' ').replace(/\\N/g, '');
    const chunks = [];
    for (let i = 0; i < text.length; i += 20) chunks.push(text.slice(i, i + 20));
    lines.push(`Dialogue: 0,${fmt(start)},${fmt(start + dur)},Default,,0,0,0,,${chunks.join('\\N')}`);
  }
  fs.writeFileSync(assPath, lines.join('\n'), 'utf-8');
  return assPath;
}

/**
 * 将 web 路径/网络 URL 解析为 ffmpeg 可读的本地路径
 * @returns {Promise<{path: string, cleanup: boolean}>}
 */
async function resolveMedia(src, destDir) {
  if (!src) return { path: '', cleanup: false };
  if (/^https?:\/\//i.test(src)) return ensureLocalFile(src, destDir);
  return { path: fsPathFromWeb(src), cleanup: false };
}

/**
 * clip.transition → ffmpeg xfade transition 名映射
 * （xfade 无原生 zoomout，回退 fade；未知 key 走硬切）
 */
const XFADE_MAP = {
  fade: 'fade',
  dissolve: 'dissolve',
  wipe_left: 'wipeleft',
  wipe_right: 'wiperight',
  zoom_in: 'zoomin',
  zoom_out: 'fade',
};

/**
 * 构建 xfade 滤镜链（替代 concat demuxer 硬切，实现真实交叉过渡）
 * segs 每项须含 { duration, transition }（transition 为该段「出口」过渡）
 * offset 计算：acc 为截止前段的输出累计时长，xfade offset = acc - T（重叠）
 * 输出总时长 = Σduration - Σ(非末尾转场 T)
 * @returns {{filterComplex: string, finalLabel: string, total: number}}
 */
function buildTransitionFilter(segs, transitionDuration) {
  const T = Math.min(2, Math.max(0.2, transitionDuration || 0.5));
  const chains = [];
  let acc = segs[0].duration;
  let prev = '[0:v]';
  for (let i = 1; i < segs.length; i++) {
    const name = XFADE_MAP[segs[i - 1].transition];
    if (name) {
      const offset = acc - T;
      chains.push(`${prev}[${i}:v]xfade=transition=${name}:duration=${T.toFixed(3)}:offset=${offset.toFixed(3)}[vx${i}]`);
      prev = `[vx${i}]`;
      acc = acc + segs[i].duration - T;
    } else {
      // 无转场：concat 滤镜硬切顺连（保持同帧率/分辨率即可）
      chains.push(`${prev}[${i}:v]concat=n=2:v=1:a=0[vc${i}]`);
      prev = `[vc${i}]`;
      acc += segs[i].duration;
    }
  }
  return { filterComplex: chains.join(';'), finalLabel: prev, total: acc };
}

/**
 * AI 自动编排：按分镜顺序 + 音频 + 字幕生成时间轴
 * transitionDuration: 转场时长（秒），默认 0.5
 */
function composeTimeline(projectId, { transitionDuration = 0.5 } = {}) {
  const scenes = db.prepare(
    'SELECT * FROM scenes WHERE project_id = ? ORDER BY episode_id, scene_number'
  ).all(projectId);
  const audioAssets = db.prepare(
    "SELECT * FROM assets WHERE project_id = ? AND type = 'audio'"
  ).all(projectId);

  let t = 0;
  const clips = scenes.map((s) => {
    const clip = {
      id: s.id,
      name: s.title || `分镜 ${s.scene_number}`,
      start: t,
      duration: s.duration || 5,
      sceneNumber: s.scene_number,
      file_path: s.video_path || s.image_path || '',
      media_type: s.video_path ? 'video' : 'image', // H3 视频片段 vs 静态图
      transition: 'none',
    };
    // 有转场的片段（出口过渡）与其后一段重叠 transitionDuration，start 后移
    const td = Number(transitionDuration) || 0.5;
    const overlap = clip.transition !== 'none' ? td : 0;
    t += clip.duration - overlap;
    return clip;
  });

  const audioClips = audioAssets.map((a, i) => {
    let meta = {};
    try { meta = JSON.parse(a.metadata || '{}'); } catch {}
    return {
      id: a.id,
      name: a.name,
      start: clips[i]?.start || 0,
      duration: clips[i]?.duration || 5,
      type: meta.sub_type === 'bgm' ? 'bgm' : 'dialogue',
      file_path: a.file_path,
    };
  });

  const subtitleClips = scenes.map((s, i) => ({
    id: `sub_${s.id}`,
    text: s.dialogue || s.description || '',
    start: clips[i]?.start || 0,
    duration: clips[i]?.duration || 5,
  })).filter((s) => s.text);

  return {
    totalDuration: t,
    clips,
    audio: audioClips,
    subtitles: subtitleClips,
    transitionDuration: Number(transitionDuration) || 0.5,
  };
}

/**
 * FFmpeg 渲染合成（使用网络/本地图片生成静态视频 + 转场拼接）
 * transitionDuration: 转场时长（秒），默认 0.5
 * onProgress: (percent, message) 进度回调
 */
async function render({ projectId, clips = [], audioClips = [], subtitleClips = [], transitionDuration = 0.5, onProgress = () => {} }) {
  const taskId = uuidv4();
  const outputPath = path.join(config.downloadDir, `${taskId}.mp4`);
  const td = Math.min(2, Math.max(0.2, Number(transitionDuration) || 0.5));

  // 检查 ffmpeg
  try {
    await runFfmpeg(['-version'], { timeout: 15000 });
  } catch (e) {
    throw new Error('未检测到 FFmpeg，请先安装并加入 PATH');
  }

  // 对有 file_path 的片段生成图片→视频
  const segs = clips.filter((c) => c.file_path);
  if (segs.length === 0) {
    throw new Error('没有可合成的片段，请先生成分镜画面');
  }

  // 逐段生成视频片段
  const segDir = path.join(config.downloadDir, `${taskId}_seg`);
  fs.mkdirSync(segDir, { recursive: true });

  const segPaths = [];
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    const dur = Math.max(1, seg.duration || 5);
    const segOut = path.join(segDir, `seg${i}.mp4`);
    try {
      // 网络 URL 先下载到本地（OSS 签名 URL 有时效 + ffmpeg 直读 https 不稳定）
      const src = await ensureLocalFile(seg.file_path, segDir);
      const isVideo = seg.media_type === 'video' || /\.(mp4|mov|webm|mkv|avi)$/i.test(src.path);
      let args;
      if (isVideo) {
        // H3 等真实视频片段：去掉 -loop 1（会被 mov 解复用拒），时长取 min(实际, dur)，统一规格便于拼接
        const realDur = await ffprobeDur(src.path);
        const t = realDur ? Math.min(realDur, dur) : dur;
        args = [
          '-y', '-i', src.path,
          '-t', String(t),
          '-vf', 'scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2',
          '-r', '24', '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-pix_fmt', 'yuv420p', segOut,
        ];
      } else {
        args = [
          '-y', '-loop', '1', '-i', src.path,
          '-t', String(dur),
          '-vf', 'scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2',
          '-r', '24', '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-pix_fmt', 'yuv420p', segOut,
        ];
      }
      await runFfmpeg(args, { timeout: 120000 });
      if (src.cleanup) { try { fs.unlinkSync(src.path); } catch {} }
      segPaths.push(segOut);
    } catch (e) {
      console.warn(`[Video] 片段 ${i} 渲染失败，跳过: ${e.message}`);
    }
  }

  if (segPaths.length === 0) {
    throw new Error('所有片段渲染失败');
  }
  onProgress(40, `片段生成完成 ${segPaths.length} 段，开始拼接...`);

  const concatOut = path.join(segDir, 'concat.mp4');
  // 有转场（≥2 段且有非 none 转场）→ xfade 滤镜链；否则回退 concat demuxer（硬切）
  const hasTransition = segPaths.length >= 2 && clips.some((c) => c.file_path && c.transition && c.transition !== 'none');
  try {
    if (hasTransition) {
      const { filterComplex, finalLabel } = buildTransitionFilter(segs, td);
      await runFfmpeg([
        '-y',
        ...segPaths.flatMap((p) => ['-i', p]),
        '-filter_complex', filterComplex,
        '-map', finalLabel, '-r', '24',
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '23', '-pix_fmt', 'yuv420p', concatOut,
      ], { timeout: 600000 });
    } else {
      const listFile = path.join(segDir, 'list.txt');
      const lines = segPaths.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n');
      fs.writeFileSync(listFile, lines);
      await runFfmpeg([
        '-y', '-f', 'concat', '-safe', '0', '-i', listFile,
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-pix_fmt', 'yuv420p', concatOut,
      ], { timeout: 300000 });
    }
  } catch (e) {
    // xfade 失败 → 回退 concat demuxer（硬切，保证出片不崩）
    console.warn(`[Video] 转场拼接失败，回退硬切: ${e.message}`);
    try {
      const listFile = path.join(segDir, 'list.txt');
      const lines = segPaths.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n');
      fs.writeFileSync(listFile, lines);
      await runFfmpeg([
        '-y', '-f', 'concat', '-safe', '0', '-i', listFile,
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-pix_fmt', 'yuv420p', concatOut,
      ], { timeout: 300000 });
    } catch (e2) {
      try { fs.rmSync(segDir, { recursive: true, force: true }); } catch {}
      throw new Error(`拼接失败: ${e2.message}`);
    }
  }
  onProgress(70, '拼接完成，正在合成字幕/音频...');

  // ── Final pass: 字幕烧录 + 音频混流 ──
  const localAudio = [];
  try {
    // 下载/定位音频文件
    for (const a of audioClips || []) {
      if (!a.file_path) continue;
      try {
        const r = await resolveMedia(a.file_path, segDir);
        if (r.path) localAudio.push({ clip: a, path: r.path, cleanup: r.cleanup });
      } catch (e) {
        console.warn(`[Video] 音频 ${a.name} 处理失败，跳过: ${e.message}`);
      }
    }
  } catch (e) { /* ignore */ }

  const needSubs = (subtitleClips || []).some((s) => s.text && s.duration > 0);
  if (localAudio.length > 0 || needSubs) {
    const args = ['-y', '-i', concatOut];
    localAudio.forEach((a) => args.push('-i', a.path));

    // 组装 filter_complex
    const chains = [];
    // 视频链
    if (needSubs) {
      const assPath = path.join(segDir, 'subs.ass');
      buildAss(subtitleClips, assPath);
      // Windows 下 subtitles filter 路径需转义（冒号 -> \:），且用 / 分隔
      const assFilterPath = assPath.replace(/\\/g, '/').replace(/:/g, '\\:');
      chains.push(`[0:v]subtitles='${assFilterPath}'[vout]`);
    } else {
      chains.push('[0:v]null[vout]');
    }
    // 音频链：每个音轨 adelay 对齐到 start，再 amix 混流
    if (localAudio.length > 0) {
      const mixInputs = [];
      localAudio.forEach((a, idx) => {
        const inIdx = idx + 1; // 0 = 视频
        const delayMs = Math.round((a.clip.start || 0) * 1000);
        const dur = Math.max(1, a.clip.duration || 5);
        const label = `a${idx}`;
        chains.push(`[${inIdx}:a]adelay=${delayMs}|${delayMs},apad,atrim=0:${(delayMs / 1000 + dur).toFixed(2)}[${label}]`);
        mixInputs.push(`[${label}]`);
      });
      if (mixInputs.length === 1) {
        chains.push(`${mixInputs[0]}volume=1.0[aout]`);
      } else {
        chains.push(`${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:dropout_transition=0,volume=1.0[aout]`);
      }
    }

    const filterComplex = chains.join(';');
    const mapArgs = needSubs || localAudio.length > 0
      ? ['-map', '[vout]', ...(localAudio.length > 0 ? ['-map', '[aout]'] : [])]
      : [];
    try {
      await runFfmpeg([
        '-y', ...args,
        '-filter_complex', filterComplex,
        ...mapArgs,
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-pix_fmt', 'yuv420p',
        ...(localAudio.length > 0 ? ['-c:a', 'aac', '-b:a', '192k', '-shortest'] : []),
        outputPath,
      ], { timeout: 600000 });
    } catch (e) {
      // 音频/字幕 pass 失败则回退到无增强的 concat 结果
      console.warn(`[Video] 最终合成失败，回退到纯画面版本: ${e.message}`);
      try { fs.copyFileSync(concatOut, outputPath); } catch {}
    } finally {
      localAudio.forEach((a) => { if (a.cleanup) { try { fs.unlinkSync(a.path); } catch {} } });
    }
  } else {
    try { fs.copyFileSync(concatOut, outputPath); } catch {}
  }
  onProgress(90, '最终合成完成，正在写入输出文件...');

  // 清理临时目录
  try { fs.rmSync(segDir, { recursive: true, force: true }); } catch {}
  onProgress(100, '渲染完成');

  // 落一条渲染日志（视频历史版本）
  const renderSummary = `${segs.length} 个片段 · ${(audioClips || []).length} 条音频 · ${(subtitleClips || []).length} 条字幕`.slice(0, 200);
  try {
    const genLog = require('./generationLogService');
    genLog.log({
      project_id: projectId || '', content_type: 'video', target_type: 'project', target_id: projectId || '',
      result_path: `/downloads/${taskId}.mp4`,
      summary: renderSummary,
      provider: 'ffmpeg', model: 'FFmpeg 合成',
    });
  } catch (e) { console.warn('[GenLog] 视频渲染记录失败:', e.message); }
  // 自动入库：成片 → video 资产（每次渲染新行）
  try {
    const { registerFinalVideo } = require('./assetAutoCreator');
    registerFinalVideo({ projectId: projectId || '', url: `/downloads/${taskId}.mp4`, summary: renderSummary, taskId });
  } catch (e) { console.warn('[AutoAsset] 成片入库失败:', e.message); }

  return { taskId, downloadUrl: `/downloads/${taskId}.mp4` };
}

module.exports = { composeTimeline, render };
