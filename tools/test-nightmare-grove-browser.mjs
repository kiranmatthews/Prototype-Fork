// Nightmare Grove as it is drawn. It is dark, darker than the first No-Man's Grove was: more than half of each picture nearly black, and
// the foot of it the darkest part. In that dark what matters can be read: exactly one clue is lit, the one of the field before him, and its
// ink stands off its paper. Lightning shows the whole place for a moment, and the page whose lamp is dead. The fires live, nothing is asked
// of the disk for its own scenery, and there is no console error. At MAX/native. Pictures go to GROVE_OUTPUT (default: the temp folder).
//   node tools/test-nightmare-grove-browser.mjs http://127.0.0.1:5259        (a dev server must be running)
//   PLAYWRIGHT_MODULE=…/playwright/index.js   PLAYWRIGHT_CHANNEL=chrome   GROVE_ONLY=field-4,gate   for an installed copy, a browser, fewer views
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const playwright = await import(process.env.PLAYWRIGHT_MODULE || 'playwright'), { chromium } = playwright.default ?? playwright;
const base = process.argv.find(a => a.startsWith('http')) ?? 'http://127.0.0.1:5259', out = process.env.GROVE_OUTPUT ?? join(tmpdir(), 'nightmare-grove'), only = process.env.GROVE_ONLY?.split(',').filter(Boolean);
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}), args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = [], asked = [], report = [];
page.setDefaultTimeout(180000); // Native software WebGL can spend more than 30 seconds drawing a storm frame.
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('request', q => { const path = new URL(q.url()).pathname; if (/^\/(grove|jungle)\//.test(path)) asked.push(path); });
try {
  await page.goto(`${base}/?playtest&level=jungle-minefield`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game?.getCurrentLevel?.().id === 'jungle-minefield' && !window.__game.gameFlow.blocksGameplay, null, { timeout: 900000 });
  const views = await page.evaluate(async () => {
    const m = await import('/src/levels/jungle-minefield.ts'), f = await import('/src/levels/nightmare-grove/fields.ts'), g = window.__game, p = g.player, step = p.step.bind(p);
    p.step = (dt, input, level) => { for (const k of Object.keys(input)) if (/Held|Pressed|Released/.test(k)) input[k] = false; input.moveX = input.moveY = 0; step(dt, input, level); };
    window.groveFloor = m.floorAt; window.groveBend = m.bendAt; const right = q => (q.plan.route?.[0]?.[0] ?? 0) * .8;
    // (the lip of every field, the middle of those that are crossed by the clue, and the places between)
    const within = [[2, 3.5, 14], [4, 0, 14], [5, 3.15, 6], [5, -3.15, 24], [8, 3.5, 8.4], [13, 3.5, 20]].map(([id, x, v]) => [`field-${id}-at-${v}`, x, f.FIELDS[id - 1].from + v, id]);
    // (the doors are read from as far off as he comes riding: nobody stands about in there, for the road goes up behind him. The jump, from before its slab)
    const lip = q => q.glyph === 'doors' ? q.from - 4 : q.glyph === 'leap' ? q.from + 8 : q.from - 1.4;
    return [['spawn', 0, 0], ['dig', 0, 15], ...f.FIELDS.map(q => [`field-${q.id}`, q.open ? 0 : right(q), lip(q), q.id]), ...within, ['camp-1', 0, f.FIELDS[0].top + 1], ['hall', 0, f.FIELDS[3].top + 5], ['lost-load', 8, m.LOST.s - 6], ['street', 0, f.FIELDS[7].hall - 14], ['bridge', 0, f.SUMMIT + 6], ['way-down', 0, m.DESCENT + 20],
      ['practice', -1.7, m.FOOT + 2], ['yard', 0, m.FOOT + 26], ...[11, 12, 13, 14, 15, 16].map(id => [`camp-${id}`, 0, f.FIELDS[id - 1].top + 8]), ['gorge', 0, f.FIELDS[17].from - 24], ['last-road', 0, m.LAST + 24], ['tunnel', 0, m.MOUTH + 3]];
  });
  for (const [name, x, s, field] of views) {
    if (only?.length && !only.includes(name)) continue;
    const seen = await page.evaluate(async ({ x, s }) => {
      const g = window.__game, p = g.player, l = g.getLevel(), V = p.pos.constructor, frames = n => new Promise(done => { let i = 0; const f = () => ++i >= n ? done() : requestAnimationFrame(f); requestAnimationFrame(f); });
      // (the storm holds its breath: what lies in the dark between two strokes is what is looked at)
      l.storm.update = () => {}; l.storm.flash = 0;
      p.respawn(l, true, false, { position: new V(x + window.groveBend(s), window.groveFloor(s) + .1, -s), heading: new V(0, 0, -1) }); await frames(7);
      // (a page whose lamp is dead goes on glowing for a while after a stroke: until it is black again)
      const active = l.grove.sheets.filter(q => q.on > .5);
      if (active.some(q => q.dark)) for (let i = 0; i < 900 && l.grove.glimpse > .02; i++) await frames(1);
      const centre = q => {
        const v = q.group.position.clone().project(g.camera);
        return { field: q.field, x: (v.x + 1) / 2, y: (1 - v.y) / 2, blank: !q.painted };
      };
      const lit = active.filter(q => !q.dark || l.grove.glimpse > .5).map(centre);
      return { state: p.state, lit, papers: active.map(centre), fires: l.labFires.list.filter(({ fire }) => fire.visible).length, tris: g.renderer.info.render.triangles };
    }, { x, s });
    const shot = await page.screenshot({ path: join(out, `${name}.png`) });
    const measure = (bytes, papers) => page.evaluate(async ({ bytes, papers }) => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(bytes), c => c.charCodeAt(0))], { type: 'image/png' })), c = new OffscreenCanvas(image.width, image.height), q = c.getContext('2d'); q.drawImage(image, 0, 0);
      const { data, width: W, height: H } = q.getImageData(0, 0, image.width, image.height), at = (px, py) => { const i = (py * W + px) * 4; return .2126 * data[i] + .7152 * data[i + 1] + .0722 * data[i + 2]; };
      let sum = 0, black = 0, n = 0; const third = [0, 0, 0], count = [0, 0, 0];
      for (let py = 0; py < H; py += 2) for (let px = 0; px < W; px += 2) { if (px > W * .8 && py < H * .17) continue; const v = at(px, py), t = Math.min(2, Math.floor(py / H * 3)); sum += v; n++; if (v < 16) black++; third[t] += v; count[t]++; }
      // The paper: its light parts and its ink, in a square about its middle.
      const paper = papers.map(({ x, y }) => { const v = []; for (let py = Math.round(y * H - 46); py < y * H + 46; py++) for (let px = Math.round(x * W - 60); px < x * W + 60; px++) if (px >= 0 && py >= 0 && px < W && py < H) v.push(at(px, py)); v.sort((a, b) => a - b); return { bare: Math.round(v[Math.floor(v.length * .8)] ?? 0), ink: Math.round(v[Math.floor(v.length * .02)] ?? 0) }; });
      return { mean: +(sum / n).toFixed(1), black: Math.round(black / n * 100), thirds: third.map((v, i) => Math.round(v / count[i])), paper };
    }, { bytes: bytes.toString('base64'), papers });
    const look = await measure(shot, seen.papers);
    // And in the middle of a stroke.
    const struck = await page.evaluate(async () => { const g = window.__game, l = g.getLevel(), frames = n => new Promise(done => { let i = 0; const f = () => ++i >= n ? done() : requestAnimationFrame(f); requestAnimationFrame(f); }); l.storm.flash = 1; await frames(3); return l.grove.sheets.filter(q => q.on > .5 && (!q.dark || l.grove.glimpse > .5)).map(q => { const v = q.group.position.clone().project(g.camera); return { field: q.field, x: (v.x + 1) / 2, y: (1 - v.y) / 2 }; }); });
    const flash = await page.screenshot({ path: join(out, `${name}-lightning.png`) }), bright = await measure(flash, struck); await page.evaluate(() => { window.__game.getLevel().storm.flash = 0; });
    report.push({ name, ...seen, ...look, flash: { mean: bright.mean, black: bright.black, lit: struck.map(q => q.field), paper: bright.paper } }); console.log(name.padEnd(15), JSON.stringify({ mean: look.mean, black: look.black, thirds: look.thirds, lit: seen.lit.map(q => q.field), paper: look.paper, lightning: bright.mean, fires: seen.fires, tris: seen.tris }));
    assert.notEqual(seen.state, 'dead', `${name}: he stands safe`); assert.ok(seen.lit.length <= 1, `${name}: never two clues at once`);
    // (inside a field he stands on what is lit, and the paper may be at its largest: alone it is then a third of all the light there is)
    const inside = /-at-/.test(name), dark = field === 15;
    assert.ok(look.mean < (inside ? 30 : field ? 26 : name === 'camp-1' /* (between the torches at the end of a field, and a notice before him) */ ? 21 : name === 'tunnel' /* (here it is over, and there is a lamp) */ ? 25 : 17), `${name}: it is dark (${look.mean} of 255)`); assert.ok(look.black >= (name === 'tunnel' ? 35 : inside ? 40 : 50), `${name}: most of it is black (${look.black} %)`); assert.ok(look.thirds[2] < (inside || name === 'camp-1' ? 26 : 20), `${name}: its foot is dark (${look.thirds[2]})`);
    // Lightning shows the place, and does not turn the night into day.
    assert.ok(bright.mean > look.mean + (name === 'tunnel' ? 0 : 6) && bright.mean < 75, `${name}: a stroke lights it (${look.mean}, then ${bright.mean})`);
    if (name === 'practice') assert.deepEqual(seen.lit.map(q => q.field), [0], 'the practice pipes have a notice');
    if (field) {
      // (the lamp of field 15's paper is dead: it is read in a stroke)
      const lit = dark ? struck : seen.lit, paper = dark ? bright.paper : look.paper;
      if (dark) {
        assert.deepEqual(seen.lit, [], `${name}: between two strokes its paper is dark`);
        assert.equal(look.paper.length, 1);
        assert.ok(look.paper[0].bare - look.paper[0].ink <= 5, 'the ink cannot give away the route between strokes');
      }
      assert.deepEqual(lit.map(q => q.field), [field], `${name}: its own clue is lit, and no other`); if (!dark) assert.equal(lit[0].blank, false);
      assert.ok(lit[0].x > .04 && lit[0].x < .6 && lit[0].y > .05 && lit[0].y < .6, `${name}: the clue is in the picture (${JSON.stringify(lit[0])})`);
      assert.ok(paper[0].bare > (field === 18 /* (from forty-four metres) */ ? 60 : 85) && paper[0].bare - paper[0].ink > (field === 18 ? 45 : 60), `${name}: ink stands off its paper (${JSON.stringify(paper[0])})`); assert.ok(look.thirds[2] <= Math.max(look.thirds[0], look.thirds[1]), `${name}: the foot of the picture is not its lightest part`);
      if (field < 17) assert.ok(seen.fires > 0, `${name}: a fire of the Fire Lab is burning near him`);
    }
  }
  assert.deepEqual([...new Set(asked)], [], 'the grove is made of code: nothing of the old course is fetched'); assert.deepEqual(errors, []);
  console.log(`PASS Nightmare Grove in the browser: ${report.length} views in ${out}`);
} finally { await writeFile(join(out, 'report.json'), JSON.stringify({ report, errors, asked }, null, 2)); await browser.close(); }
