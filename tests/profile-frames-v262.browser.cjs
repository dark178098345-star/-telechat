'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{for(const width of [320,1150]){
  const page=await browser.newPage({viewport:{width,height:650}}),errors=[];
  page.setDefaultTimeout(5500);page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://frames.test/**',r=>{
   const pathname=new URL(r.request().url()).pathname;
   if(pathname==='/')return r.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/avatar-frames-v262.css"><link rel="stylesheet" href="/avatar-frame-effects-v262.css"><link rel="stylesheet" href="/profile-frames-v262.css"><body data-ui-motion-v184="full"><section><h3 id="profile-decor-v261">Детали</h3><div class="profile-settings-rows-v261"></div></section><script>
   window.me={nick:'alice'};window.calls=[];window.server=false;window.previewBalance=10000;window.owned=[];window.equipped=null;
   const costs={'midnight-roses':2800,'smoky-crown':7500,'fallen-wings':18000};
   window.avatarMarkup=()=>'<b>A</b>';window.setAvatarElement=(node,user)=>{node.innerHTML=avatarMarkup(user)};
   window.exstraWalletV197={load:async()=>{},call:async(action,data,_,rpc)=>{if(rpc!=='exstra_avatar_frames_rpc_v262')throw Error('wrong RPC');calls.push([action,data]);if(!server)throw Error('schema cache');if(action==='buy'&&!owned.includes(data.frame_id)){if(previewBalance<costs[data.frame_id])throw Error('Недостаточно Лун');owned.push(data.frame_id);previewBalance-=costs[data.frame_id];}if(action==='equip')equipped=data.frame_id;if(action==='unequip')equipped=null;return {ok:true,owned:[...owned],equipped,balance:previewBalance,prices:costs};}};
   </script><script src="/avatar-frames-v262.js"></script><script src="/profile-frames-v262.js"></script>`});
   const file=path.resolve(root,'.'+pathname);if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return r.abort();
   return r.fulfill({contentType:{'.js':'application/javascript','.css':'text/css','.webp':'image/webp','.json':'application/json'}[path.extname(file)],body:fs.readFileSync(file)});
  });
  await page.goto('https://frames.test/');const entry=page.getByRole('button',{name:/Рамки профиля/});assert.deepEqual(errors,[]);
  await entry.click();const dialog=page.getByRole('dialog');await dialog.getByText(/не подключены/).waitFor();
  assert.equal(await dialog.getByRole('button',{name:/Купить/}).count(),0,'Schema missing means preview only, never a local purchase');
  await dialog.getByRole('button',{name:'Закрыть'}).click();await page.evaluate(()=>{server=true;});await entry.click();
  await dialog.getByRole('button',{name:/Венец дымчатой/}).click();
  const buy=dialog.getByRole('button',{name:/^Купить/});await buy.click();
  assert.equal(await page.evaluate(()=>calls.filter(x=>x[0]==='buy').length),0);
  await dialog.getByRole('button',{name:'Отмена'}).click();await buy.click();
  await dialog.getByRole('button',{name:'Подтвердить'}).click();
  await dialog.getByRole('button',{name:'Надеть',exact:true}).click();
  await dialog.getByText('Рамка надета.').waitFor();assert.equal(await page.evaluate(()=>equipped),'smoky-crown');
  assert.deepEqual(await page.evaluate(()=>calls.find(row=>row[0]==='buy')[1]),{frame_id:'smoky-crown',expected_price:7500});
  const image=dialog.locator('.frame-preview-avatar-v262 .avatar-frame-image-v262');
  await image.waitFor({state:'visible'});assert.match(await image.getAttribute('src'),/1024\.webp/);
  assert(await dialog.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  assert.equal(await image.evaluate(n=>getComputedStyle(n).animationName),'frame-breathe-v262');
  await page.evaluate(()=>dispatchEvent(new CustomEvent('telechat-native-visibility',{detail:{background:true}})));
  assert.equal(await image.evaluate(n=>getComputedStyle(n).animationPlayState),'paused');
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await image.evaluate(n=>getComputedStyle(n).animationName),'none');
  if(process.env.EXSTRA_FRAME_PROOF)await page.screenshot({path:path.join(process.env.EXSTRA_FRAME_PROOF,'exstra-frames-'+width+'.png')});
  await dialog.getByRole('button',{name:'Снять',exact:true}).click();
  await dialog.getByText('Рамка снята.').waitFor();assert.equal(await page.evaluate(()=>equipped),null);
  await page.evaluate(()=>{me={nick:'bobby'};dispatchEvent(new Event('telechat-account-ready-v175'));});
  await dialog.waitFor({state:'hidden'});assert.deepEqual(errors,[]);await page.close();
 }
 console.log('PASS frame shop: no-schema preview, narrow/desktop UI, quote confirmation, acquire, equip, remove and motion policy.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
