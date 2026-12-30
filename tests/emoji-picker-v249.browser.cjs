const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
async function fixture(browser,width){
 const page=await browser.newPage({viewport:{width,height:800},hasTouch:width<600,isMobile:width<600});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://emoji.test/**',route=>route.fulfill({contentType:'text/html',body:
  '<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{--bg:#151522;--bg2:#1c1a2b;--bg3:#26243c;--text:#eee;--text2:#bab6cd;--text3:#9894ae;--border:#4b4565;--accent:#9372ec;--accent3:#c8b4fb;margin:0;min-height:130vh}.emoji-picker{position:fixed}.emoji-picker:not(.open){visibility:hidden}</style>'+
  '<textarea id="msg-input"></textarea><button class="composer-tool" onclick="toggleEmojiPicker(event)">Эмодзи</button><div id="emoji-picker" class="emoji-picker"></div>'}));
 await require('./emoji-assets.cjs')(page);
 await page.route('**/emoji-presets.json*',r=>r.fulfill({json:require('../assets/emoji/emoji-presets.json')}));
 await page.goto('https://emoji.test/app/');
 await page.evaluate(phone=>{document.body.classList.toggle('telechat-phone-v159',phone);window.me={nick:'alice'};},width<600);
 await page.addStyleTag({content:read('emoji-studio-v182.css')});
 await page.addStyleTag({content:read('assets/emoji/emoji-presets.css')});
 for(const script of ['emoji-catalog-v182.js','emoji-art-v182.js','emoji-picker-v182.js','emoji-animation-v128.js'])await page.addScriptTag({content:read(script)});
 return{page,errors};
}
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 try{
  for(const width of [320,390,1440]){
   const {page,errors}=await fixture(browser,width);
   await page.locator('.composer-tool').click();
   const panel=page.locator('#emoji-picker'), grid=panel.locator('.emoji-grid-v80'),item=grid.locator('.emoji-item-v80').first();
   await item.locator('image[href$="-80.webp"]').waitFor({state:'attached',timeout:3000});
   assert.equal(await grid.locator('image[href]:not([href$="-80.webp"])').count(),0);
   const art=await item.locator('.tele-emoji-art-v127').boundingBox();
   assert(art.width>=36&&art.width<=40&&art.height===art.width);
   const initial=await panel.boundingBox();
   assert.equal(await page.evaluate(()=>telechatEmojiMotionV128.info().active),0,'picker is still until hover');
   if(width===390)await panel.screenshot({path:path.join(__dirname,'../outputs/emoji-fluent-phone.png')});
   assert(initial.x>=0&&initial.x+initial.width<=width+1);
   assert.equal(await panel.evaluate(n=>getComputedStyle(n).backdropFilter),width<600?'blur(6px)':'blur(10px)');
   const footer=panel.locator('.emoji-studio-foot-v80'),counter=footer.locator('span');
   assert.equal(await counter.textContent(),'76 эмодзи');
   assert.equal(await footer.locator('strong').textContent(),'ExstraChat — эмоции');
   if(width===1440){
    const svg=item.locator('svg'),scale=()=>svg.evaluate(n=>new DOMMatrix(getComputedStyle(n).transform).a);
    await item.hover();
    await item.locator('svg.emoji-playing').waitFor({state:'attached',timeout:2000});
    await page.waitForFunction(()=>Math.abs(new DOMMatrix(getComputedStyle(document.querySelector('.emoji-item-v80 svg')).transform).a-1.4)<.005);
    await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.emoji-item-v80'),'::before').opacity)>.99);
    assert.equal(await item.evaluate(n=>n.clientHeight),56,'Hover does not move the grid');
    await page.mouse.down();
    await page.waitForFunction(()=>new DOMMatrix(getComputedStyle(document.querySelector('.emoji-item-v80 svg')).transform).a<.92);
    await page.mouse.up();
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await scale(),1);
    await page.emulateMedia({reducedMotion:'no-preference'});
   }
   await page.waitForFunction(()=>{const n=document.querySelector('.emoji-grid-v80');return n.scrollHeight>n.clientHeight;});
   assert.match(await grid.evaluate(n=>getComputedStyle(n).scrollBehavior),/smooth/);
   await grid.evaluate(n=>n.scrollTo({top:500,behavior:'instant'}));
   await page.waitForFunction(()=>document.querySelector('.emoji-grid-v80').scrollTop>0);
   assert.equal(await page.evaluate(()=>scrollY),0,'The page does not move');
   assert.deepEqual(await panel.boundingBox(),initial,'The panel height does not depend on scroll');
   const marker=panel.locator('.emoji-category-indicator-v251'), tabs=panel.locator('.emoji-category-v80');
   assert.equal(await tabs.locator('svg').count(),6);
   const start=await marker.evaluate(n=>n.style.getPropertyValue('--emoji-tab-x'));
   await page.locator('[data-category=all]').focus();await page.keyboard.press('ArrowRight');
   assert.equal(await page.locator('[data-category=faces]').getAttribute('aria-selected'),'true');
   assert.notEqual(await marker.evaluate(n=>n.style.getPropertyValue('--emoji-tab-x')),start);
   assert.equal(await grid.getAttribute('aria-labelledby'),'emoji-tab-v251-faces');
   await page.keyboard.press('End');assert.equal(await page.locator('[data-category=recent]').getAttribute('aria-selected'),'true');
   await page.locator('[data-category=hands]').click();
   assert.equal(await grid.locator('.emoji-item-v80').count(),3);
   assert.equal(await counter.textContent(),'3 эмодзи');
   await page.locator('[data-category=all]').click();
   const field=panel.locator('input[type=search]');
   for(const query of ['3D','3д']){
    await field.fill(query);
    assert.equal(await counter.textContent(),'76 эмодзи');
    assert.equal(await grid.locator('.emoji-item-v80 svg:not([data-art-revision=fluent])').count(),0);
   }
   await field.fill('СЛЕЗЫ РАДОСТИ');
   assert.equal(await grid.locator('button[data-emoji-id=joy-tears]').count(),1);
   await field.fill('🥊');
   assert.equal(await grid.locator('button[data-emoji-id=boxing]').count(),0);
   await field.fill('бессмысленный поиск');
   assert.equal(await grid.getByRole('status').locator('strong').textContent(),'Не нашли такого 🤷');
   assert.equal(await counter.textContent(),'0 эмодзи');
   await page.emulateMedia({reducedMotion:'reduce'});await field.fill('нимб');
   assert.equal(await grid.evaluate(n=>n.getAnimations().length),0);
   assert.equal(await field.inputValue(),'нимб');
   assert.equal(await grid.locator('button[data-emoji-id=halo]').count(),1);
   const order=await page.evaluate(()=>{
    const tokens=telechatEmojiArtV127.all.slice(0,20).map(x=>x.token);
    localStorage.removeItem('exstrachat.emoji-recent.v253.alice');
    localStorage.setItem('exstrachat.emoji-recent.v182.alice',JSON.stringify(['[ex182:boxing]','✌️',...tokens]));
    return telechatEmojiArtV127.all.slice(0,20).map(x=>x.id);
   });
   const recent=panel.locator('[data-category=recent]');
   await recent.click();assert.equal(await grid.locator('.emoji-item-v80').count(),16);
   assert.equal(await grid.locator('.emoji-item-v80').first().getAttribute('data-emoji-id'),order[0]);
   await grid.locator('button[data-emoji-id="'+order[7]+'"]').click();
   await page.evaluate(()=>{if(!document.getElementById('emoji-picker').classList.contains('open'))toggleEmojiPicker();});
   await page.locator('[data-category=all]').click();await recent.click();
   assert.equal(await grid.locator('.emoji-item-v80').first().getAttribute('data-emoji-id'),order[7]);
   const firstSaved=await page.evaluate(()=>JSON.parse(localStorage.getItem('exstrachat.emoji-recent.v253.alice'))[0]);
   assert.equal(firstSaved.count,2,'Legacy recent entries migrate and increase frequency');
   await page.evaluate(()=>{me={nick:'bob'};dispatchEvent(new Event('telechat-account-ready-v175'));});
   assert.equal(await grid.locator('.emoji-item-v80').count(),0,'Recent entries do not cross accounts');
   await panel.getByRole('button',{name:'Стикеры',exact:true}).click();
   assert.equal(await panel.locator('.emoji-stickers-empty-v254 strong').textContent(),'Скоро');
   assert(await grid.isHidden());assert(await field.isHidden());assert(await panel.locator('.emoji-stickers-v254').isVisible());
   assert(await counter.isHidden());
   assert.deepEqual(await panel.boundingBox(),initial,'The sticker view keeps the panel size');
   await panel.getByRole('button',{name:'Эмодзи',exact:true}).click();
   assert(await grid.isVisible());assert(await field.isVisible());assert(await panel.locator('.emoji-stickers-v254').isHidden());assert(await counter.isVisible());
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('PASS emoji grid: 36–40px artwork, fixed responsive panel, inner-only scroll, existing category selection at 320/390/1440');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
