const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,webkit,devices}=require('playwright'),{fixture}=require('./phone-shell-v159.browser.cjs');
const root=path.resolve(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,file),'utf8');
async function setup(browser,mobile,options={}){
 const {p,errors}=await fixture(browser,mobile?390:1440,850,mobile,false,options);
 await p.evaluate(mobile=>{
  window.chatKey=(a,b)=>[a,b].sort().join('_');
  document.querySelectorAll('.contact[data-contact-nick]').forEach(row=>{
   row.dataset.nick=row.dataset.contactNick;row.dataset.chatKey=chatKey(me.nick,row.dataset.nick);row.dataset.chatKind='private';
  });
  const room=document.querySelector('[data-nick=friend3]');Object.assign(room.dataset,{chatKey:'room_demo',chatKind:'room',roomId:'demo'});
  const music=document.createElement('button');music.className='music-entry-v96';music.textContent='Музыка';document.querySelector('.sidebar-top').append(music);
  window.exstraWalletUIV197={open:()=>calls.push('wallet')};window.telechatMusicHubV117={open:()=>calls.push('music')};
  if(!mobile){window.telechatDesktop={isDesktop:true,browserVersion:3};window.exstraBrowserV202={open:()=>calls.push('sites')};}
  window.peekRequests=[];window.peekSlow=false;window.roomAllowed=false;
  const original=sb.from.bind(sb);sb.from=table=>{
   if(!['messages','room_members'].includes(table))return original(table);
   const filters={};let signal;const q={select(){return q},eq(name,value){filters[name]=value;return q},order(){return q},limit(n){filters.limit=n;return q},maybeSingle(){return q},abortSignal(s){signal=s;return q},async then(resolve){
    peekRequests.push({table,filters});
    if(peekSlow){await new Promise(r=>setTimeout(r,300));if(signal?.aborted){calls.push('aborted');return resolve({error:Error('aborted')});}}
    if(table==='room_members')return resolve({data:roomAllowed?{room_id:'demo'}:null});
    const now=Date.now();return resolve({data:[{from_nick:me.nick,text:'Моё сообщение',ts:now},{from_nick:'friend0',text:'<img src=x onerror=alert(1)>',ts:now-5}]});
   }};return q;
  };
 },mobile);
 for(const file of ['navigation-readers-v109.js','chat-actions-v52.js','chat-preview-v243.js','nav-shortcuts-v243.js'])await p.addScriptTag({content:read(file)});
 await p.evaluate(()=>telechatApplySidebarCustomV52());
 return {p,errors};
}
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const {p,errors}=await setup(browser,false);
  const first=p.locator('[data-nick=friend0]'),peek=p.locator('#exstra-chat-peek-v243');
  await first.getByText('Максим').click({button:'right'});await peek.locator('article').first().waitFor();
  assert.equal(await peek.locator('article').count(),2);assert.equal(await peek.locator('img').count(),0);
  assert.equal(await peek.locator('article p').first().textContent(),'<img src=x onerror=alert(1)>');
  assert.equal(await p.evaluate(()=>currentChat),null);
  assert.deepEqual(await p.evaluate(()=>peekRequests),[{table:'messages',filters:{chat_key:'creator_friend0',deleted:false,limit:6}}]);
  await peek.screenshot({path:path.join(root,'outputs/chat-preview-v243-desktop.png')});
  await peek.locator('[data-peek-actions]').click();
  assert(await p.locator('#chat-actions-v52 [data-action=rename]').isVisible());
  await p.locator('#chat-actions-v52 [data-action=peek]').click();
  await peek.locator('[data-peek-open]').click();assert.equal(await p.evaluate(()=>currentChat),'friend0');
  await p.evaluate(()=>goBack());
  await p.locator('[data-room-id=demo] .contact-name').click({button:'right'});
  await peek.getByText('Нет доступа к этому чату.').waitFor();
  assert.equal(await p.evaluate(()=>peekRequests.at(-1).table),'room_members');await p.keyboard.press('Escape');
  await p.evaluate(()=>{roomAllowed=true;peekSlow=true;});
  await p.locator('[data-room-id=demo] .contact-name').click({button:'right'});
  await p.waitForFunction(()=>peekRequests.filter(r=>r.table==='room_members').length===2);
  await p.evaluate(()=>{me={nick:'second',name:'Другой'};window.dispatchEvent(new Event('telechat-account-ready-v175'));});
  await peek.waitFor({state:'hidden'});await p.waitForFunction(()=>calls.includes('aborted'));
  assert.equal(await peek.locator('article').count(),0);
  await p.evaluate(()=>{me={nick:'creator',name:'Кирилл'};peekSlow=false;window.dispatchEvent(new Event('telechat-account-ready-v175'));});
  await p.locator('.rail-brand-v109').click();await p.locator('.rail-extra-list-v194').getByRole('button',{name:'Панель',exact:true}).click();
  const editor=p.locator('#exstra-nav-editor-v243');
  await editor.locator('[data-shortcut-choice=music]').click();await editor.locator('[data-shortcut-choice=qr]').click();
  await editor.locator('[data-shortcut-choice=wallet]').click();assert(await editor.getByRole('status').isVisible());
  await editor.locator('[data-shortcut-choice=sites]').click();await editor.locator('[data-shortcut-choice=wallet]').click();await editor.locator('[data-nav-save]').click();
  assert.deepEqual(await p.locator('.section-rail-v109>.exstra-rail-shortcuts-v243 button').evaluateAll(nodes=>nodes.map(n=>n.dataset.exstraShortcut)),['qr','wallet']);
  await p.locator('.section-rail-v109>.exstra-rail-shortcuts-v243 [data-exstra-shortcut=wallet]').click();assert((await p.evaluate(()=>calls)).includes('wallet'));
  assert.equal(await p.locator('#rail-extras-v194 [data-exstra-shortcut=sites]').count(),1);
  assert.deepEqual(errors,[]);await p.close();
 }finally{await browser.close();}
 const web=await webkit.launch();
 try{
  const {p,errors}=await setup(web,true,devices['iPhone 13']);
  const first=p.locator('[data-nick=friend0]'),peek=p.locator('#exstra-chat-peek-v243'),nav=p.locator('#phone-nav-v159');
  const touch=(name,x,y)=>first.evaluate((row,{name,x,y})=>{
   const touch={identifier:8,target:row,clientX:x,clientY:y},event=new Event(name,{bubbles:true,cancelable:true});
   Object.defineProperty(event,'touches',{value:name==='touchend'?[]:[touch]});row.dispatchEvent(event);
  },{name,x,y});
  await touch('touchstart',15,15);await touch('touchmove',16,55);await p.waitForTimeout(620);
  assert.equal(await peek.count(),0);await touch('touchend',16,55);
  await touch('touchstart',15,15);await peek.waitFor();await touch('touchend',15,15);
  await first.evaluate(row=>row.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,cancelable:true})));
  assert.equal(await p.evaluate(()=>currentChat),null);assert(await peek.isVisible());
  await peek.locator('[data-peek-close]').click();
  await nav.locator('[data-phone-tab=more]').click();
  await p.getByRole('button',{name:'Настроить панель',exact:true}).click();
  const editor=p.locator('#exstra-nav-editor-v243');
  assert.equal(await editor.locator('[data-shortcut-choice=sites]').count(),0);
  await editor.locator('[data-shortcut-choice=wallet]').click();await editor.locator('[data-nav-save]').click();
  assert.equal(await nav.locator('button:visible').count(),4);await nav.locator('[data-exstra-phone-slot]').click();
  assert((await p.evaluate(()=>calls)).includes('wallet'));assert(await nav.locator('[data-phone-tab=music]').isHidden());
  await p.locator('#phone-more-v159 [data-exstra-shortcut=music]').click();await p.waitForFunction(()=>calls.includes('music'));
  await p.evaluate(()=>{me={nick:'second',name:'Другой'};window.dispatchEvent(new Event('telechat-account-ready-v175'));});
  assert(await nav.locator('[data-phone-tab=music]').isVisible());
  await p.evaluate(()=>{me={nick:'creator',name:'Кирилл'};window.dispatchEvent(new Event('telechat-account-ready-v175'));});
  assert.equal(await nav.locator('[data-exstra-phone-slot]').textContent(),'Кошелёк');
  assert.deepEqual(errors,[]);
 }finally{await web.close();}
 console.log('PASS quick UI: bounded read-only peek, escaped message text, existing actions, room membership and account cancellation, touch cancellation and click suppression, desktop/iPhone navigation and account preferences');
})().catch(error=>{console.error(error);process.exitCode=1});
