'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{fixtureClient}=require('./runtime-v180.browser.cjs');
const root=path.resolve(__dirname,'..'),handle='#view-profile-nick',badge=handle+' .profile-gender-badge-v260';
const wait={state:'visible',timeout:3500};
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const width of [320,1440]){
   const context=await browser.newContext({viewport:{width,height:860},serviceWorkers:'block',hasTouch:width<500,isMobile:width<500});
   await context.addInitScript(fixtureClient);
   await context.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.hostname==='cdn.jsdelivr.net')return r.fulfill({contentType:'application/javascript',body:''});
    if(u.hostname.endsWith('.supabase.co'))return r.fulfill({contentType:'application/json',body:'[]'});
    if(u.hostname!=='app.test')return r.abort();
    const file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return r.abort();
    return r.fulfill({contentType:{'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'}[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});
   });
   const p=await context.newPage(),errors=[];p.setDefaultTimeout(6500);p.on('pageerror',error=>errors.push(error.message));
   await p.goto('https://app.test/');await p.evaluate(async()=>{
    fixtureProfileStatus('alice','__telechat_profile_v1__:'+JSON.stringify({status:'Старый статус',music:{url:'https://audio.test/song.mp3',title:'Тестовый трек'}}));
    fixtureProfileStatus('bob','__telechat_profile_v1__:'+JSON.stringify({status:'Готов',genderBadge:'male'}));
    document.getElementById('l-login').value='alice';document.getElementById('l-pass').value='fixture-only';await doLogin();
    exstraMotionV184.set('full');
    const from=sb.from.bind(sb);window.profileWrites=[];
    sb.from=function(table){
     const q=from(table);if(table!=='users')return q;
     return new Proxy(q,{get(target,key){
      if(key==='update')return patch=>{
       if(!Object.hasOwn(patch,'status'))return target.update(patch);
       profileWrites.push(patch);const chain={eq(){return chain;},select(){return chain;},maybeSingle:async()=>{
        fixtureProfileStatus('alice',patch.status);return {data:{nick:'alice',status:patch.status},error:null};
       }};return chain;
      };
      const v=target[key];return typeof v==='function'?v.bind(target):v;
     }});
    };
   });
   await p.evaluate(()=>openUserProfile('alice'));
   assert.equal(await p.locator(badge).count(),0,'Unspecified profile does not show a symbol');
   await p.evaluate(()=>{closeUserProfile();document.querySelector('#whats-new-v181[open]')?.close();buildProfPanel();openPanel('profile-panel');});
   const field=p.locator('.profile-gender-options-v260');
   if(await p.locator('#profile-pane-style-v88 .profile-gender-options-v260').count()){
    await p.getByRole('tab',{name:'Оформление'}).click();
    const details=field.locator('xpath=ancestor::details');
    if(await details.getAttribute('open')===null)await details.locator('summary').click();
   }
   assert(await field.getByRole('radio',{name:'Не показывать'}).isChecked());
   await field.getByRole('radio',{name:'Женский'}).check();
   await p.evaluate(()=>{document.getElementById('prof-status-inp').value='Новый статус';return saveProfile();});
   assert.deepEqual(await p.evaluate(()=>{
    const status=JSON.parse(profileWrites[0].status.split('__telechat_profile_v1__:')[1]);
    return {writes:profileWrites.length,kind:status.genderBadge,status:status.status,music:status.music.title};
   }),{writes:1,kind:'female',status:'Новый статус',music:'Тестовый трек'});
   await p.evaluate(()=>openUserProfile('alice'));
   const glyph=p.locator(badge);
   await glyph.waitFor(wait);assert.equal(await glyph.getAttribute('data-gender'),'female');
   assert.equal(await glyph.locator('i').first().evaluate(i=>getComputedStyle(i).animationName),'none');
   await p.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=1;canvas.height=1;canvas.getContext('2d').fillRect(0,0,1,1);
    const state={premium:true,forever:true,badge:canvas.toDataURL('image/png')};
    dispatchEvent(new CustomEvent('exstra-wallet-updated-v197',{detail:{nick:'alice',state}}));
    // Both profile render paths are allowed to request the badge, in any order.
    exstraIdentityV197.paint(document.getElementById('view-profile-nick-text'),'alice');
    exstraIdentityV197.paint(document.getElementById('view-profile-nick'),'alice');
   });
   assert.equal(await p.locator(handle+' .nickname-badge-v197').count(),1,'One Premium badge even with both render paths');
   assert.equal(await p.locator(handle+' > .nickname-badge-v197 + .profile-gender-badge-v260').count(),1,'Personal and gender badges remain separate');
   assert.deepEqual(await glyph.locator('i').first().evaluate(i=>({
    premium:i.closest('#view-profile-nick').hasAttribute('data-gender-premium-v260'),
    animation:getComputedStyle(i).animationName,
    policy:document.body.dataset.uiMotionV184
   })),{premium:true,animation:'profile-gender-drift-v260',policy:'full'});
   const rect=await glyph.boundingBox();assert(rect.width<=18&&rect.height<=18&&rect.x>=0&&rect.x+rect.width<=width);
   await p.emulateMedia({reducedMotion:'reduce'});
   assert.equal(await glyph.locator('i').first().evaluate(i=>getComputedStyle(i).animationName),'none');
   await p.emulateMedia({reducedMotion:'no-preference'});
   await p.evaluate(()=>dispatchEvent(new CustomEvent('telechat-native-visibility',{detail:{background:true}})));
   assert.equal(await glyph.locator('i').first().evaluate(i=>getComputedStyle(i).animationName),'none');
   await p.evaluate(()=>dispatchEvent(new CustomEvent('telechat-native-visibility',{detail:{background:false}})));
   await p.evaluate(()=>dispatchEvent(new CustomEvent('exstra-wallet-updated-v197',{detail:{nick:'alice',state:{premium:true,forever:false,until:new Date(Date.now()-500).toISOString()}}})));
   assert.equal(await p.locator(handle).getAttribute('data-gender-premium-v260'),null,'Expired VIP leaves the basic symbol');
   await p.evaluate(()=>openUserProfile('bob'));
   await p.waitForFunction(()=>document.querySelector('#view-profile-nick [data-gender=male]')&&document.getElementById('view-profile-nick').hasAttribute('data-gender-premium-v260'));
   assert.equal(await p.locator(badge).count(),1,'Switching profiles does not duplicate symbols');
   await p.evaluate(()=>{closeUserProfile();buildProfPanel();openPanel('profile-panel');});
   if(await p.locator('#profile-pane-style-v88 .profile-gender-options-v260').count())await p.getByRole('tab',{name:'Оформление'}).click();
   assert(await field.getByRole('radio',{name:'Женский'}).isChecked(),'Saved choice survives editor reopen');
   await field.getByRole('radio',{name:'Не показывать'}).check();
   await p.evaluate(()=>saveProfile());
   assert.equal(await p.evaluate(()=>JSON.parse(me.status.split('__telechat_profile_v1__:')[1]).genderBadge),undefined);
   await p.evaluate(()=>openUserProfile('alice'));
   assert.equal(await p.locator(badge).count(),0);
   assert.equal(await p.evaluate(()=>exstraGenderBadgeV260.encode('plain',{status:'__telechat_profile_v1__:{"genderBadge":"spoof"}'})),'plain','Unknown profile values stay hidden');
   assert.deepEqual(errors,[]);await context.close();
  }
  console.log('PASS profile gender badge: opt-in/hide, profile and music persistence, public Premium and expiry, background and reduced motion, phone and desktop.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
