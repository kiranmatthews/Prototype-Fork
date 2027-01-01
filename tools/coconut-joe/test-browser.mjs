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
  const { subtitles, metadata, audio } = JSON.parse(scene);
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

  // Decode the distributed MP3s with the same browser. Encoder padding,
  // a shifted mix or a stale voice take would move the lip closures.
  async function checkAudio(dryName, {metadata,audio}) {
    const sources = [dryName, audio.find(a => a.masterClock).src];
    const files = await Promise.all(sources.map(async name =>
      (await readFile(new URL('../../public/characters/coconut-joe/' + name,import.meta.url))).toString('base64')));
    const alignment = await page.evaluate(async data => {
      const context = new OfflineAudioContext(1, 1, 48000);
      const [dry, bay] = await Promise.all(data.map(s =>
        context.decodeAudioData(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer)));
      const a = dry.getChannelData(0), b = bay.getChannelData(0);
      let aa = 0, bb = 0, ab = 0;
      for (let i = 0; i < a.length; i++) {
        aa += a[i] * a[i];
        bb += b[i] * b[i];
        ab += a[i] * b[i];
      }
      return {dry: dry.duration, bay: bay.duration, correlation: ab / Math.sqrt(aa * bb)};
    }, files);
    assert.ok(Math.abs(alignment.dry - metadata.duration) < .001, JSON.stringify(alignment));
    assert.equal(alignment.bay, alignment.dry);
    assert.ok(alignment.correlation > .96, JSON.stringify(alignment));
  }
  await checkAudio('one-little-pop.mp3', {metadata,audio});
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
  // The handles use the actual animated surface. Exercise picking after
  // a zoom, a mirrored closure, a one-sided edit and gesture-level undo.
  await page.locator('#handles').click();
  await page.locator('#closer').click();
  await page.locator('#mirror').click();
  const lid = page.locator('#pins [data-side=Left][data-part=lid]');
  const blink = side => page.locator('#eyeBlink'+side).inputValue();
  const box = await lid.boundingBox();
  assert.ok(box);
  const x = box.x + box.width/2, y = box.y + box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x,y+121,{steps:5});
  await page.mouse.up();
  await frame();
  assert.deepEqual(await Promise.all(['Left','Right'].map(blink)), ['1','1']);
  await page.locator('#undo').click();
  await frame();
  assert.deepEqual(await Promise.all(['Left','Right'].map(blink)), ['0','0']);
  await page.locator('#redo').click();
  await frame();
  await page.locator('#mirror').click();
  await lid.press('Shift+ArrowUp');
  await frame();
  assert.deepEqual(await Promise.all(['Left','Right'].map(blink)), ['0.99','1']);
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.locator('[data-angle="90"]').click();
  await frame();
  assert.equal(await lid.isHidden(),true);
  await page.locator('#fit').click();
  await page.locator('#handles').click();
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
  const challenge = JSON.parse(await readFile(new URL('../../public/characters/coconut-joe/bumba-man.json',import.meta.url)));
  await checkAudio('bumba-man-voice.mp3', challenge);
  await page.locator('[data-take="challenge"]').click();
  assert.equal((await api()).clip,'challenge');
  assert.equal(Number(await slider.getAttribute('max')), Math.round(challenge.metadata.duration * challenge.metadata.fps));
  const newLink = new URL(await page.locator('#scene').evaluate(a => a.href));
  assert.equal(newLink.searchParams.get('cutscene'), 'bumba-man');
  assert.equal(newLink.searchParams.get('level'), 'utu-boys');
  for (const cue of challenge.subtitles) {
    await page.evaluate(t=>window.__coconutJoe.seek(t), (cue.start+cue.end)*.5);
    await frame();
    assert.equal(await page.locator('#line').textContent(),cue.text);
  }
  await page.evaluate(t=>window.__coconutJoe.seek(t), challenge.metadata.duration-.35);
  await page.locator('#play').click();
  await page.waitForFunction(()=>!window.__coconutJoe.playing);
  assert.equal((await api()).time,challenge.metadata.duration);
  await page.locator('[data-take="dialogue"]').click();

  // Native rig takes may include a local mono mix. Keep the last good
  // performance and the artist's overrides on a failed import.
  const frames = 31;
  const take = {
    character:pose.character, version:1, format:'take', label:'Hold', fps:60, frames,
    channels:{Face_Smile:Array.from({length:frames},(_,i)=>i/(frames-1))},
    pcm16:Buffer.alloc((frames-1)*1600).toString('base64'),
  };
  const open = data => page.locator('#pose-file').setInputFiles({
    name:'acting.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(data)),
  });
  await page.locator('#rig').click();
  await open(take);
  await page.waitForFunction(() => window.__coconutJoe.clip==='custom');
  await page.evaluate(() => window.__coconutJoe.renderFrame(15));
  assert.equal(await driver.inputValue(),'0.5');
  await driver.fill('0.33');
  await open({...take, frames:17});
  await page.waitForFunction(() => document.getElementById('guide').textContent.startsWith('Unable'));
  assert.equal(await driver.inputValue(),'0.33');
  assert.equal((await api()).time,.25);
  await page.locator('#release').click();
  await page.locator('#close').click();
  await page.locator('#play').click();
  await page.waitForFunction(() => !window.__coconutJoe.playing);
  assert.equal((await api()).time,.5);
  await page.locator('[data-take="dialogue"]').click();
  assert.equal((await api()).time,0);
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
  console.log('Coconut Joe Face Lab passed voice, subtitles, transport, override, pose, Blender take, still and viewport checks.');
} finally {
  await browser.close();
}
