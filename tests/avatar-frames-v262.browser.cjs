'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:430,height:690}}),errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(new URL(r.url()).pathname));
  await page.route('https://frames.test/**',r=>{
   const pathname=new URL(r.request().url()).pathname;
   if(pathname==='/')return r.fulfill({contentType:'text/html',body:`<!doctype html><style>.av,#view-profile-avatar,.message-avatar-v189{width:54px;height:54px;position:relative;overflow:hidden;padding:0}.av img{width:100%;height:100%}#view-profile-avatar{width:100px;height:100px}</style><div id="view-profile-avatar"></div><div id="chat-av" class="av"></div><div id="contacts-list"></div><div id="messages"></div><link rel="stylesheet" href="/avatar-frames-v262.css"><script>window.me={nick:'alice'};window.lookups=[];window.sb={from(){return {select(){return this},in(_,batch){lookups.push(batch);return Promise.resolve({data:batch.includes('alice')?[{nick:'alice',frame_id:'fallen-wings'}]:[]})}}}};window.avatarMarkup=()=>'<svg viewBox="0 0 20 20" width="20" height="20"><circle cx="10" cy="10" r="8" fill="pink"/></svg>';</script><script src="/avatar-frames-v262.js"></script>`});
   const file=path.resolve(root,'.'+pathname);if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return r.abort();
   return r.fulfill({contentType:{'.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp'}[path.extname(file)],body:fs.readFileSync(file)});
  });
  await page.goto('https://frames.test/');
  assert(!requests.includes('/assets/frames/frames.json'),'No catalogue fetch during empty boot');
  await page.evaluate(()=>{
   document.getElementById('view-profile-avatar').innerHTML=avatarMarkup(me);document.getElementById('chat-av').innerHTML=avatarMarkup(me);
   document.getElementById('contacts-list').innerHTML='<button class="av">'+avatarMarkup(me)+'</button><button class="av" id="other">'+avatarMarkup({nick:'bobby'})+'</button>';
   document.getElementById('messages').innerHTML='<button class="message-avatar-v189" data-sender="alice">A</button>';
   window.avatarClicked=0;document.querySelector('#contacts-list button').onclick=()=>avatarClicked++;
  });
  try{await page.waitForFunction(()=>document.querySelectorAll('.avatar-frame-v262[data-ready]').length===4,null,{timeout:3500});}
  catch(error){console.error({errors,requests,stats:await page.evaluate(()=>({lookups,slots:[...document.querySelectorAll('.avatar-frame-v262')].map(n=>[n.parentElement.outerHTML,n.getBoundingClientRect().toJSON()])}))});throw error;}
  assert.equal(await page.locator('#other .avatar-frame-v262').count(),0);
  assert.equal(await page.locator('#chat-av .avatar-frame-v262 img').evaluate(n=>new URL(n.src).pathname.split('/').pop()),'fallen-wings-512.webp');
  assert.equal(await page.locator('#view-profile-avatar .avatar-frame-v262 img').evaluate(n=>new URL(n.src).pathname.split('/').pop()),'fallen-wings-1024.webp');
  assert.equal(await page.locator('.avatar-frame-v262').first().evaluate(n=>getComputedStyle(n).pointerEvents),'none');
  assert.equal(await page.locator('#view-profile-avatar').evaluate(n=>getComputedStyle(n).overflow),'visible');
  assert.equal(await page.locator('#chat-av svg').count(),1);
  await page.locator('#contacts-list button').first().click();assert.equal(await page.evaluate(()=>avatarClicked),1);
  assert.equal(requests.filter(u=>u.endsWith('/frames.json')).length,1);
  assert.equal((await page.evaluate(()=>lookups.flat())).filter(n=>n==='alice').length,1);
  await page.evaluate(()=>exstraAvatarFramesV262.put('alice','midnight-roses'));
  await page.waitForFunction(()=>document.querySelectorAll('.avatar-frame-v262[data-ready] img[src*="midnight-roses"]').length===4);
  await page.evaluate(()=>document.getElementById('chat-av').replaceChildren(document.createTextNode('room')));
  await page.waitForFunction(()=>!document.getElementById('chat-av').hasAttribute('data-avatar-frame-v262'));
  await page.evaluate(()=>exstraAvatarFramesV262.put('alice',null));
  await page.waitForFunction(()=>!document.querySelector('.avatar-frame-v262'));
  assert.deepEqual(errors,[]);console.log('PASS shared frame layer: profile, header, list and message, right asset size, one lookup, click-through, equip and clear.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
