// One in-app confirmation at a time. Only the explicit action can resolve true.
(() => {
  'use strict';
  const icons = {
    add: '<circle cx="9" cy="7" r="3.5"/><path d="M2.5 20v-2a6.5 5 0 0 1 13 0v2M19 8v6m-3-3h6"/>',
    remove: '<path d="M3 6h18M9 6V3h6v3M5.5 6l1 14q.1 1 1.5 1h8q1.4 0 1.5-1l1-14M10 10v7m4-7v7"/>',
    leave: '<path d="M11 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6M9 12h12m-5-5 5 5-5 5"/>',
    block: '<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
    verify: '<path d="M12 2 20 5v6q0 7-8 11-8-4-8-11V5Z"/><path d="m8 12 3 3 5-6"/>'
  };
  let active;
  function dismiss() { active?.(false); }
  window.addEventListener('pagehide', dismiss);
  window.addEventListener('telechat-account-ready-v175', dismiss);
  window.addEventListener('keydown', event => {
    if (!active) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      dismiss();
    }
    event.stopImmediatePropagation();
  }, true);
  window.exstraConfirm = (title, detail, action, kind = 'remove') => {
    if (active) return Promise.resolve(false);
    const dialog = document.createElement('dialog');
    dialog.className = 'ex-action-dialog';
    dialog.dataset.kind = kind;
    dialog.setAttribute('aria-labelledby', 'ex-action-title');
    dialog.setAttribute('aria-describedby', 'ex-action-detail');
    dialog.innerHTML = `
      <button type="button" class="ex-action-close" aria-label="Закрыть">
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12M6 18 18 6"/></svg>
      </button>
      <div class="ex-action-symbol" aria-hidden="true"><svg viewBox="0 0 24 24">${icons[kind]}</svg></div>
      <h2 id="ex-action-title"></h2><p id="ex-action-detail"></p>
      <div class="ex-action-buttons">
        <button type="button" autofocus>Отмена</button>
        <button type="button" class="ex-action-accept"></button>
      </div>`;
    const [close, cancel, accept] = dialog.querySelectorAll('button');
    dialog.querySelector('h2').textContent = title;
    dialog.querySelector('p').textContent = detail;
    accept.textContent = action;
    const origin = document.activeElement;
    return new Promise(resolve => {
      function finish(ok) {
        if (active !== finish) return;
        active = null;
        if (dialog.open) dialog.close();
        dialog.remove();
        if (origin?.isConnected && document.activeElement !== origin) origin.focus?.({preventScroll:true});
        resolve(ok);
      }
      active = finish;
      close.onclick = cancel.onclick = dialog.oncancel = dialog.onclose = () => finish(false);
      accept.onclick = () => finish(true);
      dialog.onclick = event => {
        event.stopPropagation();
        if (event.target !== dialog) return;
        const r = dialog.getBoundingClientRect();
        if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) finish(false);
      };
      document.body.append(dialog);
      try { dialog.showModal(); } catch { finish(false); }
    });
  };
})();
