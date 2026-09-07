import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, statSync, openSync, readSync, closeSync, writeFileSync, existsSync, appendFileSync, mkdirSync } from 'node:fs';
import Database from 'better-sqlite3';

const INBOX  = 'D:/Projects/QoderProjects/小说生成动画片/data/lark-inbox.ndjson';
const STATE  = 'D:/Projects/QoderProjects/小说生成动画片/data/lark-bot-state.json';
const LOG    = 'D:/Projects/QoderProjects/小说生成动画片/data/lark-bot.log';
const MIRROR = 'D:/Projects/QoderProjects/小说生成动画片/data/手机会话记录.md';
const REPLY_TMP = 'D:/Projects/QoderProjects/小说生成动画片/data/lark-reply-tmp.txt';
const SHOT_DIR = 'D:/Projects/QoderProjects/小说生成动画片/data/shots';
const PROJECT = 'D:/Projects/QoderProjects/小说生成动画片';
const NODE   = 'D:/Program Files/nodejs/node.exe';
const LARK_RUNJS = 'C:/Users/chen/AppData/Roaming/npm/node_modules/@larksuite/cli/scripts/run.js';
const CODEX  = 'C:/Program Files/WindowsApps/OpenAI.Codex_26.803.5235.0_x64__2p2nqsd0c76g0/app/resources/codex.exe';
const STATE_DB = 'C:/Users/chen/.codex/state_5.sqlite';
// 展示会话：桌面“最近聊天”里显示的就是它（只做显示/置顶，不用于生成）
const PHONE_THREAD = '019fdf2d-d70d-7232-83c0-14ba4c7b90d3';
// 引擎会话：机器人实际续接它来生成回复（避免和桌面 App 打开展示会话时抢写锁）
const ENGINE_THREAD = '019fdfb5-02e6-75d2-94b3-27ed3d383e00';
const TYPING_EMOJI = 'Typing';

function fmt(ms) {
  const d = new Date(Number(ms));
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

let processed = new Set();
try { if (existsSync(STATE)) processed = new Set(JSON.parse(readFileSync(STATE, 'utf8'))); } catch {}
let pos = 0;
try { if (existsSync(INBOX)) pos = statSync(INBOX).size; } catch {}
let buffer = '';
let queue = Promise.resolve();

function persist() { try { writeFileSync(STATE, JSON.stringify([...processed])); } catch {} }
function log(msg) { try { appendFileSync(LOG, new Date().toISOString() + ' ' + msg + '\n'); } catch {} }

function mirror(who, text) {
  try {
    const t = fmt(Date.now());
    const tag = who === 'user' ? '📱 手机（陈林辉）' : '🤖 机器人（助手回复）';
    appendFileSync(MIRROR, `\n**${t} · ${tag}**\n\n> ${String(text).replace(/\n/g, '\n> ')}\n`);
  } catch (e) { log('mirror-fail ' + e.message); }
}

// 每次 codex exec resume 之后，CLI 会把线程 source 改回 exec，
// 这里重新把它提升成 vscode 并置顶，使其显示在桌面“最近聊天”里。
function promotePhoneThread(previewText) {
  try {
    const db = new Database(STATE_DB, { timeout: 8000 });
    const now = Date.now();
    const nowS = Math.floor(now / 1000);
    db.prepare(`UPDATE threads SET source='vscode', title=?, preview=?, updated_at=?, updated_at_ms=?, recency_at=?, recency_at_ms=? WHERE id=?`)
      .run('📱 手机聊天', String(previewText || '').slice(0, 200), nowS, now, nowS, now, PHONE_THREAD);
    db.close();
    log('promoted ' + PHONE_THREAD);
    return true;
  } catch (e) {
    log('promote-fail ' + e.message);
    return false;
  }
}

function lark(args, timeoutMs) {
  return new Promise((resolve) => {
    const child = spawn(NODE, [LARK_RUNJS, ...args], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let out = ''; let err = '';
    child.stdout.on('data', d => (out += d));
    child.stderr.on('data', d => (err += d));
    const timer = setTimeout(() => { try { child.kill(); } catch {} }, timeoutMs || 90000);
    child.on('close', code => { clearTimeout(timer); resolve({ code, out, err }); });
  });
}

async function codexReply(content) {
  const prompt = [
    '你是运行在用户电脑上的 Codex 助手，现在通过飞书和用户对话。',
    '请用简体中文、口语化、简洁地回复用户刚刚发来的消息。',
    '要求：只输出你要发送给用户的那条回复内容本身；不要调用任何工具；不要输出解释、代码块标记或 Markdown 标题。回复要自然友好，像日常聊天。如果信息不足，直接说明并引导用户补充。',
    '',
    '用户刚刚发来的消息：' + content,
  ].join('\n');
  try {
    if (existsSync(REPLY_TMP)) { try { writeFileSync(REPLY_TMP, ''); } catch {} }
    // 续接引擎会话生成回复（展示会话只负责显示，避免写锁冲突）
    const r = spawnSync(CODEX, ['exec', 'resume', ENGINE_THREAD, '--skip-git-repo-check', '-o', REPLY_TMP, prompt], { timeout: 300000, windowsHide: true, encoding: 'utf8' });
    if (r.error) throw r.error;
    const txt = existsSync(REPLY_TMP) ? readFileSync(REPLY_TMP, 'utf8').trim() : '';
    promotePhoneThread(txt);
    return txt || '（抱歉，暂时没有生成回复内容，请稍后在电脑 Codex 里找我。）';
  } catch (e) {
    log('codex-fail ' + e.message);
    promotePhoneThread('（回复生成失败）');
    return '⚠️ 自动回复暂时失败（' + (e.code || e.message || '未知错误') + '），请稍后在电脑 Codex 里找我。';
  }
}

// 截取整个屏幕，保存 PNG，返回文件路径；失败返回 null
function takeScreenshot() {
  try {
    if (!existsSync(SHOT_DIR)) { mkdirSync(SHOT_DIR, { recursive: true }); }
    const file = `${SHOT_DIR}/screen-${Date.now()}.png`;
    const ps = [
      'Add-Type -AssemblyName System.Windows.Forms',
      'Add-Type -AssemblyName System.Drawing',
      '$bounds = [System.Windows.Forms.SystemInformation]::VirtualScreen',
      '$bmp = New-Object System.Drawing.Bitmap $bounds.Width, $bounds.Height',
      '$g = [System.Drawing.Graphics]::FromImage($bmp)',
      '$g.CopyFromScreen($bounds.Left, $bounds.Top, 0, 0, $bmp.Size)',
      `$bmp.Save('${file}')`,
      '$g.Dispose(); $bmp.Dispose()',
    ].join('; ');
    const r = spawnSync('powershell.exe', ['-NoProfile', '-Command', ps], { timeout: 30000, windowsHide: true, encoding: 'utf8' });
    if (existsSync(file)) { log('shot-ok ' + file); return file; }
    log('shot-fail ' + (r.stderr || r.stdout || '').slice(0, 300));
    return null;
  } catch (e) {
    log('shot-fail ' + e.message);
    return null;
  }
}

// 上传图片到飞书，返回 image_key；失败返回 null
async function uploadImage(filePath) {
  try {
    const body = '{"image_type":"message"}';
    const bodyFile = 'data/img-body.json';
    writeFileSync(bodyFile, body, 'utf8');
    const r = await lark(['im', 'images', 'create', '--as', 'bot', '--data', '@' + bodyFile.replaceAll('\\', '/'), '--file', 'image=./data/shots/' + filePath.split(/[\\/]/).pop(), '--format', 'json'], 60000);
    try {
      const j = JSON.parse(r.out);
      if (j.ok && j.data && j.data.image_key) return j.data.image_key;
    } catch {}
    log('upload-fail ' + r.out.slice(0, 300));
    return null;
  } catch (e) {
    log('upload-fail ' + e.message);
    return null;
  }
}

// 发送图片消息（先上传拿 image_key，再用 markdown 引用）
async function sendImage(messageId, filePath) {
  try {
    const key = await uploadImage(filePath);
    if (!key) return false;
    const md = '![截图](' + key + ')';
    const sent = await lark(['im', '+messages-reply', '--as', 'bot', '--message-id', messageId, '--markdown', md, '--format', 'json'], 60000);
    if (!/"ok"\s*:\s*true/.test(sent.out)) { log('img-reply-fail ' + sent.out.slice(0, 300)); return false; }
    return true;
  } catch (e) {
    log('img-reply-fail ' + e.message);
    return false;
  }
}

async function handle(ev) {
  const messageId = ev.message_id;
  const content = String(ev.content || '');
  let reactionId = null;
  try {
    // 1. 在用户消息上挂“打字中”表情（类似小龙虾的输入状态）
    const react = await lark(['im', 'reactions', 'create', '--as', 'bot', '--message-id', messageId, '--data', JSON.stringify({ reaction_type: { emoji_type: TYPING_EMOJI } }), '--format', 'json'], 60000);
    try { reactionId = JSON.parse(react.out).data.reaction_id; } catch {}
    if (!reactionId) log('react-fail ' + react.out.slice(0, 300));

    // 2. 判断是否要截图
    const wantsShot = /截屏|截图|截个图|整个屏幕|屏幕截图/.test(content);

    // 3. 用 Codex 生成回复（续接同一个会话）
    const reply = await codexReply(content);

    // 4. 撤掉“打字中”表情
    if (reactionId) {
      const del = await lark(['im', 'reactions', 'delete', '--as', 'bot', '--message-id', messageId, '--reaction-id', reactionId, '--format', 'json'], 60000);
      if (!/"ok"\s*:\s*true/.test(del.out)) log('react-del-fail ' + reactionId + ' ' + del.out.slice(0, 300));
    }

    // 5. 如果要截图，先截屏并发图片
    if (wantsShot) {
      const shot = takeScreenshot();
      if (shot) {
        await sendImage(messageId, shot);
      }
    }

    // 6. 发送最终文字回复
    const sent = await lark(['im', '+messages-reply', '--as', 'bot', '--message-id', messageId, '--text', reply, '--format', 'json'], 60000);
    if (!/"ok"\s*:\s*true/.test(sent.out)) log('reply-fail ' + messageId + ' ' + sent.out.slice(0, 300));
    mirror('bot', reply);
    log('replied ' + messageId + ' <- ' + content.slice(0, 40));
  } catch (e) {
    log('handle-fail ' + messageId + ' ' + e.message);
  }
}

setInterval(() => {
  try {
    if (!existsSync(INBOX)) return;
    const size = statSync(INBOX).size;
    if (size <= pos) { pos = size; return; }
    const fd = openSync(INBOX, 'r');
    const chunk = Buffer.alloc(size - pos);
    readSync(fd, chunk, 0, chunk.length, pos);
    closeSync(fd);
    pos = size;
    buffer += chunk.toString('utf8');
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      const t = line.trim();
      if (!t) continue;
      try {
        const ev = JSON.parse(t);
        if (ev.sender_type !== 'user') continue;
        if (processed.has(ev.message_id)) continue;
        processed.add(ev.message_id);
        persist();
        mirror('user', ev.content || '');
        queue = queue.then(() => handle(ev));
      } catch (e) { log('parse-fail ' + e.message); }
    }
  } catch (e) { log('loop-fail ' + e.message); }
}, 1500);
