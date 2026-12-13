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
  const page = await browser.newPage({ viewport: { width: 867, height: 669 }, isMobile: true, hasTouch: true });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  const cdp = await page.context().newCDPSession(page);
  const rail = (right, left = 0) => cdp.send('Emulation.setSafeAreaInsetsOverride', {
    insets: { top: 0, bottom: 0, left, right },
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { value: true });
    // Actual open Duo report. screen still describes the folded panel and
    // the inner window reflects an auto-fit scale of 867 / 951.
    if (location.search.includes('playtest')) {
      Object.defineProperty(document, 'fullscreenEnabled', { value: false });
      Object.defineProperty(screen, 'width', { configurable: true, value: 466 });
      Object.defineProperty(screen, 'height', { configurable: true, value: 678 });
      const original = {};
      for (const [key, value] of Object.entries({ innerWidth: 951, innerHeight: 734, outerWidth: 951, outerHeight: 669 })) {
        original[key] = Object.getOwnPropertyDescriptor(window, key);
        Object.defineProperty(window, key, { configurable: true, value });
      }
      window.restoreWindowMetrics = () => Object.defineProperties(window, original);
    } else {
      Object.defineProperty(screen, 'width', { value: 669 });
      Object.defineProperty(screen, 'height', { value: 951 });
    }
  });
  // The missing 84 points are outside the reported window, so the right
  // inset can be zero even when the screen is wider than the window.
  await rail(0);
  const url = new URL('?playtest&level=wallplant-lab', process.argv[2] || 'http://127.0.0.1:5194/');
  await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.__game?.getLoadingDiagnostics().animation.active &&
    document.querySelector('.game-transition-curtain.active'), null, { timeout: 120000 });
  const viewport = await page.locator('meta[name="viewport"]').getAttribute('content');
  for (const setting of ['minimum-scale=1', 'shrink-to-fit=no', 'viewport-fit=cover']) {
    assert.ok(viewport.includes(setting), setting);
  }
  for (const selector of ['html', 'body']) {
    assert.deepEqual(await page.locator(selector).boundingBox(), { x: 0, y: 0, width: 867, height: 669 }, selector);
  }
  for (const selector of ['.game-loading-motion', '.game-transition-curtain']) {
    assert.equal(await page.locator(selector).evaluate(el => getComputedStyle(el).position), 'absolute');
    assert.deepEqual(await page.locator(selector).boundingBox(), { x: 0, y: 0, width: 951, height: 669 }, selector);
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
  await checkGame(951, 669);
  // Once the page returns to unit scale, neither the camera nor canvas
  // should change. Restore the browser's own metrics for rotation checks.
  await page.evaluate(() => {
    window.restoreWindowMetrics();
    Object.defineProperty(screen, 'width', { value: 669 });
    Object.defineProperty(screen, 'height', { value: 951 });
    window.dispatchEvent(new Event('resize'));
  });
  assert.deepEqual(await page.evaluate(() => [innerWidth, innerHeight, visualViewport.scale]), [867, 669, 1]);
  await checkGame(951, 669);
  const right = await page.locator('.tc-cluster').boundingBox();
  assert.equal(right.x + right.width, 867 - 16, 'the fixed buttons should clear the rail only once');
  for (const [key, action] of Object.entries({ x: 'jumpHeld', o: 'grabHeld', sq: 'spinHeld', tri: 'grindHeld' })) {
    const box = await page.locator('[data-touch-button="' + key + '"]').boundingBox();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart',
      touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
    assert.ok(await page.evaluate(action => window.__touch[action], action), key);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  for (const inset of [24, 84]) {
    await rail(inset);
    await checkGame(951, 669);
    assert.equal(await page.locator('.tc-cluster').evaluate(el => el.getBoundingClientRect().right), 867 - 16);
  }
  await page.setViewportSize({ width: 867, height: 594 });
  await checkGame(951, 669);
  await page.setViewportSize({ width: 867, height: 669 });
  await rail(0, 84);
  await checkGame(951, 669);
  await page.setViewportSize({ width: 669, height: 930 });
  await checkGame(669, 951);
  await page.setViewportSize({ width: 951, height: 669 });
  await checkGame(951, 669);
  await rail(84);
  assert.equal(await page.locator('.tc-cluster').evaluate(el => el.getBoundingClientRect().right), 951 - 84 - 8);
  await page.setViewportSize({ width: 680, height: 535 });
  await checkGame(680, 535); // A genuinely smaller window stays windowed.

  // Launch from the saved URL with the shorter reported window as well.
  await rail(0);
  await page.setViewportSize({ width: 867, height: 594 });
  await page.goto(new URL('./', url).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.__game?.gameFlow.currentScreen === 'launch' &&
    !window.__game.gameFlow.startupLoading, null, { timeout: 120000 });
  await checkGame(951, 669);
  const logo = await page.locator('.game-logo').boundingBox();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart',
    touchPoints: [{ x: logo.x + logo.width / 2, y: logo.y + logo.height / 2 }] });
  const info = await page.locator('#game-screen-info').innerText({ timeout: 10000 });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  assert.ok(info.includes('Window 867 × 594') && info.includes('Canvas 951 × 669'), info);
  assert.equal(await page.evaluate(() => !!document.fullscreenElement), false);
  await page.locator('.game-launch-card button').first().tap();
  await page.waitForFunction(() => document.fullscreenElement === document.documentElement &&
    window.__game.gameFlow.currentScreen !== 'launch', null, { timeout: 10000 });
  assert.deepEqual(errors, []);
  console.log('PASS Home Screen loading, touch, missing and partial insets, rotation, windowed mode, title readout and fullscreen');
} finally {
  await browser.close();
}
