const { db } = require('../db/sqlite');
const { v4: uuidv4 } = require('uuid');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const config = require('../config');

// 内存中存储渲染任务状态
const renderTasks = new Map();

module.exports = {
  // AI 自动合成：根据分镜+配音自动排版时间轴
  compose: async (req, res) => {
    const { projectId } = req.body;

    // 获取所有场景（分镜）
    const scenes = db.prepare(
      'SELECT * FROM scenes WHERE novel_id = ? ORDER BY scene_number ASC'
    ).all(projectId);

    // 获取所有音频资产
    const audioAssets = db.prepare(
      "SELECT * FROM assets WHERE novel_id = ? AND type = 'audio'"
    ).all(projectId);

    // 获取字幕（从场景描述中提取）
    const subtitles = db.prepare(
      "SELECT * FROM assets WHERE novel_id = ? AND type = 'subtitle'"
    ).all(projectId);

    // 自动排版
    let currentTime = 0;
    const clips = scenes.map((s, i) => {
      const duration = s.duration || 5;
      const clip = {
        id: s.id,
        name: s.title || `分镜 ${i + 1}`,
        start: currentTime,
        duration,
        sceneNumber: s.scene_number,
        file_path: s.animation_path || s.image_path,
      };
      currentTime += duration;
      return clip;
    });

    const audioClips = audioAssets.map((a, i) => ({
      id: a.id,
      name: a.name,
      start: clips[i]?.start || 0,
      duration: clips[i]?.duration || a.metadata?.duration || 5,
      type: a.sub_type === 'bgm' ? 'bgm' : 'dialogue',
      file_path: a.file_path,
    }));

    const subtitleClips = subtitles.map((s, i) => ({
      id: s.id,
      text: s.description || s.name,
      start: clips[i]?.start || 0,
      duration: clips[i]?.duration || 5,
    }));

    res.json({ clips, audio: audioClips, subtitles: subtitleClips });
  },

  // FFmpeg 渲染
  render: (req, res) => {
    const { projectId, clips, audioClips, subtitleClips } = req.body;
    const taskId = uuidv4();
    const downloadDir = path.resolve(__dirname, '..', config.downloadDir);

    if (!fs.existsSync(downloadDir)) {
      fs.mkdirSync(downloadDir, { recursive: true });
    }

    const outputPath = path.join(downloadDir, `${taskId}.mp4`);
    const uploadDir = path.resolve(__dirname, '..', config.uploadDir);

    renderTasks.set(taskId, { status: 'processing', progress: 0, downloadUrl: null });

    // 构建 FFmpeg 命令
    // 简化版：使用 concat 协议拼接所有片段
    const concatFile = path.join(downloadDir, `${taskId}_concat.txt`);
    const fileEntries = clips
      .filter((c) => c.file_path)
      .map((c) => `file '${path.join(uploadDir, path.basename(c.file_path || ''))}'`)
      .join('\n');
    fs.writeFileSync(concatFile, fileEntries);

    const ffmpegCmd = `ffmpeg -y -f concat -safe 0 -i "${concatFile}" -c:v libx264 -preset medium -crf 23 -pix_fmt yuv420p "${outputPath}"`;

    const ffmpeg = exec(ffmpegCmd, { timeout: 600000 });

    ffmpeg.stderr.on('data', (data) => {
      // 从 stderr 解析进度
      const match = data.match(/time=(\d+):(\d+):(\d+\.\d+)/);
      if (match && clips.length > 0) {
        const hours = parseInt(match[1]);
        const minutes = parseInt(match[2]);
        const seconds = parseFloat(match[3]);
        const currentSeconds = hours * 3600 + minutes * 60 + seconds;
        const totalDuration = clips.reduce((sum, c) => sum + c.duration, 0);
        const progress = Math.min(95, Math.round((currentSeconds / totalDuration) * 100));
        renderTasks.set(taskId, { ...renderTasks.get(taskId), progress });
      }
    });

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        renderTasks.set(taskId, {
          status: 'done',
          progress: 100,
          downloadUrl: `/downloads/${taskId}.mp4`,
        });
      } else {
        renderTasks.set(taskId, {
          status: 'error',
          progress: 0,
          error: `FFmpeg 退出码: ${code}`,
        });
      }
      // 清理临时文件
      try { fs.unlinkSync(concatFile); } catch {}
    });

    ffmpeg.on('error', (err) => {
      renderTasks.set(taskId, { status: 'error', progress: 0, error: err.message });
    });

    res.json({ taskId, status: 'processing' });
  },

  // 查询渲染状态
  renderStatus: (req, res) => {
    const task = renderTasks.get(req.params.taskId);
    if (!task) return res.status(404).json({ error: '任务未找到' });
    res.json(task);
  },
};
