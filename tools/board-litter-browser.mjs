// Browser check of the two-board litter limit (`MAX_LITTERED_BOARDS`, src/skateboard/discarded.ts) in the real
// game at MAX/native: six Abandon Ship throws on a flat fixture; the third sends the oldest board away, fading.
//   BASE=http://127.0.0.1:5483 node tools/board-litter-browser.mjs      (a served build; `npm run preview`)
//   OUT=<folder outside the repository> saves pictures of the fade.
// Headless software rendering draws the full game at about 1.5 fps, so once the level is up the page's own
// loop is stepped one drawn frame (one sixtieth of a second) at a time.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url); let modulePath;
try { modulePath = require.resolve('playwright'); } catch { modulePath = homedir() + '/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs'; }
const { chromium } = await import(pathToFileURL(modulePath).href).then(module => module.default ?? module);
const base = (process.env.BASE ?? 'http://127.0.0.1:5483').replace(/\/$/, ''), out = process.env.OUT ?? null;
const levelPage = process.env.PAGE ?? '/?playtest&level=carlisle-coast';
const picture = (page, name) => out ? page.screenshot({ path: `${out}/${name}.png` }) : null;
const fixture = { id: 'litter-limit-smoke', name: 'Litter limit smoke', data: { v: 1, name: 'Litter limit smoke', spawn: [0, .05, 0], killY: -200,
  components: [{ t: 'platform', p: [0, -.5, 0], s: [500, 1, 500] }, { t: 'gate', p: [0, 0, -200] }] } };
const errors = [];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => {
  Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
  const realNow = performance.now.bind(performance), realRaf = window.requestAnimationFrame.bind(window);
  const queue = new Map(); let id = 1e9, now = 0;
  const clock = window.__clock = { manual: false,
    hold() { now = realNow(); clock.manual = true; },
    step(frames = 1) { for (let i = 0; i < frames; i++) { now += 16.7; const due = [...queue.values()]; queue.clear(); for (const callback of due) callback(now); } } };
  performance.now = () => clock.manual ? now : realNow();
  window.requestAnimationFrame = callback => { if (!clock.manual) return realRaf(callback); queue.set(++id, callback); return id; };
  const cancel = window.cancelAnimationFrame.bind(window);
  window.cancelAnimationFrame = handle => { if (!queue.delete(handle)) cancel(handle); };
});
const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
const step = frames => page.evaluate(frames => window.__clock.step(frames), frames);
const pile = () => page.evaluate(() => {
  const boards = window.__game.getLevel().discardedBoards, opacities = [];
  boards.root.traverse(object => { if (object.isMesh && !object.isInstancedMesh) for (const m of [object.material].flat()) if (m.transparent) opacities.push(+m.opacity.toFixed(3)); });
  return { ...boards.diagnostics, opacity: opacities.length ? Math.min(...opacities) : null };
});
const rider = () => page.evaluate(() => { const p = window.__game.player; return { state: p.state, board: p.freeSkate, jump: p.lastJumpType, bailing: p.isBailing, at: p.pos.toArray().map(v => +v.toFixed(2)) }; });
try {
  const started = Date.now();
  await page.goto(`${base}${levelPage}`, { waitUntil: 'domcontentloaded', timeout: 400000 });
  await page.waitForFunction(() => window.__game && !window.__game.gameFlow.blocksGameplay, null, { timeout: 400000 });
  await page.evaluate(async fixture => {
    const g = window.__game; g.campaign.startEphemeral(); g.saveUserLevel(fixture); g.switchLevel(fixture.id); await g.getLevel().prepareJungleAssets();
  }, fixture);
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.__clock.hold());
  await page.waitForTimeout(1500); // (the last real frame hands its next callback to the stepped queue)
  await step(4);
  const report = { loadSeconds: Math.round((Date.now() - started) / 1000), throws: [] };
  const before = await pile();
  // Each throw is the game's own Abandon Ship: a board air, then a rapid double tap of Space.
  const eject = async (x, speed) => {
    for (const k of keys) await page.keyboard.up(k);
    const thrown = (await pile()).thrown;
    await page.evaluate(([x, speed]) => {
      const p = window.__game.player;
      p.pos.set(x, 2.4, 0); p.group.position.copy(p.pos);
      p.state = 'air'; p.grounded = false; p.groundHit = null; p.speed = speed; p.vVel = 0; p.freeSkate = true; p.airFromSkate = true;
      p.airGrav = 'board'; p.boardOllieAir = true; p.airMomentum = true; p.emergencyEjectUsed = false;
    }, [x, speed]);
    await page.keyboard.down('Space'); await step(2);
    await page.keyboard.up('Space'); await step(2);
    await page.keyboard.down('Space'); await step(4);
    await page.keyboard.up('Space'); await step(2);
    const after = await pile();
    assert.equal(after.thrown, thrown + 1, `Abandon Ship threw a board (${JSON.stringify(await rider())})`);
    return after;
  };
  const settle = async (limit = 420) => {
    for (let frames = 0; frames < limit; frames += 10) { await step(10); const d = await pile(); if (d.active === 0 && d.fading === 0) return d; }
    throw new Error('boards did not settle: ' + JSON.stringify(await pile()));
  };
  await eject(-1.3, 1.2); report.throws.push(await settle());
  await eject(0, 1.6); report.throws.push(await settle());
  await picture(page, `1-two-boards`);
  assert.equal(report.throws[1].settledPieces >= 2, true, 'two boards lie about');
  assert.equal(report.throws[1].purged, before.purged, '...and neither was sent away');
  // The third throw sends the oldest away. Follow its fade frame by frame.
  const third = await eject(1.3, 2);
  assert.equal(third.purged, before.purged + 1, 'the third throw purged a board');
  assert.equal(third.fading, 1);
  report.fade = [third.opacity];
  await picture(page, `2-fade-start`);
  for (let frame = 0, guard = 0; guard < 80; guard++) {
    await step(1); frame++;
    const at = await pile();
    if (!at.fading) { report.fadeFrames = frame + 2; break; }
    report.fade.push(at.opacity);
    if (frame === 8 || frame === 18 || frame === 30) await picture(page, `2-fade-${frame}`);
  }
  report.throws.push(await settle());
  await picture(page, `3-after`);
  const last = report.throws[2];
  assert.equal(last.thrown - before.thrown, 3); assert.equal(last.purged - before.purged, 1);
  assert.equal(last.opacity, null, 'nothing see-through is left behind');
  assert.ok(report.fade.length >= 30 && report.fade[0] > .9 && report.fade.at(-1) < .1, 'the purged board faded rather than popped: ' + JSON.stringify(report.fade));
  for (let i = 1; i < report.fade.length; i++) assert.ok(report.fade[i] < report.fade[i - 1], 'its opacity only falls');
  assert.ok(Math.abs(report.fadeFrames - 42) <= 3, `the fade takes 0.7 s (${report.fadeFrames} frames)`);
  // Three more, without waiting for anything to settle: never more than two left lying about.
  for (let i = 0; i < 3; i++) { await eject(-2 + i * 2, 1.2 + i * .4); await step(12); }
  report.final = await settle();
  await picture(page, `4-final`);
  assert.equal(report.final.thrown - before.thrown, 6); assert.equal(report.final.purged - before.purged, 4);
  report.rider = await rider();
  report.build = await page.evaluate(() => ({ build: document.querySelector('.hud-build')?.textContent, canvas: [window.__game.renderer.domElement.width, window.__game.renderer.domElement.height] }));
  report.seconds = Math.round((Date.now() - started) / 1000);
  report.errors = errors;
  console.log(JSON.stringify(report, null, 1));
  assert.deepEqual(errors, []);
  console.log('PASS two-board litter limit: the oldest fades out and goes, in the real game');
} finally {
  for (const k of keys) await page.keyboard.up(k).catch(() => {});
  if (errors.length) console.log('console errors:', errors);
  await browser.close();
}
