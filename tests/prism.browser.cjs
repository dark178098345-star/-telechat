const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {fixtureClient}=require('./runtime-v180.browser.cjs');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
async function capture(browser,width){
  const phone=width<=600;
  const p=await browser.newPage({viewport:{width,height:phone?812:780},hasTouch:phone,isMobile:phone,serviceWorkers:'block'});
  p.setDefaultTimeout(15000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(fixtureClient);
  await p.addInitScript(()=>{
    localStorage.setItem('exstrachat.theme.v175.alice',JSON.stringify({presetVersion:279,theme:'sky'}));
    localStorage.setItem('exstrachat.comfort.v167.alice',JSON.stringify({color:'teal',density:'spacious',radius:8}));
    localStorage.setItem('exstrachat.gift-quality.v257.alice','2d');
    localStorage.setItem('exstrachat.interface-motion.v184.alice','off');
    localStorage.setItem('exstrachat.spell.v213.alice','off');
    localStorage.setItem('exstrachat.chat-prefs.v181.'+JSON.stringify(['alice','old-chat']),
      JSON.stringify({background:'ocean',sound:'pulse',color:'#3569b7',radius:10,density:'spacious'}));
  });
  await p.route('**/*',r=>{
    const url=new URL(r.request().url());
    if(url.hostname==='cdn.jsdelivr.net')return r.fulfill({contentType:'text/javascript',body:' '});
    if(url.hostname.endsWith('.supabase.co'))return r.fulfill({json:[]});
    if(url.hostname!=='app.test')return r.abort();
    const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return r.abort();
    return r.fulfill({contentType:types[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});
  });
  const snap=async name=>{
    await p.screenshot({animations:'disabled',path:path.join(root,'outputs','prism-'+width+'-'+name+'.png')});
  };
  await p.goto('https://app.test/');
  await p.waitForSelector('#auth-screen.active');
  await p.waitForSelector('body[data-theme-v175="amoled"]');
  await snap('login');
  await p.locator('#l-login').fill('alice');
  await p.locator('#l-pass').fill('fixture-only');
  await p.evaluate(()=>doLogin());
  await p.waitForSelector('#chat-screen.active');
  await p.waitForSelector('#whats-new-v181[open]');
  await p.locator('#whats-new-v181 button[data-close]').last().click();
  await p.locator('#whats-new-v181[open]').waitFor({state:'hidden'});
  await p.waitForSelector('#contacts-list .contact');
  await p.waitForSelector('#stories-strip-v115');
  await snap('home');
  if(!phone)assert.match(await p.locator('#empty-state').evaluate(e=>getComputedStyle(e).backgroundImage),/amoled-stars\.svg/);
  if(!phone)assert.equal(await p.locator('.sidebar-footer').evaluate(e=>getComputedStyle(e).backdropFilter),'none');
  const list=await p.locator('#contacts-list').boundingBox();
  const aligned=await p.locator('#contacts-list .contact').first().evaluate(row=>{
    const label=row.querySelector('.contact-name');
    const title=document.createTextNode('Длинное название группового чата '.repeat(4));
    const height=row.offsetHeight;
    label.prepend(title);
    const menu=row.querySelector('.chat-more-v52').getBoundingClientRect();
    const time=row.querySelector('.contact-time').getBoundingClientRect();
    const name=label.getBoundingClientRect();
    const ok=height===row.offsetHeight && label.scrollWidth>label.clientWidth &&
      name.right<=time.left+1 && time.right<=menu.left+1 && Math.abs(name.top-time.top)<=2;
    title.remove();
    return ok;
  });
  assert.ok(aligned,'Long chat names keep the timestamp, menu and row in place');
  if(!phone)await p.evaluate(()=>{
    const render=window.renderMessages,mark=window.markAsRead;
    window.renderMessages=async function(...args){
      window.renderMessages=render;
      await new Promise(resolve=>window.releaseHistory=resolve);
      return render.apply(this,args);
    };
    window.markAsRead=async function(...args){
      window.markAsRead=mark;
      await new Promise(resolve=>window.releaseRead=resolve);
      return mark.apply(this,args);
    };
  });
  await p.locator('#contacts-list .contact').first().click();
  if(!phone){
    await p.waitForFunction(()=>!!window.releaseHistory);
    const progress=p.locator('#active-chat > .chat-progress-v44:not(.older-v51)');
    await progress.waitFor({state:'visible'});
    assert.ok((await progress.boundingBox()).height<64,'A slow load has no full-screen overlay');
    await p.evaluate(()=>releaseHistory());
    await p.waitForFunction(()=>!!window.releaseRead);
    assert.ok(await progress.isHidden(),'Read receipts cannot cover visible messages');
    await p.evaluate(()=>releaseRead());
  }
  await p.waitForSelector('#messages .msg');
  const neutral=async selectors=>assert.deepEqual(await p.evaluate(selectors=>{
    const failures=[];
    for(const selector of selectors){
      const el=document.querySelector(selector);
      if(!el){failures.push('missing '+selector);continue;}
      const s=getComputedStyle(el);
      for(const c of [s.backgroundColor,s.borderTopColor]){
        if(new Set(c.match(/\d+/g).slice(0,3)).size>1)failures.push(selector+' '+c);
      }
      if(s.backgroundImage!=='none')failures.push(selector+' gradient');
    }
    return failures;
  },selectors),[]);
  await p.evaluate(()=>toggleChatSearch());
  await p.locator('#chat-search-inp').waitFor();
  if(!phone)await p.locator('#chat-identity').hover();
  await snap('search');
  await neutral(['#chat-identity','#chat-search-bar','#chat-search-inp']);
  assert.equal(await p.locator('#chat-search-bar > span:first-child').evaluate(el=>getComputedStyle(el).filter),'grayscale(1)');
  await p.evaluate(()=>{closeChatSearch();return openUserProfile('bob');});
  await p.locator('#profile-mute-v74').waitFor();
  await snap('privacy');
  await neutral(['#profile-mute-v74','#profile-mute-v74 span','#profile-block-v74','#shared-media-profile-v152']);
  await p.evaluate(()=>{closeUserProfile();telechatActivityV124.open();});
  await p.locator('#activity-dialog-v124[open]').waitFor();
  await p.locator('#stats-progress-v124').evaluate(el=>{el.value=40;});
  await snap('stats');
  await neutral(['#activity-dialog-v124','.stats-hero-v124','.stats-orbit-v124','.stats-grid-v124 section','.stats-storage-box-v124','.stats-refresh-v124']);
  assert.equal(await p.locator('#stats-progress-v124').evaluate(el=>getComputedStyle(el).appearance),'none');
  await p.evaluate(()=>document.querySelector('#activity-dialog-v124').close());
  await p.locator('#msg-input').fill('Привет!');
  await p.waitForSelector('#input-area .send-btn');
  await snap('chat');
  assert.match(await p.locator('#messages').evaluate(e=>getComputedStyle(e).backgroundImage),/amoled-moon\.svg/);
  assert.deepEqual(await p.evaluate(()=>{
    const {color,radius,density}=telechatComfortV167.getState();
    return [color,radius,density,exstraMotionV184.getState().mode,exstraGiftStagesV257.quality(),exstraSpellV213.state().enabled];
  }),['violet',24,'compact','full','3d',true]);
  assert.deepEqual(await p.evaluate(()=>exstraChatPreferencesV181.get('old-chat')),
    {color:'',background:'ocean',radius:0,density:'',sound:'pulse',bubble:''});
  assert.equal(await p.locator('#messages .msg.me .msg-bubble').last().evaluate(e=>getComputedStyle(e).borderTopLeftRadius),'24px');
  assert.deepEqual(await p.evaluate(()=>{
    const input=document.querySelector('#msg-input'),trail=document.querySelector('.typing-trail');
    const edit=type=>input.dispatchEvent(type?new InputEvent('input',{inputType:type,bubbles:true}):new Event('input',{bubbles:true}));
    input.value='Т';edit('insertText');
    const [glint]=trail.getAnimations();
    const replays=['insertText','insertText','insertFromPaste','deleteContentBackward',''].map((type,i)=>{
      glint.currentTime=90;
      input.value=['Те','Тес','Тест','Тес','Тес🙂'][i];edit(type);
      return trail.getAnimations().length===1&&trail.getAnimations()[0]===glint&&glint.currentTime===0;
    });
    input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));
    return replays;
  }),[true,true,true,true,true],'Every edit replays a single glint even during rapid typing');
  assert.equal(await p.locator('#messages').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(0, 0, 0)');
  assert.match(await p.locator('#messages').evaluate(e=>getComputedStyle(e).backgroundImage),/amoled-stars\.svg/);
  const area=await p.locator('#input-area').boundingBox();
  assert.ok(list.y<260,'Empty stories should leave room for the chat list');
  assert.ok(area.height<=90,'Compact composer');
  assert.ok((await p.locator('.chat-header').boundingBox()).height<=82,'One-line status');
  assert.ok(await p.locator('#msg-input').evaluate(e=>e.clientWidth>=130),'Input still usable');
  assert.ok(await p.locator('#messages').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'No horizontal scroll');
  assert.equal(await p.locator('.chat-main').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(0, 0, 0)');
  assert.equal(await p.locator('.chat-main').evaluate(e=>getComputedStyle(e).backgroundImage),'none');
  assert.equal(await p.locator('.send-btn').evaluate(e=>getComputedStyle(e).boxShadow),'none');
  assert.equal(await p.locator('#messages .msg.me .msg-bubble').last().evaluate(e=>getComputedStyle(e).backgroundImage),'none');
  await p.locator('#msg-input').fill('Тестовое многострочное сообщение с переносом. '.repeat(5));
  await snap('multi');
  const send=p.locator('#input-area .send-btn');
  const box=await send.boundingBox();
  assert.ok(box.x>=0 && box.x+box.width<=width+1 && box.y+box.height<=(phone?812:780),'Visible send button');
  await p.locator('#msg-input').fill('Привет!');
  await send.click();
  await p.locator('#messages .msg.me .msg-bubble').filter({hasText:'Привет!'}).first().waitFor();
  await p.evaluate(()=>setTheme('dark'));
  assert.ok(await p.locator('.chat-main').evaluate(e=>getComputedStyle(e).backgroundImage.includes('prism-v273.svg')));
  await p.evaluate(()=>setTheme('light'));
  await p.waitForSelector('body.theme-light');
  assert.ok(await p.locator('.chat-main').evaluate(e=>!getComputedStyle(e).backgroundImage.includes('prism-v273.svg')));
  await snap('light');
  await p.evaluate(()=>exstraChatPreferencesV181.open());
  await p.locator('#chat-background-v181').selectOption('ocean');
  await p.locator('#chat-custom-color-v181').evaluate(e=>{ e.value='#227755'; e.dispatchEvent(new Event('change')); });
  assert.ok(await p.locator('#messages').evaluate(e=>getComputedStyle(e).backgroundImage.includes('gradient')));
  assert.equal(await p.locator('#messages .msg.me .msg-bubble').last().evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(34, 119, 85)');
  await p.locator('#chat-settings-v181').evaluate(e=>e.close());
  await p.evaluate(()=>setTheme('amoled'));
  assert.match(await p.locator('#messages').evaluate(e=>getComputedStyle(e).backgroundImage),/amoled-stars\.svg/);
  assert.equal(await p.locator('#messages .msg.me .msg-bubble').last().evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(40, 40, 40)');
  assert.deepEqual(await p.evaluate(()=>{
    const failures=new Set();
    for(const el of document.querySelectorAll('#messages :is(.msg-time,.msg-check,.msg-bubble,.msg-sender-name),#input-area .composer-tool,#input-area .send-btn,#chat-status-text')){
      const s=getComputedStyle(el);
      for(const c of [s.color,s.backgroundColor]){
        const rgb=c.match(/\d+/g);
        if(rgb&&new Set(rgb.slice(0,3)).size>1)failures.add(el.className+' '+c);
      }
    }
    return [...failures];
  }),[]);
  await p.evaluate(()=>setTheme('light'));
  assert.ok(await p.locator('#messages').evaluate(e=>getComputedStyle(e).backgroundImage.includes('gradient')));
  assert.equal(await p.locator('#messages .msg.me .msg-bubble').last().evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(34, 119, 85)');
  await p.evaluate(()=>{setTheme('amoled');telechatMusicHubV117.open()});
  await p.waitForSelector('.mh-track-art');
  if(await p.locator('[data-intro-skip]').isVisible())await p.locator('[data-intro-skip]').click();
  await p.locator('.mh-intro-v118').waitFor({state:'hidden'});
  await snap('music');
  await p.evaluate(()=>telechatMusicHubV117.close());
  await p.evaluate(()=>openPanel('settings-panel'));
  await p.waitForSelector('#settings-panel.open');
  await snap('settings');
  await p.locator('[data-settings-section="appearance"]').click();
  await p.locator('[data-settings-section="effects"]').click();
  const emojiToggle=p.getByLabel('Анимации эмодзи',{exact:true});
  await emojiToggle.uncheck({timeout:4000});
  assert.equal(await p.evaluate(()=>telechatEmojiMotionV128.enabled()),false);
  await emojiToggle.check();
  await p.getByLabel('Анимации интерфейса',{exact:true}).selectOption('off');
  assert.equal(await p.evaluate(()=>exstraMotionV184.enabled()),false);
  await p.evaluate(()=>{window.exstraConfirm('Удалить чат?','Тест подтверждения','Удалить','remove')});
  const dialog=p.locator('dialog.ex-action-dialog[open]');
  await dialog.waitFor();
  assert.equal(await dialog.evaluate(e=>getComputedStyle(e).getPropertyValue('--tone').trim()),'#ed5776');
  await p.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  console.log(width,'OK, list starts at',Math.round(list.y),'composer',area.height);
  await p.close();
}
(async()=>{
  const b=await chromium.launch({channel:'msedge'});
  try{await Promise.all((process.argv.slice(2).length?process.argv.slice(2).map(Number):[1280,390]).map(w=>capture(b,w)))}
  finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
