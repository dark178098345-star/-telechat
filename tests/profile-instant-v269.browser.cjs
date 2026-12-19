'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{fixtureClient}=require('./runtime-v180.browser.cjs');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html; charset=utf-8','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'};
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:840},isMobile:width<600,hasTouch:width<600,serviceWorkers:'block',reducedMotion:'no-preference'});
  await context.addInitScript(fixtureClient);
  await context.addInitScript(()=>{for(const nick of ['alice','creator'])localStorage.setItem('exstrachat.release-notes.v1.'+nick,'{"auto":false}');});
  await context.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.hostname==='cdn.jsdelivr.net')return r.fulfill({contentType:'application/javascript',body:''});
   if(u.hostname.endsWith('.supabase.co'))return r.fulfill({contentType:'application/json',body:'[]'});
   if(u.hostname!=='app.test')return r.abort();
   const file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return r.abort();
   return r.fulfill({contentType:types[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});
  });
  const p=await context.newPage(),errors=[];p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(e.message));
  await p.goto('https://app.test/');await p.evaluate(async()=>{
   document.getElementById('l-login').value='alice';document.getElementById('l-pass').value='fixture-only';await doLogin();
   document.querySelector('#whats-new-v181[open]')?.close();await openChat('bob');
   const from=sb.from.bind(sb);
   let release;const wait=new Promise(done=>release=done);
   window.finishFollowers=release;
   sb.from=table=>{
    const q=from(table);
    if(table!=='user_follows')return q;
    const then=q.then.bind(q);
    q.then=(ok,fail)=>wait.then(()=>then(ok,fail));
    return q;
   };
   window.profileTrace=()=>{
    const element=id=>document.getElementById(id),card=document.querySelector('.user-profile-card');
    const box=card.getBoundingClientRect(),shown=id=>!!element(id)?.getClientRects().length;
    return {visible:shown('user-profile-modal'),media:shown('shared-media-profile-v152'),privacy:shown('user-profile-privacy-v74'),
     name:element('view-profile-name').textContent,h:Math.round(box.height),top:Math.round(box.top),scroll:card.scrollTop,
     motion:card.getAnimations({subtree:true}).filter(a=>a.effect.target===card||a.effect.target===element('view-profile-name')).map(a=>a.effect.getTiming().duration)};
   };
   window.traceOpen=async nick=>{
    const t=performance.now();window.opened=openUserProfile(nick);
    const sync=Math.round(performance.now()-t);
    const immediate=profileTrace();
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    return {sync,immediate,twoFrames:Math.round(performance.now()-t),frame:profileTrace()};
   };
  });
  await p.waitForTimeout(1000);
  if(process.argv.includes('--trace'))await p.evaluate(()=>{
   window.slow=[];
   new PerformanceObserver(list=>{for(const x of list.getEntries())slow.push([x.duration,x.scripts.map(t=>[t.sourceURL.split('/').at(-1),t.sourceFunctionName,t.invoker,Math.round(t.duration),Math.round(t.forcedStyleAndLayoutDuration)]).sort((a,b)=>b[3]-a[3]).slice(0,3)]);}).observe({type:'long-animation-frame'});
  });
  const first=await p.evaluate(()=>traceOpen('bob'));
  await p.waitForTimeout(400);
  const during=await p.evaluate(()=>profileTrace());
  const after=await p.evaluate(async()=>{finishFollowers();await opened;return profileTrace();});
  const warm=await p.evaluate(async()=>{closeUserProfile();const r=await traceOpen('bob');await opened;return r;});
  const self=await p.evaluate(async()=>{const r=await traceOpen('alice');await opened;return r.immediate;});
  console.log(JSON.stringify({width,first,during,after,warm,self}));
  if(process.argv.includes('--trace'))console.log(await p.evaluate(()=>JSON.stringify(slow.slice(-6))));
  if(!process.argv.includes('--baseline')){
   assert(first.immediate.visible&&first.immediate.privacy&&first.immediate.media);
   assert(during.privacy&&during.media);
   assert.equal(after.h,during.h,'Follower request should not resize the card');
   assert.equal(after.top,first.immediate.top,'Card should keep its initial position');
   assert(warm.immediate.visible&&warm.immediate.media);
   assert(!self.media&&!self.privacy,'No stale private chat controls on own profile');
   const race=await p.evaluate(async()=>{
    const from=sb.from;
    let release;
    const wait=new Promise(done=>release=done);
    sb.from=table=>{
     const q=from(table);
     if(table!=='users')return q;
     const eq=q.eq;
     q.eq=(field,value)=>{
      if(field==='nick'&&value==='coldpeer')q.maybeSingle=()=>wait;
      return eq(field,value);
     };
     return q;
    };
    const delayed=openUserProfile('coldpeer');
    const loading=document.querySelector('.user-profile-card').getAttribute('aria-busy');
    const own=openUserProfile('alice');
    release({data:{nick:'coldpeer',name:'Cold peer',role:'admin',status:'',bio:'Late'}});
    await Promise.all([delayed,own]);
    sb.from=from;
    return {loading,...profileTrace()};
   });
   assert.equal(race.loading,'true');
   assert.equal(race.name,self.name);
   assert(!race.media&&!race.privacy,'Late profile must not change the active card');
   assert.deepEqual(errors,[]);
  }
  await context.close();
 }}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
