// Run against the main game at MAX/native. Chromium supplies the rail independently
// of the layout viewport so a late safe area can be tested without a second resize.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 806, height: 626 }, isMobile: true, hasTouch: true });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  const cdp = await page.context().newCDPSession(page);
  const rail = (right, left = 0) => cdp.send('Emulation.setSafeAreaInsetsOverride', {
    insets: { top: 0, bottom: 0, left, right },
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { value: true });
    // iOS can keep the screen dimensions in portrait order after turning.
    Object.defineProperty(screen, 'width', { value: 626 });
    Object.defineProperty(screen, 'height', { value: 890 });
  });
  await rail(84);
  const url = new URL('?playtest&level=wallplant-lab', process.argv[2] || 'http://127.0.0.1:5194/');
  await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.__game?.getLoadingDiagnostics().animation.active &&
    document.querySelector('.game-transition-curtain.active'), null, { timeout: 120000 });
  for (const selector of ['.game-loading-motion', '.game-transition-curtain']) {
    assert.deepEqual(await page.locator(selector).boundingBox(), { x: 0, y: 0, width: 890, height: 626 }, selector);
  }
  await page.waitForFunction(() => !window.__game.gameFlow.blocksGameplay &&
    !window.__game.gameFlow.startupLoading, null, { timeout: 240000 });

  async function checkGame(width, height) {
    await page.waitForFunction(([w, h]) => {
      const canvas = window.__game.renderer.domElement;
      return canvas.width === w && canvas.height === h;
    }, [width, height], { timeout: 60000, polling: 100 });
    assert.deepEqual(await page.locator('#app canvas').boundingBox(), { x: 0, y: 0, width, height });
    assert.equal(await page.evaluate(() => window.__game.camera.aspect), width / height);
  }
  await checkGame(890, 626);
  const right = await page.locator('.tc-cluster').boundingBox();
  assert.equal(right.x + right.width, 806 - 16, 'the fixed buttons should clear the rail only once');
  for (const [key, action] of Object.entries({ x: 'jumpHeld', o: 'grabHeld', sq: 'spinHeld', tri: 'grindHeld' })) {
    const box = await page.locator('[data-touch-button="' + key + '"]').boundingBox();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart',
      touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
    assert.ok(await page.evaluate(action => window.__touch[action], action), key);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  await rail(0);
  await checkGame(806, 626); // A page kept clear of the rail cannot draw underneath it.
  await rail(0, 84);
  await checkGame(890, 626);
  await page.setViewportSize({ width: 626, height: 831 });
  await checkGame(626, 890);
  await page.setViewportSize({ width: 890, height: 626 });
  await checkGame(890, 626);
  assert.deepEqual(errors, []);
  console.log('PASS Home Screen loading, landscape render size, touch buttons, late rail and portrait rotation');
} finally {
  await browser.close();
}
