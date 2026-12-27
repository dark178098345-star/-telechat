/* TELECHAT CHAT SPEED V51 — 30-item pages, hot history cache and precise paints. */
(() => {
  'use strict';

  const PAGE_SIZE_V51 = 30;
  const MAX_CACHED_CHATS_V51 = 8;
  const PERSISTENT_DB_V72 = 'telechat-history-v72';
  const PERSISTENT_STORE_V72 = 'chats';
  const PERSISTENT_MAX_AGE_V72 = 21 * 24 * 60 * 60 * 1000;
  const PERSISTENT_MAX_BYTES_V72 = 3_000_000;
  const historyCacheV51 = new Map();
  const avatarMarkupCacheV51 = new WeakMap();
  let persistentDbV72 = null;
  let renderTokenV51 = 0;
  let historyOwnerV186 = '';
  const ownerV186 = () => String(me?.nick || '').toLowerCase();
  const ownsStateV186 = state => state && !state.disposed && state.owner === ownerV186();
  const renderedRowsV105=new WeakMap();

  const appendMessageBeforeV51 = appendMessage;
  const renderMessagesFallbackV51 = renderMessages;
  const avatarMarkupBeforeV51 = avatarMarkup;
  const statusFreshAtV51 = new Map();
  const statusJobsV51 = new Map();

  function activeKeyV51() {
    try { return conversationKey() || ''; } catch (error) { return ''; }
  }

  function persistentKeyV72(key, owner = ownerV186()) {
    const nick = String(owner || '').trim().toLowerCase();
    return nick && key ? `${nick}:${key}` : '';
  }

  function openPersistentDbV72() {
    if (!('indexedDB' in window)) return Promise.resolve(null);
    if (persistentDbV72) return persistentDbV72;
    const opening = new Promise(resolve => {
      let settled=false,request;
      const finish=value=>{if(settled){value?.close();return;}settled=true;clearTimeout(timer);resolve(value);};
      const timer=setTimeout(()=>finish(null),1500);
      try{request = indexedDB.open(PERSISTENT_DB_V72, 1);}catch(_){finish(null);return;}
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(PERSISTENT_STORE_V72)) {
          request.result.createObjectStore(PERSISTENT_STORE_V72, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => {const db=request.result;if(!settled)db.onversionchange=()=>{db.close();persistentDbV72=null;};finish(db);};
      request.onerror = request.onblocked = () => finish(null);
    });
    persistentDbV72=opening;
    opening.then(db=>{if(!db&&persistentDbV72===opening)persistentDbV72=null;});
    return persistentDbV72;
  }

  async function readPersistentV72(key, owner = ownerV186()) {
    const id = persistentKeyV72(key,owner);
    const database = id ? await openPersistentDbV72() : null;
    if (!database) return null;
    return new Promise(resolve => {
      let done=false,request,transaction;
      const finish=value=>{if(done)return;done=true;clearTimeout(timer);resolve(value);};
      const timer=setTimeout(()=>{finish(null);try{transaction?.abort();}catch(_){}},1500);
      try{transaction=database.transaction(PERSISTENT_STORE_V72, 'readonly');request=transaction.objectStore(PERSISTENT_STORE_V72).get(id);}catch(_){finish(null);return;}
      transaction.onabort=transaction.onerror=()=>finish(null);
      request.onsuccess = () => {
        const record = request.result;
        if (!record || Date.now() - Number(record.updatedAt || 0) > PERSISTENT_MAX_AGE_V72) finish(null);
        else finish(record);
      };
      request.onerror = () => finish(null);
    });
  }

  function compactPersistentItemsV72(items) {
    const result = [];
    let bytes = 0;
    for (let index = Math.max(0, (items || []).length - PAGE_SIZE_V51); index < (items || []).length; index++) {
      const item = items[index];
      if (!item) continue;
      let size = 0;
      try { size = JSON.stringify(item).length; } catch (error) { continue; }
      if (size > 900_000 || bytes + size > PERSISTENT_MAX_BYTES_V72) continue;
      bytes += size;result.push({ ...item });
    }
    return result;
  }

  async function writePersistentV72(state) {
    if(!ownsStateV186(state))return;
    const id = persistentKeyV72(state.key,state.owner);
    const database = id ? await openPersistentDbV72() : null;
    if (!database || !ownsStateV186(state)) return;
    const items = compactPersistentItemsV72(state.items);
    const record = {
      id,
      key: state.key,
      updatedAt: Date.now(),
      items,
      cursor: items.length ? Math.min(...items.map(item => Number(item.ts || 0))) : state.cursor,
      hasMore: Boolean(state.hasMore || state.items.length > items.length)
    };
    await new Promise(resolve => {
      const transaction = database.transaction(PERSISTENT_STORE_V72, 'readwrite');
      transaction.objectStore(PERSISTENT_STORE_V72).put(record);
      transaction.oncomplete = resolve;
      transaction.onerror = transaction.onabort = () => { window.telechatStorageV124?.report(transaction.error); resolve(); };
    });
  }

  async function deletePersistentV72(key) {
    const id = persistentKeyV72(key);
    const database = id ? await openPersistentDbV72() : null;
    if (!database) return;
    await new Promise(resolve => {
      const transaction = database.transaction(PERSISTENT_STORE_V72, 'readwrite');
      transaction.objectStore(PERSISTENT_STORE_V72).delete(id);
      transaction.oncomplete = resolve;
      transaction.onerror = resolve;
      transaction.onabort = resolve;
    });
  }

  function schedulePersistentV72(state, delay = 100) {
    if (!state || state.disposed) return;
    clearTimeout(state.persistTimer);
    state.persistTimer = setTimeout(() => {
      state.persistTimer = 0;
      writePersistentV72(state).catch(error => window.telechatStorageV124?.report(error));
    }, delay);
  }

  async function hydratePersistentV72(state) {
    if (!state || state.disposed || state.persistentChecked) return false;
    if (state.persistentLoading) return state.persistentLoading;
    state.persistentLoading = (async () => {
      const record = await readPersistentV72(state.key,state.owner);
      state.persistentChecked = true;
      // A slower disk snapshot must never resurrect messages after a fresh network read.
      if (!record || !ownsStateV186(state) || state.lastFetchedAt || state.key !== activeKeyV51()) return false;
      state.items = mergeItemsV51(record.items || [], state.items || []);
      state.cursor = Number.isFinite(Number(record.cursor)) ? Number(record.cursor) : (state.items.length ? Math.min(...state.items.map(item => Number(item.ts || 0))) : null);
      state.hasMore = Boolean(record.hasMore);
      state.touchedAt = Date.now();
      return true;
    })().catch(() => false).finally(() => { state.persistentLoading = null; });
    return state.persistentLoading;
  }

  function getStateV51(key) {
    syncOwnerV186();
    let state = historyCacheV51.get(key);
    if (!state) {
      state = {
        key,
        owner: historyOwnerV186,
        items: [],
        cursor: null,
        hasMore: true,
        loading: null,
        painting: null,
        refreshTimer: 0,
        refreshWaiters: [],
        lastFetchedAt: 0,
        lastPaintAt: 0,
        persistentChecked: false,
        persistentLoading: null,
        persistTimer: 0,
        touchedAt: Date.now()
      };
      historyCacheV51.set(key, state);
    }
    state.touchedAt = Date.now();
    if (historyCacheV51.size > MAX_CACHED_CHATS_V51) {
      const oldest = [...historyCacheV51.values()]
        .filter(item => item.key !== key && item.key !== activeKeyV51())
        .sort((a, b) => a.touchedAt - b.touchedAt)[0];
      if (oldest) {
        disposeStateV137(oldest);
        historyCacheV51.delete(oldest.key);
      }
    }
    return state;
  }

  function disposeStateV137(state) {
    if (!state) return;
    state.disposed = true;
    clearTimeout(state.refreshTimer);
    clearTimeout(state.persistTimer);
    state.refreshTimer = state.persistTimer = 0;
    state.refreshWaiters.splice(0).forEach(done => done(null));
  }

  function syncOwnerV186(){
    const owner=ownerV186();if(owner===historyOwnerV186)return;
    historyOwnerV186=owner;renderTokenV51++;
    for(const state of historyCacheV51.values())disposeStateV137(state);
    historyCacheV51.clear();statusFreshAtV51.clear();
  }
  window.addEventListener?.('telechat-account-ready-v175',syncOwnerV186);

  function clearConversationV51(key = activeKeyV51()) {
    const normalizedKey = String(key || '');
    if (!normalizedKey) return false;
    const state = historyCacheV51.get(normalizedKey);
    disposeStateV137(state);
    historyCacheV51.delete(normalizedKey);
    deletePersistentV72(normalizedKey).catch(() => {});
    renderTokenV51++;
    if (normalizedKey === activeKeyV51()) {
      const box = document.getElementById('messages');
      if (box) {
        delete box.dataset.chatKeyV51;
        box.replaceChildren();
      }
    }
    return true;
  }

  function itemKeyV51(item) {
    const type = item._type === 'poll' ? 'poll' : 'msg';
    return `${type}:${item.id ?? `${item.from_nick || item.created_by || ''}:${item.ts || 0}`}`;
  }

  function compareItemsV51(a, b) {
    const time = Number(a?.ts || 0) - Number(b?.ts || 0);
    if (time) return time;
    // Acknowledgement changes the database ID, not the author's ordering key.
    const author=String(a?.from_nick||a?.created_by||'').localeCompare(String(b?.from_nick||b?.created_by||''),'en');
    if(author)return author;
    const aKey = itemKeyV51(a || {});
    const bKey = itemKeyV51(b || {});
    return aKey.localeCompare(bKey, 'en', { numeric: true });
  }

  function mergeItemsV51(...groups) {
    const map = new Map();
    groups.flat().forEach(item => { if (item) map.set(itemKeyV51(item), item); });
    return [...map.values()].sort(compareItemsV51);
  }

  function shortContentMarkV51(value) {
    // Comparing only the ends misses equal-length edits in the middle.
    return JSON.stringify(String(value ?? ''));
  }

  function stateMarkV51(items) {
    return (items || []).map(item => {
      const poll = item._type === 'poll' ? JSON.stringify(item.votes || {}) : '';
      return `${itemKeyV51(item)}:${item.ts || 0}:${item.deleted ? 1 : 0}:${item.edited_at || 0}:${item.pinned ? 1 : 0}:${shortContentMarkV51(item.text || item.question || '')}:${poll}`;
    }).join('|');
  }

  function messageElementV51(message) {
    if (!message?.id) return null;
    const list=document.getElementById('messages'),id=String(message.id);
    const last=list?.lastElementChild;
    if(last?.dataset.id===id&&last.classList.contains('msg'))return last;
    return list?.querySelector('.msg[data-id="'+CSS.escape(id)+'"]')||null;
  }

  function syncReadReceiptsV51(items) {
    if (!me?.nick) return;
    const rows = new Map([...(document.getElementById('messages')?.querySelectorAll('.msg[data-id]') || [])].map(row => [String(row.dataset.id), row]));
    (items || []).forEach(item => {
      if (!item || item._type === 'poll' || item.from_nick !== me.nick) return;
      const row = rows.get(String(item.id));
      window.telechatReadReceiptV109?.(row, item);
      const check = row?.querySelector('.msg-check');
      if (!check) return;
      const readBy = Array.isArray(item.read_by) ? item.read_by : [];
      const isRead = currentRoom ? readBy.some(nick => nick !== me.nick) : !!currentChat && readBy.includes(currentChat);
      check.classList.toggle('read', isRead);
    });
  }

  function applyRealtimeUpdateV51(message) {
    const key = String(message?.chat_key || activeKeyV51());
    const state = key ? historyCacheV51.get(key) : null;
    if (!state || !message?.id) return true;
    const index = state.items.findIndex(item => item._type !== 'poll' && String(item.id || '') === String(message.id));
    if (index < 0) return true;
    const previous = state.items[index];
    const next = { ...previous, ...message, chat_key: key, _type: 'msg' };
    if (stateMarkV51([previous]) !== stateMarkV51([next])) return true;
    state.items = mergeItemsV51(state.items, next);
    if (key === activeKeyV51()) syncReadReceiptsV51(state.items);
    return false;
  }

  async function fetchPageV51(key, beforeTs) {
    let messagesQuery = sb.from('messages').select('*').eq('chat_key', key).order('ts', { ascending: false }).limit(PAGE_SIZE_V51);
    let pollsQuery = sb.from('polls').select('*').eq('chat_key', key).order('ts', { ascending: false }).limit(PAGE_SIZE_V51);
    if (Number.isFinite(beforeTs)) {
      messagesQuery = messagesQuery.lt('ts', beforeTs);
      pollsQuery = pollsQuery.lt('ts', beforeTs);
    }
    const [messagesResult, pollsResult] = await Promise.all([messagesQuery, pollsQuery]);
    if (messagesResult.error || pollsResult.error) throw messagesResult.error || pollsResult.error;
    const messages = (messagesResult.data || []).map(item => ({ ...item, _type: 'msg' }));
    const polls = (pollsResult.data || []).map(item => ({ ...item, _type: 'poll' }));
    const items = [...messages, ...polls]
      .sort((a, b) => compareItemsV51(b, a))
      .slice(0, PAGE_SIZE_V51)
      .sort(compareItemsV51);
    return {
      items,
      cursor: items.length ? Math.min(...items.map(item => Number(item.ts || 0))) : beforeTs,
      hasMore: messages.length === PAGE_SIZE_V51 || polls.length === PAGE_SIZE_V51 || messages.length + polls.length > items.length
    };
  }

  async function warmUsersV51(items) {
    if (typeof window.batchUsersV15 !== 'function') return;
    const nicks = [...new Set((items || []).filter(item => item._type !== 'poll').map(item => item.from_nick).filter(Boolean))];
    if (nicks.length) await window.batchUsersV15(nicks);
  }

  async function paintStateV51(state, options = {}) {
    if (!ownsStateV186(state) || state.key !== activeKeyV51()) return false;
    if (state.painting) return state.painting.then(()=>paintStateV51(state,options));
    state.painting = (async () => {
      const token = ++renderTokenV51;
      await warmUsersV51(state.items);
      if (!ownsStateV186(state) || token !== renderTokenV51 || state.key !== activeKeyV51()) return false;
      const box = document.getElementById('messages');
      if (!box) return false;
      const visibleItems = state.items.filter(item => item._type === 'poll' || !window.telechatShouldHideMessageV74?.(item));
      const oldTop=box.scrollTop;
      const anchor=options.preserveAnchor?[...box.children].find(row=>row.classList.contains('msg')&&row.getBoundingClientRect().bottom>box.getBoundingClientRect().top):null;
      const anchorTop=anchor?.getBoundingClientRect().top;
      const existing=new Map([...box.children].filter(element=>element.dataset?.messageKeyV105).map(element=>[element.dataset.messageKeyV105,element]));
      const dates=new Map([...box.children].filter(element=>element.classList?.contains('date-divider')).map(element=>[element.textContent,element]));
      const desired=[];
      box.classList.add('v51-painting');
      try {
        box.dataset.chatKeyV51 = state.key;
        lastRenderedDate = '';
        if (!visibleItems.length) {
          const empty=box.querySelector('.v51-empty-chat')||document.createElement('div');
          empty.className='v51-empty-chat';
          if(!empty.childNodes.length)empty.append(window.exstraEmptyV218?.state('chats','Здесь пока тихо','Первое сообщение начнёт разговор.')||'Напиши первое сообщение.');
          desired.push(empty);
        } else {
          for (const item of visibleItems) {
            if (token !== renderTokenV51 || state.key !== activeKeyV51()) return false;
            const date=makeDateStr(item.ts);
            if(date!==lastRenderedDate){
              const divider=dates.get(date)||document.createElement('div');
              divider.className='date-divider';divider.textContent=date;desired.push(divider);lastRenderedDate=date;
            }
            const key=itemKeyV51(item),mark=stateMarkV51([item]);
            let element=existing.get(key);
            if(!element||renderedRowsV105.get(element)!==mark){
              const tail=box.lastChild;
              if(item._type==='poll')renderPoll(item,box);else await appendMessageBeforeV51(item,false);
              const added=[];
              // Inspect only appended siblings, not the entire loaded history per row.
              for(let node=tail?.parentNode===box?tail.nextSibling:box.firstChild;node;node=node.nextSibling)if(node.nodeType===1)added.push(node);
              element=added.find(child=>child.classList?.contains('msg'));
              if(element){element.classList.add('v51-hydrated');element.dataset.messageKeyV105=key;renderedRowsV105.set(element,mark);}
            }
            if(element){if(element._messageSourceV136)Object.assign(element._messageSourceV136,item);else element._messageSourceV136=item;desired.push(element);}
          }
        }
        if(token!==renderTokenV51||state.key!==activeKeyV51())return false;
        const keep=new Set(desired);
        [...box.children].forEach(element=>{if(!keep.has(element))element.remove();});
        desired.forEach((element,index)=>{if(box.children[index]!==element){if(box.moveBefore&&element.parentNode===box)box.moveBefore(element,box.children[index]||null);else box.insertBefore(element,box.children[index]||null);}});
        state.lastPaintAt = Date.now();
        syncReadReceiptsV51(visibleItems);
        window.telechatSyncVisibleMessagesV105?.(visibleItems);
        window.telechatMessageLayoutV150?.sync(box);
        if (!options.keepScroll) scrollToBottom();
        else if(anchor?.isConnected)box.scrollTop=oldTop+anchor.getBoundingClientRect().top-anchorTop;
        else box.scrollTop=oldTop;
        return true;
      } finally {
        box.classList.remove('v51-painting');
      }
    })().finally(() => { state.painting = null; });
    return state.painting;
  }

  async function refreshLatestV51(state, repaint = true) {
    if (!state || state.disposed || state.loading) return state?.loading || null;
    state.loading = (async () => {
      const previousMark = stateMarkV51(state.items);
      const beforeFetch=new Map(state.items.map(item=>[itemKeyV51(item),item]));
      const page = await fetchPageV51(state.key);
      if (!ownsStateV186(state)) return null;
      const oldestFresh = page.items.length ? page.cursor : Infinity;
      const older = page.items.length ? state.items.filter(item => Number(item.ts || 0) < oldestFresh) : [];
      // Preserve local sends and arrivals that raced the network snapshot.
      const arrived=state.items.filter(item=>{
        if(item._type!=='poll'&&!item.id)return !page.items.some(saved=>saved._type!=='poll'&&saved.from_nick===item.from_nick&&Number(saved.ts)===Number(item.ts));
        return beforeFetch.get(itemKeyV51(item))!==item;
      });
      state.items = mergeItemsV51(older, page.items, arrived);
      state.cursor = state.items.length ? Math.min(...state.items.map(item => Number(item.ts || 0))) : null;
      // A first-page refresh must not reopen an already exhausted older cursor.
      state.hasMore = older.length ? state.hasMore : page.hasMore;
      state.touchedAt = Date.now();
      state.lastFetchedAt = Date.now();
      schedulePersistentV72(state);
      if (repaint && state.key === activeKeyV51() && previousMark !== stateMarkV51(state.items)) {
        const box = document.getElementById('messages');
        const nearBottom = box ? box.scrollHeight - box.scrollTop - box.clientHeight < 90 : true;
        await paintStateV51(state, { keepScroll: !nearBottom });
      } else if (state.key === activeKeyV51()) syncReadReceiptsV51(state.items);
      return state;
    })().finally(() => { state.loading = null; });
    return state.loading;
  }

  function scheduleLatestV51(state, delay = 90) {
    if (!state || state.disposed) return Promise.resolve(null);
    return new Promise(resolve => {
      state.refreshWaiters.push(resolve);
      clearTimeout(state.refreshTimer);
      state.refreshTimer = setTimeout(() => {
        state.refreshTimer = 0;
        const waiters = state.refreshWaiters.splice(0);
        Promise.resolve(refreshLatestV51(state, true))
          .catch(() => null)
          .then(value => waiters.forEach(done => done(value)));
      }, delay);
    });
  }

  renderMessages = async function() {
    const key = activeKeyV51();
    if (!key) return;
    const state = getStateV51(key);
    if (state.items.length) {
      const box = document.getElementById('messages');
      const alreadyVisible = box?.dataset.chatKeyV51 === key;
      if (!alreadyVisible) await paintStateV51(state);
      scheduleLatestV51(state, alreadyVisible ? 90 : 40).catch(() => {});
      return;
    }
    // Disk and server race: a blocked cache cannot delay a healthy connection;
    // an offline server cannot hide a usable local snapshot.
    const cached=hydratePersistentV72(state).catch(()=>false);
    const network=refreshLatestV51(state,false).then(value=>!!value,()=>false);
    const first=await Promise.race([
      cached.then(ok=>ok?'cache':network.then(ok=>ok?'network':'none')),
      network.then(ok=>ok?'network':cached.then(ok=>ok?'cache':'none'))
    ]);
    if(!ownsStateV186(state)||key!==activeKeyV51())return;
    if(first!=='none'){
      await paintStateV51(state);
      if(first==='cache')network.then(async ok=>{
        if(!ok||!ownsStateV186(state)||key!==activeKeyV51())return;
        const box=document.getElementById('messages');
        const nearBottom=!box||box.scrollHeight-box.scrollTop-box.clientHeight<90;
        await paintStateV51(state,{keepScroll:!nearBottom,preserveAnchor:!nearBottom});
      }).catch(()=>{});
      return;
    }
    if(historyCacheV51.get(key)===state)historyCacheV51.delete(key);
    return renderMessagesFallbackV51();
  };

  async function loadOlderV51() {
    const key = activeKeyV51();
    const state = historyCacheV51.get(key);
    const box = document.getElementById('messages');
    if (!key || !state || !box || !state.hasMore || state.loading || !Number.isFinite(state.cursor)) return;
    let progress;
    const delay=setTimeout(()=>{
      if(!ownsStateV186(state)||key!==activeKeyV51()||!box.parentElement)return;
      progress=document.createElement('div');
      progress.className='chat-progress-v44 older-v51';
      progress.setAttribute('role','status');
      progress.textContent='Загружаем предыдущие сообщения…';
      progress.style.top=(box.offsetTop+6)+'px';
      box.parentElement.append(progress);
    },260);
    state.loading = (async () => {
      const page = await fetchPageV51(key, state.cursor);
      if (!ownsStateV186(state) || historyCacheV51.get(key) !== state || key !== activeKeyV51()) return;
      state.items = mergeItemsV51(page.items, state.items);
      state.cursor = state.items.length ? Math.min(...state.items.map(item => Number(item.ts || 0))) : state.cursor;
      state.hasMore = page.hasMore;
      await paintStateV51(state, { keepScroll: true, preserveAnchor: true });
      schedulePersistentV72(state);
    })().catch(() => {
      if (typeof showToast === 'function') showToast('Не удалось загрузить старые сообщения');
    }).finally(() => {
      state.loading = null;
      clearTimeout(delay);
      progress?.remove();
    });
    return state.loading;
  }

  appendMessage = async function(message, doScroll = true) {
    if (!doScroll || !message) return appendMessageBeforeV51(message, doScroll);
    const key = String(message.chat_key || activeKeyV51());
    if (!key) return appendMessageBeforeV51(message, doScroll);

    const state = getStateV51(key);
    const normalized = { ...message, chat_key: key, _type: 'msg' };
    const list=document.getElementById('messages');
    const actor=me?.nick,incoming=key===activeKeyV51()&&message.id&&message.from_nick!==actor&&!message.deleted&&list;
    const away=incoming&&list.scrollHeight-list.clientHeight-list.scrollTop>=120;
    const announce=element=>{
      if(incoming&&actor===me?.nick&&key===activeKeyV51()&&element?.matches('#messages>.msg.them'))
        window.dispatchEvent(new CustomEvent(away?'exstra-message-below-v275':'exstra-message-arrival-v244',{detail:{element,key,owner:actor}}));
    };
    const normalizedKey = itemKeyV51(normalized);
    const existed = state.items.some(item => itemKeyV51(item) === normalizedKey) || !!messageElementV51(normalized);
    const previousLast = state.items[state.items.length - 1] || null;
    // Live tail: keep the sorted snapshot without rebuilding a Map and sorting the history.
    const outOfOrder=previousLast&&compareItemsV51(normalized,previousLast)<0;
    state.items = !existed&&!outOfOrder ? state.items.concat(normalized) : mergeItemsV51(state.items, normalized);
    state.cursor = Number(state.items[0].ts || 0);
    schedulePersistentV72(state);
    if(state.painting&&key===activeKeyV51()){
      await paintStateV51(state,{keepScroll:false});
      const row=messageElementV51(normalized);if(!existed)announce(row);return row;
    }
    if (existed) {
      syncReadReceiptsV51(state.items);
      return null;
    }

    if (key === activeKeyV51() && outOfOrder) {
      await paintStateV51(state, { keepScroll: false });
      announce(messageElementV51(normalized));
      return null;
    }

    if(key!==activeKeyV51())return null;
    document.getElementById('messages')?.querySelector('.v51-empty-chat')?.remove();
    const value=await appendMessageBeforeV51(message, doScroll);
    const element=messageElementV51(message)||document.getElementById('messages')?.lastElementChild;
    if(element?.classList?.contains('msg')){element.dataset.messageKeyV105=normalizedKey;element._messageSourceV136=message;renderedRowsV105.set(element,stateMarkV51([normalized]));}
    window.telechatReadReceiptV109?.(element, normalized);
    window.telechatMessageLayoutV150?.sync(document.getElementById('messages'),element);
    announce(element);
    return value;
  };

  avatarMarkup = function(user) {
    if (!user || typeof user !== 'object') return avatarMarkupBeforeV51(user);
    const cached = avatarMarkupCacheV51.get(user);
    if (cached && cached.av === user.av && cached.status === user.status && cached.video === user.avatar_video && cached.animated === user.animated_profile) return cached.markup;
    const markup = avatarMarkupBeforeV51(user);
    avatarMarkupCacheV51.set(user, { av: user.av, status: user.status, video: user.avatar_video, animated: user.animated_profile, markup });
    return markup;
  };

  function paintPrivateStatusV51(nick, lastSeen) {
    if (currentRoom || currentChat !== nick) return;
    if(window.telechatPresenceV120){window.telechatPresenceV120.paintHeader(nick,lastSeen);return;}
    const element = document.getElementById('chat-status-text');
    if (!element || element.classList.contains('typing')) return;
    const online = isOnline(lastSeen);
    const avatar = document.getElementById('chat-av');
    element.textContent = formatLastSeen(lastSeen);
    element.className = `chat-status-text ${online ? 'online' : 'offline'}`;
    avatar?.classList.toggle('av-online', online);
  }

  function paintRoomStatusV51(room, count) {
    if (!currentRoom || String(currentRoom.id) !== String(room.id)) return;
    const element = document.getElementById('chat-status-text');
    if (!element || element.classList.contains('typing')) return;
    const countPart = Number.isFinite(count) ? ` · ${count || 1} участников` : '';
    element.className = 'chat-status-text offline';
    element.textContent = `${room.type === 'channel' ? 'канал' : 'группа'}${countPart} · ${normalizedRoomVisibility(room) === 'public' ? 'общая' : 'приватная'}`;
  }

  updateStatusBar = function() {
    if (document.hidden) return Promise.resolve();
    const room = currentRoom ? { ...currentRoom } : null;
    const nick = room ? '' : String(currentChat || '').toLowerCase();
    const key = room ? `room_${room.id}` : nick;
    if (!key) return Promise.resolve();

    if (room) paintRoomStatusV51(room, room._memberCountV51);
    else if (userCache[nick]) paintPrivateStatusV51(nick, userCache[nick].last_seen);

    if (statusJobsV51.has(key) || Date.now() - (statusFreshAtV51.get(key) || 0) < 12000) return Promise.resolve();
    const job = (async () => {
      if (room) {
        const result = await sb.from('room_members').select('*', { count: 'exact', head: true }).eq('room_id', room.id);
        if (!result.error) {
          const count = result.count || 1;
          if (currentRoom && String(currentRoom.id) === String(room.id)) currentRoom._memberCountV51 = count;
          paintRoomStatusV51(room, count);
        }
      } else {
        const result = await sb.from('users').select('last_seen').eq('nick', nick).maybeSingle();
        if (!result.error && result.data) {
          userCache[nick] = { ...(userCache[nick] || { nick }), last_seen: result.data.last_seen };
          paintPrivateStatusV51(nick, result.data.last_seen);
        }
      }
      statusFreshAtV51.set(key, Date.now());
    })().catch(() => {}).finally(() => statusJobsV51.delete(key));
    statusJobsV51.set(key, job);
    return Promise.resolve();
  };

  const markAsReadInFlightV51 = new Map();
  markAsRead = function() {
    const key = activeKeyV51();
    const reader = me?.nick;
    const canRead = () => !document.hidden && me?.nick === reader && activeKeyV51() === key;
    if (!key || !reader || !canRead() || markAsReadInFlightV51.has(key)) return Promise.resolve();
    const job = (async () => {
      const result = await sb.from('messages').select('id,read_by').eq('chat_key', key).neq('from_nick', reader).order('ts', { ascending: false }).limit(80);
      if (result.error || !canRead()) return;
      const pending = (result.data || []).filter(message => !(message.read_by || []).includes(reader));
      const groups = new Map();
      pending.forEach(message => {
        const readBy = [...new Set([...(message.read_by || []), reader])].sort();
        const groupKey = JSON.stringify(readBy);
        if (!groups.has(groupKey)) groups.set(groupKey, { readBy, ids: [] });
        groups.get(groupKey).ids.push(message.id);
      });
      for (const group of groups.values()) {
        for (let start = 0; start < group.ids.length; start += 50) {
          if (!canRead()) return;
          await sb.from('messages').update({ read_by: group.readBy }).in('id', group.ids.slice(start, start + 50));
        }
      }
    })().catch(() => {}).finally(() => markAsReadInFlightV51.delete(key));
    markAsReadInFlightV51.set(key, job);
    return Promise.resolve();
  };

  const messagesBoxV51 = document.getElementById('messages');
  if (messagesBoxV51) {
    let historyIntentAtV51 = 0;
    const allowHistoryV51 = () => { historyIntentAtV51 = Date.now(); };
    messagesBoxV51.addEventListener('wheel', event => { if (event.deltaY < 0) allowHistoryV51(); }, { passive: true });
    messagesBoxV51.addEventListener('touchstart', allowHistoryV51, { passive: true });
    messagesBoxV51.addEventListener('pointerdown', allowHistoryV51, { passive: true });
    messagesBoxV51.addEventListener('keydown', event => {
      if (['ArrowUp', 'PageUp', 'Home'].includes(event.key)) allowHistoryV51();
    });
    messagesBoxV51.addEventListener('scroll', () => {
      if (Date.now() - historyIntentAtV51 < 1400 && messagesBoxV51.scrollTop < 90) loadOlderV51();
    }, { passive: true });
  }

  window.telechatChatSpeedV51 = {
    latestTimestamp: key => (historyCacheV51.get(key)?.items||[]).reduce((latest,item)=>Math.max(latest,Number(item.ts)||0),0),
    loadOlder: loadOlderV51,
    clearConversation: clearConversationV51,
    syncReadReceipts: syncReadReceiptsV51,
    applyRealtimeUpdate: applyRealtimeUpdateV51,
    repaintActive: () => {
      const key = activeKeyV51();
      const state = key ? historyCacheV51.get(key) : null;
      return state ? paintStateV51(state) : Promise.resolve(false);
    },
    acceptSent: message => {
      const key = String(message?.chat_key || '');
      if (!key || !message) return false;
      const state = getStateV51(key);
      const pending=state.items.find(item=>item._type!=='poll'&&!item.id&&item.from_nick===message.from_nick&&Number(item.ts)===Number(message.ts));
      const pendingKey=pending?itemKeyV51(pending):null;
      state.items = state.items.filter(item => !(
        item?._type !== 'poll' && !item?.id &&
        String(item?.from_nick || '').toLowerCase() === String(message.from_nick || '').toLowerCase() &&
        Number(item?.ts || 0) === Number(message.ts || 0)
      ));
      state.items = mergeItemsV51(state.items, { ...message, chat_key: key, _type: 'msg' });
      if(pending&&key===activeKeyV51()&&pending.text===message.text&&pending.reply_text===message.reply_text&&!!pending.deleted===!!message.deleted){
        const row=[...(document.getElementById('messages')?.children||[])].find(row=>row.dataset.messageKeyV105===pendingKey);
        if(row){const saved={...message,chat_key:key,_type:'msg'};if(row._messageSourceV136)Object.assign(row._messageSourceV136,saved);row.dataset.id=String(message.id||'');row.dataset.messageKeyV105=itemKeyV51(saved);renderedRowsV105.set(row,stateMarkV51([saved]));}
      }
      window.telechatEmojiMotionV128?.acknowledge(message);
      state.cursor = state.items.length ? Math.min(...state.items.map(item => Number(item.ts || 0))) : state.cursor;
      schedulePersistentV72(state, 20);
      return true;
    },
    refreshActive: () => {
      const key = activeKeyV51();
      return key ? scheduleLatestV51(getStateV51(key), 35) : Promise.resolve(null);
    },
    info: () => ({
      pageSize: PAGE_SIZE_V51,
      cachedChats: historyCacheV51.size,
      persistent: 'indexedDB' in window,
      chats: [...historyCacheV51.values()].map(state => ({ key: state.key, items: state.items.length, hasMore: state.hasMore }))
    })
  };
})();
