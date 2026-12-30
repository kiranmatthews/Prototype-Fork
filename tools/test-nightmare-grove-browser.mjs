// Nightmare Grove as it is drawn: every sheet painted, the ground bright enough to read, the fires alive, nothing asked of the disk
// for its own scenery, no console error. At MAX/native. Pictures of every field and camp go to GROVE_OUTPUT (default: the temp folder).
//   node tools/test-nightmare-grove-browser.mjs http://127.0.0.1:5259        (a dev server must be running)
//   PLAYWRIGHT_MODULE=…/playwright/index.js   PLAYWRIGHT_CHANNEL=chrome   GROVE_ONLY=field-4,gate   for an installed copy, a browser, fewer views
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const playwright = await import(process.env.PLAYWRIGHT_MODULE || 'playwright'), { chromium } = playwright.default ?? playwright;
const base = process.argv.find(a => a.startsWith('http')) ?? 'http://127.0.0.1:5259', out = process.env.GROVE_OUTPUT ?? join(tmpdir(), 'nightmare-grove'), only = process.env.GROVE_ONLY?.split(',');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}), args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = [], asked = [], report = [];
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('request', q => { const path = new URL(q.url()).pathname; if (/^\/(grove|jungle)\//.test(path)) asked.push(path); });
try {
  await page.goto(`${base}/?playtest&level=jungle-minefield&launchReview`, { timeout: 120000 });
  await page.waitForFunction(() => window.__game?.getCurrentLevel?.().id === 'jungle-minefield' && !window.__game.gameFlow.blocksGameplay, null, { timeout: 240000 });
  const views = await page.evaluate(async () => {
    const m = await import('/src/levels/jungle-minefield.ts'), f = await import('/src/levels/nightmare-grove/fields.ts'), g = window.__game, p = g.player, step = p.step.bind(p);
    p.step = (dt, input, level) => { for (const k of Object.keys(input)) if (/Held|Pressed|Released/.test(k)) input[k] = false; input.moveX = input.moveY = 0; step(dt, input, level); };
    window.groveFloor = m.floorAt;
    return [['spawn', 0, 0], ['dig', 0, 18], ...f.FIELDS.flatMap(q => [[`field-${q.id}`, 0, q.sheet - 2]]), ['big-one', 3, m.BIG.s - 16], ['summit', 0, f.SUMMIT + 14], ['way-down', 0, m.DESCENT + 40], ['gate', 0, m.GATE - 9]];
  });
  for (const [name, x, s] of views) {
    if (only && !only.includes(name)) continue;
    const seen = await page.evaluate(async ({ x, s }) => {
      const g = window.__game, p = g.player, l = g.getLevel(), V = p.pos.constructor, frames = n => new Promise(done => { let i = 0; const f = () => ++i >= n ? done() : requestAnimationFrame(f); requestAnimationFrame(f); });
      p.respawn(l, true, false, { position: new V(x, window.groveFloor(s) + .1, -s), heading: new V(0, 0, -1) }); await frames(6);
      const info = g.renderer?.info?.render, fires = l.labFires.list.filter(({ fire }) => fire.visible).length; let sheets = 0, blank = 0;
      const maps = new Set(); (g.scene ?? l.root.parent).traverse(o => { if (o.material?.map?.name?.startsWith?.('Printed sheet')) maps.add(o.material.map); });
      for (const map of maps) { sheets++; const c = map.image, d = c.getContext('2d').getImageData(c.width / 4, c.height / 4, c.width / 2, c.height / 2).data; let low = 255, high = 0; for (let i = 0; i < d.length; i += 404) { low = Math.min(low, d[i]); high = Math.max(high, d[i]); } if (high - low < 60) blank++; }
      return { state: p.state, sheets, blank, fires, calls: info?.calls ?? null };
    }, { x, s });
    const shot = await page.screenshot({ path: join(out, `${name}.png`) });
    // How bright the ground ahead of him is, read back from the picture itself.
    const light = await page.evaluate(async bytes => { const image = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' })), c = new OffscreenCanvas(image.width, image.height), q = c.getContext('2d'); q.drawImage(image, 0, 0); const d = q.getImageData(image.width * .4, image.height * .2, image.width * .2, image.height * .24).data; let sum = 0; for (let i = 0; i < d.length; i += 4) sum += .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]; return sum / (d.length / 4); }, [...shot]);
    report.push({ name, ...seen, light: Math.round(light) }); console.log(name, JSON.stringify(report.at(-1)));
    assert.notEqual(seen.state, 'dead', `${name}: he stands safe`); assert.equal(seen.sheets, 11, 'ten sheets and the notice'); assert.equal(seen.blank, 0, 'none of them blank'); assert.ok(seen.fires > 0, `${name}: a fire of the Fire Lab is burning near him`);
    if (name.startsWith('field')) assert.ok(light > 55, `${name}: the ground can be read (${light.toFixed(0)} of 255)`);
  }
  assert.deepEqual([...new Set(asked)], [], 'the grove is made of code: nothing of the old course is fetched'); assert.deepEqual(errors, []);
  console.log(`PASS Nightmare Grove in the browser: ${report.length} views in ${out}`);
} finally { await writeFile(join(out, 'report.json'), JSON.stringify({ report, errors, asked }, null, 2)); await browser.close(); }
