/* A restrained virtual wallet. Loaded only when opened; no balance polling. */
(()=>{'use strict';const api=window.exstraWalletV197;if(!api)return;
 const $=id=>document.getElementById(id),icon=name=>window.telechatIconsV125?.html(name)||'',fmt=api.format;
 const decoration={
  refresh:'<path d="M20 5v5h-5m4-.5A8 8 0 1 0 20 15"/>',
  info:'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5m0-8h.01"/>',
  next:'<path d="m10 6 6 6-6 6"/>'
 };
 const detail=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+decoration[name]+'</svg>';
 let dialog,confirmDialog,owner='',collectionTarget='',epoch=0,collectionRevision=0,tab='overview',catalog=null,catalogAt=0,catalogFlight=null,giftDeadline=0,giftView='send',working=false,confirmResolve=null,selectedGift='';
 const grayTones=new Set(['graphite','silver']);
 const themes=new Set(['violet','blue','cyan','rose','amber','red','green','black','orange','indigo',...grayTones]);
 const debut=new Set(['party_sparkler','glass_butterfly','polar_lantern','velvet_planet','wish_bottle','aurora_jelly']);
 const ended=(gift,now=Date.now())=>!!gift.limited&&!(Number(gift.available_until)>now);
 const state=()=>api.state(),text=(selector,value)=>dialog.querySelector(selector).textContent=value;
 function message(value){text('[data-wallet-status]',value);}
 function date(value){return value?new Date(value).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'}):'';}
 function buttons(disabled){working=disabled;dialog.querySelectorAll('button[data-wallet-write]').forEach(b=>b.disabled=disabled||b.dataset.giftEnded==='true');}
 function build(){dialog=document.createElement('dialog');dialog.id='exstra-wallet-v197';dialog.className='ex-wallet-dialog-v197';dialog.setAttribute('aria-labelledby','ex-wallet-title-v197');dialog.innerHTML=`
  <header><div><small>EXSTRACHAT · ВНУТРЕННЯЯ ВАЛЮТА</small><h2 id="ex-wallet-title-v197">Кошелёк</h2></div><button type="button" data-wallet-close aria-label="Закрыть кошелёк">${icon('close')}</button></header>
  <nav class="ex-wallet-tabs-v197" aria-label="Разделы кошелька">
   ${[['overview','moon','Обзор'],['transfer','send','Перевод'],['gifts','gift','Подарки'],['history','clock','История']].map(([key,glyph,label])=>`<button type="button" data-wallet-tab="${key}"${key==='overview'?' aria-current="page"':''}>${icon(glyph)}<span>${label}</span></button>`).join('')}
  </nav>
  <div class="ex-wallet-content-v197"><div data-wallet-pane="overview">
  <div class="ex-wallet-balance-v197"><span class="ex-coin-v197" aria-hidden="true">${icon('moon')}</span><div><small>Доступный баланс</small><div class="ex-wallet-total-v242"><strong data-wallet-balance>—</strong><span>Луны</span></div></div><button type="button" data-wallet-refresh aria-label="Обновить баланс" title="Обновить баланс">${detail('refresh')}</button></div>
  <div class="ex-wallet-quick-v242" role="group" aria-label="Быстрые действия">
   <button type="button" data-wallet-jump="transfer">${icon('send')}<span>Перевести</span></button>
   <button type="button" data-wallet-jump="gifts">${icon('gift')}<span>Подарить</span></button>
  </div>
  <p class="ex-muted-v197 ex-wallet-currency-v242">${detail('info')}<span>Луны — внутренняя валюта. Их нельзя купить за деньги или вывести.</span></p>
  <section class="ex-premium-v197"><div class="ex-premium-heading-v197"><span class="ex-wallet-premium-icon-v242" aria-hidden="true">${icon('crown')}</span><div><small>ЛИЧНЫЙ ЗНАЧОК</small><h3>ExstraChat Premium</h3></div><span data-premium-state>—</span></div><p>Свой значок рядом с именем: твоя картинка, прозрачная обрезка и собственная форма. Видно в переписках и профиле.</p><div class="ex-premium-plans-v197"><button type="button" data-wallet-write data-premium-plan="30d"><span>${icon('clock')}30 дней</span><strong>2 500 <small>Лун</small></strong><em>Без автопродления</em></button><button type="button" data-wallet-write data-premium-plan="forever"><span>${icon('spark')}Навсегда</span><strong>40 000 <small>Лун</small></strong><em>Одна покупка</em></button></div><button type="button" class="ex-wallet-wide-v197" data-open-badge>${icon('edit')} Настроить свой значок <span aria-hidden="true">${detail('next')}</span></button><p class="ex-muted-v197" data-premium-detail></p></section>
  <section data-creator-zone hidden><h3>Управление балансом</h3><p class="ex-muted-v197">Доступно только creator. Положительное число начисляет Луны, отрицательное — списывает.</p><form data-wallet-grant><label class="ex-wallet-label-v197">Получатель<input name="target" placeholder="@ник" maxlength="64" autocomplete="off" required></label><label class="ex-wallet-label-v197">Количество<input name="amount" type="number" step="1" min="-1000000000" max="1000000000" required></label><button type="submit" data-wallet-write>Подтвердить изменение</button></form></section></div>
  <section data-wallet-pane="transfer" hidden><div class="ex-wallet-intro-v242"><span aria-hidden="true">${icon('send')}</span><div><h3>Передать Луны</h3><p class="ex-muted-v197">Перевод зачисляется получателю после подтверждения сервера. Комиссии нет.</p></div></div><form data-wallet-transfer><label class="ex-wallet-label-v197">Получатель<input name="target" placeholder="@ник" maxlength="64" autocomplete="off" required></label><div class="ex-wallet-contacts-v197" data-wallet-contacts aria-label="Выбрать из чатов"></div><label class="ex-wallet-label-v197">Количество Лун<input name="amount" type="number" inputmode="numeric" min="1" max="1000000000" step="1" required></label><label class="ex-wallet-label-v197">Сообщение<input name="note" maxlength="120" placeholder="Необязательно"></label><button class="ex-primary-v197" type="submit" data-wallet-write>${detail('next')} Продолжить</button></form></section>
  <section data-wallet-pane="gifts" hidden><div class="ex-gift-switch-v197"><button type="button" data-gift-mode="send" aria-pressed="true">Выбрать подарок</button><button type="button" data-gift-mode="collection" aria-pressed="false">Моя коллекция</button></div><div data-gift-send>
  <div class="ex-gift-spotlight-v233" data-gift-spotlight><div class="ex-gift-spot-copy-v233"><small>ВИТРИНА EXSTRACHAT</small><h3>Подарок с характером</h3><p data-gift-spot-caption>Выбери подарок и посмотри его в движении.</p></div><div class="ex-gift-spot-art-v233" data-gift-spot-art aria-hidden="true"></div></div>
  <div class="ex-gift-fields-v233"><label class="ex-wallet-label-v197">Кому подарить<input data-gift-target placeholder="@ник" maxlength="64" autocomplete="off"></label><label class="ex-wallet-label-v197">Послание<input data-gift-note maxlength="120" placeholder="Необязательно"></label></div>
  <section class="ex-gift-selection-v264" data-gift-selection hidden><strong data-gift-selection-label></strong><button type="button" class="ex-primary-v197" data-gift-continue>Продолжить</button></section>
  <div class="ex-wallet-gifts-v197" data-wallet-gifts></div><p class="ex-muted-v197">Лимитированная коллекция — по прежним правилам: один подарок раз в 21 день. У creator ограничений нет.</p></div><div data-gift-collection hidden><div class="ex-gift-collection-head-v233"><small>ЛИЧНАЯ ВИТРИНА</small><h3 data-collection-title>Коллекция</h3></div><div class="ex-wallet-gifts-v197" data-owned-gifts></div></div></section>
  <section data-wallet-pane="history" hidden><div class="ex-wallet-intro-v242"><span aria-hidden="true">${icon('clock')}</span><div><h3>Движение Лун</h3><p class="ex-muted-v197">Подтверждённые операции по кошельку.</p></div></div><div class="ex-wallet-history-v197" data-wallet-history></div></section>
  <p class="ex-wallet-status-v197" role="status" data-wallet-status></p></div>`;document.body.append(dialog);
  dialog.querySelector('[data-wallet-close]').onclick=()=>dialog.close();dialog.querySelector('[data-wallet-refresh]').onclick=refresh;dialog.querySelector('[data-open-badge]').onclick=()=>window.exstraNicknameEditorV197?.open();
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();const t=e.target.closest('[data-wallet-tab]');if(t)setTab(t.dataset.walletTab);const p=e.target.closest('[data-premium-plan]');if(p)buyPremium(p.dataset.premiumPlan);const g=e.target.closest('[data-wallet-gift]');if(g)previewGift(g.dataset.walletGift,g);});
  dialog.querySelectorAll('[data-wallet-jump]').forEach(button=>button.onclick=()=>{
   const next=button.dataset.walletJump;if(next==='gifts')giftMode('send',owner,false);setTab(next);
   dialog.scrollTop=0;dialog.querySelector('[data-wallet-tab][aria-current=page]').focus({preventScroll:true});
  });
  dialog.querySelector('[data-wallet-transfer]').onsubmit=e=>{e.preventDefault();transfer(e.target,false);};dialog.querySelector('[data-wallet-grant]').onsubmit=e=>{e.preventDefault();transfer(e.target,true);};dialog.addEventListener('close',()=>{epoch++;collectionRevision++;clearTimeout(giftDeadline);selectedGift='';paintGiftSelection();confirmDialog?.close();});
  dialog.querySelector('[data-gift-mode=send]').onclick=()=>giftMode('send');dialog.querySelector('[data-gift-mode=collection]').onclick=()=>giftMode('collection',collectionTarget||owner);
  dialog.querySelector('[data-gift-target]').addEventListener('input',paintGiftSelection);
  dialog.querySelector('[data-gift-target]').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&selectedGift){e.preventDefault();dialog.querySelector('[data-gift-continue]').click();}});
  dialog.querySelector('[data-gift-continue]').onclick=e=>{if(!working&&selectedGift)previewGift(selectedGift,e.currentTarget);};
 }
 function normalize(value){const nick=String(value||'').trim().replace(/^@/,'').toLowerCase();if(!/^[a-z0-9_]{1,64}$/.test(nick))throw Error('Введи ник получателя латиницей, без пробелов');return nick;}
 function paintGiftSelection(){
  const row=dialog.querySelector('[data-gift-selection]'),gift=catalog?.find(item=>item.id===selectedGift&&!ended(item));
  row.hidden=!gift;if(!gift)return;
  const button=row.querySelector('[data-gift-continue]');
  try{button.disabled=normalize(dialog.querySelector('[data-gift-target]').value)===owner;}catch(_){button.disabled=true;}
  row.querySelector('[data-gift-selection-label]').textContent=gift.name+' · '+fmt(gift.price)+' Лун';
 }
 async function confirm(title,description){if(confirmResolve)return false;if(!confirmDialog){confirmDialog=document.createElement('dialog');confirmDialog.className='ex-wallet-dialog-v197 ex-wallet-confirm-v197';confirmDialog.setAttribute('aria-labelledby','ex-wallet-confirm-title-v197');confirmDialog.innerHTML='<header><h2 id="ex-wallet-confirm-title-v197"></h2><button type="button" data-confirm-no aria-label="Закрыть">'+icon('close')+'</button></header><div class="ex-wallet-content-v197"><p data-confirm-description></p><div class="ex-wallet-footer-v197"><button type="button" data-confirm-no>Отмена</button><button type="button" class="ex-primary-v197" data-confirm-yes>Подтвердить</button></div></div>';document.body.append(confirmDialog);confirmDialog.querySelectorAll('[data-confirm-no]').forEach(b=>b.onclick=()=>confirmDialog.close());confirmDialog.querySelector('[data-confirm-yes]').onclick=()=>confirmDialog.close('yes');confirmDialog.addEventListener('close',()=>{const resolve=confirmResolve;confirmResolve=null;resolve?.(confirmDialog.returnValue==='yes');});}confirmDialog.querySelector('h2').textContent=title;confirmDialog.querySelector('[data-confirm-description]').textContent=description;confirmDialog.returnValue='';confirmDialog.showModal();return new Promise(resolve=>confirmResolve=resolve);}
 async function write(action,data,success){if(working)return {cancelled:true};const nick=owner;buttons(true);message('Ожидаем подтверждения сервера…');try{const reply=await api.mutate(action,data);if(owner!==nick||api.owner()!==nick)return {cancelled:true};message(success);try{await api.load(true);paint();}catch(_){message(success+' Баланс можно обновить кнопкой справа.');}
  const toast=window.exstraGiftToastsV257;
  if(toast&&['gift','transfer'].includes(action)){
   const item=action==='gift'&&catalog?.find(g=>g.id===data.gift);
   toast.show({kind:action,actor:nick,target:data.target,amount:data.amount,gift_id:item?.id,gift_name:item?.name,outgoing:true});
   dispatchEvent(new Event('exstra-gift-sent-v257'));
  }else window.showToast?.(success);return reply;
 }catch(e){message(e.message);return {ok:false,error:e.message};}finally{if(api.owner()===nick)buttons(false);}}
 async function transfer(form,grant){if(working)return;try{const target=normalize(form.elements.target.value),amount=Number(form.elements.amount.value);if(!Number.isSafeInteger(amount)||!amount||Math.abs(amount)>1e9||(!grant&&amount<1))throw Error('Введи целое количество Лун');if(target===owner)throw Error('Выбери другого получателя');const nick=owner;if(!await confirm(grant?'Изменить баланс?':'Подтвердить перевод',`${grant?(amount>0?'Начислить':'Списать'):'Передать'} ${fmt(Math.abs(amount))} Лун ${grant?(amount>0?'пользователю':'у пользователя'):'пользователю'} @${target}?`))return;if(nick!==api.owner())return;await write(grant?'grant':'transfer',{target,amount,note:grant?'Управление creator':form.elements.note.value.trim()},grant?'Баланс изменён':'Перевод выполнен');}catch(e){message(e.message);}}
 async function buyPremium(plan){if(working||!state())return;if(state().forever){message('Premium уже доступен навсегда.');return;}const nick=owner,price=plan==='30d'?2500:40000;if(!await confirm(plan==='30d'?'Premium на 30 дней':'Premium навсегда',`Будет списано ${fmt(price)} Лун. ${plan==='30d'?'Активный срок продлится ещё на 30 дней. Автопродления нет.':'Разовая покупка без ограничения срока. Ранее оплаченный срок отдельно не компенсируется.'}`))return;if(nick!==api.owner())return;await write('premium',{plan},'Premium подключён');}
 async function sendGift(id,selection,notify){
  if(working)return {cancelled:true};
  try{
   const gift=catalog?.find(g=>g.id===id);if(!gift)return {cancelled:true};if(ended(gift))throw Error('Коллекция уже закрыта');
   const target=normalize(selection.target),note=selection.note,nick=owner,quote=api.quoteGift?.(id,gift.price);
   if(!await confirm('Отправить подарок?',`${gift.name} для @${target} · ${fmt(gift.price)} Лун.`))return {cancelled:true};
   if(nick!==api.owner())return {cancelled:true};if(ended(gift))throw Error('Коллекция уже закрыта');
   notify?.('Отправляем подарок…');
   const result=await write('gift',{gift:id,target,note,...(quote!=null?{expected_price:quote}:{})},'Подарок отправлен');
   if(result?.ok){selectedGift='';paintGiftSelection();window.exstraProfileGiftOrbitV233?.invalidate(target);}
   else if(result?.error?.startsWith('Цена подарка изменилась')){catalogAt=0;loadCatalog();}
   return result;
  }catch(e){message(e.message);return {ok:false,error:e.message};}
 }
 function previewGift(id,trigger,draft){
  const gift=catalog?.find(g=>g.id===id);if(!gift||working)return;
  if(ended(gift)){renderCatalog();message('Срок выпуска закончился. Выбери другой подарок.');return;}
  const input=dialog.querySelector('[data-gift-target]');let target='';
  try{const nick=normalize(input.value);if(nick!==owner)target=nick;}catch(_){}
  const note=String(draft??dialog.querySelector('[data-gift-note]').value).trim().slice(0,120);
  window.exstraGiftCardV207?.open(gift,{host:dialog,trigger,recipient:target,note,catalog:catalog.filter(g=>!ended(g)),onPick:(next,caption)=>previewGift(next,trigger,caption),onChoose:caption=>{
   selectedGift=id;dialog.querySelector('[data-gift-note]').value=caption??note;paintGiftSelection();input.focus();
  },onSend:(notify,caption)=>sendGift(id,{target,note:caption??note},notify)});
 }
 function paint(){const s=state();if(!dialog||!s)return;text('[data-wallet-balance]',s.unlimited?'∞':fmt(s.balance));const premium=dialog.querySelector('[data-premium-state]');premium.dataset.active=String(s.forever||s.premium);premium.textContent=s.forever?'Навсегда':s.premium?'Активен':'Не подключён';text('[data-premium-detail]',s.forever?'Premium без ограничения срока.':s.premium?'Действует до '+date(s.until)+'. После окончания значок скроется, но картинка сохранится.':'2500 Лун на 30 дней или 40 000 навсегда.');dialog.querySelector('[data-creator-zone]').hidden=owner!=='creator';
  const list=dialog.querySelector('[data-wallet-history]');
  if(!s.history.length){
   if(!list.querySelector('.exstra-empty-v218'))list.replaceChildren(window.exstraEmptyV218?.state('ledger','Пока нет операций','Подтверждённые операции появятся здесь.')||'Здесь появятся подтверждённые операции.');
   return;
  }
  list.replaceChildren();for(const h of s.history){const incoming=h.target===owner&&h.actor!==owner&&h.kind!=='creator_take',row=document.createElement('div');row.className='ex-ledger-row-v197';row.dataset.walletEvent=h.kind==='gift'||h.kind==='premium'?h.kind:incoming?'incoming':'outgoing';const mark=document.createElement('span');mark.className='ex-ledger-icon-v197';mark.innerHTML=icon(h.kind==='gift'?'gift':h.kind==='premium'?'shield':incoming?'download':'upload');const copy=document.createElement('div'),title=document.createElement('strong'),sub=document.createElement('small'),value=document.createElement('b');title.textContent=h.kind==='premium'?h.note:h.kind==='gift'?'Подарок':h.kind==='creator_grant'?'Начисление creator':h.kind==='creator_take'?'Списание creator':'Перевод';sub.textContent=(incoming?'От @'+h.actor:'Для @'+h.target)+' · '+date(h.created_at);value.textContent=(incoming?'+':'−')+fmt(h.amount);value.dataset.incoming=String(incoming);copy.append(title,sub);row.append(mark,copy,value);list.append(row);}
 }
 async function refresh(){const nick=owner,g=epoch;message('Обновляем кошелёк…');try{await api.load(true);if(nick!==api.owner()||g!==epoch)return;paint();message('');}catch(e){if(g===epoch)message(e.message);}}
 function showingGifts(){return dialog?.open&&tab==='gifts'&&giftView==='send';}
 function loadCatalog(){
  if(!showingGifts())return;
  if(catalog){renderCatalog();if(Date.now()-catalogAt<60000)return Promise.resolve(catalog);}
  const g=epoch;if(catalogFlight?.g===g)return catalogFlight.task;
  const job={g};catalogFlight=job;
  if(!catalog)text('[data-wallet-gifts]','Загружаем коллекцию…');
  job.task=Promise.resolve(api.call('catalog')).then(result=>{
   if(g!==epoch)return;catalog=Array.isArray(result?.gifts)?result.gifts:[];catalogAt=Date.now();
   if(showingGifts())renderCatalog();return catalog;
  }).catch(e=>{if(g===epoch&&showingGifts()&&!catalog)text('[data-wallet-gifts]',e.message);})
   .finally(()=>{if(catalogFlight===job)catalogFlight=null;});
  return job.task;
 }
 function giftArt(g){return window.exstraGiftArtV198?.html(g.id)||icon('gift');}
 async function giftMode(mode,nick=owner,load=true){
  const request=++collectionRevision;giftView=mode;dialog.querySelector('[data-gift-send]').hidden=mode!=='send';dialog.querySelector('[data-gift-collection]').hidden=mode!=='collection';
  dialog.querySelectorAll('[data-gift-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.giftMode===mode)));
  clearTimeout(giftDeadline);if(mode!=='collection'){if(load)loadCatalog();return;}
  const g=epoch,list=dialog.querySelector('[data-owned-gifts]');list.textContent='Загружаем коллекцию…';window.exstraGiftArtV198?.watch?.(list);text('[data-collection-title]',nick===owner?'Твоя коллекция':'Коллекция @'+nick);let timer;
  try{const result=await Promise.race([sb.from('user_gifts').select('id,owner_nick,gift_id,gift_name,theme,sender_nick,message,created_at,price,rarity,limited').eq('owner_nick',nick).order('created_at',{ascending:false}).limit(60),new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('Не удалось дождаться коллекции')),10000))]);
   if(g!==epoch||request!==collectionRevision)return;if(result.error)throw result.error;list.replaceChildren();
   const fragment=document.createDocumentFragment();
   for(const gift of result.data||[]){const item=document.createElement('button');item.type='button';item.className='ex-gift-item-v197';item.dataset.ownedGift=String(gift.id);item.setAttribute('aria-label','Открыть подарок «'+gift.gift_name+'»');item.append(giftPreview(gift.gift_id,gift.theme));item.dataset.giftTone=theme(gift.theme);if(gift.limited)item.dataset.giftLimited='';const title=document.createElement('strong'),sub=document.createElement('small');title.textContent=gift.gift_name;sub.textContent='От @'+gift.sender_nick;item.append(title,sub);item.onclick=()=>window.exstraGiftCardV207?.open(gift,{owned:true,ownerNick:nick,host:dialog,trigger:item});fragment.append(item);}
   list.append(fragment);
   if(!result.data?.length)list.append(window.exstraEmptyV218?.state('gifts','Пока нет подарков',nick===owner?'Здесь будут подарки, которые тебе отправят.':'Коллекция пока пуста.')||'Здесь будут подарки.');
   window.exstraGiftArtV198?.watch?.(list);
  }catch(e){if(g===epoch&&request===collectionRevision)list.textContent=e.message||'Не удалось загрузить коллекцию';}finally{clearTimeout(timer);}
 }
 const theme=value=>themes.has(value)?value:'violet';
 function giftPreview(id,color){
  const art=document.createElement('span');art.className='ex-gift-art-v197';art.dataset.theme=theme(color);art.setAttribute('aria-hidden','true');art.innerHTML=giftArt({id});return art;
 }
 function tile(gift,closed){
  const b=document.createElement('button');b.type='button';b.dataset.walletGift=gift.id;b.dataset.walletWrite='';b.dataset.giftEnded=String(closed);b.disabled=closed||working;b.className='ex-gift-item-v197';b.dataset.giftTone=theme(gift.theme);
  if(gift.limited)b.dataset.giftLimited='';
  const title=document.createElement('strong'),price=document.createElement('small');title.textContent=gift.name;price.textContent=closed?'Коллекция закрыта':fmt(gift.price)+' Лун';
  b.append(giftPreview(gift.id,gift.theme),title,price);
  const studioRare=gift.rarity==='rare'&&window.exstraGiftStudioV258?.has(gift.id);
  if(!closed&&(studioRare||debut.has(gift.id)||gift.limited)){const flag=document.createElement('span');flag.className='ex-gift-flag-v233';flag.textContent=studioRare||!debut.has(gift.id)?'Редкий':'Новинка';b.append(flag);}
  return b;
 }
 function group(fragment,label,gifts,closed=false){
  if(!gifts.length)return;
  const title=document.createElement('h4');title.className='ex-gift-group-title-v233';title.textContent=label;fragment.append(title);
  for(const gift of gifts)fragment.append(tile(gift,closed));
 }
 function renderCatalog(){
  clearTimeout(giftDeadline);const list=dialog.querySelector('[data-wallet-gifts]'),now=Date.now(),fragment=document.createDocumentFragment();
  const active=[],archive=[],normal=[];
  for(const gift of catalog||[]){if(!gift.limited)normal.push(gift);else if(!ended(gift,now))active.push(gift);else if(Number(gift.available_until)>0)archive.push(gift);}
  const gray=[],fresh=[],regular=[];
  for(const gift of normal)(grayTones.has(gift.theme)?gray:debut.has(gift.id)?fresh:regular).push(gift);
  group(fragment,'Редкая коллекция',active);group(fragment,'Серый спектр',gray);group(fragment,'Новые подарки',fresh);group(fragment,'Подарки на любой день',regular);group(fragment,'Архив коллекции',archive,true);
  if(!fragment.childNodes.length)fragment.append('Коллекция пока недоступна.');
  list.replaceChildren(fragment);
  paintGiftSelection();
  const store=dialog.querySelector('[data-gift-spotlight]'),spot=store.querySelector('[data-gift-spot-art]');
  store.dataset.live=String(!!active.length);
  const closeAt=active.length?Math.min(...active.map(gift=>Number(gift.available_until))):0;
  const deadline=closeAt?new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}).format(closeAt):'';
  text('[data-gift-spot-caption]',active.length?'Редкая коллекция открыта до '+deadline+' по твоему времени.':'Выбери подарок и посмотри его в движении.');
  spot.replaceChildren(...(active.length?active:fresh.length?fresh:regular).slice(0,3).map(gift=>giftPreview(gift.id,gift.theme)));
  window.exstraGiftArtV198?.watch?.(store);window.exstraGiftArtV198?.watch?.(list);
  if(closeAt&&!document.hidden)giftDeadline=setTimeout(()=>{if(showingGifts())renderCatalog();},Math.min(2147483647,Math.max(0,closeAt-now+15)));
 }
 function setTab(value){tab=value;clearTimeout(giftDeadline);for(const node of dialog.querySelectorAll('[data-wallet-pane]'))node.hidden=node.dataset.walletPane!==tab;for(const b of dialog.querySelectorAll('[data-wallet-tab]')){if(b.dataset.walletTab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}message('');if(tab==='gifts')return loadCatalog();}
 function contacts(){window.exstraWalletRecipientsV198?.mount(dialog);}
 async function open(options={}){
  if(!api.owner())return;if(!dialog)build();window.exstraGiftCardV207?.close(false);confirmDialog?.close();owner=api.owner();const g=++epoch;
  selectedGift='';paintGiftSelection();collectionTarget=options.target||owner;dialog.querySelector('[data-gift-mode=collection]').textContent=collectionTarget===owner?'Моя коллекция':'Коллекция @'+collectionTarget;
  if(!dialog.open)dialog.showModal();
  if(options.target){dialog.querySelector('[data-gift-target]').value='@'+options.target;dialog.querySelector('[data-wallet-transfer] [name=target]').value='@'+options.target;}
  else if(typeof options.giftId==='string'){dialog.querySelector('[data-gift-target]').value='';dialog.querySelector('[data-gift-note]').value='';}
  contacts();giftMode(options.collection?'collection':'send',options.target||owner,false);
  const loading=setTab(options.tab||'overview');paint();const balance=refresh();
  if(typeof options.giftId==='string'&&options.tab==='gifts'&&!options.collection){
   await loading;
   if(g===epoch&&showingGifts()){
    const selected=catalog?.find(gift=>gift.id===options.giftId&&!ended(gift));
    const tile=[...dialog.querySelectorAll('[data-wallet-gift]')].find(button=>button.dataset.walletGift===selected?.id);
    if(tile&&!tile.disabled)previewGift(selected.id,tile);
    else {await balance;if(g===epoch&&showingGifts())message('Этот подарок сейчас недоступен.');return;}
   }
  }
  await balance;
 }
 function profile(user){window.exstraProfileGiftOrbitV233?.profile(user);window.exstraFeaturedGiftV257?.show(user);const actions=document.querySelector('#user-profile-modal .user-profile-actions');if(!actions||!user?.nick)return;let button=actions.querySelector('[data-wallet-profile]');if(!button){button=document.createElement('button');button.type='button';button.className='modal-btn secondary';button.dataset.walletProfile='';actions.append(button);}const key=user.nick+'|'+api.owner();if(button.dataset.walletProfile===key)return;button.dataset.walletProfile=key;const own=user.nick===api.owner();button.innerHTML=icon(own?'moon':'gift')+(own?'Кошелёк':'Подарки');button.onclick=()=>{window.closeUserProfile?.();open({tab:own?'overview':'gifts',target:user.nick,collection:!own});};}
 const home=$('settings-home-v160');if(home){const b=document.createElement('button');b.type='button';b.innerHTML=icon('moon')+'<span><strong>Кошелёк и Premium</strong><small>Луны, подарки и личный значок</small></span><span>›</span>';b.onclick=()=>open();home.append(b);}
 const style=$('profile-pane-style-v88');if(style){const section=document.createElement('section');section.className='ex-profile-badge-entry-v197';section.innerHTML='<div>'+icon('shield')+'<strong>Свой значок рядом с именем</strong></div><p>Твоя картинка и форма. Доступно с Premium.</p><button type="button">Настроить значок</button><button type="button">Кошелёк и Premium</button>';section.querySelector('button').onclick=()=>window.exstraNicknameEditorV197?.open();section.querySelectorAll('button')[1].onclick=()=>open();style.prepend(section);}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(giftDeadline);else if(showingGifts())loadCatalog();});
 window.addEventListener('telechat-account-ready-v175',()=>{if(owner&&owner!==api.owner()){owner=api.owner();epoch++;catalog=null;catalogAt=0;clearTimeout(giftDeadline);dialog?.close();confirmDialog?.close();}});
 window.exstraWalletUIV197=Object.freeze({open,profile});
})();
