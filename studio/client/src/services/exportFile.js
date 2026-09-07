/** 纯前端文件下载：Blob + a[download]，无需后端参与（a 元素必须先挂到 DOM 再 click，兼容各浏览器） */
export function downloadText(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 文件名安全化：去掉 Windows 非法字符，超长截断 */
export function safeFileName(name) {
  return String(name || '').replace(/[\\/:*?"<>|]/g, '_').trim().slice(0, 80) || '未命名';
}
