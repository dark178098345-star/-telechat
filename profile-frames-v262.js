/* Profile frame collection. No local purchase/equip fallback; only the server can grant ownership. */
(()=>{'use strict';
 const renderer=window.exstraAvatarFramesV262;
 if(!renderer)return;
 const rpc='exstra_avatar_frames_rpc_v262';
 const getUser=()=>{try{return me||null;}catch(_){return null;}};
 const money=value=>Number(value).toLocaleString('ru-RU')+' Лун';
 const lock='<svg aria-hidden="true" viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="4" y="9" width="12" height="8" rx="2"/><path d="M6.5 9V6.5a3.5 3.5 0 0 1 7 0V9m-3.5 3v2"/></svg>';
 let dialog,previous,items=[],selected='',status=null,confirmed='',session=0,owner='',busy=false;
 const $=selector=>dialog.querySelector(selector);
 const button=(title,fn)=>{const node=document.createElement('button');node.type='button';node.textContent=title;node.onclick=fn;return node;};
 function note(text){$('[data-frame-note]').textContent=text;}
 const item=()=>items.find(frame=>frame.id===selected);
 const canUse=()=>!!status&&status.ok===true&&Array.isArray(status.owned)&&!!status.prices;
 const isOwned=frame=>status?.owned?.includes(frame.id)===true;
 const priceOf=frame=>{const value=status?.prices?.[frame.id];return Number.isSafeInteger(value)&&value>0?value:null;};
 function build(){
  dialog=document.createElement('dialog');dialog.id='profile-frames-v262';dialog.setAttribute('aria-labelledby','frame-title-v262');
  dialog.innerHTML=`<header><div><small>ПРОФИЛЬ · КОЛЛЕКЦИЯ</small><h2 id="frame-title-v262">Рамки профиля</h2></div><button type="button" data-frame-close aria-label="Закрыть">×</button></header>
   <div class="frame-shop-layout-v262"><section class="frame-shop-list-v262" aria-label="Коллекция рамок"></section><section class="frame-shop-preview-v262" aria-label="Предпросмотр рамки">
    <div class="frame-stage-v262"><div class="frame-preview-avatar-v262" role="img" aria-label="Твоя аватарка"></div></div>
    <span data-frame-label></span><h3 data-frame-name></h3><p data-frame-balance></p><div data-frame-actions></div>
    <section data-frame-confirm hidden aria-label="Подтверждение покупки"><p></p><div></div></section><p data-frame-note role="status" aria-live="polite"></p>
   </section></div>`;
  document.body.append(dialog);
  $('[data-frame-close]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{session++;busy=false;confirmed='';status=null;if(previous?.isConnected)previous.focus({preventScroll:true});});
  dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close();});
 }
 function paintGrid(){
  const list=$('.frame-shop-list-v262');list.replaceChildren();
  for(const [key,label] of Object.entries(renderer.rarities)){
   const frames=items.filter(frame=>frame.rarity===key);if(!frames.length)continue;
   const group=document.createElement('section'),heading=document.createElement('h3'),grid=document.createElement('div');
   group.dataset.frameRarity=key;heading.textContent=label;grid.className='frame-shop-grid-v262';
   for(const frame of frames){
    const tile=button('',()=>{if(busy)return;selected=frame.id;confirmed='';note('');paint();});tile.className='frame-tile-v262';tile.dataset.frameTile=frame.id;
    const image=document.createElement('img');image.alt='';image.loading='lazy';image.decoding='async';image.width=96;image.height=96;image.src=renderer.url(frame.compactFile);
    const name=document.createElement('strong');name.textContent=frame.name;
    const badge=document.createElement('span');badge.className='frame-lock-v262';badge.innerHTML=lock;badge.title='Покупается за Луны';
    const cost=document.createElement('small');cost.className='frame-tile-state-v262';
    tile.append(image,badge,name,cost);grid.append(tile);
   }
   group.append(heading,grid);list.append(group);
  }
 }
 function paint(){
  const frame=item(),equipped=status?.equipped;
  for(const tile of dialog.querySelectorAll('[data-frame-tile]')){
   const f=items.find(row=>row.id===tile.dataset.frameTile),owned=isOwned(f);
   tile.setAttribute('aria-pressed',String(f.id===selected));tile.classList.toggle('frame-locked-v262',!owned);
   tile.querySelector('.frame-lock-v262').hidden=owned;
   tile.querySelector('.frame-tile-state-v262').textContent=f.id===equipped?'Надета':owned?'В коллекции':money(priceOf(f)??f.price);
  }
  renderer.draw($('.frame-preview-avatar-v262'),frame?.id,'preview');
  $('[data-frame-label]').textContent=frame?(renderer.rarities[frame.rarity]+' рамка'):'';
  $('[data-frame-name]').textContent=frame?.name||'Выбери рамку';
  $('[data-frame-balance]').textContent=canUse()?'Баланс: '+(status.unlimited?'∞':money(status.balance)):frame?'Получение: покупка за Луны':'';
  const actions=$('[data-frame-actions]'),confirm=$('[data-frame-confirm]');actions.replaceChildren();
  confirm.hidden=!confirmed||confirmed!==selected;const price=frame?priceOf(frame):null;
  if(frame&&canUse()){
   let doButton;
   if(frame.id===equipped)doButton=button('Снять',()=>write('unequip',{}));
   else if(isOwned(frame))doButton=button('Надеть',()=>write('equip',{frame_id:frame.id}));
   else if(price)doButton=button('Купить · '+money(price),()=>{confirmed=frame.id;paint();confirm.querySelector('button')?.focus();});
   if(doButton){doButton.className='frame-shop-primary-v262';doButton.disabled=busy||!confirm.hidden;actions.append(doButton);}
  }
  if(!confirm.hidden&&price){
   confirm.querySelector('p').textContent=status.unlimited?'Добавить «'+frame.name+'» в коллекцию?':'Купить «'+frame.name+'» за '+money(price)+'?';
   const no=button('Отмена',()=>{confirmed='';paint();actions.querySelector('button')?.focus();});
   const yes=button('Подтвердить',()=>write('buy',{frame_id:frame.id,expected_price:price}));yes.className='frame-shop-primary-v262';
   no.disabled=yes.disabled=busy;confirm.querySelector('div').replaceChildren(no,yes);
  }
 }
 async function read(ticket){
  try{
   const data=await window.exstraWalletV197?.call('state',{},null,rpc);
   if(ticket!==session||!dialog.open||owner!==getUser()?.nick)return;
   status=data||null;if(canUse())renderer.put(owner,status.equipped);
   note(canUse()?'':'Пока доступен только предпросмотр.');paint();
  }catch(error){
   if(ticket!==session||!dialog.open)return;
   if(/не подключён|schema cache|PGRST202/i.test(error.message||''))note('Покупка и сохранение ещё не подключены. Рамки можно примерить.');
   else {note('Не удалось загрузить твою коллекцию.');$('[data-frame-actions]').append(button('Повторить',()=>{paint();note('Загружаем коллекцию…');void read(ticket);}));}
  }
 }
 async function write(action,data){
  if(busy||!canUse())return;busy=true;const ticket=session,actor=owner;paint();note('Сохраняем…');
  try{
   const value=await window.exstraWalletV197.call(action,data,null,rpc);
   if(value?.ok!==true)throw Error('Сервер не подтвердил действие');
   if(actor!==getUser()?.nick)return;
   if(action==='buy')void window.exstraWalletV197.load(true).catch(()=>{});
   if(ticket!==session)return;
   status=value;confirmed='';renderer.put(actor,value.equipped);
   note(action==='buy'?'Рамка теперь в твоей коллекции.':action==='equip'?'Рамка надета.':'Рамка снята.');
  }catch(error){if(ticket===session)note(error.message||'Не удалось сохранить');}
  finally{if(ticket===session){busy=false;paint();}}
 }
 async function open(preselected=''){
  const user=getUser();if(!user)return;
  if(!dialog)build();if(dialog.open)return;
  owner=user.nick;previous=document.activeElement;const ticket=++session;status=null;confirmed='';busy=false;
  if(typeof window.setAvatarElement==='function')window.setAvatarElement($('.frame-preview-avatar-v262'),user);
  if(!items.length)note('Загружаем рамки…');dialog.showModal();
  try{items=await renderer.catalog();}catch(error){if(ticket===session)note(error.message);return;}
  if(ticket!==session||!dialog.open)return;
  if(items.some(frame=>frame.id===preselected))selected=preselected;
  selected=items.some(frame=>frame.id===selected)?selected:items[0].id;paintGrid();paint();note('Загружаем твою коллекцию…');void read(ticket);
 }
 const group=document.getElementById('profile-decor-v261')?.parentElement?.querySelector('.profile-settings-rows-v261');
 if(group){
  const entry=button('',open);entry.className='profile-settings-row-v261';entry.dataset.tone='violet';
  entry.innerHTML='<span class="profile-settings-icon-v261"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="m12 2 2 3-2 2-2-2 2-3Zm0 15 2 2-2 3-2-3 2-2Z"/></svg></span><span class="profile-settings-copy-v261"><strong>Рамки профиля</strong><small>Коллекция и примерка на аватарке</small></span><span class="profile-settings-arrow-v261" aria-hidden="true"></span>';
  group.append(entry);
 }
 addEventListener('telechat-account-ready-v175',()=>{if(dialog?.open&&owner!==getUser()?.nick)dialog.close();});
 window.exstraProfileFramesV262=Object.freeze({open});
})();
