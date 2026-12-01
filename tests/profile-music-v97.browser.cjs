const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {chromium}=require('playwright');const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
 const page=await browser.newPage({viewport:{width:320,height:720},hasTouch:true});await page.route('**/*',r=>r.abort());
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a4RcAAAAASUVORK5CYII=','base64');
 await page.route('https://art.example/cover.png',r=>r.fulfill({contentType:'image/png',body:png}));
 await page.setContent('<main><div id="status">Привет</div><div id="editing">Редактирование</div></main>');
 await page.addStyleTag({content:fs.readFileSync(path.join(root,'music-card-v97.css'),'utf8')});
 const source=fs.readFileSync(path.join(root,'index.html'),'utf8');
 await page.addScriptTag({content:source.slice(source.indexOf("const PROFILE_DATA_PREFIX="),source.indexOf('function getAvatarPhoto'))});
 await page.evaluate(()=>{
  window.me={nick:'self',name:'Self',status:'старый статус'};window.userCache={self:me};
  window.remoteStatus='__telechat_profile_v1__:'+JSON.stringify({status:'свежий статус',photo:'data:image/png;base64,AA==',extra:'keep'});
  window.conflict=false;window.failed=false;window.reads=0;window.writes=0;
  window.sb={from:()=>{
   let update=null,filters={};const q={
    select(){return q;},update(data){update=data;return q;},eq(key,value){filters[key]=value;return q;},is(key,value){filters[key]=value;return q;},
    async maybeSingle(){
     if(!update){reads++;if(conflict)me.status=remoteStatus.replace('свежий статус','изменён локально');return {data:{nick:'self',status:remoteStatus},error:null};}
     writes++;if(failed)return {error:{message:'Сеть недоступна'}};
     if('status' in filters)throw new Error('Large profile payload must not be sent as a URL filter');
     remoteStatus=update.status;return {data:{nick:'self',status:remoteStatus},error:null};
    }
   };return q;
  }};
  window.playCalls=[];window.seekCalls=[];window.pauses=0;window.telechatMusicV96={playLink:async(...args)=>{playCalls.push(args);},pause:()=>pauses++,seek:value=>seekCalls.push(value)};
  window.progress=(patch={})=>dispatchEvent(new CustomEvent('telechat-music-progress-v117',{detail:{track:{url:'https://audio.example/song.mp3'},paused:false,time:32,duration:123,...patch}}));
 });
 await page.addScriptTag({content:fs.readFileSync(path.join(root,'profile-music-v97.js'),'utf8')});
 const track={url:'https://audio.example/song.mp3',title:'Мой трек',duration:123,artist:'Исполнитель',cover_url:'https://art.example/cover.png'};
 await page.evaluate(track=>telechatProfileMusicV97.save(track),track);
 const saved=await page.evaluate(()=>JSON.parse(remoteStatus.split('__telechat_profile_v1__:')[1]));
 assert.equal(saved.status,'свежий статус');assert.equal(saved.photo,'data:image/png;base64,AA==');assert.equal(saved.extra,'keep');assert.equal(saved.music.url,track.url);
 assert.equal(saved.music.artist,track.artist);assert.equal(saved.music.cover_url,track.cover_url);
 assert.equal(await page.evaluate(()=>unpackProfileData(packProfileData('Новый статус','')).music.title),'Мой трек');
 await page.evaluate(()=>telechatProfileMusicV97.renderAfter(document.querySelector('#status'),me));
 const row=page.locator('#status + .profile-music-v97'), seek=row.locator('input');
 const disc=row.locator('.profile-music-disc-v247'), controls=row.locator('.profile-music-controls-v247');
 assert.equal(await row.locator('strong').textContent(),'Мой трек');
 assert.equal(await row.locator('.profile-music-artist-v246').textContent(),track.artist);
 await page.waitForSelector('#status + .profile-music-v97[data-art-ready]');
 const box=await row.boundingBox();assert(box.x>=0&&box.x+box.width<=320&&box.width<=148&&box.height<=44);
 assert.equal(await disc.getAttribute('aria-expanded'),'false');
 assert(await controls.isHidden());
 assert(await controls.evaluate(n=>n.inert));
 const originalCover=await disc.locator('img').elementHandle(),before=await disc.boundingBox();
 await disc.click();assert.equal(await disc.getAttribute('aria-expanded'),'true');
 assert(await disc.evaluate(n=>n.getAnimations().some(a=>a.transitionProperty==='transform')),'The actual disc rotates, not a clone');
 await page.waitForFunction(()=>!document.querySelector('.profile-music-disc-v247').getAnimations().length);
 assert((await disc.boundingBox()).x>=before.x+7);
 assert(await originalCover.evaluate(n=>n===document.querySelector('.profile-music-disc-v247 img')));
 assert.match(await row.locator('.profile-music-ambient-v246').evaluate(n=>getComputedStyle(n).backdropFilter||getComputedStyle(n).webkitBackdropFilter),/blur\(7px\)/);
 assert.equal(await row.locator('.profile-music-remove-v97').count(),0);
 assert(await seek.isDisabled());
 assert.equal(await page.evaluate(()=>playCalls.length),0);
 await page.locator('.profile-music-play-v97').click();assert.equal(await page.evaluate(()=>playCalls.length),1);
 await page.evaluate(()=>progress());
 assert.equal(await page.locator('.profile-music-play-v97').getAttribute('data-state'),'pause');
 assert.equal(await row.getAttribute('data-playing'),'');
 assert.equal(await seek.inputValue(),'32');assert(!(await seek.isDisabled()));
 await seek.focus();await seek.press('End');
 assert.deepEqual(await page.evaluate(()=>seekCalls),[123]);
 await seek.press('Escape');await controls.waitFor({state:'hidden'});
 assert.equal(await disc.getAttribute('aria-expanded'),'false');
 assert(await disc.evaluate(n=>n===document.activeElement));
 assert.equal(await row.getAttribute('data-playing'),'','Closing the pill does not stop music');
 await page.emulateMedia({reducedMotion:'reduce'});await disc.click();
 assert.equal(await disc.evaluate(n=>n.getAnimations().length),0);
 await row.locator('.profile-music-play-v97').click();assert.equal(await page.evaluate(()=>pauses),1);
 await page.evaluate(()=>progress({time:123,paused:true}));
 assert.equal(await row.getAttribute('data-playing'),null);assert(!(await seek.isDisabled()));
 await page.evaluate(()=>progress({track:{url:'https://audio.example/different.mp3'}}));assert(await seek.isDisabled());
 const node=await page.locator('.profile-music-play-v97').elementHandle();await page.evaluate(()=>telechatProfileMusicV97.renderAfter(document.querySelector('#status'),me));assert(await node.evaluate(el=>el.isConnected));
 await page.evaluate(()=>{conflict=true;});
 assert.match(await page.evaluate(async()=>{try{await telechatProfileMusicV97.save(null);}catch(e){return e.message;}}),/успел измениться/);
 assert.equal(await page.evaluate(()=>telechatProfileMusicV97.getOwn().title),'Мой трек');
 await page.evaluate(()=>{conflict=false;failed=true;me.status=remoteStatus;});
 assert.match(await page.evaluate(async()=>{try{await telechatProfileMusicV97.save(null);}catch(e){return e.message;}}),/Сеть/);
 await page.evaluate(()=>{failed=false;});
 await page.evaluate(()=>telechatProfileMusicV97.renderAfter(document.querySelector('#editing'),me,{editable:true}));
 assert.equal(await row.locator('.profile-music-remove-v97').count(),0);
 await page.locator('#editing + .profile-music-v97 .profile-music-disc-v247').click();
 await page.locator('#editing + .profile-music-v97 .profile-music-remove-v97').click();await page.waitForFunction(()=>!document.querySelector('.profile-music-v97'));
 assert.equal(await page.evaluate(()=>telechatProfileMusicV97.getOwn()),null);
 assert.equal(await page.evaluate(()=>unpackProfileData(me.status).status),'свежий статус');
 await page.evaluate(()=>telechatProfileMusicV97.renderAfter(document.querySelector('#status'),{nick:'friend',status:'__telechat_profile_v1__:'+JSON.stringify({status:'Hi',music:{url:'https://audio.example/song.mp3',title:'<img src=x onerror=alert(1)>',duration:12}})}));
 assert.equal(await row.locator('.profile-music-copy-v97 img').count(),0);
 assert.equal(await row.locator('.profile-music-art-v246 img').getAttribute('src'),null);
 assert.equal(await page.locator('.profile-music-remove-v97').count(),0);
 await disc.click();
 await page.locator('.profile-music-play-v97').click();assert.equal(await page.evaluate(()=>playCalls[1][1]),'friend');
 assert.equal(await page.evaluate(()=>telechatProfileMusicV97.clean({url:'javascript:alert(1)'})),null);
 assert.equal(await page.evaluate(()=>telechatProfileMusicV97.clean({url:'data:audio/mp3;base64,AAAA'})),null);
 assert.equal(await page.evaluate(()=>telechatProfileMusicV97.clean({url:'https://user:password@example.com/a.mp3'})),null);
 assert.equal(await page.evaluate(()=>telechatProfileMusicV97.clean({url:'https://audio.example/song.mp3',cover_url:'javascript:alert(1)'}).cover_url),undefined);
 console.log('PASS: compact disc animation, stable cover, collapsed access, reduced motion, glass at 320px, playback and seek, edit-only removal, safe metadata.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
