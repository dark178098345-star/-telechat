/* Shared ornament layer. Existing avatar markup, handlers and media stay in place. */
(()=>{'use strict';
 const base=new URL('./assets/frames/',document.currentScript.src);
 const rarities=Object.freeze({common:'Обычная',rare:'Редкая',epic:'Эпическая',legendary:'Легендарная'});
 const idFormat=/^[a-z][a-z0-9-]{2,47}$/;
 const nickOf=value=>{const s=String(value||'').toLowerCase();return /^[a-z0-9_]{3,64}$/.test(s)?s:'';};
 const avatarSelector='#view-profile-avatar,#chat-av,#contacts-list .av,#messages .message-avatar-v189';
 const markerSelector='.frame-identity-v262';
 const assets=new Map(),equipped=new Map(),generations=new Map(),slots=new WeakMap(),pending=new Set(),targets=new Set(),byNick=new Map();
 let catalogFlight,paintFrame,flushTimer,lookupBusy=false,missingUntil=0;
 const url=(file)=>new URL(file+'?v=262',base).href;
 const homeAccount=()=>{try{return nickOf(me?.nick);}catch(_){return '';}};
 const limited=(value,min,max)=>Number.isFinite(value)&&value>=min&&value<=max;
 function parse(row){
  if(!row||typeof row.id!=='string'||!idFormat.test(row.id)||!Object.hasOwn(rarities,row.rarity)||row.acquisition!=='moons')return null;
  if(typeof row.name!=='string'||!row.name||row.name.length>80||row.file!==row.id+'-1024.webp'||row.compactFile!==row.id+'-512.webp')return null;
  if(!Number.isSafeInteger(row.price)||row.price<1||!limited(row.scale,1,1.21)||!limited(row.offsetX,-.15,.15)||!limited(row.offsetY,-.15,.15)||!limited(row.innerDiameter,.35,.92)||!limited(row.underlap,1,1.1)||!/^#[0-9a-f]{6}$/i.test(row.glow)||!['normal','screen'].includes(row.blend))return null;
  return Object.freeze({...row});
 }
 function catalog(){
  if(catalogFlight)return catalogFlight;
  catalogFlight=fetch(url('frames.json'),{credentials:'same-origin'}).then(response=>{
   if(!response.ok)throw Error('Каталог рамок недоступен');return response.json();
  }).then(data=>{
   if(!Array.isArray(data)||!data.length||data.length>64)throw Error('Не удалось прочитать каталог рамок');
   for(const row of data){const frame=parse(row);if(frame)assets.set(frame.id,frame);}
   if(!assets.size)throw Error('Каталог рамок пуст');return [...assets.values()];
  }).catch(error=>{catalogFlight=null;throw error;});
  return catalogFlight;
 }
 function clear(node,slot){
  slot?.layer?.remove();if(slot){slot.layer=null;slot.id='';}
  node.removeAttribute('data-avatar-frame-v262');
  node.style.removeProperty('--frame-inner-v262');
  node.style.removeProperty('--frame-face-font-v262');
 }
 function draw(node,id,mode='compact'){
  if(!node)return;
  let slot=slots.get(node);if(!slot){slot={};slots.set(node,slot);}
  const frame=assets.get(id);
  if(!frame){clear(node,slot);return;}
  if(slot.id===id&&slot.mode===mode&&slot.layer?.parentElement===node)return;
  clear(node,slot);
  const size=mode==='compact'?Math.min(1.02,frame.scale):mode==='preview'?1:frame.scale;
  const faceSize=frame.innerDiameter*frame.underlap*size;
  const textSize=node.querySelector(':scope > :is(img,video,svg)')?0:parseFloat(getComputedStyle(node).fontSize);
  const layer=document.createElement('span');layer.className='avatar-frame-v262';layer.dataset.rarity=frame.rarity;layer.dataset.mode=mode;
  layer.setAttribute('aria-hidden','true');
  layer.style.setProperty('--frame-size-v262',100*size+'%');
  layer.style.setProperty('--frame-left-v262',(50+(frame.offsetX-.5)*size*100)+'%');
  layer.style.setProperty('--frame-top-v262',(50+(frame.offsetY-.5)*size*100)+'%');
  layer.style.setProperty('--frame-glow-v262',frame.glow);
  if(frame.blend==='screen')layer.style.mixBlendMode='screen';
  const image=document.createElement('img');image.className='avatar-frame-image-v262';
  image.alt='';image.decoding='async';image.loading=mode==='preview'?'eager':'lazy';image.draggable=false;
  image.src=url(mode==='compact'?frame.compactFile:frame.file);
  layer.append(image);slot.id=id;slot.mode=mode;slot.layer=layer;node.append(layer);
  const show=()=>{
   if(slot.layer!==layer||layer.parentElement!==node)return;
   node.style.setProperty('--frame-inner-v262',String(faceSize));
   if(textSize)node.style.setProperty('--frame-face-font-v262',textSize*faceSize+'px');
   node.dataset.avatarFrameV262=mode;
   layer.dataset.ready='';
  };
  if(image.complete&&image.naturalWidth)show();else image.addEventListener('load',show,{once:true});
  image.addEventListener('error',()=>{if(slot.layer===layer)clear(node,slot);},{once:true});
 }
 function unlink(node,nick){const set=byNick.get(nick);set?.delete(node);if(set&&!set.size)byNick.delete(nick);}
 function prune(){for(const node of targets)if(!node.isConnected){observer?.unobserve(node);targets.delete(node);unlink(node,slots.get(node)?.nick);}}
 function put(nick,id){
  nick=nickOf(nick);if(!nick)return;
  generations.set(nick,(generations.get(nick)||0)+1);
  record(nick,id);
 }
 function record(nick,id){
  equipped.delete(nick);equipped.set(nick,{id:assets.has(id)?id:'',until:Date.now()+120000});
  if(equipped.size>500){const oldest=equipped.keys().next().value;equipped.delete(oldest);generations.delete(oldest);}
  for(const node of byNick.get(nick)||[]){const slot=slots.get(node);if(node.isConnected&&slot?.visible)draw(node,id,slot.assignedMode);}
 }
 function schedule(nick){
  if(!nick||!homeAccount()||Date.now()<missingUntil||equipped.get(nick)?.until>Date.now())return;
  if(pending.size<160)pending.add(nick);if(!flushTimer&&!lookupBusy)flushTimer=setTimeout(flush,80);
 }
 async function flush(){
  flushTimer=0;if(lookupBusy||!pending.size||document.hidden||navigator.onLine===false)return;lookupBusy=true;
  const batch=[...pending].slice(0,40),revision=batch.map(nick=>generations.get(nick)||0);
  batch.forEach(nick=>pending.delete(nick));
  let timeout;const controller=new AbortController();
  try{
   const query=sb.from('exstra_avatar_frames_public_v262').select('nick,frame_id').in('nick',batch);
   const {data,error}=await Promise.race([query.abortSignal?.(controller.signal)||query,new Promise((_,reject)=>{timeout=setTimeout(()=>{controller.abort();reject(Error('timeout'));},6000);})]);
   if(error){missingUntil=Date.now()+(/PGRST205|42P01/.test(error.code||'')?900000:20000);pending.clear();return;}
   if(data?.length)await catalog();
   const rows=new Map((data||[]).map(row=>[nickOf(row.nick),row.frame_id]));
   batch.forEach((nick,i)=>{if((generations.get(nick)||0)===revision[i])record(nick,rows.get(nick));});
  }catch(_){missingUntil=Date.now()+20000;pending.clear();}
  finally{clearTimeout(timeout);lookupBusy=false;if(pending.size&&!flushTimer)flushTimer=setTimeout(flush,80);}
 }
 function refresh(node){
  const nick=nickOf(node.matches('.message-avatar-v189')?node.dataset.sender:node.querySelector(':scope > '+markerSelector)?.dataset.frameOwnerV262);
  let slot=slots.get(node);if(!slot){slot={};slots.set(node,slot);}
  if(!nick){unlink(node,slot.nick);slot.nick='';clear(node,slot);return;}
  if(slot.nick!==nick||!targets.has(node)){
   unlink(node,slot.nick);clear(node,slot);slot.nick=nick;
   if(!byNick.has(nick))byNick.set(nick,new Set());byNick.get(nick).add(node);
  }
  slot.assignedMode=node.id==='view-profile-avatar'?'profile':'compact';
  if(!targets.has(node)){targets.add(node);if(observer)observer.observe(node);else slot.visible=true;}
  if(slot.visible){const entry=equipped.get(nick);if(entry)draw(node,entry.id,slot.assignedMode);schedule(nick);}
 }
 const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){const slot=slots.get(target);if(!slot)continue;slot.visible=isIntersecting;if(isIntersecting)refresh(target);}
 },{rootMargin:'48px'}):null;
 const scan=new Set();
 function paintSoon(){if(!paintFrame)paintFrame=requestAnimationFrame(()=>{paintFrame=0;prune();for(const el of scan)if(el.isConnected)refresh(el);scan.clear();});}
 function enqueue(node){
  if(node?.nodeType!==1||!node.isConnected)return;
  if(node.matches(avatarSelector))scan.add(node);
  if(node.matches(markerSelector)&&node.parentElement?.matches(avatarSelector))scan.add(node.parentElement);
  if(node.nodeName!=='IMG'&&!node.matches('.avatar-frame-v262'))for(const child of node.querySelectorAll?.(avatarSelector)||[])scan.add(child);
 }
 const original=window.avatarMarkup;
 if(typeof original==='function')window.avatarMarkup=function(user){
  const markup=original.apply(this,arguments),nick=nickOf(user?.nick);
  return nick&&typeof markup==='string'?markup+'<span class="frame-identity-v262" hidden data-frame-owner-v262="'+nick+'"></span>':markup;
 };
 const changes=new MutationObserver(records=>{
  for(const change of records){
   if(change.target.matches?.(avatarSelector)&&(change.type==='attributes'||Array.from(change.addedNodes).some(node=>!node.classList?.contains('avatar-frame-v262'))||Array.from(change.removedNodes).some(node=>node.matches?.(markerSelector))))enqueue(change.target);
   else if(change.type==='attributes')enqueue(change.target);
   for(const node of change.addedNodes)enqueue(node);
  }
  paintSoon();
 });
 for(const id of ['view-profile-avatar','chat-av','contacts-list','messages']){
  const root=document.getElementById(id);if(!root)continue;
  changes.observe(root,id==='messages'?{childList:true,subtree:true,attributeFilter:['data-sender']}:{childList:true,subtree:true});enqueue(root);
 }
 paintSoon();
 let nativeHidden=false;
 function motion(){document.body.toggleAttribute('data-frame-effects-paused-v262',nativeHidden||document.hidden||!document.hasFocus());}
 document.addEventListener('visibilitychange',motion);addEventListener('blur',motion);addEventListener('focus',motion);
 function resumeLookups(){if(document.hidden)return;for(const node of targets){const slot=slots.get(node);if(slot?.visible)schedule(slot.nick);}}
 document.addEventListener('visibilitychange',resumeLookups);addEventListener('online',resumeLookups);addEventListener('focus',resumeLookups);
 addEventListener('telechat-native-visibility',event=>{nativeHidden=event.detail?.background===true;motion();});motion();
 window.exstraAvatarFramesV262=Object.freeze({catalog,rarities,draw,put,url});
})();
