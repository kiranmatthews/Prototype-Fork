// A wide canvas alone is insufficient. WebKit can paint over the status
// column when a fixed container covers the middle of the page's right edge.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
});
try {
  const page = await browser.newPage({ viewport: { width: 867, height: 669 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(180000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, right: 0, bottom: 34, left: 0 } });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { value: true });
    Object.defineProperty(document, 'fullscreenEnabled', { value: false });
    Object.defineProperty(screen, 'width', { value: 466 });
    Object.defineProperty(screen, 'height', { value: 678 });
    Object.defineProperty(window, 'outerWidth', { value: 951 });
    Object.defineProperty(window, 'outerHeight', { value: 669 });
    localStorage.setItem('solProtoCampaignSavesV1', JSON.stringify([{ v: 1, slot: 1, lives: 4, fruit: 22 }]));
  });

  async function checkScreen(name, selector) {
    const state = await page.evaluate(selector => {
      const canvas = window.__game.renderer.domElement;
      const layer = document.querySelector(selector);
      const bounds = layer.getBoundingClientRect();
      // Include transparent input layers and elements with pointer-events:none.
      const fixed = [...document.querySelectorAll('body > *, .game-hud-layer > *')].filter(el => {
        const style = getComputedStyle(el);
        if (style.visibility === 'hidden' || !['fixed', 'sticky'].includes(style.position)) return false;
        const r = el.getBoundingClientRect();
        return r.height >= innerHeight * .9 && r.left <= innerWidth - 4 && r.right >= innerWidth - 4;
      }).map(el => el.className || el.id || el.tagName);
      return {
        canvas: [canvas.clientWidth, canvas.clientHeight, window.__game.camera.aspect],
        layout: [innerWidth, innerHeight, visualViewport.scale, scrollX, scrollY],
        layer: [getComputedStyle(layer).position, bounds.width, bounds.height], fixed,
      };
    }, selector);
    assert.deepEqual(state.fixed, [], name + ' has a fixed container over the right edge');
    assert.deepEqual(state.canvas, [951, 669, 951 / 669], name);
    assert.deepEqual(state.layout, [867, 669, 1, 0, 0], name);
    assert.deepEqual(state.layer, ['absolute', 951, 669], name);
    console.log('PASS', name);
  }

  async function checkCentred(selector) {
    const box = await page.locator(selector).boundingBox();
    assert.ok(box && Math.abs(box.x + box.width / 2 - 951 / 2) < 1, selector + ' should be centred on the canvas');
  }

  await page.goto(process.argv[2] || 'http://127.0.0.1:5194/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game?.gameFlow.currentScreen === 'launch' && !window.__game.gameFlow.isLoading);
  await checkScreen('Title', '.game-shell');
  await checkCentred('.game-logo');
  await checkCentred('[aria-label="Continue save slot 1"]');
  await page.locator('[aria-label="Continue save slot 1"]').tap();
  await page.waitForFunction(() => window.__game.gameFlow.loadingPhase && document.querySelector('.game-transition-curtain.active'));
  await checkScreen('Continue loading', '.game-transition-curtain');
  const waitForMap = () => page.waitForFunction(() => !window.__game.gameFlow.blocksGameplay &&
    document.body.classList.contains('world-map-active') && window.__worldMapUI.presentationDiagnostics?.draws > 0);
  await waitForMap();
  await checkScreen('Island map', '.world-map-ui');
  await checkCentred('.world-map-actions');
  assert.deepEqual(await page.evaluate(() => {
    const camera = window.__worldMapUI.presentation.camera;
    return [camera.right - camera.left, camera.top - camera.bottom];
  }), [951, 669], 'the map card uses the same display as the game');
  await page.locator('.world-map-actions button:has([data-input-action="mapOptions"])').tap();
  await page.waitForFunction(() => window.__game.gameFlow.currentScreen === 'options');
  await checkScreen('Map options', '.game-shell');
  await checkCentred('.game-options-layout');
  const close = await page.locator('.game-map-close').boundingBox();
  assert.ok(close.x + close.width <= 867, 'Back must remain tappable');
  await page.locator('.game-map-close').tap();
  await waitForMap();
  await checkScreen('Return to map', '.world-map-ui');
  await checkCentred('.world-map-actions');
  const play = page.locator('.world-map-enter');
  assert.equal(await play.locator('.world-map-enter-touch').isVisible(), true);
  assert.equal(await play.locator('[data-input-action="mapEnter"]').isVisible(), false, 'Touch should show just one plain Play label');
  await play.tap();
  await page.waitForFunction(() => !window.__game.gameFlow.blocksGameplay && !document.body.classList.contains('world-map-active'));
  await checkScreen('Gameplay', '#app');
  await checkCentred('.game-hud-layer');
  const life = await page.locator('.hud-life-row').evaluate(el => {
    // This counter hides between events. Use its layout before the reveal animation.
    return el.offsetLeft + el.offsetWidth;
  });
  assert.equal(life, 855, 'Life moves 30 points right and leaves 12 for the ring before the clock');
  const pause = await page.locator('.tc-pause').boundingBox();
  await page.touchscreen.tap(pause.x + pause.width / 2, pause.y + pause.height / 2);
  await page.waitForFunction(() => window.__game.gameFlow.currentScreen === 'pause');
  await checkScreen('Pause', '.game-shell');
  await checkCentred('.game-pause-layout');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
