/* The permanent navigation stays put; shortcuts are per account, per device. */
(()=>{
 'use strict';
 const screen=document.getElementById('chat-screen');if(!screen)return;
 const $=id=>document.getElementById(id),owner=()=>typeof me==='undefined'?'':me?.nick||'';
 const icon=name=>name==='shop'?'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h16l1 12H3L4 9Z"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>':window.telechatIconsV125?.html(name)||'';
 const desktop=()=>!document.body.classList.contains('telechat-phone-v159');
 const rail=document.querySelector('.section-rail-v109'),extras=$('rail-extras-v194');
 const sites=()=>window.telechatDesktop?.isDesktop&&window.telechatDesktop.browserVersion>=2&&typeof window.exstraBrowserV202?.open==='function';
 const map={
  shop:{title:'Магазин',icon:'shop',open:()=>window.exstraShopV263?.open()},
  music:{title:'Музыка',icon:'music',open:()=>window.telechatMusicHubV117?.open()},
  sites:{title:'Сайты',icon:'globe',open:()=>window.exstraBrowserV202?.open()},
  qr:{title:'Мой QR',icon:'qr',open:()=>window.telechatQrV131?.open()},
  wallet:{title:'Кошелёк',icon:'moon',open:()=>window.exstraWalletUIV197?.open()}
 };
 const options=()=>Object.keys(map).filter(id=>id!=='sites'||sites());
 const clean=value=>({
  phone:options().includes(value?.phone)?value.phone:'music',
  rail:Array.isArray(value?.rail)?[...new Set(value.rail.filter(id=>options().includes(id)))].slice(0,2):null
 });
 const key=nick=>'exstra.nav.shortcuts.v243.'+nick;
 let who='',prefs=clean(null),dialog,draft,kind,phoneNav,phoneMenu;
 let railPinned,railUnpinned,phoneSlot,phoneExtra,lastDraw='';
 function notify(value){window.showToast?.(value);}
 function run(fn){try{fn()?.catch?.(()=>notify('Не удалось открыть раздел'));}catch(_){notify('Не удалось открыть раздел');}}
 function create(title,glyph,action,phoneRow=false){
  const b=document.createElement('button');b.type='button';b.innerHTML=icon(glyph)+(phoneRow?'<span><strong></strong></span>':'<span></span>');
  b.querySelector(phoneRow?'strong':'span').textContent=title;b.onclick=()=>run(action);
  if(phoneRow)b.className='phone-action-v159';return b;
 }
 function shortcut(id,phoneRow=false){
  const item=map[id],b=create(item.title,item.icon,item.open,phoneRow);b.dataset.exstraShortcut=id;return b;
 }
 function railDefaults(){return sites()?['music','sites']:['music'];}
 function mount(){
  const nav=$('phone-nav-v159'),more=$('phone-more-v159')?.querySelector('.phone-menu-card-v159');
  if(nav&&nav!==phoneNav){
   phoneNav=nav;
   phoneSlot=document.createElement('button');phoneSlot.type='button';phoneSlot.dataset.exstraPhoneSlot='';phoneSlot.hidden=true;
   nav.querySelector('[data-phone-tab=music]')?.after(phoneSlot);lastDraw='';
  }
  if(more&&more!==phoneMenu){
   phoneMenu=more;phoneExtra=document.createElement('div');phoneExtra.className='exstra-phone-shortcuts-v243';
   more.append(phoneExtra,create('Настроить панель','settings',()=>edit('phone'),true));lastDraw='';
  }
  if(rail&&extras&&!railPinned){
   railPinned=document.createElement('div');railPinned.className='exstra-rail-shortcuts-v243';extras.before(railPinned);
   railUnpinned=document.createElement('div');railUnpinned.className='exstra-rail-shortcuts-v243';
   extras.firstElementChild.append(railUnpinned,create('Панель','settings',()=>edit('rail')));lastDraw='';
  }
 }
 function draw(){
  mount();
  const mark=JSON.stringify([who,prefs,sites()]);if(lastDraw===mark)return;lastDraw=mark;
  if(railPinned){
   rail.dataset.customShortcutsV243=String(!!(who&&prefs.rail));
   railPinned.replaceChildren(...(who&&prefs.rail?prefs.rail.map(id=>shortcut(id)):[]));
   const other=prefs.rail?options().filter(id=>!prefs.rail.includes(id)):['shop','wallet'];
   railUnpinned.replaceChildren(...(who?other.map(id=>shortcut(id)):[]));
  }
  if(phoneSlot){
   const nativeMusic=phoneNav.querySelector('[data-phone-tab=music]'),item=map[prefs.phone],custom=!!who&&prefs.phone!=='music';
   phoneNav.dataset.customShortcutV243=String(custom);phoneSlot.hidden=!custom;
   if(custom){phoneSlot.innerHTML=icon(item.icon)+'<span></span>';phoneSlot.lastElementChild.textContent=item.title;phoneSlot.dataset.exstraShortcut=prefs.phone;phoneSlot.onclick=()=>run(item.open);}
   if(who&&phoneExtra){
    const other=options().filter(id=>id!=='qr'&&id!==prefs.phone);
    phoneExtra.replaceChildren(...other.map(id=>{
     const row=shortcut(id,true);if(id==='music'&&nativeMusic)row.onclick=()=>nativeMusic.click();return row;
    }));
   }else phoneExtra?.replaceChildren();
  }
 }
 function sync(force=false){
  const next=owner();
  if(force||next!==who){
   if(dialog?.open&&next!==who)dialog.close();
   who=next;try{prefs=clean(who?JSON.parse(localStorage.getItem(key(who))||'null'):null);}catch(_){prefs=clean(null);}
  }
  draw();
 }
 function paintOptions(){
  const list=dialog.querySelector('.exstra-nav-options-v243'),selected=kind==='rail'?draft.rail:[draft.phone];
  list.querySelectorAll('[data-shortcut-choice]').forEach(b=>{
   const index=selected.indexOf(b.dataset.shortcutChoice),on=index>=0;
   b.setAttribute('aria-pressed',String(on));b.querySelector('[data-shortcut-mark]').textContent=on?(kind==='rail'?String(index+1):'✓'):'';
  });
 }
 function edit(layout){
  sync();if(!who)return;
  if(!dialog){
   dialog=document.createElement('dialog');dialog.id='exstra-nav-editor-v243';dialog.className='exstra-quick-dialog-v243';dialog.setAttribute('aria-labelledby','exstra-nav-title-v243');
   dialog.innerHTML=`<header><div><small>БЫСТРЫЙ ДОСТУП</small><h2 id="exstra-nav-title-v243">Настроить панель</h2></div><button type="button" data-nav-close aria-label="Закрыть">${icon('close')}</button></header><p class="exstra-nav-help-v243"></p><div class="exstra-nav-options-v243" role="group" aria-label="Доступные разделы"></div><p role="status" class="exstra-nav-status-v243"></p><footer><button type="button" data-nav-reset>По умолчанию</button><button type="button" data-nav-save>Готово</button></footer>`;
   document.body.append(dialog);
   dialog.querySelector('[data-nav-close]').onclick=()=>dialog.close();
   dialog.querySelector('[data-nav-reset]').onclick=()=>{if(kind==='rail')draft.rail=railDefaults();else draft.phone='music';paintOptions();dialog.querySelector('[role=status]').textContent='';};
   dialog.querySelector('[data-nav-save]').onclick=()=>{
    if(owner()!==who)return dialog.close();
    if(kind==='rail'&&JSON.stringify(draft.rail)===JSON.stringify(railDefaults()))draft.rail=null;
    try{localStorage.setItem(key(who),JSON.stringify(draft));}catch(_){dialog.querySelector('[role=status]').textContent='Не удалось сохранить настройки на этом устройстве.';return;}
    prefs=clean(draft);draw();dialog.close();
   };
   dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
   dialog.addEventListener('close',()=>window.telechatPhoneV159?.refresh?.());
  }
  if(dialog.open)return;
  kind=layout;draft={phone:prefs.phone,rail:prefs.rail?.slice()||railDefaults()};
  dialog.querySelector('.exstra-nav-help-v243').textContent=kind==='phone'?'Выбери одну кнопку для нижней панели. Другие разделы останутся в «Ещё».':'Закрепи до двух разделов. Порядок выбирается нажатием, остальные останутся в «Ещё».';
  dialog.querySelector('[role=status]').textContent='';
  dialog.querySelector('.exstra-nav-options-v243').replaceChildren(...options().map(id=>{
   const item=map[id],b=create(item.title,item.icon,()=>{
    const status=dialog.querySelector('[role=status]');status.textContent='';
    if(kind==='phone')draft.phone=id;
    else if(draft.rail.includes(id))draft.rail=draft.rail.filter(x=>x!==id);
    else if(draft.rail.length<2)draft.rail.push(id);
    else {status.textContent='Сними одну из двух кнопок, чтобы выбрать другую.';return;}
    paintOptions();
   });
   b.dataset.shortcutChoice=id;const mark=document.createElement('b');mark.dataset.shortcutMark='';mark.setAttribute('aria-hidden','true');b.append(mark);return b;
  }));
  paintOptions();dialog.showModal();window.telechatPhoneV159?.refresh?.();
 }
 window.addEventListener('telechat-account-ready-v175',()=>sync());
 window.addEventListener('storage',e=>{if(e.key===key(owner()))sync(true);});
 new MutationObserver(syncFromDOM).observe(screen,{childList:true});
 function syncFromDOM(){sync();}
 sync();
 window.exstraNavShortcutsV243=Object.freeze({open:()=>edit(desktop()?'rail':'phone')});
})();
