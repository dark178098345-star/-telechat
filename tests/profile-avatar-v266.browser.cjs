'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const markup = index.split('<!-- USER PROFILE VIEW -->')[1].split('<script')[0];
const styles = [...index.matchAll(/<link rel="stylesheet" href="\.\/((?:profile-card-v143|profile-layout-v196|avatar-frames-v262)\.css\?[^"]+)">/g)]
  .map(([, stylesheet]) => `<link rel="stylesheet" href="/${stylesheet}">`).join('');
assert.equal((styles.match(/<link/g) || []).length, 3);
const photo = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#645d89"/><circle cx="50" cy="38" r="19" fill="#f0e0e8"/><circle cx="50" cy="100" r="40" fill="#f0e0e8"/></svg>';
const doc = `<!doctype html>${index.match(/<style>[\s\S]*?<\/style>/)[0]}${styles}
  <div id="chat-av" class="av"><img width="38" height="38" src="/face.svg" alt=""></div>${markup}
  <script src="/avatar-frames-v262.js?v=262"></script>
  <script>
    document.querySelector('#user-profile-modal').classList.add('show');
    document.querySelector('#view-profile-avatar').classList.add('av-online');
    document.querySelector('#view-profile-avatar').innerHTML = '<img src="/face.svg" alt="">';
    document.querySelector('#view-profile-name').textContent = 'Александра';
    document.querySelector('#view-profile-nick-text').textContent = '@alexandra';
    document.querySelector('#view-profile-seen').textContent = 'Сейчас в сети';
  </script>`;
const mime = { '.css': 'text/css', '.js': 'application/javascript', '.json': 'application/json', '.webp': 'image/webp' };

async function measure(page) {
  return page.evaluate(() => {
    const avatar = document.getElementById('view-profile-avatar');
    const rect = el => el?.getBoundingClientRect().toJSON();
    return {
      host: rect(avatar), face: rect(avatar.querySelector(':scope > img')),
      name: rect(document.getElementById('view-profile-name')), frame: rect(avatar.querySelector('.avatar-frame-v262')),
      card: rect(avatar.closest('.user-profile-card')), dotInset: parseFloat(getComputedStyle(avatar, '::after').right)
    };
  });
}

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const width of [320, 390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      await page.route('https://frames.test/**', route => {
        const { pathname } = new URL(route.request().url());
        if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: doc });
        if (pathname === '/face.svg') return route.fulfill({ contentType: 'image/svg+xml', body: photo });
        const file = path.join(root, pathname);
        return route.fulfill({ contentType: mime[path.extname(file)], path: file });
      });
      await page.goto('https://frames.test/');
      const frames = await page.evaluate(() => exstraAvatarFramesV262.catalog());
      await page.evaluate(() => exstraAvatarFramesV262.draw(document.getElementById('chat-av'), 'fallen-wings'));
      await page.locator('#chat-av[data-avatar-frame-v262=compact]').waitFor();
      const chatFrame = await page.locator('#chat-av .avatar-frame-v262').boundingBox();
      const chatWidth = await page.locator('#chat-av').evaluate(el => el.clientWidth);
      assert(Math.abs(chatFrame.width - chatWidth * 1.02) < 1, 'Compact frame keeps its old size');

      for (const panel of [false, true]) {
        await page.evaluate(active => {
          if (active) document.body.dataset.profileLayoutV196 = 'panel';
        }, panel);
        const unframed = await measure(page);
        for (const { id } of frames) {
          await page.evaluate(id => exstraAvatarFramesV262.draw(document.getElementById('view-profile-avatar'), id, 'profile'), id);
          await page.waitForFunction(id => document.querySelector('#view-profile-avatar .avatar-frame-v262[data-ready] img')?.src.includes(id), id);
          const { host, face, frame, name, card, dotInset } = await measure(page);
          const label = `${width}px ${panel ? 'panel' : 'classic'} ${id}`;
          const size = panel ? (width <= 560 ? 82 : 103) : (width <= 560 ? 104 : 112);
          assert.equal(host.width, size, `${label}: uses the compact profile size`);
          assert(face.width >= unframed.face.width - 1, `${label}: portrait should not shrink to make room for the frame`);
          assert(Math.abs(face.width - face.height) < 1, `${label}: portrait stays square before its circular crop`);
          assert(Math.abs(host.x + host.width / 2 - face.x - face.width / 2) < 1, `${label}: portrait stays centered`);
          assert(frame.left >= card.left && frame.right <= card.right && frame.top >= card.top, `${label}: artwork fits inside the card`);
          assert(panel ? frame.right <= name.left : frame.bottom <= name.top, `${label}: frame does not cover the name`);
          assert(dotInset > 8 && dotInset < host.width / 2, `${label}: online dot sits on the photo, not at the corner of the frame`);
        }
        await page.evaluate(() => exstraAvatarFramesV262.draw(document.getElementById('view-profile-avatar'), null, 'profile'));
        assert.equal((await measure(page)).face.width, unframed.face.width, 'Removing the frame restores the original size');
      }
      await page.close();
    }
    console.log('PASS profile avatar: all 3 frames fit at 320/390/1440px, classic and panel, with compact chats unchanged.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
