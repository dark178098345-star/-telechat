const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{chromium}=require('playwright'),{fixture}=require('./phone-shell-v159.browser.cjs');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=',image=Buffer.from(png,'base64');
// A 64×48 test clip of solid colors (VP8/WebM); no network, codecs or recording setup needed for the fixture.
const clip=Buffer.from([
 'GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwEAAAAAAAStEU2bdLlNu4tTq4QVSalmU6yBbk27i1OrhBZU',
 'rmtTrIGTTbuLU6uEH0O2dVOsgdRNu4xTq4QcU7trU6yCBJvsrgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
 'AAAAAAAAAAAVSalmoCrXsYMPQkBEiYREKmikTYCGQ2hyb21lV0GGQ2hyb21lFlSua7yuuteBAXPFh2X+I5tQa7GDgQFV7oEBhoVW',
 'X1ZQOOCdsIFAuoEwU8CBAVWwkFWxgQFVuYECVbqBDVW7gQEfQ7Z1AQAAAAAAA7vngQCg7KG7gQAAAHADAJ0BKkAAMAAABwiFhYiZ',
 'hIgBJBATrVAfwBA4RuYQUxs8LAD+6ez//ILlhdcjX/jduMN96AB1oaymqu6BAaWl0AIAnQEqQAAwAAAHCIWFiJmEiAEkEAA0cn5m',
 'PN+KwAD+/7qDAKC3oZaBAMYA0QEAABAJIADAAMLBf6AARGAAdaGZppfugQGlktEBAAAQCSAAwADCwX+gAERgAPuBAKBArqFAjIEB',
 'LgDxBAAAEAkgAMMUBzgnYH9AcX0JGRE4AfkJoH8B+wP4A5/2ZM3k5sAIjgD+/C13/uFpLgv/Z4oKC5O47WNZo1BcncdrGs0aguTu',
 'O1jWaNQXJ3Hf+2WunuFobQxK2yOTfhCR7EkfJvwhI9iSTcYHYIvnqtHyb8ISPYkj5N+EJHsSR8m/CEj2JBoAdaGZppfugQGlktEB',
 'AAAQCSAAwADCwX+gAERgAPuBxqBAlaHzgQGQANEBAAAQCSAAwAGBQX+gACIw/vwmh/7km1Q7/2VlrHOTAlERrxp9XHuBLyRKZLLi',
 '0Rl5IlMllxaIy5iHir01lqUzo9z+tTLwWac+LLpVTzNOfGu+spCFmaAPwMnKmLk6GXPl/N/nF2nHHbwU0DtgAHWhmaaX7oEBpZLR',
 'AQAAEAkgAMAAwsF/oABEYAD7ggEuoECVofOBAfEA0QEAABAJIADAAYFBf6AAIjD+/C13/uFpLgv/Z4oKC5O47WNZo1BcncdrGs0a',
 'guTuO1jWaNQXJ3Hf+2WunuFobQxK2yOTfhCR7EkfJvwhI9iSTcYHYIvnqtHyb8ISPYkj5N+EJHsSR8m/CEj2JBoAdaGZppfugQGl',
 'ktEBAAAQCSAAwADCwX+gAERgAPuCAZCgQJWh84ECTQDRAQAAEAkgAMABgUF/oAAiMP78Jof+5JtUO/9lZaxzkwJREa8afVx7gS8k',
 'SmSy4tEZeSJTJZcWiMuYh4q9NZalM6Pc/rUy8FmnPiy6VU8zTnxrvrKQhZmgD8DJypi5Ohlz5fzf5xdpxx28FNA7YAB1oZmml+6B',
 'AaWS0QEAABAJIADAAMLBf6AARGAA+4IB8aBAlaHzgQKpANEBAAAQCSAAwAGBQX+gACIw/vwtd/7haS4L/2eKCguTuO1jWaNQXJ3H',
 'axrNGoLk7jtY1mjUFydx3/tlrp7haG0MStsjk34QkexJHyb8ISPYkk3GB2CL56rR8m/CEj2JI+TfhCR7EkfJvwhI9iQaAHWhmaaX',
 '7oEBpZLRAQAAEAkgAMAAwsF/oABEYAD7ggJNHFO7a427i7OBALeG94EB8YHU',
].join(''),'base64');
const id=n=>String(n).repeat(8)+'-'+String(n).repeat(4)+'-4'+String(n).repeat(3)+'-8'+String(n).repeat(3)+'-'+String(n).repeat(12);
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
 const p=await browser.newPage({viewport:{width:900,height:800}}),errors=[],downloads=[];let slow=false;p.on('pageerror',e=>errors.push(e.message));p.on('download',d=>downloads.push(d));
 await p.route('https://media.test/**',async route=>{if(route.request().url().includes('/storage/')){const fileId=route.request().url().split('/').at(-2);if(slow)await new Promise(r=>setTimeout(r,400));try{await route.fulfill({contentType:'application/octet-stream',body:fileId===id(1)||fileId===id(6)?image:fileId===id(7)?clip:Buffer.from('abc')});}catch(_){}return;}return route.fulfill({contentType:'text/html',body:'<style>:root{--bg:#101018;--bg2:#181822;--bg3:#22222f;--text:#eee;--text2:#ccc;--text3:#999;--border:#383846;--accent:#8b76ed;--accent3:#b8a9ef}body{background:var(--bg);color:var(--text);font:14px Arial}#messages{height:380px;overflow:auto}.msg{margin:8px;max-width:320px}</style><div id="settings-panel"><div class="panel-head"><span class="panel-title">Настройки</span></div></div><div id="messages"></div><div id="pending-media"></div><textarea id="msg-input"></textarea><div class="composer-tools"><button id="record-btn">mic</button></div><input id="chat-photo-input" type="file" hidden>'});});await p.goto('https://media.test');
 await p.evaluate(({png,size,clipSize,ids})=>{
  document.body.insertAdjacentHTML('beforeend','<div id="media-viewer" style="display:none"><img id="media-viewer-image"></div>');
  window.releasedUrls=[];const revoke=URL.revokeObjectURL.bind(URL);URL.revokeObjectURL=url=>{releasedUrls.push(url);revoke(url);};
  window.MEDIA_PREFIX='media:';window.me={nick:'alice',pass:'fixture'};window.currentChat='bob';window.pendingMedia=null;window.sent=[];window.reads=[];window.uploads=[];window.toasts=[];window.views=[];window.SUPABASE_URL='https://media.test';window.SUPABASE_KEY='public-fixture';window.connectionFixture=new EventTarget();connectionFixture.type='cellular';connectionFixture.saveData=false;Object.defineProperty(navigator,'connection',{value:connectionFixture,configurable:true});
  window.fixtureFiles={};for(let i=1;i<=6;i++)fixtureFiles[ids[i]]={id:ids[i],name:i===1?'test-photo.png':'test-'+i+'.bin',size:i===1||i===6?size:i===4?2*1048576:3,mime:i===1||i===6?'image/png':i===2?'video/mp4':'text/plain',...(i===1||i===6?{view:'image'}:{})};fixtureFiles[ids[7]]={id:ids[7],name:'test-video.webm',size:clipSize,mime:'application/octet-stream'};window.inline='data:image/png;base64,'+png;
  window.conversationKey=()=>currentChat?'alice_'+currentChat:'';window.canWriteCurrent=()=>true;window.showToast=t=>toasts.push(t);window.openPollModal=()=>{};window.cancelPendingMedia=()=>pendingMedia=null;window.renderPendingMedia=()=>{};window.messagePreviewText=String;window.renderMessageContent=String;window.unpackMedia=text=>{try{const m=JSON.parse(text.slice(6));return m.kind==='image'?m:null;}catch(_){return null;}};window.sendMsg=async()=>{sent.push(structuredClone(pendingMedia));pendingMedia=null};window.openMediaViewer=src=>views.push(src);window.getUser=async()=>({nick:'bob'});window.openUserProfile=async()=>{};window.chatKey=(a,b)=>[a,b].sort().join('_');
  window.sb={rpc(name,args){let signal;const q={abortSignal(s){signal=s;return q},async then(resolve,reject){try{let value;if(args.p_action==='reserve'){value={id:ids[5],...args.p_data,token:'private-capability'};fixtureFiles[ids[5]]=value;}else if(args.p_action==='read'){reads.push(args.p_data.id);value={...fixtureFiles[args.p_data.id],token:'private-capability'};}else value={};if(signal?.aborted)throw new DOMException('Aborted','AbortError');return resolve({data:value,error:null});}catch(e){return reject(e)}}};return q},from(){const q={select:()=>q,eq:()=>q,order:()=>q,limit:()=>q,abortSignal:()=>q,then:r=>Promise.resolve({data:[{id:1,from_nick:'bob',text:'media:'+JSON.stringify({kind:'file',data:JSON.stringify(fixtureFiles[ids[1]])}),ts:Date.now()}]}).then(r)};return q}};
  window.supabase={createClient(url,key,opts){return {storage:{from(){return {
   upload:async(path,file)=>{uploads.push({path,size:file.size,type:file.type});return window.uploadFails?{error:{message:'fixture upload failed'}}:{}},remove:async()=>({}),
   download:async path=>{try{const response=await opts.global.fetch(url+'/storage/'+path,{headers:opts.global.headers});return {data:await response.blob()};}catch(error){return {error}}}
  };}}};}};
  window.showFixture=(n,spacer=0)=>{const wrap=document.createElement('div');wrap.className='msg';wrap.dataset.test=String(n);const media=n===0?{kind:'image',data:inline}:{kind:'file',data:JSON.stringify(fixtureFiles[ids[n]])};wrap.innerHTML=renderMessageContent('media:'+JSON.stringify(media));if(spacer){const gap=document.createElement('div');gap.style.height=spacer+'px';document.getElementById('messages').append(gap);}document.getElementById('messages').append(wrap);return wrap;};
 },{png,size:image.length,clipSize:clip.length,ids:Object.fromEntries([1,2,3,4,5,6,7].map(n=>[n,id(n)]))});
 await p.clock.install();
 for(const f of ['ui-symbols-v125.js','attachments-v141.js','settings-navigation-v160.js','media-policy-v179.js','media-auto-v179.js','shared-media-v152.js'])await p.addScriptTag({content:read(f)});await p.addStyleTag({content:read('media-auto-v179.css')});
 await p.evaluate(()=>showFixture(1));await p.waitForTimeout(180);assert.deepEqual(await p.evaluate(()=>reads),[],'Cellular defaults do not download photos');assert.equal(await p.locator('[data-test="1"] img').getAttribute('src'),null,'No early image request before policy');
 await p.evaluate(()=>{window.photoBursts=0;new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)if(node.classList?.contains('photo-dust-v241'))photoBursts++;}).observe(document.getElementById('messages'),{childList:true,subtree:true});});
 const sizeBefore=await p.locator('[data-test="1"] .auto-photo-v179').boundingBox();await p.locator('[data-test="1"] .auto-photo-load-v179').click();await p.waitForFunction(()=>document.querySelector('[data-test="1"] img').naturalWidth>0);assert.equal(await p.evaluate(()=>reads.length),1);assert.equal(await p.evaluate(()=>photoBursts),1,'Manual photo load runs the particle transition');assert.equal(downloads.length,0,'Loading photo never saves to Downloads');const sizeAfter=await p.locator('[data-test="1"] .auto-photo-v179').boundingBox();assert.equal(sizeBefore.height,sizeAfter.height,'Photo decoding cannot shift bubble height');await p.locator('[data-test="1"] img').click();assert.equal(await p.evaluate(()=>views.length),1);
 await p.evaluate(()=>{showFixture(1);});await p.waitForTimeout(120);assert.equal(await p.evaluate(()=>reads.length),1,'Same photo reuses private memory cache');
 await p.evaluate(()=>{connectionFixture.type='wifi';connectionFixture.dispatchEvent(new Event('change'));showFixture(2);showFixture(3);showFixture(6,1800);});await p.waitForTimeout(180);assert.equal(await p.evaluate(()=>reads.length),1,'Disabled video/files and offscreen photos do not prefetch');
 await p.evaluate(()=>{document.getElementById('messages').scrollTop=99999;});await p.waitForFunction(()=>reads.length===2);assert.equal((await p.evaluate(()=>reads))[1],id(6),'Wi-Fi auto-loads only visible photo');assert.equal(downloads.length,0);
 const oldPhoto=p.locator('[data-test="1"] img').first(),oldSrc=await oldPhoto.getAttribute('src');
 await p.evaluate(src=>{document.getElementById('media-viewer-image').src=src;document.getElementById('media-viewer').classList.add('show');},oldSrc);
 await p.waitForFunction(()=>document.querySelector('[data-test="6"] [data-media-ready-v179="1"]'));
 await p.waitForTimeout(160);await p.clock.fastForward(9600);
 assert.equal(await oldPhoto.getAttribute('src'),oldSrc,'Open viewer retains its live photo URL');
 await p.evaluate(()=>{document.getElementById('media-viewer').classList.remove('show');document.getElementById('media-viewer-image').removeAttribute('src');});
 await p.waitForFunction(()=>!document.querySelector('[data-test="1"] img').hasAttribute('src'));
 assert(await p.evaluate(src=>releasedUrls.includes(src),oldSrc),'Offscreen photo URL is revoked after viewer closes');
 assert.equal((await p.locator('[data-test="1"] .auto-photo-v179').first().boundingBox()).height,sizeBefore.height,'Releasing a photo preserves the same scroll geometry');
 await p.evaluate(()=>document.getElementById('messages').scrollTop=0);
 await p.waitForFunction(()=>document.querySelector('[data-test="1"] img').naturalWidth>0);
 assert.equal(await p.evaluate(()=>reads.length),2,'Returning to a parked photo reuses cached bytes without network');
 await p.evaluate(()=>{
  document.body.classList.add('telechat-phone-v159');
  const messages=document.getElementById('messages');messages.replaceChildren();
  for(let i=0;i<12;i++)showFixture(1,i?420:0).dataset.test='budget-'+i;
 });
 for(let i=0;i<12;i++){
  const photo=p.locator('[data-test="budget-'+i+'"]');
  await photo.scrollIntoViewIfNeeded();
  await p.waitForFunction(i=>document.querySelector('[data-test="budget-'+i+'"] img').naturalWidth>0,i);
 }
 assert((await p.locator('#messages img[src]').count())<=6,'Phone warm window caps the last five offscreen photos plus the visible one');
 assert.equal(await p.evaluate(()=>reads.length),2,'Scrolling cached photos never requests another token');
 await p.evaluate(()=>document.body.classList.remove('telechat-phone-v159'));
  await p.evaluate(()=>{document.getElementById('messages').replaceChildren();document.getElementById('messages').scrollTop=0;const state=exstraAutoMediaV179.getState().prefs;state.wifi.file=true;state.wifi.video=true;state.wifi.maxMB=1;exstraAutoMediaV179.set(state);showFixture(2);showFixture(3);showFixture(4);});await p.waitForFunction(()=>reads.includes(Object.keys(fixtureFiles)[1])&&reads.includes(Object.keys(fixtureFiles)[2]),null,{timeout:3000}).catch(async e=>{console.log(await p.evaluate(()=>({reads,state:exstraAutoMediaV179.getState(),nodes:[...document.querySelectorAll('[data-attachment-v179]')].map(n=>({text:n.textContent,rect:n.getBoundingClientRect().toJSON()})),top:document.querySelector('#messages').scrollTop})));throw e;});assert(!(await p.evaluate(()=>reads)).includes(id(4)),'Size cap checked before obtaining a token/downloading');assert.equal(await p.locator('video').count(),0,'Preparing video does not autoplay or add a video player');
 const readCount=await p.evaluate(()=>reads.length);const [download]=await Promise.all([p.waitForEvent('download'),p.locator('[data-test="3"] .attachment-file-v141').click()]);assert.equal(download.suggestedFilename(),'test-3.bin');assert.equal(await p.evaluate(()=>reads.length),readCount,'Manual save uses prefetched bytes');
 await p.evaluate(()=>{connectionFixture.saveData=true;connectionFixture.dispatchEvent(new Event('change'));document.getElementById('messages').replaceChildren();showFixture(0);});await p.waitForTimeout(150);assert.equal(await p.locator('[data-test="0"] img').getAttribute('src'),null,'Save-Data stops automatic legacy decode');await p.locator('[data-test="0"] button').click();await p.waitForFunction(()=>document.querySelector('[data-test="0"] img').naturalWidth>0);assert.equal(await p.evaluate(()=>reads.length),readCount,'Legacy inline photo does not make a storage request');
 await p.evaluate(async()=>{connectionFixture.saveData=false;pendingMedia={kind:'image',data:inline,caption:'test photo'};await sendMsg();});assert.equal(await p.evaluate(()=>sent.length),1);const sent=await p.evaluate(()=>sent[0]);assert.equal(sent.kind,'file');const remote=JSON.parse(sent.data);assert.equal(remote.view,'image');assert.equal(remote.mime,'image/png');assert(!sent.data.includes('base64'));assert(!JSON.stringify(sent).includes('private-capability'));assert.equal(await p.evaluate(()=>uploads.length),1,'New photos use existing private attachment storage');
 await p.evaluate(async()=>{uploadFails=true;pendingMedia={kind:'image',data:inline};await sendMsg();});assert.equal(await p.evaluate(()=>pendingMedia.kind),'image','Failed photo upload keeps the original draft');assert.equal(await p.evaluate(()=>sent.length),1,'Never silently falls back to inline photo transport');await p.evaluate(()=>{uploadFails=false;pendingMedia=null});
 // In-flight automatic transfer is aborted when the network switches to the conservative profile.
 slow=true;await p.evaluate(()=>{me={nick:'second',pass:'dummy'};window.dispatchEvent(new Event('telechat-account-ready-v175'));connectionFixture.type='wifi';connectionFixture.dispatchEvent(new Event('change'));document.getElementById('messages').replaceChildren();showFixture(1);});await p.waitForFunction(()=>reads.length>4);await p.evaluate(()=>{connectionFixture.type='cellular';connectionFixture.dispatchEvent(new Event('change'));});await p.waitForTimeout(500);assert.equal(await p.locator('[data-test="1"] img').getAttribute('src'),null,'Aborted automatic read cannot render an image');slow=false;
 await p.evaluate(()=>{const state=exstraAutoMediaV179.getState();window.secondPrefs=state.prefs;me={nick:'alice',pass:'fixture'};window.dispatchEvent(new Event('telechat-account-ready-v175'));});assert.equal(await p.evaluate(()=>exstraAutoMediaV179.getState().prefs.wifi.file),true,'Per-account settings restored');assert.equal(await p.evaluate(()=>secondPrefs.wifi.file),false,'Other account starts with safe defaults');assert(!await p.locator('body').textContent().then(t=>t.includes('private-capability')));
 await p.evaluate(()=>{telechatSharedMediaV152.open('bob');});await p.waitForSelector('#shared-media-list-v152 .auto-photo-v179');assert.equal(await p.locator('#shared-media-list-v152 .auto-photo-v179').count(),1,'Stored photo remains in profile photo gallery, not ordinary file list');
 const gallery=p.locator('#shared-media-list-v152 .auto-photo-v179');
 if(await gallery.locator('button').isVisible())await gallery.locator('button').click();
 await gallery.locator('img').click();await p.waitForSelector('#shared-media-preview-v152 img');
 await p.evaluate(()=>document.getElementById('shared-media-v152').close());
 await p.waitForFunction(()=>!document.querySelector('#shared-media-preview-v152 img')&&!document.querySelector('#shared-media-list-v152 img'));
 const downloadCount=downloads.length;
 await p.evaluate(()=>{document.getElementById('messages').replaceChildren();showFixture(7);showFixture(2,400);});
 await p.locator('[data-test="7"] .video-play-v241').click();
 const player=p.locator('[data-test="7"] video');await player.waitFor();
 await p.waitForFunction(()=>document.querySelector('[data-test="7"] video')?.videoWidth===64);
 if(await player.evaluate(v=>v.paused))await player.evaluate(v=>v.play());
 await p.waitForFunction(()=>document.querySelector('[data-test="7"] video')?.currentTime>0);
 assert.equal(await player.evaluate(v=>v.controls&&v.playsInline),true,'Native controls and inline playback');
 assert.equal(downloads.length,downloadCount,'Playing a video does not save it');
 const videoUrl=await player.getAttribute('src');
 await p.evaluate(()=>{currentChat='charlie';exstraAutoMediaV179.scan();});
 await player.waitFor({state:'detached'});
 assert(await p.evaluate(src=>releasedUrls.includes(src),videoUrl),'Changing chats releases playback memory');
 await p.locator('[data-test="2"] .video-play-v241').click();
 await p.waitForFunction(()=>document.querySelector('[data-test="2"] small').textContent.includes('не воспроизводится'));
 assert(await p.locator('[data-test="2"] .video-save-v241').isVisible(),'Corrupt video still offers a save action');
 await p.emulateMedia({reducedMotion:'reduce'});
 await p.evaluate(()=>{connectionFixture.type='cellular';connectionFixture.saveData=true;connectionFixture.dispatchEvent(new Event('change'));document.getElementById('messages').replaceChildren();showFixture(0);});
 const bursts=await p.evaluate(()=>photoBursts);
 await p.locator('[data-test="0"] button').click();
 await p.locator('[data-test="0"] img:not([hidden])').waitFor();
 assert.equal(await p.evaluate(()=>photoBursts),bursts,'Reduced motion suppresses photo particles');
 assert.deepEqual(errors,[]);await p.close();
 for(const width of [320,390,1440]){const {p,errors}=await fixture(browser,width,900,width<600);for(const f of ['settings-navigation-v160.js','media-policy-v179.js','media-auto-v179.js'])await p.addScriptTag({content:read(f)});await p.evaluate(()=>openPanel('settings-panel'));await p.locator('[data-settings-section=storage]').click();await p.locator('[data-settings-section=data]').click();assert(await p.locator('#media-settings-v179').isVisible());assert(await p.locator('#settings-panel').evaluate(n=>n.scrollWidth<=n.clientWidth),'No settings overflow at '+width);await p.locator('#media-wifi-video-v179').check();await p.locator('#media-mode-v179').selectOption('wifi');assert.equal(await p.evaluate(()=>exstraAutoMediaV179.getState().prefs.wifi.video),true);await p.locator('#settings-panel').evaluate(n=>n.scrollTop=0);await p.screenshot({path:path.join(root,`outputs/media-v179-${width}.png`)});await p.evaluate(()=>document.body.classList.add('theme-light'));assert(await p.locator('#settings-panel').evaluate(n=>n.scrollWidth<=n.clientWidth));assert.deepEqual(errors,[]);await p.close();}
 for(const [f,v] of [['media-policy-v179.js',248],['media-auto-v179.js',248],['media-auto-v179.css',241],['media-cache-v248.js',248],['media-preload-v248.js',248]]){assert(read('index.html').includes(f+'?v='+v));assert(read('sw.js').includes(f+'?v='+v));}
 console.log('PASS v179 media: real fetch gating, visible-only queue, Wi-Fi/cellular/unknown, byte cap, Save-Data, manual override/cache/save, network abort, account prefs, separate private photo upload, gallery and 320/390/1440 settings');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
