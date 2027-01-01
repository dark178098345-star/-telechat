const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{const page=await browser.newPage({viewport:{width:800,height:600}});
 await page.setContent('<style>#scroller{height:200px;overflow:auto}.spacer{height:1500px}video{width:50px;height:50px}#messages{height:250px;overflow:auto}.msg{padding:20px;border:1px solid}</style><div id="scroller"><video class="avatar-video" autoplay></video><div class="spacer"></div><video class="avatar-video" autoplay></video></div><video id="music" autoplay></video><div id="messages"></div>');
 await page.evaluate(()=>{Object.defineProperty(HTMLMediaElement.prototype,'paused',{get(){return this._paused!==false;}});HTMLMediaElement.prototype.pause=function(){this._paused=true};HTMLMediaElement.prototype.play=function(){this._paused=false;this.dispatchEvent(new Event('play'));return Promise.resolve()};document.querySelectorAll('video').forEach(v=>v._paused=false);});
 await page.evaluate(()=>Object.defineProperty(navigator,'hardwareConcurrency',{value:4}));
 await page.addScriptTag({content:read('viewport-performance-v124.js')});await page.waitForTimeout(200);
 assert.equal(await page.evaluate(()=>telechatViewportV124.ambientBudget()),'economy');
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
 assert.equal(await page.evaluate(()=>telechatViewportV124.ambientBudget()),'paused');
 assert.deepEqual(await page.locator('video').evaluateAll(es=>es.map(e=>e.paused)),[true,true,false]);
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 assert.deepEqual(await page.evaluate(()=>{
   const budget=telechatViewportV124.ambientBudget;
   const now=performance.now();
   try{
     performance.now=()=>now+9000;
     const idle=budget();
     window.dispatchEvent(new KeyboardEvent('keydown'));
     const active=budget();
     document.getElementById('messages').dispatchEvent(new Event('scroll'));
     return [idle,active,budget()];
   }finally{delete performance.now;}
 }),['idle','economy','scroll']);
 assert.deepEqual(await page.locator('video').evaluateAll(es=>es.map(e=>e.paused)),[false,true,false]);
 await page.locator('#scroller').evaluate(e=>e.scrollTop=e.scrollHeight);await page.waitForTimeout(200);assert.deepEqual(await page.locator('video').evaluateAll(es=>es.map(e=>e.paused)),[true,false,false]);
 await page.evaluate(()=>dispatchEvent(new CustomEvent('telechat-native-visibility',{detail:{background:true}})));assert.deepEqual(await page.locator('.avatar-video').evaluateAll(es=>es.map(e=>e.paused)),[true,true]);
 await page.evaluate(()=>dispatchEvent(new CustomEvent('telechat-native-visibility',{detail:{background:false}})));assert.deepEqual(await page.locator('.avatar-video').evaluateAll(es=>es.map(e=>e.paused)),[true,false]);
 await page.locator('.avatar-video').last().evaluate(e=>e.remove());await page.waitForTimeout(50);assert.equal(await page.evaluate(()=>telechatViewportV124.info().tracked),1);
 await page.addStyleTag({content:read('viewport-performance-v124.css')});await page.evaluate(()=>{const box=document.querySelector('#messages');for(let i=0;i<1000;i++){const row=document.createElement('div');row.className='msg';row.id='row'+i;row.textContent='Сообщение '+i;box.append(row);}window.skipped=0;box.addEventListener('contentvisibilityautostatechange',e=>{if(e.skipped)skipped++;},true);});
 await page.waitForTimeout(200);assert.equal(await page.locator('.msg').count(),1000);assert.equal(await page.locator('.msg').first().evaluate(e=>getComputedStyle(e).contentVisibility),'visible');
 await page.locator('#row900').evaluate(e=>{e.classList.add('highlighted');e.scrollIntoView({block:'center'});});await page.waitForTimeout(150);
 assert.equal(await page.locator('#row900').evaluate(e=>getComputedStyle(e).contentVisibility),'visible');
 assert(await page.locator('#row900').evaluate(e=>{const r=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect();return r.top>=p.top&&r.bottom<=p.bottom;}),'search/pinned message scroll target stays visible');
 assert.equal(await page.evaluate(()=>skipped),0,'message geometry is not replaced by estimated offscreen heights');
 console.log('PASS viewport: clipped avatars pause/resume, native background, cleanup, music untouched, 1000 messages retain search and real heights');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
