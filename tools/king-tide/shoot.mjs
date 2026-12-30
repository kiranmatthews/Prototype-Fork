// Still pictures and film strips of King Tide's fight, tiled on one sheet, from the review page.
//
//   node tools/king-tide/shoot.mjs out.png '[{"part":"king","act":"slamUp","t":0.8,"view":"game"}, ...]'
//
// A shot: part (king grom props sea marks fx, several with commas, or all), act, t, view (game front side back top close),
// and whatever else src/boss/tideReviewScenes.ts and tideReviewStage.ts let one set: "then":["slam","wedged"] (acts that
// follow), span count side yaw round crown lead only at from target rider, turn down far fov focus, "on":"staff" (the rig
// that is looked at, wherever it goes), "alone":true (nothing round it), bind bones rig; "piece":"rock" (a piece of the
// beach, which is no rig: with "part":"props,sea","act":"rest" and "round":1, 2 or 3 for the height of the sea).
// A strip, one tile a moment: "ts":[0,.1,.2], or "strip":8 (that many over the act, or from "t0" to "t1"). "label" is
// written on the tile. "game" is the fight's own lens (tideShot.ts).
//
// Options: --size 480x360 (a tile), --cols 4, --url http://localhost:5173. It needs the dev server (npm run dev, in another window).
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), options = { size: '480x360', cols: '4', url: 'http://localhost:5173' };
for (let i = args.length - 2; i >= 0; i--) if (args[i].startsWith('--')) { options[args[i].slice(2)] = args[i + 1]; args.splice(i, 2); }
const [out, list] = args;
if (!out || !list) { console.error('node tools/king-tide/shoot.mjs out.png \'[{"part":"king","act":"slamUp","t":0.8}]\' [--size 480x360] [--cols 4] [--url ...]'); process.exit(2); }
const shots = JSON.parse(list), [w, h] = options.size.split('x').map(Number), errors = new Set();

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  // (a file saved while the pictures are taken must not reload the page under them)
  await page.addInitScript(() => { window.WebSocket = class { addEventListener() {} removeEventListener() {} send() {} close() {} }; });
  page.on('pageerror', e => errors.add(e.message)); page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GPU stall')) errors.add(m.text()); });
  await page.goto(`${options.url}/tools/king-tide/rig-review.html?part=${encodeURIComponent(shots[0].part)}&t=0`, { waitUntil: 'load', timeout: 60000 }).catch(e => { throw /REFUSED/.test(e.message) ? nobody(options.url) : e; });
  await page.waitForFunction(() => window.__tide, null, { timeout: 60000 });
  await page.evaluate(([w, h]) => { window.__tide.size(w, h); window.__tiles = []; }, [w, h]);
  for (const shot of shots) {
    const said = await page.evaluate(async shot => {
      const { ts, strip, t0 = 0, t1, label, ...rest } = shot, tide = window.__tide, tile = async text => { const image = new Image(); image.src = tide.frame(); await image.decode(); window.__tiles.push({ image, text }); };
      const name = t => label ?? [rest.part, rest.bind ? 'bind' : rest.act ?? 'idle', rest.bind ? rest.rig : `${t.toFixed(2)} s`, rest.view ?? 'game'].filter(Boolean).join(' · ');
      try {
        const first = strip ? t0 : ts ? ts[0] : rest.t ?? 0, missing = await tide.set({ ...rest, t: first });
        const span = tide.now.length;
        const times = strip ? Array.from({ length: strip }, (_, i) => t0 + ((t1 ?? span) - t0) * i / Math.max(1, strip - 1)) : ts ?? [first];
        for (const t of times) { if (t > tide.now.t) tide.step(t - tide.now.t); await tile(name(t) + (missing ? ` · ${missing}` : '')); }
        return missing;
      } catch (error) { await tile(`${name(0)} · ${error.message.slice(0, 40)}`); return String(error.message); }
    }, shot);
    if (said) console.log(`${shot.part} ${shot.act ?? ''}: ${said}`);
  }
  const sheet = await page.evaluate(([w, h, cols]) => {
    const tiles = window.__tiles, across = Math.min(cols, tiles.length), canvas = document.createElement('canvas'); canvas.width = w * across; canvas.height = h * Math.ceil(tiles.length / across);
    const c = canvas.getContext('2d'); c.font = '13px sans-serif'; c.textBaseline = 'top';
    tiles.forEach(({ image, text }, i) => { const x = i % across * w, y = Math.floor(i / across) * h; c.drawImage(image, x, y); c.fillStyle = '#000a'; c.fillRect(x, y, Math.min(w - 1, c.measureText(text).width + 12), 20); c.fillStyle = '#fff'; c.fillText(text, x + 6, y + 4, w - 12); c.strokeStyle = '#0005'; c.strokeRect(x + .5, y + .5, w - 1, h - 1); });
    return canvas.toDataURL('image/png');
  }, [w, h, Number(options.cols)]);
  writeFileSync(out, Buffer.from(sheet.split(',')[1], 'base64')); console.log(out);
} finally { await browser.close(); }
for (const e of errors) console.log(`page: ${e.slice(0, 400)}`);

/** Said so that one knows what to do. */
function nobody(url) { console.error(`Nothing answers at ${url}. Start the game with "npm run dev" and try again; if that says another address, add it: --url http://localhost:....`); process.exit(1); }
