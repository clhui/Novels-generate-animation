import { spawn } from 'node:child_process';
import { readFileSync, statSync, openSync, readSync, closeSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';

const INBOX  = 'D:/Projects/QoderProjects/小说生成动画片/data/lark-inbox.ndjson';
const STATE  = 'D:/Projects/QoderProjects/小说生成动画片/data/lark-ack-state.json';
const LOG    = 'D:/Projects/QoderProjects/小说生成动画片/data/lark-ack.log';
const MIRROR = 'D:/Projects/QoderProjects/小说生成动画片/data/手机会话记录.md';
const NODE   = 'D:/Program Files/nodejs/node.exe';
const RUNJS  = 'C:/Users/chen/AppData/Roaming/npm/node_modules/@larksuite/cli/scripts/run.js';
const ACK    = '✅ 收到！助手正在处理，请稍候…';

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

function persist() { try { writeFileSync(STATE, JSON.stringify([...processed])); } catch {} }
function log(msg) { try { appendFileSync(LOG, new Date().toISOString() + ' ' + msg + '\n'); } catch {} }

function mirror(ev) {
  try {
    const t = fmt(ev.create_time || ev.timestamp);
    const who = ev.sender_type === 'user' ? '📱 手机（陈林辉）' : '🤖 机器人';
    appendFileSync(MIRROR, `\n**${t} · ${who}**\n\n> ${String(ev.content || '').replace(/\n/g, '\n> ')}\n`);
  } catch (e) { log('mirror-fail ' + e.message); }
}

function reply(messageId) {
  const child = spawn(NODE, [RUNJS, 'im', '+messages-reply', '--as', 'bot', '--message-id', messageId, '--text', ACK, '--format', 'json'], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  let out = '';
  child.stdout.on('data', d => (out += d));
  child.on('close', () => { if (!/"ok"\s*:\s*true/.test(out)) log('reply-fail ' + messageId + ' ' + out.slice(0, 300)); });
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
        if (processed.has(ev.message_id)) continue;
        processed.add(ev.message_id);
        persist();
        if (ev.sender_type === 'user') {
          mirror(ev);
          reply(ev.message_id);
          log('ack ' + ev.message_id + ' ' + String(ev.content || '').slice(0, 60));
        } else {
          mirror(ev);
          log('bot-msg ' + ev.message_id + ' ' + String(ev.content || '').slice(0, 60));
        }
      } catch (e) { log('parse-fail ' + e.message); }
    }
  } catch (e) { log('loop-fail ' + e.message); }
}, 1500);
