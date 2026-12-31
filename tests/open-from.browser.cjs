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
  assert.deepEqual(errors,[]);
  console.log('PASS: native + fallback, interrupt, close, cleanup');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
