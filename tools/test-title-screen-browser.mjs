// On-demand smoke test against the game root. All saves belong to a new
// browser context. Run with a local PLAYWRIGHT_MODULE if needed.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = process.argv[2] || 'http://127.0.0.1:5173/';
const out = process.env.TITLE_OUTPUT;
if (out) await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const errors = [];
async function openPage(options) {
  const page = await browser.newPage({locale: 'en-US', ...options});
  page.setDefaultTimeout(240000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return page;
}
let page = await openPage({ viewport: {width: 1280, height: 720} });
const capture = name => out && page.screenshot({ path: join(out, name + '.png') });
const wait = screen => page.waitForFunction(s => {
  const f = window.__game?.gameFlow;
  return f && !f.startupLoading && !f.loadingPhase && f.currentScreen === s &&
    !document.querySelector('.game-shell-panel[data-roo-menu-pending]');
}, screen);
const frames = n => page.evaluate(n => new Promise(resolve => {
  const next = () => --n ? requestAnimationFrame(next) : resolve();
  requestAnimationFrame(next);
}), n);
const actions = () => page.locator('.game-launch-card button');
const action = text => actions().filter({hasText:text});
const title = () => page.evaluate(() => window.__game.getTitleDiagnostics());
async function checkLayout(expected) {
  const { heading, rows, buffer, pageWidth, composited } = await page.evaluate(() => {
    const g = window.__game, c = g.renderer.domElement;
    return {
      heading: document.querySelector('.game-logo').getBoundingClientRect().toJSON(),
      rows: Array.from(document.querySelectorAll('.game-launch-card button'), b => b.getBoundingClientRect().toJSON()),
      pageWidth: document.documentElement.scrollWidth,
      buffer: [c.width, c.height], composited: g.getGameFlowSurfaceDiagnostics().composited,
    };
  });
  const { width, height } = page.viewportSize();
  assert.deepEqual(await actions().allTextContents(), expected);
  assert.deepEqual(buffer, [width, height]);
  assert.ok(composited && pageWidth <= width + 1 && heading.top >= 0);
  for (const [i, row] of rows.entries()) {
    assert.ok(row.top >= (i ? rows[i-1] : heading).bottom - .5 && row.bottom <= height);
    assert.ok(Math.abs(row.left + row.width/2 - width/2) < 1);
  }
}

// Start from the desktop Save & Quit state in a new touch browser. Keeping
// the GLBs pending must never lock the player out of the menu.
async function checkTouch(storageState) {
  await page.close();
  page = await openPage({storageState, viewport: {width:390,height:844},
    isMobile:true, hasTouch:true, deviceScaleFactor:1, reducedMotion:'reduce'});
  let release, held = 0;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route('**/map-landmarks/*.glb', async route => {
    held++;
    await pending;
    await route.continue();
  });
  try {
    await page.goto(url, {waitUntil:'domcontentloaded'});
    await wait('launch');
    await checkLayout(['CONTINUE', 'NEW GAME', 'LOAD GAME', 'OPTIONS']);
    const waiting = await title();
    assert.ok(held && !waiting.island);
    assert.deepEqual([waiting.world, waiting.face, waiting.menu], [0, 1, 1]);
    await action('OPTIONS').tap();
    await wait('options');
    await page.locator('.game-map-close').tap();
    await wait('launch');
  } finally { release(); }
  await page.waitForFunction(() => window.__game.getTitleDiagnostics()?.island);
  await page.setViewportSize({width:568, height:320});
  await frames(5);
  const targets = await actions().evaluateAll(rows => rows.map(r => r.getBoundingClientRect().height));
  assert.ok(targets.length === 4 && targets.every(h => h >= 48));
  await capture('touch');
  await action('LOAD GAME').tap();
  await wait('load-slots');
  await page.locator('[data-save-slot="1"]').tap();
  await wait(null);
  assert.equal(await page.evaluate(() => window.__game.campaign.activeSlot), 1);
  assert.equal(await title(), null);
  console.log('Touch input during streaming and occupied Load Game passed');
}

try {
  await page.addInitScript(() => {
    localStorage.setItem('solProtoRenderQuality.v1', JSON.stringify({
      version: 3, enabled: false, baseHeight: 1080, outputMultiplier: 2, fixed60: true,
    }));
    window.opening = [];
    const sample = () => {
      const t = window.__game?.getTitleDiagnostics();
      if (t) window.opening.push([t.seconds, t.beam, t.face, t.world, t.menu]);
      if (!t || t.seconds < 7.25) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await page.goto(url, {waitUntil: 'domcontentloaded'});
  await wait('launch');
  const initial = await page.evaluate(() => window.__game.player.runTime);
  const fresh = ['NEW GAME', 'LOAD GAME', 'OPTIONS'];
  await checkLayout(fresh);
  await page.waitForFunction(() => {
    const t = window.__game.getTitleDiagnostics();
    return t?.artwork && t.island && t.frames >= 2 && t.world === 1 && t.menu === 1;
  });
  const a = await title();
  assert.ok(a.meshes > 10 && a.face === 1 && a.beam === 0);
  const opening = await page.evaluate(() => window.opening);
  assert.ok(opening.some(([time, ...light]) => time <= 1.827 && light.every(v => v === 0)));
  assert.ok(opening.some(([, beam, , world, menu]) => beam > .95 && !world && !menu));
  assert.ok(opening.some(([, , face, world, menu]) => face === 1 && !world && !menu));
  assert.ok(opening.every(([, , face, world, menu]) => face === 1 || (!world && !menu)));
  assert.ok(opening.some(([time, , ,world, menu]) => time >= 5.55 && time < 6.35 && world > 0 && !menu));
  assert.equal(await page.locator('.game-logo').textContent(),'BONEMAN');
  await frames(3);
  assert.notDeepEqual((await title()).camera, a.camera);
  assert.equal(await page.evaluate(() => window.__game.player.runTime), initial);
  console.log('Live island and reveal passed', a.meshes, 'meshes');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await frames(3);
  const still = await title();
  await frames(3);
  assert.ok(still.reducedMotion);
  assert.deepEqual(await title(), still);
  await capture('home');
  for (const [width, height] of [[1024,768],[390,844],[844,390],[1280,720]]) {
    await page.setViewportSize({width, height});
    await frames(4);
    await checkLayout(fresh);
    await capture('home-' + width);
  }
  // Test both display paths at native resolution.
  await page.evaluate(() => window.__game.crtGuestSettings.setEnabled(true));
  await frames(4);
  await checkLayout(fresh);
  await capture('home-crt');
  await page.evaluate(() => window.__game.crtGuestSettings.setEnabled(false));
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await wait('options');
  await page.keyboard.press('Escape');
  await wait('launch');
  await action('LOAD GAME').click();
  await wait('load-slots');
  assert.equal(await page.locator('.game-save-slot:enabled').count(), 0);
  await page.keyboard.press('Escape');
  await wait('launch');
  console.log('Reduced motion, framing, CRT, Options and empty Load Game passed');
  await action('NEW GAME').click();
  await wait('new-slots');
  await page.locator('[data-save-slot="1"]').click();
  await wait(null);
  assert.equal(await title(), null);
  assert.equal(await page.evaluate(() => window.__game.campaign.activeSlot), 1);
  await capture('map');
  console.log('New Game entered the map and released the title');
  await page.keyboard.press('KeyQ');
  await wait('confirm-quit-main');
  await page.getByRole('button', {name:'SAVE & QUIT', exact:true}).click();
  await wait('launch');
  await frames(3);
  await checkLayout(['CONTINUE', ...fresh]);
  await capture('continue');
  const saved = await page.context().storageState();
  await actions().first().click();
  await wait(null);
  assert.equal(await title(), null);
  assert.equal(await page.evaluate(() => window.__game.campaign.activeSlot), 1);
  assert.equal(await page.evaluate(() => window.__game.renderer.getContext().getError()), 0);
  await checkTouch(saved);
  assert.equal(await page.evaluate(() => window.__game.renderer.getContext().getError()), 0);
  assert.deepEqual(errors, []);
  console.log('PASS Save & Quit, Continue, clean WebGL and console.');
} catch (error) {
  console.error('Browser errors', errors.slice(0, 5));
  await capture('failure');
  throw error;
} finally { await browser.close(); }
