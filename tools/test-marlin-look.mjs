// The look of the Harbour Marlin (src/enemies/leaperVisual.ts, public/enemies/marlin.glb), moved by its own rules
// (src/enemies/leaper.ts) step by step and measured in metres.
//
//   node tools/test-marlin-look.mjs
//
// What is asserted:
//   · THE FILE is small, complete and within the budget, together with all the water it throws about;
//   · THE SPOUT can be seen from the deck long before the marlin is there: in its beat it climbs into the gap where he looks,
//     whether the level has the marlin leap over his head or only to the edge of the deck, for him to land on;
//   · THE LEAP: it stays hidden until its bill comes through and the column falls apart; it is stretched on the way up, its
//     sail stands while he must not touch it, and is folded once he may land; then its back is where the rules let him land,
//     and the air round it is clear;
//   · LANDED ON it is flat under his feet, its eyes pop, it spits; all of it settles at exactly nothing, and it goes in with a
//     big splash;
//   · it never moves the root the rules move, does nothing where no time passes, begins again after a reset, is left as it is
//     while no camera shows it, shares one model and one set of water with its kind, works without its file, lets go of
//     everything, and costs next to nothing;
//   · ITS SOUNDS come in their order, and the warning is as long as its beat.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInThisContext } from 'node:vm';
import { createServer } from 'vite';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const FILE = new URL('../public/enemies/marlin.glb', import.meta.url), STEP = 1 / 60, SEA = -9, DECK = 1, TOP = DECK + 1.2, DEPTH = TOP - SEA;
const harness = await readFile(new URL('./validate-editor-roundtrip.mjs', import.meta.url), 'utf8');
runInThisContext(harness.slice(harness.indexOf('function installHeadlessDom()'), harness.indexOf('\nfunction round(')) + '\ninstallHeadlessDom();');
globalThis.self ??= globalThis;
let loads = 0;
GLTFLoader.prototype.loadAsync = async function (url) {
  if (!/enemies\/marlin\.glb$/.test(url)) throw Object.assign(new Error('no such file'), { response: { url: '' } });
  loads++; const bytes = await readFile(FILE); return this.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
};
const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true, hmr: false, watch: null } });
try {
  const { createLeaperVisual, SPOUT_SHORT } = await server.ssrLoadModule('/src/enemies/leaperVisual.ts');
  const { LEAPER, newLeaper, stepLeaper, bonkLeaper, leaperBox } = await server.ssrLoadModule('/src/enemies/leaper.ts');
  const { sfx, FILES } = await server.ssrLoadModule('/src/audio.ts');
  const { updateEnemySounds, playEnemySound } = await server.ssrLoadModule('/src/enemies/sounds.ts');
  const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a.toFixed(3)}, not ${b.toFixed(3)}`);

  /** One marlin in the middle of a gap, as the level keeps it: the top of its leap 1.2 m over the deck he leaps from. */
  function marlin(url, high = TOP) {
    const visual = createLeaperVisual(url), group = visual.group, scene = new THREE.Scene(); scene.add(group); group.position.set(0, high, 0);
    const e = { kind: 'leaper', axis: 'x', dir: 1, x0: 0, x1: .4, cross: 0, group, visual, state: 'under', stateT: 0, vy: 0, alive: true, fish: newLeaper(high, high - SEA, LEAPER.cycle) };
    const root = new THREE.Matrix4(), frame = {}; let watched = true;
    const show = dt => {
      if (watched) for (const name of ['Marlin', 'Spout']) find(name)?.onBeforeRender(); // (as a picture of it does)
      group.updateMatrix(); root.copy(group.matrix);
      Object.assign(frame, { kind: 'leaper', state: e.state, stateTime: e.stateT, time: 0, speed: 0, verticalVelocity: e.vy, grounded: false, alive: e.alive, flung: !e.alive, overWater: group.position.y - SEA, leapHeight: high - SEA });
      visual.update(dt, frame); group.updateMatrix(); assert.ok(root.equals(group.matrix), 'the root is the rules\' own');
    };
    const step = (n = 1, dt = STEP) => { for (let i = 0; i < n; i++) { if (e.alive) stepLeaper(e, dt); show(dt); } };
    const until = (state, n = 0) => { for (let i = 0; i < 900; i++) { if (e.state === state && Math.round(e.stateT / STEP) >= n) return; step(); } assert.fail(`never ${state} ${n}`); };
    const find = name => { let found; group.traverse(o => { if (o.name === name) found = o; }); return found; };
    return { e, visual, group, scene, show, step, until, find, watch: on => { watched = on; }, get fish() { return find('Marlin'); }, get body() { return find('Enemy_leaper_Aim'); }, get sea() { return find('Marlin water'); }, get column() { return find('Spout'); }, get drops() { return find('Drops'); }, get foam() { return find('Foam'); } };
  }
  const v = new THREE.Vector3(), m = new THREE.Matrix4();
  /** The corners of a surface where they are in the world; of a skinned one only those of some parts. */
  function points(mesh, parts) {
    let scene = mesh; while (scene.parent) scene = scene.parent; scene.updateMatrixWorld(true); mesh.skeleton?.update();
    const place = mesh.geometry.getAttribute('position'), part = mesh.geometry.getAttribute('rigidPart'), out = [];
    for (let i = 0; i < place.count; i++) if (!parts || parts.includes(part.getX(i))) { if (mesh.isSkinnedMesh) mesh.getVertexPosition(i, v); else v.fromBufferAttribute(place, i); out.push(v.applyMatrix4(mesh.matrixWorld).clone()); }
    return out;
  }
  const highest = list => list.reduce((a, p) => Math.max(a, p.y), -Infinity), lowest = list => list.reduce((a, p) => Math.min(a, p.y), Infinity);
  const instances = mesh => { mesh.updateWorldMatrix(true, false); return Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, m); m.premultiply(mesh.matrixWorld); return { at: new THREE.Vector3().setFromMatrixPosition(m), size: m.getMaxScaleOnAxis() }; }); };

  const out = {}, bones = fish => Object.fromEntries(fish.skeleton.bones.map(b => [b.name, b]));
  /** How many square metres of its sail are to be seen, counting both sides. */
  function sail(s) {
    const all = points(s.fish), part = s.fish.geometry.getAttribute('rigidPart'), index = s.fish.geometry.index, a = new THREE.Vector3(), b = new THREE.Vector3(); let area = 0;
    for (let i = 0; i < index.count; i += 3) if (part.getX(index.getX(i)) === 1) { const [p, q, r] = [0, 1, 2].map(k => all[index.getX(i + k)]); area += a.subVectors(q, p).cross(b.subVectors(r, p)).length() / 2; }
    return area;
  }
  /** Which corners of its body belong to its trunk: not to its bill, its jaw or its tail. */
  let trunk = [];
  const findTrunk = fish => { const part = fish.geometry.getAttribute('rigidPart'), hold = fish.geometry.getAttribute('skinIndex'), much = fish.geometry.getAttribute('skinWeight'), names = fish.skeleton.bones.map(b => b.name); trunk = []; for (let i = 0; i < part.count; i++) if (part.getX(i) === 0) { let most = 0; for (let k = 1; k < 4; k++) if (much.getComponent(i, k) > much.getComponent(i, most)) most = k; trunk.push(/^(back|chest|neck)/.test(names[hold.getComponent(i, most)])); } };
  /** How it lies at this moment: the top of its back over its middle, its sail, its length along itself, and how far it is arched (back up). */
  function lies(s) {
    const { fish, group } = s, at = group.position, body = points(fish, [0]).filter((p, i) => trunk[i] && Math.abs(p.x - at.x) < .35), b = bones(fish);
    const line = ['tail', 'back4', 'back3', 'back2', 'back1', 'chest', 'neck', 'head'].map(name => new THREE.Vector3().setFromMatrixPosition(b[name].matrix)); let long = 0; for (let i = 1; i < line.length; i++) long += line[i].distanceTo(line[i - 1]);
    const chord = line[7].clone().sub(line[0]), middle = line[4].clone().sub(line[0]), away = middle.addScaledVector(chord, -middle.dot(chord) / chord.lengthSq()), back = new THREE.Vector3(0, 1, 0).transformDirection(b.back1.matrix);
    return { back: highest(body) - at.y, thick: highest(body) - lowest(body), sail: sail(s), long, arch: away.dot(back) };
  }

  /** How many pieces the column is in: it is cut across at each of its heights, and what is thinner than a hand counts as a gap. */
  function pieces(s) {
    const cuts = new Map(); for (const p of points(s.column, [0])) { const at = Math.round(p.y * 1000); if (!cuts.has(at)) cuts.set(at, []); cuts.get(at).push(p.x); }
    let count = 0, on = false; for (const [, xs] of [...cuts].sort((a, b) => a[0] - b[0])) { const thick = Math.max(...xs) - Math.min(...xs) > .1; if (thick && !on) count++; on = thick; } return count;
  }

  // ---- the file, and what all of it costs ------------------------------------
  const bytes = (await readFile(FILE)).length, s = marlin(); await s.visual.ready; findTrunk(s.fish);
  assert.equal(s.visual.diagnostics.status, 'ready'); assert.ok(bytes < 200_000, `the file has ${bytes} bytes`);
  const meshes = []; s.group.traverse(o => { if (o.isMesh) meshes.push(o); });
  const triangles = meshes.reduce((sum, o) => sum + o.geometry.index.count / 3 * (o.isInstancedMesh ? o.instanceMatrix.count : 1), 0);
  assert.ok(triangles <= 30_000, `with every drop there can be it has ${triangles} triangles`); assert.ok(meshes.length + 1 <= 8, 'eight draw calls, its shadow included');
  assert.equal(s.visual.diagnostics.meshes, meshes.length);
  // (main.ts gives every lit surface both, and asks userData first)
  assert.ok(s.fish.castShadow && s.fish.userData.castShadow !== false, 'it throws a shadow'); for (const water of [s.column, s.drops, s.foam]) assert.equal(water.userData.receiveShadow, false, 'white water has no shadows on it'); for (const water of [s.drops, s.foam]) assert.equal(water.userData.castShadow, false);
  for (const mesh of meshes) for (const [name, a] of Object.entries(mesh.geometry.attributes)) assert.ok(a.array.every(Number.isFinite), `${mesh.name}: ${name}`);
  { const places = points(s.fish), size = new THREE.Box3().setFromPoints(places).getSize(new THREE.Vector3()); assert.ok(size.z > LEAPER.length && size.z < 3.2 && size.y > 1.2, `it is ${size.z.toFixed(2)} m from the tip of its bill to its tail`); }

  // ---- one round ---------------------------------------------------------------
  s.show(0); assert.ok(!s.body.visible && !s.sea.visible, 'nothing is seen of it before its time'); s.until('leap'); s.until('spout');
  let highWater = 0, seen = -1; const wander = [], marks = {};
  for (let n = 0; n < 28; n++) {
    assert.equal(s.e.state, 'spout'); assert.ok(!s.body.visible, 'the fish is still under water');
    if (n) { assert.ok(s.sea.visible); const water = points(s.column, [0]), top = highest(water) - SEA, foam = Math.max(...instances(s.foam).map(f => f.at.y + f.size)) - SEA; highWater = Math.max(highWater, top); marks[n] = top;
      assert.ok(foam > top - .1 && foam < DEPTH - 1, 'foam boils on its head, under the top of the leap');
      if (n > 12) { const ring = water.filter(p => Math.abs(p.y - SEA - 6) < .15), left = Math.min(...ring.map(p => p.x)), right = Math.max(...ring.map(p => p.x)); assert.ok(right - left > .8 && right - left < 1.8, `the column is ${(right - left).toFixed(2)} m thick`); wander.push((left + right) / 2); } }
    s.step();
  }
  // (the side view's picture ends about 4.2 m over the sea)
  assert.ok(marks[7] > 4.2, 'it comes into the picture within a quarter of its beat'); assert.ok(marks[14] > highWater * .8, 'and has climbed most of the way in half of it');
  near(highWater, DEPTH - SPOUT_SHORT, .3, 'it climbs up to the deck'); assert.ok(Math.max(...wander) - Math.min(...wander) > .15, 'it wobbles');
  assert.ok(marks[27] < highWater - .2, 'and it holds its breath before the leap');
  const heads = [1.2, -.3].map(over => { const x = marlin(undefined, DECK + over); let head = -Infinity; x.until('spout', 1); while (x.e.state === 'spout') { head = Math.max(head, ...instances(x.foam).map(f => f.at.y + f.size)); x.step(); } x.visual.dispose(); return head - DECK; });
  for (const head of heads) assert.ok(head > -1.75 && head < .6, `its head stands in the gap where he looks (${head.toFixed(2)} m over the deck)`);

  const round = [];
  for (let n = 0; s.e.state === 'leap'; n++) {
    if (s.body.visible && seen < 0) { seen = n; const bill = highest(points(s.fish, [0])); near(bill, highest(points(s.column, [0])), .9, 'its bill comes through first'); assert.ok(s.drops.count > 4); }
    if (seen >= 0) { const look = lies(s); look.box = leaperBox(s.e, v).y / 2; look.drops = instances(s.drops).filter(d => d.size > .03 && d.at.distanceTo(s.group.position) < 1.6).length; look.all = s.drops.count + s.foam.count; look.pieces = pieces(s); round[n] = look; }
    s.step();
  }
  assert.ok(seen >= 13 && seen <= 18, `it bursts through ${seen} steps after it leapt`); assert.ok(Math.max(...round.slice(seen, seen + 4).filter(Boolean).map(r => r.all)) > 24, 'and the head of the column flies apart'); assert.equal(round[seen].pieces, 1); assert.ok(Math.max(...round.slice(22, 32).map(r => r.pieces)) >= 3, 'what is left of it comes down in lumps');
  assert.ok(round[seen].long > 1.2 * round[30].long, `stretched like an arrow on the way up (${round[seen].long.toFixed(2)} and ${round[30].long.toFixed(2)} m)`);
  const whole = Math.max(...round.filter(Boolean).map(r => r.sail)); for (let n = 20; n <= 25; n++) assert.ok(round[n].sail > .5 * whole, `its sail stands at step ${n} (${(round[n].sail / whole).toFixed(2)} of it)`);
  assert.ok(Math.min(...round.slice(20, 28).map(r => r.arch)) < -.1, 'it bends backwards while it shows itself');
  for (let n = 33; n <= 46; n++) { assert.ok(round[n].sail < .3 * whole, `its sail is folded at step ${n} (${(round[n].sail / whole).toFixed(2)} of it)`); assert.ok(round[n].arch > .2, `its back is up at step ${n}`); assert.ok(round[n].drops <= 3, 'nothing flies about where he is to land'); }
  for (let n = 28; n <= 46; n++) near(round[n].back, round[n].box, .25, `he lands on its back at step ${n}`);
  assert.equal(s.e.state, 'under'); assert.ok(s.body.visible && s.drops.count > 3 && s.drops.count < 14, 'it goes in with hardly a splash');
  s.step(8); assert.ok(!s.body.visible, 'and is gone');

  // ---- landed on ---------------------------------------------------------------
  s.until('leap', 36); const before = lies(s), feet = s.group.position.y + leaperBox(s.e, v).y / 2, eye = () => bones(s.fish).eyeLeft.matrix.getMaxScaleOnAxis(); near(eye(), 1, .01, 'its eyes are their own size');
  bonkLeaper(s.e); s.show(0); s.step(); near(s.group.position.y + lies(s).back, feet, .3, 'it is under his feet'); s.step(); const flat = lies(s);
  assert.ok(flat.thick < .6 * before.thick, `he stamps it flat (${before.thick.toFixed(2)} to ${flat.thick.toFixed(2)} m)`); assert.ok(eye() > 1.4, 'its eyes pop');
  s.step(3); { const nose = bones(s.fish).billTip.matrix, at = new THREE.Vector3().setFromMatrixPosition(nose).applyMatrix4(s.body.matrixWorld), ahead = Math.sign(at.x - s.group.position.x); assert.ok(instances(s.drops).filter(d => (d.at.x - s.group.position.x) * ahead > 1 && d.at.y > s.group.position.y + .4).length >= 8, 'he stamps the water out of its mouth'); }
  let still = 0; for (let n = 5; s.e.state === 'bonk'; n++) { const size = new THREE.Vector3().setFromMatrixScale(bones(s.fish).chest.matrix); if (n > 23) { still++; near(size.x + size.y + size.z, 3, 1e-9, 'its squash comes to an end, at nothing'); } s.step(); }
  assert.ok(still > 0); assert.ok(s.body.visible && s.drops.count + s.foam.count > 30, `it goes in like a stone (${s.drops.count + s.foam.count} drops)`);
  let plume = 0; for (let n = 0; n < 16; n++) { s.step(); plume = Math.max(plume, highest(points(s.column, [0])) - SEA); } assert.ok(plume > 5, `with a splash he can see from up there (${plume.toFixed(1)} m)`);
  s.step(110); assert.ok(s.e.state === 'under' && !s.sea.visible && !s.body.visible, 'then the sea is calm for a round');

  // ---- spun away ---------------------------------------------------------------
  s.until('leap', 26); s.e.alive = false; const way = []; for (let n = 0; n < 40; n++) { s.group.position.x += .7; s.group.rotation.x += .15; s.show(STEP); way.push(points(s.fish, [0]).every(p => Number.isFinite(p.x + p.y + p.z))); }
  assert.ok(s.body.visible && way.every(Boolean) && eye() > 1.3, 'it spins away, all eyes'); s.e.alive = true; s.group.rotation.set(0, 0, 0);

  // ---- time, and beginning again --------------------------------------------------
  const pose = s => [...s.fish.skeleton.bones.flatMap(b => b.matrix.elements), ...s.body.matrix.elements, ...s.column.geometry.getAttribute('position').array, ...Array.from(s.drops.instanceMatrix.array).slice(0, s.drops.count * 16)];
  const replay = () => { s.visual.reset(); assert.ok(!s.body.visible && !s.sea.visible, 'a new attempt begins with a calm sea'); Object.assign(s.e, { state: 'under', stateT: 0, vy: 0, dir: 1, fish: newLeaper(TOP, DEPTH, LEAPER.cycle) }); s.until('leap', 21); s.group.updateMatrixWorld(true); return pose(s); };
  const first = replay(); assert.deepEqual(replay(), first, 'the same steps, the same picture'); s.show(0); s.show(0); assert.deepEqual(pose(s), first, 'no time, no motion');
  { const slow = marlin(); await slow.visual.ready; slow.until('leap', 0); for (let n = 0; n < 11; n++) slow.step(1, 1 / 30); const quick = marlin(); await quick.visual.ready; quick.until('leap', 0); quick.step(22);
    const a = bones(slow.fish), b = bones(quick.fish); for (const name in a) near(new THREE.Vector3().setFromMatrixPosition(a[name].matrix).distanceTo(new THREE.Vector3().setFromMatrixPosition(b[name].matrix)), 0, .06, `30 steps a second look like 60 (${name})`); slow.visual.dispose(); quick.visual.dispose(); }

  // ---- out of sight ----------------------------------------------------------------
  { const seen = marlin(), lost = marlin(); await seen.visual.ready; await lost.visual.ready; const shapes = () => lost.column.geometry.getAttribute('position').version; for (const x of [seen, lost]) x.until('spout', 2);
    lost.watch(false); const before = shapes(); for (const x of [seen, lost]) x.step(68); assert.equal(lost.e.state, 'leap'); assert.ok(shapes() - before < 30, `a marlin no camera shows is left as it is (${shapes() - before} shapes in 68 steps)`);
    lost.watch(true); for (const x of [seen, lost]) x.step(); assert.deepEqual(pose(lost), pose(seen), 'and is at once as it should be when it is seen again'); seen.visual.dispose(); lost.visual.dispose(); }

  // ---- what it costs -------------------------------------------------------------
  s.until('spout'); { const steps = 40 * 112, frame = { kind: 'leaper', state: '', stateTime: 0, time: 0, speed: 0, verticalVelocity: 0, grounded: false, alive: true, flung: false, overWater: 0, leapHeight: DEPTH }, { column } = s, before = process.cpuUsage();
    for (let n = 0; n < steps; n++) { column.onBeforeRender(); stepLeaper(s.e, STEP); frame.state = s.e.state; frame.stateTime = s.e.stateT; frame.verticalVelocity = s.e.vy; frame.overWater = s.group.position.y - SEA; s.visual.update(STEP, frame); }
    const used = process.cpuUsage(before); out.ms = (used.user + used.system) / 1000 / steps; assert.ok(out.ms < .5, `${out.ms.toFixed(3)} ms a step`); }

  // ---- its kind, its file, its end ---------------------------------------------------
  const other = marlin(); await other.visual.ready; assert.equal(loads, 1, 'one file for all of them'); assert.equal(other.fish.geometry, s.fish.geometry); assert.equal(other.drops.geometry, s.drops.geometry); assert.equal(other.column.material, s.column.material); assert.notEqual(other.fish.skeleton, s.fish.skeleton);
  const gone = []; for (const [what, thing] of Object.entries({ model: s.fish.geometry, paint: s.fish.material, drop: s.drops.geometry, foam: s.foam.geometry, water: s.column.material, own: s.column.geometry })) thing.addEventListener('dispose', () => gone.push(what));
  s.visual.dispose(); s.visual.dispose(); assert.equal(s.group.parent, null); assert.equal(s.visual.diagnostics.status, 'disposed'); s.visual.update(STEP, {}); assert.deepEqual(gone, ['own'], 'one leaves, the other keeps what they share');
  other.step(5); other.visual.dispose(); await new Promise(done => setTimeout(done)); assert.deepEqual(gone.sort(), ['drop', 'foam', 'model', 'own', 'paint', 'water'], 'the last one takes it all along');
  { const lost = marlin('enemies/nowhere.glb'); await lost.visual.ready; assert.equal(lost.visual.diagnostics.status, 'error'); assert.match(lost.visual.diagnostics.error, /no such file/); lost.until('spout', 20); assert.ok(lost.sea.visible, 'without its file it still warns'); lost.until('leap', 40); lost.until('under', 4); lost.visual.reset(); lost.visual.dispose(); }
  { const early = marlin(); early.visual.dispose(); await early.visual.ready; assert.equal(early.visual.diagnostics.status, 'disposed'); assert.equal(early.fish, undefined, 'one that is gone before its file is there stays gone'); }

  // ---- its sounds ----------------------------------------------------------------
  { const heard = [], real = { play: sfx.play, plop: sfx.waterPlop }; let step = 0; sfx.play = (name, volume, rate = 1) => { heard.push([step, name, volume, rate]); }; sfx.waterPlop = () => { heard.push([step, 'waterPlop', 1, 1]); };
    const x = marlin(), ear = { x: -4, y: 1, z: 0 }; await x.visual.ready; x.until('under', 3); updateEnemySounds(x.e, STEP, 0, ear); x.until('spout');
    const run = () => { heard.length = 0; const states = []; for (step = 0; step < 112; step++) { updateEnemySounds(x.e, STEP, 0, ear); states.push(x.e.state); x.step(); } return states; };
    const states = run(), at = name => heard.find(h => h[1] === name)?.[0] ?? -1, seconds = async name => { const w = await readFile(new URL('../public/sfx/' + FILES[name], import.meta.url)); return w.readUInt32LE(w.indexOf('data') + 4) / w.readUInt32LE(28); };
    const warning = heard.filter(h => h[0] === states.indexOf('spout')), burst = heard.filter(h => h[0] > states.indexOf('leap') && h[0] < states.indexOf('under'));
    assert.ok(warning.length > 0 && warning.every(h => h[2] > .1), 'its spout is heard up on the deck'); for (const [, name, , rate] of warning) near(await seconds(name) / rate / STEP, 28, 3, `${name} swells for one beat`);
    assert.ok(heard.some(h => h[0] === states.indexOf('leap')), 'a swish'); assert.ok(burst.length > 0 && burst.every(h => Math.abs(h[0] - states.indexOf('leap') - seen) <= 1), 'a burst when it comes through'); assert.equal(at('waterPlop'), states.indexOf('under'), 'and a plop');
    for (const [, name] of heard) assert.ok(name === 'waterPlop' || FILES[name], `${name} is one of the game's sounds`);
    heard.length = 0; x.until('leap', 34); playEnemySound(x.e, 'recover', ear); assert.ok(heard.length > 0, 'and it squeaks when he lands on it'); Object.assign(sfx, { play: real.play, waterPlop: real.plop }); x.visual.dispose(); }

  console.log(`Marlin look: ${(bytes / 1024).toFixed(0)} KB, ${triangles} triangles in ${meshes.length} meshes with every drop, ${out.ms.toFixed(3)} ms a step, spout ${highWater.toFixed(1)} m of ${DEPTH.toFixed(1)} (its head ${heads.map(h => h.toFixed(1)).join(' and ')} m over the deck), bursts at step ${seen}, back ${Math.max(...round.slice(28, 47).map(r => Math.abs(r.back - r.box))).toFixed(2)} m from where he lands, plume ${plume.toFixed(1)} m: all as it should be.`);
} finally { await server.close(); }
