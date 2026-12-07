import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const require = createRequire(import.meta.url);
let modulePath = process.env.PLAYWRIGHT_MODULE;
if (!modulePath) {
  try { modulePath = require.resolve('playwright'); }
  catch { modulePath = join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs'); }
}
const {chromium} = await import(pathToFileURL(modulePath).href);
const url = new URL('storm-dialogue.html', process.argv[2] || 'http://127.0.0.1:5479/');
const browser = await chromium.launch({channel: 'chrome', headless: true});
const page = await browser.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1});
page.setDefaultTimeout(60000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text() + ' ' + msg.location().url); });
page.on('response', response => { if (response.status() >= 400) errors.push(response.url() + ' ' + response.status()); });
await page.addInitScript(() => {
  const nativePlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (this.hasAttribute('data-storm-dialogue') && !window.stormTestVoice) {
      return Promise.reject(new DOMException('Gesture required', 'NotAllowedError'));
    }
    return nativePlay.call(this);
  };
  document.addEventListener('click', event => {
    if (event.target.closest('.storm-dialogue-ui button')) window.stormTestVoice = true;
  }, true);
  Object.defineProperty(navigator, 'getGamepads', {value: () => {
    if (!window.stormTestPad) return [];
    return [{id: window.stormTestPad, index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
      buttons: Array.from({length: 17}, (_, i) => {
        const pressed = i === 3 && !!window.stormTestNorth;
        return {pressed, touched: pressed, value: Number(pressed)};
      })}];
  }});
});
const root = page.locator('.storm-dialogue-ui');
const start = root.locator('button').first();
const skip = root.locator('[data-input-action="cutsceneSkip"]');
const state = () => page.evaluate(() => {
  const g = window.__game, p = g.player, l = g.getLevel();
  return {level: g.getCurrentLevel().id, position: p.pos.toArray(), start: l.spawnPos.toArray(),
    bank: l.currentSpawn.toArray(), checkpoint: !!l.activeCheckpoint, preview: p.animationPreviewActive,
    head: p.characterHeadStyle, blocked: g.gameFlow.blocksGameplay};
});
async function atStart(level) {
  await root.waitFor({state: 'detached'});
  const s = await state();
  assert.equal(s.level, level);
  assert.equal(s.head, 'storm');
  assert.equal(s.preview, false);
  assert.equal(s.blocked, false);
  assert.equal(s.checkpoint, false);
  assert.deepEqual(s.start, s.bank);
  assert.ok(Math.hypot(s.position[0] - s.start[0], s.position[2] - s.start[2]) < .03);
  assert.ok(Math.abs(s.position[1] - s.start[1]) < .25, 'grounded at the level entrance');
  return s;
}
async function fromLab() {
  await page.evaluate(async () => { window.stormTestVoice = false; await window.__game.openCharacterLab(); });
  await page.locator('.clab-button', {hasText: 'Play dialogue'}).click();
  await start.waitFor({state: 'visible'});
}
try {
  await page.goto(url.href, {waitUntil: 'commit'});
  await start.waitFor({state: 'visible', timeout: 180000});
  const level = (await state()).level;
  assert.equal(level, 'beachfront');
  assert.equal(await skip.getAttribute('aria-label'), 'Esc');
  await start.click();
  await page.waitForFunction(() => {
    const audio = document.querySelector('.storm-dialogue-ui audio');
    if (audio?.currentTime >= 1.12) { audio.pause(); return true; }
    return false;
  });
  await page.waitForFunction(() => document.querySelector('.storm-subtitle strong')?.firstChild?.textContent === 'And I just want to be');
  const proof = await page.evaluate(() => {
    const g = window.__game, head = g.player.riderRef.getObjectByName('storm-head-surface');
    const map = document.querySelector('.world-map-ui .world-map-action strong');
    const caption = document.querySelector('.storm-subtitle strong');
    const fonts = element => { const s = getComputedStyle(element); return [s.fontFamily, s.fontWeight, s.fontSize, s.lineHeight]; };
    const facialMeshes = [];
    head.traverse(mesh => { if (mesh.morphTargetInfluences?.some(w => w > .02)) facialMeshes.push(mesh.name); });
    return {mount: head.parent.name, triangles: g.player.stormHeadTriangles, facialMeshes, captionFont: fonts(caption),
      mapFont: fonts(map), bottom: innerHeight - caption.getBoundingClientRect().bottom, resolution: g.renderQualitySettings.regularResolution,
      framebuffer: [g.renderer.domElement.width, g.renderer.domElement.height]};
  });
  assert.equal(proof.resolution, 'max');
  assert.deepEqual(proof.framebuffer, [1440, 900]);
  assert.equal(proof.mount, 'head-presentation');
  assert.equal(proof.triangles, 28266);
  assert.ok(proof.facialMeshes.length >= 4);
  assert.deepEqual(proof.captionFont, proof.mapFont);
  assert.ok(proof.bottom >= 0 && proof.bottom < 110);
  await page.evaluate(() => { document.querySelector('.storm-dialogue-ui audio').currentTime = 2.25; });
  await page.waitForFunction(() => document.querySelector('.storm-subtitle strong')?.firstChild?.textContent === 'awesome in space.');
  for (const [family, glyph] of [['Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 05c4)', 'Triangle'],
      ['DualSense Wireless Controller', 'Triangle'], ['Xbox Wireless Controller', 'Y'],
      ['Nintendo Switch Pro Controller', 'X'], ['Steam Deck Controller', 'Y'], ['DualSense Wireless Controller', 'Triangle']]) {
    await page.evaluate(id => { window.stormTestPad = id; }, family);
    await page.waitForFunction(label => document.querySelector('[data-input-action="cutsceneSkip"]')?.getAttribute('aria-label') === label, glyph);
  }
  if (process.env.STORM_CAPTURE) await page.screenshot({path: process.env.STORM_CAPTURE});
  await page.keyboard.press('Escape');
  await atStart(level);

  const checkpoint = await page.evaluate(() => {
    const g = window.__game, l = g.getLevel(), p = g.player;
    if (!p.warpCheckpoint(l, 1) || !l.activeCheckpoint) throw new Error('A banked playable checkpoint is required');
    return l.currentSpawn.distanceTo(l.spawnPos);
  });
  assert.ok(checkpoint > 1);
  await fromLab();
  await page.evaluate(() => { window.stormTestNorth = true; });
  await atStart(level);
  await page.evaluate(() => { window.stormTestNorth = false; window.stormTestPad = null; });

  await fromLab();
  await start.click();
  await atStart(level);
  await fromLab();
  await root.locator('button').last().click();
  await atStart(level);
  await page.evaluate(() => { window.stormTestVoice = false; window.__game.switchLevel('test'); });
  await fromLab();
  await root.locator('button').last().click();
  await atStart('test');

  // Enter Beachside Run through the ordinary Level Select on the campaign map.
  await page.evaluate(() => {
    window.stormTestVoice = false;
    const g = window.__game;
    g.switchLevel('warproom');
    g.campaign.setDebugUnlockAll(true);
    g.campaign.setMapFocus('beachside-run');
    g.gameFlow.showMapSection('level-select');
  });
  const beach = page.locator('[data-level-key="beachside-run"]');
  if (!(await beach.count())) await page.getByRole('button', {name: 'Next island'}).click();
  await beach.click();
  if (!(await root.count())) {
    const select = page.getByRole('button', {name: 'SELECT', exact: true});
    if (await select.count()) await select.click();
  }
  await start.waitFor({state: 'visible', timeout: 180000});
  await page.keyboard.press('Escape');
  await atStart('beachfront');
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({level, checkpointDistance: checkpoint, ...proof,
    exits: ['keyboard', 'north button after checkpoint', 'natural end', 'on-screen Skip', 'Carlisle Coast', 'campaign level select']}));
} finally {
  await browser.close();
}
