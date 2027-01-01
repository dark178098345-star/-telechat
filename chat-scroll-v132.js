/* Follow late media layout without polling or pulling a reader out of history. */
(()=>{
 'use strict';
 const box=document.getElementById('messages'),host=document.getElementById('active-chat');if(!box||!host)return;
 const button=document.createElement('button');button.type='button';button.className='chat-bottom-v132';button.hidden=true;button.title='К последним сообщениям';button.setAttribute('aria-label','К последним сообщениям');button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v15m-6-6 6 6 6-6"/></svg>';host.append(button);
 let pinned=false,frame=0,generation=0,intent=0,opening=false,cancelled=false,positionDirty=true,glide=0;
 const count=document.createElement('span');count.className='below-count-v275';count.hidden=true;button.append(count);
 let pending=0;
 function setPending(n){
  if(n===pending)return;
  pending=n;count.hidden=!n;count.textContent=n>99?'99+':String(n);
  button.setAttribute('aria-label',button.title+(n?' · Новых сообщений: '+n:''));
  if(n&&!button.hidden)window.exstraMotionV184?.play?.(count,[
   {transform:'translateY(4px) scale(.72)',opacity:.4},{transform:'translateY(-1px) scale(1.09)',offset:.67},{transform:'none',opacity:1}
  ],260);
 }
 window.addEventListener('exstra-message-below-v275',({detail:d})=>{
  if(!opening&&!pinned&&d?.key===window.conversationKey?.()&&d?.element?.parentNode===box){
   setPending(pending+1);schedule();
  }
 });
 const distance=()=>Math.max(0,box.scrollHeight-box.clientHeight-box.scrollTop);
 const visible=()=>box.clientHeight>0&&host.getClientRects().length>0;
 function paint(){
  if(!visible()){button.hidden=true;return;}
  if(positionDirty){positionDirty=false;const r=box.getBoundingClientRect(),h=host.getBoundingClientRect();const left=Math.max(r.left-h.left+8,r.right-h.left-58)+'px',top=Math.max(r.top-h.top+8,r.bottom-h.top-58)+'px';if(button.style.left!==left)button.style.left=left;if(button.style.top!==top)button.style.top=top;}
  const gap=distance();
  if(opening||gap<3)setPending(0);
  const hide=gap<(pending?3:150);
  if(button.hidden!==hide)button.hidden=hide;
 }
 function schedule(){if(frame)return;const token=generation;frame=requestAnimationFrame(()=>{frame=0;if(token!==generation)return;if(!glide&&pinned&&visible())box.scrollTop=box.scrollHeight;paint();});}
 function endGlide(){if(!glide)return;clearTimeout(glide);glide=0;}
 function resetBadge(){setPending(0);button.hidden=true;}
 function bottom(force=false){if(force!==true&&(!pinned||opening&&cancelled)){schedule();return;}if(force===true)endGlide();pinned=true;schedule();}
 window.scrollToBottom=bottom;
 button.addEventListener('click',()=>{
  cancelled=false;pinned=true;endGlide();
  if(window.exstraMotionV184?.policy?.()==='full'&&distance()<box.clientHeight*3&&typeof box.scrollTo==='function'){
   glide=setTimeout(()=>{endGlide();schedule();},470);box.scrollTo({top:box.scrollHeight,behavior:'smooth'});
  }else schedule();
 });
 function manual(){endGlide();intent++;cancelled=true;pinned=false;}
 box.addEventListener('wheel',e=>{if(e.deltaY<0)manual();},{passive:true});
 let touch=null;
 box.addEventListener('touchstart',e=>{const t=e.touches.length===1&&e.touches[0];touch=t?{x:t.clientX,y:t.clientY,id:t.identifier}:null;},{passive:true});
 box.addEventListener('touchmove',e=>{
  const t=e.touches.length===1&&e.touches[0];if(!touch||!t||touch.id!==t.identifier){touch=null;return;}
  const dx=Math.abs(t.clientX-touch.x),dy=t.clientY-touch.y;
  if(dy>=9&&dy>dx*1.2){touch=null;manual();}
  else if(dx>=12&&dx>Math.abs(dy)*1.55)touch=null;
 },{passive:true});
 for(const type of ['touchend','touchcancel'])box.addEventListener(type,()=>{touch=null;},{passive:true});
 box.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.clientX>=box.getBoundingClientRect().right-18)manual();},{passive:true});
 box.addEventListener('keydown',e=>{if(['ArrowUp','PageUp','Home'].includes(e.key)||(e.key===' '&&e.shiftKey))manual();});
 box.addEventListener('scroll',()=>{if(distance()<3){endGlide();pinned=true;}else if(!glide&&!opening&&!frame)pinned=false;schedule();},{passive:true});
 const append=window.appendMessage;if(typeof append==='function')window.appendMessage=async function(message,doScroll=true){
  const key=window.conversationKey?.(),token=generation,startIntent=intent;
  const own=doScroll&&message&&typeof me!=='undefined'&&message.from_nick===me?.nick&&(!message.chat_key||message.chat_key===key);
  if(own)bottom(true);
  const result=await append.apply(this,arguments);
  if(own&&token===generation&&key===window.conversationKey?.()&&startIntent===intent)bottom(true);
  return result;
 };
 const observed=new Set(),resize=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{
  if(entries.some(entry=>entry.target===box))positionDirty=true;
  // ResizeObserver runs after layout, before paint. Waiting for the next rAF
  // exposes one frame of the old scroll position when media or the header grows.
  if(pinned&&!glide&&box.clientHeight&&distance()>0)box.scrollTop=box.scrollHeight;
  schedule();
 }):null;
 function observe(child){if(child.nodeType!==1||observed.has(child))return;observed.add(child);resize?.observe(child);}
 resize?.observe(box);for(const child of box.children)observe(child);
 new MutationObserver(records=>{
  for(const record of records){
   for(const child of record.removedNodes)if(observed.has(child)&&child.parentNode!==box){resize?.unobserve(child);observed.delete(child);}
   for(const child of record.addedNodes)if(child.parentNode===box)observe(child);
  }
  schedule();
 }).observe(box,{childList:true});schedule();
 const layout=()=>{positionDirty=true;schedule();};
 box.addEventListener('load',schedule,true);box.addEventListener('loadedmetadata',schedule,true);window.addEventListener('resize',layout,{passive:true});window.visualViewport?.addEventListener('resize',layout,{passive:true});
 for(const name of ['openChat','openRoom']){const before=window[name];if(typeof before!=='function')continue;window[name]=async function(...args){const token=++generation;resetBadge();endGlide();cancelAnimationFrame(frame);frame=0;positionDirty=true;opening=true;cancelled=false;pinned=true;const startIntent=intent;try{return await before.apply(this,args);}finally{if(token===generation){opening=false;if(startIntent===intent&&!cancelled)pinned=true;schedule();}}};}
 const back=window.goBack;if(typeof back==='function')window.goBack=function(...args){generation++;endGlide();cancelAnimationFrame(frame);frame=0;opening=false;pinned=false;button.hidden=true;return back.apply(this,args);};
})();
