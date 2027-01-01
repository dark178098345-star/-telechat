const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
 const page=await browser.newPage();await page.route('https://delivery.test/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<meta charset="utf-8"><div id="messages"></div><textarea id="msg-input">Мой незаконченный текст</textarea>'}));await page.goto('https://delivery.test/');
 await page.evaluate(()=>{
  window.me={nick:'host'};window.doLogin=async()=>{};window.sendMsg=()=>{};window.rows=[];window.appended=[];window.accepted=[];window.sidebar=[];window.fail=false;window.conversationKey=()=> 'host_other';window.chatKey=(a,b)=>[a,b].sort().join('_');
  window.appendMessage=async row=>{appended.push(row);return null;};window.renderContacts=()=>{};window.sendSounds=0;window.playSendSound=()=>sendSounds++;window.showToast=()=>{};
  window.telechatChatSpeedV51={latestTimestamp:()=>0,acceptSent:row=>accepted.push(row)};window.telechatApplySidebarMessageV25=row=>sidebar.push(row);
  window.sb={from(){return {insert(row){return {select:()=>({single:async()=>{if(fail)return {error:{message:'offline'}};const saved={...row,id:rows.length+1};rows.push(saved);return {data:saved};}})};},select(){const q={eq:()=>q,limit:()=>q,maybeSingle:async()=>({data:null})};return q;}};}};
 });await page.addScriptTag({path:path.join(root,'chat-reliability-v24.js')});
 assert.equal(await page.evaluate(()=>telechatDeliveryV72.sendDirect('friend','test invite',{expiresAt:Date.now()+900000})),true);
 let result=await page.evaluate(()=>({rows,appended,accepted,sidebar,draft:document.getElementById('msg-input').value,chat:conversationKey()}));assert.equal(result.rows[0].chat_key,'friend_host');assert.equal(result.rows[0].from_nick,'host');assert.equal(result.appended.length,0);assert.equal(result.accepted.length,1);assert.equal(result.sidebar.length,1);assert.equal(result.draft,'Мой незаконченный текст');assert.equal(result.chat,'host_other');
 await page.evaluate(()=>window.conversationKey=()=> 'friend_host');assert.equal(await page.evaluate(()=>telechatDeliveryV72.sendDirect('friend','visible invite')),true);assert.equal(await page.evaluate(()=>appended.length),1);
 const before=await page.evaluate(()=>rows.length);assert.equal(await page.evaluate(()=>telechatDeliveryV72.sendDirect('friend','expired',{expiresAt:Date.now()-1})),false);assert.equal(await page.evaluate(()=>rows.length),before);
 await assert.rejects(()=>page.evaluate(()=>telechatDeliveryV72.sendDirect('host','self')));
 await page.evaluate(()=>{fail=true;});assert.equal(await page.evaluate(()=>telechatDeliveryV72.sendDirect('friend','queued',{expiresAt:Date.now()+60000})),false);
 await page.evaluate(async()=>{fail=false;await telechatDeliveryV72.drain(true);});assert.equal(await page.evaluate(()=>rows.filter(r=>r.text==='queued').length),1);await page.evaluate(()=>telechatDeliveryV72.drain());assert.equal(await page.evaluate(()=>rows.filter(r=>r.text==='queued').length),1);
 await page.evaluate(()=>{window.chatActions=[];window.addEventListener('telechat-chat-action-v155',event=>chatActions.push(event.detail));window.pendingMedia=null;window.replyTo=null;window.canWriteCurrent=()=>true;window.cancelReply=()=>{};window.cancelPendingMedia=()=>{};document.getElementById('msg-input').value='❤️';});
 assert.equal(await page.evaluate(()=>sendSounds),0,'Direct messages and retries are silent');
 assert.equal(await page.evaluate(()=>{sendMsg();return sendSounds;}),1,'Sound is synchronous with send');
 await page.waitForFunction(()=>sidebar.some(row=>row.text==='❤️'));
 assert.equal(await page.evaluate(()=>sendSounds),1,'Confirmation is silent');
 assert.deepEqual(await page.evaluate(()=>chatActions),[{action:'send',owner:'host',key:'friend_host',text:'❤️'}]);
 await page.evaluate(()=>sendMsg());assert.equal(await page.evaluate(()=>chatActions.length),1,'Empty send does not react');
 assert.equal(await page.evaluate(()=>sendSounds),1,'Empty send is silent');
 console.log('PASS direct delivery: recipient, draft preservation, no navigation, optimistic same-chat only, expiry, invalid self, durable offline retry without duplicate; normal sender emits one accepted action, empty send emits none');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
