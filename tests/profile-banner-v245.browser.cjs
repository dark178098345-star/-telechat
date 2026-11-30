const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const { fixtureClient } = require('./runtime-v180.browser.cjs');

const root = path.resolve(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const mask = node => getComputedStyle(node).maskImage || getComputedStyle(node).webkitMaskImage;

async function verify(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: 900 }, isMobile: width < 600, hasTouch: width < 600,
    serviceWorkers: 'block', reducedMotion: 'reduce'
  });
  await page.addInitScript(fixtureClient);
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.hostname === 'cdn.jsdelivr.net') return route.fulfill({ contentType: 'application/javascript', body: '' });
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill({ contentType: 'application/json', body: '[]' });
    if (url.hostname !== 'app.test') return route.abort();
    const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
    return route.fulfill({ contentType: mime[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
  });

  await page.goto('https://app.test/');
  await page.locator('#l-login').fill('alice');
  await page.locator('#l-pass').fill('fixture-only');
  await page.evaluate(() => doLogin());
  await page.locator('#whats-new-v181[open] button[data-close]').last().click();
  await page.evaluate(() => openUserProfile('bob'));
  const card = page.locator('#user-profile-modal .user-profile-card');
  const cover = card.locator('#view-profile-cover');
  await card.locator('#view-profile-name').waitFor();

  for (const theme of ['dark', 'light']) {
    await page.evaluate(theme => exstraThemesV175.setTheme(theme), theme);
    const cardColors = [];
    for (const photo of [false, true]) {
      await page.evaluate(photo => {
        function image(color) {
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 36;
          const context = canvas.getContext('2d');
          context.fillStyle = color;
          context.fillRect(0, 0, 36, 36);
          return canvas.toDataURL();
        }
        const banner = 'photo:' + image('#f537a5');
        const appearance = photo ? telechatProfileAppearanceV84.encode(banner, image('#14b45f')) : banner;
        applyProfileBanner(document.getElementById('view-profile-cover'), appearance);
      }, photo);
      assert.match(await cover.evaluate(mask), /linear-gradient/);
      const [box, head] = await Promise.all([card.boundingBox(), cover.boundingBox()]);
      const edge = Math.round(head.y + head.height - box.y);
      const x = Math.round(head.x - box.x + head.width * .69);
      const image = (await card.screenshot({ scale: 'css' })).toString('base64');
      const pixels = await page.evaluate(async ({ image, x, edge }) => {
        const png = new Image();
        png.src = 'data:image/png;base64,' + image;
        await png.decode();
        const canvas = document.createElement('canvas');
        canvas.width = png.width;
        canvas.height = png.height;
        const context = canvas.getContext('2d');
        context.drawImage(png, 0, 0);
        return [-60, -32, -10, -1, 2].map(dy => Array.from(context.getImageData(x, edge + dy, 1, 1).data).slice(0, 3));
      }, { image, x, edge });
      const bodyPixel = pixels[4];
      const distances = pixels.slice(0, -1).map(pixel => pixel.reduce((sum, value, i) => sum + Math.abs(value - bodyPixel[i]), 0));
      assert(distances[0] > 100 && distances[0] > distances[1] && distances[1] > distances[2] && distances[2] > distances[3] && distances[3] <= 9,
        JSON.stringify({ width, theme, photo, distances, pixels }));
      assert.equal(bodyPixel[0] > 128, theme === 'light');
      cardColors.push(bodyPixel);
    }
    assert.notDeepEqual(cardColors[0], cardColors[1], 'Custom card photo is still visible below the fade');
  }

  await page.evaluate(() => exstraProfileLayoutV196.set('panel'));
  assert.equal(await cover.evaluate(mask), 'none', 'Side banner keeps its original visual boundary');
  assert((await cover.boundingBox()).x < (await card.locator('.user-profile-body').boundingBox()).x);
  await page.close();
}

(async () => {
  for (const [engine, options, width] of [[chromium, { channel: 'msedge' }, 1440], [webkit, {}, 390]]) {
    const browser = await engine.launch(options);
    try { await verify(browser, width); } finally { await browser.close(); }
  }
  console.log('PASS profile banner: seamless dark/light fade on desktop and mobile, custom photos preserved, side layout unchanged');
})().catch(error => { console.error(error); process.exitCode = 1; });
