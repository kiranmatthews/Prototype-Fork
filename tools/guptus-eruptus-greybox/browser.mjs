// The same ride in the real game: its page, its main loop, its camera, at MAX/native, in headless Chromium.
//   node tools/guptus-eruptus-greybox/browser.mjs --out=folder [--from --to --all --late --clock --trial --verses --level, as for play.mjs]
//     --every=1              a picture every second of the ride (0.25 for a film)      --at=12.5,14     pictures at those seconds of it
//     --on=out,catch,land    a picture whenever one of these happens (run.mjs, ACCENTS)  --after=3       and every half second for 3 s after the end
//     --stand                no ride: a picture at the start and at every checkpoint
//     --size=1280x720        window, and with it the native resolution (1600x900)        --cols=4        how many to a row on the sheet
//   node tools/guptus-eruptus-greybox/browser.mjs --serve     keeps the page open and warm for the runs that follow: they start in 3 s instead of
//                          a minute. It holds about 2 GB. Start it again after a change to src/; stop it with its pid.
//
// The level file never enters the repository: the page is given it as the data of the level and opens it like any other. The page's clock is
// stepped by hand, a 60th at a time through the game's own frame function, so he plays as fast as the game says however slow the drawing is.
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build } from 'esbuild';
import { assemble } from './course.mjs';
import { HERE, flags, openVerses, sceneOf } from './folder.mjs';
import { LEVEL_ID, ROOT } from './game.mjs';

const { args, has, text, num } = flags(), waiting = p => fetch(`http://127.0.0.1:${p + 1}/json/version`).then(r => r.ok, () => false), port = num('port', !has('serve') && await waiting(5351) ? 5351 : 5341), base = `http://127.0.0.1:${port}`, began = performance.now(), since = () => `${((performance.now() - began) / 1000).toFixed(1)} s`;
async function serve() {
  const { createServer } = await import('vite'), quiet = p => !p.startsWith(path.join(ROOT, 'src')) || p.endsWith('.json');
  process.chdir(ROOT); const server = await createServer({ root: ROOT, configFile: path.join(ROOT, 'vite.config.ts'), cacheDir: path.join(tmpdir(), `guptus-vite-${port}`), logLevel: 'error', server: { port, strictPort: true, host: '127.0.0.1', hmr: false, watch: { ignored: [p => p !== ROOT && quiet(p)] } } }); await server.listen(); return server;
}
const chrome = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], { chromium } = createRequire(import.meta.url)('playwright'), up = url => fetch(url).then(r => r.ok, () => false), debug = `http://127.0.0.1:${port + 1}`;
/** The game in a page, on a small built-in level. It loads in a small window: drawing the loading screens in software is most of the wait. */
async function boot(browser) {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'getGamepads', { value: () => [] }); const raf = requestAnimationFrame.bind(window), now = performance.now.bind(performance); let hand = false, clock = 0, off = 0, queue = [];
    window.requestAnimationFrame = f => hand ? queue.push(f) : raf(() => hand ? queue.push(f) : f(performance.now())); performance.now = () => hand ? clock : now() + off;
    window.__frames = { real: now, hold() { if (!hand) { clock = performance.now(); hand = true; } }, free() { if (hand) { off = clock - now(); hand = false; for (const f of queue.splice(0)) window.requestAnimationFrame(f); } }, step() { clock += 1000 / 60; const list = queue; queue = []; for (const f of list) f(clock); }, paint: () => new Promise(done => raf(() => raf(done))) };
  });
  await page.goto(`${base}/?playtest&level=side-platform-lab`, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.__game && !window.__game.gameFlow.blocksGameplay, null, { polling: 300, timeout: 240000 }); return page;
}
if (has('serve')) {
  if (await up(`${base}/src/tuning.ts`)) { console.log(`Something serves ${base} already`); process.exit(1); } await serve(); const browser = await chromium.launch({ headless: true, args: [...chrome, `--remote-debugging-port=${port + 1}`] }), context = await browser.newContext(); await context.close(); await boot(browser);
  console.log(`Ready: the game is open on ${base} (${since()}). Stop it with: kill ${process.pid}`); const stop = async () => { await browser.close(); process.exit(0); }; process.on('SIGTERM', stop); process.on('SIGINT', stop); await new Promise(() => {});
}
// One page, one ride at a time: whoever comes second waits for the first.
const LOCK = process.env.GUPTUS_LOCK ?? path.join(tmpdir(), `guptus-page-${port}.lock`); for (let i = 0; ; i++) { try { mkdirSync(LOCK); break; } catch { try { if (Date.now() - statSync(LOCK).mtimeMs > 300000) { rmSync(LOCK, { recursive: true, force: true }); continue; } } catch {} if (i > 900) { console.error('the page stayed busy for a quarter of an hour'); process.exit(1); } await new Promise(done => setTimeout(done, 1000)); } }
process.on('exit', () => rmSync(LOCK, { recursive: true, force: true })); for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => process.exit(1));

const scenes = await openVerses(text('verses')), { level, plan } = assemble(scenes), json = text('level') ? readFileSync(path.resolve(text('level')), 'utf8') : JSON.stringify(level), out = path.resolve(text('out', path.join(tmpdir(), 'guptus-shots'))), stand = has('stand'); mkdirSync(out, { recursive: true });
const asked = sceneOf(plan, text('from'), 0), to = sceneOf(plan, text('to'), text('from') && !text('to') ? asked : plan.scenes.length - 1), from = plan.scenes.findLastIndex((k, i) => i <= asked && (k.cps || !i));
/** The course and its hands as one script for the page, so that a server started earlier never serves an old copy of them. */
async function script() {
  const q = JSON.stringify, entry = `import * as run from ${q(path.join(HERE, 'run.mjs'))}; import { assemble } from ${q(path.join(HERE, 'course.mjs'))}; ${scenes.map((s, i) => `import * as m${i} from ${q(s.file)};`).join('')} window.__workshop = { ...run, plan: assemble([${scenes.map((s, i) => `{ key: ${q(s.key)}, module: m${i}, fruit: ${q(s.fruit) ?? 'undefined'} }`).join(',')}]).plan };`;
  return (await build({ stdin: { contents: entry, resolveDir: HERE }, bundle: true, format: 'iife', write: false, logLevel: 'error' })).outputFiles[0].text;
}
const warm = await up(`${debug}/json/version`), own = warm || await up(`${base}/src/tuning.ts`) ? null : await serve(), [width, height] = text('size', '1600x900').split('x').map(Number), errors = [];
const browser = warm ? await chromium.connectOverCDP(debug) : await chromium.launch({ headless: true, args: chrome }), page = warm ? browser.contexts().flatMap(c => c.pages()).find(p => p.url().includes(`:${port}/`)) : await boot(browser); let failed = false;
try {
  page.setDefaultTimeout(240000); page.on('pageerror', e => errors.push(`page error: ${e.message}`)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 400)); }); page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); }); await page.setViewportSize({ width, height });
  const seen = await page.evaluate(async ([id, json]) => { // (the same modules the game runs on: the page's server hands out one copy of each)
    window.__undo?.(); const g = window.__game, [grey, levels, rooms] = await Promise.all(['greyboxLevels', 'level', 'levels/themed-bonuses'].map(m => import(`/src/${m}.ts`))), { entry, bonus } = await grey.loadGreyboxLevel(id), data = JSON.parse(json);
    if (!levels.normalizeCustomLevelData(structuredClone(data))) return { refused: true }; levels.registerLevelSource(entry); if (bonus) rooms.registerBonusLevel(id, bonus); entry.data = data; window.__frames.free(); g.gameFlow.hide(); if (!g.switchLevel(id) || g.getCurrentLevel().id !== id) return { refused: true }; const l = g.getLevel(); await Promise.all([l.prepareJungleAssets(), l.prepareSurfaceImages(), g.player.preparePresentationAssets()]);
    g.renderQualitySettings.setRegularResolution(null); g.crtGuestSettings.setEnabled(false); g.campaign.startEphemeral?.(); return { parts: g.getCurrentLevel().data.components.length };
  }, [LEVEL_ID, json]);
  if (seen.refused) throw Error('The game refuses this file. play.mjs names the parts at fault.');
  await page.waitForFunction(([w, h]) => { const g = window.__game, c = g.renderer.domElement; return !g.gameFlow.blocksGameplay && c.width === w && c.height === h; }, [width, height], { polling: 100 }); await page.addScriptTag({ content: await script() }); console.log(`${seen.parts} parts, drawn ${width} x ${height} (${since()})`);
  // --- the page's side: one frame of the game's own loop at a time, the pad filled in by the scripted hands
  await page.evaluate(({ how, clock }) => {
    window.__undo?.(); const g = window.__game, F = window.__frames, { Run, enter, plan } = window.__workshop, p = g.player, l = g.getLevel(), draw = g.renderer.render, env = { player: p, level: l, scene: g.scene }, W = window.__play = { cost: [], log: [] }; let run = null, pad = null, played = false;
    const step = p.step, commit = p.commitRenderStep; p.step = function (dt, input, level) { if (pad) { Object.assign(input, { restartPressed: false }, pad); played = true; } return step.call(this, dt, input, level); };
    p.commitRenderStep = function (...a) { const v = commit.apply(this, a); if (played && run) { played = false; run.after(); pad = run.done ? null : run.input(); } return v; };
    window.__undo = () => { delete p.step; delete p.commitRenderStep; pad = run = null; g.renderer.render = draw; F.free(); };
    W.enter = start => { F.hold(); run = null; pad = {}; p.lives = 9; enter(env, plan, start); for (const key of ['jumpHeld', 'spinHeld', 'grindHeld', 'grabHeld']) g.input[key] = false; };
    W.start = () => { W.enter({ scene: how.from, clock }); run = W.run = new Run(env, plan, { ...how, log: s => W.log.push(s) }); pad = run.input(); };
    W.frames = (n, seen) => { g.renderer.render = seen ? draw : () => {}; try { for (let i = 0; i < n; i++) { const t = F.real(); F.step(); W.cost.push([F.real() - t, seen]); } } finally { g.renderer.render = draw; } };
    /** Plays on until second `to` of the ride, or until something in `on` happens. */
    W.on = (to, on, most = 120) => { let n = run.events.length, hit = null; for (let i = 0; i < most && !run.done && p.state !== 'finished' && run.time() < to - 1e-6; i++) { W.frames(1, false); for (; n < run.events.length; n++) if (on.includes(run.events[n].what)) hit = run.events[n].what; if (hit) break; } return { over: run.done || p.state === 'finished', t: run.time(), hit, log: W.log.splice(0) }; };
    W.sight = () => { const i = g.renderer.info.render, m = g.renderer.info.memory; return { where: run ? run.where() : `${p.pos.toArray().map(v => v.toFixed(1))} ${p.state}`, calls: i.calls, triangles: i.triangles, textures: m.textures, cam: g.camera.position.toArray().map(v => +v.toFixed(1)), fov: +g.camera.fov.toFixed(1), turn: +(g.camera.rotation.y * 57.3).toFixed(1) }; };
  }, { clock: num('clock', 0), how: { from, to, all: has('all'), trial: has('trial'), late: num('late', 0), shaky: num('shaky', 0), seed: num('seed', 1), trace: has('trace') ? 1 : 0 } });
  const shots = [], shoot = async (name, label) => { const drawn = await page.evaluate(() => { const t = window.__frames.real(), gl = window.__game.renderer.getContext(); window.__play.frames(1, true); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return window.__frames.real() - t; }); await page.evaluate(() => window.__frames.paint()); const to = path.join(out, `${name}.png`); await page.screenshot({ path: to }); const s = await page.evaluate(() => window.__play.sight()); shots.push({ to, label, drawn, ...s }); console.log(`  ${name}.png  ${label}  ${s.where}  camera ${s.cam.join(' ')} fov ${s.fov} turn ${s.turn}  ${s.calls} calls`); };
  if (stand) { for (let i = 0; i < plan.scenes.length; i++) if (plan.scenes[i].cps || !i) for (let cp = 0; cp < Math.max(1, plan.scenes[i].cps); cp++) { await page.evaluate(start => { window.__play.enter(start); window.__play.frames(60, false); }, { scene: i, cp }); await shoot(`stand-${plan.scenes[i].key}${cp ? `-${cp}` : ''}`, plan.scenes[i].key); } }
  else {
    const due = [...(text('at')?.split(',').map(Number) ?? []), ...(num('every') ? Array.from({ length: Math.ceil(420 / num('every')) }, (_, i) => i * num('every')) : [])].sort((a, b) => a - b), on = text('on')?.split(',') ?? []; await page.evaluate(() => window.__play.start());
    for (let s = {}; !s.over;) { s = await page.evaluate(([t, on]) => window.__play.on(t, on), [due[0] ?? 1e9, on]); for (const t of s.log) console.log(t); if (s.hit || due.length && s.t >= due[0] - 1e-3) { while (due.length && s.t >= due[0] - 1e-3) due.shift(); await shoot(`t-${s.t.toFixed(2).padStart(6, '0')}`, `${s.t.toFixed(2)} s${s.hit ? ` ${s.hit}` : ''}`); } }
    for (let t = .5; t <= num('after', 0); t += .5) { await page.evaluate(() => window.__play.frames(29, false)); await shoot(`after-${t.toFixed(1)}`, `${t.toFixed(1)} s after`); }
    const end = await page.evaluate(() => { const { run } = window.__play, p = window.__game.player; return { report: run.report(), failed: run.failed, time: run.time(), state: p.state, boxes: run.boxes(), crystal: p.hasCrystal }; }); if (end.failed) failed = true; console.log(`${end.report}\n${end.failed ? 'FAIL' : 'PASS'} in the page: ${end.time.toFixed(2)} s${end.state === 'finished' ? ', through the gate' : ''}, ${end.boxes} boxes${end.crystal ? ', the crystal' : ''}`);
  }
  const cost = await page.evaluate(() => window.__play.cost), quick = cost.filter(c => !c[1]).map(c => c[0]).sort((a, b) => a - b), at = q => quick[Math.min(quick.length - 1, Math.floor(quick.length * q))]?.toFixed(1); if (quick.length) console.log(`Frame work without the drawing: median ${at(.5)} ms, 95th ${at(.95)}, worst ${at(1)}. Most calls ${Math.max(0, ...shots.map(s => s.calls))}, most triangles ${Math.max(0, ...shots.map(s => s.triangles))}`);
  if (shots.length > 1) {
    const cols = num('cols', 4), w = Math.round(2480 / cols), h = Math.round(w * height / width), sheet = await browser.newPage({ viewport: { width: cols * (w + 6) + 6, height: Math.ceil(shots.length / cols) * (h + 22) + 6 } });
    await sheet.setContent(`<body style="margin:6px;background:#111;color:#ddd;font:12px sans-serif;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:6px">${shots.map(s => `<div><img width="${w}" height="${h}" src="data:image/png;base64,${readFileSync(s.to).toString('base64')}"><div style="height:14px;overflow:hidden;white-space:pre">${s.label} · ${s.where}</div></div>`).join('')}`, { timeout: 120000 });
    await sheet.screenshot({ path: path.join(out, 'sheet.png') }); await sheet.close(); console.log(`${path.join(out, 'sheet.png')} (${shots.length} pictures)`);
  }
  writeFileSync(path.join(out, 'ride.json'), JSON.stringify(shots.map(({ to, ...s }) => ({ ...s, file: path.basename(to) })), null, 1)); await page.evaluate(() => window.__undo());
} catch (error) { failed = true; console.error(error); } finally { await browser.close(); await own?.close(); }
const seen = [...new Set(errors)]; console.log(seen.length ? `${errors.length} console errors:\n${seen.slice(0, 20).map(e => `  ${e}`).join('\n')}` : 'No console errors'); console.log(`${failed || seen.length ? 'FAILED' : 'Done'} in ${since()}`); process.exit(failed || seen.length ? 1 : 0); void args;
