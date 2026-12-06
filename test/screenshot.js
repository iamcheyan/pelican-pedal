const { chromium } = require('playwright-core');
(async () => {
  const exe = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  const errors = [];
  // Desktop
  let page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.goto('http://localhost:8123/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await page.screenshot({ path: '/tmp/shot-menu.png' });
  await page.keyboard.press('Space');
  await page.waitForTimeout(3500);
  await page.screenshot({ path: '/tmp/shot-play.png' });
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(300);
  await page.screenshot({ path: '/tmp/shot-pause.png' });
  await page.keyboard.press('KeyP');
  await page.evaluate(() => window.__pelican.gameOver());
  await page.waitForTimeout(400);
  await page.screenshot({ path: '/tmp/shot-over.png' });
  await page.close();
  // Mobile
  page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  page.on('console', m => { if (m.type() === 'error') errors.push('m-console: ' + m.text()); });
  page.on('pageerror', e => errors.push('m-pageerror: ' + e.message));
  await page.goto('http://localhost:8123/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.screenshot({ path: '/tmp/shot-mobile-menu.png' });
  await page.touchscreen.tap(195, 400);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: '/tmp/shot-mobile-play.png' });
  await page.close();
  await browser.close();
  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'NO CONSOLE ERRORS');
})();
