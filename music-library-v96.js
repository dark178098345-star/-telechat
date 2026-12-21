/* Personal, device-local music. No audio is uploaded to the chat backend. */
(() => {
  'use strict';
  const TRACK_LIMIT = 50 * 1024 * 1024, LIBRARY_LIMIT = 250 * 1024 * 1024, COUNT_LIMIT = 100;
  const audio = new Audio();
  audio.preload = 'metadata';
  const icons = {
    music:'<path d="M9 18V5l11-2v13M9 8l11-2"/><ellipse cx="6" cy="18" rx="3" ry="3"/><ellipse cx="17" cy="16" rx="3" ry="3"/>',
    play:'<path d="m8 5 11 7-11 7Z"/>',pause:'<path d="M8 5v14M16 5v14"/>',
    previous:'<path d="M5 5v14m14-14L8 12l11 7Z"/>',next:'<path d="M19 5v14M5 5l11 7L5 19Z"/>',
    close:'<path d="m6 6 12 12M6 18 18 6"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7"/>',
    upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6"/>',link:'<path d="m10 14 4-4M8 16l-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m2 10a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-1 1"/>'
  };
  const svg = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.music}</svg>`;
  const byId = id => document.getElementById(id);
  const owner = () => { try { return typeof me !== 'undefined' && me?.nick ? String(me.nick) : ''; } catch (_) { return ''; } };
  const durationText = value => Number.isFinite(value) ? Math.floor(value / 60) + ':' + String(Math.floor(value % 60)).padStart(2,'0') : '—';
  let dbPromise, dialog, tracks = [], activeOwner = '', current = null, objectUrl = '', playToken = 0, busy = false;
  let opener = null, restoreFocusOnClose = false, positionFrame = 0, lastPlaybackState = '';
  let queue = [], repeat = false, shuffle = false;
  let loading=false,playError=null,playRequest=0,pauseEpoch=0,audioStartAbort=null;
  let userVolume=audio.volume,sleepGain=1;
  let ownerGeneration=0,libraryRevision=0,libraryFlight=null,busyOperation=null,sessionAbort=new AbortController();
  const valid=context=>context&&context.nick===owner()&&context.nick===activeOwner&&context.generation===ownerGeneration;
  function check(context){if(!valid(context))throw new Error('Аккаунт изменился. Открой библиотеку заново.');}
  function scope(){const nick=syncOwner();return {nick,generation:ownerGeneration,signal:sessionAbort.signal};}
  function applyVolume(){audio.volume=userVolume*sleepGain;cloudPlayer?.setVolume?.(audio.volume);}
  const soundcloud = window.telechatSoundCloudV98;
  let cloudPlayer = null, cloudAbort = null, pendingAutoPlay = false;
  const isCloud = track => !!soundcloud?.isLink(track?.url);
  const player = () => isCloud(current) ? (cloudPlayer || {paused:true,currentTime:0,duration:current?.duration||0}) : audio;
  const inCall = () => !!document.querySelector('#voice-call-overlay.show,#voice-call-mini.show') || document.body.classList.contains('voice-call-full-v32');
  function pauseMusic() {++pauseEpoch;++playRequest;loading=false;pendingAutoPlay=false;audioStartAbort?.abort();audio.pause();cloudPlayer?.pause();updatePlayers();}
  function playbackFailure(error){
    const rawCode=Number(error?.code||audio.error?.code),code=[1,2,3,4].includes(rawCode)?rawCode:0;
    const message=error?.name==='TimeoutError'?'Трек слишком долго загружается. Проверь соединение и нажми «Повторить».':error?.name==='NotAllowedError'?'Браузер ожидает нажатия. Нажми «Повторить», чтобы включить трек.':code===2?'Соединение с аудиофайлом прервалось. Можно повторить загрузку.':code===3?'Браузер не смог прочитать этот аудиофайл. Возможно, файл повреждён или его кодек не поддерживается.':code===4?'Ссылка на трек недоступна или не возвращает поддерживаемое аудио.':errorText(error);
    return {name:error?.name||'MediaError',message,...(code?{code}:{})};
  }
  function playAudio(){
    audioStartAbort?.abort();const controller=new AbortController();audioStartAbort=controller;
    return new Promise((resolve,reject)=>{
      let settled=false;
      const finish=error=>{if(settled)return;settled=true;clearTimeout(timer);audio.removeEventListener('error',failed);controller.signal.removeEventListener('abort',aborted);if(audioStartAbort===controller)audioStartAbort=null;if(error){audio.pause();reject(error);}else resolve();};
      const aborted=()=>finish(new DOMException('Playback cancelled','AbortError'));
      const failed=()=>finish(audio.error||new Error('Не удалось загрузить аудиофайл'));
      const timer=setTimeout(()=>finish(new DOMException('Audio startup timed out','TimeoutError')),20000);
      controller.signal.addEventListener('abort',aborted,{once:true});audio.addEventListener('error',failed,{once:true});
      try{Promise.resolve(audio.play()).then(()=>finish(),finish);}catch(error){finish(error);}
    });
  }
  function seekTo(seconds) {if(isCloud(current))cloudPlayer?.seek(seconds);else if(Number.isFinite(audio.duration))audio.currentTime=Math.max(0,Math.min(seconds,audio.duration));}
  function ended() {if(window.exstraSleepTimerV176?.onTrackEnd(current))return;const items=queue.length?queue:tracks,index=items.findIndex(t=>t.id===current?.id);if(repeat&&current){seekTo(0);play(current);}else if(shuffle&&items.length>1)step(1);else if(index>=0&&index<items.length-1)play(items[index+1]);else updatePlayers();}
  function cloudSource(url) {
    const a=document.createElement('a');a.className='music-soundcloud-source-v98';a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label','Открыть трек на SoundCloud');a.innerHTML=soundcloud.brand;return a;
  }

  function database() {
    if (dbPromise) return dbPromise;
    let task;const opening = new Promise((resolve,reject) => {
      let request,settled=false;
      const finish=(error,db)=>{if(settled){db?.close();return;}settled=true;clearTimeout(timer);if(error)reject(error);else resolve(db);};
      const timer=setTimeout(()=>finish(new Error('Локальное хранилище музыки не отвечает. Общие треки можно слушать без него.')),7000);
      try{request=indexedDB.open('telechat_music_v96',1);}catch(error){finish(error);return;}
      request.onupgradeneeded = () => {
        if(settled){request.transaction?.abort();return;}
        const db = request.result;
        db.createObjectStore('tracks',{keyPath:'id'}).createIndex('owner','owner');
        db.createObjectStore('files');
      };
      request.onsuccess = () => {
        request.result.onversionchange = () => { request.result.close(); dbPromise = null; };
        finish(null,request.result);
      };
      request.onerror = () => finish(request.error);
      request.onblocked = () => finish(new Error('Закрой другие вкладки ExstraChat и попробуй снова.'));
    });
    task=opening.catch(error=>{if(dbPromise===task)dbPromise=null;throw error;});dbPromise=task;
    return dbPromise;
  }
  async function read(store, key, index) {
    const db = await database();
    return new Promise((resolve,reject) => {
      const tx = db.transaction(store,'readonly'), source = tx.objectStore(store);
      let settled=false;
      const finish=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);if(error)reject(error);else resolve(value);};
      const timer=setTimeout(()=>{finish(new Error('Чтение локального трека заняло слишком много времени. Повтори попытку.'));try{tx.abort();}catch(_){}},12000);
      const request = index ? source.index(index).getAll(key) : source.get(key);
      request.onsuccess = () => finish(null,request.result);
      request.onerror = () => finish(request.error);
      tx.onabort=tx.onerror=()=>finish(tx.error||new Error('Не удалось прочитать локальное хранилище музыки.'));
    });
  }
  async function write(track, blob, remove = false, context) {
    if(context){check(context);if(track.owner!==context.nick)throw new Error('Трек принадлежит другому аккаунту.');}
    const db = await database();
    if(context)check(context);
    return new Promise((resolve,reject) => {
      const tx = db.transaction(['tracks','files'],'readwrite');
      let settled=false;const finish=error=>{if(settled)return;settled=true;clearTimeout(timer);context?.signal.removeEventListener('abort',abort);if(error)reject(error);else resolve();};
      const abort=()=>{try{tx.abort();}catch(_){}finish(new Error('Аккаунт изменился. Сохранение остановлено.'));};
      const timer=setTimeout(()=>{finish(new Error('Не удалось подтвердить сохранение локального трека. Открой библиотеку заново перед повтором.'));try{tx.abort();}catch(_){}},30000);
      context?.signal.addEventListener('abort',abort,{once:true});
      tx.oncomplete = () => finish();
      tx.onabort = tx.onerror = () => finish(tx.error || new Error('Не удалось сохранить трек.'));
      try{
        if (remove) { tx.objectStore('tracks').delete(track.id); tx.objectStore('files').delete(track.id); }
        else { tx.objectStore('tracks').put(track); if (blob) tx.objectStore('files').put(blob,track.id); }
      }catch(error){try{tx.abort();}catch(_){}finish(error);}
    });
  }
  function errorText(error) {
    window.telechatStorageV124?.report(error);
    if (error?.name === 'QuotaExceededError') return 'На устройстве не хватает места. Удали несколько треков и попробуй снова.';
    if (error?.name === 'SecurityError' || error?.name === 'InvalidStateError') return 'Браузер запретил локальное хранилище. Разреши хранение данных сайта.';
    return error?.message || 'Не удалось открыть музыкальную библиотеку.';
  }
  function status(text, error = false) {
    const node = byId('music-status-v96');
    if (node) { node.textContent = text; node.classList.toggle('is-error',error); }
  }
  function notify(text) {
    status(text,true);
    if (!dialog?.open) window.showToast?.(text);
  }
  function stop(internal=false) {
    internal=internal===true;audioStartAbort?.abort();if(!internal){++playRequest;loading=false;playError=null;}
    pendingAutoPlay=false;cloudAbort?.abort();cloudAbort=null;cloudPlayer?.destroy();cloudPlayer=null;
    byId('music-soundcloud-widget-v98')?.replaceChildren();dialog?.classList.remove('has-soundcloud-v98');
    ++playToken; audio.pause(); audio.removeAttribute('src'); audio.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = ''; current = null; updatePlayers();
    if ('mediaSession' in navigator) {navigator.mediaSession.metadata = null;navigator.mediaSession.playbackState = 'none';}
  }
  async function loadLibrary() {
    const context=scope(),revision=libraryRevision;
    if(libraryFlight?.generation===context.generation)return libraryFlight.promise;
    const flight={generation:context.generation};flight.promise=(async()=>{
      const rows=await read('tracks',context.nick,'owner');check(context);
      if(revision!==libraryRevision)return;
      const sorted=(rows||[]).filter(t=>t?.owner===context.nick).sort((a,b)=>b.added-a.added);
      const changed=JSON.stringify(sorted)!==JSON.stringify(tracks);tracks=sorted;
      if(changed||!byId('music-list-v96')?.childElementCount)renderList();
    })().finally(()=>{if(libraryFlight===flight)libraryFlight=null;});libraryFlight=flight;return flight.promise;
  }
  function resetAccount(nick){
    activeOwner=nick;ownerGeneration++;libraryRevision++;libraryFlight=null;sessionAbort.abort();sessionAbort=new AbortController();
    busyOperation=null;tracks=[];queue=[];setBusy(false);stop();close();renderList();
    for(const id of ['music-url-v96','music-title-v96','music-files-v96'])if(byId(id))byId(id).value='';status('');
  }
  function syncOwner(){
    const nick=owner();if(activeOwner!==nick)resetAccount(nick);
    if(!nick)throw new Error('Войди в аккаунт, чтобы открыть музыку.');
    return nick;
  }
  function normalizeLink(value) {
    let url;
    try { url = new URL(value.trim()); } catch (_) { throw new Error('Вставь полную HTTPS-ссылку на аудиофайл.'); }
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Нужна HTTPS-ссылка без логина и пароля.');
    if (soundcloud?.isLink(url.href)) return soundcloud.normalize(url.href);
    if (url.hostname === 'on.soundcloud.com') throw new Error('Открой короткую ссылку и скопируй полный адрес трека с soundcloud.com.');
    if (/(^|\.)(youtube\.com|youtu\.be|spotify\.com|music\.apple\.com|music\.yandex\.(ru|com))$/i.test(url.hostname)) {
      throw new Error('Это страница музыкального сервиса. Нужна прямая ссылка на аудиофайл.');
    }
    return url.href;
  }
  function inspectAudio(src,signal,decode=false) {
    return new Promise((resolve,reject) => {
      if(signal?.aborted){reject(new DOMException('Cancelled','AbortError'));return;}
      const probe = new Audio(); probe.preload = decode ? 'auto' : 'metadata';
      let settled=false;const abort=()=>finish(new DOMException('Cancelled','AbortError'));
      const timer = setTimeout(() => finish(new Error('Аудио не отвечает. Проверь ссылку или выбери файл.')),15000);
      function finish(error) {
        if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);probe.onloadedmetadata = probe.onloadeddata = probe.oncanplay = probe.onerror = null;
        const seconds = probe.duration;
        probe.removeAttribute('src');probe.load();
        if (error) reject(error);
        else if (!Number.isFinite(seconds) || seconds <= 0) reject(new Error('Нужен обычный аудиотрек с конечной длительностью.'));
        else resolve(seconds);
      }
      probe.onloadedmetadata = () => {if(!decode||probe.readyState>=2)finish();};
      if(decode)probe.onloadeddata = probe.oncanplay = () => finish();
      probe.onerror = () => finish(new Error('Не удалось прочитать аудио. Подойдёт MP3, M4A, WAV, OGG или другой формат, который воспроизводит браузер.'));
      signal?.addEventListener('abort',abort,{once:true});
      probe.src = src;
    });
  }
  function setBusy(value) {
    busy = value;
    dialog?.querySelectorAll('[data-music-add],#music-url-v96,#music-title-v96').forEach(el => el.disabled = value);
  }
  async function addFile(file, context) {
    check(context);const nick=context.nick;
    if (!file || !file.size) throw new Error('Выбери непустой аудиофайл.');
    if (file.size > TRACK_LIMIT) throw new Error('Один трек — до 50 МБ.');
    if (!file.type.startsWith('audio/') && !/\.(mp3|m4a|aac|wav|ogg|opus|flac|webm)$/i.test(file.name)) throw new Error('Выбери аудиофайл.');
    if (tracks.length >= COUNT_LIMIT) throw new Error('В библиотеке уже 100 треков. Удали ненужные, чтобы добавить новые.');
    if (tracks.reduce((sum,t) => sum + t.size,0) + file.size > LIBRARY_LIMIT) throw new Error('Библиотека вмещает до 250 МБ файлов. Удали ненужные треки.');
    const src = URL.createObjectURL(file);
    let seconds;
    try { seconds = await inspectAudio(src,context.signal); } finally { URL.revokeObjectURL(src); }
    check(context);
    const track = {id:crypto.randomUUID(),owner:nick,title:file.name.replace(/\.[^.]+$/,'').slice(0,160),fileName:file.name.slice(0,240),kind:'file',size:file.size,duration:seconds,added:Date.now()};
    await write(track,file,false,context);check(context);libraryRevision++;tracks.unshift(track);renderList();return track;
  }
  async function addFiles(files) {
    const context=scope();
    if (busy) return {added:[],error:'Дождись завершения предыдущей загрузки.'};
    if (!files.length) return {added:[],error:''};
    const operation={};busyOperation=operation;setBusy(true);let count = 0;const added=[];let failure='';
    try {
      await loadLibrary();check(context);
      for (const file of files) {check(context);status('Сохраняем: ' + file.name);added.push(await addFile(file,context));count++;}
      status(`Сохранено треков: ${count}. Можно слушать без интернета.`);
    } catch (error) {failure=valid(context)?errorText(error):'Аккаунт изменился. Открой библиотеку заново.';if(valid(context))status((count ? `Сохранено: ${count}. ` : '') + failure,true);}
    finally {if(busyOperation===operation){busyOperation=null;setBusy(false);byId('music-files-v96').value = '';}}
    return {added:added.map(t=>({...t})),error:failure};
  }
  async function addLink(event) {
    event.preventDefault();if (busy) return;
    const context=scope(),operation={};busyOperation=operation;setBusy(true);
    try {
      await loadLibrary();check(context);const nick = context.nick, url = normalizeLink(byId('music-url-v96').value);
      if (tracks.some(t => t.url === url)) throw new Error('Эта ссылка уже есть в библиотеке.');
      if (tracks.length >= COUNT_LIMIT) throw new Error('В библиотеке уже 100 треков.');
      status('Проверяем аудио по ссылке…');
      let seconds, cloudTitle='';
      if(soundcloud?.isLink(url)) {
        const host=byId('music-soundcloud-probe-v98');
        status('Открываем официальный плеер SoundCloud…');position();
        const probe=await soundcloud.create(url,host,{signal:context.signal,canPlay:()=>false});
        try{check(context);seconds=probe.duration;cloudTitle=probe.title;}finally{probe.destroy();}position();
      } else seconds = await inspectAudio(url,context.signal);
      check(context);
      let filename = new URL(url).pathname.split('/').pop() || 'Трек по ссылке';
      try {filename = decodeURIComponent(filename);} catch (_) {}
      const title = byId('music-title-v96').value.trim() || cloudTitle || filename.replace(/\.[^.]+$/,'');
      const track = {id:crypto.randomUUID(),owner:nick,title:title.slice(0,160),kind:'link',url,size:0,duration:seconds,added:Date.now()};
      await write(track,null,false,context);check(context);libraryRevision++;tracks.unshift(track);renderList();event.target.reset();
      window.dispatchEvent(new Event('telechat-music-library-v117'));
      status('Ссылка сохранена. Для прослушивания нужен интернет.');
    } catch (error) {if(valid(context))status(errorText(error),true);} finally {if(busyOperation===operation){busyOperation=null;setBusy(false);}}
  }
  async function play(track,autoplay=true,reload=false) {
    const request=++playRequest;loading=true;playError=null;updatePlayers();
    try{return await startTrack(track,autoplay,reload);}finally{if(request===playRequest){loading=false;updatePlayers();}}
  }
  async function resumeMusic() {
    if(!current||inCall()||!player().paused||loading)return;
    return play(current,true,!!playError);
  }
  async function startTrack(track, autoplay = true, reload = false) {
    const intent=pauseEpoch;
    if (!track || owner() !== track.owner) return;
    if (inCall()) {notify('Музыка на паузе во время звонка.');return;}
    if (!autoplay && current?.id === track.id) { pauseMusic();return; }
    if(isCloud(track)) {
      if(!reload&&current?.id===track.id&&cloudPlayer){if(!cloudPlayer.paused)pauseMusic();else{pendingAutoPlay=true;await cloudPlayer.play();}return;}
      stop(true);const token=playToken;current=track;pendingAutoPlay=autoplay&&intent===pauseEpoch;cloudAbort=new AbortController();
      ensureDialog();dialog.classList.add('has-soundcloud-v98');updatePlayers();position();
      try {
        const created=await soundcloud.create(track.url,byId('music-soundcloud-widget-v98'),{
          signal:cloudAbort.signal,canPlay:()=>token===playToken&&owner()===track.owner&&!inCall()&&pendingAutoPlay,
          onState:()=>{if(token!==playToken||owner()!==track.owner)return;audio.pause();updatePlayers();},onEnd:()=>{if(token===playToken&&owner()===track.owner)ended();},onError:error=>{if(token!==playToken||owner()!==track.owner)return;playError=playbackFailure(error);notify(playError.message);updatePlayers();}
        });
        if(token!==playToken||owner()!==track.owner){created.destroy();return;}
        cloudPlayer=created;
        current.duration=cloudPlayer.duration;
        cloudPlayer.setVolume?.(audio.volume);
        if('mediaSession' in navigator&&'MediaMetadata' in window)navigator.mediaSession.metadata=new MediaMetadata({title:track.title,artist:'SoundCloud · ExstraChat'});
        updatePlayers();position();
        if(pendingAutoPlay&&!inCall())await cloudPlayer.play();
      } catch(error){if(token===playToken&&error.name!=='AbortError'){playError=playbackFailure(error);stop(true);current=track;notify(playError.message);}}
      return;
    }
    if (!reload&&current?.id === track.id) {
      if (!audio.paused) {pauseMusic();return;}
      const token=playToken;
      try {await playAudio();} catch (error) {if(token===playToken&&error.name!=='AbortError'){playError=playbackFailure(error);notify(playError.message);}}
      return;
    }
    stop(true);const token = playToken;
    try {
      let src = track.url;
      if (track.kind === 'file') {
        const metadata=await read('tracks',track.id);
        if(token!==playToken||owner()!==track.owner)return;
        if(metadata?.owner!==track.owner)throw new Error('Локальный трек не найден в этом аккаунте. Добавь файл заново.');
        const blob = await read('files',track.id);
        if (token !== playToken || owner() !== track.owner) return;
        if (!blob) throw new Error('Файл больше не хранится на устройстве. Добавь его заново.');
        if(!track.fileName&&typeof blob.name==='string')track={...track,fileName:blob.name.slice(0,240)};
        src = objectUrl = URL.createObjectURL(blob);
      }
      if (token !== playToken || owner() !== track.owner) return;
      current = track;audio.src = src;updatePlayers();
      if ('mediaSession' in navigator && 'MediaMetadata' in window) navigator.mediaSession.metadata = new MediaMetadata({title:track.title,artist:'Моя музыка · ExstraChat'});
      if (autoplay&&intent===pauseEpoch) await playAudio();
    } catch (error) {
      if (token !== playToken||error.name==='AbortError') return;
      playError=playbackFailure(error);notify(playError.message);
    }
  }
  function step(direction) {
    const items=queue.length?queue:tracks;
    if (!current || items.length < 2) return;
    const index = items.findIndex(t => t.id === current.id);
    if(index<0){play(direction>0?items[0]:items[items.length-1]);return;}
    const next=shuffle?(index+1+Math.floor(Math.random()*(items.length-1)))%items.length:(index+direction+items.length)%items.length;
    play(items[next]);
  }
  function updatePlayers() {
    const media=player();
    const canStep=(queue.length?queue:tracks).length>1;
    window.dispatchEvent(new CustomEvent('telechat-music-progress-v117',{detail:{track:current?{...current}:null,paused:media.paused,time:media.currentTime||0,duration:media.duration||current?.duration||0,repeat,shuffle,loading,error:playError,canStep}}));
    if (dialog) {
      const title = dialog.querySelector('.music-now-title-v97'), hint = dialog.querySelector('.music-now-hint-v97');
      const text = current?.title || 'Включи любимый трек';
      if (title.textContent !== text) title.textContent = text;
      hint.textContent = current ? `${media.paused ? 'На паузе' : 'Сейчас играет'} · ${durationText(media.currentTime||0)} / ${durationText(current.duration)}` : 'Твоя музыка — всегда рядом';
      dialog.classList.toggle('music-is-playing-v97',!!current && !media.paused);
    }
    const playbackState = JSON.stringify([current?.url,current?.id,media.paused]);
    if (playbackState !== lastPlaybackState) {
      lastPlaybackState = playbackState;
      window.dispatchEvent(new CustomEvent('telechat-music-state-v97',{detail:{url:current?.url||'',playing:!!current&&!media.paused}}));
      if('mediaSession' in navigator)navigator.mediaSession.playbackState=current?(media.paused?'paused':'playing'):'none';
    }
    document.querySelectorAll('.music-player-v96').forEach(player => {
      player.hidden = !current;
      if (!current) return;
      const title = player.querySelector('.music-player-title');
      if (title.textContent !== current.title) title.textContent = current.title;
      const button = player.querySelector('[data-music="toggle"]');
      const state = media.paused ? 'play' : 'pause';
      if (button.dataset.state !== state) {
        button.innerHTML = svg(state);button.dataset.state = state;
        button.setAttribute('aria-label',media.paused ? 'Воспроизвести' : 'Пауза');
      }
      const seek = player.querySelector('.music-seek');
      seek.max = Number.isFinite(media.duration) ? media.duration : current.duration;
      if (document.activeElement !== seek) seek.value = media.currentTime || 0;
      seek.style.setProperty('--music-progress',Math.min(100,Math.max(0,(media.currentTime||0)/Number(seek.max)*100||0))+'%');
      player.querySelector('.music-time').textContent = durationText(media.currentTime || 0) + ' / ' + durationText(current.duration);
      player.querySelector('[data-music="previous"]').disabled = !canStep;
      player.querySelector('[data-music="next"]').disabled = !canStep;
    });
    dialog?.querySelectorAll('.music-track-v96').forEach(row => {
      const selected = row.dataset.id === current?.id;
      row.classList.toggle('is-current',selected);
      const button = row.querySelector('.music-track-play'), state = selected && !media.paused ? 'pause' : 'play';
      if (button.dataset.state !== state) {
        button.innerHTML = svg(state);button.dataset.state = state;
        button.setAttribute('aria-label',(state === 'pause' ? 'Пауза: ' : 'Слушать: ') + row.querySelector('strong').textContent);
      }
    });
  }
  function renderList() {
    const list = byId('music-list-v96');if (!list) return;
    const query = byId('music-search-v96').value.trim().toLocaleLowerCase();
    const shown = tracks.filter(t => t.title.toLocaleLowerCase().includes(query));
    list.replaceChildren();
    byId('music-count-v96').textContent = `${tracks.length} / 100 треков · ${(tracks.reduce((sum,t) => sum+t.size,0)/1024/1024).toFixed(1)} / 250 МБ`;
    if (!shown.length) {
      const empty = document.createElement('p');empty.className = 'music-empty-v96';
      empty.textContent = query ? 'Такого трека пока нет.' : 'Твоя музыка будет здесь. Добавь первый трек — и включай его в любом чате.';list.append(empty);
    }
    for (const track of shown) {
      const row = document.createElement('div');row.className = 'music-track-v96';row.dataset.id = track.id;
      row.innerHTML = `<button type="button" class="music-track-play">${svg('play')}</button><div class="music-track-copy"><strong></strong><small></small></div><span class="music-track-duration"></span><button type="button" class="music-track-more-v97" aria-label="Действия с треком" aria-expanded="false">⋯</button><div class="music-track-actions-v97" hidden><button type="button" class="music-track-profile-v97">В профиль</button><button type="button" class="music-track-remove" aria-label="Удалить трек">${svg('trash')}<span>Удалить</span></button></div>`;
      row.querySelector('strong').textContent = track.title;
      row.querySelector('small').textContent = track.kind === 'file' ? 'На устройстве · без интернета' : 'По ссылке · нужен интернет';
      if(isCloud(track)){row.querySelector('small').textContent='SoundCloud · онлайн';row.querySelector('.music-track-copy').append(cloudSource(track.url));}
      row.querySelector('.music-track-duration').textContent = durationText(track.duration);
      row.querySelector('.music-track-play').addEventListener('click',() => play(track));
      const menu = row.querySelector('.music-track-actions-v97'), more = row.querySelector('.music-track-more-v97');
      more.addEventListener('click',() => {
        const expanded = menu.hidden;
        list.querySelectorAll('.music-track-actions-v97').forEach(el=>el.hidden=true);
        list.querySelectorAll('.music-track-more-v97').forEach(el=>el.setAttribute('aria-expanded','false'));
        menu.hidden = !expanded;more.setAttribute('aria-expanded',String(expanded));position();
      });
      const profileButton = row.querySelector('.music-track-profile-v97');
      const profileMusic = window.telechatProfileMusicV97;
      const selected = profileMusic?.getOwn()?.url === track.url && track.kind === 'link';
      profileButton.textContent = selected ? 'Убрать из профиля' : 'В профиль';
      profileButton.addEventListener('click',async () => {
        if (track.kind !== 'link') {status('В профиль можно добавить трек по прямой ссылке. Файл хранится только на этом устройстве.',true);position();return;}
        if (!profileMusic || profileButton.disabled) return;
        const context=scope();profileButton.disabled = true;status('Сохраняем трек в профиле…');
        try {
          const removing = profileMusic.getOwn()?.url === track.url;
          await profileMusic.save(removing ? null : track);
          check(context);
          status(removing ? 'Трек убран из профиля.' : 'Трек добавлен в профиль — другие смогут его послушать.');renderList();
        } catch(error) {if(valid(context)){status(errorText(error),true);profileButton.disabled=false;}}
        position();
      });
      row.querySelector('.music-track-remove').addEventListener('click',async event => {
        if (busy || owner() !== track.owner) return;
        const context=scope(), button=event.currentTarget;
        if (!await window.exstraConfirm('Удалить трек?', '«'+track.title+'» исчезнет из твоей библиотеки.', 'Удалить')) return;
        if (!valid(context) || busy || !button.isConnected) return;
        button.disabled = true;
        try {
          await write(track,null,true,context);check(context);libraryRevision++;
          if (current?.id === track.id) stop();
          tracks = tracks.filter(t => t.id !== track.id);renderList();status('Трек удалён из библиотеки.');
          window.dispatchEvent(new Event('telechat-music-library-v117'));
        } catch (error) {if(valid(context)){status(errorText(error),true);button.disabled = false;}}
      });
      list.append(row);
    }
    updatePlayers();
    position();
  }
  function makePlayer(extra) {
    const node = document.createElement('section');node.className = 'music-player-v96 ' + extra;node.hidden = true;node.setAttribute('aria-label','Музыкальный плеер');
    node.innerHTML = `<div class="music-player-top"><button type="button" class="music-player-open" data-music="library" aria-label="Открыть музыку">${svg('music')}</button><div class="music-player-copy"><strong class="music-player-title"></strong><span class="music-time"></span></div><button type="button" data-music="previous" aria-label="Предыдущий трек">${svg('previous')}</button><button type="button" data-music="toggle" aria-label="Воспроизвести">${svg('play')}</button><button type="button" data-music="next" aria-label="Следующий трек">${svg('next')}</button><button type="button" data-music="stop" aria-label="Закрыть плеер">${svg('close')}</button></div><input class="music-seek" type="range" min="0" max="1" value="0" step="0.1" aria-label="Позиция в треке">`;
    node.addEventListener('click',event => {
      const button = event.target.closest('[data-music]');if (!button) return;
      const action = button.dataset.music;
      if (action === 'library') open(button);
      if (action === 'toggle' && current) {if(loading)pauseMusic();else play(current,true,!!playError);}
      if (action === 'stop') stop();
      if (action === 'previous') step(-1);
      if (action === 'next') step(1);
    });
    node.querySelector('.music-seek').addEventListener('input',event => seekTo(Number(event.target.value)));
    return node;
  }
  function ensureDialog() {
    if (dialog) return;
    dialog = document.createElement('dialog');dialog.id = 'music-dialog-v96';dialog.setAttribute('aria-labelledby','music-heading-v96');
    dialog.innerHTML = `<div class="music-cover-v97"><div class="music-cover-wave-v97" aria-hidden="true"></div><h2 id="music-heading-v96">Моя музыка</h2><button type="button" class="music-close-v96" aria-label="Закрыть музыку">${svg('close')}</button></div><div class="music-body-v96"><div class="music-now-v97"><div class="music-record-v97" aria-hidden="true"><span>♪</span></div><span class="music-now-label-v97">ТВОЯ ВОЛНА</span><h3 class="music-now-title-v97">Включи любимый трек</h3><p class="music-now-hint-v97">Твоя музыка — всегда рядом</p></div><div class="music-library-head-v96"><h3>Мои треки</h3><span id="music-count-v96"></span></div><input type="search" id="music-search-v96" placeholder="Найти трек" aria-label="Найти трек"><div id="music-list-v96"></div><details class="music-add-details-v98"><summary><span>Добавить музыку</span><small>Файл или SoundCloud</small></summary><div class="music-add-v96"><button type="button" class="music-upload-v96" data-music-add>${svg('upload')}<span>Загрузить треки<small>До 50 МБ на файл</small></span><b aria-hidden="true">›</b></button><input type="file" id="music-files-v96" accept="audio/*,.mp3,.m4a,.wav,.ogg,.opus,.flac" multiple hidden><details class="music-link-details-v96"><summary>Добавить по ссылке</summary><form id="music-link-form-v96"><label>Прямая HTTPS-ссылка на аудио<input type="url" id="music-url-v96" placeholder="https://example.com/track.mp3" required maxlength="4096"></label><label>Название · необязательно<input id="music-title-v96" placeholder="Как назвать трек" maxlength="160"></label><button type="submit" data-music-add>Сохранить ссылку</button></form></details></div></details><div id="music-status-v96" role="status" aria-live="polite"></div><details class="music-storage-v97"><summary>Хранится на этом устройстве</summary><p class="music-storage-note-v96">Файлы доступны без интернета, ссылки — онлайн. До 100 треков и 250 МБ. Очистка данных сайта удалит библиотеку. Треки по ссылке можно добавить в профиль.</p></details></div>`;
    document.body.append(dialog);dialog.querySelector('.music-now-v97').append(makePlayer('music-dialog-player'));
    if(soundcloud){
      const support=document.createElement('a');support.className='music-soundcloud-support-v98';support.href='https://soundcloud.com';support.target='_blank';support.rel='noopener noreferrer';
      support.innerHTML=soundcloud.brand+'<span><strong>Поддерживается</strong>Добавляй ссылки на треки</span>';
      dialog.querySelector('.music-add-v96').prepend(support);
      const label=byId('music-url-v96').parentElement;label.firstChild.textContent='Ссылка SoundCloud или прямая ссылка на аудио';
      byId('music-url-v96').placeholder='https://soundcloud.com/artist/track';
      const host=document.createElement('div');host.id='music-soundcloud-widget-v98';host.className='music-soundcloud-widget-v98';
      const hubHost=window.telechatMusicHubV117?.getPlayerHost();if(hubHost)hubHost.append(host);else dialog.querySelector('.music-now-v97').after(host);
      const probe=document.createElement('div');probe.id='music-soundcloud-probe-v98';probe.className='music-soundcloud-probe-v98';byId('music-link-form-v96').append(probe);
      dialog.querySelector('.music-storage-note-v96').textContent='Файлы доступны без интернета, ссылки и SoundCloud — онлайн. До 100 треков и 250 МБ файлов. Очистка данных сайта удалит библиотеку. Треки по ссылке можно добавить в профиль. SoundCloud может ограничивать доступ к отдельным трекам.';
    }
    dialog.querySelector('.music-close-v96').addEventListener('click',() => close(true));
    dialog.addEventListener('close',() => {
      if(dialog.open)return;
      trigger.setAttribute('aria-expanded','false');
      if (restoreFocusOnClose && opener?.isConnected) opener.focus({preventScroll:true});
      restoreFocusOnClose = false;
    });
    dialog.querySelectorAll('details').forEach(el=>el.addEventListener('toggle',position));
    dialog.querySelector('.music-add-details-v98').addEventListener('toggle', event => {
      event.currentTarget.classList.toggle('is-expanded-v98', event.currentTarget.open);
      position();
    });
    dialog.querySelector('.music-upload-v96').addEventListener('click',() => byId('music-files-v96').click());
    byId('music-files-v96').addEventListener('change',event => addFiles([...event.target.files]));
    byId('music-link-form-v96').addEventListener('submit',addLink);
    byId('music-search-v96').addEventListener('input',renderList);
    updatePlayers();
  }
  function close(restore=false) {if(!dialog?.open)return;restoreFocusOnClose=restore;dialog.close();}
  function position() {
    if (!dialog?.open || positionFrame) return;
    positionFrame = requestAnimationFrame(() => {
      positionFrame = 0;if(!dialog?.open)return;
      const viewport = window.visualViewport, x = viewport?.offsetLeft||0, y = viewport?.offsetTop||0;
      const width = viewport?.width||innerWidth, height = viewport?.height||innerHeight;
      const anchor = (opener?.isConnected ? opener : trigger).getBoundingClientRect();
      dialog.style.width = Math.min(350,width-24)+'px';
      dialog.classList.toggle('music-short-v97',height<600);
      dialog.style.maxHeight = Math.max(80,Math.min(660,height-24))+'px';
      const rect={width:dialog.offsetWidth,height:dialog.offsetHeight};
      dialog.style.left = Math.max(x+12,Math.min(anchor.left,x+width-rect.width-12))+'px';
      dialog.style.top = Math.max(y+12,Math.min(anchor.bottom+8,y+height-rect.height-12))+'px';
      dialog.style.transformOrigin = `${Math.max(12,Math.min(rect.width-12,anchor.left+anchor.width/2-parseFloat(dialog.style.left)))}px top`;
    });
  }
  async function open(trigger, legacy = false) {
    if (!owner()) {window.showToast?.('Сначала войди в аккаунт');return;}
    if(!legacy&&window.telechatMusicHubV117)return window.telechatMusicHubV117.open();
    const context=scope();
    ensureDialog();opener = trigger || document.activeElement;
    if (!dialog.open) dialog.show();
    trigger?.setAttribute('aria-expanded','true');position();
    if(!tracks.length)status('Открываем библиотеку…');
    try {await loadLibrary();check(context);status('');} catch (error) {if(valid(context))status(errorText(error),true);}
    position();
  }
  const top = document.querySelector('.sidebar-top');if (!top) return;
  const trigger = document.createElement('button');trigger.type = 'button';trigger.className = 'music-entry-v96';
  trigger.innerHTML = `${svg('music')}<span>Моя музыка</span><b aria-hidden="true">›</b>`;
  trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-controls','music-dialog-v96');trigger.setAttribute('aria-expanded','false');
  trigger.addEventListener('click',() => dialog?.open ? close() : open(trigger));top.append(trigger);
  document.addEventListener('pointerdown',event=>{if(dialog?.open&&!dialog.contains(event.target)&&!trigger.contains(event.target))close();});
  document.addEventListener('keydown',event=>{if(dialog?.open&&event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close(true);}},true);
  document.addEventListener('focusin',event=>{if(dialog?.open&&!dialog.contains(event.target)&&!trigger.contains(event.target))close();});
  window.addEventListener('resize',position);window.visualViewport?.addEventListener('resize',position);window.visualViewport?.addEventListener('scroll',position);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)close();});
  window.addEventListener('telechat-profile-music-updated-v97',()=>{if(dialog)renderList();});
  window.telechatMusicV96 = {
    async getTracks(){const context=scope();ensureDialog();await loadLibrary();check(context);return tracks.map(t=>({...t}));},
    getState(){if(activeOwner!==owner())resetAccount(owner());const media=player();return {track:current?{...current}:null,paused:media.paused,time:media.currentTime||0,duration:media.duration||current?.duration||0,repeat,shuffle,loading,error:playError,volume:userVolume};},
    resume:resumeMusic,
    async playTrack(track,items=[],options={}){const nick=syncOwner();ensureDialog();queue=items.map(t=>({...t,owner:nick}));return play({...track,owner:nick},options.autoplay!==false);},
    async getFile(id){const context=scope();await loadLibrary();check(context);if(!tracks.some(t=>t.id===id&&t.owner===context.nick))throw new Error('Трек не найден');const file=await read('files',id);check(context);return file;},
    async importFiles(files){const context=scope();ensureDialog();await addFiles(files);check(context);window.dispatchEvent(new Event('telechat-music-library-v117'));return tracks.map(t=>({...t}));},
    async importFilesReport(files){const context=scope();ensureDialog();const result=await addFiles(files);check(context);window.dispatchEvent(new Event('telechat-music-library-v117'));return result;},
    async removeLocal(id){const context=scope();await loadLibrary();check(context);const t=tracks.find(t=>t.id===id&&t.owner===context.nick);if(!t)return;await write(t,null,true,context);check(context);libraryRevision++;if(current?.id===id)stop();tracks=tracks.filter(t=>t.id!==id);renderList();window.dispatchEvent(new Event('telechat-music-library-v117'));},
    async saveLink(track){const context=scope();ensureDialog();await loadLibrary();check(context);const url=normalizeLink(track.url);if(tracks.some(t=>t.url===url))return;if(tracks.length>=COUNT_LIMIT)throw new Error('В библиотеке уже 100 треков');const item={...track,id:crypto.randomUUID(),owner:context.nick,url,kind:'link',size:0,added:Date.now()};await write(item,null,false,context);check(context);libraryRevision++;tracks.unshift(item);renderList();window.dispatchEvent(new Event('telechat-music-library-v117'));},
    inspectAudio,normalizeLink,pause:pauseMusic,seek:seekTo,step,stop,
    toggle(){if(loading){pauseMusic();return;}if(current)return play(current,true,!!playError);},
    retry(){if(current)return play(current,true,true);},
    setRepeat(value){repeat=!!value;updatePlayers();},setShuffle(value){shuffle=!!value;updatePlayers();},
    setVolume(value){userVolume=Math.max(0,Math.min(1,Number(value)||0));applyVolume();},
    setSleepGain(value){sleepGain=Math.max(0,Math.min(1,Number(value)||0));applyVolume();},
    openLocal(trigger){return open(trigger,true);},
    async playLink(track,nick) {
      if(!owner())return;
      const user=syncOwner();
      const url = normalizeLink(track.url);
      if(current?.kind==='link'&&current.url===url&&current.owner===owner())return play(current,true,!!playError);
      if(owner()!==user)return;queue=[];
      return play({id:'profile:'+nick+':'+url,owner:user,kind:'link',url,title:track.title||'Музыка профиля',duration:track.duration||0,
        artist:track.artist||'',cover_url:track.cover_url||''});
    }
  };
  for (const name of ['play','pause','timeupdate','loadedmetadata','durationchange']) audio.addEventListener(name,updatePlayers);
  audio.addEventListener('loadedmetadata',()=>{if(current&&!isCloud(current)&&Number.isFinite(audio.duration)){current.duration=audio.duration;updatePlayers();}});
  if ('mediaSession' in navigator) {
    for (const [action,handler] of Object.entries({play:()=>current&&player().paused&&play(current),pause:pauseMusic,previoustrack:()=>step(-1),nexttrack:()=>step(1),seekto:event=>seekTo(event.seekTime)})) {
      try {navigator.mediaSession.setActionHandler(action,handler);} catch (_) {}
    }
  }
  audio.addEventListener('ended',ended);
  audio.addEventListener('error',() => {if(current&&!isCloud(current)&&audio.error){playError=playbackFailure(audio.error);if(!audioStartAbort)notify(playError.message);updatePlayers();}});
  // A voice message or a call should never compete with music.
  document.addEventListener('play',event => {if (event.target !== audio && event.target instanceof HTMLMediaElement && !event.target.muted && event.target.volume > 0) pauseMusic();},true);
  new MutationObserver(() => {if(inCall()) pauseMusic();}).observe(document.body,{attributes:true,attributeFilter:['class']});
  window.addEventListener('pagehide',stop);
  window.addEventListener('telechat-account-ready-v175',()=>resetAccount(owner()));
})();
