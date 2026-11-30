/* A deliberately read-only peek. No media downloads, subscriptions or read receipts. */
(()=>{
 'use strict';
 const list=document.getElementById('contacts-list');
 if(!list||typeof window.HTMLDialogElement?.prototype.showModal!=='function')return;
 const owner=()=>typeof me==='undefined'?'':me?.nick||'';
 const glyph=name=>window.telechatIconsV125?.html(name)||'';
 let panel,current,job,timeout;
 const validNick=nick=>/^[a-z0-9_]{1,64}$/i.test(nick);
 function target(row){
  const who=owner();if(!who||!row?.isConnected||!list.contains(row))return null;
  const {chatKey:key,chatKind,nick,roomId}=row.dataset;
  if(chatKind==='room'){
   if(!/^[a-z0-9-]{1,64}$/i.test(roomId||'')||key!=='room_'+roomId)return null;
  }else if(!validNick(nick||'')||key!==window.chatKey?.(who,nick))return null;
  const title=row.querySelector('.contact-name')?.firstChild?.textContent?.trim()||row.dataset.originalName||'Чат';
  return {who,key,title,roomId:chatKind==='room'?roomId:'',row};
 }
 function stop(){clearTimeout(timeout);job?.abort();job=null;}
 function active(request){return panel.open&&current===request&&owner()===request.who;}
 function openRow(request,menu){
  if(!active(request))return;
  const row=list.querySelector('.contact[data-chat-key="'+CSS.escape(request.key)+'"]');
  if(!row||target(row)?.key!==request.key){panel.close();window.showToast?.('Чат больше недоступен');return;}
  panel.close();
  if(menu)window.telechatChatActionsV52?.open(row,row.querySelector('.chat-more-v52')?.getBoundingClientRect()||row.getBoundingClientRect());
  else row.click();
 }
 function ensure(){
  if(panel)return;
  panel=document.createElement('dialog');panel.id='exstra-chat-peek-v243';panel.className='exstra-quick-dialog-v243';panel.setAttribute('aria-labelledby','chat-peek-title-v243');
  panel.innerHTML=`<header><div><small>БЫСТРЫЙ ПРОСМОТР</small><h2 id="chat-peek-title-v243"></h2></div><button type="button" data-peek-close aria-label="Закрыть просмотр">${glyph('close')}</button></header>
  <div class="exstra-peek-note-v243">${glyph('eye')}<span>Сообщения не отмечаются как прочитанные</span></div>
  <p class="exstra-peek-state-v243" role="status"></p><div class="exstra-peek-messages-v243" aria-label="Последние сообщения"></div>
  <footer><button type="button" data-peek-actions>Действия</button><button type="button" data-peek-open>Открыть чат</button></footer>`;
  document.body.append(panel);
  panel.querySelector('[data-peek-close]').onclick=()=>panel.close();
  panel.querySelector('[data-peek-open]').onclick=()=>current&&openRow(current,false);
  panel.querySelector('[data-peek-actions]').onclick=()=>current&&openRow(current,true);
  panel.addEventListener('click',e=>{if(e.target===panel)panel.close();});
  panel.addEventListener('close',()=>{if(panel.open)return;stop();current=null;panel.querySelector('.exstra-peek-messages-v243').replaceChildren();window.telechatPhoneV159?.refresh?.();});
 }
 const stamp=ts=>Number.isFinite(Number(ts))?new Date(Number(ts)).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'';
 function preview(text){
  const raw=String(text||'');
  let line=raw;
  try{line=window.messagePreviewText?.(raw)??raw;}catch(_){}
  if(line===raw&&raw.startsWith('__telechat_'))line='Вложение';
  return String(line).slice(0,400);
 }
 function paint(rows,request){
  const box=panel.querySelector('.exstra-peek-messages-v243'),fragment=document.createDocumentFragment();
  for(const row of [...rows].reverse()){
   const item=document.createElement('article');item.className='exstra-peek-message-v243';item.dataset.mine=String(row.from_nick===request.who);
   const meta=document.createElement('div'),author=document.createElement('strong'),time=document.createElement('time'),content=document.createElement('p');
   author.textContent=row.from_nick===request.who?'Ты':(typeof userCache!=='undefined'&&userCache[row.from_nick]?.name)||'@'+row.from_nick;
   time.textContent=stamp(row.ts);content.textContent=preview(row.text);meta.append(author,time);item.append(meta,content);fragment.append(item);
  }
  box.replaceChildren(fragment);
 }
 async function read(request,controller){
  const status=panel.querySelector('[role=status]'),query=q=>typeof q.abortSignal==='function'?q.abortSignal(controller.signal):q;
  timeout=setTimeout(()=>{
   if(active(request)&&job===controller){stop();status.textContent='Не удалось дождаться сообщений. Открой просмотр ещё раз.';}
  },6500);
  try{
   if(request.roomId){
    const access=await query(sb.from('room_members').select('room_id').eq('room_id',request.roomId).eq('user_nick',request.who).maybeSingle());
    if(!active(request)||job!==controller)return;
    if(access.error)throw access.error;
    if(!access.data){status.textContent='Нет доступа к этому чату.';return;}
   }
   const result=await query(sb.from('messages').select('from_nick,text,ts').eq('chat_key',request.key).eq('deleted',false).order('ts',{ascending:false}).order('id',{ascending:false}).limit(6));
   if(!active(request)||job!==controller)return;
   if(result.error)throw result.error;
   const rows=Array.isArray(result.data)?result.data.slice(0,6):[];paint(rows,request);
   status.textContent=rows.length?'':'Пока нет сообщений.';
  }catch(_){if(active(request)&&job===controller)status.textContent='Не удалось загрузить сообщения. Попробуй ещё раз.';}
  finally{if(job===controller){clearTimeout(timeout);job=null;}}
 }
 function open(row){
  const request=target(row);if(!request)return false;
  if(panel?.open&&current?.key===request.key&&current?.who===request.who)return true;
  if(document.querySelector('dialog[open]'))return false;
  ensure();window.telechatChatActionsV52?.close();stop();current=request;
  panel.querySelector('h2').textContent=request.title;
  panel.querySelector('[role=status]').textContent='Загружаем последние сообщения…';
  panel.querySelector('.exstra-peek-messages-v243').replaceChildren();
  panel.showModal();window.telechatPhoneV159?.refresh?.();
  job=new AbortController();void read(request,job);return true;
 }
 window.addEventListener('telechat-account-ready-v175',()=>{if(current&&current.who!==owner()){stop();panel.close();}});
 window.addEventListener('pagehide',()=>{if(panel?.open){stop();panel.close();}});
 window.exstraChatPeekV243=Object.freeze({open});
})();
