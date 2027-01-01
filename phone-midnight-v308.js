// Presentation only: keep the original controls, history and account data.
(()=>{
 const $=id=>document.getElementById(id);
 const screen=$('chat-screen');
 if(!screen)return;
 const mobile=()=>document.body.classList.contains('telechat-phone-v159');
 function filterMotion(head,list){
  const tabs=head.querySelector('.sidebar-tabs');
  if(!tabs)return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const canMove=()=>!reduce.matches&&document.body.dataset.uiMotionV184==='full';
  let from;
  // Capture the old position before setSidebarFilter changes the active tab.
  tabs.addEventListener('click',e=>{
   from=null;
   const tab=e.target.closest('.sidebar-tab');
   if(!mobile()||!tab)return;
   if(tab.classList.contains('active')){
    if(list.scrollTop>0){
     e.stopPropagation();
     list.scrollTo({top:0,behavior:canMove()?'smooth':'instant'});
    }
   }else if(canMove()){
    from=tabs.querySelector('.sidebar-tab.active')?.getBoundingClientRect();
   }
  },true);
  tabs.addEventListener('click',e=>{
   const tab=e.target.closest('.sidebar-tab.active');
   if(!from||!tab)return;
   const to=tab.getBoundingClientRect();
   if(!to.width||!from.width)return;
   // Animate the plate, never the label or the list itself.
   const plate=document.createElement('span');
   plate.className='filter-glide';plate.setAttribute('aria-hidden','true');
   tab.append(plate);
   const dx=from.left-to.left+(from.width-to.width)/2;
   const slide=plate.animate([
    {transform:'translateX('+dx+'px) scaleX('+from.width/to.width+')'},
    {transform:'translateX(0) scaleX(1)'}
   ],{duration:280,easing:'cubic-bezier(.2,.86,.26,1.08)'});
   slide.onfinish=slide.oncancel=()=>plate.remove();
  });
 }
 // Use the existing tab buttons so switching sections preserves the shell's history.
 function sectionPicker(nav,head,profile){
  const cover=document.createElement('div');
  cover.className='section-shade';cover.hidden=true;
  nav.before(cover);
  let origin=null,drag=null,hovered=null;
  function highlight(next){
   if(next===hovered)return;
   hovered?.classList.remove('aimed');
   hovered=next;
   hovered?.classList.add('aimed');
  }
  function close(){
   origin?.setAttribute('aria-expanded','false');
   origin=drag=null;highlight(null);
   cover.hidden=true;
   nav.classList.remove('sections-open','sections-tracking');
  }
  function open(button){
   origin=button;button.setAttribute('aria-expanded','true');
   const anchor=button.getBoundingClientRect(),bounds=screen.getBoundingClientRect();
   nav.style.setProperty('--sections-top',Math.round(anchor.bottom-bounds.top+4)+'px');
   cover.hidden=false;
   nav.classList.toggle('sections-tracking',!!drag);
   nav.classList.add('sections-open');
  }
  for(const title of [head,profile,$('phone-more-v159')].map(node=>node.querySelector('h1'))){
   const button=document.createElement('button');
   button.type='button';button.className='section-switch';
   button.textContent=title.textContent;
   button.setAttribute('aria-label',button.textContent+' · Выбрать раздел');
   button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls',nav.id);
   title.replaceChildren(button);
   let picked=false;
   button.onclick=e=>{
    if(picked&&e.detail){picked=false;return;}
    if(origin){close();return;}
    open(button);
    if(!e.detail)(nav.querySelector('button.active')||nav.querySelector('button'))?.focus({preventScroll:true});
   };
   button.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    picked=false;
    drag={id:e.pointerId,y:e.clientY};button.setPointerCapture(e.pointerId);
   };
   button.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    if(!origin&&e.clientY-drag.y>9)open(button);
    if(!origin)return;
    const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-phone-tab]');
    highlight(target&&nav.contains(target)?target:null);
   };
   button.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    drag=null;
    // Ignore only the compatibility click belonging to this drag.
    if(origin&&hovered){
     picked=true;
     hovered.click();
    }
   };
   button.onpointercancel=close;
  }
  const back=document.createElement('button');
  back.type='button';back.className='phone-to-chats';back.textContent='Чаты';
  back.onclick=()=>window.telechatPhoneV159.open('chats');
  profile.querySelector('header').prepend(back);
  cover.onclick=close;
  nav.addEventListener('click',close,true);
  document.addEventListener('keydown',e=>{
   if(!origin||e.key!=='Escape')return;
   e.preventDefault();e.stopImmediatePropagation();origin.focus({preventScroll:true});close();
  },true);
  document.addEventListener('focusin',e=>{
   if(origin&&!nav.contains(e.target)&&origin!==e.target)close();
  });
  window.addEventListener('resize',close);
  window.addEventListener('popstate',close);
  new MutationObserver(()=>{if(nav.hidden)close()}).observe(nav,{attributes:true,attributeFilter:['hidden']});
  screen.classList.add('phone-sections');
 }
 function mount(){
  const nav=$('phone-nav-v159'),profile=$('phone-you-v159'),head=$('phone-home-head-v159');
  if(!nav||!profile||!head||!window.exstraShopV263)return;
  observer.disconnect();
  const more=nav.querySelector('[data-phone-tab="more"]');
  const shop=document.createElement('button');
  shop.type='button';shop.dataset.phoneTab='shop';
  shop.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M5 8h14l1 13H4L5 8Z"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><span>Магазин</span>';
  shop.onclick=()=>window.exstraShopV263.open();
  nav.insertBefore(shop,nav.querySelector('[data-phone-tab="you"]'));
  more.className='phone-action-v159';
  more.querySelector('span').textContent='Ещё · Инструменты и настройки';
  profile.querySelector('.phone-self-links-v159').append(more);
  const gifts=document.createElement('button');
  gifts.type='button';gifts.className='phone-action-v159';
  gifts.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C2 8 5 -3 12 8C19 -3 22 8 12 8Z"/></svg><span><strong>Мои подарки</strong></span><b aria-hidden="true">›</b>';
  gifts.onclick=()=>window.exstraWalletUIV197.open({tab:'gifts',collection:true});
  profile.querySelector('.phone-self-links-v159').prepend(gifts);
  const back=document.createElement('button');
  back.type='button';back.className='phone-profile-settings-v159';back.textContent='‹ Профиль';
  back.onclick=()=>window.telechatPhoneV159.open('you');
  $('phone-more-v159').querySelector('header').append(back);
  sectionPicker(nav,head,profile);

  const list=$('contacts-list'),search=head.querySelector('[aria-label="Быстрый переход"]');
  if(!search||!list)return;
  filterMotion(head,list);
  const input=$('search-inp');
  const edit=document.createElement('button');
  edit.type='button';edit.className='phone-edit-chats';
  function editing(on){
   list.classList.toggle('editing-chats',on);
   edit.textContent=on?'Готово':'Править';
   edit.setAttribute('aria-pressed',String(on));
  }
  editing(false);
  edit.onclick=()=>editing(!list.classList.contains('editing-chats'));
  head.querySelector('.phone-home-row-v159').prepend(edit);
  const compose=head.querySelector('.create-room-btn');
  if(compose)compose.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-7M18 3l3 3-10 10-4 1 1-4z"/></svg>';
  input.addEventListener('focus',()=>{
   if(mobile()&&!head.classList.contains('searching'))toggle(true);
  });
  const cancel=document.createElement('button');
  cancel.type='button';cancel.className='midnight-cancel';cancel.textContent='Отмена';
  cancel.onclick=()=>toggle(false);
  head.append(cancel);
  function toggle(show){
   head.classList.toggle('searching',show);
   search.setAttribute('aria-expanded',String(show));
   if(show){head.classList.remove('compact');editing(false);}
   if(show)input.focus({preventScroll:true});
   else{
    if(input.value){input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));}
    input.blur();
   }
  }
  search.setAttribute('aria-label','Поиск чатов');
  search.setAttribute('aria-controls','search-inp');
  search.setAttribute('aria-expanded','false');
  search.onclick=()=>toggle(!head.classList.contains('searching'));
  input.addEventListener('keydown',e=>{if(e.key==='Escape'&&mobile())toggle(false)});
  list.addEventListener('scroll',()=>{
   if(!mobile())return;
   if(head.classList.contains('searching'))return;
   if(list.scrollTop<=2)head.classList.remove('compact');
   else if(list.scrollTop>72&&list.scrollHeight-list.clientHeight>($('stories-strip-v115')?.offsetHeight||0)+80)head.classList.add('compact');
  },{passive:true});
  let start;
  screen.addEventListener('touchstart',e=>{
   start=null;
   if(!mobile()||e.touches.length!==1||e.target.closest('button,input,textarea,video,audio,a,[role=slider],dialog'))return;
   const {clientX:x,clientY:y}=e.touches[0];
   if(list.contains(e.target))start={x,y,row:e.target.closest('.contact'),top:list.scrollTop<=0};
   else if(x>=16&&x<38&&$('messages').contains(e.target)&&!e.target.closest('.msg'))start={x,y,edge:true};
  },{passive:true});
  screen.addEventListener('touchcancel',()=>{start=null});
  screen.addEventListener('touchend',e=>{
   const s=start;start=null;
   if(!s||!mobile()||e.touches.length||!getSelection()?.isCollapsed)return;
   const dx=e.changedTouches[0].clientX-s.x,dy=e.changedTouches[0].clientY-s.y;
   if(s.edge){
    if(dx>82&&Math.abs(dy)<40&&document.body.classList.contains('phone-chat-open-v159'))window.telechatPhoneV159.back();
   }else if(s.top&&dy>64&&Math.abs(dx)<35)toggle(true);
   else if(s.row?.isConnected&&Math.abs(dx)>68&&Math.abs(dy)<30){
    window.telechatChatActionsV52?.open(s.row,s.row.getBoundingClientRect());
   }
  },{passive:true});
 }
 const observer=new MutationObserver(mount);
 observer.observe(screen,{childList:true});mount();
})();
