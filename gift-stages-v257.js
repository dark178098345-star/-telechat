/* UI adapter: pointer rotation, one-shot fallback animation and launch flight. */
(()=>{
 'use strict';
 const engine=window.exstraGiftWebGLV257;if(!engine)return;
 const lite=['https://cdn.jsdelivr.net/npm/lottie-web@5.13.0/build/player/lottie_light.min.js','sha384-Gr3FGWSrOz4fzm9bvrWwhuQH87JMUCLlOTaHhpddbnlHHWCZPxMeQ3KUPsomzIii'];
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),views=new Set(),modes=['auto','3d','2d'];
 const icon='<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><circle cx="50" cy="50" r="32" fill="#9c661f"/><circle cx="49" cy="47" r="31" fill="#dd9e41" stroke="#ffd67f" stroke-width="3"/><circle cx="49" cy="47" r="24" stroke="#fee39a" stroke-opacity=".65"/><path d="M54 31c-14 1-22 11-20 21 3 14 18 19 29 10-16-1-24-16-9-31Z" fill="#fff0b7"/></svg>';
 const fullMotion=()=>!reduce.matches&&!['off','lite'].includes(document.body.dataset.uiMotionV184);
 const canMove=()=>fullMotion()&&!document.hidden&&document.hasFocus();
 const owner=()=>window.exstraWalletV197?.owner()||'guest';
 const storage=()=> 'exstrachat.gift-quality.v257.'+owner();
 let mode='auto',lottieLoad,flightId=0,flying=null,active2d=null;
 function loadMode(){try{mode=localStorage.getItem(storage())||'auto';}catch(_){mode='auto';}if(!modes.includes(mode))mode='auto';}
 function set(value){if(!modes.includes(value))return;mode=value;try{localStorage.setItem(storage(),value);}catch(_){}sync();}
 loadMode();
 const lottie=()=>window.lottie?.loadAnimation?Promise.resolve():lottieLoad??=engine.cdn(lite,()=>!!window.lottie?.loadAnimation).catch(()=>{});
 function data(id){
  // A small procedural SVG composition drawn over (not replacing) the detailed still.
  const colors=id==='nova_heart'?[1,.49,.65,1]:id==='coin'||id==='orbit_crown'?[1,.82,.39,1]:[.88,.73,1,1];
  const prop=k=>({a:0,k}),ease={i:{x:.38,y:1},o:{x:.34,y:0}};
  const scale={a:1,k:[{t:0,s:[10,10,100],e:[112,112,100],...ease},{t:26,s:[112,112,100],e:[157,157,100],...ease},{t:56,s:[157,157,100]}]};
  const opacity={a:1,k:[{t:0,s:[0],e:[88],...ease},{t:10,s:[88],e:[5],...ease},{t:54,s:[5],e:[0],...ease},{t:56,s:[0]}]};
  const dots=Array.from({length:6},(_,i)=>{const a=i*Math.PI/3;return {ty:'el',d:1,p:prop([Math.cos(a)*29,Math.sin(a)*29]),s:prop([4+(i%3)*2,4+(i%3)*2]),nm:'Spark'};});
  return {v:'5.9.0',fr:30,ip:0,op:57,w:120,h:120,nm:'ExstraChat gift light',assets:[],layers:[{ddd:0,ind:1,ty:4,nm:'Gift light',sr:1,ks:{o:opacity,r:prop(0),p:prop([60,60,0]),a:prop([0,0,0]),s:scale},ao:0,shapes:[...dots,{ty:'fl',c:prop(colors),o:prop(100),r:1,nm:'Light'}],ip:0,op:57,st:0,bm:0}]};
 }
 function cleanFlight(){
  if(flightId)cancelAnimationFrame(flightId);flightId=0;
  if(flying){flying.remove();flying=null;}
 }
 function flight(id,origin){
  if(!canMove())return;
  cleanFlight();
  const node=flying=document.createElement('span');node.className='gift-flight-v257';node.setAttribute('aria-hidden','true');
  node.innerHTML=window.exstraGiftArtV198?.view?.(id)||icon;document.body.append(node);
  if(node.showPopover){node.setAttribute('popover','manual');try{node.showPopover();}catch(_){node.removeAttribute('popover');}}
  const box=document.getElementById('messages'),r=box?.getBoundingClientRect();
  const fromX=Number.isFinite(origin?.x)?origin.x:innerWidth*.5,fromY=Number.isFinite(origin?.y)?origin.y:innerHeight*.7;
  const toX=r?.width>0?r.right-Math.min(105,r.width/2):innerWidth*.78,toY=r?.height>0?r.bottom-45:innerHeight*.25;
  const started=performance.now();
  function draw(now){
   if(!canMove()){cleanFlight();return;}
   const p=Math.min(1,(now-started)/610),t=1-(1-p)**2,x=fromX+(toX-fromX)*t,y=fromY+(toY-fromY)*t-126*Math.sin(t*Math.PI);
   node.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%) rotate('+240*t+'deg) scale('+(1-.42*t)+')';
   node.style.opacity=String(Math.min(1,(1-p)*5));
   if(p<1)flightId=requestAnimationFrame(draw);else cleanFlight();
  }
  flightId=requestAnimationFrame(draw);
 }
 function mount(host,id,options={}){
  if(!host||!engine.has(id,options.studio===true))return null;
  let live=null,overlay=null,player=null,animation=null,removed=false,epoch=0,drag=null,visible=typeof IntersectionObserver!=='function',playWhenVisible=!!options.burst,failed3d=false;
  const fallbackImg=host.querySelector('.gift-fallback-v257');
  function stop2d(){epoch++;if(active2d===stop2d)active2d=null;animation?.cancel();animation=null;player?.destroy();player=null;overlay?.remove();overlay=null;}
  function fallback(){
   if(removed||!visible||!canMove())return;
   playWhenVisible=false;active2d?.();stop2d();active2d=stop2d;
   const frames=id==='coin'?[{transform:'translateY(-17%) rotate(-12deg)',opacity:.2},{transform:'translateY(4%) rotate(6deg)',opacity:1,offset:.56},{transform:'none',opacity:1}]:
    [{transform:'scale(.87)',opacity:.62},{transform:'scale(1.055)',opacity:1,offset:.36},{transform:'scale(1)',opacity:1}];
   animation=fallbackImg?.animate(frames,{duration:680,easing:'ease-out'});
   const request=epoch;
   lottie().then(()=>{
    if(removed||request!==epoch||!visible||!canMove()||!window.lottie?.loadAnimation)return;
    overlay=document.createElement('span');overlay.className='gift-lottie-v257';overlay.setAttribute('aria-hidden','true');host.append(overlay);
    try{
     player=window.lottie.loadAnimation({container:overlay,renderer:'svg',loop:false,autoplay:true,animationData:data(id),rendererSettings:{runExpressions:false}});
     player.addEventListener('complete',stop2d);player.addEventListener('data_failed',stop2d);
    }catch(_){stop2d();}
   });
  }
  function refresh(){
   if(removed)return;
   live?.release();live=null;stop2d();failed3d=false;
   if(mode==='2d'||mode==='auto'&&navigator.connection?.saveData){if(options.burst)fallback();return;}
   live=engine.mount(host,id,{...options,ready:()=>{stop2d();options.preview?.();},fallback:()=>{failed3d=true;if(playWhenVisible)fallback();}});
  }
  const io=typeof IntersectionObserver==='function'?new IntersectionObserver(([entry])=>{visible=!!entry?.isIntersecting;if(!visible)stop2d();else if(playWhenVisible&&(failed3d||mode==='2d'||mode==='auto'&&navigator.connection?.saveData))fallback();}):null;
  io?.observe(host);
  const guard=()=>{if(!canMove())stop2d();};
  const events=new AbortController(),opts={signal:events.signal};
  if(options.drag){
   host.classList.add('gift-stage-interactive-v257');
   host.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')live?.hover(true);},opts);
   host.addEventListener('pointerleave',()=>live?.hover(false),opts);
   host.addEventListener('pointerdown',e=>{if(e.button!==0||(!live&&!host.classList.contains('gift-live-v257')))return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};host.setPointerCapture(e.pointerId);},opts);
   host.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId){live?.rotate((e.clientX-drag.x)*.014,(drag.y-e.clientY)*.009);drag.x=e.clientX;drag.y=e.clientY;}},opts);
   for(const name of ['pointerup','pointercancel','lostpointercapture'])host.addEventListener(name,()=>{drag=null;},opts);
  }
  const view={refresh,guard,release(){if(removed)return;removed=true;views.delete(view);events.abort();io?.disconnect();stop2d();live?.release();host.classList.remove('gift-stage-interactive-v257');},
   live:()=>host.classList.contains('gift-live-v257'),rotate:(...args)=>live?.rotate(...args),burst:()=>{if(host.classList.contains('gift-live-v257'))live?.burst();else fallback();}};
  views.add(view);refresh();return view;
 }
 let select;
 function sync(){
  if(select)select.value=mode;
  for(const v of views)v.refresh();
 }
 function setting(){
  const panel=document.querySelector('[data-settings-screen=effects] .settings-controls-v226')||document.getElementById('settings-home-v160');if(select||!panel)return;
  const label=document.createElement('label');label.className='gift-quality-v257';const title=document.createElement('span');title.textContent='Качество подарков';
  select=document.createElement('select');select.setAttribute('aria-label',title.textContent);
  for(const [value,text] of [['auto','Авто'],['3d','3D'],['2d','2D']]){const option=document.createElement('option');option.value=value;option.textContent=text;select.append(option);}
  select.value=mode;select.onchange=()=>set(select.value);label.append(title,select);panel.append(label);
 }
 function guard(){for(const view of views)view.guard();if(!canMove())cleanFlight();}
 setting();
 for(const name of ['exstra-motion-policy-v184','blur','telechat-native-visibility'])addEventListener(name,guard);
 document.addEventListener('visibilitychange',guard);reduce.addEventListener('change',guard);
 addEventListener('telechat-account-ready-v175',()=>{for(const view of [...views])view.release();loadMode();if(select)select.value=mode;cleanFlight();});
 window.exstraGiftStagesV257=Object.freeze({mount,flight,coinIcon:icon,set,quality:()=>mode});
})();
