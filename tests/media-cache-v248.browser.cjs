const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const id = n => '00800000-0000-4000-8000-' + String(n).padStart(12, '0');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=', 'base64');
const photo = { id:id(1), name:'photo.png', view:'image', mime:'image/png', size:300000 };
const video = { id:id(2), name:'clip.mp4', mime:'video/mp4', size:1500 };
const promoted = {...photo,id:id(3),size:600000};
const file = { id:id(4), name:'document.pdf', mime:'application/pdf', size:2000 };
const unrelated = {...photo,id:id(5)};
const media = [photo,video,promoted,file,unrelated];
function payload(desc){const b=Buffer.alloc(desc.size);if(desc.view==='image')png.copy(b);return b;}

(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 const context=await browser.newContext();
 try{
  const page=await context.newPage(), fetched=[];
  await page.route('https://media-prefetch.test/**',route=>{
   const url=new URL(route.request().url());
   if(url.pathname.startsWith('/storage/')){
    const track=media.find(d=>d.id===url.pathname.split('/')[2]);
    if(!track)return route.abort();
    fetched.push(track.id);
    return route.fulfill({contentType:'application/octet-stream',body:payload(track)});
   }
   return route.fulfill({contentType:'text/html',body:'<div id="chat-screen" class="active"><div id="messages"></div><div class="composer-tools"><button id="record-btn">mic</button></div><div id="pending-media"></div><textarea id="msg-input"></textarea></div><div id="settings-panel"></div>'});
  });
  const source=['media-cache-v248.js','attachments-v141.js','media-policy-v179.js','media-auto-v179.js','media-preload-v248.js'];
  async function setup(nick,type){
   await page.goto('https://media-prefetch.test/');
   await page.evaluate(({nick,type,media})=>{
    const [photo,video,promoted,file,unrelated]=media;
    const connection=new EventTarget();connection.type=type;connection.effectiveType='4g';connection.saveData=false;
    Object.defineProperty(navigator,'connection',{value:connection,configurable:true});
    const wrap=d=>'media:'+JSON.stringify({kind:'file',data:JSON.stringify(d)});
    const rows=[[photo,'alice_bob'],[video,'room_123'],[file,'alice_bob'],[unrelated,'outside']].map(([d,chat_key])=>({text:wrap(d),chat_key,ts:Date.now()}));
    const queries=[],reads=[],ready=[],errors=[],durations={};
    const unpackMedia=txt=>{try{const m=JSON.parse(txt.slice(6));return m.kind==='image'?m:null;}catch{return null;}};
    Object.assign(window,{MEDIA_PREFIX:'media:',SUPABASE_URL:'https://media-prefetch.test',SUPABASE_KEY:'fixture',
     me:{nick,pass:'fixture'},unpackMedia,renderMessageContent:String,messagePreviewText:String,renderPendingMedia:()=>{},sendMsg:()=>{},
     queries,reads,ready,errors,durations,connection,exstraMediaChatsV248:()=>['alice_bob','room_123'],conversationKey:()=>'',wrap,
     mount(desc){document.querySelector('#messages').insertAdjacentHTML('beforeend',renderMessageContent(wrap(desc)));},
     sb:{rpc(name,args){reads.push(args.p_data.id);const d=media.find(item=>item.id===args.p_data.id);return Promise.resolve({data:{...d,token:'temporary-secret'}});},
      from(table){
       const options={table};queries.push(options);
       const q={select:()=>q,in(col,value){options.keys=value;return q;},eq:()=>q,gte:()=>q,like(col,value){options.like=value;return q;},order:()=>q,limit:()=>q,abortSignal:()=>q,
        then(resolve){return Promise.resolve({data:options.like.includes('"file"')?rows:[],error:null}).then(resolve);}};
       return q;
      }},
     supabase:{createClient(url,key,opts){return{storage:{from:()=>({async download(path){
      const start=performance.now();
      try{const result=await opts.global.fetch(url+'/storage/'+path,{});const blob=await result.blob();durations[path.split('/')[0]]=performance.now()-start;return {data:blob};}
      catch(error){return {error};}
     }})}};}}
    });
    window.addEventListener('error',event=>errors.push(event.message));
    window.addEventListener('exstra-media-cached-v248',event=>ready.push(event.detail.id));
   },{nick,type,media});
   for(const name of source)await page.addScriptTag({content:read(name)});
  }
  await setup('alice','cellular');
  assert.equal(await page.locator('#media-background-v248').inputValue(),'wifi');
  await page.waitForTimeout(6100);
  assert.deepEqual(await page.evaluate(()=>queries),[],'No background queries on cellular by default');
  await page.evaluate(()=>{connection.type='wifi';connection.dispatchEvent(new Event('change'));});
  await page.waitForFunction(id=>ready.includes(id),photo.id,{timeout:14000});
  await page.waitForFunction(id=>ready.includes(id),video.id,{timeout:10000});
  assert.equal(await page.evaluate(f=>telechatAttachmentsV141.diskFile(f).then(v=>v?.blob.size),photo),photo.size);
  assert.equal(await page.evaluate(f=>telechatAttachmentsV141.diskFile(f).then(v=>v?.blob.size),video),video.size);
  assert.deepEqual(fetched,[photo.id,video.id]);
  assert(await page.evaluate(id=>durations[id],photo.id)>=1900,'300 KB receives about two seconds of backpressure');
  assert(await page.evaluate(()=>queries.every(q=>q.keys.length===2&&q.keys.includes('room_123')&&q.table==='messages')));
  assert.equal(await page.locator('video').count(),0,'Video preparation does not autoplay');
  await page.evaluate(track=>exstraMediaPreloadV248.offer({text:wrap(track),chat_key:'alice_bob'}),promoted);
  await page.waitForFunction(id=>reads.includes(id),promoted.id);
  const promoteStart=Date.now();
  assert.equal(await page.evaluate(f=>telechatAttachmentsV141.loadFile(f).then(x=>x.blob.size),promoted),promoted.size);
  assert(Date.now()-promoteStart<1600,'Opening the same file removes background throttling');
  assert.equal(fetched.filter(v=>v===promoted.id).length,1,'Foreground and background share one download');
  await page.waitForFunction(id=>ready.includes(id),promoted.id);
  await setup('alice','cellular');
  await page.evaluate(f=>mount(f),photo);
  await page.waitForFunction(()=>document.querySelector('#messages img')?.naturalWidth===1);
  assert.equal(await page.evaluate(f=>telechatAttachmentsV141.loadFile(f).then(x=>x.blob.size),video),video.size);
  assert.equal(await page.evaluate(()=>reads.length),0,'Cached photo and video after reload use no network or ticket');
  assert.equal(await page.evaluate(f=>telechatAttachmentsV141.diskFile({...f,size:f.size-1}),photo),null);
  await setup('other','cellular');
  assert.equal(await page.evaluate(f=>telechatAttachmentsV141.diskFile(f),photo),null,'Cache belongs to the correct account');
  await page.evaluate(f=>mount(f),photo);
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#messages img').getAttribute('src'),null);
  assert.deepEqual(await page.evaluate(()=>errors),[]);
  console.log('PASS v248: cellular opt-out, valid chat scope, 150 kB/s stream, foreground promotion without duplicate download, local disk reuse for photos/videos after reload, owner isolation');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
