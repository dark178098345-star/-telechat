/* Existing gift IDs are permanent XRC serials. Only the server moves gifts or Moons. */
(()=>{
 'use strict';
 const wallet=window.exstraWalletV197;
 if(!wallet)return;
 const number=value=>/^\d{1,19}$/.test(String(value))?String(value):'';
 const rank={rare:'Редкий',epic:'Эпический',legendary:'Легендарный',mythic:'Мифический'};
 const eligible=g=>g.limited===true||Object.hasOwn(rank,g.rarity);
 const label=g=>g.limited?'Лимитированный':rank[g.rarity]||'Коллекционный';
 const serial=id=>'XRC №'+String(id).padStart(4,'0');
 const moons=n=>Number(n).toLocaleString('ru-RU')+' Лун';
 const time=t=>new Date(t).toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'});
 let dialog,body,tabs,owner,tab='market',epoch=0,working=false,origin,focusSerial='';
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(text,fn,cls)=>{const n=el('button',text,cls);n.type='button';n.onclick=fn;return n;};
 const valid=i=>number(i?.serial)&&/^[a-z0-9_-]{1,64}$/.test(i.design)&&eligible(i);
 const api=(op,data={},request=null)=>wallet.call(op,data,request,'exstra_xrc_v268');
 const alive=id=>dialog?.open&&epoch===id&&owner===wallet.owner();
 function clear(){body.replaceChildren();dialog.scrollTop=0;return ++epoch;}
 function art(item){
  const n=el('span',null,'xrc-art');n.setAttribute('aria-hidden','true');
  n.innerHTML=window.exstraGiftArtV198?.html(item.design)||'✦';return n;
 }
 function build(){
  dialog=el('dialog');dialog.id='xrc-v268';dialog.setAttribute('aria-labelledby','xrc-title');
  const header=el('header'),caption=el('div'),title=el('h2','Биржа XRC');title.id='xrc-title';
  caption.append(el('small','EXSTRACHAT   /   КОЛЛЕКЦИИ'),title);
  const exit=button('×',()=>dialog.close(),'xc-close');exit.setAttribute('aria-label','Закрыть');
  header.append(caption,exit);tabs=el('nav');tabs.setAttribute('aria-label','Коллекционные подарки');
  for(const [key,text] of [['market','Витрина'],['mine','Мои XRC']]){
   const b=button(text,()=>show(key));b.dataset.xrcTab=key;tabs.append(b);
  }
  body=el('section');body.setAttribute('aria-live','polite');dialog.append(header,tabs,body);document.body.append(dialog);
  dialog.addEventListener('close',()=>{++epoch;working=false;body.replaceChildren();origin?.isConnected&&origin.focus({preventScroll:true});});
 }
 function card(item){
  const c=button('',()=>detail(item),'xrc-tile');c.dataset.xrcSerial=item.serial;c.dataset.tone=item.theme;
  c.append(el('small',serial(item.serial)),art(item),el('strong',item.name),
    el('span',item.price?moons(item.price):item.wanted?'⇄ '+item.wanted_name:label(item),'xrc-value'));
  if(item.token)c.append(el('small',item.holder===owner?'Твой лот':'@'+item.holder));
  return c;
 }
 function warn(error,retry){
  body.append(el('p',String(error?.message||'Не удалось загрузить коллекцию.'),'xrc-error'));
  if(retry)body.append(button('Повторить',retry,'xc-btn'));
 }
 async function fallback(id){
  let query=sb.from('user_gifts').select('id,gift_id,gift_name,rarity,theme,limited,created_at').eq('owner_nick',owner);
  if(focusSerial)query=query.eq('id',focusSerial);
  const {data,error}=await query.order('id',{ascending:false}).limit(100);
  if(!alive(id))return;
  if(error)throw error;
  const grid=el('div',null,'xrc-grid');
  const items=(data||[]).filter(eligible).map(g=>({...g,holder:owner,name:g.gift_name,serial:String(g.id),design:g.gift_id,issued:g.created_at,readOnly:true})).filter(valid);
  if(focusSerial){
   focusSerial='';
   if(items.length){detail(items[0]);return;}
  }
  body.replaceChildren(el('p','Обмен и продажи пока не подключены. Твои редкие подарки уже получили номера XRC.'));
  if(items.length){grid.append(...items.map(card));body.append(grid);window.exstraGiftArtV198?.watch?.(grid);}
  else body.append(el('strong','Редких подарков пока нет.'));
  body.append(button('Проверить подключение',()=>show(tab),'xc-btn'));
 }
 async function show(next){
  if(working)return;
  if(next!=='mine')focusSerial='';
  tab=next;const id=clear();
  for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.xrcTab===tab));
  const info=el('p','Загружаем коллекцию…'),grid=el('div',null,'xrc-grid');body.append(info,grid);
  async function page(before){
   const more=body.querySelector('[data-more]');if(more)more.disabled=true;
   try{
    const result=await api(next,focusSerial?{serial:focusSerial}:before?{before}:{});
    if(!alive(id))return;
    if(!Array.isArray(result?.items))throw Error('Нет ответа от биржи');
    more?.remove();
    const items=result.items.filter(valid);
    grid.append(...items.map(card));window.exstraGiftArtV198?.watch?.(grid);
    info.textContent=next==='market'?'Покупай за Луны или меняй один подарок на другой.':'Выбери экземпляр, чтобы посмотреть историю или выставить его на биржу.';
    if(!grid.children.length){
     info.textContent=next==='market'?'Пока никто не выставил подарок. Первым может стать твой XRC.':'Здесь появятся редкие и лимитированные подарки, которые тебе отправят.';
     if(next==='market')body.append(button('Открыть мои XRC',()=>show('mine'),'xc-btn'));
    }
    if(result.items.length===40){const b=button('Показать ещё',()=>page(result.items.at(-1).serial),'xc-btn');b.dataset.more='';body.append(b);}
    if(focusSerial){
     const item=items.find(i=>i.serial===focusSerial);focusSerial='';
     if(item){detail(item);return;}
     info.textContent='Этого подарка больше нет в твоей коллекции.';
     body.append(button('Все мои XRC',()=>show('mine'),'xc-btn'));
    }
   }catch(e){
    if(!alive(id))return;
    if(/ещё не подключён|PGRST202/.test(e.message)){
     try{await fallback(id);}catch(err){if(alive(id)){info.textContent='Биржа пока недоступна.';warn(err,()=>show(next));}}return;
    }
    info.textContent='Не удалось обновить витрину.';warn(e,()=>show(next));
   }
  }
  await page();
 }
 function detail(item){
  const id=clear(),mine=item.holder===owner;
  const main=el('div',null,'xrc-detail'),summary=el('div');
  summary.append(el('small',serial(item.serial)),el('h3',item.name),el('p',label(item)+' · @'+item.holder),
    el('p','Выпуск: '+time(Number(item.issued))));
  main.append(art(item),summary);body.append(button('‹ Назад',()=>show(tab),'xc-link'),main);
  window.exstraGiftArtV198?.watch?.(main);
  if(item.readOnly){body.append(el('p','Доступен просмотр. Торги ещё не открыты.'));return;}
  const actions=el('div',null,'xrc-actions');body.append(actions);
  const base={serial:item.serial,token:item.token};
  if(mine){
   if(item.token)actions.append(el('p',item.price?'На продаже за '+moons(item.price):'Обмен на «'+item.wanted_name+'»'),
     button('Снять с биржи',()=>confirm('cancel',base,'Убрать '+serial(item.serial)+' с витрины?'),'xc-btn'));
   else actions.append(button('Продать за Луны',()=>listPrice(item,actions),'xc-btn'),
     button('Предложить обмен',()=>listSwap(item,actions,id),'xc-btn subtle'));
   const history=el('div',null,'xrc-history');history.append(el('h4','История владения'));body.append(history);
   api('history',{serial:item.serial}).then(({history:rows})=>{
    if(!alive(id))return;
    for(const r of rows)history.append(el('p',time(r.at)+' · @'+r.previous_owner+' → @'+r.next_owner+' · '+(r.price?moons(r.price):'обмен на '+serial(r.swapped_for))));
    if(rows.length<60)history.append(el('p',time(Number(item.issued))+' · Первый владелец: @'+(rows.at(-1)?.previous_owner||item.holder)));
    else history.append(el('p','Показаны последние 60 операций.'));
   }).catch(()=>{if(alive(id))history.append(el('p','Не удалось загрузить историю.'));});
  }else if(item.price){
   actions.append(button('Купить за '+moons(item.price),()=>confirm('buy',{...base,price:item.price},
    'Купить «'+item.name+'» '+serial(item.serial)+' у @'+item.holder+' за '+moons(item.price)+'?'+(owner==='creator'?' Продавец получит Луны без списания с твоего счёта.':'')),'xc-btn'));
  }else{
   actions.append(el('p','@'+item.holder+' хочет «'+item.wanted_name+'». Выбери свой экземпляр для обмена.'));
   const choose=async before=>{
    try{
     const {items}=await api('mine',{design:item.wanted,before});
     if(!alive(id))return;
     for(const other of items.filter(i=>valid(i)&&!i.token&&i.design===item.wanted)){
      actions.append(button('Отдать '+serial(other.serial)+' · '+other.name,()=>confirm('swap',{...base,offered:other.serial},
       'Обменять «'+other.name+'» '+serial(other.serial)+' на «'+item.name+'» '+serial(item.serial)+' у @'+item.holder+'?'),'xc-btn'));
     }
     if(items.length===40){const more=button('Ещё экземпляры',()=>{more.remove();choose(items.at(-1).serial);},'xc-link');actions.append(more);}
     if(!actions.querySelector('button'))actions.append(el('p','У тебя нет свободных экземпляров этой серии.'));
    }catch(e){if(alive(id))warn(e,()=>detail(item));}
   };
   choose();
  }
 }
 function listPrice(item,container){
  const input=el('input');input.type='text';input.inputMode='numeric';input.maxLength=10;input.placeholder='Цена в Лунах';input.setAttribute('aria-label',input.placeholder);
  const err=el('p','','xrc-error');
  container.replaceChildren(input,button('Продолжить',()=>{
   if(!/^[1-9]\d{0,9}$/.test(input.value)||Number(input.value)>1e9){err.textContent='Введи от 1 до 1 000 000 000 Лун.';return;}
   confirm('list',{serial:item.serial,price:Number(input.value)},'Выставить '+serial(item.serial)+' за '+moons(input.value)+'? Любой участник сможет купить его по этой цене.');
  },'xc-btn'),err);input.focus();
 }
 async function listSwap(item,container,id){
  container.replaceChildren(el('p','Загружаем серии…'));
  try{
   const {gifts}=await wallet.call('catalog');if(!alive(id)||!container.isConnected)return;
   const select=el('select');select.setAttribute('aria-label','Хочу получить');
   for(const g of gifts.filter(eligible))select.add(new Option(g.name,g.id));
   const next=button('Продолжить',()=>confirm('list',{serial:item.serial,wanted:select.value},
    'Обменять '+serial(item.serial)+' на любой редкий экземпляр «'+select.selectedOptions[0].text+'»? Обмен пройдёт сразу, когда другой участник согласится.'),'xc-btn');
   next.disabled=!select.options.length;
   container.replaceChildren(el('p','Какую серию хочешь получить взамен?'),select,next);
  }catch(e){if(alive(id)){container.replaceChildren();warn(e,()=>detail(item));}}
 }
 function confirm(op,data,copy){
  const id=clear(),request=crypto.randomUUID(),error=el('p','','xrc-error');
  const back=button('Отмена',()=>show(tab),'xc-btn subtle'),submit=button('Подтвердить',async()=>{
   if(working||!alive(id))return;
   working=true;submit.disabled=back.disabled=true;error.textContent='';tabs.inert=true;
   try{
    const result=await api(op,data,request);
    if(!alive(id))return;
    if(!result?.ok)throw Error('Сервер не подтвердил операцию.');
    if(op==='buy')wallet.load(true).catch(()=>{});
    window.exstraFeaturedGiftV257?.invalidate?.(owner);
    dispatchEvent(new CustomEvent('exstra-xrc-complete',{detail:{op,owner}}));
    working=false;tabs.inert=false;clear();
    body.append(el('h3',({list:'Лот на витрине',buy:'Подарок в твоей коллекции',swap:'Обмен завершён',cancel:'Лот снят'})[op]),
      button('Открыть мои XRC',()=>show('mine'),'xc-btn'));
   }catch(e){if(alive(id))error.textContent=e.message;}
   finally{if(epoch===id){working=false;tabs.inert=false;submit.disabled=back.disabled=false;}}
  },'xc-btn');
  if(op==='list'||op==='swap')copy+=' При смене владельца подпись не передаётся, а закрепление в профиле снимается.';
  body.append(el('h3','Подтверждение'),el('p',copy),submit,back,error);
 }
 function open(record){
  const who=wallet.owner();if(!who)return;
  if(!dialog)build();
  if(dialog.open)return;
  owner=who;origin=document.activeElement;focusSerial=number(record);tabs.inert=false;working=false;dialog.showModal();show(focusSerial?'mine':'market');
 }
 addEventListener('telechat-account-ready-v175',()=>{if(dialog?.open&&owner!==wallet.owner())dialog.close();});
 window.exstraXRC=Object.freeze({open,eligible,serial});
})();
