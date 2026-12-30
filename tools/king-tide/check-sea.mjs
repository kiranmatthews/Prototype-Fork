import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as THREE from 'three';
import { createServer } from 'vite';

// The sea of King Tide, the marks, the splashes and the light, under a fight that is made up here: all four rounds, the tide in and
// out, every event, ring and mark there is, and more of them at a time than a fight ever has.
//
// `soak`: eleven minutes of it without a screen. Every number that goes to the picture is a number; no pool runs over; nothing is
// made after the start; the light never jumps; no fin stands in dry sand, and in the end the fish lie on it; of the sea only what is
// over dry sand is left out; the same fight is the same picture; and all that was made is given back. What a step and a drawing of it
// cost is said, and with `--cost`, on a machine that does nothing else, it has to be less than a millisecond.
// `screen` (needs Playwright; on a server of its own, or on the one it is given): every program is there from the first picture on, no driver complains, every mark
// stands out from sand, wood and water in the light of every round, foam that hurts nobody is only foam, and nothing but the marks has
// their two colours.
//   node tools/king-tide/check-sea.mjs [soak,screen] [http://localhost:5173] [--cost]
const PARTS = ['soak', 'screen'], cost = process.argv.includes('--cost'), [parts, at] = process.argv.slice(2).filter(a => !a.startsWith('--')), only = parts?.split(',') ?? PARTS;
assert.ok(only.every(name => PARTS.includes(name)), `parts, with commas between them: ${PARTS.join(', ')}`);

/** A fight that nobody fights: a TideScene, and what a step does to it. (Self-contained: the page runs the same one.) */
function makeFight(KING, THREE, seed = 7) {
  let a = seed >>> 0; const dice = () => { a = a + 0x6d2b79f5 >>> 0; let t = Math.imul(a ^ a >>> 15, a | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), one = list => list[Math.floor(dice() * list.length)], spot = () => V((dice() - .5) * 26, scene.water.level + dice() * 5, (dice() - .5) * 22);
  const log = (id, kind, x, y, z, r, tall) => ({ id, name: `${kind} ${id}`, kind, r, tall, at: V(x, y, z), tiltX: 0, tiltZ: 0, turn: 0, rim: 'plain', heat: 0, arcs: 0, cracked: 0, state: 'whole', t: 0, tired: 0 });
  const king = { at: V(0, -.4, -4.42), yaw: 0, act: 'idle', t: 0, span: 1, serial: 0, from: V(), target: V(), side: 1, count: 0, swing: 0, look: V(), open: 'no', openAt: V(), openFor: 0, crown: 9, staff: 'hand', staffHead: V(), shown: true };
  const scene = { time: 0, round: 1, king, groms: [], nuts: [], waves: [], marks: [], events: [], stools: [...KING.ring, [-22, -8], [22, -9]].map(([x, z], i) => log(i, 'log', x, 1.6, z, KING.stool.r, KING.stool.tall)),
    water: { level: KING.sea.low, before: KING.sea.low, race: 0, deep: 0, fins: 0, front: null }, plumb: { on: false, at: V(), y: 0, over: false }, rider: { at: V(0, 1.6, .9), v: V(), alive: true, supported: true }, band: { state: 'off', at: V(), lean: 0, turn: 0 } };
  for (let i = 0; i < KING.throne.count; i++) scene.stools.push(log(9 + i, 'throne', KING.rock.x, KING.rock.top + KING.throne.tall * (i + 1), KING.rock.z, KING.throne.r, KING.throne.tall));
  const EVENTS = ['boom', 'pat', 'slam', 'wedge', 'whoosh', 'land', 'thud', 'kick', 'throw', 'hit', 'crownOff', 'sink', 'break', 'splash', 'plunge', 'nutBurst', 'spunOut', 'skip', 'gromSpun', 'gromFlat', 'gromYelp', 'gulp', 'bandDrop', 'pip', 'tideIn', 'tideOut', 'squeezePop', 'toe', 'bounce', 'knock'];
  const MARKS = ['danger', 'ripples', 'arcs', 'foam', 'aim']; let ids = 0, keys = 0; const life = new Map();
  const place = () => { const s = scene, w = s.water; for (let i = 0; i < 9; i++) { const o = s.stools[i]; if (s.round < 3) { const [x, z] = i < 7 ? KING.ring[i] : [i === 7 ? -22 : 22, -8.5]; o.at.set(x, Math.max(1.6, w.level + 1.6), z); if (i > 6) o.at.y = -.55; } else if (i < 8) o.at.set((i % 4 - 1.5) * 7.2, w.level + 1.6, i < 4 ? KING.race.near : KING.race.far); else o.at.set(0, w.level + 1.6, 6.2); } };
  return { scene, dice, EVENTS, MARKS,
    /** As a round has it, at once. */
    cut(round) { const s = scene, w = s.water; s.round = round; w.level = w.before = round === 1 ? KING.sea.low : round === 2 ? KING.sea.flood : KING.sea.race; w.deep = w.fins = round > 1 ? 1 : 0; w.race = round > 2 ? 2 : 0; w.front = null; s.waves.length = s.marks.length = s.events.length = 0; life.clear(); king.act = round > 3 ? 'afloat' : 'idle'; place(); },
    /** One step. `to`: where the water is going, `rate`: how fast; `busy`: how much goes on. */
    step(dt, { to = scene.water.level, rate = 1, busy = 1, front = null } = {}) {
      const s = scene, w = s.water; s.events.length = 0; s.time += dt; w.before = w.level; w.level += Math.max(-rate * dt, Math.min(rate * dt, to - w.level)); w.front = front;
      w.deep = Math.max(0, Math.min(1, w.deep + (w.level > .3 ? .6 : -.8) * dt)); if (to > 0) w.fins = Math.min(1, w.fins + dt * .7);
      for (const o of s.stools) if (o.kind === 'log' && o.id < 7 || s.round > 2 && o.kind === 'log') { const own = w.race * (s.round > 2 && o.id < 8 ? o.id < 4 ? 1 : -1 : 0); o.at.x += own * dt; if (o.at.x > 14.4) o.at.x -= 28.8; if (o.at.x < -14.4) o.at.x += 28.8; const rest = Math.max(1.6, w.level + 1.6); o.at.y += (rest - o.at.y) * Math.min(1, dt * 3); if (dice() < .004 * busy) o.at.y -= 2.6 * dice(); o.tiltX = .1 * Math.sin(s.time * 2 + o.id); o.tiltZ = .1 * Math.cos(s.time * 1.7 + o.id); o.tired = w.level > .1 ? Math.max(0, Math.sin(s.time * .6 + o.id * 2.1)) : 0; }
      if (dice() < .05 * busy) for (let i = 0; i < 1 + dice() * 3; i++) s.events.push({ kind: one(EVENTS), at: dice() < .3 ? king.at.clone() : spot(), power: .1 + dice() * 1.2 });
      if (dice() < .012 * busy) { const kind = one(['sand', 'swell', 'splash']), p = spot(); s.waves.push({ id: ++ids, kind, x: p.x, z: p.z, r: 1, speed: kind === 'splash' ? 34 : kind === 'sand' ? 16 : 12, deep: .4, tall: .5, reach: kind === 'sand' ? 12 : kind === 'swell' ? 21 : 9.5, hurts: kind !== 'splash' }); }
      for (let i = s.waves.length - 1; i >= 0; i--) { s.waves[i].r += s.waves[i].speed * dt; if (s.waves[i].r > s.waves[i].reach) s.waves.splice(i, 1); }
      if (dice() < .03 * busy && s.marks.length < 26) { const key = `m${++keys}`, on = one(s.stools).at; s.marks.push({ key, kind: one(MARKS), at: on.clone(), r: .8 + 2 * dice(), heat: 0 }); life.set(key, .4 + 1.4 * dice()); }
      for (let i = s.marks.length - 1; i >= 0; i--) { const m = s.marks[i]; m.heat = Math.min(1, m.heat + dt / life.get(m.key)); m.turn += dt * 6; if (m.heat >= 1 && dice() < .2) { life.delete(m.key); s.marks.splice(i, 1); } }
      if (dice() < .02) s.plumb.on = !s.plumb.on; s.plumb.at.set(Math.sin(s.time) * 6, w.level + 5, Math.cos(s.time * .7) * 5); s.plumb.y = w.level + (dice() < .02 ? 3.6 : 1.6); s.plumb.over = Math.sin(s.time * 3) > .4;
    } };
}

if (only.includes('soak')) {
  const server = await createServer({ appType: 'custom', logLevel: 'silent', cacheDir: join(tmpdir(), 'king-tide-check'), server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
  try {
    const { KING } = await server.ssrLoadModule('/src/levels/king-tide.ts'), { TideSea, sandHeight } = await server.ssrLoadModule('/src/boss/tideSea.ts'), { TideMarks, TideArcs } = await server.ssrLoadModule('/src/boss/tideMarks.ts'), { TideFx } = await server.ssrLoadModule('/src/boss/tideFx.ts'), { TideMood } = await server.ssrLoadModule('/src/boss/tideMood.ts');
    const parts = [new TideSea(), new TideMarks(), new TideFx()], [sea, , fx] = parts, mood = new TideMood(), fight = makeFight(KING, THREE), { scene } = fight, DT = 1 / 60;
    const meshes = []; for (const p of parts) p.root.traverse(o => { if (o.isMesh) meshes.push(o); }); const geometries = new Set(meshes.map(o => o.geometry)), materials = new Set(meshes.map(o => o.material));
    assert.ok(meshes.length <= 11, `few draws: ${meshes.length}`);
    // (attributes as big as they will ever be, so none is ever made again)
    const arrays = new Map(); for (const g of geometries) for (const [name, at] of Object.entries(g.attributes)) arrays.set(`${g.id} ${name}`, at.array);
    const sound = when => { for (const o of meshes) {
      const n = o.isInstancedMesh ? o.count : o.geometry.instanceCount ?? 0; if (!o.visible) continue;
      for (const [name, at] of Object.entries(o.geometry.attributes)) { assert.equal(at.array, arrays.get(`${o.geometry.id} ${name}`), `${o.name}: ${name} was made again`); if (!at.isInstancedBufferAttribute) continue; assert.ok(n <= at.count, `${o.name}: ${n} of ${at.count}, ${when}`); for (let i = 0; i < n * at.itemSize; i++) if (!Number.isFinite(at.array[i])) assert.fail(`${o.name}: ${name}[${i}] is ${at.array[i]}, ${when}`); }
      if (o.instanceMatrix) for (const v of o.instanceMatrix.array) if (!Number.isFinite(v)) assert.fail(`${o.name}: a place that is none, ${when}`);
      for (const u of Object.values(o.material.uniforms ?? {})) if (typeof u.value === 'number') assert.ok(Number.isFinite(u.value), `${o.name}: a uniform, ${when}`);
    } for (const [name, u] of Object.entries(sea.uniforms)) for (const v of [u.value].flat()) for (const x of typeof v === 'number' ? [v] : ArrayBuffer.isView(v) ? v : v.isVector4 ? v.toArray() : v.isColor ? v.toArray() : []) assert.ok(Number.isFinite(x), `sea ${name}, ${when}`); };
    let steps = 0, spent = 0, worst = 0, jump = 0, comes = 0, busiest = { puffs: 0, bits: 0 }; const before = mood.mood.key.clone(), haze = mood.mood.fog.clone();
    const run = (seconds, how, ending = 0) => { for (let i = 0; i < seconds * 60; i++) {
      fight.step(DT, typeof how === 'function' ? how(i * DT) : how); const t = performance.now(); for (const p of parts) p.update(DT, scene); mood.set(scene.round, ending); mood.update(DT); const alpha = fight.dice(); for (const p of parts) p.present(alpha, scene); const took = performance.now() - t;
      if (steps++ > 600) { spent += took; worst = Math.max(worst, took); } jump = Math.max(jump, Math.abs(mood.mood.key.r - before.r), Math.abs(mood.mood.fog.b - haze.b)); before.copy(mood.mood.key); haze.copy(mood.mood.fog);
      if (steps % 7 === 0) sound(`${scene.time.toFixed(2)} s, round ${scene.round}`); if (scene.water.front !== null) for (const o of sea.fins.all) if (o.shown > .1 && o.bite > .7 && sandHeight(o.x, o.z) === 0) { comes++; assert.ok(o.z < scene.water.front, `a fin in dry sand: ${o.z.toFixed(1)}, and the sea has got to ${scene.water.front.toFixed(1)}`); } busiest.puffs = Math.max(busiest.puffs, fx.puffs.geometry.instanceCount);
    } };
    const start = round => { fight.cut(round); for (const p of parts) p.cut(scene); mood.cut(round, 0); before.copy(mood.mood.key); haze.copy(mood.mood.fog); for (const p of parts) p.present(1, scene); sound(`round ${round} begins`); };
    for (let again = 0; again < 2; again++) {
      start(1); run(50, { to: KING.sea.low }); run(6, t => ({ to: KING.sea.flood, rate: .6, front: t < 3 ? -15 + 10 * t : null }));
      scene.round = 2; run(70, { to: KING.sea.flood }); scene.round = 3; run(4, { to: KING.sea.race, rate: .5 }); scene.water.race = 2.6; run(70, { to: KING.sea.race });
      scene.round = 4; run(60, { to: KING.sea.race }); start(2); run(20, { to: KING.sea.flood, busy: 8 }); start(3); run(20, { to: KING.sea.race, busy: 8 }); start(4); run(4, {});
      scene.water.race = 0; run(9, { to: KING.sea.low, rate: 1.3, busy: .2 }, 1); run(12, { to: KING.sea.low, busy: .2 }, 1);
      const swim = sea.fins.all.filter(o => o.shown > .5), dry = swim.filter(o => o.dry); assert.ok(dry.length >= 6, `most of the fins lie on the sand in the end: ${dry.length} of ${swim.length}`);
      for (const o of dry) assert.ok(o.y > sandHeight(o.x, o.z) && o.y < sandHeight(o.x, o.z) + .7, `a fish on the sand, not in it: ${o.y}`);
    }
    assert.ok(comes > 0, 'fins come in with the tide');
    // Of the sea only that is left out which lies over sand it does not get to, wherever it laps to; and that is a good part of it as long as the bar is dry.
    const water = sea.surface.geometry, corner = new THREE.Vector3(), whole = sea.reach.at(-1).count, sheet = Array.from(water.index.array.slice(0, whole)), name = i => sheet.slice(i, i + 3).join(); let least = whole;
    for (let level = KING.sea.low; level <= KING.sea.race; level += .05) {
      scene.water.level = scene.water.before = level; sea.present(1, scene); const { start, count } = water.drawRange, there = new Set(); for (let i = start; i < start + count; i += 3) there.add(water.index.array.slice(i, i + 3).join()); least = Math.min(least, count);
      for (let i = 0; i < whole; i += 3) if (!there.has(name(i))) for (let k = 0; k < 3; k++) { corner.fromBufferAttribute(water.attributes.position, sheet[i + k]); assert.ok(sandHeight(corner.x, corner.z) > level + .115, `the sea is not drawn at ${corner.x.toFixed(1)}, ${corner.z.toFixed(1)} and stands at ${level.toFixed(2)}`); }
    }
    assert.ok(least < whole * .85, `over the dry bar it is left out: ${least / 3} of ${whole / 3} triangles are drawn`);
    // The light: no colour in it anywhere near what the marks say, and none of it ever jumps.
    const hsl = {}; for (const round of [1, 2, 3, 4]) { mood.cut(round, round > 3 ? 1 : 0); for (const c of ['sky', 'ground', 'key', 'fill', 'fog']) { mood.mood[c].getHSL(hsl, THREE.SRGBColorSpace); const colour = hsl.s * (1 - Math.abs(2 * hsl.l - 1)); assert.ok(colour < .2 || hsl.h > .58 && hsl.h < .85 && colour < .4, `the ${c} of round ${round} speaks: ${JSON.stringify(hsl)}`); } }
    assert.ok(jump < .02, `the light jumps by ${jump}`);
    const mean = spent / (steps - 600); assert.ok(!cost || mean < 1, `a step and its drawing take ${mean.toFixed(3)} ms`);
    for (const o of meshes) assert.ok(geometries.has(o.geometry) && materials.has(o.material), `${o.name} has been given another`); let now = 0; for (const p of parts) p.root.traverse(o => { if (o.isMesh) now++; }); assert.equal(now, meshes.length, 'nothing is added after the start');
    // The same fight twice over is the same picture twice over.
    const twin = () => { const f2 = makeFight(KING, THREE, 31), s2 = [new TideSea(), new TideFx()]; f2.cut(2); for (const p of s2) p.cut(f2.scene); for (let i = 0; i < 1200; i++) { f2.step(DT, { busy: 3 }); for (const p of s2) { p.update(DT, f2.scene); p.present(1, f2.scene); } } const said = JSON.stringify([s2[0].fins.all, [...s2[1].b.at], [...s2[1].p.at]]); for (const p of s2) p.dispose(); return said; };
    assert.equal(twin(), twin(), 'its own dice only');
    let given = 0; const owed = [...geometries, ...materials, sea.map]; for (const o of owed) o.addEventListener('dispose', () => { given++; }); for (const p of parts) p.dispose(); assert.equal(given, owed.length, 'all of it is given back');
    const arcs = new TideArcs(2); for (let i = 0; i < 5; i++) arcs.put(0, 0, 0, 1); arcs.draw(0); assert.equal(arcs.mesh.geometry.instanceCount, 4); arcs.draw(0); assert.equal(arcs.mesh.visible, false); arcs.dispose();
    console.log(`PASS soak: ${steps} steps, ${meshes.length} meshes, ${mean.toFixed(3)} ms a step with its drawing (worst ${worst.toFixed(1)}), at most ${busiest.puffs} puffs`);
  } finally { await server.close(); }
}

if (only.includes('screen')) {
  const own = at ? null : await (await createServer({ logLevel: 'error', cacheDir: join(tmpdir(), 'king-tide-screen'), server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false, watch: null } })).listen(), url = at ?? own.resolvedUrls.local[0];
  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 400 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning' && !/ReadPixels/.test(m.text())) errors.push(m.text().slice(0, 600)); });
    await page.goto(new URL('boss-hud/gauge.png', url).href);
    const said = await page.evaluate(async ([makeFightSource]) => {
      const source = await (await fetch('/src/boss/tideSea.ts')).text(), THREE = await import(source.match(/from "([^"]*three[^"]*)"/)[1]);
      const [{ TideSea }, { TideMarks }, { TideFx }, { TideMood }, { KING }] = await Promise.all(['boss/tideSea', 'boss/tideMarks', 'boss/tideFx', 'boss/tideMood', 'levels/king-tide'].map(f => import(`/src/${f}.ts`)));
      const makeFight = new Function(`return ${makeFightSource}`)(), W = 640, H = 400, canvas = document.createElement('canvas'), renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true }); renderer.setSize(W, H, false); renderer.shadowMap.enabled = true;
      const world = new THREE.Scene(), hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(), fill = new THREE.DirectionalLight(), camera = new THREE.PerspectiveCamera(38, W / H, .3, 900); world.fog = new THREE.Fog(0, 90, 420); world.background = new THREE.Color(); sun.castShadow = true; world.add(hemi, sun, fill);
      const parts = [new TideSea(), new TideMarks(), new TideFx()], [sea, marks, fx] = parts, mood = new TideMood(), fight = makeFight(KING, THREE), { scene } = fight; for (const p of parts) world.add(p.root);
      const wood = new THREE.MeshLambertMaterial({ color: '#a99a84' }), logs = scene.stools.map(s => { const o = new THREE.Mesh(new THREE.CylinderGeometry(s.r, s.r, s.tall, 24).translate(0, -s.tall / 2, 0), wood); world.add(o); return o; });
      const lens = (x, y, z, far = 24) => { const down = 38 * Math.PI / 180; camera.position.set(x, y + Math.sin(down) * far, z + Math.cos(down) * far); camera.lookAt(x, y, z); };
      const draw = () => { const m = mood.mood; hemi.color.copy(m.sky); hemi.groundColor.copy(m.ground); hemi.intensity = m.ambient; sun.color.copy(m.key); sun.intensity = m.keyed; sun.position.copy(m.keyFrom).multiplyScalar(90); fill.color.copy(m.fill); fill.intensity = m.filled; fill.position.copy(m.fillFrom).multiplyScalar(40); world.fog.color.copy(m.fog); world.fog.near = m.near; world.fog.far = m.far; world.background.copy(m.fog);
        for (const p of parts) p.present(1, scene); logs.forEach((o, i) => { o.position.copy(scene.stools[i].at); o.rotation.set(scene.stools[i].tiltX, 0, scene.stools[i].tiltZ); }); renderer.render(world, camera); };
      const step = (n, how) => { for (let i = 0; i < n; i++) { fight.step(1 / 60, how); for (const p of parts) p.update(1 / 60, scene); mood.set(scene.round, 0); mood.update(1 / 60); } }, start = round => { fight.cut(round); for (const p of parts) p.cut(scene); mood.cut(round, 0); lens(0, scene.water.level > 0 ? scene.water.level + 1.6 : 1.6, 0); };
      // As the loading screen does it: everything shown once. After that nothing may be new to the driver.
      start(1); const hidden = []; for (const p of parts) p.root.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } }); renderer.compile(world, camera); renderer.render(world, camera); for (const o of hidden) o.visible = false;
      const first = renderer.info.programs.length; let last = first, most = 0;
      for (const round of [1, 2, 3, 4]) { start(round); for (let i = 0; i < 6; i++) { step(20, { busy: 6 }); draw(); most = Math.max(most, renderer.info.render.calls); last = Math.max(last, renderer.info.programs.length); } }
      // Read off the picture: a mark against what it lies on.
      const flat = document.createElement('canvas'); flat.width = W; flat.height = H; const c = flat.getContext('2d', { willReadFrequently: true }), read = () => { c.drawImage(canvas, 0, 0); return c.getImageData(0, 0, W, H).data; };
      const hue = (r, g, b) => { const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo; if (!d) return [0, 0, hi]; const h = hi === r ? (g - b) / d % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, d / hi, hi]; };
      const speaks = px => { let orange = 0, cyan = 0; for (let i = 0; i < px.length; i += 4) { const [h, s, v] = hue(px[i], px[i + 1], px[i + 2]); if (h > 12 && h < 32 && s > .72 && v > 150) orange++; if (h > 178 && h < 198 && s > .55 && v > 150) cyan++; } return { orange, cyan }; };
      const found = [], quiet = [], surf = [];
      for (const round of [1, 2, 3, 4]) {
        start(round); scene.water.fins = 0; for (const p of parts) p.cut(scene); if (round === 4) mood.cut(4, 1); draw(); const bare = read(), said = speaks(bare); quiet.push({ round, ...said });
        const top = scene.stools[0].at, grounds = { wood: [top.x, top.y, top.z], [round === 1 ? 'sand' : 'water']: [6, (round === 1 ? .05 : scene.water.level + .05), round > 2 ? 3 : 1.4] };
        for (const [ground, at] of Object.entries(grounds)) for (const kind of ['danger', 'aim', 'foam', 'ripples', 'arcs', 'plumb']) {
          scene.marks.length = 0; scene.plumb.on = false; if (kind === 'plumb') { scene.plumb.on = true; scene.plumb.at.set(at[0], at[1] + 5, at[2]); scene.plumb.y = at[1]; scene.plumb.over = false; } else scene.marks.push({ key: 'one', kind, at: new THREE.Vector3(...at), r: 1.6, heat: .4 });
          for (const p of [marks]) { p.cut(scene); for (let i = 0; i < 20; i++) p.update(1 / 60, scene); } draw(); const px = read(); let changed = 0, far = 0; for (let i = 0; i < px.length; i += 4) { const d = Math.hypot(px[i] - bare[i], px[i + 1] - bare[i + 1], px[i + 2] - bare[i + 2]); if (d > 12) changed++; if (d > 70) far++; }
          found.push({ round, ground, kind, far, share: far / Math.max(1, changed) });
        }
        // (foam that lies there and hurts nobody: it is to be seen, and says nothing)
        scene.marks.length = 0; scene.plumb.on = false; scene.marks.push({ key: 'surf', kind: 'foam', at: top.clone(), r: 1.6, heat: 0 }); marks.cut(scene); draw(); surf.push({ round, bare: said, with: speaks(read()) });
        scene.marks.length = 0; marks.cut(scene);
      }
      const held = { ...renderer.info.memory }; for (const p of parts) p.dispose(); for (const o of logs) o.geometry.dispose(); wood.dispose(); const kept = { ...renderer.info.memory }, trouble = renderer.getContext().getError(); renderer.dispose();
      return { first, last, most, found, quiet, surf, held, kept, trouble };
    }, [makeFight.toString()]);
    assert.deepEqual(errors, []); assert.equal(said.trouble, 0); assert.equal(said.last, said.first, `${said.last - said.first} programs were made after the start`);
    assert.equal(said.kept.geometries, 0, `${said.kept.geometries} geometries are left`);
    for (const f of said.found) assert.ok(f.far > (f.kind === 'plumb' ? 40 : f.kind === 'arcs' ? 60 : 90), `${f.kind} on ${f.ground} in the light of round ${f.round} is hard to see: ${JSON.stringify(f)}`);
    for (const q of said.quiet) assert.ok(q.orange < 60 && q.cyan < 60, `something else is orange or cyan: ${JSON.stringify(q)}`);
    for (const f of said.surf) assert.ok(f.with.orange <= f.bare.orange && f.with.cyan <= f.bare.cyan, `surf is orange or cyan: ${JSON.stringify(f)}`);
    const weakest = said.found.reduce((a, b) => a.far < b.far ? a : b); console.log(`PASS screen: ${said.first} programs from the first picture to the last, at most ${said.most} draws with twelve logs and their shadows; the faintest mark is ${weakest.kind} on ${weakest.ground}, round ${weakest.round}: ${weakest.far} px`); console.log(JSON.stringify(said.quiet));
  } finally { await browser.close(); await own?.close(); }
}
