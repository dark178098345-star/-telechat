const fs = require('node:fs');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const read = file => fs.readFileSync(require('node:path').join(__dirname,'..',file),'utf8');

(async () => {
  const browser = await chromium.launch({channel:'msedge',headless:true});
  try {
    const p = await browser.newPage();
    await p.route('https://fixture.test/',r=>r.fulfill({contentType:'text/html',body:'<body></body>'}));
    await p.goto('https://fixture.test/');
    await p.setContent('<style>#contacts-list{height:360px;overflow:auto}.av,video,#cover{display:block;height:60px;width:60px}</style><div id="contacts-list"></div><div id="cover"></div>');
    const html = read('index.html');
    await p.addScriptTag({content:`
      const me={nick:'test'}, userCache={}, PROFILE_BANNER_PRESETS=[];
      const getAvatarPhoto=()=>"", canUseProfileVideo=()=>true, safeMediaUrl=String, escapeMediaAttribute=String;
      let avatarMarkup=()=>'', normalizeProfileBanner=String, applyProfileBanner=()=>{};
      `+html.slice(html.indexOf('const avatarMarkupBeforeVideo='),html.indexOf('const selectProfileBannerBeforeVideo='))});
    await p.addScriptTag({content:read('viewport-performance-v124.js')});
    await p.evaluate(async()=>{
      // Two VP8 frames from the browser encoder, in a minimal WebM container.
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=32;
      const ctx=canvas.getContext('2d');
      function frame(color,time) {
        ctx.fillStyle=color;ctx.fillRect(0,0,32,32);
        const data=atob(canvas.toDataURL('image/webp',.75).split(',')[1]);
        const pos=data.indexOf('VP8 ');
        if(pos<0)throw Error('No VP8 data');
        const vp8=Array.from(data.slice(pos+8,pos+8+data.charCodeAt(pos+4)),s=>s.charCodeAt(0));
        return [0xa3,0x80+4+vp8.length,0x81,0,time,0x80,...vp8];
      }
      const header='1a45dfa39f4286810142f7810142f2810442f381084282847765626d428781024285810218538067ff1549a966872ad7b1830f42401654ae6b9bae99d7810173c581018381018685565f565038e086b08120ba81201f43b675ffe78100';
      const blob=new Blob([Uint8Array.from([...header.match(/../g).map(h=>parseInt(h,16)),...frame('black',0),...frame('white',200)])],{type:'video/webm'});
      window.list=document.querySelector('#contacts-list');
      window.starts=new Set();
      document.addEventListener('loadstart',e=>{if(list.contains(e.target))starts.add(e.target);},true);
      list.innerHTML=Array.from({length:80},(_,i)=>'<div class="av">'+avatarMarkup({nick:'test'+i,avatar_video:URL.createObjectURL(blob)})+'</div>').join('');
      const cover=document.querySelector('#cover'), url='video:'+URL.createObjectURL(blob);
      applyProfileBanner(cover,url);
      window.first=cover.firstChild;
      applyProfileBanner(cover,url);
    });
    await p.waitForFunction(()=>list.querySelector('video').readyState>=2 && document.querySelector('#cover video').readyState>=2,null,{timeout:5000});
    await p.waitForTimeout(300);
    const before=await p.evaluate(()=>({starts:starts.size,stableBanner:first===document.querySelector('#cover video')}));
    const frames=await p.evaluate(async()=>{
      const times=[];
      for(let i=0;i<=60;i++){
        times.push(await new Promise(requestAnimationFrame));
        list.scrollTop=i*60;
      }
      return times.slice(1).map((t,i)=>t-times[i]);
    });
    await p.waitForTimeout(550);
    const after=await p.evaluate(()=>({starts:starts.size,playing:[...list.querySelectorAll('video')].flatMap((v,i)=>v.paused?[]:[i])}));
    console.log({before,after,framesOver25ms:frames.filter(v=>v>25).length,maxFrameMs:Math.round(Math.max(...frames))});
    assert.ok(before.starts>=6 && before.starts<=10);
    assert.ok(before.stableBanner);
    assert.deepEqual(after.playing,[60,61,62,63,64,65]);
    assert.ok(after.starts<30);
    const setBackground=background=>p.evaluate(value=>dispatchEvent(new CustomEvent('telechat-native-visibility',{detail:{background:value}})),background);
    await setBackground(true);
    assert.ok(await p.evaluate(()=>[...document.querySelectorAll('video')].every(v=>v.paused)));
    await setBackground(false);
    await p.waitForFunction(()=>!first.paused&&!list.children[60].firstChild.paused,null,{timeout:3000});
    await p.evaluate(()=>{list.scrollTop=0;});
    await p.waitForFunction(()=>!list.firstChild.firstChild.paused,null,{timeout:3000});
    assert.equal(await p.evaluate(()=>starts.size),after.starts);
    await p.evaluate(()=>applyProfileBanner(document.querySelector('#cover'),''));
    assert.equal(await p.locator('#cover video').count(),0);
    await p.evaluate(()=>list.replaceChildren());
    assert.equal(await p.evaluate(()=>telechatViewportV124.info().tracked),0);
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
