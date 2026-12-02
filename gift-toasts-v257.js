/* One toast and one timer; silence stale or background visual work. */
(()=>{
 'use strict';
 let active=null,timer=0;
 const text=(tag,value)=>{const node=document.createElement(tag);node.textContent=value;return node;};
 const motion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches&&!['off','lite'].includes(document.body.dataset.uiMotionV184);
 function clear(){
  clearTimeout(timer);timer=0;
  if(active){active.mount?.release();active.box.remove();active=null;}
 }
 function show(row){
  if(!row||document.hidden||!document.hasFocus())return;
  clear();
  const coin=row.kind==='transfer',stages=window.exstraGiftStagesV257,id=coin?'coin':row.gift_id;
  const box=document.createElement('aside');box.className='gift-toast-v257';box.dataset.coin=String(coin);box.setAttribute('role','status');
  const art=document.createElement('span');art.className='gift-toast-art-v257';
  const thumb=document.createElement('span');thumb.className='gift-fallback-v257';
  thumb.innerHTML=coin?stages?.coinIcon||'☾':window.exstraGiftArtV198?.html(id)||'✦';art.append(thumb);
  const label=row.outgoing?row.target:row.actor;let person=label;
  try{person=userCache[label]?.name||label;}catch(_){}
  const copy=document.createElement('span');
  copy.append(text('strong',coin?window.exstraWalletV197.format(row.amount)+' Лун':String(row.gift_name||'Подарок').slice(0,100)),
   text('small',(row.outgoing?'Для ':'От ')+String(person||'').slice(0,100)));
  box.append(art,copy);document.body.append(box);
  if(box.showPopover){box.setAttribute('popover','manual');try{box.showPopover();}catch(_){box.removeAttribute('popover');}}
  window.exstraGiftArtV198?.watch(art);
  active={box,mount:stages?.mount(art,id,{priority:2})};
  if(motion())box.animate([{opacity:0,transform:'translateX(24px)'},{opacity:1,transform:'none'}],{duration:240,easing:'ease-out'});
  timer=setTimeout(()=>{
   if(active?.box!==box)return;
   if(motion()){
    const exit=box.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateX(16px)'}],{duration:175,fill:'forwards'});
    exit.finished.then(()=>{if(active?.box===box)clear();},()=>{});
   }else clear();
  },4000);
 }
 addEventListener('telechat-account-ready-v175',clear);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
 addEventListener('telechat-native-visibility',e=>{if(e.detail?.background)clear();});
 window.exstraGiftToastsV257=Object.freeze({show,clear});
})();
