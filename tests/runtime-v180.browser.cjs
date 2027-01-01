// Entire production HTML/script stack, isolated from real accounts and services.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium, webkit, devices } = require('playwright');
const root = path.resolve(__dirname, '..');
function musicWav(){const b=Buffer.alloc(44+320000);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(b.length-44,40);return b;}

function fixtureClient(options) {
  const users = [
    { nick: 'alice', name: 'Alice', pass: 'fixture-only', av: 0, status: '', bio: 'Fixture profile', banner: 'preset:cosmos', role: 'user', session_version: 0, last_seen: Date.now() - 120000 },
    { nick: 'bob', name: 'Bob', av: 1, status: '', bio: 'Fixture peer', banner: 'preset:cosmos', role: 'admin', last_seen: Date.now() - 120000 }
  ];
  window.fixtureProfileStatus = (nick, status) => { const user = users.find(user => user.nick === nick); if (user) user.status = status; };
  const messages = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, chat_key: 'alice_bob', from_nick: i % 2 ? 'alice' : 'bob', text: 'Fixture message ' + i, ts: Date.now() - 200000 + i * 1000, deleted: false, read_by: [] }));
  if(options?.secondChat){
    users.push({...users[1],nick:'eve',name:'Eve'});
    messages.push(...messages.map(m=>({...m,id:m.id+200,chat_key:'alice_eve',ts:m.ts-100,
      from_nick:m.from_nick==='bob'?'eve':'alice',text:'Eve: '+m.text})));
  }
  const music=[{id:'00000000-0000-4000-8000-000000000001',url:'https://audio.test/runtime.wav',title:'Runtime music',artist:'Fixture',author_nick:'alice',duration:20,source:'upload',created_at:new Date().toISOString()}];
  const match = (row, filters) => filters.every(([op, field, value]) => op === 'eq' ? row[field] === value : op === 'neq' ? row[field] !== value : op === 'in' ? value.includes(row[field]) : op === 'lt' ? row[field] < value : op === 'gte' ? row[field] >= value : true);
  const reply = value => { let q; q = new Proxy({ then(resolve, reject) { return Promise.resolve({ data: value, error: null }).then(resolve, reject); } }, { get(target, key) { return key in target ? target[key] : () => q; } }); return q; };
  const client = {
    from(table) {
      const filters = []; let single = false, count = 1000, order, descending = false;
      let q; q = new Proxy({ then(resolve, reject) {
        let rows = (table === 'users' ? users : table === 'messages' ? messages : table==='music_catalog_v117'?music:table==='exstra_badges_public_v197'?[{nick:'bob',premium:true,premium_forever:true,image:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a4RcAAAAASUVORK5CYII='}]:[]).filter(row => match(row, filters));
        if (order) rows = rows.slice().sort((a, b) => (a[order] > b[order] ? 1 : a[order] < b[order] ? -1 : 0) * (descending ? -1 : 1));
        rows = rows.slice(0, count);
        return Promise.resolve({ data: structuredClone(single ? rows[0] || null : rows), error: null, count: rows.length }).then(resolve, reject);
      } }, { get(target, key) {
        if (key in target) return target[key];
        return (...args) => {
          if (['eq', 'neq', 'in', 'lt', 'gte'].includes(key)) filters.push([key, ...args]);
          if (key === 'maybeSingle' || key === 'single') single = true;
          if (key === 'limit') count = args[0];
          if (key === 'order') { order = args[0]; descending = args[1]?.ascending === false; }
          return q;
        };
      } }); return q;
    },
    rpc(name, args) {
      if(name==='exstra_wallet_v197'&&args.p_action==='state')return reply({balance:50000,unlimited:false,premium:false,forever:false,until:null,badge:'',history:[]});
      if (name === 'telechat_files_v141' && args.p_action === 'reserve') return reply({id:'00000000-0000-4000-8000-'+String(window.fixtureFileId=(window.fixtureFileId||0)+1).padStart(12,'0'),token:'fixture-file-capability',...args.p_data});
      if (name === 'exstra_send_messages_v172') {
        const rows = args.p_rows.map(row => { const saved = { deleted: false, ...row, id: messages.length + 1, read_by: [] }; messages.push(saved); return saved; });
        return reply({ rows, server_time: Date.now() });
      }
      if (name === 'exstra_presence_snapshot_v172') return reply({ modern: [], legacy: [], users: users.map(u => ({ nick: u.nick, last_seen: u.last_seen })), server_time: Date.now() });
      if (name === 'exstra_presence_heartbeat_v172') return reply({ ts: args.p_at * 10 + 1, server_time: Date.now() });
      if (name === 'telechat_music_v117') return reply({ saved: [], liked: [], playlists: [] });
      if (name === 'telechat_activity_v124') return reply({ nick: 'alice', xp: 0, active_seconds: 0, music_seconds: 0 });
      return reply({});
    },
    channel() {
      const channel = { on() { return channel; }, subscribe(callback) { if (callback) setTimeout(() => callback('SUBSCRIBED'), 0); return channel; }, track: async () => 'ok', untrack: async () => 'ok', presenceState: () => ({}), send: async () => 'ok' };
      return channel;
    },
    removeChannel: async () => {},
    storage: { from: () => ({ getPublicUrl: p => ({ data: { publicUrl: 'https://app.test/' + p } }),upload:async()=>{window.fixtureUploads=(window.fixtureUploads||0)+1;return {};},remove:async()=>({}) }) }
  };
  window.supabase = { createClient: () => client };
}

// Playwright WebKit has no onscreen keyboard. Simulate Safari viewport events
// against the real composer, including the stale offset after dismissal.
async function checkIPhone(p) {
  const input = p.locator('#msg-input');
  assert.match(await p.locator('meta[name=viewport]').getAttribute('content'), /viewport-fit=cover/);
  assert.equal(await input.evaluate(el => getComputedStyle(el).backdropFilter), 'none');
  const height = await p.evaluate(() => {
    const v = Object.assign(new EventTarget(), {height:innerHeight, offsetTop:0, scale:1});
    Object.defineProperty(window, 'visualViewport', {value:v, configurable:true});
    return innerHeight;
  });
  async function resize(h, offsetTop, scale, keyboard, bottom) {
    await p.evaluate(values => {
      Object.assign(visualViewport, values);
      window.dispatchEvent(new Event('resize'));
      visualViewport.dispatchEvent(new Event('resize'));
      visualViewport.dispatchEvent(new Event('scroll'));
      return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    }, {height:h,offsetTop,scale});
    await p.waitForFunction(({keyboard,bottom}) =>
      document.body.classList.contains('telechat-mobile-keyboard-v100') === keyboard &&
      Math.abs(document.querySelector('#input-area').getBoundingClientRect().bottom - bottom) <= 1,
      {keyboard,bottom}, {timeout:3000});
  }
  await resize(height-62, 0, 1, false, height-62);
  await input.tap();
  await resize(height-250, 48, 1, true, height-202);
  await input.fill('Проверка Safari');
  await p.locator('#input-area .send-btn').tap();
  await p.waitForFunction(() => document.activeElement.id === 'msg-input' && !document.activeElement.value, null, {timeout:3000});
  await input.blur();
  await resize(height, 14, 1, false, height);
  await resize(height/2, 90, 2, false, height);
  await resize(height, 0, 1, false, height);
}
async function run() {
  const iphone = process.argv.includes('--iphone');
  const browser = iphone ? await webkit.launch() : await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of iphone ? [320,390] : [390,1440]) {
      const device = iphone ? devices[width===320?'iPhone SE':'iPhone 13'] :
        {viewport:{width,height:900},isMobile:width<600,hasTouch:width<600};
      const context = await browser.newContext({ ...device, serviceWorkers: 'block' });
      await context.addInitScript(fixtureClient);
      await context.route('**/*', route => {
        const url = new URL(route.request().url());
        if(url.hostname==='audio.test')return route.fulfill({contentType:'audio/wav',body:musicWav()});
        if (url.hostname === 'cdn.jsdelivr.net') return route.fulfill({ contentType: 'application/javascript', body: '/* Fixture Supabase client is injected before page scripts. */' });
        if (url.hostname.endsWith('.supabase.co')) return route.fulfill({ status: route.request().method() === 'GET' ? 200 : 204, headers: { Date: new Date().toUTCString() }, contentType: 'application/json', body: route.request().method() === 'GET' ? '[]' : '' });
        if (url.hostname !== 'app.test') return route.abort();
        const file = path.resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
        if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
        const type = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' }[path.extname(file)] || 'application/octet-stream';
        return route.fulfill({ contentType: type, body: fs.readFileSync(file) });
      });
      const p = await context.newPage(); const errors = [];
      p.on('pageerror', error => errors.push(error.message));
      await p.goto('https://app.test/?v=180');
      await p.evaluate(()=>fixtureProfileStatus('bob','__telechat_profile_v1__:'+JSON.stringify({
        status:'На своей волне',music:{url:'https://audio.test/runtime.wav',title:'Трек в профиле',artist:'Fixture artist',cover_url:'https://app.test/branding/logo-v178-128.webp',duration:20}
      })));
      await p.locator('#l-login').fill('alice'); await p.locator('#l-pass').fill('fixture-only');
      await p.evaluate(() => doLogin());
      await p.waitForFunction(() => document.getElementById('chat-screen').classList.contains('active'));
      await p.waitForSelector('#whats-new-v181[open]');
      await p.locator('#whats-new-v181 button[data-close]').last().click();
      await p.evaluate(() => openChat('bob'));
      await p.waitForFunction(() => document.querySelectorAll('#messages .msg').length >= 20);
      if(iphone){
        await checkIPhone(p);
        assert.deepEqual(errors, []);
        await context.close();
        continue;
      }
      await p.screenshot({path:path.join(root,'outputs/interface-v200-runtime-'+width+'.png')});
      await p.locator('#msg-input').fill('Runtime v180 send');
      await p.evaluate(() => sendMsg());
      await p.waitForFunction(() => [...document.querySelectorAll('#messages .msg-bubble')].some(node => node.textContent === 'Runtime v180 send'));
      await p.waitForTimeout(150);
      assert.equal(await p.locator('#messages .msg-bubble').filter({ hasText: 'Runtime v180 send' }).count(), 1, 'No duplicate optimistic message in full stack');
      await p.evaluate(()=>exstraEmojiComposerV182.insert(exstraEmojiCatalogV182.get('boxing')));
      assert.equal(await p.locator('#msg-input').inputValue(),'🥊','Custom IDs never appear in the input');
      await p.locator('.send-btn').click();
      await p.waitForSelector('#messages [data-emoji-id=boxing]');
      assert(!(await p.locator('#messages').textContent()).includes('[ex182:boxing]'),'Actual send renders the selected custom expression, not its internal token');
      await p.evaluate(()=>exstraEmojiComposerV182.insert(exstraEmojiCatalogV182.get('bubble-tea')));
      await p.locator('#chat-photo-input').setInputFiles({name:'camera.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a4RcAAAAASUVORK5CYII=','base64')});
      await p.waitForFunction(()=>pendingMedia?._photoBlobV182 instanceof Blob&&!exstraPhotoComposeV182.isPreparing());
      await p.locator('.send-btn').click();
      await p.waitForFunction(()=>document.querySelectorAll('#messages .auto-photo-v179').length===1);
      assert.equal(await p.evaluate(()=>window.fixtureUploads),1,'Actual sender chain uploads the photo exactly once');
      await p.waitForSelector('#messages .media-caption [data-emoji-id=bubble-tea]');
      assert(!(await p.locator('#messages').textContent()).includes('[ex182:bubble-tea]'),'Photo caption renders its custom emotion without exposing internal tokens');
      await p.waitForFunction(()=>!pendingMedia);
      const tiny=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a4RcAAAAASUVORK5CYII=','base64');
      await p.locator('#chat-photo-input').setInputFiles([1,2,3].map(n=>({name:'album-'+n+'.png',mimeType:'image/png',buffer:tiny})));
      await p.waitForFunction(()=>pendingMedia?._albumV183?.length===3&&!exstraPhotoComposeV182.isPreparing());
      assert.equal(await p.locator('.album-pending-item-v183').count(),3);
      await p.screenshot({path:path.join(root,'outputs/album-compose-real-v183-'+width+'.png')});
      if(width<600){
        const headerHeight=await p.locator('.chat-header').evaluate(n=>n.getBoundingClientRect().height);
        await p.locator('#msg-input').focus();
        await p.evaluate(()=>{window.fixtureNativeViewport=visualViewport;const v=new EventTarget();v.height=420;v.offsetTop=0;Object.defineProperty(window,'visualViewport',{value:v,configurable:true});window.dispatchEvent(new Event('resize'));});
        await p.waitForTimeout(150);
        assert.equal(await p.locator('.chat-header').evaluate(n=>n.getBoundingClientRect().height),headerHeight,'Album caption keyboard does not squash header');
        assert(await p.locator('#pending-media').evaluate(n=>n.getBoundingClientRect().height>100),'Album controls are not clipped by the old 50px keyboard preview rule');
        assert(await p.locator('#input-area').evaluate(n=>n.getBoundingClientRect().bottom<=421),'Album composer remains above keyboard');
        await p.screenshot({path:path.join(root,'outputs/album-keyboard-v183.png')});
        await p.evaluate(()=>{document.getElementById('msg-input').blur();Object.defineProperty(window,'visualViewport',{value:fixtureNativeViewport,configurable:true});window.dispatchEvent(new Event('resize'));});
        await p.waitForTimeout(100);
      }
      await p.getByRole('button',{name:'Переместить фото 2 влево',exact:true}).click();
      await p.locator('#msg-input').fill('Общая подпись');
      await p.locator('.send-btn').click();
      await p.waitForSelector('#messages .photo-album-v183[data-count="3"]');
      assert.equal(await p.evaluate(()=>window.fixtureUploads),4,'One upload per photo including the preceding single photo');
      assert.equal(await p.locator('#messages .photo-album-v183').count(),1,'One album row, not three separate messages');
      assert.equal(await p.locator('#messages .photo-album-v183').evaluate(n=>n.parentElement.querySelector('.media-caption').textContent),'Общая подпись');
      await p.locator('#messages .photo-album-v183').scrollIntoViewIfNeeded();
      await p.waitForFunction(()=>document.querySelectorAll('.photo-album-v183 img:not([hidden])').length===3,{},{timeout:5000}).catch(async error=>{console.log(JSON.stringify(await p.evaluate(()=>({hidden:document.hidden,photos:[...document.querySelectorAll('.auto-photo-v179')].map(c=>({ready:c.dataset.mediaReadyV179,busy:c.getAttribute('aria-busy'),text:c.textContent,html:c.querySelector('img').outerHTML,complete:c.querySelector('img').complete,rect:c.getBoundingClientRect().toJSON(),cached:!!telechatAttachmentsV141.cachedFile(JSON.parse(c.dataset.attachmentV179).id)}))}))));await p.screenshot({path:path.join(root,'outputs/album-debug-v183.png')});throw error;});
      await p.locator('#messages .photo-album-v183 img').first().click();
      await p.waitForSelector('#album-viewer-v183 img:not([hidden])');
      assert(await p.locator('#album-viewer-v183').evaluate(n=>{const r=n.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1&&Math.abs(r.left-(innerWidth-r.width)/2)<2;}),'Viewer is centered on desktop and fits phone');
      assert.equal(await p.locator('#album-viewer-v183 footer>span').textContent(),'1 / 3');
      await p.getByRole('button',{name:'Следующее фото',exact:true}).click();
      assert.equal(await p.locator('#album-viewer-v183 footer>span').textContent(),'2 / 3');
      await p.screenshot({path:path.join(root,'outputs/album-viewer-v183-'+width+'.png')});
      await p.getByRole('button',{name:'Закрыть альбом',exact:true}).click();
      await p.screenshot({path:path.join(root,'outputs/album-chat-v183-'+width+'.png')});
      await p.evaluate(()=>telechatSharedMediaV152.open('bob'));
      await p.waitForFunction(()=>document.querySelectorAll('#shared-media-list-v152 .auto-photo-v179').length===4,{},{timeout:5000}).catch(async e=>{console.log('GALLERY',await p.locator('#shared-media-v152').textContent(),errors);throw e;});
      await p.evaluate(()=>telechatSharedMediaV152.close());
      await p.evaluate(() => openUserProfile('bob'));
      await p.waitForTimeout(200);
      assert.equal(await p.locator('#view-profile-name').textContent(), 'Bob');
      await p.waitForSelector('#view-profile-nick .nickname-badge-v197 img');
      assert.equal(await p.locator('#view-profile-nick .nickname-badge-v197').count(),1,'Another user sees the public custom badge without replacing role verification');
      const profilePlayer=p.locator('#user-profile-modal .profile-music-v97');
      const profileDisc=profilePlayer.locator('.profile-music-disc-v247');
      const profilePlay=profilePlayer.locator('.profile-music-play-v97'), profileSeek=profilePlayer.locator('input');
      await profilePlayer.scrollIntoViewIfNeeded();
      await p.waitForSelector('#user-profile-modal .profile-music-v97[data-art-ready]');
      assert.equal(await profilePlayer.locator('.profile-music-artist-v246').textContent(),'Fixture artist');
      assert.equal(await profilePlayer.locator('.profile-music-remove-v97').count(),0);
      assert(await profilePlay.isHidden(),'The closed player only shows the artwork');
      await profileDisc.click();
      await profilePlay.waitFor({state:'visible'});
      assert.match(await profilePlayer.locator('.profile-music-ambient-v246').evaluate(n=>getComputedStyle(n).backdropFilter),/blur\(7px\)/);
      assert.equal(await profilePlay.evaluate(n=>getComputedStyle(n).borderRadius),'50%');
      const darkPlayPaint=await profilePlay.evaluate(n=>getComputedStyle(n).background);
      await p.evaluate(()=>{
        const canvas=document.createElement('canvas');canvas.width=canvas.height=20;
        const ctx=canvas.getContext('2d');ctx.fillStyle='#ea93be';ctx.fillRect(0,0,20,20);
        applyProfileBanner(document.getElementById('view-profile-cover'),telechatProfileAppearanceV84.encode('preset:cosmos',canvas.toDataURL()));
        exstraThemesV175.setTheme('light');
      });
      assert.notEqual(await profilePlay.evaluate(n=>getComputedStyle(n).background),darkPlayPaint,'Play color follows the chosen theme');
      assert.equal(await p.locator('#user-profile-modal .user-profile-card.profile-photo-background-v84').count(),1);
      assert(await profilePlayer.evaluate(n=>n.scrollWidth<=n.clientWidth+1),'Profile music fits its custom card');
      const profilePlayerRect=await profilePlayer.boundingBox();
      assert(profilePlayerRect.width<=148&&profilePlayerRect.height<=44,'The capsule takes about half the space');
      await p.evaluate(()=>exstraThemesV175.setTheme('dark'));
      assert(await profileSeek.isDisabled(),'No autoplay or seek before opening the media');
      await profilePlay.click();
      await p.waitForFunction(()=>telechatMusicV96.getState().time>0);
      const seekRect=await profileSeek.boundingBox();
      await profileSeek.click({position:{x:Math.round(seekRect.width*.6),y:Math.floor(seekRect.height/2)}});
      await p.waitForFunction(()=>telechatMusicV96.getState().time>11&&telechatMusicV96.getState().time<14);
      assert.equal(await profilePlay.getAttribute('data-state'),'pause');
      if(process.env.EXSTRA_PROFILE_MUSIC_CAPTURE==='1')await p.screenshot({path:path.join(root,'outputs/profile-track-v246-'+width+'.png'),animations:'disabled'});
      await profilePlay.click();assert(await p.evaluate(()=>telechatMusicV96.getState().paused));
      await p.evaluate(()=>telechatMusicV96.stop());
      assert.equal(await p.locator('body').getAttribute('data-profile-layout-v196'),null,'Classic remains the production default');
      await p.evaluate(()=>exstraProfileLayoutV196.set('panel'));
      const sideBanner=await p.locator('#view-profile-cover').boundingBox(), profileBody=await p.locator('.user-profile-body').boundingBox();
      assert(sideBanner.x<profileBody.x&&sideBanner.width<profileBody.width,'Production card uses a side banner');
      assert(await profilePlayer.isVisible());
      assert(await p.locator('.user-profile-card').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'Production panel has no horizontal overflow');
      await p.screenshot({path:path.join(root,'outputs/profile-panel-v196-production-'+width+'.png')});
      await p.evaluate(()=>exstraProfileLayoutV196.set('classic'));
      await p.evaluate(() => closeUserProfile());
      await p.waitForTimeout(150);
      await p.evaluate(()=>telechatMusicHubV117.open());
      await p.waitForSelector('.mh-track-art');
      await p.locator('.mh-track-art').first().click();
      await p.waitForFunction(()=>telechatMusicV96.getState().track?.title==='Runtime music'&&!telechatMusicV96.getState().paused&&telechatMusicV96.getState().time>0);
      assert.equal(await p.evaluate(()=>telechatMusicV96.getState().error),null,'All production modules permit music playback '+width);
      await p.evaluate(()=>telechatMusicHubV117.close());await p.waitForTimeout(100);
      assert.equal(await p.evaluate(()=>telechatMusicV96.getState().paused),false,'Music continues after closing the full app music screen '+width);
      const dock=p.locator('#music-dock-v230');
      await dock.waitFor({state:'visible'});
      assert.equal(await dock.getAttribute('data-placement'),width<600?'phone-chat':'header');
      assert.equal(await dock.locator('.md-title-v230').textContent(),'Runtime music');
      const timeline=dock.locator('#music-dock-controls-v230');
      await timeline.waitFor({state:'hidden'});
      const messagesBefore=await p.locator('#messages').boundingBox();
      await dock.getByRole('button',{name:'Развернуть плеер'}).click();
      await timeline.waitFor({state:'visible'});
      assert.deepEqual(await p.locator('#messages').boundingBox(),messagesBefore,'Expanding does not move the message list');
      if(process.env.EXSTRA_MUSIC_CAPTURE==='1')await p.screenshot({path:path.join(root,'outputs/music-dock-v245-expanded-'+width+'.png'),animations:'disabled'});
      const playAgain=dock.getByRole('button',{name:'Повтор трека'});
      await playAgain.click();assert.equal(await p.evaluate(()=>telechatMusicV96.getState().repeat),true);
      await playAgain.click();assert.equal(await p.evaluate(()=>telechatMusicV96.getState().repeat),false);
      await dock.getByRole('button',{name:'Открыть раздел музыки'}).click();
      await p.locator('#music-hub-v117').waitFor({state:'visible'});
      await dock.waitFor({state:'hidden'});
      await p.evaluate(()=>telechatMusicHubV117.close());
      await dock.waitFor({state:'visible'});
      assert.equal(await p.locator('.music-sidebar-player,.music-chat-player').count(),0);
      if(process.env.EXSTRA_MUSIC_CAPTURE==='1')await p.screenshot({path:path.join(root,'outputs/music-dock-v245-app-'+width+'.png'),animations:'disabled'});
      await p.evaluate(()=>telechatMusicV96.stop());
      await dock.waitFor({state:'hidden'});
      await p.evaluate(()=>openPanel('settings-panel'));
      await p.waitForSelector('#settings-home-v160');
      await p.locator('[data-settings-section="appearance"]').click();
      await p.locator('[data-settings-section="effects"]').click();
      await p.getByLabel('Анимации интерфейса',{exact:true}).selectOption('off');
      assert.equal(await p.evaluate(()=>exstraMotionV184.enabled()),false,'Actual settings disables decorative UI motion');
      await p.getByLabel('Анимации интерфейса',{exact:true}).selectOption('full');
      await p.locator('#interface-motion-settings-v184').scrollIntoViewIfNeeded();
      await p.screenshot({path:path.join(root,'outputs/interface-motion-v184-'+width+'.png')});
      await p.evaluate(()=>closeAllPanels());
      await p.evaluate(()=>exstraWalletUIV197.open());
      assert.equal(await p.locator('[data-wallet-balance]').textContent(),'50 000');
      assert(await p.locator('#exstra-wallet-v197').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
      await p.screenshot({path:path.join(root,'outputs/wallet-v197-production-'+width+'.png')});
      await p.locator('[data-wallet-close]').click();
      await p.waitForTimeout(350);
      if(width>900){await p.locator('.rail-brand-v109').click();await p.waitForFunction(()=>!exstraRailV194.getState().animating);await p.screenshot({path:path.join(root,'outputs/rail-v194-production.png')});await p.locator('#mc-nav-v187').click();}else await p.evaluate(()=>exstraCenterV187.open());
      await p.waitForFunction(()=>document.querySelectorAll('#my-center-v187[open] [data-widget]').length===8);
      await p.waitForFunction(()=>document.getElementById('mc-level-v187').textContent==='Уровень 1');
      await p.locator('#mc-search-v187').fill('Bob');
      await p.locator('#mc-results-v187 button').filter({hasText:'Bob'}).first().click();
      await p.waitForFunction(()=>!document.getElementById('my-center-v187').open&&currentChat==='bob');
      await p.waitForFunction(()=>exstraMotionV184.getState().active===0,undefined,{timeout:1000});
      assert.equal(await p.evaluate(()=>exstraMotionV184.getState().active),0,'No held UI animation after closing panels');
      await p.evaluate(() => {
        window.idleBadgeCandidates = 0; const query = Element.prototype.querySelectorAll;
        Element.prototype.querySelectorAll = function(selector) { const result = query.call(this, selector); if (this === document.body && selector.includes('profile-nick-marker')) idleBadgeCandidates += result.length; return result; };
      });
      await p.waitForTimeout(700);
      assert.equal(await p.evaluate(() => idleBadgeCandidates), 0, 'Full app has no whole-body role rescan while idle');
      assert(await p.locator('#input-area').evaluate(n => { const r = n.getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1; }), 'Composer still fits viewport ' + width);
      assert.deepEqual(errors, [], 'All production scripts work together at ' + width);
      await context.close();
    }
    console.log(iphone ? 'PASS WebKit: iPhone toolbar, keyboard, send, dismissal and zoom' :
      'PASS full production stack: isolated login, chat/history, optimistic send, profile, real music playback/close, idle DOM work and composer at 390/1440px');
  } finally { await browser.close(); }
}
if(require.main===module)run().catch(error => { console.error(error); process.exitCode = 1; });
module.exports={fixtureClient,musicWav};
