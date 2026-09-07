/**
 * 参考音色路由（音频固定在 ComfyUI input/exampleAudio）
 * GET /api/voice-references        → 目录清单 + 每个音频的音色介绍
 * GET /api/voice-references/audio?file=xxx.wav → 音频试听：优先走 ComfyUI /view API，失败回退本地文件流
 *
 * 注：本机 ComfyUI 的 /internal/files/input 只列 input 根目录（不递归子目录），
 * object_info 组合框也只扫各自节点目录，故清单由 studio 直接读 exampleAudio 目录（路径可配置）。
 */
const { Router } = require('express');
const axios = require('axios');
const path = require('path');
const voiceReferenceService = require('../services/voiceReferenceService');

const router = Router();

router.get('/', (req, res) => {
  res.json({ success: true, ...voiceReferenceService.listVoiceReferences() });
});

router.get('/audio', async (req, res) => {
  // 只取纯文件名，防目录穿越
  const file = path.basename(String(req.query.file || ''));
  if (!file) return res.status(400).json({ success: false, error: '缺少 file 参数' });

  // 1) ComfyUI /view API（type=input + subfolder=exampleAudio）
  const base = voiceReferenceService.comfyBaseUrl();
  if (base) {
    try {
      const r = await axios.get(`${base}/view`, {
        params: { filename: file, subfolder: 'exampleAudio', type: 'input' },
        responseType: 'stream',
        timeout: 15000,
        maxContentLength: 100 * 1024 * 1024,
      });
      res.setHeader('Content-Type', r.headers['content-type'] || voiceReferenceService.contentTypeOf(file));
      r.data.pipe(res);
      return;
    } catch {
      // ComfyUI 不可达或文件不在其视图内 → 回退本地
    }
  }

  // 2) 本地 exampleAudio 目录兜底
  const abs = voiceReferenceService.resolveVoiceFile(file);
  if (!abs) return res.status(404).json({ success: false, error: '音色文件不存在（exampleAudio 目录或 ComfyUI 中均未找到）' });
  res.setHeader('Content-Type', voiceReferenceService.contentTypeOf(abs));
  res.sendFile(abs);
});

module.exports = router;
