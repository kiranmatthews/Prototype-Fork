import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {checkComparison, checkPad} from './compare-browser.mjs';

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
  return {level: g.getCurrentLevel().id, position: p.pos.toArray(), start: l.spawnPos.toArray(), grounded: p.grounded,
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
  // Spawn marks can sit above the deck. A frame after Skip the rider may
  // already have landed directly below the mark.
  assert.ok(Math.abs(s.position[1] - s.start[1]) < .25 ||
    (s.grounded && s.position[1] < s.start[1] && s.position[1] >= s.start[1] - 1), 'grounded at the level entrance');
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
    if (audio?.currentTime >= 1.25) { audio.pause(); return true; }
    return false;
  });
  await page.waitForFunction(() => document.querySelector('.storm-subtitle strong')?.firstChild?.textContent === 'Alright dudes,');
  const proof = await page.evaluate(async () => {
    const g = window.__game, head = g.player.riderRef.getObjectByName('storm-head-surface');
    const map = document.querySelector('.world-map-ui .world-map-action strong');
    const caption = document.querySelector('.storm-subtitle strong');
    const fonts = element => { const s = getComputedStyle(element); return [s.fontFamily, s.fontWeight, s.fontSize, s.lineHeight]; };
    const p = g.player, face = await p.loadStormHead();
    const skull = p.riderRef.getObjectByName('meshy-head-surface');
    const mountedSize = (bounds, profile, scale) => {
      const v = bounds.getSize(p.pos.clone()).multiplyScalar(profile.headSize);
      if (scale) v.multiply(scale);
      return [v.x * profile.headWidth, v.y, v.z * profile.headDepth];
    };
    const stormSize = mountedSize(face.bounds, p.characterHeadProfiles.storm);
    const skullSize = mountedSize(skull.geometry.boundingBox, p.characterHeadProfiles.skull, skull.scale);
    const facialMeshes = [];
    head.traverse(mesh => { if (mesh.morphTargetInfluences?.some(w => w > .02)) facialMeshes.push(mesh.name); });
    return {stamp: document.querySelector('.hud-build')?.textContent, stormSize, skullSize, mount: head.parent.name, triangles: g.player.stormHeadTriangles, facialMeshes, captionFont: fonts(caption),
      mapFont: fonts(map), bottom: innerHeight - caption.getBoundingClientRect().bottom, resolution: g.renderQualitySettings.regularResolution,
      framebuffer: [g.renderer.domElement.width, g.renderer.domElement.height]};
  });
  assert.equal(proof.resolution, 'max');
  assert.deepEqual(proof.framebuffer, [1440, 900]);
  assert.ok(proof.stamp.includes('Codex/sol fork'));
  assert.ok(proof.stormSize.every((n, i) => Math.abs(n - proof.skullSize[i]) < .00001),
    'the complete neutral silhouette must match the canonical skull on each axis');
  assert.equal(proof.mount, 'head-presentation');
  assert.equal(proof.triangles, 28266);
  assert.ok(proof.facialMeshes.length >= 4);
  assert.deepEqual(proof.captionFont, proof.mapFont);
  assert.ok(proof.bottom >= 0 && proof.bottom < 110);
  const performanceCheck = await page.evaluate(async () => {
    const p = window.__game.player, face = await p.loadStormHead();
    const audio = document.querySelector('.storm-dialogue-ui audio');
    const takeAsset = path => fetch(new URL(path + new URL(audio.currentSrc).search, audio.currentSrc)).then(r => r.json());
    const [acting, speech] = await Promise.all([takeAsset('performance-avatar.json'), takeAsset('dialogue.json')]);
    const skin = face.root.getObjectByName('Storm-head'), neck = p.riderRef.getObjectByName('neck');
    const ears = ['Storm-ear-L', 'Storm-ear-R'].map(name => face.root.getObjectByName(name));
    const v = p.pos.clone(), positions = skin.geometry.attributes.position;
    const earVertices = ears.map(ear => {
      const point = skin.worldToLocal(ear.getWorldPosition(v.clone()));
      let nearest = -1, distance = Infinity;
      for (let i = 0; i < positions.count; i++) {
        const d = v.fromBufferAttribute(positions, i).distanceToSquared(point);
        if (d < distance) { nearest = i; distance = d; }
      }
      return nearest;
    });
    let chin = 0, bottom = Infinity;
    for (let i = 0; i < positions.count; i++) {
      v.fromBufferAttribute(positions, i);
      if (Math.abs(v.x) < .04 && v.z > 0 && v.y < bottom) { chin = i; bottom = v.y; }
    }
    const pivot = () => neck.worldToLocal(ears[0].getWorldPosition(v.clone()).lerp(ears[1].getWorldPosition(v), .5));
    const rest = pivot();
    const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const shown = new Set(), smile = [], quiet = [];
    let pivotDrift = 0, renderedEarDrift = 0, minChin = Infinity, maxChin = -Infinity;
    const meshPoint = v.clone();
    for (const t of acting.times.slice(0, -1)) {
      audio.currentTime = t;
      await frames();
      pivotDrift = Math.max(pivotDrift, pivot().distanceTo(rest));
      for (const i of earVertices) {
        const drift = skin.getVertexPosition(i, meshPoint).distanceTo(v.fromBufferAttribute(positions, i));
        renderedEarDrift = Math.max(renderedEarDrift, drift);
      }
      const y = skin.getVertexPosition(chin, v).y;
      minChin = Math.min(minChin, y); maxChin = Math.max(maxChin, y);
      const caption = document.querySelector('.storm-subtitle strong')?.firstChild?.textContent || '';
      if (caption) shown.add(caption);
      if (t < .55 || t > audio.duration - .52) {
        smile.push(skin.morphTargetInfluences[skin.morphTargetDictionary.Face_Smile]);
        const speaking = 'ABCDEFGH'.split('').some(k => skin.morphTargetInfluences[skin.morphTargetDictionary['viseme_' + k]] > .001);
        quiet.push(!speaking && caption === '');
      }
    }
    // Articulate a single jaw shape while the head pose and body are held.
    face.apply({viseme_A: 1});
    const closedChin = skin.getVertexPosition(chin, v.clone());
    const closedEars = earVertices.map(i => skin.getVertexPosition(i, v.clone()));
    face.apply({viseme_D: 1});
    const jawTravel = closedChin.y - skin.getVertexPosition(chin, v).y;
    const earsDuringJaw = Math.max(...earVertices.map((i, n) => skin.getVertexPosition(i, v).distanceTo(closedEars[n])));
    return {frames: acting.times.length - 1, duration: audio.duration, pivotDrift, renderedEarDrift, earsDuringJaw,
      jawTravel, performedChinTravel: maxChin - minChin, quietBookends: quiet.every(Boolean),
      minimumBookendSmile: Math.min(...smile), captions: [...shown], speechStart: speech.metadata.speechStart,
      speechEnd: speech.metadata.speechEnd};
  });
  assert.ok(performanceCheck.pivotDrift < .00001, JSON.stringify(performanceCheck));
  assert.ok(performanceCheck.renderedEarDrift < .003 && performanceCheck.earsDuringJaw < .0005, JSON.stringify(performanceCheck));
  assert.ok(performanceCheck.jawTravel > .018 && performanceCheck.performedChinTravel > .012, JSON.stringify(performanceCheck));
  assert.ok(performanceCheck.quietBookends && performanceCheck.minimumBookendSmile > .6);
  assert.ok(performanceCheck.speechStart >= .8 && performanceCheck.duration - performanceCheck.speechEnd >= .8);
  assert.equal(performanceCheck.captions.join(' '), "Alright dudes, time to slurp back a hot cup of mama June's hot boilene and shred these rusty rails");
  await page.evaluate(() => { document.querySelector('.storm-dialogue-ui audio').currentTime = 6.74; });
  await page.waitForFunction(() => document.querySelector('.storm-subtitle strong')?.firstChild?.textContent === 'and shred these');
  for (const [family, glyph] of [['Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 05c4)', 'Triangle'],
      ['DualSense Wireless Controller', 'Triangle'], ['Xbox Wireless Controller', 'Y'],
      ['Nintendo Switch Pro Controller', 'X'], ['Steam Deck Controller', 'Y'], ['DualSense Wireless Controller', 'Triangle']]) {
    await page.evaluate(id => { window.stormTestPad = id; }, family);
    await page.waitForFunction(label => {
      const host = document.querySelector('[data-input-action="cutsceneSkip"]'), img = host?.querySelector('img');
      return host?.getAttribute('aria-label') === label && img?.complete && img.naturalWidth > 0;
    }, glyph);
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
  // Only the original beach has a replay pad. The campaign course starts on the boardwalk.
  const replayPad = await checkPad(page, root, start, atStart);
  const comparison = await checkComparison(page, url, root, start, atStart);
  await page.evaluate(() => { window.stormTestVoice = false; window.__game.switchLevel('test'); });
  await fromLab();
  await root.locator('button').last().click();
  await atStart('test');

  // Enter Banana Bay through the ordinary Level Select on the campaign map.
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
  assert.equal(await root.getAttribute('data-take'), 'avatar', 'the campaign intro uses the ElevenLabs performance');
  assert.equal(await page.evaluate(() => window.__game.getCutsceneDiagnostics()?.sequenceId), 'rusty_rails');
  const campaignBeach = (await state()).level;
  assert.equal(await page.evaluate(() => window.__game.campaign.recommendedMapLevelKey()), 'beachside-run');
  await page.keyboard.press('Escape');
  await atStart(campaignBeach);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({level, checkpointDistance: checkpoint, performanceCheck, replayPad, comparison, ...proof,
    exits: ['keyboard', 'north button after checkpoint', 'natural end', 'on-screen Skip', 'Carlisle Coast', 'campaign level select']}));
} finally {
  await browser.close();
}
