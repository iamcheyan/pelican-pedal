const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('http://localhost:8123/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: '/tmp/m-menu.png' });
  await page.touchscreen.tap(195, 400);
  await page.waitForTimeout(2000);
  await page.screenshot({ path: '/tmp/m-play.png' });
  const info = await page.evaluate(() => ({ state: window.__pelican.state, iw: innerWidth, ih: innerHeight, dpr: devicePixelRatio, cw: document.getElementById('game').width, ch: document.getElementById('game').height }));
  console.log(JSON.stringify(info), errors.length ? 'ERR:' + errors.join('|') : 'no-errors');
  await browser.close();
})();
