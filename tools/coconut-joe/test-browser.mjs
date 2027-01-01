// Pass the running Vite server or a built Pages root, including its base path.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const base = new URL(process.argv[2] || 'http://127.0.0.1:5173/');
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: process.env.CHROME_BIN ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : [],
});
try {
  const page = await browser.newPage({viewport: {width: 1280, height: 720}});
  const errors = [];
  page.setDefaultTimeout(90000);
  page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
  const scene = await readFile(new URL('../../public/characters/coconut-joe/one-little-pop.json',import.meta.url));
  const { subtitles, metadata } = JSON.parse(scene);
  const lab = new URL('coconut-joe.html', base);
  await page.goto(lab.href, {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => !!window.__coconutJoe);
  const frame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())));
  const api = () => page.evaluate(() => {
    const {clip, time, playing, triangles} = window.__coconutJoe;
    return {clip, time, playing, triangles};
  });
  assert.equal((await api()).clip, 'dialogue');
  assert.ok((await api()).triangles <= 30_000);
  const slider = page.locator('#scrub');
  assert.equal(Number(await slider.getAttribute('max')), Math.round(metadata.duration * metadata.fps));
  for (const cue of subtitles) {
    await page.evaluate(t => window.__coconutJoe.seek(t), (cue.start+cue.end)/2);
    await frame();
    assert.equal(await page.locator('#line').textContent(), cue.text);
  }
  await page.locator('#captions').click();
  await frame();
  assert.equal(await page.locator('#line').isHidden(), true);
  await page.locator('#captions').click();
  await slider.fill('120');
  await page.locator('#next').click();
  assert.equal((await api()).time, 121/60);
  await page.locator('#prev').click();
  assert.equal((await api()).time, 2);
  await page.locator('#speed').selectOption('0.5');
  await page.locator('#play').click();
  await page.waitForFunction(() => window.__coconutJoe.time > 2.3);
  await page.locator('#play').click();
  const paused = await api();
  assert.ok(!paused.playing && paused.time > 2);
  await page.locator('[data-angle="90"]').click();
  assert.equal(await page.locator('[data-angle="90"]').getAttribute('aria-pressed'), 'true');
  await page.locator('#fit').click();
  await page.locator('#clean').click();
  assert.ok(await page.locator('footer').isHidden());
  await page.keyboard.press('Escape');
  await page.locator('#rig').click();
  await page.locator('#preset').selectOption('Neutral');
  const driver = page.locator('#Face_Smile');
  await driver.fill('0.82');
  await frame();
  const download = page.waitForEvent('download');
  await page.locator('#save').click();
  const pose = JSON.parse(await readFile(await (await download).path()));
  assert.equal(Object.keys(pose.weights).length, await page.locator('#channels input').count());
  assert.equal(pose.weights.Face_Smile, .82);
  assert.equal(Object.values(pose.weights).filter(Boolean).length, 1);
  await page.locator('#release').click();
  const loadPose = weights => page.locator('#pose-file').setInputFiles({
    name: 'artist.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({...pose,weights})),
  });
  await loadPose(pose.weights);
  await page.waitForFunction(() => document.getElementById('preset').value === 'Imported');
  await frame();
  assert.equal(await driver.inputValue(), '0.82');
  await loadPose({...pose.weights, jawOpen:1.12});
  await page.waitForFunction(() => document.getElementById('guide').textContent.startsWith('Unable'));
  assert.equal(await driver.inputValue(), '0.82', 'A failed load changed the pose');
  const still = page.waitForEvent('download');
  await page.locator('#still').click();
  const png = await readFile(await (await still).path());
  assert.equal(png.subarray(1,4).toString(), 'PNG');
  assert.equal(png[25], 6, 'Expected an RGBA still');
  assert.equal(png.readUInt32BE(16), await page.locator('canvas').evaluate(el => el.width));
  await page.locator('#release').click();
  await driver.fill('0.13');
  await page.evaluate(() => window.__coconutJoe.seek(0));
  await frame();
  assert.equal(await driver.inputValue(), '0.13', 'An override should follow a scrub');
  await driver.dblclick();
  await frame();
  assert.notEqual(await driver.inputValue(), '0.13', 'Double click releases an override');
  await page.locator('#close').click();
  await page.locator('#speed').selectOption('1');
  await page.locator('[data-take="reactions"]').click();
  assert.equal((await api()).clip, 'reactions');
  assert.ok(await page.locator('#captions').isDisabled());
  await page.locator('#loop').click();
  await slider.fill(String(Number(await slider.getAttribute('max'))-8));
  await page.locator('#play').click();
  await page.waitForFunction(() => window.__coconutJoe.time < 4 && window.__coconutJoe.playing);
  await page.locator('#loop').click();
  await page.locator('[data-take="dialogue"]').click();
  await page.waitForFunction(() => window.__coconutJoe.playing && window.__coconutJoe.time > .05);
  await page.evaluate(t => window.__coconutJoe.seek(t),metadata.duration-.25);
  await page.locator('#play').click();
  await page.waitForFunction(() => !window.__coconutJoe.playing);
  assert.equal((await api()).time, metadata.duration);
  const gameLink = await page.locator('#scene').evaluate(a => new URL(a.href).searchParams.get('cutscene'));
  assert.equal(gameLink, 'coconut-joe');
  for (const [width,height] of [[320,568],[390,844],[667,375],[1024,768],[1366,768]]) {
    await page.setViewportSize({width,height});
    await frame();
    await frame();
    const offscreen = await page.evaluate(() => Array.from(document.querySelectorAll(
      'canvas,header a,button,footer,footer select,#scrub')).filter(el => {
      const r = el.getBoundingClientRect();
      return r.width && (r.left < -.5 || r.right > innerWidth+.5 || r.top < -.5 || r.bottom > innerHeight+.5);
    }).map(el => el.id || el.outerHTML.slice(0,64)));
    assert.deepEqual(offscreen, [], 'Offscreen at ' + width + '×' + height);
    await page.locator('#rig').click();
    await frame();
    const crowded = await page.locator('#controls').evaluate(panel => {
      const b = panel.getBoundingClientRect();
      return document.getElementById('channels').clientHeight < 64 ||
        Array.from(panel.querySelectorAll('button,select')).some(el => {
          const r = el.getBoundingClientRect();
          return r.width && (r.left < b.left-.5 || r.right > b.right+.5);
        });
    });
    assert.ok(!crowded, 'Pose controls at ' + width + '×' + height);
    await page.locator('#close').click();
  }
  assert.deepEqual(errors, []);
  console.log('Coconut Joe Face Lab passed voice, subtitles, transport, override, pose round trip, still and viewport checks.');
} finally {
  await browser.close();
}
