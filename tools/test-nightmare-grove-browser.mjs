// Nightmare Grove as it is drawn. It is dark, as the first No-Man's Grove was: half of each picture nearly black, and the foot of it
// the darkest part. In that dark what matters can be read: exactly one clue is lit, the one of the field before him, its ink stands
// off its paper, and the covers stand off the mud. The fires live, nothing is asked of the disk for its own scenery, and there is no
// console error. At MAX/native. Pictures go to GROVE_OUTPUT (default: the temp folder).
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
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('request', q => { const path = new URL(q.url()).pathname; if (/^\/(grove|jungle)\//.test(path)) asked.push(path); });
try {
  await page.goto(`${base}/?playtest&level=jungle-minefield`, { timeout: 120000 });
  await page.waitForFunction(() => window.__game?.getCurrentLevel?.().id === 'jungle-minefield' && !window.__game.gameFlow.blocksGameplay, null, { timeout: 240000 });
  const views = await page.evaluate(async () => {
    const m = await import('/src/levels/jungle-minefield.ts'), f = await import('/src/levels/nightmare-grove/fields.ts'), g = window.__game, p = g.player, step = p.step.bind(p);
    p.step = (dt, input, level) => { for (const k of Object.keys(input)) if (/Held|Pressed|Released/.test(k)) input[k] = false; input.moveX = input.moveY = 0; step(dt, input, level); };
    window.groveFloor = m.floorAt; const right = q => (q.plan.route?.[0]?.[0] ?? 0) * .8;
    // (the lip of every field, the middle of those that are crossed by the clue, and the places between)
    const within = [[2, 3.5, 14], [4, 0, 14], [5, 3.15, 6], [5, -3.15, 24], [8, 3.5, 8.4]].map(([id, x, v]) => [`field-${id}-at-${v}`, x, f.FIELDS[id - 1].from + v, id]);
    return [['spawn', 0, 0], ['dig', 0, 15], ...f.FIELDS.map(q => [`field-${q.id}`, right(q), q.from - 1.4, q.id]), ...within, ['camp-1', 0, f.FIELDS[0].top + 1], ['pagoda', 0, f.FIELDS[3].top + 5], ['lost-load', 8, m.LOST.s - 6], ['bridge', 0, f.SUMMIT + 6], ['way-down', 0, m.DESCENT + 20], ['landing-ground', 0, m.END - 26]];
  });
  for (const [name, x, s, field] of views) {
    if (only?.length && !only.includes(name)) continue;
    const seen = await page.evaluate(async ({ x, s }) => {
      const g = window.__game, p = g.player, l = g.getLevel(), V = p.pos.constructor, frames = n => new Promise(done => { let i = 0; const f = () => ++i >= n ? done() : requestAnimationFrame(f); requestAnimationFrame(f); });
      p.respawn(l, true, false, { position: new V(x, window.groveFloor(s) + .1, -s), heading: new V(0, 0, -1) }); await frames(7);
      const lit = l.grove.sheets.filter(q => q.on > .5), size = g.renderer.getSize(new (p.pos.constructor)()), corners = lit.map(q => { // (where the middle of its paper is in the picture)
        const v = q.group.position.clone().project(g.camera); return { field: q.field, x: (v.x + 1) / 2, y: (1 - v.y) / 2, blank: !q.painted }; });
      return { state: p.state, lit: corners, fires: l.labFires.list.filter(({ fire }) => fire.visible).length, tris: g.renderer.info.render.triangles };
    }, { x, s });
    const shot = await page.screenshot({ path: join(out, `${name}.png`) });
    const look = await page.evaluate(async ({ bytes, papers }) => {
      const image = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' })), c = new OffscreenCanvas(image.width, image.height), q = c.getContext('2d'); q.drawImage(image, 0, 0);
      const { data, width: W, height: H } = q.getImageData(0, 0, image.width, image.height), at = (px, py) => { const i = (py * W + px) * 4; return .2126 * data[i] + .7152 * data[i + 1] + .0722 * data[i + 2]; };
      let sum = 0, black = 0, n = 0; const third = [0, 0, 0], count = [0, 0, 0];
      for (let py = 0; py < H; py += 2) for (let px = 0; px < W; px += 2) { if (px > W * .8 && py < H * .17) continue; const v = at(px, py), t = Math.min(2, Math.floor(py / H * 3)); sum += v; n++; if (v < 16) black++; third[t] += v; count[t]++; }
      // The paper: its light parts and its ink, in a square about its middle.
      const paper = papers.map(({ x, y }) => { const v = []; for (let py = Math.round(y * H - 46); py < y * H + 46; py++) for (let px = Math.round(x * W - 60); px < x * W + 60; px++) if (px >= 0 && py >= 0 && px < W && py < H) v.push(at(px, py)); v.sort((a, b) => a - b); return { bare: Math.round(v[Math.floor(v.length * .8)] ?? 0), ink: Math.round(v[Math.floor(v.length * .02)] ?? 0) }; });
      return { mean: +(sum / n).toFixed(1), black: Math.round(black / n * 100), thirds: third.map((v, i) => Math.round(v / count[i])), paper };
    }, { bytes: [...shot], papers: seen.lit });
    report.push({ name, ...seen, ...look }); console.log(name.padEnd(15), JSON.stringify({ mean: look.mean, black: look.black, thirds: look.thirds, lit: seen.lit.map(q => q.field), paper: look.paper, fires: seen.fires, tris: seen.tris }));
    assert.notEqual(seen.state, 'dead', `${name}: he stands safe`); assert.ok(seen.lit.length <= 1, `${name}: never two clues at once`);
    // (inside a field he stands on what is lit, and the paper may be at its largest: alone it is then a third of all the light there is)
    const inside = /-at-/.test(name);
    assert.ok(look.mean < (inside ? 33 : 30), `${name}: it is dark (${look.mean} of 255)`); assert.ok(look.black >= (inside ? 33 : 40), `${name}: much of it is black (${look.black} %)`); assert.ok(look.thirds[2] < (inside || name === 'camp-1' /* (between the torches at the end of a field) */ ? 28 : 24), `${name}: its foot is dark (${look.thirds[2]})`);
    if (field) {
      assert.deepEqual(seen.lit.map(q => q.field), [field], `${name}: its own clue is lit, and no other`); assert.equal(seen.lit[0].blank, false);
      assert.ok(seen.lit[0].x > .04 && seen.lit[0].x < .6 && seen.lit[0].y > .05 && seen.lit[0].y < .6, `${name}: the clue is in the picture, to his left (${JSON.stringify(seen.lit[0])})`);
      assert.ok(look.paper[0].bare > 85 && look.paper[0].bare - look.paper[0].ink > 60, `${name}: ink stands off its paper (${JSON.stringify(look.paper[0])})`); assert.ok(look.thirds[2] <= Math.max(look.thirds[0], look.thirds[1]), `${name}: the foot of the picture is not its lightest part`);
      assert.ok(seen.fires > 0, `${name}: a fire of the Fire Lab is burning near him`);
    }
  }
  assert.deepEqual([...new Set(asked)], [], 'the grove is made of code: nothing of the old course is fetched'); assert.deepEqual(errors, []);
  console.log(`PASS Nightmare Grove in the browser: ${report.length} views in ${out}`);
} finally { await writeFile(join(out, 'report.json'), JSON.stringify({ report, errors, asked }, null, 2)); await browser.close(); }
