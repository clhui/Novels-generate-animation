/**
 * 自定义弹窗组件 — 替代浏览器原生 alert / confirm / prompt
 *
 * 提供三个全局函数：
 *   showToast(message [, type])          → 替代 showToast(自动消失)
 *   showConfirm(message)                  → 替代 await showConfirm(返回 Promise<boolean>)
 *   showPrompt(message [, defaultValue])  → 替代 await showPrompt(返回 Promise<string|null>)
 */
(function () {
  if (window.__customDialogsInstalled) return;
  window.__customDialogsInstalled = true;

  // ---------- Toast ----------
  function showToast(message, type) {
    type = type || 'info'; // info | success | error | warning
    const container = getToastContainer();
    const el = document.createElement('div');
    el.className = 'cd-toast cd-toast--' + type;
    el.textContent = message;
    el.addEventListener('click', function () { removeToast(el); });
    container.appendChild(el);
    setTimeout(function () { removeToast(el); }, 3500);
  }

  function removeToast(el) {
    if (!el || !el.parentNode) return;
    el.classList.add('cd-toast--out');
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 300);
  }

  function getToastContainer() {
    var id = 'cd-toast-container';
    var c = document.getElementById(id);
    if (!c) {
      c = document.createElement('div');
      c.id = id;
      document.body.appendChild(c);
    }
    return c;
  }

  // ---------- Confirm ----------
  function showConfirm(message) {
    return new Promise(function (resolve) {
      var modal = createModal(message, 'confirm');
      var ok = modal.querySelector('.cd-modal-btn--ok');
      var cancel = modal.querySelector('.cd-modal-btn--cancel');
      var backdrop = modal.querySelector('.cd-modal-backdrop');

      function cleanup(val) {
        if (modal.parentNode) modal.parentNode.removeChild(modal);
        resolve(val);
      }

      ok.addEventListener('click', function () { cleanup(true); });
      cancel.addEventListener('click', function () { cleanup(false); });
      backdrop.addEventListener('click', function () { cleanup(false); });
    });
  }

  // ---------- Prompt ----------
  function showPrompt(message, defaultValue) {
    return new Promise(function (resolve) {
      var modal = createModal(message, 'prompt', defaultValue);
      var input = modal.querySelector('.cd-modal-input');
      var ok = modal.querySelector('.cd-modal-btn--ok');
      var cancel = modal.querySelector('.cd-modal-btn--cancel');
      var backdrop = modal.querySelector('.cd-modal-backdrop');

      function cleanup(val) {
        if (modal.parentNode) modal.parentNode.removeChild(modal);
        resolve(val);
      }

      ok.addEventListener('click', function () { cleanup(input.value); });
      cancel.addEventListener('click', function () { cleanup(null); });
      backdrop.addEventListener('click', function () { cleanup(null); });
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') cleanup(input.value);
        if (e.key === 'Escape') cleanup(null);
      });
      setTimeout(function () { input.focus(); input.select(); }, 100);
    });
  }

  function createModal(message, mode, defaultValue) {
    var wrap = document.createElement('div');
    wrap.className = 'cd-modal-wrapper';
    wrap.innerHTML =
      '<div class="cd-modal-backdrop"></div>' +
      '<div class="cd-modal">' +
      '  <p class="cd-modal-msg">' + escapeHtml(message) + '</p>' +
      (mode === 'prompt'
        ? '<input class="cd-modal-input" value="' + escapeHtml(defaultValue || '') + '" />'
        : '') +
      '  <div class="cd-modal-actions">' +
      '    <button class="cd-modal-btn cd-modal-btn--cancel">取消</button>' +
      '    <button class="cd-modal-btn cd-modal-btn--ok">确定</button>' +
      '  </div>' +
      '</div>';
    document.body.appendChild(wrap);
    return wrap;
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/\n/g, '<br>');
  }

  window.showToast = showToast;
  window.showConfirm = showConfirm;
  window.showPrompt = showPrompt;
})();
