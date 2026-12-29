// Runs the same pilot in the real game: its page, its main loop, its camera, at MAX/native, in headless Chromium.
//   node tools/guptus-eruptus-greybox/browser.mjs [level.json] [--course=demo] --out=folder [the flags of play.mjs: --from --to --leg --late --keys --clock --all …]
//     --shots=@20,02:14      a picture as he passes each station      --every=25   every 25 metres      --at-legs   at the start of every leg
//     --film=02:18-02:29,8   8 pictures of him between two stations, on one sheet (film.png); with 0.2s for the 8, one every fifth of a second
//     --after=3              and a picture every half second for 3 s after the end: what the game shows behind the gate
//     --stand                no legs: a picture at the start and at every checkpoint (any level file)
//     --size=1280x720        window, and with it the native resolution (1600x900)     --crt   with the television on     --track=file.json
//   node tools/guptus-eruptus-greybox/browser.mjs --serve     keeps the page open and warm for the runs that follow: they then start in 3 s
//                          instead of half a minute to a minute and a half. It holds about 2 GB. Start it again after a change to src/; stop it with its pid.
//
// The level file never enters the repository: once the game is up, the page is given this file as the data of level guptus-eruptus-greybox and
// opens it like any other. The page's clock is stepped by hand, one 60th at a time through the game's own frame function, so that he plays exactly
// as fast as the game says however slow the drawing is; only frames that are photographed are drawn.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build } from 'esbuild';
import { assemble, survey } from './course.mjs';
import { HERE, flags, openCourse } from './folder.mjs';
import { LEVEL_ID, ROOT } from './game.mjs';
import { station } from './pilot.mjs';

const args = process.argv.slice(2), { file, has, text, num } = flags(args), waiting = p => fetch(`http://127.0.0.1:${p + 1}/json/version`).then(r => r.ok, () => false), port = num('port', !has('serve') && await waiting(5351) ? 5351 : 5341), base = `http://127.0.0.1:${port}`, began = performance.now(), since = () => `${((performance.now() - began) / 1000).toFixed(1)} s`;
async function serve() {
  const { createServer } = await import('vite'), quiet = p => !p.startsWith(path.join(ROOT, 'src')) || p.endsWith('.json');
  process.chdir(ROOT); const server = await createServer({ root: ROOT, configFile: path.join(ROOT, 'vite.config.ts'), cacheDir: path.join(tmpdir(), `guptus-vite-${port}`), logLevel: 'error', server: { port, strictPort: true, host: '127.0.0.1', hmr: false, watch: { ignored: [p => p !== ROOT && quiet(p)] } } });
  await server.listen(); return server;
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
  if (await up(`${base}/src/tuning.ts`)) { console.log(`Something serves ${base} already`); process.exit(1); } await serve();
  const browser = await chromium.launch({ headless: true, args: [...chrome, `--remote-debugging-port=${port + 1}`] }), context = await browser.newContext(); await context.close(); await boot(browser);
  console.log(`Ready: the game is open on ${base} (${since()}). Stop it with: kill ${process.pid}`); const stop = async () => { await browser.close(); process.exit(0); }; process.on('SIGTERM', stop); process.on('SIGINT', stop); await new Promise(() => {});
}

const stand = has('stand'), course = stand ? { modules: [], settings: {}, files: [] } : await openCourse(text('course')), plan = stand ? null : survey(course.modules, course.settings);
const level = file ? readFileSync(file, 'utf8') : JSON.stringify(assemble(course.modules, course.settings).level), out = path.resolve(text('out', path.join(tmpdir(), 'guptus-shots'))); mkdirSync(out, { recursive: true });
const film = text('film') ? (([span, n = 8]) => { const [a, b] = span.split('-').map(t => station(plan, t)); return { a, b, ...(String(n).endsWith('s') ? { every: Math.max(1, Math.round(parseFloat(n) * 60)), n: 0 } : { n: Number(n) }) }; })(text('film').split(',')) : null;
const wanted = stand ? [] : [...(text('shots') ? text('shots').split(',').map(t => station(plan, t)) : []), ...(num('every') ? Array.from({ length: Math.floor(plan.line.length / num('every')) + 1 }, (_, i) => i * num('every')) : []), ...(film?.n ? Array.from({ length: film.n }, (_, i) => film.a + (film.b - film.a) * i / (film.n - 1)) : [])].sort((a, b) => a - b);

/** The course and its pilot as one script for the page, so that a server started earlier never serves an old copy of them. */
async function script() {
  const url = name => JSON.stringify(path.join(course.folder ?? HERE, name)), parts = course.modules.map((m, i) => `import * as m${i} from ${url(course.files[i])};${m.legs ? `import * as p${i} from ${url(`${m.key}.pilot.mjs`)};` : ''}`).join('\n');
  const entry = `import * as pilot from ${JSON.stringify(path.join(HERE, 'pilot.mjs'))};import { survey } from ${JSON.stringify(path.join(HERE, 'course.mjs'))};${parts}
    ${stand ? 'const modules = [], settings = {};' : `import settings from ${url('settings.mjs')};const modules = [${course.modules.map((m, i) => `{ key: ${JSON.stringify(m.key)}, module: m${i}, legs: ${m.legs ? `p${i}.legs` : 'undefined'} }`).join(',')}];`}
    window.__workshop = { pilot, plan: survey(modules, settings), modules };`;
  return (await build({ stdin: { contents: entry, resolveDir: HERE }, bundle: true, format: 'iife', write: false, logLevel: 'error' })).outputFiles[0].text;
}
const warm = await up(`${debug}/json/version`), own = warm || await up(`${base}/src/tuning.ts`) ? null : await serve(), [width, height] = text('size', '1600x900').split('x').map(Number), errors = [];
const browser = warm ? await chromium.connectOverCDP(debug) : await chromium.launch({ headless: true, args: chrome }), page = warm ? browser.contexts().flatMap(c => c.pages()).find(p => p.url().includes(`:${port}/`)) : await boot(browser); let failed = false;
try {
  page.setDefaultTimeout(240000); page.on('pageerror', e => errors.push(`page error: ${e.message}`)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 400)); }); page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  console.log(`The game is ${warm ? 'open already' : 'up'} (${since()})`); await page.setViewportSize({ width, height });
  const seen = await page.evaluate(async ([id, json, crt]) => { // (the same modules the game runs on: the page's server hands out one copy of each)
    const g = window.__game, [grey, levels, rooms] = await Promise.all(['greyboxLevels', 'level', 'levels/themed-bonuses'].map(m => import(`/src/${m}.ts`))), { entry, bonus } = await grey.loadGreyboxLevel(id), data = JSON.parse(json);
    if (!levels.normalizeCustomLevelData(structuredClone(data))) return { refused: true }; levels.registerLevelSource(entry); if (bonus) rooms.registerBonusLevel(id, bonus); entry.data = data;
    window.__frames.free(); g.gameFlow.hide(); if (!g.switchLevel(id) || g.getCurrentLevel().id !== id) return { refused: true }; const l = g.getLevel(); await Promise.all([l.prepareJungleAssets(), l.prepareSurfaceImages(), g.player.preparePresentationAssets()]);
    g.renderQualitySettings.setRegularResolution(null); g.crtGuestSettings.setEnabled(crt); g.campaign.startEphemeral?.(); return { parts: g.getCurrentLevel().data.components.length, name: g.getCurrentLevel().data.name };
  }, [LEVEL_ID, level, has('crt')]);
  if (seen.refused) throw Error('The game refuses this file. survey.mjs names the parts at fault.');
  await page.waitForFunction(([w, h]) => { const g = window.__game, c = g.renderer.domElement; return !g.gameFlow.blocksGameplay && c.width === w && c.height === h; }, [width, height], { polling: 100 }); await page.addScriptTag({ content: await script() });
  console.log(`${seen.name}, ${seen.parts} parts, drawn ${width} x ${height} (${since()})`);
  // --- the page's side: one frame of the game's own loop at a time, the pad filled in by the pilot
  await page.evaluate(({ args, options, stand }) => {
    window.__undo?.(); const g = window.__game, F = window.__frames, { pilot, plan, modules } = window.__workshop, p = g.player, l = g.getLevel(), draw = g.renderer.render, env = { player: p, level: l, scene: g.scene }, W = window.__play = { log: [], cost: [], track: [] };
    const text = (name, d) => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? d, has = name => args.includes(`--${name}`), tests = stand ? [] : pilot.choose(plan, pilot.legsOf(plan, modules), l, { text, has }); W.names = tests.map(t => t.name); let run = null, pad = null, played = false;
    const step = p.step, commit = p.commitRenderStep; p.step = function (dt, input, level) { if (pad) { Object.assign(input, { restartPressed: false }, pad); played = true; } return step.call(this, dt, input, level); };
    p.commitRenderStep = function (...a) { const r = commit.apply(this, a); if (played && run) { played = false; run.after(); W.track.push([run.frame, p.pos.x, p.pos.y, p.pos.z, p.state]); pad = run.done ? null : run.input(); } return r; };
    window.__undo = () => { delete p.step; delete p.commitRenderStep; pad = run = null; F.free(); };
    W.enter = start => { F.hold(); if (stand) { run = null; pad = {}; } p.lives = 99; l.time = start.clock ?? 0; pilot.enter(plan, env, start); for (const key of ['jumpHeld', 'spinHeld', 'grindHeld', 'grabHeld']) g.input[key] = false; };
    W.start = i => { const t = tests[i]; W.enter({ ...t.start, clock: options.clock }); W.whole = t.whole; W.until = t.until; run = new pilot.Run(plan, env, { legs: t.legs, options: { ...options, until: t.until, stop: t.stop }, log: s => W.log.push(s) }); W.run = run; pad = run.input(); };
    W.frames = (n, seen) => { g.renderer.render = seen ? draw : () => {}; try { for (let i = 0; i < n; i++) { const t = F.real(); F.step(); W.cost.push([F.real() - t, seen]); } } finally { g.renderer.render = draw; } };
    /** Plays on until the station, the next leg or `most` frames, whichever is first. */
    W.on = (to, most = 90) => { const { index } = run; for (let i = 0; i < most && run.index === index && run && !run.done && p.state !== 'finished' && !(run.S >= to); i++) W.frames(1, false); return { over: !run || run.done || p.state === 'finished', S: run.S, leg: run.r.leg?.name, log: W.log.splice(0) }; };
    W.sight = () => { const i = g.renderer.info.render, m = g.renderer.info.memory; return { where: run ? run.where() : `${p.pos.toArray().map(v => v.toFixed(1))} ${p.state}`, leg: run?.r.leg?.name ?? '', calls: i.calls, triangles: i.triangles, textures: m.textures, geometries: m.geometries, cam: g.camera.position.toArray().map(v => +v.toFixed(1)), fov: +g.camera.fov.toFixed(1) }; };
  }, { args, stand, options: { shaky: num('shaky', 0), seed: num('seed', 1), late: num('late', 0), early: num('early', 0), keys: has('keys'), slow: has('slow'), all: has('all'), trial: has('trial'), miss: station(plan, text('miss')), trace: has('trace') ? 1 : num('trace', 0), clock: num('clock', 0) } });
  const shots = [], shoot = async (name, label) => { const drawn = await page.evaluate(() => { const t = window.__frames.real(), gl = window.__game.renderer.getContext(); window.__play.frames(1, true); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return window.__frames.real() - t; }); await page.evaluate(() => window.__frames.paint()); const to = path.join(out, `${name}.png`); await page.screenshot({ path: to }); const s = await page.evaluate(() => window.__play.sight()); shots.push({ to, label, ...s, drawn }); console.log(`  ${path.basename(to).padEnd(18)} ${s.where}  ${s.leg}  ${s.calls} calls, ${(s.triangles / 1000).toFixed(0)}k triangles, eye ${s.cam.join(' ')}`); };
  if (stand) { const n = await page.evaluate(() => window.__game.getLevel().checkpoints.length); for (let cp = 0; cp <= n; cp++) { await page.evaluate(cp => { window.__play.enter({ cp }); window.__play.frames(50, false); }, cp); await shoot(`stand-${String(cp).padStart(2, '0')}`, cp ? `checkpoint ${cp}` : 'start'); } }
  const names = await page.evaluate(() => window.__play.names);
  for (const [i, name] of names.entries()) {
    const cpu = performance.now(); await page.evaluate(i => window.__play.start(i), i); let due = [...wanted], leg = ''; const from = await page.evaluate(() => window.__play.run.S); due = due.filter(s => s >= from - 1);
    for (let state = {}; !state.over;) { const rolling = film?.every && state.S >= film.a && state.S < film.b; if (rolling) await shoot(`${names.length > 1 ? `${i}-` : ''}film-${String(shots.length).padStart(3, '0')}`, `${state.S.toFixed(1)} m`);
      state = await page.evaluate(([to, most]) => window.__play.on(to, most), [Math.min(due[0] ?? 1e9, film?.every && !(state.S >= film.a) ? film.a : 1e9), rolling ? film.every - 1 : 90]); for (const t of state.log) console.log(t); if (due.length && state.S >= due[0] - .01) { while (due.length && state.S >= due[0] - .01) due.shift(); await shoot(`${names.length > 1 ? `${i}-` : ''}at-${state.S.toFixed(0).padStart(4, '0')}`, `${state.S.toFixed(0)} m`); } if (has('at-legs') && state.leg !== leg) { leg = state.leg; await shoot(`${names.length > 1 ? `${i}-` : ''}leg-${state.S.toFixed(0).padStart(4, '0')}`, leg); } }
    for (let t = .5; t <= num('after', 0); t += .5) { await page.evaluate(() => window.__play.frames(29, false)); await shoot(`${names.length > 1 ? `${i}-` : ''}after-${t.toFixed(1)}`, `${t.toFixed(1)} s after the end`); }
    const end = await page.evaluate(() => { const { run, whole, until } = window.__play, p = window.__game.player; return { report: run.report(), notes: run.notes, time: run.time(), S: run.S, failed: run.failed?.why, short: whole && p.state !== 'finished' || !whole && until && run.checkpoint() !== until && !run.failed, state: p.state, boxes: run.boxes(), crystal: p.hasCrystal }; }), ok = !end.failed && !end.short; if (!ok) failed = true;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name} in the page: ${end.time.toFixed(2)} s, ended at ${end.S.toFixed(1)} m, ${end.state === 'finished' ? 'through the gate, ' : ''}${end.boxes} boxes${end.crystal ? ', crystal' : ''}  (${((performance.now() - cpu) / 1000).toFixed(1)} s to play)\n${end.report.replace(/^/gm, '  ')}`); for (const n of end.notes) console.log(`  ${n}`);
  }
  const cost = await page.evaluate(() => window.__play.cost), quick = cost.filter(c => !c[1]).map(c => c[0]).sort((a, b) => a - b), at = q => quick[Math.min(quick.length - 1, Math.floor(quick.length * q))]?.toFixed(1);
  if (quick.length) console.log(`Frame work without the drawing: median ${at(.5)} ms, 95th ${at(.95)}, worst ${at(1)} over ${quick.length} frames. ${shots.length ? `Drawing one frame in software: ${(shots.reduce((a, s) => a + s.drawn, 0) / shots.length / 1000).toFixed(1)} s on average; most calls ${Math.max(...shots.map(s => s.calls))}, most triangles ${Math.max(...shots.map(s => s.triangles))}` : ''}`);
  if (text('track')) writeFileSync(text('track'), JSON.stringify(await page.evaluate(() => window.__play.track)));
  if (shots.length > 1) { // all of them on one sheet
    const wide = film ? 4 : 3, w = 620, h = Math.round(w * height / width), sheet = await browser.newPage({ viewport: { width: wide * (w + 8) + 8, height: Math.ceil(shots.length / wide) * (h + 30) + 8 } });
    await sheet.setContent(`<body style="margin:8px;background:#15131f;color:#eee;font:13px sans-serif;display:grid;grid-template-columns:repeat(${wide},${w}px);gap:8px">${shots.map(s => `<div><img width="${w}" height="${h}" src="data:image/png;base64,${readFileSync(s.to).toString('base64')}"><div style="height:16px;overflow:hidden;white-space:pre">${[...new Set([s.label, s.leg])].filter(Boolean).join(' · ')} · ${s.where.replaceAll('<', '&lt;')}</div></div>`).join('')}`);
    await sheet.screenshot({ path: path.join(out, film ? 'film.png' : 'sheet.png') }); console.log(`${path.join(out, film ? 'film.png' : 'sheet.png')} (${shots.length} pictures)`);
  }
  await page.evaluate(() => window.__undo());
} catch (error) { failed = true; console.error(error); } finally { await browser.close(); await own?.close(); }
const seen = [...new Set(errors)]; console.log(seen.length ? `${errors.length} console errors:\n${seen.slice(0, 20).map(e => `  ${e}`).join('\n')}` : 'No console errors'); console.log(`${failed || seen.length ? 'FAILED' : 'All passed'} in ${since()}`); process.exit(failed || seen.length ? 1 : 0);
