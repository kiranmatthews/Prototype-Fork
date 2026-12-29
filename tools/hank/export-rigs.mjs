// Hank and his things, as files for whoever models them.
//
//   node tools/hank/export-rigs.mjs [folder] [module ...]
//
// For every rig of the fight a <id>.glb: its bones as they are bound, its sockets as empty nodes (`socket:<name>`, +Y the way things
// go in, +Z their front), and the grey box, `Proxy <id>`, every vertex of it on the bones it goes with. What shines on it has a
// material of its own, `Lamp`, and what goes hot has `Hot`; what the fight takes off it by itself is a mesh of its own. Hank, his
// kite and the crow have their acts with them, as clips: the fight is played here, by a rider out of tools/hank/pilot.mjs, and what
// their bones do in it is written down. And one rigs.json with what the files cannot say: which end of a bone is which and how far
// the fight takes it, what each socket is for, how many triangles there may be, and what the thing is.
//
// A modelled skin goes back in the same way: skinned meshes on bones of the same names, bound at rest as they are here, in any order
// (SkinRig.dress looks it over before it puts it on; src/boss/hankWardrobe.ts is where it is named). A bone with _vol in its name is squashed and stretched and pressed flat by the
// fight, and carries what is stuffing; all the others are only ever turned, and moved to make a limb longer.
//
// It takes any module that exports RigPlans. Everything that module exports is then made once, on a stage with nobody on it, and
// whatever rigs are drawn in the doing are the ones that are written. A plan that nobody draws is written out as bones alone.
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { pilot } from './pilot.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
/** Where the fight's rigs are. One that is not there yet is passed over. */
export const MODULES = ['src/boss/hankRig.ts', 'src/boss/hankProps.ts', 'src/boss/hankKite.ts', 'src/boss/hankCrows.ts', 'src/boss/hankThrows.ts', 'src/boss/hankRelics.ts'];
/** And what else it takes to play the fight. (He is not heard in it, so he moves his mouth for what he feels and not for what he says.) */
const FIGHT = ['src/boss/hankFight.ts', 'src/kiteRoute.ts', 'src/boss/hankActor.ts', 'src/boss/hankFace.ts', 'src/boss/hankPoses.ts'];

/** The rider's own picture cannot be had without a page, and nothing here asks it anything: there is an empty one in its place. */
const NO_PAGE = { name: 'no page', setup(b) { b.onResolve({ filter: /\/kiteStage$/ }, () => ({ path: 'nobody', namespace: 'none' })); b.onLoad({ filter: /./, namespace: 'none' }, () => ({ contents: 'module.exports = {};', loader: 'js' })); } };

/** The rig modules, and what the fight is played with, as plain Node has them. */
export async function load(modules = MODULES) {
  // (the exporter reads its own blobs back with a thing only browsers have)
  globalThis.FileReader ??= class { readAsArrayBuffer(blob) { void blob.arrayBuffer().then(result => { this.result = result; this.onloadend?.(); }); } readAsDataURL(blob) { void blob.arrayBuffer().then(result => { this.result = `data:${blob.type};base64,${Buffer.from(result).toString('base64')}`; this.onloadend?.(); }); } };
  const files = modules.map(file => resolve(ROOT, file)).filter(file => existsSync(file));
  const contents = [...files.map((file, i) => `export * as M${i} from ${JSON.stringify(file)};`), ...FIGHT.map((file, i) => `export * as F${i} from ${JSON.stringify(join(ROOT, file))};`), `export { SkinRig, restFrame } from ${JSON.stringify(join(ROOT, 'src/boss/skinRig.ts'))};`, `export { WARDROBE } from ${JSON.stringify(join(ROOT, 'src/boss/hankWardrobe.ts'))};`, `export * as THREE from 'three';`,
    `export { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';`, `export { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';`, `export { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';`].join('\n');
  const out = await build({ stdin: { contents, resolveDir: ROOT, loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node', target: 'es2022', logLevel: 'error', define: { 'import.meta.env': '{}' }, plugins: [NO_PAGE], loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.svg': 'dataurl', '.glb': 'dataurl', '.css': 'empty' } });
  const lib = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`), modulesOf = files.map((file, i) => ({ file: relative(ROOT, file), exports: lib[`M${i}`] }));
  return { ...lib, modules: modulesOf, fight: Object.assign({}, ...modulesOf.map(m => m.exports), ...FIGHT.map((_, i) => lib[`F${i}`])) };
}

const isPlan = v => !!v && typeof v === 'object' && typeof v.id === 'string' && Array.isArray(v.joints) && !!v.sockets && typeof v.budget === 'number';
/** A stage with nobody on it. */
const bareStage = THREE => { const v = () => new THREE.Vector3(), spray = { burst() {}, clear() {}, update() {}, present() {} }; return { carriage: new THREE.Group(), field: new THREE.Group(), z: 0, drawnZ: 0, pace: 0, rider: { x: 0, y: 0, flying: false, ground: true, alive: true }, pole: v(), mouth: 0, lens: v(), aspect: 1.78, straw: spray, dust: spray }; };

/** Every plan in those modules, and a fresh rig of it, at rest. */
export function rigsOf(lib) {
  const { THREE, SkinRig } = lib, found = [], drawn = [], grey = SkinRig.prototype.grey, stage = bareStage(THREE);
  SkinRig.prototype.grey = function (...told) { drawn.push(this); return grey.apply(this, told); };
  try {
    const hank = lib.modules.map(m => m.exports.HankRig).find(Boolean), actor = { stage, rig: hank ? new hank() : null };
    for (const { file, exports } of lib.modules) {
      const plans = Object.values(exports).filter(isPlan); if (!plans.length) continue;
      drawn.length = 0;
      // (what will not be made like this is not a rig, and says so)
      for (const make of Object.values(exports)) if (typeof make === 'function') { const told = make.length ? [stage, actor] : []; try { if (/^class\b/.test(Function.prototype.toString.call(make))) new make(...told); else if (!make.length) make(); } catch { /* not one of these */ } }
      for (const plan of plans) {
        const rig = drawn.find(one => one.plan.id === plan.id) ?? new SkinRig(plan);
        rig.toRest(); rig.root.position.set(0, 0, 0); rig.root.quaternion.identity(); rig.root.scale.set(1, 1, 1); rig.root.removeFromParent(); rig.root.updateMatrixWorld(true); found.push({ file, plan, rig, name: plan.id.replace(/[^\w-]+/g, '-') });
      }
    }
  } finally { SkinRig.prototype.grey = grey; }
  const names = new Set(); for (const { name } of found) { if (names.has(name)) throw new Error(`two rigs called ${name}`); names.add(name); }
  return found;
}

// ----------------------------------------------------------------------- the grey box, as it is written --

/** What of a crow goes hot, by its colour: its horn, and the white of its eyes. (Where the grey box says so itself, it is asked.) */
const HOT = [0xd9a441, 0xb98a35, 0xf1ecd9];
/** Lamps of more colours than this are one and the same (they shine by the lump: a material has one light in it). */
const LAMPS = 3;

/** The grey box as so many meshes: the whole of it, but for what comes off by itself. Each has a material for its paint, one for what is a lamp on it, and one for what goes hot. */
function meshesOf(rig, { THREE, mergeVertices }) {
  const { geometry: g, material: paint } = rig.proxy, count = g.index?.count ?? g.getAttribute('position').count, corner = i => g.index ? g.index.getX(i) : i, colour = g.getAttribute('color'), heat = g.getAttribute('heat'), horn = rig.plan.id === 'crow' ? HOT.map(hex => new THREE.Color(hex)) : [];
  const meshes = [{ name: `Proxy ${rig.plan.id}`, corners: [] }, ...(rig.pieces?.() ?? []).map(({ name, from, count: n }) => ({ name, corners: [], from, to: from + n }))];
  for (let i = 0; i < count; i += 3) (meshes.find(m => i >= m.from && i < m.to) ?? meshes[0]).corners.push(corner(i), corner(i + 1), corner(i + 2));
  // What is light and no paint is told by its colour being over 1: what is over 2 of it is the colour of the light.
  const lamps = [], lampOf = at => {
    const c = [0, 1, 2].map(k => at.reduce((sum, i) => sum + colour.getComponent(i, k) - 2, 0) / 3), off = l => Math.hypot(...l.sum.map((s, k) => s / l.n - c[k]));
    let l = lamps.length ? lamps.reduce((a, b) => off(a) <= off(b) ? a : b) : null; if (!l || off(l) > .15 && lamps.length < LAMPS) lamps.push(l = { sum: [0, 0, 0], n: 0 }); c.forEach((v, k) => { l.sum[k] += v; }); l.n++; return lamps.indexOf(l);
  };
  const kindOf = at => at.every(i => colour.getX(i) > 1.5) ? 2 + lampOf(at) : (heat ? at.every(i => heat.getX(i) > .4) : horn.some(c => at.every(i => Math.abs(colour.getX(i) - c.r) + Math.abs(colour.getY(i) - c.g) + Math.abs(colour.getZ(i) - c.b) < .01))) ? 1 : 0;
  for (const m of meshes) { m.kinds = []; for (let i = 0; i < m.corners.length; i += 3) { const at = m.corners.slice(i, i + 3); (m.kinds[kindOf(at)] ??= []).push(...at); } }
  const side = paint.side, flat = (name, more = {}) => new THREE.MeshStandardMaterial({ name, vertexColors: true, roughness: 1, metalness: 0, side, ...more });
  const lit = lamps.map(({ sum, n }) => new THREE.Color(...sum.map(s => Math.min(1, Math.max(0, s / n))))), paints = [flat('Grey box'), flat('Hot'), ...lit.map((light, i) => new THREE.MeshStandardMaterial({ name: i ? `Lamp ${i + 1}` : 'Lamp', color: 0, emissive: light, roughness: 1, metalness: 0, side }))];
  // Corners that are the same are written once, and what is a small number is written as one.
  const written = meshes.filter(m => m.corners.length).map(m => {
    const kinds = Object.entries(m.kinds).map(([k, at]) => ({ paint: paints[k], at })), all = kinds.flatMap(k => k.at), part = new THREE.BufferGeometry();
    const take = (name, Type, top) => { const from = g.getAttribute(name), size = from.itemSize, to = new Type(all.length * size); all.forEach((i, n) => { for (let k = 0; k < size; k++) { const v = from.getComponent(i, k); to[n * size + k] = top ? Math.round(Math.min(1, Math.max(0, v)) * top) : v; } }); part.setAttribute(name, new THREE.BufferAttribute(to, size, top > 0)); };
    take('position', Float32Array); take('normal', Float32Array); take('color', Uint16Array, 65535); take('skinIndex', rig.bones.length < 256 ? Uint8Array : Uint16Array); take('skinWeight', Uint8Array, 255); evened(part.getAttribute('skinWeight'));
    const geometry = mergeVertices(part, 1e-5); part.dispose(); let from = 0; if (kinds.length > 1) for (const [i, { at }] of kinds.entries()) { geometry.addGroup(from, at.length, i); from += at.length; }
    const mesh = new THREE.SkinnedMesh(geometry, kinds.length > 1 ? kinds.map(k => k.paint) : kinds[0].paint); mesh.name = m.name; return mesh;
  });
  return { written, paints };
}
/** Rounded, a corner's weights are still to come to the whole of it: the largest makes up for the others. */
function evened(weight) { for (let i = 0; i < weight.count; i++) { const at = i * 4, w = weight.array.subarray(at, at + 4), most = w.indexOf(Math.max(...w)); w[most] += 255 - (w[0] + w[1] + w[2] + w[3]); } }

/** The file of one of them, with what clips there are of it. */
export async function glbOf({ rig }, lib, clips = []) {
  const { THREE, GLTFExporter } = lib, skin = rig.proxy, made = skin ? meshesOf(rig, lib) : { written: [], paints: [] }; skin?.removeFromParent();
  for (const mesh of made.written) { rig.root.add(mesh); mesh.bind(rig.skeleton, new THREE.Matrix4()); }
  try { return Buffer.from(await new GLTFExporter().parseAsync(rig.root, { binary: true, onlyVisible: false, animations: clips })); }
  finally { for (const mesh of made.written) { mesh.removeFromParent(); mesh.geometry.dispose(); } for (const paint of made.paints) paint.dispose(); if (skin) rig.root.add(skin); }
}

// ------------------------------------------------------------------------- the fight, played and written down --

const STEP = 1 / 60, EVERY = 3, DEG = 180 / Math.PI;
/** What is written down of whom, and for how long at the most (s): what is done over and over is soon seen. Hank by his acts, his kite by the same, and the crows by what each of them is about. */
const LONGEST = 5, ENOUGH = { ride: 6, kite: 6, pole: 5.5 };
/** What his kite does is much the same whatever he is about: these are enough of it. */
const HAULED = ['ride', 'draw', 'reap', 'struck', 'tyre', 'cut'];
/** Every act there is to be seen of Hank's. It is flown until they have all been. */
export const ACTS = ['ride', 'post', 'notice', 'draw', 'reap', 'wind', 'wound', 'free', 'struck full', 'struck empty', 'whirl', 'sling', 'serve', 'return', 'swipe', 'capped', 'conduct', 'tyre', 'boing', 'cut', 'kite', 'lash', 'thrown', 'pole', 'cheer'];
/** Who flies it, from which stop, for how long, and what of it is to be seen: one who is good, for how it goes; one who does nothing, to be crowed over; and then whoever misses. */
const FLOWN = [['good', 5, 1, 200], ['idle', 5, 1, 24], ['novice', 5, 1, 200], ['poor', 5, 1, 200], ['poor', 9, 3, 120], ['novice', 11, 3, 120], ['poor', 13, 1, 200], ['poor', 17, 3, 120]];

/** A rider on the game's own swing and on a flat road, with the fight going on about him and nothing of the game. */
function* flown(lib, stage, parts, fight, fly, seconds) {
  const { KiteSwing, POLE_X = 0 } = lib.fight, swing = new KiteSwing(), r = fight.rider; let x = 0, y = 0, z = 0, vy = 0, vx = 0, pace = 18, air = false, charge = 0, held = false, again = true, far = 0;
  const { stop } = fight, begin = () => { x = y = z = vy = vx = 0; pace = 18; air = false; swing.reset(); stage.z = stage.drawnZ = stage.pace = 0; far = fight.poleZ; stage.pole.set(POLE_X, 0, -far); Object.assign(stage.rider, { x: 0, y: 0, flying: false, ground: true, alive: true }); for (const part of parts) part.reset(fight); };
  for (let t = 0; t < seconds && !(fight.over && fight.act === 'pole' && fight.actT > 7); t += STEP) {
    if (again) { begin(); again = false; }
    const { stick, jump, spin } = fly(fight, t);
    if (r.alive) {
      if (fight.gone) { swing.reset(); vy -= 24 * STEP; y = Math.max(0, y + vy * STEP); if (!y) pace = Math.max(0, pace - 17 * STEP); }
      else if (fight.flight) { if (!swing.active) swing.begin(x, y, vx, air ? vy : 0, fight.flight); swing.step(STEP, stick, jump, fight.flight, 1e9, 0); x = swing.x; y = swing.rise; vx = swing.vx; vy = swing.vy; air = true; charge = 0; }
      else {
        if (swing.active) { swing.reset(); vx = 0; } vx += (stick * (air ? 4.5 : 9) - vx) * 16 * STEP; x = Math.max(-7, Math.min(7, x + vx * STEP));
        if (jump) charge = Math.min(1, charge + STEP / .4); else { if (held && !air) { vy = 6.5 + 4.5 * charge; air = true; } charge = 0; } if (air) { vy -= (vy > 0 ? 16 : 24) * STEP; y += vy * STEP; if (y <= 0 && vy < 0) { y = vy = 0; air = false; } }
      }
      held = jump; z -= pace * STEP;
      for (const o of fight.orders.splice(0)) {
        if (o.do === 'push' && swing.active) swing.spin += o.spin; else if (o.do === 'kick' && swing.active) { swing.bump(o.side, swing.x); swing.spin = o.side * Math.max(o.spin, Math.abs(swing.spin)); } else if (o.do === 'launch') { vy = Math.max(vy, o.speed); air = true; } else if (o.do === 'kill') r.alive = false;
      }
      Object.assign(r, { flying: swing.active, angle: swing.angle, spin: swing.spin, lift: swing.lift, slipping: swing.slipping, stick, x, y, climb: vy, pace, onGround: !air && !swing.active, spinning: spin, started: true });
    }
    Object.assign(stage, { z, drawnZ: z, pace: r.alive ? pace : 0 }); Object.assign(stage.rider, { x, y, flying: r.flying, ground: r.onGround, alive: r.alive }); stage.lens.set(x * .16, 7, z + 14.5); stage.carriage.position.z = z;
    fight.step(STEP); fight.hitStop = 0; fight.bankDue = false; if (fight.thrown <= STEP * 1.5) stage.pole.z = z - fight.poleZ; else if (fight.thrown > 90) { far += (fight.poleZ - far) * .01; stage.pole.z = z - far; }
    for (const part of parts) part.step(STEP, fight, fight.notes); fight.notes.length = 0; stage.carriage.updateMatrixWorld(true); yield t;
    if (!r.alive && fight.deadT > 2.2) { fight.reset(false); if (fight.stop !== stop && !fight.stop) return; again = true; }
  }
}

/** The fight, played until all of it has been seen: a clip of everything that Hank, his kite and the crows do in it, and how far every bone of every rig was taken. (`watch` is shown it at every step.) */
export function playFight(lib, { runs = FLOWN, acts = ACTS, watch = () => {} } = {}) {
  const { THREE, SkinRig } = lib, { HankFight, HankActor, HankKite, HankCrows, HankThrows } = lib.fight, stage = bareStage(THREE), actor = new HankActor(stage), parts = [actor, new HankKite(stage, actor), new HankCrows(stage, actor), new HankThrows(stage, actor)], fight = new HankFight();
  const rigs = []; for (const root of [stage.carriage, stage.field]) root.traverse(o => { const rig = SkinRig.of(o); if (rig) rigs.push(rig); }); const kite = rigs.find(rig => rig.plan.id === 'hank kite'), birds = parts[2].birds ?? [];
  const seen = o => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; }, takes = new Map([['hank', new Map()], ['hank kite', new Map()], ['crow', new Map()]]), reach = new Map(), open = new Map();
  /** One more frame of what somebody is about; or it is something else by now, and what there is of the last is kept, if it is the most of it so far. */
  const film = (who, whose, rig, name, since) => {
    let take = open.get(who); if (take && (take.name !== name || since < take.since || !name)) { const kept = takes.get(whose), best = kept.get(take.name); if (take.frames.length > 3 && !(best && best.frames.length >= take.frames.length)) kept.set(take.name, take); open.delete(who); take = null; }
    if (!name) return; if (!take) open.set(who, take = { name, since, rig, frames: [] }); take.since = since; if (take.frames.length * EVERY * STEP < (ENOUGH[name] ?? LONGEST)) take.frames.push(rig.bones.map(bone => [...bone.position.toArray(), ...bone.quaternion.toArray(), ...bone.scale.toArray()]));
  };
  const known = new Map();
  for (const [hand, seed, stop, seconds] of runs) {
    if (acts.every(act => takes.get('hank').has(act)) && takes.get('hank').size) break;
    fight.reset(true); if (stop > 1) fight.debugRound(stop); let step = 0; const fly = hand === 'idle' ? () => ({ stick: 0, jump: false, spin: false }) : pilot(hand, seed);
    for (const t of flown(lib, stage, parts, fight, fly, seconds)) {
      watch(fight, actor); if (step++ % EVERY) continue; const { act, lost } = fight, full = lost <= 2 ? 'struck full' : lost >= 7 ? 'struck empty' : null;
      film(actor, 'hank', actor.rig, act === 'struck' ? full : act, fight.actT); if (kite) film(kite, 'hank kite', kite, seen(kite.root) && HAULED.includes(act) ? act : null, fight.actT);
      for (const bird of birds) { const was = known.get(bird); known.set(bird, bird.role); film(bird, 'crow', bird.rig, seen(bird.rig.root) ? bird.role : null, was === bird.role ? t : -1); }
      for (const rig of rigs) if (seen(rig.root)) measure(lib, rig, reach, act);
    }
    for (const who of [...open.keys()]) film(who, who === actor ? 'hank' : who === kite ? 'hank kite' : 'crow', null, null, 0); known.clear();
  }
  const clips = new Map([...takes].map(([id, kept]) => [id, [...kept.values()].map(({ name, rig, frames }) => clipOf(lib, rig, name, frames, EVERY * STEP))]));
  clips.set('hank', [...posesOf(lib, new lib.fight.HankRig()), ...clips.get('hank').sort((a, b) => (acts.indexOf(a.name) + 99) % 99 - (acts.indexOf(b.name) + 99) % 99)]); if (kite) clips.set('hank kite', [...windsOf(lib, new kite.constructor()), ...clips.get('hank kite')]);
  if (birds.length) clips.get('crow').unshift(clipOf(lib, new SkinRig(birds[0].rig.plan), 'rest', still(birds[0].rig), 1)); for (const part of parts) part.dispose(); return { clips, reach };
}

/** How far it is from how it is at rest, every bone of it, the furthest so far: tipped away from the way it lay (deg), rolled about its own length, moved (m), the next one so many times as far off as it was, and squashed. */
function measure({ THREE }, rig, reach, act) {
  const far = reach.get(rig.plan.id) ?? reach.set(rig.plan.id, rig.bones.map(() => ({ swing: 0, act: '', tipped: new Uint32Array(181), rolled: new Uint32Array(361), moved: 0, long: [1, 1], squash: [[1, 1], [1, 1], [1, 1]] }))).get(rig.plan.id), q = new THREE.Quaternion();
  rig.bones.forEach((bone, i) => {
    const one = far[i], { p, q: rest } = rig.rest[i]; q.copy(rest).conjugate().multiply(bone.quaternion); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); const swing = 2 * Math.asin(Math.min(1, Math.hypot(q.x, q.z))) * DEG, twist = 2 * Math.atan2(q.y, q.w) * DEG, off = bone.position.distanceTo(p), l = p.length();
    if (swing > one.swing) { one.swing = swing; one.act = act; } one.tipped[Math.round(swing)]++; if (swing < 150) one.rolled[Math.round(twist) + 180]++; one.moved = Math.max(one.moved, off); if (l > .02) { const k = bone.position.length() / l; one.long[0] = Math.min(one.long[0], k); one.long[1] = Math.max(one.long[1], k); }
    bone.scale.toArray().forEach((s, k) => { one.squash[k][0] = Math.min(one.squash[k][0], s); one.squash[k][1] = Math.max(one.squash[k][1], s); });
  });
}

const PARTS = [['position', 0, 3, .0008], ['quaternion', 3, 4, .0015], ['scale', 7, 3, .002]];
/** So many frames, so far apart (s), as a clip: only what moves in it, or is not as it is at rest. */
function clipOf({ THREE }, rig, name, frames, apart) {
  const tracks = [], { VectorKeyframeTrack, QuaternionKeyframeTrack } = THREE;
  rig.bones.forEach((bone, i) => {
    const { p, q } = rig.rest[i], rest = [...p.toArray(), ...q.toArray(), 1, 1, 1];
    for (const [what, at, size, much] of PARTS) {
      const rows = frames.map(frame => frame[i].slice(at, at + size)); if (!rows.every(row => row.every(Number.isFinite))) throw new Error(`${rig.plan.id}, '${name}': ${bone.name} is nowhere`); if (what === 'quaternion') rows.forEach((row, n) => { const was = n ? rows[n - 1] : rest.slice(3, 7); if (row.reduce((sum, v, k) => sum + v * was[k], 0) < 0) for (let k = 0; k < 4; k++) row[k] = -row[k]; });
      const off = to => Math.max(...rows.map(row => Math.max(...row.map((v, k) => Math.abs(v - to[k]))))), moves = off(rows[0]) > much; if (!moves && off(rest.slice(at, at + size)) <= much) continue;
      const kept = moves ? rows : [rows[0], rows[0]], times = moves ? rows.map((_, n) => n * apart) : [0, (rows.length - 1) * apart]; tracks.push(new (what === 'quaternion' ? QuaternionKeyframeTrack : VectorKeyframeTrack)(`${bone.name}.${what}`, times, kept.flat()));
    }
  });
  // (nothing of it moves: it is still as long as it was)
  const long = Math.max(apart, (frames.length - 1) * apart); if (!tracks.length) tracks.push(new VectorKeyframeTrack(`${rig.bones[0].name}.position`, [0, long], [...rig.rest[0].p.toArray(), ...rig.rest[0].p.toArray()])); return new THREE.AnimationClip(name, long, tracks);
}
const frameOf = rig => rig.bones.map(bone => [...bone.position.toArray(), ...bone.quaternion.toArray(), ...bone.scale.toArray()]);
/** At rest, twice. */
const still = rig => { const f = rig.rest.map(({ p, q }) => [...p.toArray(), ...q.toArray(), 1, 1, 1]); return [f, f]; };

/** A few ways to stand that are not to be waited for. Each goes from rest into it within a second, so that every joint can be watched as it bends. */
function posesOf(lib, rig) {
  const { THREE } = lib, v = p => new THREE.Vector3(...p), STRAW = ['leg_l', 'leg_r', 'arm_l', 'arm_r', 'belly', 'chest', 'head'], X = v([1, 0, 0]), Y = v([0, 1, 0]);
  /** A bone turned until it runs that way. */
  const point = (id, way) => { rig.root.updateMatrixWorld(true); const bone = rig.bone(id), now = bone.getWorldQuaternion(new THREE.Quaternion()), up = bone.parent.getWorldQuaternion(new THREE.Quaternion()); bone.quaternion.copy(up.invert().multiply(new THREE.Quaternion().setFromUnitVectors(v([0, 1, 0]).applyQuaternion(now), v(way).normalize())).multiply(now)); };
  const sides = (...ways) => { for (const [s, k] of [['l', 1], ['r', -1]]) for (const [id, x, y, z] of ways) point(`${id}_${s}`, [x * k, y, z]); }, turn = (id, axis, a) => rig.bone(id).quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis, a)), empty = () => { for (const part of STRAW) rig.stuff(part, 0); };
  const poses = {
    rest() {}, empty, sail() { empty(); rig.spread(1); sides(['clavicle', 1, .02, -.1], ['upperarm', 1, .01, -.1], ['lowerarm', 1, 0, -.06]); }, 'arms up'() { sides(['clavicle', .8, .6, 0], ['upperarm', .35, 1, .05], ['lowerarm', .05, 1, .15]); }, 'elbows shut'() { sides(['upperarm', .7, -.7, .2], ['lowerarm', -.2, .75, .7]); },
    'head round'() { turn('neck_01', Y, 1.12 * Math.PI * .36); turn('head', Y, 1.12 * Math.PI * .64); }, folded() { ['spine_01', 'spine_02', 'spine_03'].forEach((id, i) => turn(id, X, [.62, .55, .45][i])); }, seated() { sides(['thigh', .25, -.15, 1], ['calf', .1, -1, .1]); }, 'eyes shut, mouth open'() { for (const s of ['l', 'r']) turn(`lid_${s}`, X, 1.3); turn('jaw', X, .8); },
  };
  return Object.entries(poses).map(([name, pose]) => { rig.toRest(); const rest = frameOf(rig); pose(); const there = frameOf(rig); return clipOf(lib, rig, name, name === 'rest' ? [rest, rest] : between(lib, rest, there, 10), name === 'rest' ? 1 : .1); });
}
/** From the one to the other in so many frames. */
function between({ THREE }, a, b, n) { const p = new THREE.Quaternion(), q = new THREE.Quaternion(); return Array.from({ length: n + 1 }, (_, i) => { const k = i / n; return a.map((from, j) => { const to = b[j], mix = (u, w) => from.slice(u, w).map((v, m) => v + (to[u + m] - v) * k); p.fromArray(from, 3); q.fromArray(to, 3); return [...mix(0, 3), ...p.slerp(q, k).toArray(), ...mix(7, 10)]; }); }); }
/** The kite in a second of every kind of wind. */
function windsOf(lib, rig) {
  if (!rig.pose) return []; const winds = { rest: null, 'flying': { load: .6, luff: .1, side: 0, kick: .2 }, 'pulled hard': { load: 1.1, luff: .1, side: 6, kick: .5 }, 'spilling': { load: .1, luff: 1, side: -6, kick: 1 } };
  return Object.entries(winds).map(([name, wind]) => { rig.toRest(); if (!wind) return clipOf(lib, rig, name, still(rig), 1); return clipOf(lib, rig, name, Array.from({ length: 31 }, (_, i) => { rig.toRest(); const t = i * EVERY * STEP; rig.pose({ t, beat: t * 6, ...wind }); return frameOf(rig); }), EVERY * STEP); });
}

// ------------------------------------------------------------------------------------- and what is said of it --

/** What each socket is for. (`_l` and `_r` are the two of one thing.) */
export const FOR = {
  'hank': {
    crown: 'What is on his head sits here, the hat or the cap, by its origin; and a crow, when there is neither.', eyes_mid: 'Between his eyes, out of his face: where he is looked at. Nothing hangs here.', mouth: 'The middle of his lower lip; it goes with his jaw. Nothing hangs here.', collar: 'The front of his collar: straw comes out here when it is his head that has lost some.',
    wire: 'What he hangs from: the wire of his kite is made fast between his shoulders, behind.', reel: 'His reel, on his belt at his right hip, in front of it: its origin sits here, its axle along +Y.', pole: 'Where the pole he belongs on goes up the back of his coat.', seat: 'What he sits on is under this.', chest: 'The middle of his chest, out of it. Nothing hangs here.', belly: 'The middle of his belly, out of it: straw comes out here, and he is looked at here.',
    hem: 'The foot of the stake up his back: the bottom corner of the kite that he turns out to be.', rope_end: 'The end of the rope he is tied round the middle with.', grip: 'The middle of the fist. What he holds runs through here along +Y, thumb end up.', cuff: 'The end of the sleeve: the wire goes round him down to here, and straw comes out.', cross: 'An end of the cross through his shoulders: his arms go out along it, and it is a corner of the kite.', perch: 'A crow stands here, on his sleeve, a little out from the elbow.', sole: 'Under the middle of the boot: what he stands on.', trouser: 'The end of the trouser leg: straw comes out here.',
  },
  'hank hat': { top: 'A crow stands here.' },
  'hank scythe': { grip_a: 'The middle of the upper grip, in his right hand. It is the origin.', grip_b: 'The middle of the lower grip, in his left.', butt: 'The top end of the shaft: for his last sweep the wire is tied here.', heel: 'Where the blade is on the shaft.', tip: 'The point of the blade: the glint runs from the heel to here.' },
  'hank plank': { foot: 'Where that boot is, on top of it. (The left is the one in front.)', tail: 'The hind end: the straw flies up behind this.' },
  'hank reel': { end: 'Where the wire comes off the drum.' },
  'hank tyre': { knot: 'The knot of its three ropes: the wire takes hold here.', seat: 'Where he sits, on the sack.', rim: 'The top of the tread in front: what the rider has to clear.' },
  'hank kite': { knot: 'Where the four legs of the bridle meet, and the wire begins.', bridle_top: 'A leg of the bridle is tied on here, high on the stake.', bridle_low: 'A leg of the bridle is tied on here, low on the stake.', bridle: 'A leg of the bridle is tied on here, on the cross.', foot: 'The foot of the stake: the tail hangs from here.', tail_end: 'The end of the tail.', corner: 'The end of the cross, where the cloth is tied; it comes loose.', tear: 'The middle of a patch that comes off (its number is the blow it goes at): the front of it.' },
  'crow': { beak: 'What it carries in its beak, the end of a wire or a wisp of straw.', tip: 'The point of the beak: what will hit him, and glows.', back: 'Between its shoulders: the rider steps here.', feet: 'Under both its feet, on the ground: what it stands on.', foot: 'The middle of the foot: what it has hold of; it glows with the beak.' },
  'hank green one': { top: 'The end of its stalk.' }, 'hank ramp': { lip: 'The top edge of the boards: he leaves it here.' },
};
export const purpose = (id, socket) => FOR[id]?.[socket] ?? FOR[id]?.[socket.replace(/_([lr]|\d+)$/, '')];

const round = v => +v.toFixed(5), list = v => Array.from(v, round);
/** What so much of them comes to at the most. */
const share = (counts, k) => { const all = counts.reduce((a, b) => a + b, 0); let n = 0; for (let i = 0; i < counts.length; i++) if ((n += counts[i]) >= all * k) return i; return counts.length - 1; };
/** How far the fight takes a bone, in few words: only what it does. */
const reached = one => {
  if (!one) return undefined; const n = v => +v.toFixed(2), wide = ([a, b], much) => b - a > much, out = {};
  if (one.swing > 1) { out.swing = Math.round(one.swing); out.in = one.act; out.mostly = share(one.tipped, .95); } const twist = [share(one.rolled, .02) - 180, share(one.rolled, .98) - 180]; if (wide(twist, 1)) out.twist = twist; if (one.moved > .005) out.moved = n(one.moved); if (wide(one.long, .01) && one.moved > .005) out.long = one.long.map(n); if (one.squash.some(s => wide(s, .005))) out.squash = Object.fromEntries(one.squash.map((s, k) => ['xyz'[k], s.map(n)])); return out;
};
/** What is to be said about one of them. */
export function describe({ file, plan, rig, name }, { restFrame }, bytes, clips = [], reach = undefined) {
  const triangles = rig.proxy ? (rig.proxy.geometry.index?.count ?? rig.proxy.geometry.getAttribute('position').count) / 3 : 0;
  return {
    id: plan.id, file: `${name}.glb`, bytes, source: file, note: plan.note, budget: plan.budget, greyBox: rig.proxy ? { triangles } : null, ...(clips.length ? { clips: clips.map(clip => ({ name: clip.name, seconds: +clip.duration.toFixed(2) })) } : {}),
    joints: plan.joints.map((j, i) => ({ index: i, name: j.id, parent: j.parent, head: list(j.head), tail: list(j.tail), front: list(j.front), length: round(rig.length[i]), squash: /_vol(_|$)/.test(j.id), ...(reach ? { reach: reached(reach[i]) } : {}), rest: list(restFrame(j.head, j.tail, j.front).elements) })),
    sockets: Object.entries(plan.sockets).map(([socket, s]) => { const node = rig.socketNode(socket); return { name: socket, what: purpose(plan.id, socket) ?? '', on: s.on, at: list(s.at), ...(s.out ? { out: list(s.out) } : {}), ...(s.front ? { front: list(s.front) } : {}), local: { position: list(node.position), quaternion: list(node.quaternion) } }; }),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [folder = 'art/hank-haywire/rigs', ...modules] = process.argv.slice(2), out = resolve(process.cwd(), folder); await mkdir(out, { recursive: true });
  // (what three says about paints it was not given is of no interest here)
  const warn = console.warn; console.warn = (...a) => { if (!/GLTFExporter/.test(String(a[0]))) warn(...a); };
  const lib = await load(modules.length ? modules : MODULES), all = rigsOf(lib), { clips, reach } = modules.length ? { clips: new Map(), reach: new Map() } : playFight(lib), rigs = []; let total = 0;
  for (const one of all) {
    const own = clips.get(one.plan.id) ?? [], bytes = await glbOf(one, lib, own); await writeFile(join(out, `${one.name}.glb`), bytes); const d = describe(one, lib, bytes.length, own, reach.get(one.plan.id)); rigs.push(d); total += bytes.length;
    console.log(`${d.file.padEnd(20)} ${String(d.joints.length).padStart(3)} bones ${String(d.sockets.length).padStart(3)} sockets ${d.greyBox ? `${String(d.greyBox.triangles).padStart(6)} of ${d.budget} triangles` : 'bones alone'.padStart(6)}  ${(bytes.length / 1024).toFixed(0)} kB${own.length ? `, ${own.length} clips` : ''}`);
  }
  const missing = modules.length ? [] : ACTS.filter(act => !clips.get('hank')?.some(clip => clip.name === act)); if (missing.length) warn(`never seen in the fight, and not written: ${missing.join(', ')}`);
  await writeFile(join(out, 'rigs.json'), JSON.stringify({
    units: 'metres', up: '+Y', front: '+Z', left: '+X (names in _l are the thing\'s own left)', bone: '+Y runs down it to the next one, +Z is its front; `rest` is its frame at rest in the space of the model, 16 numbers, column by column', mirror: '_r is _l with its places mirrored: a turn about X goes the same way on both, one about Y or Z the other', socket: '`what` it is for; +Y is what goes in at it or comes out, +Z its front; `local` is under its bone', squash: 'only these bones are ever scaled',
    reach: 'how far the fight takes a bone from rest, at the most: `swing` is how far it is tipped away from the way it lay (deg; `in` is the act that did it, and `mostly` what it keeps under for nineteen parts in twenty of the time), `twist` how far it is rolled about its own length to either side, but for the odd moment (deg), `moved` how far its joint is moved (m), `long` how many times as far from the joint before it as at rest, `squash` its scale. What is not named, it does not do',
    clips: 'in the file, about 20 frames a second, in his own space: where he goes and how he is turned as a whole is not in them. `rest` and the poses after it go from rest into the pose within a second; the others are the fight as it was played',
    materials: '`Lamp` shines by its emissive colour and is turned up and down by the fight; `Hot` is made hot by it; the names are what the game goes by, in a finished model as well', rigs }, null, 1));
  console.log(`${all.length} rigs, ${(total / 1048576).toFixed(2)} MB, in ${relative(process.cwd(), out) || '.'}`);
}
