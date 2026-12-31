const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'no-preference'});
    p.setDefaultTimeout(5000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{
      const file=new URL(r.request().url()).pathname.slice(1);
      return ['call-sakura.svg','branding/logo-v178-128.webp'].includes(file)
        ? r.fulfill({path:path.join(root,file)}) : r.abort();
    });
    const html=read('index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
      .replace(/<link\b[^>]*href="([^"?]+)[^"]*"[^>]*>/gi,(_,f)=>f.endsWith('.css')?'<style>'+read(f)+'</style>':'')
      .replace('<head>','<head><base href="https://fixture.test/">');
    await p.setContent(html);
    await p.evaluate(()=>{
      document.getElementById('startup-loader')?.remove();
      document.getElementById('auth-screen')?.classList.remove('active');
      Object.assign(window,{me:null,currentRoom:null,currentChat:'bob',userCache:{},avatarMarkup:u=>u.name[0],
        messagePreviewText:t=>t,renderMessageContent:t=>t,unpackMedia:()=>null,escHtml:String,
        getUser:async nick=>({nick,name:'Максим'}),showToast:()=>{}});
      for(const k of ['doLogin','openChat','openRoom','goBack','renderMessages','renderContacts'])window[k]=async()=>{};
    });
    for(const f of ['ui-symbols-v125.js','voice-calls-v32.js','call-chat-v152.js']){
      await p.addScriptTag({content:read(f).replace('window.telechatCallsV31=window.telechatCallsV32;',
        'window.testVoice=(s,n)=>startSpeakingMeterV32(s,memberDomIdV32(n),n);')});
    }
    await p.evaluate(async()=>{
      me={nick:'alice',name:'Алиса'};
      await telechatCallsV32.preview('active','bob');
      const ctx=new AudioContext(),out=ctx.createMediaStreamDestination(),tone=ctx.createOscillator();
      window.signal=ctx.createGain();
      tone.connect(signal).connect(out);tone.start();await ctx.resume();
      testVoice(out.stream,'bob');
    });
    const portrait=p.locator('#call-member-bob .voice-call-avatar');
    await p.waitForSelector('#call-member-bob.speaking');
    const pose=()=>portrait.evaluate(e=>getComputedStyle(e).transform);
    const a=await pose();
    await p.waitForTimeout(1800);
    assert.notEqual(a,await pose());
    assert.equal(await p.locator('#call-member-alice.speaking').count(),0);
    for(const width of [390,1280,320]){
      await p.setViewportSize({width,height:width===320?568:844});
      await p.screenshot({path:path.join(root,'outputs','call-290-'+width+'.png')});
      const dots=p.locator('#voice-call-parties .voice-call-connector-dot:visible');
      assert.equal(await dots.count(),3);
      const b=await dots.nth(1).boundingBox();
      assert(Math.abs(b.x+b.width/2-width/2)<10);
    }
    assert(await p.locator('.voice-call-brand img').evaluate(e=>e.naturalWidth>0));
    assert(await p.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('call-sakura.svg')&&r.duration>=0)));
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.waitForFunction(()=>!document.querySelector('#call-member-bob .voice-call-avatar').style.transform);
    assert.equal(await p.locator('.call-bough').first().evaluate(e=>getComputedStyle(e).animationName),'none');
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.evaluate(()=>minimizeCallV32());
    assert.equal(await p.locator('#call-member-bob.speaking').count(),0);
    await p.evaluate(()=>restoreCallV32());
    await p.waitForSelector('#call-member-bob.speaking');
    await p.evaluate(()=>{signal.gain.value=0;});
    await p.waitForFunction(()=>!document.querySelector('#call-member-bob.speaking')&&!document.querySelector('#call-member-bob .voice-call-avatar').style.transform);
    await p.evaluate(()=>telechatCallsV32.closePreview());
    await p.evaluate(async()=>{
      await telechatCallsV32.preview('active','bob',true);
      const ctx=signal.context;
      window.voices=['alice','bob','tele'].map(nick=>{
        const out=ctx.createMediaStreamDestination(),gain=ctx.createGain(),tone=ctx.createOscillator();
        gain.gain.value=nick==='tele'?0:.35;
        tone.connect(gain).connect(out);tone.start();testVoice(out.stream,nick);
        return gain;
      });
    });
    await p.waitForFunction(()=>document.querySelectorAll('.group-call .speaking').length===2);
    const poses=()=>p.evaluate(()=>['alice','bob','tele'].map(nick=>
      getComputedStyle(document.querySelector('#call-member-'+nick+' .voice-call-avatar')).transform));
    const before=await poses();
    await p.waitForTimeout(85);
    const after=await poses();
    assert.notEqual(before[0],after[0]);
    assert.notEqual(before[1],after[1]);
    assert.equal(after[2],'none');
    await p.evaluate(()=>{voices[0].gain.value=voices[1].gain.value=0;voices[2].gain.value=.35;});
    await p.waitForFunction(()=>document.querySelector('#call-member-tele.speaking') &&
      [...document.querySelectorAll('.group-call .voice-call-avatar')].filter(e=>e.style.transform).length===1);
    assert.deepEqual((await poses()).slice(0,2),['none','none']);
    await p.evaluate(()=>telechatCallsV32.closePreview());
    assert.deepEqual(errors,[]);
    console.log('PASS call: voice, silence, reduced motion, minimize, restore, dots and sakura');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
