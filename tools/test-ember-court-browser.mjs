import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: process.env.SOFTWARE_GL ? ['--enable-unsafe-swiftshader'] : [],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.stack));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.setDefaultTimeout(120000);
  await page.goto(process.argv[2] || 'http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && !document.querySelector('#game-startup'));

  // A direct playtest skips the old level's resource handoff. Use the real picker.
  await page.keyboard.press('m');
  await page.locator('#debug-tab-menu').click();
  await page.locator('.hud-levelplay[title="Ember Court · Fire Lab"]').click();
  await page.waitForFunction(() => {
    const game = window.__game;
    return game.getCurrentLevel().id === 'ember-court' && !game.gameFlow.loadingPhase;
  });
  assert.deepEqual(errors, []);
  // The selected ID can change before the scene and player are switched.
  assert.equal(await page.evaluate(() => window.__game.gameFlow.blocksGameplay), false);
  await page.waitForFunction(() => {
    const game = window.__game;
    const basin = game.getLevel().root.getObjectByName('Sprite fire · bonfire');
    return game.player.grounded && basin?.uniforms.time.value > 0;
  });
  const startZ = await page.evaluate(() => window.__game.player.pos.z);
  await page.keyboard.down('w');
  await page.waitForFunction(z => window.__game.player.pos.z < z - 1, startZ);
  await page.keyboard.up('w');
  assert.deepEqual(errors, []);
  console.log('PASS Ember Court entered from the debug picker with a live basin fire and responsive player.');
} finally {
  await browser.close();
}
