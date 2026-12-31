const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge'});
 try{
  const p=await b.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.setContent('<button id="trigger">Start</button><section hidden style="position:fixed;inset:25%;background:black;color:white">Card</section>');
  await p.addStyleTag({path:'open-from-v294.css'});
  await p.addScriptTag({path:'open-from-v294.js'});
  for(const native of [true,false]){
   await p.evaluate(n=>{
    if(!n)document.startViewTransition=undefined;
    window.panel=document.querySelector('section');
    window.start=()=>window.handle=openFrom(trigger,()=>{panel.hidden=false;return panel});
    window.end=()=>handle.close(()=>{panel.hidden=true});
    start();
   },native);
   await p.waitForFunction(()=>document.getAnimations().some(a=>a.animationName==='flight-move'||a.effect?.target===panel),null,{timeout:2000});
   await p.evaluate(()=>end());
   assert(await p.evaluate(()=>panel.hidden&&!document.documentElement.hasAttribute('data-flight')));
   await p.evaluate(()=>start().finished);
   assert(await p.evaluate(()=>!panel.hidden&&!panel.style.willChange&&!panel.style.viewTransitionName));
   await p.evaluate(()=>end());
   assert(await p.evaluate(()=>panel.hidden&&!document.querySelector('.flight-shell')));
  }
  await p.evaluate(()=>{
    start();
    panel.getAnimations().forEach(job=>job.pause());
    return handle.finished;
  });
  assert(await p.evaluate(()=>!panel.style.willChange&&!document.querySelector('.flight-shell')));
  await p.evaluate(()=>end());
  for(const mode of ['lite','off','full']){
   await p.emulateMedia({reducedMotion:mode==='full'?'reduce':'no-preference'});
   assert.equal(await p.evaluate(m=>{
    document.body.dataset.uiMotionV184=m;start();
    const anim=panel.getAnimations()[0];
    return anim.effect.getTiming().duration;
   },mode),120);
   await p.evaluate(()=>handle.finished);
   await p.evaluate(()=>end());
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: native + fallback, interrupt, close, cleanup');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
