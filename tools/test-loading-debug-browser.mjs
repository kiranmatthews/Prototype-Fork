// Exercise real MENU clicks while startup and level preparation still own input.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(180000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.addInitScript(() => {
    let game;
    Object.defineProperty(window, '__game', {
      configurable: true,
      get: () => game,
      set(value) {
        game = value;
        const flow = game.gameFlow;
        const prepare = flow.prepareMenuPresentation.bind(flow);
        flow.prepareMenuPresentation = async () => {
          flow.prepareMenuPresentation = prepare;
          await new Promise(resolve => { window.releaseStartup = resolve; });
          await prepare();
        };
        const wait = flow.callbacks.waitForDestinationAssets;
        flow.callbacks.waitForDestinationAssets = async () => {
          flow.callbacks.waitForDestinationAssets = wait;
          await new Promise(resolve => { window.releaseTransition = resolve; });
          await wait();
        };
      },
    });
  });
  await page.goto(process.argv[2] || 'http://127.0.0.1:5419/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.releaseStartup || document.querySelector('#game-startup[data-failed]'));
  assert.deepEqual(errors, []);
  const tab = id => page.locator('[data-debug-tab="' + id + '"]');
  const level = name => page.locator('.hud-levelplay').filter({ hasText: name }).first();
  await page.keyboard.press('Enter');
  await page.keyboard.press('KeyM');
  await tab('text').click();
  assert.ok(await page.locator('.secondary-text-tuner-body').isVisible());
  await page.keyboard.press('F10');
  assert.equal(await tab('crt').getAttribute('aria-expanded'), 'true');
  await tab('menu').click();
  await level('Rolling Bones Bonus').click();
  assert.equal(await page.evaluate(() => window.__game.gameFlow.currentScreen), 'launch');
  assert.equal(await page.evaluate(() => window.__game.gameFlow.loadingPhase), null);
  console.log('PASS startup input lock, M, TEXT, F10 and queued MENU selection');
  await page.evaluate(() => window.releaseStartup());
  await page.waitForFunction(() => window.releaseTransition);
  assert.equal(await page.evaluate(() => window.__game.getCurrentLevel().id), 'bonus-rolling-bones');
  await page.keyboard.press('KeyM');
  assert.equal(await tab('menu').isVisible(), false);
  await page.keyboard.press('KeyM');
  await tab('render').click();
  assert.equal(await tab('render').getAttribute('aria-expanded'), 'true');
  await level('Rolling Bones Bonus').click();
  await level('Sunset Safari Bonus').click();
  await page.evaluate(() => window.releaseTransition());
  // Two serial native-resolution GPU warmups can take several minutes on SwiftShader.
  await page.waitForFunction(() => !window.__game.gameFlow.blocksGameplay, null, { timeout: 600000 });
  assert.equal(await page.evaluate(() => window.__game.getCurrentLevel().id), 'bonus-custard-creek');
  assert.deepEqual(errors, []);
  console.log('PASS transition controls and clean gameplay handoff');
} finally {
  await browser.close();
}
