// Pictures and sight lines of a Banana Bay level file, from the game's own camera, in seconds. Needs a dev server:
//   npx vite --port 5199 --host 127.0.0.1
//   node tools/banana-bay-greybox/look.mjs level.json out.jpg 10,60,120       a sheet of the view at those stations
//   … out.jpg 0-300/20        every 20 m          … --size=960x540 --cols=2    larger pictures
//   … out.jpg --plan[=s0-s1]  from straight above (--plan2=, --plan3= for more) … --pose='{"eye":[…],"look":[…]}'   from anywhere ("s" gives one relative to a station: {"s":120,"eye":[u,up,back],"look":[u,up,ahead]})
//   … --sight[=s0-s1]         how far ahead the road can be seen from every 6 m
import { createRequire } from 'node:module';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
/** A page with the preview open, ready for any number of levels. */
export async function openPage(port = 5199) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 640, height: 360 } }), errors = new Set();
  page.on('pageerror', e => errors.add(e.message)); page.on('console', m => { if (m.type() === 'error') errors.add(m.text().slice(0, 300)); });
  try { await page.goto(`http://127.0.0.1:${port}/tools/banana-bay-greybox/preview.html`); await page.waitForFunction(() => window.bb, null, { timeout: 120000 }); } catch (e) { await browser.close().catch(() => {}); throw e; }
  return { browser, page, errors };
}
export async function look(page, argv, say = console.log) {
  const args = argv, flags = args.filter(a => a.startsWith('--')), [file, out, list] = args.filter(a => !a.startsWith('--'));
  const flag = k => { const f = flags.find(a => a === `--${k}` || a.startsWith(`--${k}=`)); return f === undefined ? undefined : f.slice(k.length + 3) || true; };
  const data = JSON.parse(readFileSync(file, 'utf8')), rig = data.cameraRig, [W, H] = String(flag('size') ?? '640x360').split('x').map(Number), cols = Number(flag('cols') ?? 3);
  const line = []; { let s = -8, last = null; for (const c of data.components) if (c.t === 'camnode' && !c.cameraView) { if (last) s += Math.hypot(c.p[0] - last[0], c.p[2] - last[2]); line.push([s, c.p]); last = c.p; } if (line.every(([v], i) => !i || (v - line[i - 1][0] > 3.8 && v - line[i - 1][0] < 4.001))) line.forEach((q, i) => { q[0] = -8 + 4 * i; }); }
  const end = line.at(-1)[0] - 12, at = s => { let lo = 0, hi = line.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (line[m][0] <= s) lo = m; else hi = m; } const [a, p] = line[lo], [b, q] = line[hi], t = (s - a) / (b - a || 1); return p.map((v, i) => v + (q[i] - v) * t); };
  const frame = s => { const f = at(s), g = at(s + (data.cameraLookAhead ?? 6)), d = [g[0] - f[0], g[2] - f[2]], n = Math.hypot(...d) || 1, x = d[0] / n, z = d[1] / n; return { f, x, z }; };
  const lens = s => { const { f, x, z } = frame(s), eye = [f[0] - x * rig.camDist, f[1] + rig.camHeight, f[2] - z * rig.camDist], k = Math.tan(rig.camPitch * Math.PI / 180); return { eye, look: [eye[0] + x * 20, eye[1] - k * 20, eye[2] + z * 20], fov: rig.camFov, at: f }; };
  const span = v => typeof v === 'string' ? v.split('-').map(Number) : [0, end];
  const stamp = `${file} ${statSync(file).mtimeMs}`; if (page.loaded !== stamp) { page.loaded = null; await page.evaluate(d => window.bb.load(d), data); page.loaded = stamp; } // (a warm page keeps the level it has)
  if (flag('sight')) {
    const [a, b] = span(flag('sight')), rows = [];
    for (let s = Math.max(4, a); s <= b; s += 6) {
      const marks = []; for (let t = s + 6; t < Math.min(end, s + 420); t += 6) { const { f, x, z } = frame(t); for (const u of [0, -2, 2]) marks.push([f[0] - z * u, f[1] + .9, f[2] + x * u]); }
      const seen = await page.evaluate(q => window.bb.sight(q), { ...lens(s), marks }); let far = 0, sum = 0, run = 0, open = true;
      for (let i = 0; i < marks.length; i += 3) { const hit = seen[i] || seen[i + 1] || seen[i + 2], d = (i / 3 + 1) * 6; if (hit) { far = d; sum += 6; if (open) run = d; } else if (d > 18) open = false; }
      rows.push({ s, far, sum, run });
    }
    const q = (k, p) => rows.map(r => r[k]).sort((x, y) => x - y)[Math.min(rows.length - 1, Math.floor(rows.length * p))];
    say(`road seen without a break: median ${q('run', .5)} m, 90% ${q('run', .9)} m, most ${q('run', 1)} m`); say(`furthest road seen at all: median ${q('far', .5)} m, 90% ${q('far', .9)} m, most ${q('far', 1)} m`);
    say(`places that see more than 110 m of road in one piece: ${rows.filter(r => r.run > 110).map(r => `${r.s}(${r.run})`).join(' ') || 'none'}`);
    say(`places that see road beyond 200 m: ${rows.filter(r => r.far > 200).map(r => `${r.s}(${r.far})`).join(' ') || 'none'}`);
    if (out) writeFileSync(out.replace(/\.jpg$/, '.json'), JSON.stringify(rows));
  } else {
    const shots = [];
    for (const f of flags.filter(x => /^--plan\d*(=|$)/.test(x))) {
      const [a, b] = span(f.includes('=') ? f.split('=')[1] : true), pts = []; for (let s = a; s <= b; s += 4) pts.push(at(s)); const xs = pts.map(p => p[0]), zs = pts.map(p => p[2]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2, dx = Math.max(...xs) - Math.min(...xs) + 90, dz = Math.max(...zs) - Math.min(...zs) + 40;
      shots.push({ name: `plan ${a}-${Math.round(b)} (up is on, left is land)`, q: { eye: [cx, 400, cz], look: [cx, 0, cz], up: [0, 0, -1], ortho: Math.max(dz, dx * H / W), noFog: true, far: 900, w: W, h: H } });
    }
    for (const f of flags.filter(x => x.startsWith('--pose='))) { let q = JSON.parse(f.slice(7)); if (q.s !== undefined) { const { f: p, x, z } = frame(q.s), put = ([u, up, on]) => [p[0] - z * u + x * on, p[1] + up, p[2] + x * u + z * on]; q = { ...q, eye: put([q.eye[0], q.eye[1], -q.eye[2]]), look: put(q.look), at: q.body === false ? undefined : p }; } shots.push({ name: `s${q.s ?? ''} pose`, q: { fov: 59, w: W, h: H, ...q } }); }
    if (list) for (const s of list.includes('/') ? (([r, step]) => { const [a, b] = r.split('-').map(Number), o = []; for (let v = a; v <= b; v += Number(step)) o.push(v); return o; })(list.split('/')) : list.split(',').map(Number)) shots.push({ name: `${s}`, q: { ...lens(s), w: W, h: H } });
    const pictures = []; for (const { name, q } of shots) pictures.push([name, await page.evaluate(v => window.bb.shoot(v), q)]);
    const sheet = await page.evaluate(async ({ pictures, cols, W, H }) => {
      const c = document.createElement('canvas'), n = Math.min(cols, pictures.length); c.width = n * W; c.height = Math.ceil(pictures.length / n) * H; const g = c.getContext('2d'); g.font = 'bold 15px sans-serif';
      for (const [i, [name, url]] of pictures.entries()) { const im = new Image(); im.src = url; await im.decode(); const x = (i % n) * W, y = Math.floor(i / n) * H; g.drawImage(im, x, y, W, H); g.fillStyle = '#000b'; g.fillRect(x, y, g.measureText(name).width + 12, 21); g.fillStyle = '#ff6'; g.fillText(name, x + 6, y + 16); }
      return c.toDataURL('image/jpeg', .84);
    }, { pictures, cols, W, H });
    writeFileSync(out, Buffer.from(sheet.split(',')[1], 'base64')); say(`${out}: ${pictures.length} pictures`);
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { browser, page, errors } = await openPage(process.argv.find(a => a.startsWith('--port='))?.slice(7));
  try { await look(page, process.argv.slice(2)); if (errors.size) { console.log('page errors:', [...errors].slice(0, 6)); process.exitCode = 1; } } finally { await browser.close(); }
}
