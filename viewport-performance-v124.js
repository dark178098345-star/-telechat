/* Suspend decorative avatar video outside the viewport; never touch music/calls. */
(() => {
  'use strict';
  if(!window.IntersectionObserver)return;
  const selector='video.avatar-video,.av video,.room-avatar video,#view-profile-avatar video,video.profile-banner-video[data-profile-src]';
  const tracked=new Map();let nativeHidden=false;
  // Only defer newcomers in the scroller that is moving. Keep the current
  // frames on screen; a profile opened mid-scroll never waits for this queue.
  const queues=new Map(),warm=new Set();
  const iphone=document.documentElement.classList.contains('iphone-webkit');
  const warmLimit=iphone?4:16;
  function release(video){
    warm.delete(video);
    video.removeAttribute('src');
    video.load();
  }
  for(const root of document.querySelectorAll('#contacts-list,#messages')){
    const queue={pending:new Set(),timer:0,lastScroll:-Infinity};
    queues.set(root,queue);
    root.addEventListener('scroll',()=>{queue.lastScroll=performance.now();},{passive:true});
  }
  function flush(queue){
    queue.timer=0;
    if(!queue.pending.size)return;
    const delay=95-(performance.now()-queue.lastScroll);
    if(delay>0){queue.timer=setTimeout(flush,Math.ceil(delay),queue);return;}
    for(const video of queue.pending){
      const state=tracked.get(video);
      if(state)sync(video,state);
    }
    queue.pending.clear();
  }
  function park(video,state){
    state.queue?.pending.delete(video);
    if(!video.paused)video.pause();
    if(!state.queue||!video.dataset.profileSrc||!video.hasAttribute('src'))return;
    if(iphone&&state.inside&&document.hidden)return; // Keep the last visible frame on return.
    // Retain a short back-scroll buffer, not a decoder for every past row.
    warm.add(video);
    if(warm.size>warmLimit)release(warm.values().next().value);
  }
  try{nativeHidden=window.TelechatAndroid?.isInBackground?.()===true;}catch(_){}
  function visible(video,state){return state.inside&&!document.hidden&&!nativeHidden&&video.isConnected;}
  function sync(video,state){
    if(!visible(video,state)){park(video,state);return;}
    warm.delete(video);
    const queue=state.queue;
    if(queue&&video.paused&&performance.now()-queue.lastScroll<95){
      queue.pending.add(video);
      if(!queue.timer)flush(queue);
      return;
    }
    if(video.dataset.profileSrc&&!video.hasAttribute('src')){
      video.muted=true;
      video.src=video.dataset.profileSrc;
    }
    if(state.resume&&video.paused)video.play().catch(()=>{});
  }
  // Threshold zero also fires at a touching edge, then misses actual entry.
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const state=tracked.get(entry.target);
      if(!state)continue;
      const inside=entry.isIntersecting&&entry.intersectionRatio>=0.01;
      if(state.inside===inside)continue;
      state.inside=inside;
      sync(entry.target,state);
    }
  },{threshold:0.01});
  function add(video){
    if(tracked.has(video)||video.controls)return;
    const queue=queues.get(video.closest('#contacts-list,#messages'));
    const state={inside:false,queue,resume:!!video.dataset.profileSrc||video.autoplay||!video.paused};tracked.set(video,state);
    state.onPlay=()=>{if(!visible(video,state))video.pause();else state.resume=true;};
    video.addEventListener('play',state.onPlay);sync(video,state);observer.observe(video);
  }
  function scan(node){
    if(node.nodeType!==1&&node!==document)return;
    if(node.tagName==='VIDEO'&&node.matches(selector))add(node);
    if(node.childElementCount)node.querySelectorAll(selector).forEach(add);
  }
  function detach(video){
    const state=tracked.get(video);
    if(!state||video.isConnected)return;
    observer.unobserve(video);video.removeEventListener('play',state.onPlay);
    state.queue?.pending.delete(video);warm.delete(video);video.pause();tracked.delete(video);
  }
  scan(document);
  new MutationObserver(records=>{
    const added=new Set();
    for(const record of records){
      for(const node of record.addedNodes)if(node.nodeType===1&&(node.childElementCount||node.tagName==='VIDEO'))added.add(node);
      if(tracked.size)for(const node of record.removedNodes){
        if(node.nodeType!==1)continue;
        if(node.tagName==='VIDEO')detach(node);
        else if(node.childElementCount)node.querySelectorAll('video').forEach(detach);
      }
    }
    for(const node of added){
      if(!node.isConnected)continue;
      let parent=node.parentElement;while(parent&&!added.has(parent))parent=parent.parentElement;
      if(!parent)scan(node);
    }
  }).observe(document.body,{childList:true,subtree:true});
  const syncAll=()=>{for(const [video,state] of tracked)sync(video,state);};
  document.addEventListener('visibilitychange',()=>{
    syncAll();
    if(iphone&&document.hidden)for(const video of warm)release(video);
  },{passive:true});
  window.addEventListener('telechat-native-visibility',event=>{nativeHidden=event.detail?.background===true;syncAll();});
  window.telechatViewportV124={deferMedia:true,refresh:syncAll,info:()=>({tracked:tracked.size,visible:[...tracked].filter(([video,state])=>visible(video,state)).length})};
})();
