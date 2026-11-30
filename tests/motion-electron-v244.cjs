'use strict';
// The same file is the isolated Electron harness and the Node test driver.
if(process.versions.electron){
 const {app,BrowserWindow}=require('electron');
 let win;
 app.whenReady().then(()=>{
  win=new BrowserWindow({show:false,width:960,height:680,webPreferences:{offscreen:true,backgroundThrottling:false,sandbox:true,contextIsolation:true}});
  return win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent('<!doctype html><style>#messages{height:400px;overflow:auto;width:540px}.msg{padding:6px}.msg-bubble{display:inline-block;padding:10px;background:#3c3765;color:#fff}</style><div id="messages"></div><button class="send-btn">Send</button>'));
 });
 app.on('window-all-closed',()=>app.quit());
}else{
 const {strict:assert}=require('node:assert'),{readFileSync}=require('node:fs'),{join}=require('node:path'),{_electron}=require('playwright');
 const root=join(__dirname,'..');
 (async()=>{
  const app=await _electron.launch({executablePath:process.env.EXSTRA_ELECTRON||join(root,'desktop-app','node_modules','electron','dist','electron.exe'),args:[__filename]});
  try{
   const page=await app.firstWindow();await page.locator('#messages').waitFor({state:'attached'});
   await page.evaluate(()=>{const storage=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}});window.me={nick:'tester'};window.conversationKey=()=>'tester_demo';});
   for(const file of ['interface-motion-v184.js','message-send-animation-v35.js','motion-events-v244.js'])await page.addScriptTag({content:readFileSync(join(root,file),'utf8')});
   const result=await page.evaluate(async()=>{
    document.body.style.margin='20px';
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve)),box=document.getElementById('messages');
    function row(text,mine=false){const n=document.createElement('article');n.className='msg '+(mine?'me':'them');n.innerHTML='<div class="msg-bubble"></div>';n.firstElementChild.textContent=text;box.append(n);return n;}
    for(let i=0;i<5;i++)row('Сообщение '+i);
    await frame();await frame();await frame();
    const layout=exstraSendMotionV244.before(),origin=exstraSendMotionV244.launch(document.querySelector('.send-btn')),message=row('Плавная отправка',true);
    let trace;
    const animate=message.firstElementChild.animate.bind(message.firstElementChild);
    message.firstElementChild.animate=(frames,opt)=>{trace={frames,opt};return animate(frames,opt);};
    dispatchEvent(new CustomEvent('telechat-message-sent-v164',{detail:{element:message,owner:me.nick,key:conversationKey(),origin,layout,kind:'text'}}));
    const incoming=row('Входящее');dispatchEvent(new CustomEvent('exstra-message-arrival-v244',{detail:{element:incoming,owner:me.nick,key:conversationKey()}}));
    const start=await frame(),samples=[];let last=start;
    while(last-start<550){const now=await frame();samples.push(now-last);last=now;}
    const incomingStart=exstraMotionV184.getState().started;
    exstraMotionV184.set('lite');const reduced=exstraMotionV184.policy();exstraMotionV184.set('off');
    const max=Math.max(...samples),median=samples.sort((a,b)=>a-b)[Math.floor(samples.length/2)];
    return {major:Number(navigator.userAgent.match(/Chrome\/(\d+)/)?.[1]),frames:samples.length,median,max,trace,incomingStart,reduced,off:exstraMotionV184.policy(),animating:document.getAnimations().length};
   });
   assert(result.trace?.frames.length>=3,'Arc has an intermediate pose');
   assert(result.trace.frames.every(frame=>Object.keys(frame).every(key=>['opacity','transform','offset'].includes(key))));
   assert.equal(result.trace.opt.duration,400);
   assert(result.incomingStart>=1);assert.equal(result.reduced,'lite');assert.equal(result.off,'off');assert.equal(result.animating,0);
   console.log(JSON.stringify({chromium:result.major,frames:result.frames,medianMs:result.median,maxMs:result.max,finished:result.animating===0}));
  }finally{await app.close();}
 })().catch(error=>{console.error(error);process.exitCode=1;});
}
