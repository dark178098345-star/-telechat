/* Meaningful, finite SVG motion. Only active icons are observed; idle cost is zero. */
(()=>{
 'use strict';
 const active=new Map(),MAX_ACTIVE=8,reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const arriving=new WeakMap();
 const queue=new Map(),seen=new Set(),observed=new WeakSet();
 const defaults={preset:'pop',duration:850},presets=new Map();
 let ready=false,enabled=true,owner='',focused=document.hasFocus(),nativeHidden=false;
 const blocked=()=>!enabled||reduce.matches||['off','lite'].includes(document.body.dataset.uiMotionV184);
 const paused=()=>document.hidden||nativeHidden||!focused;
 const box=document.getElementById('messages');
 const selector='.tele-emoji-run-v127 [data-emoji-motion]';
 const candidates='[data-emoji-motion]';
 const key=()=> 'exstrachat.emoji-motion.'+owner;
 const control=document.createElement('input');control.type='checkbox';control.id='emoji-motion-switch';
 function sync(){
  const nick=typeof me!=='undefined'&&me?.nick||'guest';
  if(owner!==nick){owner=nick;stopAll();seen.clear();}
  try{enabled=localStorage.getItem(key())!=='off';}catch(_){enabled=true;}
  control.checked=enabled;
  if(blocked())stopAll();
 }
 function settings(){
  const section=document.getElementById('interface-motion-settings-v184');
  if(!section||control.isConnected)return;
  const label=document.createElement('label');label.className='motion-field-v184';
  label.append('Анимации эмодзи',control);section.append(label);
 }
 control.onchange=()=>{
  enabled=control.checked;
  try{localStorage.setItem(key(),enabled?'on':'off');}catch(_){}
  if(!enabled)stopAll();
 };
 window.addEventListener('telechat-account-ready-v175',sync);
 window.addEventListener('exstra-motion-policy-v184',()=>{settings();sync();});
 document.addEventListener('DOMContentLoaded',settings,{once:true});

 const loaded=fetch('./assets/emoji/emoji-presets.json?v=282').then(r=>r.json()).then(list=>{
  for(const entry of list)if(/^[a-z]+$/.test(entry.preset))presets.set(entry.id,entry);
 }).catch(()=>{}).finally(()=>{ready=true;drain();});
 const observer=window.IntersectionObserver?new IntersectionObserver(entries=>{
  for(const entry of entries){
   const svg=entry.target;
   if(!entry.isIntersecting){if(queue.has(svg)&&svg.matches(selector))observed.add(svg);stop(svg);continue;}
   if(!observed.has(svg)||!svg.isConnected)continue;
   observed.delete(svg);
   const row=svg.closest('.msg'),id=row?.dataset.id||row?.dataset.messageKeyV105;
   const span=svg.closest('.tele-emoji-v127');
   const index=span?.previousElementSibling?(span.previousElementSibling.previousElementSibling?2:1):0;
   const token=id&&[window.conversationKey?.(),id,svg.dataset.emojiId||span?.dataset.teleEmoji,index].join('|');
   const context=arriving.get(row);
   if(!blocked()&&(!context||context.key===window.conversationKey?.())&&(!token||!seen.has(token)))animate(svg,{token,enter:!!context});
   if(!active.has(svg)&&!queue.has(svg))observer.unobserve(svg);
  }
  drain();
 }):null;
 function watch(node){
  if(node.nodeType!==1||!node.isConnected||!node.firstElementChild)return;
  const icons=node.matches(selector)?[node]:node.querySelectorAll(selector);
  for(const svg of icons){
   if(observer){observed.add(svg);observer.observe(svg);}
   else if(visible(svg))animate(svg);
  }
 }
 if(box){
  watch(box);
  new MutationObserver(changes=>{
   let removed=false;
   for(const change of changes){
    for(const node of change.addedNodes)watch(node);
    for(const node of change.removedNodes){
     if(node.nodeType!==1||node.isConnected||!node.firstElementChild)continue;
     for(const svg of node.matches(candidates)?[node]:node.querySelectorAll(candidates)){
      observer?.unobserve(svg);observed.delete(svg);
     }
    }
    if(change.removedNodes.length)removed=true;
   }
   if(removed&&(active.size||queue.size)){
    for(const svg of [...active.keys(),...queue.keys()])if(!svg.isConnected)stop(svg);
    drain();
   }
  }).observe(box,{childList:true,subtree:true});
 }
 try{nativeHidden=window.TelechatAndroid?.isInBackground?.()===true;}catch(_){}
 sync();settings();
 function visible(svg){
  if(!svg?.isConnected||blocked())return false;
  if(svg.checkVisibility&&!svg.checkVisibility({checkOpacity:false,checkVisibilityCSS:true}))return false;
  if(svg.closest('.emoji-picker:not(.open)'))return false;
  const r=svg.getBoundingClientRect();if(!r.width||!r.height||r.bottom<=0||r.top>=innerHeight||r.right<=0||r.left>=innerWidth)return false;
  const box=svg.closest('#messages,.emoji-grid-v80');
  if(box){const b=box.getBoundingClientRect();if(r.bottom<=b.top||r.top>=b.bottom||r.right<=b.left||r.left>=b.right)return false;}
  return true;
 }
 function stop(svg){
  queue.delete(svg);
  const state=active.get(svg);active.delete(svg);
  if(!observed.has(svg))observer?.unobserve(svg);
  if(!state)return;
  state.release?.();
  for(const a of state.animations)a.cancel();
  svg.classList.remove('emoji-playing','emoji-entering');delete svg.dataset.effect;
  svg.style.removeProperty('--emoji-effect');svg.style.removeProperty('--emoji-time');
 }
 function stopAll(){
  for(const svg of [...queue.keys(),...active.keys()])stop(svg);
 }
 function remember(token){
  if(!token)return;
  if(seen.size>=1500)seen.delete(seen.values().next().value);
  seen.add(token);
 }
 function land(svg,origin,duration,state){
  const button=svg.closest('.message-reaction-v36'),count=button?.querySelector('.reaction-count-v126');
  if(!count)return;
  const r=svg.getBoundingClientRect(),x=origin?origin.x-r.x-r.width/2:0,y=origin?origin.y-r.y-r.height/2:-8;
  state.animations.push(svg.animate([
   {opacity:.4,transform:'translate('+x+'px,'+y+'px) scale(.65)'},
   {opacity:1,transform:'translate('+(x*.2)+'px,'+(y*.2-22)+'px) scale(1.65)',offset:.21},
   {opacity:1,transform:'translateY(-14px) scale(1.46)',offset:.73},
   {transform:'translateY(2px) scale(.92)',offset:.94},
   {transform:'none'}
  ],{duration,easing:'ease-out'}));
  state.animations.push(count.animate([{transform:'scale(1)'},{transform:'scale(1.4) translateY(-12%)'},
   {transform:'scale(.95)'},{transform:'scale(1)'}],{duration:300,easing:'ease-out'}));
 }
 // Optional local triplet: assets/emoji/art/<id>.webm, .webp, .poster.webp.
 function special(svg,entry,state,finish,fallback){
  const base=entry.asset?.match?.(/^(?:\.\/)?(assets\/emoji\/[a-z0-9_/-]+)\.webm$/i)?.[1];
  if(!base||svg.localName!=='svg')return false;
  const body=svg.querySelector('[data-emoji-part="body"]'),still=body?.querySelector('image');
  if(!still)return false;
  const layer=document.createElementNS(svg.namespaceURI,'foreignObject');
  layer.setAttribute('width','100');layer.setAttribute('height','100');layer.style.pointerEvents='none';
  svg.append(layer);
  let media,timer,started=false;
  const poster=base+'.poster.webp';
  function release(){
   clearTimeout(timer);
   if(!media)return;
   media.onerror=media.onended=media.onplaying=media.onload=null;
   media.removeAttribute('src');media.load?.();media.remove();media=null;
  }
  function cleanup(){
   release();layer.remove();body.style.visibility='';
   if(started)still.setAttribute('href',poster);
   state.release=state.pause=state.resume=state.replay=null;
  }
  function reveal(){
   clearTimeout(timer);started=true;body.style.visibility='hidden';
  }
  function webp(){
   release();
   const image=media=new Image();
   image.onerror=()=>{started=false;cleanup();fallback();};
   image.onload=()=>{reveal();timer=setTimeout(finish,3000);};
   image.src=base+'.webp';layer.append(image);
   timer=setTimeout(image.onerror,6000);
  }
  function start(){
   release();
   const video=media=document.createElement('video');
   if(!video.canPlayType('video/webm; codecs="vp9"')||CSS.supports('-webkit-touch-callout','none'))return webp();
   video.muted=true;video.playsInline=true;
   video.onplaying=()=>{reveal();timer=setTimeout(finish,3400);};
   video.onended=finish;video.onerror=webp;
   layer.append(video);video.src=base+'.webm';
   timer=setTimeout(webp,6000);
   video.play().catch(()=>{if(media===video&&!paused())webp();});
  }
  state.release=cleanup;state.replay=start;
  state.pause=()=>{clearTimeout(timer);if(media?.pause)media.pause();else finish();};
  state.resume=()=>{const video=media;if(video?.play)video.play().catch(()=>{if(media===video)webp();});};
  start();
  return true;
 }
 function drain(){
  if(!ready||paused()||blocked())return;
  for(const [svg,job] of queue){
   if(active.size>=MAX_ACTIVE)break;
   queue.delete(svg);
   if(!visible(svg)){observer?.unobserve(svg);continue;}
   remember(job.token);
   const entry=presets.get(svg.dataset.emojiId)||defaults;
   const state={animations:[]};active.set(svg,state);
   const finish=()=>{if(active.get(svg)===state){stop(svg);drain();}};
   if(entry.asset&&!job.failed&&special(svg,entry,state,finish,()=>{
    stop(svg);queue.set(svg,{...job,failed:true});drain();
   })){
    if(job.reaction)land(svg,job.origin,entry.duration,state);
    continue;
   }
   svg.dataset.effect=entry.preset;
   svg.style.setProperty('--emoji-effect','em-'+entry.preset);
   svg.style.setProperty('--emoji-time',entry.duration+'ms');
   svg.classList.toggle('emoji-entering',!!job.enter);
   svg.classList.add('emoji-playing');
   const body=svg.querySelector('[data-emoji-part="body"]');
   const animation=body?.getAnimations().find(a=>a.animationName==='em-'+entry.preset);
   if(!animation){stop(svg);continue;}
   if(job.enter)state.animations.push(...svg.getAnimations().filter(a=>a.animationName==='em-enter'));
   if(job.reaction)land(svg,job.origin,entry.duration,state);
   state.animations.push(animation);
   animation.finished.then(finish,finish);
  }
 }
 function animate(element,job={}){
  const svg=element?.matches?.('[data-emoji-motion]')?element:element?.querySelector?.('[data-emoji-motion]');
  if(!svg||blocked()||!svg.isConnected)return false;
  if(active.has(svg)){
   active.get(svg).replay?.();
   for(const a of active.get(svg).animations)a.currentTime=0;
   return true;
  }
  if(!job.token&&!visible(svg))return false;
  observer?.observe(svg);queue.set(svg,job);drain();
  return active.has(svg)||queue.has(svg);
 }
 function visibility(){
  for(const state of active.values()){
   if(paused())state.pause?.();else state.resume?.();
   for(const a of state.animations){
    if(paused())a.pause();else if(a.playState==='paused')a.play();
   }
  }
  drain();
 }
 document.addEventListener('visibilitychange',visibility);
 window.addEventListener('blur',()=>{focused=false;visibility();});
 window.addEventListener('focus',()=>{focused=true;visibility();});
 window.addEventListener('pagehide',stopAll);
 window.addEventListener('telechat-native-visibility',event=>{nativeHidden=event.detail?.background===true;visibility();});
 const hover='.emoji-item-v80,[data-reaction-v36],.tele-emoji-run-v127 .tele-emoji-v127';
 document.addEventListener('pointerover',e=>{
  if(e.pointerType==='touch')return;
  const item=e.target.closest?.(hover);
  if(item&&!item.contains(e.relatedTarget))animate(item);
 },true);
 document.addEventListener('click',e=>{
  const item=e.target.closest?.('#messages .tele-emoji-v127');
  if(item)animate(item);
 },true);
 const changed=()=>{if(reduce.matches)stopAll();};if(reduce.addEventListener)reduce.addEventListener('change',changed);else reduce.addListener?.(changed);
 // Only a new, scrolling append is an entrance; history uses the normal visibility path.
 if(typeof window.appendMessage==='function'){
  const before=window.appendMessage;
  window.appendMessage=async function(message,doScroll=true){
   if(!doScroll||!message||!(/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3|\[ex182:/u.test(message.text||'')))return before.apply(this,arguments);
   const key=window.conversationKey?.(),last=box?.lastElementChild;
   const result=await before.apply(this,arguments);
   const row=result?.matches?.('.msg')?result:box?.lastElementChild;
   if(row&&row!==last&&row.matches('.msg')&&row.querySelector('.tele-emoji-run-v127'))arriving.set(row,{key});
   return result;
  };
 }
 // Preserve the delivery hook without scanning or polling the conversation.
 function acknowledge(message){
  const prefix=message.chat_key+'|msg:'+message.from_nick+':'+message.ts+'|';
  for(const token of seen)if(token.startsWith(prefix))remember(message.chat_key+'|'+message.id+'|'+token.slice(prefix.length));
 }
 window.telechatEmojiMotionV128={animate,stopAll,acknowledge,loaded,enabled:()=>!blocked()&&!paused(),info:()=>({active:active.size,max:MAX_ACTIVE,pending:queue.size})};
})();
