// Pass the output directory of process-emoji-video run on a green test clip as "heart".
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const dir=process.argv[2];
if(!dir){console.log('SKIP: supply a processed heart clip directory');process.exit(0);}
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 try{
  for(const fallback of [false,true]){
   const page=await browser.newPage();
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>{
    const name=new URL(r.request().url()).pathname.split('/').at(-1);
    if(!name)return r.fulfill({contentType:'text/html',body:'<div id="messages"></div>'});
    if(name==='emoji-presets.json')return r.fulfill({json:[{id:'heart',asset:'assets/emoji/art/heart.webm',duration:1500,preset:'heartbeat'}]});
    if(name==='heart-256.webp')return r.fulfill({path:path.resolve('assets/emoji-fluent',name)});
    if(name==='heart.webm'&&fallback)return r.abort();
    if(!['heart.webm','heart.webp','heart.poster.webp'].includes(name))return r.abort();
    const file=path.resolve(dir,name);assert(fs.statSync(file).size<=100000);
    return r.fulfill({path:file,contentType:name.endsWith('.webm')?'video/webm':'image/webp'});
   });
   await page.goto('https://emoji.test/');
   await page.addStyleTag({path:'assets/emoji/emoji-presets.css'});
   for(const file of ['emoji-catalog-v182.js','emoji-art-v182.js','emoji-animation-v128.js'])await page.addScriptTag({path:file});
   await page.evaluate(async()=>{
    await telechatEmojiMotionV128.loaded;
    document.querySelector('#messages').innerHTML=telechatEmojiArtV127.get('❤️').html;
   });
   assert.equal(await page.locator('video').count(),0);
   for(let i=0;i<2;i++){
    await page.evaluate(()=>telechatEmojiMotionV128.animate(document.querySelector('svg')));
    await page.waitForFunction(backup=>{
     const media=document.querySelector(backup?'foreignObject img':'video');
     return backup?media?.naturalWidth>0:media?.currentTime>0;
    },fallback,{timeout:5500});
    const [width,height,alpha]=await page.evaluate(()=>{
     const m=document.querySelector('foreignObject > *'),ctx=document.createElement('canvas').getContext('2d');
     ctx.drawImage(m,0,0);return [m.videoWidth||m.naturalWidth,m.videoHeight||m.naturalHeight,ctx.getImageData(0,0,1,1).data[3]];
    });
    assert(width===height&&[256,512].includes(width));assert.equal(alpha,0);
    await page.waitForFunction(()=>!document.querySelector('foreignObject'),null,{timeout:4500});
    assert.match(await page.locator('svg image').getAttribute('href'),/heart\.poster\.webp$/);
   }
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('PASS alpha video, animated fallback, replay, poster, cleanup');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
