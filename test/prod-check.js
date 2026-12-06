const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const errors = [];
  const failedReqs = [];
  // Desktop
  let page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('console', m => { if (m.type() === 'error') errors.push('desktop: ' + m.text()); });
  page.on('pageerror', e => errors.push('desktop pageerror: ' + e.message));
  page.on('requestfailed', r => failedReqs.push(r.url()));
  const resp = await page.goto('https://pelican.iamcheyan.com/', { waitUntil: 'networkidle' });
  console.log('HTTP status:', resp.status());
  await page.waitForTimeout(800);
  await page.screenshot({ path: '/tmp/prod-menu.png' });
  await page.keyboard.press('Space');
  await page.waitForTimeout(3000);
  await page.keyboard.press('Space'); // jump
  await page.waitForTimeout(1000);
  await page.screenshot({ path: '/tmp/prod-play.png' });
  const st = await page.evaluate(() => ({ state: window.__pelican.state, score: Math.floor(window.__pelican.score) }));
  console.log('game state:', JSON.stringify(st));
  await page.close();
  // Mobile
  page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  page.on('console', m => { if (m.type() === 'error') errors.push('mobile: ' + m.text()); });
  page.on('pageerror', e => errors.push('mobile pageerror: ' + e.message));
  await page.goto('https://pelican.iamcheyan.com/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await page.touchscreen.tap(195, 400);
  await page.waitForTimeout(2000);
  const mst = await page.evaluate(() => window.__pelican.state);
  console.log('mobile state:', mst);
  await page.screenshot({ path: '/tmp/prod-mobile.png' });
  await page.close();
  await browser.close();
  console.log('console errors:', errors.length ? errors.join('\n') : 'NONE');
  console.log('failed requests:', failedReqs.length ? failedReqs.join('\n') : 'NONE');
})();
