// King Tide's portraits for the bar over the picture, taken of his own rig in whatever it wears.
//
//   node tools/king-tide/portraits.mjs [out.png] [--url http://localhost:5173]
//
// Without a name it writes public/boss-hud/tide.png. What each face is: src/boss/tidePortraits.ts. When he has been given a
// skin (TIDE_SKINS in src/boss/tideSkin.ts), run it again. It needs the dev server (npm run dev, in another window), wherever
// that says it is; tools/test-boss-hud.mjs checks the sheet.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { constants, crc32, deflateSync } from 'node:zlib';
import { PNG } from 'pngjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), options = { url: 'http://localhost:5173' };
for (let i = args.length - 2; i >= 0; i--) if (args[i].startsWith('--')) { options[args[i].slice(2)] = args[i + 1]; args.splice(i, 2); }
const out = args[0] ?? fileURLToPath(new URL('../../public/boss-hud/tide.png', import.meta.url)), errors = new Set();

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage();
  // (a file saved while the pictures are taken must not reload the page under them)
  await page.addInitScript(() => { window.WebSocket = class { addEventListener() {} removeEventListener() {} send() {} close() {} }; });
  page.on('pageerror', e => errors.add(e.message)); page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GPU stall')) errors.add(m.text()); });
  await page.goto(`${options.url}/tools/king-tide/portraits.html`, { waitUntil: 'load', timeout: 60000 }).catch(e => { throw /REFUSED/.test(e.message) ? nobody(options.url) : e; });
  await page.waitForFunction(() => window.__sheet, null, { timeout: 120000 }).catch(() => { throw new Error([...errors].join('\n') || 'no sheet came'); });
  const png = PNG.sync.read(Buffer.from((await page.evaluate(() => window.__sheet)).split(',')[1], 'base64')), bytes = painted(png);
  writeFileSync(out, bytes); console.log(`${out}: ${png.width} x ${png.height}, ${Math.round(bytes.length / 1024)} KB`);
} finally { await browser.close(); }
for (const e of errors) console.log(`page: ${e.slice(0, 600)}`);

/** Said so that one knows what to do. */
function nobody(url) { console.error(`Nothing answers at ${url}. Start the game with "npm run dev" and try again; if that says another address, add it: --url http://localhost:....`); process.exit(1); }

/** The same picture out of 256 colours, as the other sheets are kept: a third of the size, and nobody sees it. */
function painted({ width, height, data }) {
  // Every colour there is (with what shows of it, as far as it shows), and how often.
  const found = new Map(), points = width * height;
  for (let i = 0; i < points * 4; i += 4) { const k = data[i + 3] ? data.readUInt32BE(i) : 0; found.set(k, (found.get(k) ?? 0) + 1); }
  found.delete(0); const all = [...found].map(([k, n]) => ({ k, n, c: [k >>> 24, k >>> 16 & 255, k >>> 8 & 255, k & 255] }));
  // Boxes of them, the one with the most to tell apart cut in two until there are enough; then each colour to the nearest, and those to the middle of their own.
  const box = list => { const total = list.reduce((s, o) => s + o.n, 0), mid = [0, 1, 2, 3].map(a => list.reduce((s, o) => s + o.c[a] * o.n, 0) / total), out = [0, 1, 2, 3].map(a => list.reduce((s, o) => s + (o.c[a] - mid[a]) ** 2 * o.n, 0)), axis = out.indexOf(Math.max(...out)); return { list, mid, axis, spread: out[axis] }; };
  const boxes = [box(all)];
  while (boxes.length < 255) {
    const most = boxes.reduce((a, b) => b.spread > a.spread ? b : a); if (!most.spread) break; const { axis, mid, list } = most;
    boxes.splice(boxes.indexOf(most), 1, box(list.filter(o => o.c[axis] <= mid[axis])), box(list.filter(o => o.c[axis] > mid[axis])));
  }
  let colours = boxes.map(b => b.mid); const near = new Map();
  for (let round = 0; round < 6; round++) {
    const sums = colours.map(() => [0, 0, 0, 0, 0]);
    for (const { k, n, c } of all) { let best = 0, least = Infinity; for (let i = 0; i < colours.length; i++) { const m = colours[i], d = (c[0] - m[0]) ** 2 + (c[1] - m[1]) ** 2 + (c[2] - m[2]) ** 2 + (c[3] - m[3]) ** 2; if (d < least) { least = d; best = i; } } near.set(k, best + 1); c.forEach((v, a) => { sums[best][a] += v * n; }); sums[best][4] += n; }
    if (round < 5) colours = sums.map((s, i) => s[4] ? [0, 1, 2, 3].map(a => s[a] / s[4]) : colours[i]);
  }
  colours = colours.map(c => c.map(Math.round)); const rows = Buffer.alloc((width + 1) * height), owed = new Float32Array((width + 2) * (height + 1) * 3), known = new Map();
  // What a point is out by is made up for by those after it and under it, so that a slow change of tone has no steps in it.
  const closest = (r, g, b) => { const k = r << 16 | g << 8 | b; let best = known.get(k); if (best === undefined) { let least = Infinity; colours.forEach((m, i) => { const d = (r - m[0]) ** 2 + (g - m[1]) ** 2 + (b - m[2]) ** 2; if (m[3] === 255 && d < least) { least = d; best = i; } }); known.set(k, best); } return best; };
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i += 4) {
    const a = data[i + 3]; if (a < 255) { rows[y * (width + 1) + 1 + x] = a ? near.get(data.readUInt32BE(i)) : 0; continue; }
    const o = (y * (width + 2) + x + 1) * 3, want = [0, 1, 2].map(c => Math.min(255, Math.max(0, Math.round(data[i + c] + owed[o + c])))), n = closest(...want); rows[y * (width + 1) + 1 + x] = n + 1;
    for (let c = 0; c < 3; c++) { const off = (want[c] - colours[n][c]) / 16, under = o + c + (width + 2) * 3; owed[o + c + 3] += off * 7; owed[under - 3] += off * 3; owed[under] += off * 5; owed[under + 3] += off; }
  }
  const chunk = (type, body) => { const c = Buffer.alloc(body.length + 12); c.writeUInt32BE(body.length); c.write(type, 4, 'latin1'); body.copy(c, 8); c.writeUInt32BE(crc32(c.subarray(4, body.length + 8)), body.length + 8); return c; };
  const head = Buffer.alloc(13); head.writeUInt32BE(width); head.writeUInt32BE(height, 4); head.set([8, 3, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('PLTE', Buffer.from([0, 0, 0, ...colours.flatMap(c => c.slice(0, 3))])), chunk('tRNS', Buffer.from([0, ...colours.map(c => c[3])])),
    chunk('IDAT', deflateSync(rows, { level: 9, memLevel: 9, strategy: constants.Z_DEFAULT_STRATEGY })), chunk('IEND', Buffer.alloc(0))]);
}
