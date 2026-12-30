'use strict';
// Offline fixture. Report frame times, not a hardware-dependent pass/fail FPS.
if(process.versions.electron){
 const {app,BrowserWindow}=require('electron');
 let win;
 app.whenReady().then(()=>{
  win=new BrowserWindow({show:false,width:1366,height:800,webPreferences:{
   offscreen:true,backgroundThrottling:false,sandbox:true,contextIsolation:true
  }});
  win.webContents.setFrameRate(60);
  return win.loadURL('about:blank');
 });
 app.on('window-all-closed',()=>app.quit());
}else{
 const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
 const { _electron }=require('playwright');
 const {fixtureClient}=require('./runtime-v180.browser.cjs');
 const root=path.resolve(__dirname,'..');
 const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json'};
 (async()=>{
  const app=await _electron.launch({executablePath:process.env.EXSTRA_ELECTRON||path.join(root,'desktop-app/node_modules/electron/dist/electron.exe'),args:[__filename]});
  try{
   const p=await app.firstWindow();
   p.setDefaultTimeout(12000);
   await p.addInitScript(fixtureClient);
   await p.addInitScript(()=>{delete Navigator.prototype.serviceWorker;});
   await p.route('**/*',r=>{
    const url=new URL(r.request().url());
    if(url.hostname==='cdn.jsdelivr.net')return r.fulfill({contentType:'text/javascript',body:' '});
    if(url.hostname.endsWith('.supabase.co'))return r.fulfill({json:[]});
    if(url.hostname!=='app.test')return r.abort();
    const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
    if(!file.startsWith(root+path.sep)||!types[path.extname(file)]||!fs.existsSync(file))return r.abort();
    return r.fulfill({contentType:types[path.extname(file)],body:fs.readFileSync(file)});
   });
   await p.goto('https://app.test/');
   await p.locator('#l-login').fill('alice');
   await p.locator('#l-pass').fill('fixture-only');
   await p.evaluate(()=>doLogin());
   await p.waitForSelector('#contacts-list .contact');
   await p.evaluate(()=>{document.querySelector('#whats-new-v181[open]')?.close();return openChat('bob');});
   await p.waitForSelector('#messages .msg');
   await p.evaluate(()=>{
    for(const selector of ['#contacts-list .contact','#messages .msg']){
     const first=document.querySelector(selector),part=document.createDocumentFragment();
     for(let i=0;i<150;i++){
      const row=first.cloneNode(true);
      row.removeAttribute('id');row.dataset.id='fixture-'+i;row.dataset.chatKey='test-'+i;
      part.append(row);
     }
     first.parentNode.append(part);
    }
   });
   await p.waitForTimeout(900);
   console.log(await app.evaluate(({app})=>app.getGPUFeatureStatus().gpu_compositing));
   const bg=await p.locator('#messages').evaluate(el=>getComputedStyle(el).backgroundImage);
   assert.match(bg,/amoled-moon/);assert.match(bg,/amoled-stars/);
   for(const id of ['contacts-list','messages']){
    const stats=await p.evaluate(async id=>{
     const box=document.getElementById(id),times=[];
     box.scrollTop=0;await new Promise(r=>setTimeout(r,400));
     box.dispatchEvent(new WheelEvent('wheel',{deltaY:-100}));
     for(let i=0;i<=90;i++){
      times.push(await new Promise(requestAnimationFrame));
      box.scrollTop=i*28;
     }
     const gaps=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
     return {id,scroll:box.scrollTop,median:gaps[45],p95:gaps[85],slow:gaps.filter(v=>v>25).length};
    },id);
    console.log(stats);assert(stats.scroll>500);
   }
  }finally{await app.close();}
 })().catch(e=>{console.error(e);process.exitCode=1;});
}
