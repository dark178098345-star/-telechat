/* One lazy renderer, one movable canvas, at most one live scene. */
(()=>{
 'use strict';
 const script=['https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js','sha384-CI3ELBVUz9XQO+97x6nwMDPosPR5XvsxW2ua7N1Xeygeh1IxtgqtCkGfQY9WWdHu'];
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),slots=new Set(),builders=new Map();
 const debug=new URLSearchParams(location.search).get('gift-debug')==='1'&&/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
 let lib,flight,renderer,canvas,current,session,frame=0,last=0,nativeHidden=false,lost=false,failed=false,lite=false,aa=false,serial=0,renderers=0,firstMs=null,warningAt=0,metrics,textureLoader;
 const focused=()=>!document.hidden&&!nativeHidden&&document.hasFocus();
 const moving=()=>!reduce.matches&&!['off','lite'].includes(document.body.dataset.uiMotionV184);
 const previews=new Map(),previewQueue=new Map(),textures=new Map(),managedTextures=new WeakSet();let previewTimer=0,memoryBefore=null,growth=0;
 function cdn([src,integrity],verify){
  return new Promise((resolve,reject)=>{
   const node=document.createElement('script');node.src=src;node.integrity=integrity;node.crossOrigin='anonymous';node.async=true;
   const timeout=setTimeout(()=>done(false),6500);
   function done(ok){clearTimeout(timeout);node.onload=node.onerror=null;if(!ok)node.remove();ok?resolve():reject(Error('Библиотека недоступна'));}
   node.onload=()=>done(!!verify());node.onerror=()=>done(false);document.head.append(node);
  });
 }
 function cancel(){if(frame)cancelAnimationFrame(frame);clearTimeout(previewTimer);previewTimer=0;frame=0;last=0;}
 function dispose(root){
  const geometries=new Set(),materials=new Set(),textures=new Set();
  root?.traverse(object=>{
   if(object.isInstancedMesh)object.dispose?.();
   if(object.geometry)geometries.add(object.geometry);
   for(const material of Array.isArray(object.material)?object.material:[object.material])if(material)materials.add(material);
  });
  for(const material of materials){
   for(const v of Object.values(material))if(v?.isTexture)textures.add(v);
   for(const u of Object.values(material.uniforms||{}))if(u?.value?.isTexture)textures.add(u.value);
   material.dispose();
  }
  for(const g of geometries)g.dispose();
  for(const t of textures)if(!managedTextures.has(t))t.dispose();
 }
 function releaseScene(s){
  s.effect?.dispose();s.model?.cleanup?.();dispose(s.scene);
  for(const item of s.owned){if(--item.refs===0){textures.delete(item.src);item.texture.dispose();}}
 }
 function getTexture(src,owned){
  if(typeof src!=='string'||!src.startsWith('data:image/png;base64,')||src.length>87000)throw Error('Gift texture must be a small procedural PNG');
  let item=textures.get(src);
  if(!item){
   const texture=textureLoader.load(src);item={src,texture,refs:0};textures.set(src,item);managedTextures.add(texture);
  }
  if(!owned.has(item)){owned.add(item);item.refs++;}
  return item.texture;
 }
 function free(){
  cancel();
  if(current){current.assetRequest?.abort();current.assetRequest=null;delete current.host.dataset.giftStudioV258;}
  if(session){
   releaseScene(session);renderer?.renderLists.dispose();session=null;
   if(debug&&renderer){
    const memory=renderer.info.memory,total=memory.geometries+memory.textures;
    growth=memoryBefore!==null&&total>memoryBefore?growth+1:0;memoryBefore=total;
    if(growth>=3){console.warn('[Exstra Gifts] Residual GPU memory increased after three scene changes',memory);growth=0;}
   }
  }
  current?.host.classList.remove('gift-live-v257');canvas?.remove();current=null;
 }
 function fallback(slot,reason){
  if(slot.reason===reason)return;
  slot.reason=reason;slot.options.fallback?.(reason);
 }
 async function ensure(){
  if(renderer||failed||lost||!focused())return;
  if(!flight)flight=(async()=>{
   try{
    if(!window.THREE||String(window.THREE.REVISION)!=='128')await cdn(script,()=>String(window.THREE?.REVISION)==='128');
    lib=window.THREE;
   }catch(_){failed=true;}
  })();
  await flight;if(renderer||failed||lost||!focused()||!current)return;
  try{
   canvas=document.createElement('canvas');canvas.className='gift-canvas-v257';canvas.setAttribute('aria-hidden','true');
   const options={alpha:true,antialias:(navigator.deviceMemory||8)>2&&(navigator.hardwareConcurrency||8)>2,powerPreference:'high-performance',failIfMajorPerformanceCaveat:true,stencil:false};
   // The driver negotiates antialiasing when the context is created. No probe canvas.
   const context=canvas.getContext('webgl2',options)||canvas.getContext('webgl',options);
   if(!context){failed=true;return;}
   canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;free();reconcile();});
   canvas.addEventListener('webglcontextrestored',()=>{lost=false;for(const slot of slots)slot.reason=null;reconcile();});
   renderer=new lib.WebGLRenderer({canvas,context,...options});renderers++;
   renderer.setClearColor(0x000000,0);renderer.outputEncoding=lib.sRGBEncoding;renderer.toneMapping=lib.ACESFilmicToneMapping;
   aa=context.getContextAttributes()?.antialias===true;
   renderer.shadowMap.enabled=false;
   const c=renderer.capabilities;
   lite=!c.isWebGL2||c.maxTextureSize<4096||c.precision!=='highp'||(navigator.deviceMemory||8)<=2||(navigator.hardwareConcurrency||8)<=2;
   textureLoader=new lib.TextureLoader(); // only used if a future procedural model needs a texture
  }catch(_){failed=true;}
 }
 function build(slot){
  const scene=new lib.Scene(),camera=new lib.PerspectiveCamera(35,1,.1,30);
  camera.position.set(0,.18,6.4);camera.lookAt(0,0,0);
  scene.add(new lib.AmbientLight(0xd9e5ff,lite?1.08:.76));
  const key=new lib.PointLight(0xfff4e6,2.2,18,.5);key.position.set(2,3,4);scene.add(key);
  const owned=new Set(),builder=builders.get(slot.id);
  const model=builder?.(lib,lite,src=>getTexture(src,owned));
  if(model)scene.add(model.root);
  return {scene,camera,model,owned,elapsed:0,w:0,h:0,yaw:slot.yaw,pitch:slot.pitch};
 }
 const studio=()=>window.exstraGiftStudioV258;
 function updateStudio(slot){
  const api=studio(),s=session;
  if(!s||slot.assetRequest||slot.assetFailed||s.studio||lite||!slot.options.studio||!api?.has(slot.id))return;
  const request=new AbortController();slot.assetRequest=request;
  const timeout=setTimeout(()=>request.abort(),8500);
  api.load(lib,slot.id,request.signal).then(model=>{
   if(request.signal.aborted||current!==slot||session!==s){model.cleanup?.();dispose(model.root);return;}
   if(s.model){s.model.cleanup?.();s.scene.remove(s.model.root);dispose(s.model.root);}
   s.model=model;s.studio=true;s.elapsed=0;s.scene.add(model.root);
   const fill=new lib.DirectionalLight(0xbad7ff,1.4);fill.position.set(-3,2,1);
   const rim=new lib.DirectionalLight(0xffded3,1.8);rim.position.set(2,1,-3);s.scene.add(fill,rim);next();
  }).catch(()=>{
   if(current!==slot||session!==s)return;
   slot.assetFailed=true;if(!s.model)fallback(slot,'model');
  }).finally(()=>{clearTimeout(timeout);if(slot.assetRequest===request)slot.assetRequest=null;});
 }
 function next(){if(!frame&&current&&session?.model&&focused())frame=requestAnimationFrame(tick);}
 function tick(now){
  frame=0;const s=session,slot=current;
  if(!s||!slot||!slot.host.isConnected||!slot.visible||!focused()){reconcile();return;}
  if(lite&&last&&now-last<31){next();return;}
  const delta=last?Math.min(.05,(now-last)/1000):0;last=now;
  if(moving())s.elapsed+=delta;
  const w=slot.host.clientWidth,h=slot.host.clientHeight;
  if(!w||!h)return;
  if(w!==s.w||h!==s.h){
   s.w=w;s.h=h;s.camera.aspect=w/h;s.camera.updateProjectionMatrix();
   renderer.setPixelRatio(lite?1:Math.min(2,devicePixelRatio||1));
   renderer.setSize(w,h,false);
  }
  const start=performance.now(),animate=moving();
  s.model.update?.(s.elapsed,animate);
  if(!animate&&s.effect){s.effect.dispose();s.effect=null;slot.burst=false;}
  if(animate&&slot.burst){
   slot.burst=false;s.effect?.dispose();s.effectAt=s.elapsed;
   s.effect=window.exstraGiftParticlesV257?.burst(lib,s.scene,s.model.color||0xe6ceff,s.model.particle==='heart',lite,renderer.getPixelRatio());
  }
  if(s.effect&&!s.effect.update(s.elapsed-s.effectAt))s.effect=null;
  const blending=animate ? .18 : 1;
  s.yaw+=(slot.yaw+(animate&&slot.hover ? .43 : 0)-s.yaw)*blending;
  s.pitch+=(slot.pitch-s.pitch)*blending;
  const radius=6.4;s.camera.position.set(Math.sin(s.yaw)*radius,Math.sin(s.pitch)*radius+.18,Math.cos(s.yaw)*Math.cos(s.pitch)*radius);
  s.camera.lookAt(0,0,0);
  try{renderer.render(s.scene,s.camera);}catch(_){free();failed=true;reconcile();return;}
  const sample=firstMs===null||s.studio&&!s.measuredStudio?performance.now()-start:0;
  if(firstMs===null){
   firstMs=sample;
   if(firstMs>100){failed=true;free();reconcile();return;}
   if(firstMs>27&&!lite&&!s.studio){lite=true;free();reconcile();return;}
  }
  if(s.studio&&!s.measuredStudio){
   if(sample>100||renderer.info.render.calls>50){slot.assetFailed=true;free();reconcile();return;}
   s.measuredStudio=true;slot.host.dataset.giftStudioV258='true';
  }
  if(!slot.host.classList.contains('gift-live-v257')){
   slot.host.append(canvas);slot.host.classList.add('gift-live-v257');slot.options.ready?.();
  }
  updateStudio(slot);
  if(debug)diagnostics(now);
  if(!previewTimer&&previewQueue.size&&firstMs!==null)previewTimer=setTimeout(previewTick,170);
  if(animate)next();
 }
 function reconcile(){
  const top=[...slots].filter(s=>s.host.isConnected&&s.visible&&(builders.has(s.id)||s.options.studio&&studio()?.has(s.id))).sort((a,b)=>b.priority-a.priority||b.order-a.order)[0];
  if(current&&current!==top)free();
  if(!focused()){cancel();return;}
  if(!top)return;
  if(failed||lost){fallback(top,lost?'context':'webgl');return;}
  if(!current){current=top;top.reason=null;}
  if(!renderer){
   const pending=top;ensure().then(()=>{if(pending===current&&(renderer||failed))reconcile();});return;
  }
  if(!session){try{session=build(top);}catch(_){free();fallback(top,'model');return;}}
  if(!session.model){
   if(lite||top.assetFailed)fallback(top,'model');else updateStudio(top);
   return;
  }
  next();
 }
 const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
  for(const entry of entries)for(const slot of slots)if(slot.host===entry.target)slot.visible=entry.isIntersecting;
  reconcile();
 },{threshold:.08}):null;
 const sizes=typeof ResizeObserver==='function'?new ResizeObserver(()=>next()):null;
 function mount(host,id,options={}){
  if(!(host instanceof Element))return null;
  const slot={host,id,options,priority:options.priority||0,order:++serial,visible:!observer,yaw:0,pitch:0,hover:false,reason:null,burst:!!options.burst};
  for(const old of slots)if(old.host===host)old.release();
  slots.add(slot);observer?.observe(host);sizes?.observe(host);
  slot.release=()=>{
   if(!slots.delete(slot))return;
   observer?.unobserve(host);sizes?.unobserve(host);if(current===slot)free();delete host.dataset.giftStudioV258;reconcile();
  };
  reconcile();
  return Object.freeze({release:slot.release,rotate:(dx,dy=0)=>{slot.yaw+=dx;slot.pitch=Math.max(-.8,Math.min(.8,slot.pitch+dy));if(current===slot)next();},hover:value=>{slot.hover=!!value;if(current===slot)next();},burst:()=>{slot.burst=moving();if(current===slot)next();}});
 }
 function diagnostics(now){
  if(!metrics){metrics=document.createElement('output');metrics.className='gift-debug-v257';document.body.append(metrics);}
  const {render,memory}=renderer.info;
  metrics.textContent=render.triangles+' tris · '+render.calls+' calls · '+memory.geometries+' geo · '+memory.textures+' tex';
  if(render.calls>50&&now-warningAt>3000){warningAt=now;console.warn('[Exstra Gifts] More than 50 draw calls',render.calls);}
 }
 function previewTick(){
  previewTimer=0;if(!renderer||!focused()||failed||lost||!session||!previewQueue.size)return;
  const [id,list]=previewQueue.entries().next().value;previewQueue.delete(id);
  const size=96;let s,target;
  try{
   s=build({id,yaw:0,pitch:0});s.model.update?.(0,false);
   target=new lib.WebGLRenderTarget(size,size,{depthBuffer:true,stencilBuffer:false});
   renderer.setRenderTarget(target);renderer.render(s.scene,s.camera);
   const pixels=new Uint8Array(size*size*4);renderer.readRenderTargetPixels(target,0,0,size,size,pixels);
   const snapshot=document.createElement('canvas');snapshot.width=snapshot.height=size;
   const ctx=snapshot.getContext('2d'),image=ctx.createImageData(size,size);
   for(let y=0;y<size;y++)image.data.set(pixels.subarray(y*size*4,(y+1)*size*4),(size-y-1)*size*4);
   ctx.putImageData(image,0,0);const url=snapshot.toDataURL('image/png');snapshot.width=snapshot.height=0;
   if(previews.size>=12)previews.delete(previews.keys().next().value);
   previews.set(id,url);for(const img of list)if(img.isConnected)img.src=url;
  }catch(_){}finally{
   renderer.setRenderTarget(null);target?.dispose();if(s){releaseScene(s);renderer.renderLists.dispose();}
  }
  next();
 }
 function preview(id,img){
  if(!builders.has(id)||!img||!focused())return;
  if(previews.has(id)){img.src=previews.get(id);return;}
  let list=previewQueue.get(id);if(!list){list=new Set();previewQueue.set(id,list);}
  for(const img of list)if(!img.isConnected)list.delete(img);
  if(list.size<12)list.add(img);
  if(session)next();
 }
 function sweep(){for(const slot of [...slots])if(!slot.host.isConnected)slot.release();}
 document.addEventListener('visibilitychange',reconcile);
 addEventListener('focus',reconcile);addEventListener('blur',cancel);
 addEventListener('telechat-native-visibility',e=>{nativeHidden=e.detail?.background===true;reconcile();});
 addEventListener('exstra-motion-policy-v184',reconcile);reduce.addEventListener('change',reconcile);
 addEventListener('telechat-account-ready-v175',()=>{for(const slot of [...slots])slot.release();});
 window.exstraGiftWebGLV257=Object.freeze({mount,sweep,cdn,preview,register:(id,builder)=>{builders.set(id,builder);reconcile();},has:(id,detailed=false)=>builders.has(id)||detailed&&!!studio()?.has(id),stats:()=>({renderers,lite,aa,firstMs,running:!!frame,scenes:session?.model?1:0,studio:!!session?.studio,slots:slots.size,previews:previews.size,textureLoader:!!textureLoader,calls:renderer?.info.render.calls||0,memory:renderer?{...renderer.info.memory}:null})});
})();
