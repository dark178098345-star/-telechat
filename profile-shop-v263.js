/* Discovery only: payment and ownership stay in the existing wallet and frame editors. */
(()=>{'use strict';
 const account=()=>{try{return me?.nick||'';}catch(_){return '';}};
 const giftId=/^[a-z0-9_-]{1,64}$/;
 const rarity={rare:'Редкий',epic:'Эпический',legendary:'Легендарный',mythic:'Мифический'};
 const ikon=name=>window.telechatIconsV125?.html(name)||'';
 const setText=(node,value)=>{node.textContent=value;return node;};
 const moon=value=>Number(value).toLocaleString('ru-RU')+' Лун';
 const ended=(gift,now)=>gift.limited&&!(gift.until>now);
 let dialog,view='gifts',owner='',origin,revision=0,deadline,giftCache,giftFlight;
 const $=selector=>dialog.querySelector(selector);
 function control(label,work){const node=document.createElement('button');node.type='button';node.textContent=label;node.onclick=work;return node;}
 function build(){
  dialog=document.createElement('dialog');dialog.id='profile-shop-v263';dialog.setAttribute('aria-labelledby','profile-shop-title-v263');
  dialog.innerHTML=`<header class="shop-head-v263"><div><small>EXSTRACHAT · КОЛЛЕКЦИИ</small><h2 id="profile-shop-title-v263">Магазин</h2></div><button type="button" data-shop-close aria-label="Закрыть">×</button></header>
   <div class="shop-intro-v263"><strong>Особенные вещи для твоего профиля</strong><p>Выбери подарок для друга или примерь рамку на свою аватарку.</p></div>
   <div class="shop-tabs-v263" role="tablist" aria-label="Разделы магазина"><button type="button" role="tab" id="shop-tab-gifts-v263" aria-controls="shop-collection-v263" aria-selected="true" data-shop-tab="gifts">Редкие подарки</button><button type="button" role="tab" id="shop-tab-frames-v263" aria-controls="shop-collection-v263" aria-selected="false" data-shop-tab="frames" tabindex="-1">Рамки</button></div>
   <section id="shop-collection-v263" class="shop-collection-v263" role="tabpanel" aria-labelledby="shop-tab-gifts-v263"><p class="shop-status-v263" role="status"></p><div class="shop-products-v263"></div><details class="shop-archive-v264" hidden><summary>Закрытые серии <span></span></summary><p>Срок выпуска закончился. Эти подарки больше не продаются.</p><div class="shop-products-v263"></div></details></section>`;
  document.body.append(dialog);
  if(window.exstraXRC){
   const market=control('Биржа XRC  ↗',()=>window.exstraXRC.open());
   market.className='xrc-entry';$('.shop-intro-v263').append(market);
  }
  $('[data-shop-close]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{clearTimeout(deadline);revision++;if(origin?.isConnected)origin.focus({preventScroll:true});});
  dialog.addEventListener('click',event=>{
   if(event.target!==dialog)return;
   const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
  });
  for(const tab of dialog.querySelectorAll('[data-shop-tab]')){
   tab.onclick=()=>{if(tab.dataset.shopTab!==view)void show(tab.dataset.shopTab);};
   tab.addEventListener('keydown',event=>{
    if(!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;
    event.preventDefault();const next=event.key==='Home'?'gifts':event.key==='End'?'frames':view==='gifts'?'frames':'gifts';
    $(`[data-shop-tab=${next}]`).focus();if(next!==view)void show(next);
   });
  }
 }
 function cleanGift(item){
  if(!item||!giftId.test(item.id)||typeof item.name!=='string'||!item.name.trim()||!Number.isSafeInteger(Number(item.price))||Number(item.price)<1)return null;
  if(item.limited!==true&&!Object.hasOwn(rarity,item.rarity))return null;
  return {id:item.id,name:item.name.slice(0,100),price:Number(item.price),rarity:Object.hasOwn(rarity,item.rarity)?item.rarity:'rare',limited:item.limited===true,until:Number(item.available_until)||0};
 }
 function gifts(nick){
  if(giftCache?.nick===nick&&Date.now()-giftCache.at<45000)return Promise.resolve(giftCache.items);
  if(giftFlight?.nick===nick)return giftFlight.task;
  const entry={nick};giftFlight=entry;
  entry.task=Promise.resolve().then(()=>window.exstraWalletV197.call('catalog')).then(result=>{
   if(!Array.isArray(result?.gifts))throw Error('Каталог подарков недоступен.');
   const items=result.gifts.map(cleanGift).filter(Boolean).slice(0,90);
   if(account()===nick)giftCache={nick,at:Date.now(),items};return items;
  }).finally(()=>{if(giftFlight===entry)giftFlight=null;});return entry.task;
 }
 function report(message){$('.shop-status-v263').textContent=message;}
 function run(action){Promise.resolve().then(action).catch(()=>report('Не удалось открыть карточку. Попробуй ещё раз.'));}
 function card(item,type,closed=false){
  const node=control('',()=>{
   if(closed||account()!==owner)return;
   if(type==='gift'&&ended(item,Date.now())){void show('gifts');return;}
   if(type==='gift')run(()=>window.exstraWalletUIV197.open({tab:'gifts',giftId:item.id}));
   else run(()=>window.exstraProfileFramesV262.open(item.id));
  });
  node.className='shop-product-v263';node.dataset.productId=item.id;node.dataset.productKind=type;node.dataset.rarity=item.rarity;
  node.disabled=closed;
  const art=document.createElement('span');art.className='shop-art-v263';art.setAttribute('aria-hidden','true');
  if(type==='gift')art.innerHTML=window.exstraGiftArtV198?.html(item.id)||ikon('gift');
  else{
   const image=new Image(144,144);image.alt='';image.loading='lazy';image.decoding='async';image.src=window.exstraAvatarFramesV262.url(item.compactFile);art.append(image);
  }
  const label=type==='gift'?(item.limited?'Лимитированный':rarity[item.rarity]):window.exstraAvatarFramesV262.rarities[item.rarity];
  node.append(art,setText(document.createElement('small'),label),setText(document.createElement('strong'),item.name));
  if(type==='gift'&&!closed)node.append(setText(document.createElement('small'),moon(item.price)));
  const action=setText(document.createElement('span'),closed?'Серия закрыта':type==='gift'?'Подарить':'Примерить');
  if(!closed)action.className='shop-action-v264';node.append(action);
  return node;
 }
 async function show(next){
  const nick=owner,id=++revision,list=$('.shop-products-v263'),archiveBox=$('.shop-archive-v264'),archiveList=archiveBox.querySelector('.shop-products-v263');view=next;clearTimeout(deadline);
  for(const tab of dialog.querySelectorAll('[data-shop-tab]')){const selected=tab.dataset.shopTab===view;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;}
  $('#shop-collection-v263').setAttribute('aria-labelledby',`shop-tab-${view}-v263`);
  list.replaceChildren();archiveBox.hidden=true;archiveBox.open=false;archiveList.replaceChildren();window.exstraGiftArtV198?.watch?.(list);window.exstraGiftArtV198?.watch?.(archiveList);report(view==='gifts'?'Загружаем редкие подарки…':'Загружаем рамки…');
  const current=()=>dialog.open&&id===revision&&nick===account();
  try{
   const items=await (view==='gifts'?gifts(nick):window.exstraAvatarFramesV262.catalog());
   if(!current())return;
   const now=Date.now();
   if(view==='gifts'){
    const active=items.filter(item=>!ended(item,now)),archive=items.filter(item=>ended(item,now));
    list.append(...active.map(item=>card(item,'gift')));
    archiveBox.hidden=!archive.length;archiveBox.querySelector('summary span').textContent=archive.length?' · '+archive.length:'';
    archiveList.append(...archive.map(item=>card(item,'gift',true)));window.exstraGiftArtV198?.watch?.(archiveList);
    window.exstraGiftArtV198?.watch?.(list);
    report(!items.length?'Редких подарков пока нет.':!active.length?'Сейчас нет редких подарков в продаже.':'В продаже · выбери подарок и получателя');
    const endTimes=active.filter(item=>item.limited).map(item=>item.until);
    if(endTimes.length)deadline=setTimeout(()=>{if(current())void show('gifts');},Math.min(2147483647,Math.max(20,Math.min(...endTimes)-now+20)));
   }else{
    list.append(...items.map(item=>card(item,'frame')));report('Открой рамку, чтобы увидеть её на своей аватарке.');
   }
  }catch(_){if(current()){report('Витрина не загрузилась. Можно попробовать ещё раз.');list.append(control('Повторить',()=>show(next)));}}
 }
 function open(){
  if(!account())return;
  if(!dialog)build();if(dialog.open)return;
  owner=account();origin=document.activeElement;dialog.showModal();void show(view);
 }
 addEventListener('telechat-account-ready-v175',()=>{if(owner!==account()){giftCache=null;view='gifts';if(dialog?.open)dialog.close();}});
 window.exstraShopV263=Object.freeze({open});
})();
