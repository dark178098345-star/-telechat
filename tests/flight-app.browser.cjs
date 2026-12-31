const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{fixtureClient}=require('./runtime-v180.browser.cjs');
const root=path.resolve(__dirname,'..');
(async()=>{
 const b=await chromium.launch({channel:'msedge'});
 try{
  const p=await b.newPage({viewport:{width:1280,height:820},serviceWorkers:'block'});
  p.setDefaultTimeout(6000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(fixtureClient);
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
  await p.waitForFunction(()=>document.getAnimations().some(a=>a.animationName==='flight-move'));
  await p.waitForFunction(()=>!document.documentElement.hasAttribute('data-flight'));
  await p.keyboard.press('Escape');
  await view.waitFor();
  await p.waitForFunction(()=>!document.documentElement.hasAttribute('data-flight'));
  assert(await view.evaluate(e=>e===document.activeElement));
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
  assert.deepEqual(errors,[]);
  console.log('PASS: shared profile and return');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
