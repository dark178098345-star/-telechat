/* FLIP uses the already mounted bubble; no clone, duplicate media, or change to layout. */
(()=>{
 'use strict';
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),seen=new WeakSet(),playing=new Map(),queued=new Set();
 let nativeHidden=false;
 const byId=id=>document.getElementById(id),policy=()=>window.exstraMotionV184?.policy?.()||'full';
 const enabled=()=>!reduce.matches&&!document.hidden&&!nativeHidden&&window.exstraMotionV184?.enabled()!==false;
 const visible=node=>!!node?.isConnected&&node.getClientRects().length>0;
 function stop(){for(const [node,animation] of playing){animation.cancel();node.closest('.send-enter-v164')?.classList.remove('send-enter-v164');if(node.classList.contains('exstra-send-ghost-v244'))node.remove();}playing.clear();for(const id of queued)cancelAnimationFrame(id);queued.clear();}
 function play(node,frames,duration,cleanup=()=>{}){
  if(!visible(node)||typeof node.animate!=='function'||playing.size>=10&&!playing.has(node)){cleanup();return;}
  playing.get(node)?.cancel();
  const job=node.animate(frames,{duration,easing:'cubic-bezier(.22,1,.36,1)',fill:'none'});playing.set(node,job);
  const finish=()=>{if(playing.get(node)===job){playing.delete(node);cleanup();}};
  job.finished.then(finish,finish);
 }
 function before(){
  if(!enabled()||policy()!=='full')return null;
  const box=byId('messages');if(!visible(box))return null;
  const view=box.getBoundingClientRect(),old=[];
  for(let row=box.lastElementChild;row&&old.length<5;row=row.previousElementSibling){
   if(!row.classList.contains('msg'))continue;
   const y=row.getBoundingClientRect().top;if(y<view.top-60)break;old.push([row,y]);
  }
  return {old,top:box.scrollTop};
 }
 function launch(button){
  if(!enabled()||!visible(button))return null;
  const rect=button.getBoundingClientRect();if(!rect.width)return null;
  if(policy()==='full'){
   play(button,[{transform:'scale(.88)'},{transform:'scale(1.07)',offset:.62},{transform:'none'}],250);
   play(button.querySelector('svg,.ui-send-v125'),[{opacity:1,transform:'none'},{opacity:0,transform:'translate(7px,-9px)',offset:.42},{opacity:0,transform:'translate(-4px,5px)',offset:.49},{opacity:1,transform:'none'}],250);
  }
  return {x:rect.left+rect.width/2,y:rect.top+rect.height/2};
 }
 function ghost(bubble,origin,b,frames,kind){
  const shell=document.createElement('span');shell.className='exstra-send-ghost-v244';shell.setAttribute('aria-hidden','true');
  shell.style.left=b.left+'px';shell.style.top=b.top+'px';shell.style.width=b.width+'px';shell.style.height=Math.min(b.height,95)+'px';
  if(kind&&kind!=='text'){
   const icon=window.telechatIconsV125?.html(kind==='voice'?'mic':kind==='image'||kind==='album'?'image':kind==='sticker'?'smile':'file');
   if(icon)shell.innerHTML=icon;
  }else shell.textContent=(bubble.textContent||'').trim().slice(0,96);
  document.body.append(shell);
  play(shell,[...frames.slice(0,-1),{opacity:0,transform:'none'}],400,()=>shell.remove());
 }
 window.addEventListener('telechat-message-sent-v164',event=>{
  const {element:row,owner,key,origin,layout,kind}=event.detail||{};
  if(!row||seen.has(row)||typeof me==='undefined'||owner!==me?.nick||key!==window.conversationKey?.()||!row.matches('#messages>.msg.me'))return;
  seen.add(row);if(!enabled())return;
  const id=requestAnimationFrame(()=>{
   queued.delete(id);const bubble=row.querySelector('.msg-bubble'),box=byId('messages');if(!enabled()||!visible(bubble)||key!==window.conversationKey?.()||owner!==me?.nick)return;
   const b=bubble.getBoundingClientRect(),view=box.getBoundingClientRect();
   if(b.bottom<view.top||b.top>view.bottom||!b.width||!b.height)return;
   const lite=policy()==='lite',media=kind&&kind!=='text';
   let frames=[{opacity:.55,transform:'translateY(9px) scale(.97)'},{opacity:1,transform:'none'}];
   if(lite)frames=[{opacity:.8},{opacity:1}];
   else if(origin){
    const dx=origin.x-(b.left+b.width/2),dy=origin.y-(b.top+b.height/2);
    const sx=media ? .72 : Math.min(.72,26/b.width),sy=media ? .83 : Math.min(.85,26/b.height);
    frames=[{opacity:.22,transform:`translate(${dx}px,${dy}px) scale(${sx},${sy})`},
     {opacity:.94,transform:`translate(${dx*.43-7}px,${dy*.34-13}px) scale(.94)`,offset:.6},
     {opacity:1,transform:'none'}];
    if(origin.y>=view.bottom||origin.x>=view.right||origin.x<view.left){
     ghost(bubble,origin,b,frames,kind);
     frames=[{opacity:.02,transform:'translateY(4px) scale(.97)'},{opacity:.18,transform:'translateY(2px) scale(.987)',offset:.56},{opacity:1,transform:'none'}];
    }
   }
   row.classList.add('send-enter-v164');
   play(bubble,frames,lite?150:400,()=>row.classList.remove('send-enter-v164'));
   if(!lite&&layout){
    const offsets=layout.old.filter(([old])=>old.isConnected&&!old.classList.contains('send-enter-v164')).map(([old,y])=>[old,y-old.getBoundingClientRect().top]);
    for(const [old,dy] of offsets)if(Math.abs(dy)>3&&Math.abs(dy)<105&&playing.size<7)play(old,[{transform:`translateY(${dy}px)`},{transform:'none'}],250);
   }
  });
  queued.add(id);
 });
 window.addEventListener('exstra-send-failed-v244',event=>{
  const {element,owner,key}=event.detail||{};if(!enabled()||policy()!=='full'||owner!==me?.nick||key!==window.conversationKey?.())return;
  const bubble=element?.querySelector('.msg-bubble');if(!visible(bubble))return;
  const rect=bubble.getBoundingClientRect(),view=byId('messages')?.getBoundingClientRect();if(!view||rect.bottom<=view.top||rect.top>=view.bottom)return;
  play(bubble,[{transform:'none'},{transform:'translateX(-3px)'},{transform:'translateX(3px)'},{transform:'translateX(-1px)'},{transform:'none'}],250,()=>element.classList.remove('send-enter-v164'));
 });
 reduce.addEventListener?.('change',()=>{if(reduce.matches)stop();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 window.addEventListener('pagehide',stop);
 window.addEventListener('telechat-account-ready-v175',stop);
 window.addEventListener('exstra-motion-policy-v184',stop);
 window.addEventListener('telechat-native-visibility',event=>{nativeHidden=event.detail?.background===true;if(nativeHidden)stop();});
 window.exstraSendMotionV244=Object.freeze({before,launch});
})();
