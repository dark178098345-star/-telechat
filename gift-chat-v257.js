/* The DM only renders private, server-confirmed wallet events, not user text markers. */
(()=>{
 'use strict';
 const api=window.exstraWalletV197,main=document.getElementById('active-chat'),box=document.getElementById('messages');
 if(!api?.giftActivity||!main||!box)return;
 const nick=value=>/^[a-z0-9_]{1,64}$/.test(String(value||''))?String(value):'';
 const id=value=>/^[1-9][0-9]{0,17}$/.test(String(value||''))?String(value):'';
 const asset=value=>/^[a-z_]{1,64}$/.test(String(value||''))?String(value):'';
 const art=()=>window.exstraGiftArtV198,stage=()=>window.exstraGiftStagesV257;
 const node=(tag,name,value)=>{const el=document.createElement(tag);if(name)el.className=name;if(value!==undefined)el.textContent=value;return el;};
 const colors={rose:'#fb9cb6',violet:'#bda2fd',blue:'#92bcf2',cyan:'#88dbdf',indigo:'#a6acfc',black:'#98a5b9',amber:'#f8d785',green:'#8cd5aa',orange:'#f7a282',red:'#e78d8e',graphite:'#969da6',silver:'#d2d9e0'};
 let owner='',peer='',key='',rows=[],pinned='',nextAt=0,timer=0,pending=null,revision=0,updateDue=false,renderQueued=false,unsupported=false,nativeHidden=false;
 const entries=new Map(),seen=new Set();
 function identity(){
  try {
   const own=nick(api.owner()),target=!currentRoom&&nick(typeof currentChat==='object'?currentChat?.nick:currentChat);
   const active=main.style.display!=='none'&&target?String(conversationKey()||''):'';
   return [own,active?target:'',active];
  }catch(_){return ['','',''];}
 }
 function detach(e){e.mount?.release();e.el.remove();}
 function resetRows(){for(const e of entries.values())detach(e);entries.clear();rows=[];}
 function state(){
  const [newOwner,newPeer,newKey]=identity();
  if(newOwner!==owner){owner=newOwner;seen.clear();nextAt=Date.now();pinned='';unsupported=false;revision++;}
  if(newPeer!==peer||newKey!==key){peer=newPeer;key=newKey;revision++;resetRows();updateDue=true;}
 }
 function refresh(now=false){
  state();clearTimeout(timer);
  if(!owner||unsupported||document.hidden||nativeHidden||!document.hasFocus()||navigator.onLine===false)return;
  timer=setTimeout(fetchFeed,now?120:24000);
 }
 function valid(raw){
  return raw&&id(raw.id)&&nick(raw.actor)&&nick(raw.target)&&Number.isFinite(Number(raw.at))&&Number(raw.at)>0&&Number.isSafeInteger(Number(raw.amount))&&Number(raw.amount)>0&&
   (raw.kind==='transfer'||raw.kind==='gift'&&asset(raw.gift_id)&&id(raw.gift_record));
 }
 async function fetchFeed(){
  state();if(pending||!owner||unsupported||document.hidden||nativeHidden||!document.hasFocus()||navigator.onLine===false)return;
  const started={owner,peer,revision};pending=started;updateDue=false;
  const after=Math.max(0,nextAt-3000);
  try{
   const response=await api.giftActivity('feed',{peer:peer||null,after});
   state();if(started.owner!==owner||!response||!Array.isArray(response.dm)||!Array.isArray(response.incoming))return;
   if(Number.isFinite(Number(response.now)))nextAt=Number(response.now);
   pinned=id(response.pinned);
   for(const row of response.incoming){
    if(!valid(row)||row.target!==owner||row.actor===owner||seen.has(String(row.id)))continue;
    seen.add(String(row.id));if(seen.size>100)seen.delete(seen.values().next().value);
    if(!window.telechatIsBlockedV74?.(row.actor)&&!window.telechatShouldSilenceV74?.(row.actor))window.exstraGiftToastsV257?.show(row);
   }
   if(started.revision!==revision)return;
   rows=response.dm.filter(r=>valid(r)&&((r.actor===owner&&r.target===peer)||(r.target===owner&&r.actor===peer))&&!window.telechatIsBlockedV74?.(peer));
   paint();
  }catch(e){if(started.owner===owner&&/ещё не подключён|PGRST202/.test(e.message))unsupported=true;}
  finally{pending=null;refresh(updateDue||started.revision!==revision);}
 }
 function picture(n){
  let user;try{user=userCache[n]||{nick:n};}catch(_){user={nick:n};}
  return window.exstraWalletRecipientsV198?.avatar(user)||node('span','wallet-event-avatar-v257',n[0].toUpperCase());
 }
 function photoLabel(n,on){
  let label=n;try{label=userCache[n]?.name||n;}catch(_){}
  const line=node('div','wallet-event-person-v257');line.append(picture(n),node('span','',on?'От '+label:'Для '+label));return line;
 }
 function pinLabel(){for(const e of entries.values())if(e.pin)e.pin.textContent=String(e.row.gift_record)===pinned?'Убрать из профиля':'Поставить в профиль';}
 function make(row){
  const mine=row.actor===owner,coin=row.kind==='transfer',artId=coin?'coin':row.gift_id;
  const el=node('article','wallet-event-v257'),body=node('div','wallet-event-body-v257'),visual=node('div','wallet-event-art-v257'),fallback=node('span','gift-fallback-v257');
  el.classList.toggle('wallet-event-mine-v257',mine);el.dataset.walletEventId=String(row.id);
  el.style.setProperty('--wallet-event-ink',coin?'#ffd47b':colors[row.theme]||colors.violet);
  if(coin)el.dataset.walletCoin='';
  if(coin)fallback.innerHTML=window.exstraGiftStagesV257?.coinIcon||'☾';
  else fallback.innerHTML=art()?.html(artId)||'✦';
  visual.append(fallback);const giftName=String(row.gift_name||'Подарок').slice(0,100);
  const title=node('strong','wallet-event-title-v257',coin?api.format(row.amount)+' Лун':giftName);
  body.append(node('small','wallet-event-kicker-v257',coin?'ПЕРЕВОД EXSTRACHAT':'ПОДАРОК EXSTRACHAT'),visual,title,photoLabel(mine?row.target:row.actor,!mine));
  if(row.note)body.append(node('p','wallet-event-note-v257',String(row.note).slice(0,120)));
  const date=new Date(Number(row.at));
  body.append(node('time','wallet-event-time-v257',date.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})));
  const entry={row,el,visual};
  if(!coin){
   const actions=node('div','wallet-event-actions-v257'),open=node('button','','Открыть');
   open.type='button';open.onclick=()=>{entry.mount?.burst();const show=()=>window.exstraGiftCardV207?.open({id:row.gift_record,gift_id:artId,gift_name:giftName,
    sender_nick:row.actor,owner_nick:row.target,message:row.note,theme:row.theme,created_at:Number(row.at),price:row.amount,rarity:row.rarity,limited:row.limited},{owned:true,trigger:open});
    if(window.exstraFlight)window.exstraFlight.surface('gift',el,show);else show();
   };
   actions.append(open);
   if(row.target===owner){
    const pin=entry.pin=node('button','','Поставить в профиль');pin.type='button';
    pin.onclick=async()=>{
     const me=owner;pin.disabled=true;
     const record=id(row.gift_record),remove=record===pinned;
     try{const result=await api.giftActivity(remove?'unpin':'pin',{record});if(me===owner&&result?.ok){pinned=remove?'':record;pinLabel();window.exstraFeaturedGiftV257?.invalidate(owner);window.showToast?.(remove?'Подарок убран из профиля':'Подарок в твоём профиле');}}
     catch(e){if(me===owner)window.showToast?.(e.message);}
     finally{pin.disabled=false;}
    };
    actions.append(pin);
   }
   body.append(actions);
  }
  el.append(body);
  entry.mount=stage()?.mount(visual,artId,{priority:5,burst:coin});art()?.watch(visual);
  return entry;
 }
 function paint(){
  if(!key||box.dataset.chatKeyV51!==key||box.classList.contains('v51-painting'))return;
  const empty=box.querySelector(':scope > .v51-empty-chat');if(empty)empty.hidden=rows.length>0;
  if(!rows.length&&!entries.size)return;
  const wanted=new Set(rows.map(r=>String(r.id)));
  if(entries.size===rows.length&&rows.every(r=>entries.get(String(r.id))?.el.parentNode===box)){pinLabel();return;}
  const near=box.scrollHeight-box.clientHeight-box.scrollTop<100,scrollBefore=box.scrollTop,rect=box.getBoundingClientRect();
  const messages=[...box.children].filter(el=>el._messageSourceV136);
  const anchor=!near&&messages.find(el=>el.getBoundingClientRect().bottom>rect.top);
  const y=anchor&&anchor.getBoundingClientRect().top;
  for(const [event,e] of entries)if(!wanted.has(event)){detach(e);entries.delete(event);}
  let cursor=0,changed=false;
  for(const row of rows){
   while(cursor<messages.length&&Number(messages[cursor]._messageSourceV136.ts||0)<=Number(row.at))cursor++;
   const before=messages[cursor]||null,event=String(row.id);
   if(!entries.has(event)){const e=make(row);entries.set(event,e);box.insertBefore(e.el,before);changed=true;}
   else{const e=entries.get(event);if(!e.el.isConnected){box.insertBefore(e.el,before);if(!e.mount)e.mount=stage()?.mount(e.visual,row.kind==='transfer'?'coin':row.gift_id,{priority:5,burst:row.kind==='transfer'});changed=true;}}
  }
  pinLabel();
  if(changed){if(near)box.scrollTop=box.scrollHeight;else if(anchor?.isConnected)box.scrollTop=scrollBefore+anchor.getBoundingClientRect().top-y;}
 }
 function onScene(){
  if(renderQueued)return;renderQueued=true;queueMicrotask(()=>{
   renderQueued=false;const was=revision,oldOwner=owner;state();
   if(was!==revision||oldOwner!==owner)refresh(true);
   paint();
  });
 }
 const watch=new MutationObserver(onScene);
 watch.observe(box,{childList:true,attributes:true,attributeFilter:['class','data-chat-key-v51']});
 watch.observe(main,{attributes:true,attributeFilter:['style','class']});
 new MutationObserver(onScene).observe(document.getElementById('chat-screen')||main,{attributes:true,attributeFilter:['class']});
 for(const event of ['focus','online','telechat-account-ready-v175','exstra-gift-sent-v257'])addEventListener(event,()=>{updateDue=true;refresh(true);});
 addEventListener('blur',()=>clearTimeout(timer));document.addEventListener('visibilitychange',()=>refresh(true));
 addEventListener('telechat-native-visibility',e=>{nativeHidden=e.detail?.background===true;refresh(true);});
 refresh(true);
})();
