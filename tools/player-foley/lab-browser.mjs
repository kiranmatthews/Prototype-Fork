// Use the built game through the actual menu, then its production fixed step.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] ?? 'http://127.0.0.1:4173/';
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  headless: true,
  args: [
    '--autoplay-policy=no-user-gesture-required',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
  ],
});
try {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.log('error', e.message.slice(0, 220));
  });
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('sfx: failed')) {
      errors.push(m.text());
      console.log('console', m.text().slice(0, 220));
    }
  });
  await page.goto(new URL('?playtest&level=flats&tool=menu', base).href, {
    waitUntil: 'domcontentloaded',
    timeout: 120000,
  });
  const wait = { timeout: 300000, polling: 400 };
  const row = page.locator('button.hud-levelplay[title="Sound Check"]');
  await row.waitFor({ state: 'visible', timeout: 300000 });
  console.log(
    'opened MENU from',
    await page.evaluate(() => [
      window.__game.getCurrentLevel().id,
      !!document.querySelector('#sound-check-hud'),
    ]),
  );
  await row.click({ timeout: 70000 });
  await page.waitForFunction(
    () => {
      const g = window.__game;
      return (
        g?.getCurrentLevel()?.id === 'sound-check' &&
        !g.gameFlow.blocksGameplay &&
        g.player.grounded &&
        g.frameStats.totalFixedSteps > 0 &&
        document.querySelector('#sound-check-hud')
      );
    },
    null,
    wait,
  );
  console.log(
    'selected',
    await page.evaluate(() => [
      window.__game.getCurrentLevel().id,
      window.__game.renderQualitySettings.regularResolution,
      document.querySelector('#sound-check-hud select').selectedOptions[0].text,
    ]),
  );
  const hud = page.locator('#sound-check-hud');
  const picker = hud.getByLabel('Restart at station');
  assert.match(await hud.getByLabel('Restart on left lane').innerText(), /^Left/);
  assert.match(await hud.getByLabel('Restart on right lane').innerText(), /^Right/);
  assert.equal(await picker.locator('option').count(), 31);
  const start = await page.evaluate(() => ({
    quality: window.__game.renderQualitySettings.regularResolution,
    stamp: document.querySelector('.hud-build')?.textContent,
    grounded: window.__game.player.grounded,
  }));
  assert.match(start.stamp, /Codex\/sol fork/);
  assert.equal(start.quality, 'max');
  assert.ok(start.grounded);
  const capture = async (label) => {
    if (!process.env.LAB_CAPTURE) return;
    const steps = await page.evaluate(() => window.__game.frameStats.totalFixedSteps);
    await page.waitForFunction((n) => window.__game.frameStats.totalFixedSteps > n + 40, steps, wait);
    await page.screenshot({ path: process.env.LAB_CAPTURE + '/' + label + '.png', timeout: 90000 });
  };
  // Close the menu before reviewing the full course and its controls.
  await page.locator('#debug-tab-menu').click({ timeout: 90000 });
  await capture('Sound-Check-Start');
  await hud.getByLabel('Next station').click({ timeout: 90000 });
  await page.waitForFunction(() => window.__game.player.pos.z < -40, null, wait);
  await picker.selectOption('14');
  await page.waitForFunction(() => window.__game.player.pos.z === -563, null, wait);
  await hud.getByLabel('Restart on left lane').click({ timeout: 90000 });
  await page.waitForFunction(() => window.__game.player.pos.x === -7, null, wait);
  await capture('Sound-Check-Bridges');
  await hud.getByLabel('Reset props and retry lane').click({ timeout: 90000 });
  assert.equal(await page.evaluate(() => window.__game.player.pos.x), -7);
  await hud.getByLabel('Show event history and original files').click({ timeout: 90000 });
  const files = hud.getByLabel('Original recording');
  assert.equal(await files.locator('option').count(), 107);
  await files.selectOption('crateBreak1');
  await hud.getByLabel('Play original once').click({ timeout: 90000 });
  await page.waitForFunction(
    () => document.querySelector('#sound-check-hud').innerText.includes('audition / crateBreak1'),
    null,
    wait,
  );
  await capture('Sound-Check-Inspector');
  await hud.getByLabel('Stop audition').click({ timeout: 90000 });
  await hud.getByLabel('Show event history and original files').click({ timeout: 90000 });
  await picker.selectOption('15');
  await page.waitForFunction(() => window.__game.player.pos.z === -603, null, wait);
  await capture('Sound-Check-Swings');
  await picker.selectOption('21');
  await page.waitForFunction(() => window.__game.player.pos.z === -843, null, wait);
  await hud.getByLabel('Restart on right lane').click({ timeout: 90000 });
  await page.waitForFunction(() => window.__game.player.pos.x === 7, null, wait);
  await capture('Sound-Check-Pickups');
  const results = await page.evaluate(() => {
    const g = window.__game,
      p = g.player,
      l = g.getLevel(),
      dt = 1 / 60;
    const place = (x, z) => p.respawn(l, true, false, { position: p.pos.clone().set(x, 0.08, z) });
    const tick = (n, input = {}) => {
      const held = {
        ...g.input,
        moveX: 0,
        moveY: 0,
        jumpHeld: false,
        jumpPressed: false,
        jumpReleased: false,
        grindHeld: false,
        grindPressed: false,
        ...input,
        consumeEdges() {},
      };
      p.step(dt, held, l);
      l.update(dt);
      p.flushLevelCrateRewards(l);
      p.commitRenderStep(l);
      return p.state;
    };
    const ride = (n, grind = false) =>
      tick(n, {
        moveY: 1,
        jumpHeld: true,
        jumpPressed: n === 0,
        grindHeld: grind && n >= 25,
        grindPressed: grind && n === 25,
      });
    const pickup = (jumpAt) => {
      place(7, -843);
      let launched = false,
        held = false;
      for (let i = 0; i < 234; i++) {
        const jump = !launched && -840 - p.pos.z > jumpAt;
        tick(i, { moveY: 1, jumpPressed: jump, jumpHeld: jump, jumpReleased: held });
        held = jump;
        launched ||= jump;
      }
      return [l.crystalPickup.collected, p.grounded];
    };
    const attempts = [pickup(12), pickup(29), pickup(21.5)];
    place(2, -35);
    for (let i = 0; i < 110; i++) ride(i);
    const checkpoint = [l.checkpoints[0].active, l.currentSpawn.z];
    place(22, -3);
    let fell = false;
    for (let i = 0; i < 220; i++) fell = tick(i) === 'dead' || fell;
    const respawn = [fell, p.grounded, p.pos.z];
    place(-4.5, -3);
    for (let i = 0; i < 105; i++) ride(i, true);
    const rail = [p.state, p.soundContact];
    place(4.8, -3);
    let pad = false;
    for (let i = 0; i < 170; i++) {
      ride(i);
      if (p.grounded && p.pos.y > 1.2 && p.pos.z < -17) pad = true;
    }
    p.respawn(l, true);
    const changes = [];
    for (let i = 0; i < 4700 && p.state !== 'finished'; i++) {
      ride(i);
      if (p.soundContact && p.soundContact !== changes.at(-1)) changes.push(p.soundContact);
    }
    return { attempts, checkpoint, respawn, rail, pad, changes, gate: p.state, z: p.pos.z };
  });
  console.log(results);
  assert.deepEqual(results.attempts, [
    [false, true],
    [false, true],
    [true, true],
  ]);
  assert.deepEqual(results.checkpoint, [true, -43]);
  assert.deepEqual(results.respawn, [true, true, -3]);
  assert.deepEqual(results.rail, ['grind', 'metal']);
  assert.ok(results.pad);
  assert.equal(results.gate, 'finished');
  assert.equal(new Set(results.changes).size, 14);
  assert.deepEqual(errors, []);
  console.log('PASS browser MENU, checkpoint, death and recovery, grind, pad, all surfaces and gate');
} finally {
  await b.close();
}
