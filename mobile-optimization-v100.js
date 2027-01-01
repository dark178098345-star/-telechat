/* One phone viewport owner. Legacy CSS classes remain for layout compatibility. */
(()=>{
 'use strict';
 const query=matchMedia('(max-width:720px), ((max-width:900px) and (pointer:coarse)), ((max-width:1100px) and (max-height:600px) and (pointer:coarse))'),root=document.documentElement,body=document.body;
 const native=/telechat-android/i.test(navigator.userAgent),lowPower=native||(Number(navigator.deviceMemory)||8)<=4||(Number(navigator.hardwareConcurrency)||8)<=4;
 const phoneMode=()=>query.matches||native;
 const iphone=/iPhone|iPod/.test(navigator.userAgent)&&/AppleWebKit/.test(navigator.userAgent);
 if(iphone)root.classList.add('iphone-webkit');
 let viewportFrame=0,mediaFrame=0,baseHeight=0,lastWidth=0;const pending=new Set();
 const isEditable=node=>!!node?.matches('textarea:not([readonly]):not([disabled]),input:not([readonly]):not([disabled]):is(:not([type]),[type=text],[type=search],[type=password],[type=email],[type=url],[type=tel],[type=number]),[contenteditable=true],[contenteditable=plaintext-only]');
 function set(name,value){if(body.style.getPropertyValue(name)!==value)body.style.setProperty(name,value);}
 function viewport(){
  // Read Safari's visual viewport before changing any layout classes.
  const visual=window.visualViewport,width=root.clientWidth||innerWidth;
  const zoomed=visual&&Math.abs((visual.scale||1)-1)>.04;
  if(iphone&&zoomed&&lastWidth===width)return;
  const heightValue=Math.round(!zoomed&&visual?.height>0?visual.height:innerHeight);
  const viewTop=zoomed?0:Math.max(0,Math.round(visual?.offsetTop||0));
  const layoutHeight=innerHeight;
  const phone=phoneMode();for(const cls of ['telechat-mobile-v79','telechat-mobile-v100'])body.classList.toggle(cls,phone);
  for(const cls of ['telechat-mobile-lowpower-v79','telechat-mobile-optimized-v100'])body.classList.toggle(cls,phone&&lowPower);
  body.classList.toggle('telechat-mobile-native-v79',phone&&native);
  const wasKeyboard=body.classList.contains('telechat-mobile-keyboard-v100');
  if(!iphone&&phone&&zoomed&&lastWidth===width)return;
  const editable=isEditable(document.activeElement),rotated=Math.abs(width-lastWidth)>80;
  if(!baseHeight||rotated)baseHeight=heightValue;
  else if(!editable&&!wasKeyboard||heightValue>baseHeight)baseHeight=heightValue;
  lastWidth=width;
  const loss=Math.max(layoutHeight,baseHeight)-heightValue;
  const keyboard=phone&&(iphone
   ? (editable||wasKeyboard)&&loss>=(wasKeyboard&&!rotated?70:100)
   : (!!visual&&heightValue<layoutHeight*.78||(editable||wasKeyboard)&&loss>=115));
  for(const cls of ['telechat-mobile-keyboard-v79','telechat-mobile-keyboard-v100'])body.classList.toggle(cls,keyboard);
  body.classList.toggle('telechat-mobile-cramped-v159',phone&&heightValue<260);
  if(!phone){baseHeight=lastWidth=0;for(const prop of ['--v100-height','--v79-mobile-h','--v100-offset']){body.style.removeProperty(prop);root.style.removeProperty(prop);}root.style.removeProperty('overflow');root.style.removeProperty('width');return;}
  const height=Math.max(1,heightValue)+'px';
  // Safari may retain the keyboard pan even after restoring the full height.
  const offset=iphone?(keyboard?Math.min(viewTop,Math.max(0,layoutHeight-heightValue)):0)
   :viewTop;
  set('--v100-height',height);set('--v79-mobile-h',height);set('--v100-offset',offset+'px');
  if(root.style.overflow!=='hidden')root.style.overflow='hidden';
  if(root.style.width!=='100%')root.style.width='100%';
 }
 function prepare(scope){if(!phoneMode()||!scope.isConnected)return;const nodes=scope.matches?.('img,video')?[scope]:[];scope.querySelectorAll?.('img,video').forEach(n=>nodes.push(n));for(const node of nodes){if(node.tagName==='IMG'){const loading=node.matches('.auto-photo-image-v179')||node.closest('.album-viewer-v183')?'eager':node.closest('#contacts-list')?'lazy':node.matches('.avatar-photo')||node.closest('.av,.room-avatar')?'eager':'lazy';if(node.loading!==loading)node.loading=loading;if(node.decoding!=='async')node.decoding='async';}else{node.playsInline=true;const preload=node.closest('#messages')?'none':'metadata';if(!node.autoplay&&node.preload!==preload)node.preload=preload;}}}
 function queueMedia(scope){if(!scope?.isConnected||scope.nodeType!==1||scope.namespaceURI==='http://www.w3.org/2000/svg')return;pending.add(scope);if(mediaFrame)return;mediaFrame=requestAnimationFrame(()=>{mediaFrame=0;const roots=new Set(pending);pending.clear();for(const node of roots){if(!node.isConnected)continue;let parent=node.parentElement;while(parent&&!roots.has(parent))parent=parent.parentElement;if(!parent)prepare(node);}});}
 function update(){if(!viewportFrame)viewportFrame=requestAnimationFrame(()=>{viewportFrame=0;viewport();});}
 if(iphone){
  // One trailing read for delayed keyboard/toolbar changes, never poll during scroll.
  let settle;
  function reconcile(){
   clearTimeout(settle);
   update();
   settle=setTimeout(update,350);
  }
  for(const event of ['focusin','focusout'])document.addEventListener(event,reconcile);
  for(const event of ['pageshow','orientationchange'])window.addEventListener(event,reconcile);
  window.visualViewport?.addEventListener('scrollend',update,{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(settle);else reconcile();});
 }
 function mode(){update();if(phoneMode()){queueMedia(body);document.querySelectorAll('.emoji-particle,.shooting-star,.meteor').forEach(n=>n.remove());[...document.querySelectorAll('.cosmic-star')].slice(lowPower?12:20).forEach(n=>n.remove());}}
 const avatarBefore=window.avatarMarkup;
 if(typeof avatarBefore==='function')window.avatarMarkup=function(...args){
  const markup=avatarBefore.apply(this,args);if(!phoneMode()||typeof markup!=='string')return markup;
  return markup.replace(/<img\b[^>]*>/gi,tag=>tag.replace(/\s(?:loading|decoding)=(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,'').replace(/^<img\b/i,'<img loading="lazy" decoding="async"'));
 };
 viewport();mode();query.addEventListener?.('change',mode);window.addEventListener('resize',update,{passive:true});window.addEventListener('orientationchange',update,{passive:true});window.visualViewport?.addEventListener('resize',update,{passive:true});window.visualViewport?.addEventListener('scroll',update,{passive:true});
 document.addEventListener('focusin',update,{passive:true});document.addEventListener('focusout',update,{passive:true});
 new MutationObserver(records=>{
  if(!phoneMode())return;
  for(const record of records)for(const node of record.addedNodes){
   if(node.nodeType!==1||(!node.childElementCount&&node.tagName!=='IMG'&&node.tagName!=='VIDEO'))continue;
   queueMedia(node);
  }
 }).observe(body,{childList:true,subtree:true});
})();
