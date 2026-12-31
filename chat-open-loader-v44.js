/* Only slow opens need a status. No overlay over a ready conversation. */
(() => {
  'use strict';
  const host = document.getElementById('active-chat');
  const box = document.getElementById('messages');
  if (!host || !box) return;
  let current;
  const status = document.createElement('div');
  status.className = 'chat-progress-v44';
  status.setAttribute('role','status');
  status.hidden = true;
  host.append(status);

  function begin() {
    current?.finish();
    host.querySelector('.older-v51')?.remove();
    const wasOpen = host.style.display === 'flex';
    const phone = innerWidth <= 640 || document.body.classList.contains('telechat-phone-v159');
    const ticket = current = {
      valid: () => current === ticket,
      header() {
        ticket.hasHeader = true;
        if (ticket.valid()) host.removeAttribute('data-await-header');
      },
      finish() {
        if (!ticket.valid()) return;
        ticket.ready = true;
        clearTimeout(ticket.delay);
        clearTimeout(ticket.slow);
        status.hidden = true;
        status.textContent = '';
        host.removeAttribute('data-await-header');
        host.removeAttribute('data-await-chat');
      }
    };
    host.style.display = 'flex';
    document.getElementById('empty-state').style.display = 'none';
    if (phone) document.getElementById('sidebar')?.classList.add('hidden');
    if (!window.exstraFlight?.chatStart(host,wasOpen) && !phone && !wasOpen) window.exstraMotionV184?.reveal(host,'screen');
    return ticket;
  }

  function waitForContent(ticket) {
    if (!ticket.valid() || ticket.ready) return;
    if (box.dataset.chatKeyV51 === window.conversationKey?.() && box.childElementCount) return;
    host.setAttribute('data-await-chat','');
    if (!ticket.hasHeader) host.setAttribute('data-await-header','');
    ticket.delay = setTimeout(() => {
      status.textContent = 'Загружаем сообщения…';
      status.hidden = false;
    }, 260);
    ticket.slow = setTimeout(() => { status.textContent = 'Связь медленнее обычного…'; }, 4000);
  }

  window.exstraChatOpenV44 = () => current;
  for (const name of ['openChat','openRoom']) {
    const before = window[name];
    if (typeof before !== 'function') continue;
    window[name] = async function(...args) {
      const ticket = begin();
      try {
        // Both entry points set the conversation key before their first await.
        const opening = before.apply(this,args);
        waitForContent(ticket);
        return await opening;
      } catch (error) {
        if (ticket.valid()) {
          if (host.hasAttribute('data-await-chat')) window.goBack();
          window.showToast?.('Не удалось загрузить чат');
        }
        throw error;
      } finally {
        ticket.finish();
      }
    };
  }
  const back = window.goBack;
  window.goBack = function(...args) {
    current?.finish();
    host.querySelector('.older-v51')?.remove();
    current = null;
    return back.apply(this,args);
  };
})();
