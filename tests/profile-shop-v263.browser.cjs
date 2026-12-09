'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{fixtureClient}=require('./runtime-v180.browser.cjs');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'};
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{for(const width of [320,1440]){
  const context=await browser.newContext({viewport:{width,height:840},isMobile:width<600,hasTouch:width<600,serviceWorkers:'block',reducedMotion:'reduce'});
  await context.addInitScript(fixtureClient);
  await context.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.hostname==='cdn.jsdelivr.net')return r.fulfill({contentType:'application/javascript',body:''});
   if(u.hostname.endsWith('.supabase.co'))return r.fulfill({contentType:'application/json',body:'[]'});
   if(u.hostname!=='app.test')return r.abort();
   const file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return r.abort();
   return r.fulfill({contentType:types[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});
  });
  const p=await context.newPage(),errors=[];p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(e.message));
  await p.goto('https://app.test/');await p.evaluate(async()=>{
   document.getElementById('l-login').value='alice';document.getElementById('l-pass').value='fixture-only';await doLogin();
   document.querySelector('#whats-new-v181[open]')?.close();
   const rpc=sb.rpc.bind(sb);window.shopRequests=[];window.shopWrites=[];
   sb.rpc=(name,args)=>{
    if(name==='exstra_avatar_frames_rpc_v262')return Promise.resolve({error:{code:'PGRST202',message:'schema cache'}});
    if(name==='exstra_gift_send_v258'){shopWrites.push(args);return Promise.resolve({data:{ok:true},error:null});}
    if(name==='exstra_wallet_v197')shopRequests.push(args.p_action);
    if(name==='exstra_wallet_v197'&&args.p_action==='catalog')return Promise.resolve({data:{gifts:[
     {id:'spark_seed',name:'Обычная искра',rarity:'common',theme:'violet',price:15,limited:false},
     {id:'smoky_quartz',name:'Дымчатый кварц',rarity:'rare',theme:'graphite',price:298000,limited:false},
     {id:'solar_dragon',name:'Солнечный дракон',rarity:'mythic',theme:'amber',price:4000,limited:false},
     {id:'glass_butterfly',name:'Летняя серия',rarity:'rare',theme:'blue',price:45000,limited:true,available_until:Date.now()+60000},
     {id:'first_moon',name:'Закрытый тираж',rarity:'rare',theme:'amber',price:150000,limited:true,available_until:1}
    ]}});
    return rpc(name,args);
   };
  });
  if(width<600)await p.locator('[data-phone-tab=more]').click();
  else await p.getByRole('button',{name:'Дополнительные разделы'}).click();
  const entry=p.locator(width<600?'#phone-more-v159 [data-exstra-shortcut=shop]':'#rail-extras-v194 [data-exstra-shortcut=shop]');
  await entry.click();const shop=p.locator('#profile-shop-v263[open]');
  const cards=shop.locator('[data-product-kind=gift]');await cards.first().waitFor({state:'visible'});
  assert.equal(await cards.count(),4);assert.equal(await shop.getByText('Обычная искра').count(),0);
  assert(await shop.getByRole('button',{name:/Солнечный дракон.*Подарить/}).isVisible());
  assert.equal(await shop.getByRole('button',{name:/Закрытый тираж/}).count(),0,'Expired series do not fill the storefront');
  await shop.locator('.shop-archive-v264 summary').click();
  assert(await shop.getByRole('button',{name:/Закрытый тираж/}).isDisabled());
  await shop.locator('.shop-archive-v264 summary').click();
  assert(await shop.evaluate(n=>n.scrollWidth<=n.clientWidth+1));

  await shop.getByRole('button',{name:/Дымчатый кварц.*Подарить/}).click();
  const gift=p.locator('#gift-card-v207[open]');await gift.getByRole('heading',{name:'Дымчатый кварц'}).waitFor();
  assert.equal(await p.locator('[data-gift-target]').inputValue(),'','No recipient selected on the shopper’s behalf');
  assert((await p.evaluate(()=>shopRequests)).every(action=>['catalog','state'].includes(action)),'Opening the showcase never purchases');
  await gift.getByRole('button',{name:'Выбрать получателя'}).click();
  const wallet=p.locator('#exstra-wallet-v197[open]'),next=wallet.getByRole('button',{name:'Продолжить',exact:true});
  assert(await next.isDisabled());await wallet.locator('[data-gift-target]').fill('@alice');assert(await next.isDisabled());
  await wallet.locator('[data-gift-target]').fill('@bob');await next.click();
  await gift.getByRole('heading',{name:'Дымчатый кварц'}).waitFor();
  await gift.getByRole('button',{name:/Подарить за/}).click();
  const confirm=p.locator('.ex-wallet-confirm-v197[open]');await confirm.getByText(/Дымчатый кварц для @bob/).waitFor();
  await confirm.getByRole('button',{name:'Отмена',exact:true}).click();
  assert.equal(await p.evaluate(()=>shopWrites.length),0,'Cancelling confirmation never charges');
  await gift.getByRole('button',{name:/Подарить за/}).click();await confirm.getByRole('button',{name:'Подтвердить'}).click();
  await gift.waitFor({state:'hidden'});
  assert.deepEqual(await p.evaluate(()=>shopWrites.map(call=>call.p_data)),[{gift:'smoky_quartz',target:'bob',note:'',expected_price:298000}]);
  await p.locator('#exstra-wallet-v197').evaluate(n=>n.close());
  await shop.getByRole('tab',{name:'Редкие подарки'}).focus();await p.keyboard.press('ArrowRight');
  assert.equal(await shop.getByRole('tab',{name:'Рамки'}).getAttribute('aria-selected'),'true');
  await shop.getByRole('button',{name:/Крылья немого неба/}).click();
  const frames=p.locator('#profile-frames-v262[open]');await frames.getByRole('heading',{name:'Крылья немого неба'}).waitFor();
  await frames.getByText(/ещё не подключены/).waitFor();assert.equal(await frames.getByRole('button',{name:/Купить/}).count(),0);
  await frames.getByRole('button',{name:'Закрыть'}).click();
  await shop.getByRole('tab',{name:'Редкие подарки'}).click();await cards.first().waitFor();
  assert(await shop.isVisible());assert.deepEqual(errors,[]);await context.close();
 }
 console.log('PASS profile store: live and archived cards, mobile/desktop, selected gift survives recipient pick, cancel and exact confirmed quote, frame preview fallback.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
