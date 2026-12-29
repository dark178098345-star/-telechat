'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{fixtureClient}=require('./runtime-v180.browser.cjs');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json'};
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  for(const width of [320,1440]){
   const ctx=await browser.newContext({viewport:{width,height:820},isMobile:width<500,hasTouch:width<500,serviceWorkers:'block'});
   await ctx.addInitScript(fixtureClient);
   await ctx.route('**/*',r=>{
    const url=new URL(r.request().url());
    if(url.hostname==='cdn.jsdelivr.net')return r.fulfill({contentType:'application/javascript',body:''});
    if(url.hostname.endsWith('.supabase.co'))return r.fulfill({contentType:'application/json',body:'[]'});
    if(url.hostname!=='app.test')return r.abort();
    const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return r.abort();
    return r.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});
   });
   const page=await ctx.newPage(),errors=[];page.setDefaultTimeout(5500);page.on('pageerror',e=>errors.push(e.message));
   await page.goto('https://app.test/');await page.evaluate(async()=>{
    fixtureProfileStatus('alice','__telechat_profile_v1__:'+JSON.stringify({status:'Спокойно',genderBadge:'female',music:{url:'https://audio.test/song.mp3',title:'Мой трек',artist:'Alice'}}));
    document.getElementById('l-login').value='alice';document.getElementById('l-pass').value='fixture-only';await doLogin();
    document.querySelector('#whats-new-v181[open]')?.close();buildProfPanel();openPanel('profile-panel');
   });
   const about=page.locator('#profile-pane-about-v88'),style=page.locator('#profile-pane-style-v88');
   const aboutTab=page.getByRole('tab',{name:'О себе'}),styleTab=page.getByRole('tab',{name:'Оформление'});
   const rail=page.locator('#profile-panel .ps-tools');
   assert.equal(await rail.isVisible(),width>=1060);
   await page.screenshot({path:path.join(root,'outputs','settings-moon-'+width+'.png')});
   await page.locator('#prof-name-inp').fill('Несохранённое имя');
   await styleTab.click();
   assert.equal(await style.locator('summary.profile-settings-row-v261').count(),5);
   assert.equal(await style.locator('details[open]').count(),0,'Large editors start folded');
   if(width>=1060)await rail.getByRole('button',{name:'Фон карточки'}).click();
   else await style.locator('summary',{hasText:'Фон карточки'}).click();
   const range=page.locator('#profile-transparency');
   assert(await range.isDisabled());
   await page.locator('#profile-background-file-v84').setInputFiles(path.join(root,'desktop-app/assets/icon.png'));
   await page.waitForFunction(()=>!document.getElementById('profile-transparency').disabled);
   await range.fill('43');
   assert.equal(await page.locator('#profile-transparency-value').textContent(),'43%');
   assert.match(await page.locator('.profile-hero-v88').evaluate(e=>getComputedStyle(e).backgroundImage),/data:image/);
   await page.screenshot({path:path.join(root,'outputs','settings-photo-'+width+'.png')});
   await style.locator('summary',{hasText:'Фон карточки'}).click();
   await style.locator('summary', {hasText:'Аватарка'}).first().click();
   const chooser=page.waitForEvent('filechooser');await style.locator('.avatar-upload-btn').first().click();
   assert.equal(await (await chooser).element().getAttribute('id'),'avatar-file-input','The actual file chooser survives grouping');
   await style.locator('summary',{hasText:'Значки профиля'}).click();
   assert(await style.getByRole('radio',{name:'Женский'}).isChecked());
   await style.getByRole('radio',{name:'Мужской'}).check();
   await style.locator('summary',{hasText:'Вид карточек'}).click();
   await style.getByRole('button',{name:/Профиль-панель/}).click();
   assert.equal(await page.evaluate(()=>exstraProfileLayoutV196.getState().layout),'panel');
   assert.equal(await page.locator('#settings-panel #profile-layout-settings-v196,#settings-panel .pb-entry-v168').count(),0,'Moved personal controls do not appear in global settings');
   const gifts=style.getByRole('button',{name:/Витрина подарков/});await gifts.click();
   const wallet=page.locator('#exstra-wallet-v197[open]');await wallet.locator('[data-gift-collection]').waitFor({state:'visible'});
   await wallet.evaluate(d=>d.close());
   const scroll=page.locator('#profile-panel .ps-controls-scroll');
   assert(await scroll.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'No horizontal overflow with folded or open cards');

   await aboutTab.click();assert.equal(await page.locator('#prof-name-inp').inputValue(),'Несохранённое имя');
   await about.getByRole('button',{name:/Парный пузырёк/}).click();
   await page.locator('#pair-editor-v168[open]').evaluate(d=>d.close());
   await about.getByRole('button',{name:/Игровой статус/}).click();
   await page.locator('#game-status-v151[open]').evaluate(d=>d.close());
   await about.locator('summary',{hasText:'Музыка профиля'}).click();
   const music=about.locator('.profile-settings-music-v261');
   await page.waitForFunction(()=>document.querySelector('.profile-settings-music-v261 [role=status]')?.textContent.includes('Мой трек'));
   assert.match(await music.getByRole('status').textContent(),/Мой трек · Alice/);
   assert(await music.getByRole('button',{name:'Поставить текущий'}).isDisabled());
   assert(await music.getByRole('button',{name:'Убрать трек'}).isVisible());
   await styleTab.click();assert(await style.getByRole('radio',{name:'Мужской'}).isChecked(),'Changing tabs does not reset pending changes');
   const frames=style.getByRole('button',{name:/Рамки профиля/});await frames.click();
   const frameDialog=page.locator('#profile-frames-v262[open]');
   await frameDialog.getByText(/только предпросмотр/).waitFor({state:'visible'});
   assert.equal(await frameDialog.locator('[data-frame-tile]').count(),3);
   await frameDialog.locator('.avatar-frame-v262[data-ready]').waitFor({state:'visible'});
   assert.equal(await frameDialog.getByRole('button',{name:/Купить/}).count(),0);
   await frameDialog.getByRole('button',{name:'Закрыть'}).click();
   if(width===320){
    await page.evaluate(()=>{closeAllPanels();telechatPhoneV159.open('you');});
    const phone=page.locator('#phone-you-v159');
    await phone.getByRole('button',{name:'Редактировать профиль'}).waitFor({state:'visible'});
    assert.equal(await phone.getByRole('button',{name:/Парный пузырёк|Игровой статус/}).count(),0);
    assert.equal(await phone.getByRole('button',{name:/Посмотреть мою карточку|Моя карточка/}).count(),1);
   }
   assert.deepEqual(errors,[]);await ctx.close();
  }
  console.log('PASS profile settings: grouped editors, real file chooser, activity dialogs, gift collection, local layout and unsaved form on 320px and desktop.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
