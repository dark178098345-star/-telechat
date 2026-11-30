/* Feature events, not a tree observer: cached history and acknowledgements stay still. */
(()=>{
 'use strict';
 const motion=window.exstraMotionV184;if(!motion)return;
 const seen=new WeakSet(),rowsSeen=new WeakSet(),counts=new Map();let batch=[],frame=0,effect=null,openRevision=0;
 const account=()=>typeof me==='undefined'?'':me?.nick;
 function stopEffect(){if(!effect)return;const {root,animations}=effect;effect=null;for(const a of animations)a.cancel();root.remove();}
 function reset(){cancelAnimationFrame(frame);frame=0;batch=[];stopEffect();}
 function full(){return motion.enabled()&&motion.policy()==='full';}
 function point(node,event){
  if(!full()||!node?.isConnected)return null;
  if(event?.detail&&Number.isFinite(event.clientX)&&Number.isFinite(event.clientY))return {x:event.clientX,y:event.clientY};
  const b=node.getBoundingClientRect();return b.width&&b.height?{x:b.left+b.width/2,y:b.top+b.height/2}:null;
 }
 function fx(host,local=false){
  if(!full()||!host)return null;
  stopEffect();const root=document.createElement('div');root.className='exstra-fx-v244'+(local?' exstra-fx-local-v244':'');root.setAttribute('aria-hidden','true');
  host.append(root);const run={root,animations:[]};effect=run;return run;
 }
 function draw(run,content,size,x,y,frames,duration,delay=0){
  const bit=document.createElement('span');bit.className='exstra-fx-bit-v244';bit.style.setProperty('--fx-size',size+'px');bit.style.left=x+'px';bit.style.top=y+'px';
  if(content instanceof Node)bit.append(content);else bit.classList.add(content);
  run.root.append(bit);const a=bit.animate(frames,{duration,delay,fill:'both',easing:motion.curves.out});run.animations.push(a);
 }
 function burst(run,x,y,count=6,delay=0){
  for(let i=0;i<count;i++){
   const a=i*2*Math.PI/count,r=14+i*3,dx=Math.cos(a)*r,dy=Math.sin(a)*r;
   draw(run,'exstra-fx-spark-v244',4+i%3,x,y,[{opacity:0,transform:'scale(.2)'},{opacity:1,transform:'scale(1.2)',offset:.22},{opacity:0,transform:`translate(${dx}px,${dy}px) rotate(${50+i*16}deg) scale(.45)`}],250,delay+i*7);
  }
 }
 function finish(run){Promise.allSettled(run.animations.map(a=>a.finished)).then(()=>{if(effect===run)stopEffect();});}
 function reaction(target,origin){
  const end=point(target),art=target?.querySelector('.reaction-icon-v126');if(!end||!art||!origin)return;
  if(end.x<0||end.x>innerWidth||end.y<0||end.y>innerHeight)return;
  const run=fx(document.body);if(!run)return;
  const dx=origin.x-end.x,dy=origin.y-end.y;
  draw(run,art.cloneNode(true),24,end.x,end.y,[{opacity:.45,transform:`translate(${dx}px,${dy}px) scale(.55)`},{opacity:1,transform:`translate(${dx*.3}px,${dy*.32-15}px) scale(1.45)`,offset:.67},{opacity:0,transform:'scale(.8)'}],400);
  burst(run,end.x,end.y,5,245);finish(run);
 }
 function gift(id,recipient,origin,host){
  if(!origin||!full())return;
  const artwork=window.exstraGiftArtV198?.view?.(id,0,false);if(!artwork)return;
  const chat=typeof currentChat!=='undefined'&&currentChat===recipient?document.getElementById('messages'):null;
  const h=host?.open?host:null;
  const dest=chat&&!h&&chat.getClientRects().length?chat: h?.querySelector('[data-wallet-status]');
  if(!dest)return;
  const b=dest.getBoundingClientRect(),end={x:b.left+b.width/2,y:chat===dest?b.bottom-50:b.top+b.height/2};
  if(!b.width||end.y<0||end.y>innerHeight)return;
  const run=fx(h||document.body);if(!run)return;
  if(h)h.addEventListener('close',()=>{if(effect===run)stopEffect();},{once:true});
  const art=document.createElement('span');art.innerHTML=artwork;
  const dx=origin.x-end.x,dy=origin.y-end.y;
  draw(run,art,82,end.x,end.y,[{opacity:.4,transform:`translate(${dx}px,${dy}px) rotate(-35deg) scale(.35)`},{opacity:1,transform:`translate(${dx*.35}px,${dy*.32-44}px) rotate(23deg) scale(1.08)`,offset:.6},{opacity:0,transform:'rotate(6deg) scale(.55)'}],630);
  burst(run,end.x,end.y,7,420);finish(run);
 }
 function giftOpen(stage){
  if(!stage?.isConnected)return;
  const run=fx(stage,true);if(!run)return;
  draw(run,'exstra-fx-glow-v244',88,stage.clientWidth/2,stage.clientHeight*.45,[{opacity:0,transform:'scale(.35)'},{opacity:.5,transform:'scale(1)',offset:.36},{opacity:0,transform:'scale(1.8)'}],400);
  burst(run,stage.clientWidth/2,stage.clientHeight*.45,8,60);finish(run);
 }
 function cleared(){
  if(!full())return;
  const box=document.getElementById('messages'),bounds=box?.getBoundingClientRect();if(!bounds?.height)return;
  const points=[];
  for(let row=box.lastElementChild,scanned=0;row&&scanned<8&&points.length<3;row=row.previousElementSibling,scanned++){
   const r=row.querySelector('.msg-bubble')?.getBoundingClientRect();
   if(r?.width&&r.bottom>bounds.top&&r.top<bounds.bottom)points.push(r);
  }
  const run=points.length&&fx(document.body);if(!run)return;
  for(const r of points){
   draw(run,'exstra-fx-cleared-v244',Math.min(r.width,180),r.left+Math.min(r.width,180)/2,r.top+Math.min(r.height,40)/2,[{opacity:.8,transform:'none'},{opacity:0,transform:'scale(.72,.45)'}],150);
  }
  finish(run);
 }
 function visibleRows(list){
  const bounds=list.getBoundingClientRect(),result=[];if(!bounds.height)return result;
  // Contact lists have bounded windows; use hit testing at the viewport edge to skip offscreen rows.
  const hit=document.elementFromPoint(bounds.left+Math.min(24,bounds.width/2),Math.max(0,bounds.top+5));
  const from=hit?.closest('.contact,.list-section-title');
  let row=from?.parentElement===list?from:list.firstElementChild;
  for(let visited=0;row&&visited<14&&result.length<5;row=row.nextElementSibling,visited++){
   if(!row.matches('.contact[data-chat-key]')||row.hidden)continue;
   const rect=row.getBoundingClientRect();if(rect.top>=bounds.bottom)break;
   if(rect.bottom>bounds.top&&rect.height)result.push([row,rect.top]);
  }
  return result;
 }
 function beforeList(list){return full()?{rows:new Map(visibleRows(list)),top:list.scrollTop}:null;}
 function afterList(list,before){
  if(!before||!full())return;
  requestAnimationFrame(()=>{
   if(!list.isConnected||!full()||Math.abs(list.scrollTop-before.top)>4)return;
   const next=visibleRows(list);
   next.forEach(([row,top],i)=>{
    const previous=before.rows.get(row),newlyVisible=!rowsSeen.has(row);
    rowsSeen.add(row);
    const dy=previous===undefined?0:previous-top;
    if(Math.abs(dy)>2&&Math.abs(dy)<280)motion.play(row,[{transform:`translateY(${dy}px)`},{transform:'none'}],250,{opacityOnly:false});
    else if(previous===undefined&&newlyVisible)motion.play(row,[{opacity:.56,transform:'translateY(5px)'},{opacity:1,transform:'none'}],150,{delay:i*24,opacityOnly:false});
   });
  });
 }
 function badge(key,node,label){
  const old=counts.get(key);if(old===label)return;
  counts.delete(key);counts.set(key,label);if(counts.size>160)counts.delete(counts.keys().next().value);
  if(!full()||!old)return;
  motion.play(node,[{transform:'scale(.87)'},{transform:'scale(1.14)',offset:.55},{transform:'none'}],250,{opacityOnly:false});
 }
 async function chatEntered(revision){
  requestAnimationFrame(()=>{
   if(revision!==openRevision||!motion.enabled()||!window.conversationKey?.())return;
   const header=document.querySelector('#active-chat>.chat-header'),box=document.getElementById('messages');
   if(!box||!box.getClientRects().length)return;
   motion.play(header,[{opacity:.74,transform:'translateX(7px)'},{opacity:1,transform:'none'}],250);
   const bounds=box.getBoundingClientRect(),rows=[];
   for(let row=box.lastElementChild;row&&rows.length<2;row=row.previousElementSibling){
    if(!row.classList.contains('msg'))continue;const b=row.getBoundingClientRect();
    if(b.bottom<=bounds.top)break;if(b.top<bounds.bottom&&b.height)rows.unshift(row);
   }
   for(const [i,row] of rows.entries())motion.play(row,[{opacity:.66,transform:'translateX(9px)'},{opacity:1,transform:'none'}],250,{delay:25+i*35});
  });
 }
 for(const name of ['openChat','openRoom']){
  const previous=window[name];if(typeof previous!=='function')continue;
  window[name]=async function(...args){const rev=++openRevision;const result=await previous.apply(this,args);if(motion.enabled())chatEntered(rev);return result;};
 }
 const back=window.goBack;
 if(typeof back==='function')window.goBack=function(...args){openRevision++;return back.apply(this,args);};
 window.addEventListener('exstra-message-arrival-v244',e=>{
  const d=e.detail,node=d?.element;if(!motion.enabled()||!node||seen.has(node))return;
  seen.add(node);batch.push(d);if(batch.length>3)batch.shift();
  if(!frame)frame=requestAnimationFrame(()=>{
   const rows=batch;batch=[];frame=0;
   rows.forEach(({element,key,owner},i)=>{
    if(key!==window.conversationKey?.()||owner!==account())return;
    motion.play(element.querySelector('.msg-bubble'),[
     {opacity:.35,transform:'translateY(10px) scale(.97)'},{opacity:.96,transform:'translateY(-1px) scale(1.01)',offset:.76},{opacity:1,transform:'none'}
    ],motion.duration.normal,{delay:i*35,easing:motion.curves.spring});
   });
  });
 });
 window.addEventListener('telechat-account-ready-v175',()=>{openRevision++;counts.clear();reset();});
 window.addEventListener('exstra-motion-policy-v184',reset);
 window.addEventListener('pagehide',reset);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();});
 window.addEventListener('telechat-native-visibility',e=>{if(e.detail?.background)reset();});
 document.getElementById('messages')?.addEventListener('scroll',()=>{if(effect?.root.parentElement===document.body)stopEffect();},{passive:true});
 window.exstraMotionEventsV244=Object.freeze({point,reaction,gift,giftOpen,beforeList,afterList,badge,cleared});
})();
