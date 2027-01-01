const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{fixtureClient}=require('./runtime-v180.browser.cjs');
const root=path.resolve(__dirname,'..');
(async()=>{
 const b=await chromium.launch({channel:'msedge'});
 try{
  const p=await b.newPage({viewport:{width:1280,height:820},serviceWorkers:'block'});
  p.setDefaultTimeout(6000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(fixtureClient,{secondChat:true});
  await p.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.hostname.endsWith('.supabase.co'))return r.fulfill({json:[]});
   if(u.hostname==='cdn.jsdelivr.net')return r.fulfill({contentType:'application/javascript',body:' '});
   const f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
   if(u.hostname!=='app.test'||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
   const type={'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json'};
   return r.fulfill({contentType:type[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(f)});
  });
  await p.goto('https://app.test/');
  await p.locator('#l-login').fill('alice');
  await p.locator('#l-pass').fill('fixture-only');
  await p.evaluate(()=>doLogin());
  await p.waitForSelector('#whats-new-v181[open]');
  await p.addLocatorHandler(p.locator('#whats-new-v181[open]'),async()=>p.locator('#whats-new-v181 button[data-close]').last().click());
  await p.locator('[data-nav="profile"]').click();
  const view=p.locator('[data-pq="view"]');
  await view.click();
  await p.waitForSelector('#user-profile-modal.show[data-flight-profile]');
  assert(await p.evaluate(()=>document.documentElement.hasAttribute('data-flight-locked')));
  await p.waitForFunction(()=>document.getAnimations().some(a=>a.animationName==='flight-move'));
  await p.waitForFunction(()=>!document.documentElement.hasAttribute('data-flight'));
  await p.keyboard.press('Escape');
  await view.waitFor();
  await p.waitForFunction(()=>!document.documentElement.hasAttribute('data-flight'));
  assert(await view.evaluate(e=>e===document.activeElement));
  assert(!await p.evaluate(()=>document.documentElement.hasAttribute('data-flight-locked')));
  await p.locator('.pq-close').click();
  const row=p.locator('#contacts-list .contact[data-chat-kind="private"]').first();
  const checkProfile=async(source,close)=>{
    await source.click();
    await p.waitForSelector('#user-profile-modal.show[data-flight-profile]');
    await p.waitForFunction(()=>!document.documentElement.hasAttribute('data-flight'));
    await close();
    await p.locator('#user-profile-modal.show').waitFor({state:'hidden'});
    await p.waitForFunction(()=>!document.documentElement.hasAttribute('data-flight'));
  };
  await checkProfile(row.locator('.av').first(),()=>p.locator('.user-profile-close').click());
  await row.locator('.contact-name').click();
  await p.waitForSelector('.message-avatar-v189');
  await checkProfile(p.locator('#chat-av'),()=>p.mouse.click(8,8));
  await checkProfile(p.locator('.message-avatar-v189').last(),()=>p.keyboard.press('Escape'));
  const settle=()=>p.waitForFunction(()=>!document.documentElement.hasAttribute('data-flight'));
  const emoji=p.locator('[onclick*="toggleEmojiPicker"]').first();
  await emoji.click();
  await p.waitForSelector('#emoji-picker.open');
  await p.keyboard.press('Escape');
  await p.evaluate(()=>{
    const img=document.createElement('img');
    img.src='./branding/logo-v178-128.webp';img.id='fixture-photo';
    img.style='position:fixed;left:20px;top:40px;width:60px;height:60px';
    document.body.append(img);
    exstraFlight.surface('photo',img,()=>openMediaViewer(img.src));
  });
  await p.waitForSelector('#media-viewer.show');
  await settle();
  const swipe=(x,y)=>p.evaluate(([x,y])=>{
    const el=document.querySelector('#media-viewer-image');
    for(const [name,a,b] of [['touchstart',0,0],['touchend',x,y]]){
      const event=new Event(name,{bubbles:true});
      event.touches=event.changedTouches=[{clientX:a,clientY:b}];el.dispatchEvent(event);
    }
  },[x,y]);
  await swipe(110,8);
  assert(await p.locator('#media-viewer').isVisible());
  await swipe(5,120);
  await p.locator('#media-viewer').waitFor({state:'hidden'});
  await settle();
  await p.evaluate(()=>{
    const player=document.createElement('video');player.src='data:video/mp4;base64,AAAA';
    document.body.append(player);
    exstraFlight.video(document.getElementById('fixture-photo'),player);
  });
  await p.waitForSelector('#flight-video[open] video');
  await settle();
  await p.keyboard.press('Escape');
  await p.locator('#flight-video').waitFor({state:'hidden'});
  await settle();
  await p.locator('#active-chat .back-btn').click();
  await p.locator('#active-chat').waitFor({state:'hidden'});
  await p.waitForSelector('#contacts-list .contact[data-nick="eve"]');
  const switches=await p.evaluate(async()=>{
    const host=document.getElementById('active-chat'),box=document.getElementById('messages');
    const pick=nick=>document.querySelector('#contacts-list .contact[data-nick="'+nick+'"] .contact-name').click();
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    const frames=[];
    pick('bob');
    const entry=host.getAnimations().length;
    const movesPane=host.getAnimations().some(a=>a.effect.getKeyframes().some(f=>f.transform||f.clipPath));
    for(const delay of [50,500,500,500,500,110,110,110,110]){
      await sleep(delay);
      pick(frames.length%2?'bob':'eve');
      await new Promise(requestAnimationFrame);
      frames.push([host.getAnimations().length,+getComputedStyle(host).opacity]);
    }
    await sleep(500);
    const last=box.dataset.chatKeyV51;
    host.querySelector('.back-btn').click();
    await sleep(50);
    pick('bob');
    return {entry,movesPane,frames,last};
  });
  console.log('Chat transitions:',switches);
  assert(switches.entry>0);
  assert.equal(switches.movesPane,false,'Desktop history fades in without moving the chat pane');
  assert(switches.frames.every(([animations,opacity])=>animations===0&&opacity===1));
  assert.equal(switches.last,'alice_eve');
  await p.waitForFunction(()=>currentChat==='bob'&&document.getElementById('messages').dataset.chatKeyV51==='alice_bob');
  await p.waitForTimeout(480);
  assert(await p.locator('#active-chat:not([data-await-chat]) #messages .msg').last().isVisible());
  assert.equal(await p.locator('.flight-shell').count(),0);
  assert(!await p.evaluate(()=>document.documentElement.hasAttribute('data-flight-locked')));
  await p.evaluate(()=>{
    const original=sb.channel;
    sb.channel=function(...args){
      const channel=original.apply(this,args),on=channel.on;
      channel.on=function(event,filter,callback){
        if(filter.event==='composer-activity-v65')window.fixtureActivity=callback;
        return on.apply(this,arguments);
      };
      return channel;
    };
    subscribeTyping();
    sb.channel=original;
  });
  for(const width of [1280,390]){
    await p.setViewportSize({width,height:820});
    const style=await p.evaluate(()=>{
      fixtureActivity({payload:{chat_key:conversationKey(),nick:'bob',mode:'typing',ts:Date.now()}});
      telechatPresenceV120.paintHeader();
      const n=document.querySelector('#chat-status-text'),s=getComputedStyle(n),dot=getComputedStyle(n.querySelector('.typing-dots span'));
      return [n.textContent,s.color,dot.backgroundColor,s.backgroundColor,n.offsetHeight,n.offsetWidth];
    });
    console.log('Typing:',width,style);
    const [label,color,dot,background,height,w]=style;
    assert.equal(label,'печатает');
    assert.equal(color,dot);
    const [r,g,b]=color.match(/\d+/g).map(Number);
    assert(g>r&&g>b);
    assert.equal(background,'rgba(0, 0, 0, 0)');
    assert(height>0&&height<=16&&w>0&&w<90);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: shared profile and return');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
