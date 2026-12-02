'use strict';
const assert=require('node:assert/strict'),{readFileSync}=require('node:fs'),{join}=require('node:path'),{chromium}=require('playwright');
const read=f=>readFileSync(join(__dirname,'..',f),'utf8');
const scripts=['mesh-art-v229.js','gift-art-v198.js','gift-webgl-v257.js','gift-particles-v257.js','gift-models-v257.js','gift-stages-v257.js','gift-toasts-v257.js','gift-card-v207.js','gift-chat-v257.js'];
const css=['wallet-v197.css','gift-card-v207.css','gift-experience-v257.css'];
async function fixture(browser,phone){
 const p=await browser.newPage({viewport:{width:phone?350:1050,height:820},hasTouch:phone,reducedMotion:'no-preference',ignoreHTTPSErrors:true});
 await p.route('https://gift.test/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset=utf-8><div data-settings-screen=effects><div class=settings-controls-v226></div></div><div id=chat-screen class=active><div id=active-chat><div id=messages data-chat-key-v51=alice_bob style="height:550px;overflow:auto"></div></div></div><div id=demo class=wallet-event-art-v257></div><div id=corner class=wallet-event-art-v257></div>'}));
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('https://gift.test/');
 await p.evaluate(()=>{
  let pin=null;const now=Date.now();
  window.currentChat='bob';window.currentRoom=null;window.conversationKey=()=>currentChat?'alice_'+currentChat:'';
  window.userCache={bob:{name:'Боб'}};
  window.exstraWalletV197={owner:()=> 'alice',format:value=>String(value),giftActivity:async(action,data)=>{
   if(action==='pin'||action==='unpin'){pin=action==='pin'?data.record:null;return{ok:true};}
   return{now:Date.now(),pinned:pin,incoming:[],dm:data.peer==='bob'?[
    {id:80,kind:'gift',actor:'bob',target:'alice',amount:50,gift_record:22,gift_id:'nova_heart',gift_name:'Сердце новы',theme:'rose',note:'Привет <b>текст</b>',at:now-1000},
    {id:81,kind:'transfer',actor:'bob',target:'alice',amount:12,note:'За чай',at:now}
   ]:[]};
  }};
  localStorage.setItem('exstrachat.gift-quality.v257.alice','2d');
 });
 for(const file of css)await p.addStyleTag({content:read(file)});
 for(const file of scripts)await p.addScriptTag({content:read(file)});
 return {p,errors};
}
(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  for(const phone of [false,true]){
   const {p,errors}=await fixture(browser,phone);
   const rows=p.locator('#messages>.wallet-event-v257'),gift=rows.first(),coin=rows.last();
   await p.waitForFunction(()=>document.querySelectorAll('.wallet-event-v257').length===2);
   assert.equal(await gift.locator('p').textContent(),'Привет <b>текст</b>');assert.equal(await gift.locator('b').count(),0);
   assert.equal(await coin.locator('.wallet-event-title-v257').textContent(),'12 Лун');
   await gift.getByRole('button',{name:'Поставить в профиль'}).click();
   await gift.getByRole('button',{name:'Убрать из профиля'}).waitFor();
   await gift.getByRole('button',{name:'Открыть'}).click();
   const card=p.locator('#gift-card-v207');
   await card.waitFor();assert.equal(await card.locator('h2').textContent(),'Сердце новы');
   assert.equal(await p.locator('canvas.gift-canvas-v257').count(),0,'Manual 2D does not initialize the renderer');
   await p.keyboard.press('Escape');await card.waitFor({state:'hidden'});
   await p.evaluate(()=>{
    const gift={id:'nova_heart',name:'Сердце новы',price:50,theme:'rose'};
    const next={id:'orbit_crown',name:'Корона орбиты',price:1000,theme:'amber'};
    function open(item,note){exstraGiftCardV207.open(item,{recipient:'bob',catalog:[gift,next],note,onPick:(chosen,caption)=>open(chosen===gift.id?gift:next,caption),onSend:async(_status,caption)=>{window.confirmedNote=caption;return{ok:true};}});}
    open(gift,'');
   });
   await card.locator('[data-gift-send-note]').fill('Сохрани эту подпись');
   await card.getByRole('button',{name:'Корона орбиты'}).click();
   assert.equal(await card.locator('h2').textContent(),'Корона орбиты');
   assert.equal(await card.locator('[data-gift-send-note]').inputValue(),'Сохрани эту подпись');
   await card.locator('[data-gift-card-action]').click();await card.waitFor({state:'hidden'});
   assert.equal(await p.evaluate(()=>confirmedNote),'Сохрани эту подпись');
   await p.getByRole('combobox',{name:'Качество подарков'}).selectOption('auto');assert.equal(await p.evaluate(()=>exstraGiftStagesV257.quality()),'auto');
   await p.emulateMedia({reducedMotion:'reduce'});
   await p.evaluate(()=>exstraGiftToastsV257.show({kind:'transfer',amount:7,actor:'bob'}));
   assert.equal(await p.locator('.gift-toast-v257 strong').textContent(),'7 Лун');
   await p.locator('.gift-toast-v257').waitFor({state:'detached',timeout:5500});
   await p.evaluate(()=>{currentChat='chris';document.getElementById('messages').dataset.chatKeyV51='alice_chris';});
   await p.waitForFunction(()=>!document.querySelector('#messages>.wallet-event-v257'));
   assert.deepEqual(errors,[]);
   await p.close();
  }
  console.log('PASS gift experience: trusted DM cards, safe notes, profile pin, gift detail, reduced motion, timed toast, account-scoped settings and clean switch (phone + desktop).');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
