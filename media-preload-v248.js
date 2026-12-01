/* Find a small recent media window in existing chats. One background download at a time. */
(()=>{
 'use strict';
 const files=()=>window.telechatAttachmentsV141,auto=()=>window.exstraAutoMediaV179;
 const cache=window.exstraMediaCacheV248,policy=window.exstraMediaPolicyV179;
 if(!cache||!policy||!files()||!auto())return;
 const net=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
 const sessionLimit=48*1048576,lookback=30*86400000,scanAge=15*60000;
 const queue=new Map(),scanned=new Map(),closed=new Set();
 let account='',timer=0,running=false,queryController=null,nativeHidden=false,storageUnavailable=false,total=0,notBefore=0;
 const self=()=>typeof me!=='undefined'?me?.nick||'':'';
 const screen=()=>document.getElementById('chat-screen')?.classList.contains('active');
 const phone=()=>document.body.classList.contains('telechat-phone-v159')||document.body.classList.contains('telechat-mobile-v100')||matchMedia('(pointer:coarse)').matches&&innerWidth<=820;
 function mayRun(){
  if(!self()||!screen()||document.hidden||nativeHidden||storageUnavailable||total>=sessionLimit||typeof TransformStream!=='function')return false;
  const {prefs,network}=auto().getState();
  return policy.backgroundAllowed(prefs,network,net,phone());
 }
 function stop(){clearTimeout(timer);timer=0;queryController?.abort();files().abortBackgroundReads();}
 function reset(){
  stop();account=self();total=0;queue.clear();scanned.clear();closed.clear();
  notBefore=performance.now()+6000;
  schedule();
 }
 function schedule(delay=0){
  if(account!==self()){reset();return;}
  if(timer||running||!account)return;
  timer=setTimeout(()=>{timer=0;void run();},Math.max(delay,notBefore-performance.now(),0));
 }
 const keys=()=>[...new Set(window.exstraMediaChatsV248?.()||[])].slice(0,180);
 function descriptors(message){
  if(!message||message.deleted||typeof message.text!=='string'||message.text.length>28000)return [];
  const media=window.unpackMedia?.(message.text);
  if(media?.kind==='album')return window.exstraPhotoAlbumV183?.parse(media.data)||[];
  if(media?.kind==='file'){const d=files().descriptor(media.data);return d?[d]:[];}
  return [];
 }
 function enqueue(file,chat,prefer=false){
  if(!cache.supported(file)||file.size>(cache.photo(file)?3:6)*1048576||closed.has(file.id)||queue.has(file.id)||queue.size>=70)return;
  queue.set(file.id,{file,chat,prefer});
 }
 function offer(message){
  if(account!==self()){reset();return;}
  if(!account||!mayRun()||!keys().includes(message?.chat_key))return;
  for(const file of descriptors(message))enqueue(file,message.chat_key,true);
  if(queue.size)schedule(400);
 }
 async function find(chats,owner){
  const c=new AbortController();queryController=c;let timedOut=false;const until=setTimeout(()=>{timedOut=true;c.abort();},8500);
  try{
   const grouped=new Map(chats.map(chat=>[chat,[]]));
   for(const kind of ['file','album']){
    if(c.signal.aborted||self()!==owner||!mayRun())return false;
    let query=sb.from('messages').select('chat_key,text,ts').in('chat_key',chats).eq('deleted',false)
      .gte('ts',Date.now()-lookback).like('text',MEDIA_PREFIX+'{"kind":"'+kind+'"%')
      .order('ts',{ascending:false}).limit(kind==='file'?28:12);
    if(typeof query.abortSignal==='function')query=query.abortSignal(c.signal);
    const result=await query;
    if(c.signal.aborted||self()!==owner||!mayRun())return false;
    if(result.error)throw result.error;
    for(const message of result.data||[])grouped.get(message.chat_key)?.push(message);
   }
   const allowed=new Set(keys());
   const perChat=chats.filter(chat=>allowed.has(chat)).map(chat=>{
    const items=[],seen=new Set();let photos=0,videos=0;
    for(const message of grouped.get(chat).sort((a,b)=>Number(b.ts)-Number(a.ts))){
     for(const file of descriptors(message)){
      if(seen.has(file.id))continue;
      if(cache.photo(file)&&file.size<=3*1048576&&photos<4){photos++;items.push({file,chat});seen.add(file.id);}
      else if(cache.video(file)&&file.size<=6*1048576&&videos<1){videos++;items.push({file,chat});seen.add(file.id);}
     }
     if(photos>=4&&videos>=1)break;
    }
    return items;
   });
   for(let i=0;i<5;i++)for(const group of perChat)if(group[i])enqueue(group[i].file,group[i].chat);
   for(const chat of chats)scanned.set(chat,Date.now());
   return true;
  }catch(_){
   if(!c.signal.aborted&&self()===owner)for(const chat of chats)scanned.set(chat,Date.now()-(scanAge-120000));
   return false;
  }finally{
   if(timedOut&&self()===owner)for(const chat of chats)scanned.set(chat,Date.now()-(scanAge-120000));
   clearTimeout(until);if(queryController===c)queryController=null;
  }
 }
 async function transfer(owner){
  const active=window.conversationKey?.(),item=[...queue.values()].find(item=>item.chat===active)||
    [...queue.values()].find(item=>item.prefer)||queue.values().next().value;
  if(!item)return;
  const {file,chat}=item;
  if(!keys().includes(chat)||closed.has(file.id)){queue.delete(file.id);return;}
  if(total+file.size>sessionLimit){queue.delete(file.id);return;}
  const previous=await files().diskFile(file);
  if(owner!==self()||!mayRun())return;
  if(!previous&&files().foregroundBusy())return;
  try{
   if(!previous){total+=file.size;await files().loadFile(file,{automatic:true,background:true});}
   if(owner!==self())return;
   window.dispatchEvent(new CustomEvent('exstra-media-cached-v248',{detail:{id:file.id}}));
  }catch(error){
   if(owner!==self())return;
   if(error?.name==='AbortError'){if(mayRun())queue.delete(file.id);return;}
  }
  closed.add(file.id);if(closed.size>480)closed.delete(closed.values().next().value);
  queue.delete(file.id);
 }
 async function run(){
  if(running||!mayRun())return;
  if(performance.now()<notBefore||files().foregroundBusy()){schedule(1400);return;}
  const owner=account;
  running=true;
  try{
   if(!await cache.available()){storageUnavailable=true;return;}
   if(owner!==self()||!mayRun())return;
   const job=async()=>{
    if(queue.size)await transfer(owner);
    else{
     const active=window.conversationKey?.(),available=keys().filter(chat=>Date.now()-(scanned.get(chat)||0)>=scanAge);
     if(available.length){available.sort((a,b)=>Number(b===active)-Number(a===active));await find(available.slice(0,4),owner);}
    }
   };
   if(navigator.locks?.request)await navigator.locks.request('exstrachat-media-background-v248',{ifAvailable:true},lock=>lock?job():undefined);
   else await job();
  }catch(_){/* Background fetches are intentionally silent. */}
  finally{
   running=false;
   if(owner!==self())schedule();
   else if(mayRun()&&(queue.size||keys().some(chat=>Date.now()-(scanned.get(chat)||0)>=scanAge)))schedule(1800);
  }
 }
 function changed(){if(!mayRun())stop();else schedule(500);}
 window.addEventListener('telechat-account-ready-v175',reset);
 window.addEventListener('telechat-media-policy-v248',changed);
 window.addEventListener('telechat-native-visibility',event=>{nativeHidden=!!event.detail?.background;changed();});
 window.addEventListener('online',changed);window.addEventListener('offline',stop);
 window.addEventListener('pagehide',stop);
 document.addEventListener('visibilitychange',changed);
 document.getElementById('msg-input')?.addEventListener('input',()=>{notBefore=Math.max(notBefore,performance.now()+1700);},{passive:true});
 window.exstraMediaPreloadV248=Object.freeze({schedule,offer,info:()=>({queued:queue.size,scanned:scanned.size,bytes:total,running})});
 reset();
})();
