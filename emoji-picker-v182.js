/* One catalog, chunked DOM, decode only visible thumbnails. */
(()=>{'use strict';
 const art=window.telechatEmojiArtV127,picker=document.getElementById('emoji-picker');if(!art||!picker)return;picker.replaceChildren();
 const categories=[['all','Все','grid'],['faces','Эмоции','smile'],['love','Любовь','heart'],['characters','Образы','spark'],['hands','Жесты','hand'],['recent','Недавние','clock']];
 const categoryIcons={
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  smile:'<circle cx="12" cy="12" r="9"/><path d="M8 14c1 2.3 7 2.3 8 0M9 9h.01M15 9h.01"/>',
  heart:'<path d="M20.8 5.8a4.5 4.5 0 0 0-6.4 0L12 8.2 9.6 5.8a4.5 4.5 0 0 0-6.4 6.4L12 21l8.8-8.8a4.5 4.5 0 0 0 0-6.4Z"/>',
  spark:'<path d="M12 2c.9 5.6 3.4 8.1 9 9-5.6.9-8.1 3.4-9 9-.9-5.6-3.4-8.1-9-9 5.6-.9 8.1-3.4 9-9Zm7 15v4m-2-2h4"/>',
  hand:'<path d="M7 12V6a1.5 1.5 0 0 1 3 0v4-6a1.5 1.5 0 0 1 3 0v6-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-7 8h-.5a6 6 0 0 1-4.8-2.4L3.5 14a1.7 1.7 0 0 1 2.5-2.2L7 13"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  search:'<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5M8.5 10h.01m4 0h.01m-4 3q2-1 4 0"/>',
  sticker:'<path d="M15 21H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v8m-6 6 6-6h-3a3 3 0 0 0-3 3Zm-7-12h.01m7 0h.01M8 13c1.5 2 4 2.5 5.7 1"/>'
 };
 const categoryIcon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+categoryIcons[name]+'</svg>';
 let group='all',view='emoji',query='',items=[],offset=0,grid,search,more,observer,tabs,track,marker,activeTab,searchIndex,searchMotion,footerCount;
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 const motion=()=>!reduced.matches&&!['off','lite'].includes(document.body.dataset.uiMotionV184);
 reduced.addEventListener?.('change',stopSearchMotion);
 window.addEventListener('exstra-motion-policy-v184',stopSearchMotion);
 const normalize=value=>value.normalize('NFKC').toLocaleLowerCase('ru').replaceAll('ё','е').replaceAll('\uFE0F','').trim();
 const choices=art.all;
 function matches(item,words){
  if(!words.length)return true;
  searchIndex??=new Map(choices.map(x=>[x.id,normalize([x.label,x.keywords,x.token,x.emoji,x.id,art.has3D(x.id)?'3d 3д':''].join(' '))]));
  const haystack=searchIndex.get(item.id);return words.every(word=>haystack?.includes(word));
 }
 function stopSearchMotion(){searchMotion?.cancel();searchMotion=null;}
 function animateResults(){
  stopSearchMotion();
  if(!motion()||!picker.classList.contains('open')||typeof grid.animate!=='function')return;
  searchMotion=grid.animate([{opacity:.55,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:160,easing:'ease-out'});
 }
 function placeMarker(){
  if(!activeTab?.offsetWidth)return;
  marker.style.setProperty('--emoji-tab-x',activeTab.offsetLeft+'px');
  marker.style.setProperty('--emoji-tab-scale',String(activeTab.offsetWidth/48));
  track.classList.add('has-marker-v251');
 }
 function selectTab(button,focus=false){
  if(!button||activeTab===button)return;
  if(activeTab){activeTab.tabIndex=-1;activeTab.setAttribute('aria-selected','false');}
  activeTab=button;button.tabIndex=0;button.setAttribute('aria-selected','true');
  grid.setAttribute('aria-labelledby',button.id);
  if(focus)button.focus({preventScroll:true});
  const left=button.offsetLeft, right=left+button.offsetWidth;
  if(left<tabs.scrollLeft||right>tabs.scrollLeft+tabs.clientWidth){
   tabs.scrollTo({left:left-(tabs.clientWidth-button.offsetWidth)/2,behavior:motion()?'smooth':'instant'});
  }
  placeMarker();
  group=button.dataset.category;query='';search.value='';render();
 }
 const account=()=>{try{return String(me?.nick||'guest');}catch(_){return 'guest';}};
 const historyKey=()=> 'exstrachat.emoji-recent.v253.'+account();
 const historyLimit=64, recentLimit=16;
 function history(){
  try{
   const raw=localStorage.getItem(historyKey())??localStorage.getItem('exstrachat.emoji-recent.v182.'+account())??'[]';
   if(raw.length>16000)return [];
   const list=JSON.parse(raw),out=[],seen=new Set();
   if(!Array.isArray(list))return out;
   for(const value of list){
    const item=art.get(typeof value==='string'?value:typeof value?.token==='string'?value.token:'');
    if(!item||!art.has3D(item.id)||seen.has(item.token))continue;
    const count=Number.isSafeInteger(value?.count)?Math.max(1,Math.min(value.count,9999)):1;
    seen.add(item.token);out.push({token:item.token,count});
    if(out.length>=historyLimit)break;
   }
   return out;
  }catch(_){return [];}
 }
 // Recency determines the 16 candidates; sort that window by use count with MRU tie-breaking.
 function recent(){return history().slice(0,recentLimit).sort((a,b)=>b.count-a.count).map(row=>row.token);}
 function remember(token){
  try{
   const entries=history(),previous=entries.find(row=>row.token===token);
   const next=[{token,count:Math.min((previous?.count||0)+1,9999)},...entries.filter(row=>row.token!==token)];
   localStorage.setItem(historyKey(),JSON.stringify(next.slice(0,historyLimit)));
  }catch(_){}
 }
 function choose(item){const input=document.getElementById('msg-input');if(!input)return;if(window.exstraEmojiComposerV182)window.exstraEmojiComposerV182.insert(item);else{const start=Number.isFinite(input.selectionStart)?input.selectionStart:input.value.length,end=Number.isFinite(input.selectionEnd)?input.selectionEnd:start;input.setRangeText(item.token,start,end,'end');input.dispatchEvent(new Event('input',{bubbles:true}));}remember(item.token);window.sendTyping?.();
  if(document.body.classList.contains('telechat-phone-v159')){close();input.focus({preventScroll:true});}else input.focus({preventScroll:true});
 }
 // Spread cold decodes across frames. Don't start new requests for a dismissed tab.
 const waiting=new Set();
 let thumbFrame=0;
 function decodeVisible(){
  thumbFrame=0;
  if(!picker.classList.contains('open')||view!=='emoji'||document.hidden)return;
  let left=6;
  for(const node of waiting){
   waiting.delete(node);thumbs.unobserve(node);
   if(node.isConnected){art.loadThumb(node);if(!--left)break;}
  }
  scheduleThumbs();
 }
 function scheduleThumbs(){
  if(!thumbFrame&&waiting.size)thumbFrame=requestAnimationFrame(decodeVisible);
 }
 const thumbs=window.IntersectionObserver?new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
   if(isIntersecting&&target.isConnected)waiting.add(target);else waiting.delete(target);
  }
  scheduleThumbs();
 }):null;
 function chunk(){if(offset>=items.length)return;const fragment=document.createDocumentFragment();for(const item of items.slice(offset,offset+24)){const b=document.createElement('button');b.type='button';b.className='emoji-item-v80';b.dataset.teleEmoji=item.token;b.dataset.emojiId=item.id;b.title=item.label;b.setAttribute('aria-label','Вставить '+item.label);b.innerHTML=thumbs?item.thumbnail:item.small;b.onclick=()=>choose(item);fragment.append(b);thumbs?.observe(b);}offset+=24;more.before(fragment);more.hidden=offset>=items.length;more.textContent='Ещё эмоции ('+Math.max(0,items.length-offset)+')';}
 function observeMore(){scheduleThumbs();if(more&&!more.hidden&&picker.classList.contains('open')&&!document.hidden)observer?.observe(more);}
 function render(){if(!grid||view!=='emoji')return false;observer?.disconnect();const q=normalize(query),words=q?q.split(/\s+/u):[];items=(group==='recent'?recent().map(t=>art.get(t)):choices.filter(x=>group==='all'||x.group===group)).filter(x=>matches(x,words));
  footerCount.textContent=items.length+' эмодзи';
  const emptyKind=items.length?'':group==='recent'&&!q?'emoji':'emoji-search';
  if(emptyKind&&grid.querySelector('.emoji-empty-v80')?.dataset.emptyKindV219===emptyKind)return false;
  const resetScroll=!!more;
  offset=0;waiting.clear();thumbs?.disconnect();grid.replaceChildren();more=document.createElement('button');more.type='button';more.className='emoji-more-v182';more.onclick=chunk;grid.append(more);
  if(emptyKind){
   const n=document.createElement('div');n.className='emoji-empty-v80';n.dataset.emptyKindV219=emptyKind;n.setAttribute('role','status');
   n.innerHTML=emptyKind==='emoji'
    ?'<span class="emoji-empty-art-v252">'+categoryIcon('clock')+'</span><strong>Здесь появятся выбранные смайлики</strong>'
    :'<span class="emoji-empty-art-v252">'+categoryIcon('search')+'</span><strong>Не нашли такого 🤷</strong><small>Попробуй другое слово или сам эмодзи</small>';
   grid.prepend(n);more.hidden=true;
  }else chunk();
  if(resetScroll)grid.scrollTo({top:0,behavior:'instant'});observeMore();
  return true;
 }
 function switchView(next){
  if(view===next)return;
  view=next;const stickers=next==='stickers';stopSearchMotion();observer?.disconnect();
  if(stickers&&document.activeElement===search)search.blur();
  tabs.hidden=grid.hidden=stickers;picker.querySelector('.emoji-search-wrap-v80').hidden=stickers;
  picker.querySelector('.emoji-stickers-heading-v254').hidden=!stickers;
  picker.querySelector('.emoji-stickers-v254').hidden=!stickers;
  footerCount.hidden=stickers;
  picker.querySelectorAll('[data-emoji-view]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.emojiView===next)));
  if(!stickers){placeMarker();render();}
 }
 function mount(){if(grid)return;picker.classList.add('emoji-studio-v80','emoji-studio-v182');picker.innerHTML='<div class="emoji-studio-head-v80"><label class="emoji-search-wrap-v80"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></svg><input class="emoji-search-v80" type="search" placeholder="Найти эмоцию…" aria-label="Поиск эмоций"></label><button type="button" class="emoji-close-v80" aria-label="Закрыть смайлики">×</button></div><div class="emoji-category-tabs-v80"><div class="emoji-category-track-v251" role="tablist" aria-label="Категории смайликов"><span class="emoji-category-indicator-v251" aria-hidden="true"></span></div></div><div class="emoji-grid-v80 tele-grid-v127" id="emoji-items-v251" role="tabpanel" aria-labelledby="emoji-tab-v251-all"></div><div class="emoji-studio-foot-v80"><strong>ExstraChat — эмоции</strong><span></span></div>';
  footerCount=picker.querySelector('.emoji-studio-foot-v80 span');
  search=picker.querySelector('input');grid=picker.querySelector('.emoji-grid-v80');if('IntersectionObserver'in window)observer=new IntersectionObserver(entries=>{if(picker.classList.contains('open')&&entries.some(e=>e.isIntersecting))chunk();},{root:grid,rootMargin:'50px'});
  picker.querySelector('.emoji-close-v80').insertAdjacentHTML('beforebegin','<strong class="emoji-stickers-heading-v254" hidden>Стикеры ExstraChat</strong>');
  grid.insertAdjacentHTML('afterend','<section class="emoji-stickers-v254" id="emoji-stickers-v254" aria-label="Стикеры ExstraChat" hidden>'+
   '<div class="emoji-stickers-empty-v254"><div class="emoji-sticker-art-v254">'+categoryIcon('sticker')+'</div><strong>Скоро</strong>'+
   '<span>Здесь появятся стикеры ExstraChat</span></div></section>');
  picker.querySelector('.emoji-studio-foot-v80').insertAdjacentHTML('beforebegin','<div class="emoji-views-v254" role="group" aria-label="Тип выражений">'+
   '<button type="button" data-emoji-view="emoji" aria-controls="emoji-items-v251" aria-pressed="true">'+categoryIcon('smile')+'Эмодзи</button>'+
   '<button type="button" data-emoji-view="stickers" aria-controls="emoji-stickers-v254" aria-pressed="false">'+categoryIcon('sticker')+'Стикеры</button></div>');
  picker.querySelector('.emoji-views-v254').addEventListener('click',event=>{const mode=event.target.closest('[data-emoji-view]');if(mode)switchView(mode.dataset.emojiView);});
  tabs=picker.querySelector('.emoji-category-tabs-v80');track=tabs.firstElementChild;marker=track.firstElementChild;
  const buttons=[];
  for(const [id,label,symbol] of categories){
   const b=document.createElement('button');b.type='button';b.id='emoji-tab-v251-'+id;b.className='emoji-category-v80';b.dataset.category=id;b.title=label;
   b.setAttribute('role','tab');b.setAttribute('aria-controls',grid.id);b.setAttribute('aria-label',label);b.setAttribute('aria-selected',String(id===group));
   b.tabIndex=id===group?0:-1;
   b.innerHTML=categoryIcon(symbol)+'<span>'+label+'</span>';b.onclick=()=>selectTab(b);
   track.append(b);buttons.push(b);if(id===group)activeTab=b;
  }
  track.addEventListener('keydown',event=>{
   const index=buttons.indexOf(event.target);if(index<0)return;
   const rtl=getComputedStyle(track).direction==='rtl',end=buttons.length-1;
   const next=event.key==='Home'?0:event.key==='End'?end:event.key==='ArrowRight'||event.key==='ArrowLeft'?
    (index+buttons.length+((event.key==='ArrowRight')!==rtl?1:-1))%buttons.length:-1;
   if(next<0)return;event.preventDefault();selectTab(buttons[next],true);
  });
  if('ResizeObserver'in window)new ResizeObserver(placeMarker).observe(track);
  else window.addEventListener('resize',placeMarker,{passive:true});
  if(picker.classList.contains('open'))placeMarker();
  const changeSearch=()=>{if(query===search.value)return;query=search.value;if(render())animateResults();};
  search.oninput=event=>{if(!event.isComposing)changeSearch();};search.addEventListener('compositionend',changeSearch);
  picker.querySelector('.emoji-close-v80').onclick=close;
 }
 function close(){picker.classList.remove('open');observer?.disconnect();stopSearchMotion();}
 function toggle(event){event?.stopPropagation();mount();if(picker.classList.contains('open'))close();else{if(document.body.classList.contains('telechat-phone-v159')&&document.activeElement?.id==='msg-input')document.activeElement.blur();picker.classList.add('open');placeMarker();if(view==='emoji'){if(!more||group==='recent')render();else observeMore();}}}
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&picker.classList.contains('open')){event.preventDefault();close();document.querySelector('.composer-tool[onclick*="toggleEmojiPicker"]')?.focus({preventScroll:true});}});
 window.buildEmojiPicker=mount;window.toggleEmojiPicker=toggle;window.exstraEmojiPickerV182=Object.freeze({mount,close,count:()=>choices.length});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)observer?.disconnect();else if(view==='emoji')observeMore();});
 window.addEventListener('telechat-account-ready-v175',()=>{if(group==='recent'&&picker.classList.contains('open'))render();});
})();
