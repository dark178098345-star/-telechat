'use strict';
const assert=require('node:assert/strict'),{readFileSync}=require('node:fs'),{join}=require('node:path'),{chromium}=require('playwright');
const read=f=>readFileSync(join(__dirname,'..',f));
const libs=['build/three.min.js','examples/js/loaders/GLTFLoader.js'].map(s=>'https://cdn.jsdelivr.net/npm/three@0.128.0/'+s);
const scripts=['mesh-art-v229.js','gift-art-v198.js','gift-webgl-v257.js','gift-studio-loader-v258.js','gift-particles-v257.js','gift-models-v257.js','gift-stages-v257.js','gift-featured-v257.js','profile-gift-orbit-v233.js','gift-card-v207.js'];
const body=`<!doctype html><meta charset="utf-8">
 <style>#user-profile-modal{display:none}#user-profile-modal.show{display:block}.user-profile-card{position:relative;width:300px;height:280px;margin:12px;overflow:auto;padding:24px;box-sizing:border-box;color:white;background:#222}#view-profile-avatar{display:block;width:76px;height:76px;border-radius:25px;background:#7049be}</style>
 <section id="user-profile-modal"><article class="user-profile-card"><div class="user-profile-body"><span id="view-profile-avatar"></span><strong id="view-profile-name">Алиса</strong></div></article></section>
 <section id="catalog"></section>
 ${['wallet-v197.css','gift-card-v207.css','gift-experience-v257.css','profile-gift-orbit-v233.css'].map(f=>'<link rel="stylesheet" href="'+f+'">').join('')}
 ${scripts.map(f=>'<script defer src="'+f+'"></script>').join('')}`;
(async()=>{
 const cdn=await Promise.all(libs.map(async url=>{const response=await fetch(url);assert(response.ok);return Buffer.from(await response.arrayBuffer());}));
 const browser=await chromium.launch({channel:'msedge',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:805},hasTouch:true});
  const assets=[],errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
   const get=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(type,opts){return get.call(this,type,opts&&{...opts,failIfMajorPerformanceCaveat:false});};
   const perf=performance.now.bind(performance);let last=null;
   performance.now=()=>{const t=perf();if(last===null){last=t;return t;}const out=last+Math.min(12,t-last);last=null;return out;};
   let pinned=null;
   window.me={nick:'alice'};
   window.exstraWalletV197={owner:()=> 'alice',giftActivity:async(action,data)=>{
    if(action==='feed')return {pinned};
    pinned=action==='pin'?data.record:null;return {ok:true};
   }};
   window.sb={rpc:async(_,args)=>({data:args.p_nick==='alice'&&pinned?{id:'chrome_rose',name:'Хромовая роза',theme:'silver'}:null}),from:()=>{
    const q={select:()=>q,eq:()=>q,order:()=>q,limit:()=>q,abortSignal:()=>q,then:(resolve,reject)=>Promise.resolve({data:[]}).then(resolve,reject)};return q;
   }};
  });
  for(let i=0;i<libs.length;i++)await page.route(libs[i],route=>route.fulfill({body:cdn[i],contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}}));
  await page.route('https://studio.test/**',route=>{
   const name=new URL(route.request().url()).pathname.slice(1);
   if(!name)return route.fulfill({body,contentType:'text/html; charset=utf-8'});
   if(!/^(?:(?:gift-studio-v258\/)?[a-z0-9_-]+\.(?:js|css|webp|glb))$/.test(name))return route.fulfill({status:404});
   const ext=name.split('.').at(-1);if(ext==='glb'||ext==='webp')assets.push(name);
   return route.fulfill({body:read(name),contentType:{glb:'model/gltf-binary',webp:'image/webp',js:'application/javascript',css:'text/css'}[ext]});
  });
  await page.goto('https://studio.test/');
  assert.deepEqual(assets,[],'No posters or models loaded on startup');
  await page.evaluate(()=>{
   const c=document.getElementById('catalog');c.innerHTML=exstraGiftArtV198.html('chrome_rose');exstraGiftArtV198.watch(c);
   window.ownRose={id:42,gift_id:'chrome_rose',gift_name:'Хромовая роза',rarity:'rare',theme:'silver',price:299000,owner_nick:'alice'};
   exstraProfileGiftOrbitV233.profile(me);exstraFeaturedGiftV257.show(me);document.getElementById('user-profile-modal').classList.add('show');
  });
  await page.waitForFunction(()=>document.querySelector('#catalog img')?.naturalWidth>0);
  assert.deepEqual(assets,['gift-studio-v258/chrome_rose.webp']);
  assert.equal(await page.locator('[data-gift-orbit-studio]').count(),0,'Nothing new orbits before the owner pins it');
  await page.evaluate(()=>exstraGiftCardV207.open(ownRose,{owned:true}));
  const card=page.locator('#gift-card-v207');
  await card.locator('[data-gift-studio-v258=true] canvas').waitFor({state:'attached'});
  assert.equal(assets.filter(s=>s.endsWith('.glb')).length,1);
  const live=await page.evaluate(()=>exstraGiftWebGLV257.stats());
  assert(live.studio&&live.calls>0&&live.calls<=50);assert.equal(live.renderers,1);
  await card.getByRole('button',{name:'На орбиту аватарки'}).click();
  await card.getByRole('button',{name:'Убрать с орбиты'}).waitFor();
  await card.getByRole('button',{name:'Готово'}).click();
  const orb=page.locator('[data-gift-orbit-studio]');
  await orb.waitFor({state:'attached'});
  assert.equal(await orb.getAttribute('data-gift-orbit-item'),'chrome_rose');
  assert.match(await orb.locator('img').getAttribute('src'),/chrome_rose\.webp$/);
  assert.equal(await orb.evaluate(el=>getComputedStyle(el).animationName),'exstra-rare-flight-v233');
  assert.equal(await page.locator('.profile-featured-gift-v257').count(),0);
  const clean=await page.evaluate(()=>exstraGiftWebGLV257.stats());
  assert.equal(clean.scenes,0);assert.equal(clean.memory.geometries,0);
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await orb.evaluate(el=>getComputedStyle(el).animationName),'none');
  await page.evaluate(()=>exstraGiftCardV207.open(ownRose,{owned:true}));
  await card.getByRole('button',{name:'Убрать с орбиты'}).click();
  await orb.waitFor({state:'detached'});
  await card.getByRole('button',{name:'Готово'}).click();
  await page.evaluate(()=>{exstraGiftStagesV257.set('2d');exstraGiftCardV207.open({...ownRose,owner_nick:'bob'},{owned:true});});
  await page.waitForFunction(()=>document.querySelector('[data-gift-card-art] img')?.naturalWidth>0);
  assert.equal(await card.locator('[data-gift-card-orbit]').isVisible(),false);
  assert.equal(await card.locator('canvas').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS detailed studio GLB and bounded renderer, lazy WebP catalog, opt-in public orbit, motion preference, pin/unpin and 2D fallback.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
