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
  const fireAssets = [];
  page.on('request', request => {
    if (request.url().includes('/fire-sprites/')) fireAssets.push(request.url());
  });
  page.on('pageerror', error => errors.push(error.stack));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.setDefaultTimeout(process.env.SOFTWARE_GL ? 300000 : 120000);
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
    const basin = game.getLevel().root.getObjectByName('Procedural fire · bonfire');
    return game.player.grounded && basin?.uniforms.time.value > 0 && game.flameHeat.diagnostics.sources > 0;
  });
  assert.match(await page.locator('.hud-build').textContent(), /Codex\/sol fork/);
  const start = await page.evaluate(() => {
    const game = window.__game;
    const court = game.getLevel().root.getObjectByName('Ember Court fire exhibition');
    const fires = court.children.filter(object => object.name.startsWith('Procedural fire · '));
    const lights = court.children.filter(object => object.isPointLight && object.intensity > 0);
    return {
      z: game.player.pos.z,
      arrangements: fires.map(fire => fire.arrangement),
      phases: fires.map(fire => fire.uniforms.phase.value),
      lit: fires.filter(fire => lights.some(light => light.position.distanceTo(fire.position) < 1))
        .map(fire => fire.arrangement),
      time: fires[0].uniforms.time.value,
      heat: game.flameHeat.diagnostics,
    };
  });
  assert.equal(start.arrangements.length, 15);
  assert.equal(new Set(start.arrangements).size, 8);
  assert.equal(new Set(start.phases).size, 15, 'separate fires have independent flow');
  for (const source of ['torch', 'bonfire', 'wall', 'ring', 'jet', 'vortex']) {
    assert.ok(start.lit.includes(source), source + ' retains its cast light');
  }
  assert.equal(start.heat.sources, 15);
  assert.equal(start.heat.dropped, 0);
  assert.deepEqual(start.heat.copySize, [1280, 720]);
  await page.keyboard.down('w');
  await page.waitForFunction(z => window.__game.player.pos.z < z - 1, start.z);
  await page.keyboard.up('w');
  const end = await page.evaluate(() => {
    const game = window.__game;
    return {
      time: game.getLevel().root.getObjectByName('Procedural fire · torch').uniforms.time.value,
      glError: game.renderer.getContext().getError(),
    };
  });
  assert.ok(end.time > start.time);
  assert.equal(end.glError, 0);
  assert.deepEqual(fireAssets, []);
  assert.deepEqual(errors, []);
  console.log('PASS Ember Court via the debug picker, eight procedural studies, seven extra torches, native heat, no flame sheets and a responsive player.');
} finally {
  await browser.close();
}
