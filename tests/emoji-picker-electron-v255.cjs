'use strict';

if(process.versions.electron){
 const {app,BrowserWindow}=require('electron');
 let win;
 app.whenReady().then(()=>{
  win=new BrowserWindow({show:false,width:960,height:680,webPreferences:{offscreen:true,backgroundThrottling:false,sandbox:true,contextIsolation:true}});
  const markup='<!doctype html><style>body{--bg:#151522;--bg2:#1c1a2b;--bg3:#26243c;--text:#eee;--text2:#bab6cd;--border:#4b4565;--accent:#9372ec;--accent3:#c8b4fb;background:linear-gradient(125deg,#4d356c,#162237);height:98vh}.emoji-picker{position:fixed}.emoji-picker:not(.open){visibility:hidden;pointer-events:none}</style><textarea id="msg-input"></textarea><div id="emoji-picker" class="emoji-picker"></div>';
  return win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(markup));
 });
 app.on('window-all-closed',()=>app.quit());
}else{
 const assert=require('node:assert/strict'),{readFileSync}=require('node:fs'),{join}=require('node:path'),{_electron}=require('playwright');
 const root=join(__dirname,'..'),read=file=>readFileSync(join(root,file),'utf8');
 (async()=>{
  const app=await _electron.launch({executablePath:process.env.EXSTRA_ELECTRON||join(root,'desktop-app','node_modules','electron','dist','electron.exe'),args:[__filename]});
  try{
   const page=await app.firstWindow();await page.locator('#emoji-picker').waitFor({state:'attached'});
   await require('./emoji-assets.cjs')(page);
   await page.evaluate(()=>{
    const base=document.createElement('base');base.href='https://emoji.test/';document.head.append(base);
    const storage=new Map();
    Object.defineProperty(window,'localStorage',{value:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}});
    window.me={nick:'tester'};
   });
   for(const file of ['emoji-studio-v182.css','interface-motion-v184.css'])await page.addStyleTag({content:read(file)});
   for(const file of ['emoji-catalog-v182.js','emoji-art-v182.js','emoji-picker-v182.js','interface-motion-v184.js'])await page.addScriptTag({content:read(file)});
   const result=await page.evaluate(async()=>{
    const panel=document.getElementById('emoji-picker'),frame=()=>new Promise(resolve=>requestAnimationFrame(resolve)),openings=[];
    const animate=panel.animate.bind(panel);
    panel.animate=(keyframes,opts)=>{openings.push({keyframes,opts});return animate(keyframes,opts);};
    exstraMotionV184.set('full');
    const start=await frame(),samples=[];let last=start,didTab=false,didSearch=false;
    toggleEmojiPicker();
    while(last-start<550){
     const now=await frame();samples.push(now-last);last=now;
     if(!didTab&&now-start>=90){panel.querySelector('[data-category=faces]').click();didTab=true;}
     if(!didSearch&&now-start>=225){
      const field=panel.querySelector('input');
      field.value='слёзы радости';field.dispatchEvent(new Event('input',{bubbles:true}));didSearch=true;
     }
    }
    const idle=document.getAnimations().length===0,filtered=panel.querySelectorAll('.emoji-item-v80').length;
    exstraEmojiPickerV182.close();await frame();exstraMotionV184.set('off');toggleEmojiPicker();await frame();
    samples.sort((a,b)=>a-b);
    return{openings,idle,filtered,frames:samples.length,medianMs:samples[Math.floor(samples.length/2)],maxMs:samples.at(-1)};
   });
   assert.equal(result.openings.length,1,'Search, category changes and disabled motion do not replay the entrance');
   assert.deepEqual(result.openings[0].keyframes,[{opacity:0,transform:'scale(.95)'},{opacity:1,transform:'scale(1)'}]);
   assert.equal(result.openings[0].opts.duration,200);
   assert(result.idle,'All animations settled');
   assert.equal(result.filtered,1);
   console.log(JSON.stringify({frames:result.frames,medianMs:result.medianMs,maxMs:result.maxMs,animationsSettled:result.idle}));
  }finally{await app.close();}
 })().catch(error=>{console.error(error);process.exitCode=1;});
}
