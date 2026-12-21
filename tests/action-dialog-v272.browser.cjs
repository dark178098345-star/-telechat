const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{setup}=require('./rooms-v177.browser.cjs');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const width of [320,390,1440]){
   const {p,errors}=await setup(browser,width);
   p.setDefaultTimeout(4500);
   p.on('dialog',d=>{errors.push('native dialog');d.dismiss();});
   await p.evaluate(async()=>{
    window.currentRoom={id:15,name:'ExstraChat',type:'channel',owner_nick:'other',visibility:'public',channel_verified:false};
    roomDB.set(15,currentRoom);
    memberDB.set('15|creator',{room_id:15,user_nick:'creator',role:'member'});
    window.writes=[];
    window.exstraWalletV197={call:async(op,data,request,rpc)=>{
     writes.push({op,data,rpc});
     return {room_id:data.room_id,verified:op==='verify'};
    }};
    await exstraRoomsV177.openManager();
   });
   const toggle=p.locator('#room-badge-toggle'),modal=p.locator('.ex-action-dialog');
   await toggle.click();
   await p.keyboard.press('Escape');
   assert.equal(await modal.count(),0);
   assert.equal(await p.evaluate(()=>writes.length),0);
   await toggle.click();
   await modal.locator('.ex-action-accept').click();
   await p.waitForSelector('#room-panel-name .channel-verified-v272',{state:'attached'});
   assert.equal(await p.locator('#chat-name-hdr .channel-verified-v272').count(),1);
   assert.equal(await toggle.textContent(),'Снять галочку');
   await toggle.click();
   await modal.locator('.ex-action-accept').click();
   assert.equal(await p.locator('#room-panel-name .channel-verified-v272').count(),0);
   assert.deepEqual(await p.evaluate(()=>writes.map(x=>[x.op,x.data.room_id,x.rpc])),['verify','revoke'].map(x=>[x,'15','exstra_channel_badge_v272']));
   await p.evaluate(async()=>{
    me={nick:'other'};await exstraRoomsV177.openManager();
   });
   assert(await toggle.isHidden());
   await p.evaluate(()=>{
    closeAllPanels();
    window.answer=exstraConfirm('Добавить всех в канал?','Все зарегистрированные аккаунты станут подписчиками канала «ExstraChat».','Добавить всех','add');
   });
   await modal.waitFor();
   assert(await modal.evaluate(n=>n.scrollWidth<=n.clientWidth));
   assert.equal(await p.evaluate(()=>exstraConfirm('duplicate','','')),false);
   await modal.screenshot({path:path.resolve(__dirname,'../outputs/add-channel-'+width+'.png')});
   await modal.getByText('Отмена').click();
   assert.equal(await p.evaluate(()=>answer),false);
   await p.evaluate(()=>{window.answer=exstraConfirm('Убрать участника?', '<img src=x>','Убрать')});
   assert.equal(await modal.locator('img').count(),0);
   await p.mouse.click(2,2);
   assert.equal(await p.evaluate(()=>answer),false);
   assert.deepEqual(errors,[]);
   await p.close();
  }
  console.log('PASS dialog, escape, cancel, duplicate, backdrop, text, channel verification and revocation on 320/390/1440');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
