import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ??
  join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs'));
const base = process.argv[2] ?? 'http://127.0.0.1:5187/';
const out = process.env.SKYSTREAM_BONUS_OUTPUT ?? join(tmpdir(), 'skystream-bonus-review');
await mkdir(out, { recursive: true });
const bundled = await build({ entryPoints: ['tools/cumulus-browser-runtime.mjs'], bundle: true,
  write: false, format: 'iife', globalName: 'cloudReview', target: 'es2022' });
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' }),
  args: process.env.SOFTWARE_GL ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] : [],
});
const viewport = { width: 1600, height: 900 };
const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
const errors = [], report = { base, errors };
const recordError = message => { console.error(message); errors.push(message); };
page.on('pageerror', e => recordError(e.message));
page.on('console', m => { if (m.type() === 'error') recordError(m.text()); });
page.setDefaultTimeout(900000);
const ready = id => page.waitForFunction(id => window.__game?.getCurrentLevel().id === id &&
  !__game.gameFlow.blocksGameplay && !__game.gameFlow.loadingPhase && !__game.getWarpArrival() &&
  __game.player.grounded && !__game.input.menuReleaseGuard && __game.player.state !== 'dead', id, { polling: 250 });
async function snapshot(key) {
  const state = await page.evaluate(() => {
    const g = __game, p = g.player, l = g.getLevel();
    let clouds = 0;
    l.root.traverse(o => { if (o.userData.cloudPlatformVisual) clouds++; });
    return { id: g.getCurrentLevel().id, position: p.pos.toArray(), state: p.state,
      lives: p.lives, fruit: p.fruit, deaths: p.totalDeaths, bonusCrates: p.bonusCrates, completed: l.bonusRoundCompleted,
      sameParent: l === window.cloudBonusParent, sky: l.skyPreset, clouds,
      contacts: l.groundMeshes.filter(o => o.userData.cloudRoad).length, ropeSwings: l.ropeSwings.length, ropes: l.ropes.length,
      resolution: g.renderQualitySettings.regularResolution, canvas: [g.renderer.domElement.width, g.renderer.domElement.height] };
  });
  console.log(key, state);
  report[key] = state;
  assert.equal(state.resolution, 'max');
  assert.deepEqual(state.canvas, [viewport.width, viewport.height]);
}
async function fall() {
  // Jump back off the first cloud so the automatic edge stop cannot
  // save the player. Release the direction before the next spawn.
  const clock = await page.evaluate(() => {
    if (!__game.launchReview) return false;
    __game.launchReview.rate = 0;
    return true;
  });
  const advance = frames => page.evaluate(async frames => {
    const clock = __game.launchReview;
    clock.advance = frames / 60;
    while (clock.advance) await new Promise(resolve => requestAnimationFrame(resolve));
  }, frames);
  // Let the first neutral poll clear the menu/warp input guard.
  if (clock) await advance(2);
  await page.keyboard.down('Space');
  if (clock) await advance(26);
  else await page.waitForTimeout(500);
  await page.keyboard.up('Space');
  await page.keyboard.down('ArrowLeft');
  try {
    if (clock) {
      for (let i = 0; i < 6; i++) {
        await advance(36);
        if (await page.evaluate(() => __game.player.state === 'dead')) break;
      }
      await snapshot('fall');
      assert.equal(report.fall.state, 'dead');
    }
    await page.waitForFunction(() => __game.player.state === 'dead' || __game.getCurrentLevel().id === 'skystream');
  } finally {
    await page.keyboard.up('ArrowLeft');
    if (clock) await page.evaluate(() => { __game.launchReview.rate = 6; });
  }
}
try {
  await page.goto(new URL('?playtest&level=bonus-skystream&launchReview', base).href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => { if (__game.launchReview) __game.launchReview.rate = 4; });
  await ready('bonus-skystream');
  await snapshot('spawn');
  assert.equal(report.spawn.contacts, 6);
  assert.equal(report.spawn.clouds, 12);
  await fall();
  await ready('bonus-skystream');
  await snapshot('recovery');
  assert.ok(Math.abs(report.recovery.position[0] - report.spawn.position[0]) < .5);

  // Open the parent from the level menu, then play its actual linked room.
  const visible = () => page.evaluate(() => __game.gameFlow.developerChromeVisible);
  if (!await visible()) await page.keyboard.press('m');
  const menu = page.locator('#debug-tab-menu');
  if (await menu.getAttribute('aria-expanded') !== 'true') await menu.click();
  await page.locator('[data-level-id="skystream"] button.hud-levelplay').click();
  if (await visible()) await page.keyboard.press('m');
  await ready('skystream');
  await page.evaluate(() => { window.cloudBonusParent = __game.getLevel(); });
  await snapshot('parent');
  assert.equal(report.parent.ropeSwings, 0);
  assert.equal(report.parent.ropes, 0);

  await page.evaluate(() => __game.enterBonusRound());
  await ready('bonus:skystream');
  await fall();
  await ready('skystream');
  await snapshot('failedReturn');
  assert.ok(report.failedReturn.sameParent);
  assert.equal(report.failedReturn.completed, false);
  for (const key of ['fruit', 'lives', 'deaths', 'bonusCrates']) assert.equal(report.failedReturn[key], report.parent[key]);

  await page.evaluate(() => __game.enterBonusRound());
  await ready('bonus:skystream');
  await snapshot('bonus');
  assert.equal(report.bonus.sky, 'clouds');
  await page.screenshot({ path: join(out, 'session-arrival-native.png') });
  await page.addScriptTag({ content: bundled.outputFiles[0].text });
  await page.evaluate(() => {
    cloudReview.installCumulusPilot();
    if (__game.launchReview) __game.launchReview.rate = 0;
  });
  // The development review clock batches ordinary fixed input steps between
  // native renders on software WebGL. Production uses its normal game clock.
  let shot = false;
  const banks = new Set([740, 925, 1295, 1480, 1665, 1850]);
  for (let i = 0; i < 2000; i++) {
    const state = await page.evaluate(async () => {
      const clock = __game.launchReview, r = window.cumulusPilotReport;
      if (clock && !r.done) clock.advance = 185 / 60;
      await new Promise(resolve => requestAnimationFrame(resolve));
      if (r.done && clock) clock.rate = 6;
      return { stage: r.stage, frame: r.frame, done: r.done, eyeOpen: r.actions.some(a => a.name === 'Land on the Cloud eye switch') };
    });
    if (process.env.SOFTWARE_GL) console.log('Flight', state);
    if (state.done) break;
    if (!shot && state.eyeOpen) {
      await page.screenshot({ path: join(out, 'cloud-eye-native.png') });
      shot = true;
    } else if (process.env.SKYSTREAM_CAPTURE_ROUTE && banks.delete(state.frame)) {
      await page.screenshot({ path: join(out, 'bank-' + state.frame + '.png') });
    }
    if (!process.env.SOFTWARE_GL) await page.waitForTimeout(50);
  }
  report.journey = await page.evaluate(() => window.cumulusPilotReport);
  const { result, failure, done, sourceMatches } = report.journey;
  assert.equal(failure, null);
  assert.ok(done && sourceMatches);
  assert.equal(result.cratesBroken, result.totalCrates);
  assert.equal(result.deaths, 0);
  await ready('skystream');
  await snapshot('returned');
  assert.ok(report.returned.sameParent && report.returned.completed);
  assert.equal(report.returned.bonusCrates, result.cratesBroken);
  assert.equal(report.returned.deaths, report.parent.deaths);
  assert.deepEqual(errors, []);
  console.log('Cloud route passed', result);
} finally {
  await writeFile(join(out, 'browser-session.json'), JSON.stringify(report, null, 2));
  await browser.close();
}
