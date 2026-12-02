'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const libraries=['https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js','https://cdn.jsdelivr.net/npm/lottie-web@5.13.0/build/player/lottie_light.min.js'];
const sri=['CI3ELBVUz9XQO+97x6nwMDPosPR5XvsxW2ua7N1Xeygeh1IxtgqtCkGfQY9WWdHu','Gr3FGWSrOz4fzm9bvrWwhuQH87JMUCLlOTaHhpddbnlHHWCZPxMeQ3KUPsomzIii'];
async function setup(browser,source,focus=true){
 const p=await browser.newPage({viewport:{width:850,height:700},ignoreHTTPSErrors:true});
 await p.route('https://gpu.test/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body><div id="first" style="position:relative;width:300px;height:270px"><span class="gift-fallback-v257">Still</span></div><div id="other" style="position:relative;width:300px;height:250px"><span class="gift-fallback-v257">Still</span></div><img id="preview" alt=""></body>'}));
 for(let i=0;i<libraries.length;i++)await p.route(libraries[i],r=>r.fulfill({body:source[i],contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}}));
 await p.goto('https://gpu.test/');
 await p.evaluate(focus=>{window.giftFocus=focus;document.hasFocus=()=>giftFocus;},focus);
 await p.addStyleTag({content:read('gift-experience-v257.css')});
 for(const script of ['gift-webgl-v257.js','gift-models-v257.js','gift-particles-v257.js','gift-stages-v257.js'])await p.addScriptTag({content:read(script)});
 return p;
}
(async()=>{
 const {createHash}=require('node:crypto');
 const source=await Promise.all(libraries.map(async (url,i)=>{
  const f=i===0?process.env.EXSTRA_TEST_THREE:process.env.EXSTRA_TEST_LOTTIE;
  const content=f?fs.readFileSync(f):Buffer.from(await (await fetch(url)).arrayBuffer());
  assert.equal(createHash('sha384').update(content).digest('base64'),sri[i]);return content;
 }));
 const browser=await chromium.launch({channel:'msedge',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await setup(browser,source,false);
  await page.evaluate(()=>{
   window.stage1=exstraGiftStagesV257.mount(document.getElementById('first'),'nova_heart',{priority:20,burst:true});
  });
  assert.equal(await page.evaluate(()=>exstraGiftWebGLV257.stats().renderers),0);
  // Exercise real Three with headless software by explicitly permitting its context in this fixture.
  // Timing is separately tested in the stock engine; software driver startup is not a device benchmark.
  await page.evaluate(()=>{
   const get=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(type,opts){return get.call(this,type,opts&&{...opts,failIfMajorPerformanceCaveat:false});};
   const perf=performance.now.bind(performance);let last=null;
   performance.now=()=>{const t=perf();if(last===null){last=t;return t;}const out=last+Math.min(12,t-last);last=null;return out;};
   giftFocus=true;dispatchEvent(new Event('focus'));
  });
  await page.locator('#first canvas').waitFor({state:'attached'});
  const base=await page.evaluate(()=>{
   window.onlyCanvas=document.querySelector('canvas.gift-canvas-v257');
   exstraGiftWebGLV257.preview('nova_heart',document.getElementById('preview'));return exstraGiftWebGLV257.stats();
  });
  assert.equal(base.renderers,1);assert(base.calls<=50);
  await page.waitForFunction(()=>document.getElementById('preview').src.startsWith('data:image/png'));
  await page.evaluate(()=>{window.stage2=exstraGiftStagesV257.mount(document.getElementById('other'),'orbit_crown',{priority:21,burst:true});});
  await page.locator('#other canvas').waitFor({state:'attached'});
  assert(await page.evaluate(()=>onlyCanvas===document.querySelector('#other canvas')));
  assert.equal(await page.locator('canvas.gift-canvas-v257').count(),1);
  await page.evaluate(()=>{giftFocus=false;dispatchEvent(new Event('blur'));});
  assert.equal(await page.evaluate(()=>exstraGiftWebGLV257.stats().running),false);
  await page.evaluate(()=>{giftFocus=true;dispatchEvent(new Event('focus'));stage2.release();});
  await page.locator('#first canvas').waitFor({state:'attached'});
  await page.evaluate(()=>stage1.release());
  const clean=await page.evaluate(()=>exstraGiftWebGLV257.stats());
  assert.equal(clean.scenes,0);assert.equal(clean.memory.geometries,0);assert.equal(clean.memory.textures,0);assert.equal(clean.running,false);
  await page.close();
  const fallback=await setup(browser,source);
  await fallback.evaluate(()=>{
   const get=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(type,opts){return type.startsWith('webgl')?null:get.call(this,type,opts);};
   window.s=exstraGiftStagesV257.mount(document.getElementById('first'),'nova_heart',{priority:20,burst:true});
  });
  await fallback.locator('.gift-lottie-v257 svg').waitFor({state:'attached'});
  assert.equal(await fallback.locator('canvas').count(),0);
  await fallback.evaluate(()=>s.release());assert.equal(await fallback.locator('.gift-lottie-v257').count(),0);
  await fallback.close();
  const slow=await setup(browser,source);
  await slow.addScriptTag({content:source[0].toString('utf8')});
  await slow.evaluate(()=>{
   const get=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(type,opts){return get.call(this,type,opts&&{...opts,failIfMajorPerformanceCaveat:false});};
   const perf=performance.now.bind(performance),Renderer=THREE.WebGLRenderer;let delayed=false;
   THREE.WebGLRenderer=function(options){
    const renderer=new Renderer(options),render=renderer.render.bind(renderer);
    renderer.render=(...args)=>{render(...args);delayed=true;};
    return renderer;
   };
   performance.now=()=>{const offset=delayed?110:0;delayed=false;return perf()+offset;};
   window.s=exstraGiftStagesV257.mount(document.getElementById('first'),'nova_heart',{priority:20,burst:true});
  });
  await slow.locator('.gift-lottie-v257 svg').waitFor({state:'attached'});
  assert(await slow.evaluate(()=>exstraGiftWebGLV257.stats().firstMs>100&&exstraGiftWebGLV257.stats().scenes===0));
  assert.equal(await slow.locator('canvas.gift-canvas-v257').count(),0);
  await slow.close();
  console.log('PASS renderer: real r128 WebGL, one reused canvas, lazy PNG preview, focus pause, complete GPU cleanup and real Lottie fallback after missing WebGL or a slow frame.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
