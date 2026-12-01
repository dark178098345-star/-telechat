/* Attachments reuse the existing composer, durable sender and context menu. */
(()=>{'use strict';
 const $=id=>document.getElementById(id),esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const icon=name=>window.telechatIconsV125?.html(name)||'';
 const max=20*1024*1024;let uploading=false,uploadController=null,readOwner='',cacheBytes=0;
 const readCache=new Map(),readFlights=new Map(),cacheLimit=32*1024*1024;
 const unpackBefore=unpackMedia,renderBefore=renderMessageContent,previewBefore=messagePreviewText,pendingBefore=renderPendingMedia,sendBefore=sendMsg;
 const descriptor=raw=>{try{const d=JSON.parse(raw);return d&&/^[0-9a-f-]{36}$/i.test(d.id)&&typeof d.name==='string'&&d.name.length<=180&&Number.isFinite(d.size)&&d.size>0&&d.size<=max?d:null;}catch(_){return null;}};
 unpackMedia=function(text){const old=unpackBefore(text);if(old)return old;try{if(!String(text).startsWith(MEDIA_PREFIX))return null;const m=JSON.parse(text.slice(MEDIA_PREFIX.length));if(m.kind==='album')return window.exstraPhotoAlbumV183?.parse(m.data)?m:null;return m.kind==='file'&&descriptor(m.data)?m:null;}catch(_){return null;}};
 const photo=d=>d?.view==='image'&&/^image\/(jpeg|png|webp)$/.test(d.mime||'');
 messagePreviewText=function(text){const m=unpackMedia(text);if(m?.kind==='album')return 'Альбом · '+window.exstraPhotoAlbumV183.parse(m.data).length+' фото'+(m.caption?' · '+(window.exstraEmojiPlainV182?.(m.caption)??m.caption):'');if(m?.kind==='file'){const d=descriptor(m.data);return (photo(d)?'Фотография':'Файл: '+d.name)+(m.caption?' · '+(window.exstraEmojiPlainV182?.(m.caption)??m.caption):'');}return previewBefore(text);};
 const size=n=>n>=1048576?(n/1048576).toFixed(1)+' МБ':Math.max(1,Math.ceil(n/1024))+' КБ';
 renderMessageContent=function(text){const m=unpackMedia(text);if(m?.kind!=='file')return renderBefore(text);const d=descriptor(m.data);return '<button type="button" class="attachment-file-v141" data-file-v141="'+esc(d.id)+'" data-attachment-v179="'+esc(JSON.stringify(d))+'" aria-label="Сохранить файл '+esc(d.name)+'">'+icon('file')+'<span><strong>'+esc(d.name)+'</strong><small>'+size(d.size)+' · Скачать</small></span>'+icon('download')+'</button>'+(m.caption?'<div class="media-caption">'+(window.telechatEmojiV127?.decorate(esc(m.caption),false)||esc(m.caption))+'</div>':'');};
 async function api(action,data,signal){const owner=me?.nick;if(!owner)throw Error('Сначала войди в аккаунт');const pass=me.pass||($('l-login')?.value.trim().toLowerCase()===owner?$('l-pass')?.value:'');let q=sb.rpc('telechat_files_v141',{p_nick:owner,p_pass:pass||'',p_action:action,p_data:data});if(signal&&q.abortSignal)q=q.abortSignal(signal);const r=await q;if(r.error)throw r.error;if(me?.nick!==owner)throw Error('Аккаунт изменился');return r.data;}
 async function waitBackground(job,signal,ms){
  if(ms<=0||!job?.background||signal.aborted)return;
  await new Promise(resolve=>{
   const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',finish);job.wake=null;resolve();};
   const timer=setTimeout(finish,ms);job.wake=finish;signal.addEventListener('abort',finish,{once:true});
  });
 }
 async function downloadFetch(ticket,signal,input,init,job){
  const response=await fetch(input,{...init,signal,cache:'no-store',...(job?.background?{priority:'low'}:{})});if(!response.ok)return response;
  const length=Number(response.headers.get('content-length')),encoding=response.headers.get('content-encoding');
  if((!encoding||encoding==='identity')&&length>ticket.size){await response.body?.cancel();throw Error('Размер загрузки превышает размер вложения');}
  if(response.body&&typeof TransformStream==='function'){
   const started=performance.now();let total=0;const stream=new TransformStream({async transform(chunk,controller){
    total+=chunk.byteLength;if(total>ticket.size)throw Error('Размер загрузки превышает размер вложения');
    if(job?.background)await waitBackground(job,signal,total/150-(performance.now()-started)); // 150 bytes/ms
    if(signal.aborted)throw new DOMException('Отменено','AbortError');
    controller.enqueue(chunk);
   }});
   return new Response(response.body.pipeThrough(stream),{status:response.status,statusText:response.statusText,headers:response.headers});
  }
  return response;
 }
 const storage=(ticket,signal,upload=false,job=null)=>window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{global:{headers:{'x-telechat-file-token':ticket.token},...(signal?{fetch:(input,init)=>upload?fetch(input,{...init,signal,cache:'no-store'}):downloadFetch(ticket,signal,input,init,job)}:{})},auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}).storage.from('chat-files');
 function guarded(promise,signal){return new Promise((resolve,reject)=>{if(signal.aborted){reject(new DOMException('Отменено','AbortError'));return;}const abort=()=>reject(new DOMException('Отменено','AbortError'));signal.addEventListener('abort',abort,{once:true});Promise.resolve(promise).then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));});}
 function syncReadOwner(){const owner=me?.nick||'';if(owner!==readOwner){for(const job of readFlights.values())job.controller.abort();readFlights.clear();readCache.clear();cacheBytes=0;readOwner=owner;}return owner;}
 function rememberFile(id,value,owner){if(syncReadOwner()!==owner)return;const old=readCache.get(id);if(old){cacheBytes-=old.blob.size;readCache.delete(id);}while(readCache.size&&(cacheBytes+value.blob.size>cacheLimit||readCache.size>=24)){const [key,item]=readCache.entries().next().value;readCache.delete(key);cacheBytes-=item.blob.size;}if(value.blob.size<=cacheLimit){readCache.set(id,value);cacheBytes+=value.blob.size;}}
 function cachedFile(id){syncReadOwner();const item=readCache.get(id);if(item){readCache.delete(id);readCache.set(id,item);}return item||null;}
 function matchesFile(item,d){return item?.blob?.size===d.size&&item.mime===d.mime;}
 async function diskFile(d){const owner=syncReadOwner();if(!d||!owner)return null;const value=await window.exstraMediaCacheV248?.get(owner,d);return syncReadOwner()===owner?value||null:null;}
 async function loadFile(raw,{automatic=false,background=false}={}){const d=typeof raw==='string'?descriptor(raw):descriptor(JSON.stringify(raw)),owner=syncReadOwner();if(!d||!owner)throw Error('Не удалось прочитать вложение');const cached=cachedFile(d.id);if(matchesFile(cached,d))return cached;const existing=readFlights.get(d.id);if(existing&&!existing.controller.signal.aborted&&existing.d.size===d.size&&existing.d.mime===d.mime){
  if(!automatic&&!background)existing.automatic=false;if(!background){existing.background=false;existing.wake?.();}return existing.promise;
 }
  const controller=new AbortController(),job={controller,d,automatic:automatic||background,background,promise:null,timedOut:false,wake:null};
  job.promise=(async()=>{const timer=setTimeout(()=>{job.timedOut=true;controller.abort();},background?75000:30000);
   try{
    const saved=await diskFile(d);
    if(controller.signal.aborted||syncReadOwner()!==owner)throw new DOMException('Отменено','AbortError');
    if(saved){rememberFile(d.id,saved,owner);return saved;}
    if(navigator.onLine===false)throw Error('Нет соединения с интернетом');
    if(job.background&&typeof TransformStream!=='function')throw Error('Фоновая загрузка не поддерживается');
    const ticket=await api('read',{id:d.id},controller.signal);
    if(!ticket||ticket.id!==d.id||!Number.isFinite(ticket.size)||ticket.size<1||ticket.size>max||ticket.size!==d.size)throw Error('Размер вложения изменился');
    if(job.automatic&&ticket.mime!==d.mime)throw Error('Тип вложения изменился');
    if(controller.signal.aborted)throw new DOMException('Отменено','AbortError');
    const result=await storage(ticket,controller.signal,false,job).download(d.id+'/file');
    if(controller.signal.aborted||syncReadOwner()!==owner)throw new DOMException('Отменено','AbortError');if(result.error)throw result.error;
    if(!(result.data instanceof Blob)||result.data.size!==ticket.size)throw Error('Файл загрузился не полностью');
    const value={blob:result.data,name:ticket.name,mime:ticket.mime,size:ticket.size};rememberFile(d.id,value,owner);
    const savedToDisk=window.exstraMediaCacheV248?.put(owner,d,value);
    if(background)await savedToDisk;
    return value;
   }catch(error){if(job.timedOut)throw Error('Загрузка заняла слишком много времени. Повтори попытку.');if(controller.signal.aborted)throw new DOMException('Отменено','AbortError');throw error;}
   finally{clearTimeout(timer);if(readFlights.get(d.id)===job)readFlights.delete(d.id);}
  })();readFlights.set(d.id,job);return job.promise;
 }
 function abortAutomaticReads(){for(const job of readFlights.values())if(job.automatic)job.controller.abort();}
 function abortBackgroundReads(){for(const job of readFlights.values())if(job.background)job.controller.abort();}
 window.addEventListener('telechat-account-ready-v175',syncReadOwner);
 function errorToast(error){showToast(/PGRST202|function.*does not exist/i.test((error?.code||'')+' '+(error?.message||''))?'Хранилище файлов ещё не подключено':error?.message||'Не удалось загрузить файл');}
 function selected(file,{direct=false}={}){if(!file||uploading)return false;if(!conversationKey()||!canWriteCurrent()){showToast('Здесь нельзя отправлять файлы');return false;}if(file.size<=0||file.size>max){showToast('Выбери непустой файл до 20 МБ');return false;}
  window.telechatVoiceV125?.cancel();pendingMedia={kind:'file',data:'',duration:0,_fileV141:file,...(direct?{_dropDirectV203:true}:{})};renderPendingMedia();return true;
 }
 renderPendingMedia=function(){if(pendingMedia?.kind!=='file'){const result=pendingBefore();if(uploading&&pendingMedia?.kind==='image'){const label=$('pending-media')?.querySelector('.pending-label');if(label)label.textContent='Загружаем фотографию…';}return result;}const file=pendingMedia._fileV141||descriptor(pendingMedia.data);if(!file)return;const box=$('pending-media');box.classList.add('show');box.innerHTML=icon('file')+'<div class="pending-label">'+esc(file.name)+'<small>'+size(file.size)+(uploading?' · Загружаем…':' · Готов к отправке')+'</small></div><button type="button" class="pending-remove" aria-label="Убрать файл">×</button>';box.querySelector('button').onclick=()=>cancelPendingMedia();};
 sendMsg=async function(...args){
  if(window.exstraPhotoComposeV182?.isPreparing()){showToast('Фото ещё подготавливается');return;}
  if(uploading)return;
  const media=pendingMedia,album=media?._albumV183;
  const isPhoto=media?.kind==='image'&&(media._photoBlobV182 instanceof Blob||/^data:image\/(jpeg|png|webp);base64,/i.test(media.data||''));
  if(!album&&!media?._fileV141&&!isPhoto)return sendBefore.apply(this,args);
  const key=conversationKey(),owner=me?.nick;if(!key||!canWriteCurrent())return;
  if(album&&(!Array.isArray(album)||album.length<2||album.length>10||album.some(item=>!(item.blob instanceof Blob))||album.reduce((n,item)=>n+item.blob.size,0)>40*1048576)){showToast('Выбери от 2 до 10 фото, до 40 МБ после сжатия');return;}
  if(navigator.onLine===false){showToast('Нет сети. Вложение осталось для повтора. Не закрывай приложение до отправки.');return;}
  const captionAtSend=media._dropDirectV203?'':$('msg-input')?.value||'',encodedCaption=window.exstraEmojiComposerV182?.serialize(captionAtSend)??captionAtSend,controller=new AbortController();
  uploadController=controller;let timedOut=false,handedOff=false;
  const timeout=setTimeout(()=>{timedOut=true;controller.abort();},album?180000:90000),tickets=[];
  uploading=true;$('input-area')?.setAttribute('aria-busy','true');renderPendingMedia();
  const current=()=>!controller.signal.aborted&&pendingMedia===media&&conversationKey()===key&&me?.nick===owner;
  try{
   const sources=album||[isPhoto?{blob:media._photoBlobV182 instanceof Blob?media._photoBlobV182:await (await fetch(media.data)).blob()}: {file:media._fileV141}];
   const descriptors=[];
   for(const [index,source] of sources.entries()){
    if(!current())throw new DOMException('Отменено','AbortError');
    let file=source.file;
    if(!file){const blob=source.blob,ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'})[blob.type];if(!ext||blob.size<1||blob.size>max)throw Error('Не удалось подготовить фотографию до 20 МБ');file=new File([blob],'photo-'+Date.now()+'-'+(index+1)+'.'+ext,{type:blob.type});}
    if(album){media._uploadStatusV183='Загружаем '+(index+1)+' из '+sources.length+'…';renderPendingMedia();}
    const ticket=await guarded(api('reserve',{chat_key:key,name:file.name.slice(0,180),size:file.size,mime:file.type||'application/octet-stream'},controller.signal),controller.signal);
    if(!ticket?.id||!ticket.token||ticket.size!==file.size||ticket.mime!==(file.type||'application/octet-stream'))throw Error('Сервер не подтвердил подготовку вложения');
    const allocation={ticket,attempted:false};tickets.push(allocation);
    if(!current())throw new DOMException('Отменено','AbortError');
    allocation.attempted=true;
    const result=await guarded(storage(ticket,controller.signal,true).upload(ticket.id+'/file',file,{contentType:'application/octet-stream',upsert:false}),controller.signal);if(result.error)throw result.error;
    if(!current())throw new DOMException('Отменено','AbortError');
    const value={blob:file,name:ticket.name,mime:ticket.mime,size:ticket.size};
    const description={id:ticket.id,name:ticket.name,size:ticket.size,mime:ticket.mime,...(isPhoto||album?{view:'image'}:{})};
    rememberFile(ticket.id,value,owner);descriptors.push(description);
   }
   const data=album?JSON.stringify({v:1,items:descriptors}):JSON.stringify(descriptors[0]);
   if(album&&!window.exstraPhotoAlbumV183?.parse(data))throw Error('Не удалось собрать альбом');
   media.kind=album?'album':'file';media.data=data;delete media._fileV141;delete media._photoBlobV182;
   handedOff=true;clearTimeout(timeout);
   const input=$('msg-input'),nextDraft=input?.value||'',entities=window.exstraEmojiComposerV182?.capture(),edited=nextDraft!==captionAtSend;
   media._captionSnapshotV182=encodedCaption;if(edited&&input&&!media._dropDirectV203)input.value=captionAtSend;
   try{await sendBefore.apply(this,args);if(me?.nick===owner)for(const d of descriptors){const value=cachedFile(d.id);if(value)void window.exstraMediaCacheV248?.put(owner,d,value);}}finally{if(edited&&input&&me?.nick===owner&&conversationKey()===key&&(input.value===''||input.value===captionAtSend)){input.value=nextDraft;input.dispatchEvent(new Event('input',{bubbles:true}));window.exstraEmojiComposerV182?.restore(entities);window.autoResize?.(input);}delete media._captionSnapshotV182;}
  }catch(error){
   if(timedOut)showToast('Отправка заняла слишком много времени. Вложение осталось для повтора. Не закрывай приложение.');
   else if(navigator.onLine===false)showToast('Соединение прервалось. Вложение осталось для повтора. Не закрывай приложение.');
   else if(error.name!=='AbortError')errorToast(error);
  }finally{
   clearTimeout(timeout);uploadController=null;uploading=false;delete media._uploadStatusV183;$('input-area')?.removeAttribute('aria-busy');if(pendingMedia===media)renderPendingMedia();
   if(tickets.length&&!handedOff&&me?.nick===owner){
    const cleanup=new AbortController(),timer=setTimeout(()=>cleanup.abort(),8000);
    try{await Promise.all(tickets.map(async({ticket,attempted})=>{try{if(attempted){const removed=await guarded(storage(ticket,cleanup.signal,true).remove([ticket.id+'/file']),cleanup.signal);if(removed.error)throw removed.error;}await guarded(api('cancel',{id:ticket.id},cleanup.signal),cleanup.signal);}catch(_){/* Best effort; never remove files handed to the durable sender. */}}));}
    finally{clearTimeout(timer);}
   }
  }
 };
 const cancelBefore=window.cancelPendingMedia;if(typeof cancelBefore==='function')window.cancelPendingMedia=function(...args){uploadController?.abort();return cancelBefore.apply(this,args);};
 window.addEventListener('offline',()=>uploadController?.abort());window.addEventListener('telechat-account-ready-v175',()=>uploadController?.abort());
 async function saveBlob(blob,name){
  const filename=String(name||'telechat-file').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,180);
  if(window.TelechatAndroid?.isApp?.()&&navigator.canShare?.({files:[new File([blob],filename,{type:blob.type})]})){await navigator.share({files:[new File([blob],filename,{type:blob.type})]});return;}
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 const downloads=new Set();
 async function download(raw){const d=typeof raw==='string'?descriptor(raw):raw;if(!d||downloads.has(d.id))return;downloads.add(d.id);try{const value=await loadFile(d);await saveBlob(value.blob,value.name);}catch(e){if(e.name!=='AbortError')errorToast(e);}finally{downloads.delete(d.id);}}
 async function saveMessage(message){const m=unpackMedia(message?.text);if(!m)return;if(m.kind==='album')return window.exstraAlbumViewerV183?.open(window.exstraPhotoAlbumV183.parse(m.data));if(m.kind==='file')return download(descriptor(m.data));if(!['image','voice'].includes(m.kind))return;try{const response=await fetch(m.data),blob=await response.blob();const ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','audio/ogg':'ogg','audio/mp4':'m4a','audio/mpeg':'mp3','audio/wav':'wav'})[blob.type.split(';')[0]]||'webm';await saveBlob(blob,'telechat-'+(message.id||Date.now())+'.'+ext);}catch(e){if(e.name!=='AbortError')errorToast(e);}}
 $('messages')?.addEventListener('click',event=>{const button=event.target.closest('[data-file-v141]');if(button){event.preventDefault();download(descriptor(button.dataset.attachmentV179||''));}});
 const tools=document.querySelector('.composer-tools');if(!tools)return;
 const oldPhoto=tools.querySelector('[onclick*="chat-photo-input"]'),poll=tools.querySelector('[onclick*="openPollModal"]');oldPhoto?.remove();poll?.remove();
 const trigger=document.createElement('button');trigger.type='button';trigger.id='attach-button-v141';trigger.className='composer-tool';trigger.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 12V6a4 4 0 0 1 8 0v11a6 6 0 0 1-12 0V7m8-1v11a2 2 0 0 1-4 0v-5"/></svg>';trigger.setAttribute('aria-label','Прикрепить');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls','attachment-menu-v141');tools.prepend(trigger);
 const menu=document.createElement('div');menu.id='attachment-menu-v141';menu.hidden=true;menu.setAttribute('role','dialog');menu.setAttribute('aria-label','Вложения');menu.innerHTML=[['photo','image','Фото'],['video','video','Видео'],['file','file','Файл до 20 МБ'],['poll','chart','Опрос']].map(([action,symbol,label])=>'<button type="button" data-attach="'+action+'">'+icon(symbol)+'<span>'+label+'</span></button>').join('');document.body.append(menu);
 const fileInput=document.createElement('input');fileInput.type='file';fileInput.hidden=true;fileInput.id='attachment-input-v141';document.body.append(fileInput);fileInput.onchange=()=>{const file=fileInput.files?.[0];fileInput.value='';selected(file);};
 function close(focus=false){menu.hidden=true;trigger.setAttribute('aria-expanded','false');if(focus)trigger.focus();}
 function position(){const r=trigger.getBoundingClientRect(),v=window.visualViewport,h=v?.height||innerHeight,top=v?.offsetTop||0;menu.style.left=Math.max(8,Math.min(r.left,innerWidth-240))+'px';menu.style.top=Math.max(top+8,Math.min(r.top-menu.offsetHeight-8,top+h-menu.offsetHeight-8))+'px';}
 trigger.onclick=()=>{if(!menu.hidden){close();return;}menu.hidden=false;trigger.setAttribute('aria-expanded','true');position();menu.querySelector('button').focus();};
 menu.onclick=event=>{const action=event.target.closest('[data-attach]')?.dataset.attach;if(!action)return;close();if(action==='photo')$('chat-photo-input').click();else if(action==='poll')openPollModal();else{fileInput.accept=action==='video'?'video/*':'';fileInput.click();}};
 document.addEventListener('pointerdown',event=>{if(!menu.contains(event.target)&&!trigger.contains(event.target))close();});document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!menu.hidden){event.preventDefault();close(true);}});addEventListener('resize',()=>close());window.visualViewport?.addEventListener('resize',()=>close());
 const record=$('record-btn');record?.classList.add('voice-button-v141');if(record){if(!record.querySelector('svg'))record.innerHTML=icon('mic');tools.append(record);}
 window.telechatAttachmentsV141={saveMessage,downloadFile:download,canSave:message=>!!unpackMedia(message?.text),selectFile:selected,loadFile,cachedFile,diskFile,abortAutomaticReads,abortBackgroundReads,
  foregroundBusy:()=>uploading||[...readFlights.values()].some(job=>!job.background&&!job.controller.signal.aborted),descriptor,isPhoto:photo,isUploading:()=>uploading,cancelUpload:()=>uploadController?.abort()};
})();
