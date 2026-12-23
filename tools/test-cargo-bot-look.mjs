// The look of the cargo bot (src/enemies/carrierVisual.ts), measured: the model the game ships, driven by the real rules in the
// real Level. (The rules have their own test: tools/test-cargo-marlin.mjs. What it looks like is for eyes, on film.)
//
//   node tools/test-cargo-bot-look.mjs
//
// What is asserted:
//   · WHAT IT COSTS: one mesh, one material, one draw, far below 30,000 triangles; two bots share their geometry and their
//     material, and the last one to go lets go of both;
//   · ITS HANDS LIE ON ITS BOX in every step of its round, of a turn, of the run with a burning box and of the change from any
//     of these to any other, at 60 and at 30 steps a second, whoever watches from wherever: no gap to be seen, and no hand in
//     the wood. Nor does its face go into the box, however hard it brakes;
//   · ITS TRACKS go round with the ground: the lug that is down stays where it is;
//   · EVERY STATE HAS ITS FACE, and what a state brings with it (stars, sweat, a red lamp) goes when the state goes;
//   · IT COMES TO REST: a while after it stopped, a bot that has been about stands exactly like one that never moved. A step of no
//     time changes nothing, nor does it matter to a new attempt what the last one did;
//   · it leaves the group alone that the rules move, and never asks for a place that is not a number;
//   · WITHOUT ITS FILE it is made of boxes, says so, and does all of the above just the same;
//   · ITS SOUNDS: a step at every landing, the servo, the cry, the dizziness, and an alarm with every flash of its lamp.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { withSkateRuntime } from './jungle-cup-harness.mjs';

const FILE = 'skate/assets/GroundCargoBot-DSmrdwhB.glb', load = GLTFLoader.prototype.loadAsync, numbers = {};
let served = 0;
GLTFLoader.prototype.loadAsync = async function (url, ...rest) {
  if (!String(url).endsWith(FILE)) return load.call(this, url, ...rest);
  globalThis.navigator.userAgent ??= 'node'; // (the loader looks for one browser's faults)
  served++; const bytes = await readFile(new URL(`../public/${FILE}`, import.meta.url));
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
};

await withSkateRuntime(async ({ THREE, server, Level, level: stock, player: p }) => {
  stock.dispose();
  const { createCarrierVisual, CARGO_ALARM_HZ } = await server.ssrLoadModule('/src/enemies/carrierVisual.ts'), { CARRIER } = await server.ssrLoadModule('/src/enemies/carrier.ts');
  const { CRATE_SIZE } = await server.ssrLoadModule('/src/crateDimensions.ts'), { sfx } = await server.ssrLoadModule('/src/audio.ts');
  const STEP = 1 / 60, HALF = CRATE_SIZE / 2, FACES = { content: ['happyL', 'happyR', 'smile'], strain: ['squintL', 'squintR', 'wave'], shock: ['wideL', 'wideR', 'pupilL', 'pupilR', 'oh'], dizzy: ['spiralL', 'spiralR', 'wave'],
    sad: ['sadL', 'sadR', 'frown'], angry: ['angryL', 'angryR', 'frown'], alarm: ['wideL', 'wideR', 'pupilL', 'pupilR', 'wail'], out: ['crossL', 'crossR', 'wave'] }, GLYPHS = [...new Set(Object.values(FACES).flat())];
  const visualOf = v => { const meshes = []; v.group.traverse(o => { if (o.isMesh) meshes.push(o); }); assert.equal(meshes.length, 1, 'one mesh, one draw'); return meshes[0]; };
  const bones = new WeakMap(), bone = (v, name) => { let all = bones.get(v); if (!all) bones.set(v, all = Object.fromEntries(visualOf(v).skeleton.bones.map(b => [b.name, b]))); return all[name]; };
  const seen = (v, name) => Math.abs(bone(v, name).matrixWorld.determinant()) > 1e-6;
  const face = v => { const on = GLYPHS.filter(name => seen(v, name)).sort().join(); return Object.keys(FACES).find(mood => [...FACES[mood]].sort().join() === on) ?? on; };
  const pose = v => visualOf(v).skeleton.bones.map(b => b.matrixWorld.elements.slice());
  const same = (a, b, what, only) => a.forEach((m, i) => { if (!only || only(i)) m.forEach((x, k) => assert.equal(x, b[i][k], `${what} (bone ${i})`)); });

  /** How far each hand is from the side of its box: the nearest of it, over the face. Below nothing, it is behind the plane of the
   * face, where the frames of the boxes are drawn (the lower rail: 4 cm behind it on wood, 5 on steel, none on a bundle of TNT). */
  const point = new THREE.Vector3(), hands = new WeakMap();
  const gaps = v => {
    const mesh = visualOf(v), g = mesh.geometry; let list = hands.get(g);
    if (!list) {
      const names = mesh.skeleton.bones.map(b => b.name), own = side => new Set([`hand${side}`, `finger${side}`, `thumb${side}`].map(n => names.indexOf(n))), l = own('L'), r = own('R'); list = [[], []];
      for (let i = 0; i < g.attributes.position.count; i++) { const b = g.attributes.skinIndex.getX(i); if (l.has(b)) list[0].push(i); else if (r.has(b)) list[1].push(i); }
      hands.set(g, list);
    }
    return list.map((own, k) => {
      let least = Infinity, on = 0;
      for (const i of own) {
        mesh.getVertexPosition(i, point); const out = (k ? -1 : 1) * point.x - HALF; least = Math.min(least, out);
        if (out < .02 && Math.abs(point.y - CARRIER.lift - HALF) < HALF && Math.abs(point.z - CARRIER.lead) < HALF) on++;
      }
      return [least, on];
    });
  };
  /** How deep the front of its head is in the box. */
  const brows = new WeakMap(), sunk = v => {
    const mesh = visualOf(v), g = mesh.geometry; let list = brows.get(g), deep = 0;
    if (!list) { const head = mesh.skeleton.bones.findIndex(b => b.name === 'head'); brows.set(g, list = []); for (let i = 0; i < g.attributes.position.count; i++) if (g.attributes.skinIndex.getX(i) === head && g.attributes.position.getZ(i) > .25) list.push(i); }
    for (const i of list) { mesh.getVertexPosition(i, point); deep = Math.max(deep, Math.min(HALF - Math.abs(point.x), HALF - Math.abs(point.y - CARRIER.lift - HALF), HALF - Math.abs(point.z - CARRIER.lead))); }
    return deep;
  };
  let steps = 0, deepest = 0;
  const worst = {}, onBox = (v, what) => {
    gaps(v).forEach(([gap, on], k) => {
      const w = worst[what] ??= [Infinity, -Infinity]; w[0] = Math.min(w[0], gap); w[1] = Math.max(w[1], gap);
      assert.ok(gap > -.045 && gap < .01, `${what}: its ${k ? 'right' : 'left'} hand is ${(gap * 100).toFixed(1)} cm from its box`); assert.ok(on >= 8, `${what}: its palm lies on the face of the box, not beside it (${on})`);
    });
    if (++steps % 2) return;
    const deep = sunk(v); deepest = Math.max(deepest, deep); assert.ok(deep < .05, `${what}: its face is ${(deep * 100).toFixed(1)} cm deep in its box`);
  };
  const finite = (v, what) => { for (const b of visualOf(v).skeleton.bones) for (const x of b.matrixWorld.elements) assert.ok(Number.isFinite(x), `${what}: ${b.name} is nowhere`); };
  const camera = new THREE.PerspectiveCamera(), watch = (v, x, y, z) => { camera.position.set(x, y, z); camera.updateMatrixWorld(true); visualOf(v).onBeforeRender(null, null, camera); };

  // ---- in the level, by its rules -----------------------------------------------------------------------------------
  const data = carry => ({ v: 1, name: 'lab', spawn: [0, .1, 40], killY: -40, crateLayoutRevision: 1, components: [{ t: 'platform', p: [0, -.5, -30], s: [60, 1, 160] }, { t: 'gate', p: [0, 0, -100] }, { t: 'enemy', foe: 'carrier', p: [0, 0, 0], range: 4, speed: 4.3, carry }] });
  const build = async carry => { const level = new Level(new THREE.Scene(), { id: '__bot', name: 'bot', data: data(carry) }), [e] = level.enemies; await e.visual.ready; level.reset(true); level.playerPos.set(0, 0, 40); return { level, e, v: e.visual }; };
  const step = (it, dt = STEP) => { it.level.time += dt; it.level.updateEnemies(dt); };
  const lab = await build('wood'), lit = await build('tnt');
  assert.equal(lab.v.diagnostics.status, 'ready', lab.v.diagnostics.error); assert.equal(served, 1, 'its file is read once, for all of them');
  {
    const mesh = visualOf(lab.v), other = visualOf(lit.v), triangles = mesh.geometry.index.count / 3;
    assert.ok(!Array.isArray(mesh.material) && triangles <= 30000 && mesh.castShadow, 'one material, no more than 30,000 triangles, and it casts a shadow'); numbers.triangles = triangles; numbers.vertices = mesh.geometry.attributes.position.count; numbers.bones = mesh.skeleton.bones.length;
    assert.ok(mesh.geometry === other.geometry && mesh.material === other.material && mesh.skeleton !== other.skeleton, 'two bots share what they are made of, not how they stand');
    for (const name of ['rigidPart', 'glow', 'color', 'skinIndex', 'skinWeight']) assert.ok(mesh.geometry.attributes[name], `its geometry has ${name}`);
  }
  // Its round, watched from the side, from ahead, from behind and by nobody; at 60 steps a second and at 30.
  for (const [where, x, y, z] of [['nobody', 0, 0, 0], ['the side', 0, 9, 52], ['ahead', 14, 4, 0], ['behind', -14, 4, 3]]) for (const dt of [STEP, 1 / 30]) {
    lab.level.reset(true); const faces = {}, before = new THREE.Vector3(), turn = new THREE.Quaternion(); let turns = 0, was = '';
    for (let n = 0; n < 12 / dt; n++) {
      if (where !== 'nobody') watch(lab.v, x, y, z);
      step(lab, dt); onBox(lab.v, lab.e.state); if (n % 7 === 0) finite(lab.v, `its round seen from ${where}`);
      (faces[lab.e.state] ??= new Set()).add(face(lab.v)); if (lab.e.state === 'turn' && was !== 'turn') turns++; was = lab.e.state;
      for (const name of ['star0', 'drop0', 'alarm', 'bulbLit', 'crate']) assert.ok(!seen(lab.v, name), `at work it has no ${name}`);
      before.copy(lab.e.group.position); turn.copy(lab.e.group.quaternion);
      lab.v.update(0, { kind: 'carrier', state: lab.e.state, stateTime: lab.e.stateT, time: 0, speed: 0, verticalVelocity: 0, grounded: true, alive: true, flung: false, holding: true, burning: false });
      assert.ok(before.equals(lab.e.group.position) && turn.equals(lab.e.group.quaternion) && lab.e.group.scale.x === 1, 'the group is not its own to move');
    }
    assert.ok(turns >= 4, 'it went to and fro'); assert.ok(faces.patrol.has('content') && faces.turn.has('strain') && [...faces.patrol].every(f => f === 'content' || f === 'strain'), `its faces at work: ${JSON.stringify(Object.fromEntries(Object.entries(faces).map(([k, f]) => [k, [...f]])))}`);
  }
  {
    // THE GROUND: where a lug is down, it stands still in the world while the bot rolls over it.
    lab.level.reset(true); const lugs = visualOf(lab.v).skeleton.bones.filter(b => b.name.startsWith('lug')), at = lugs.map(() => null); let most = 0, slip = 0, n = 0;
    for (let k = 0; k < 50; k++) {
      step(lab); assert.equal(lab.e.state, 'patrol'); lab.e.group.updateMatrixWorld(true);
      lugs.forEach((b, i) => { point.setFromMatrixPosition(b.matrixWorld); const low = point.y < bone(lab.v, 'trackL').matrixWorld.elements[13] - .16; point.applyMatrix4(lab.e.group.matrixWorld); if (low && at[i] && k > 20) { const d = point.x - at[i]; most = Math.max(most, Math.abs(d)); slip += d; n++; } at[i] = low ? point.x : null; });
    }
    assert.ok(n > 40 && most < .03 && Math.abs(slip / n) < .004, `its tracks go with the ground (${(most * 100).toFixed(1)} cm in a step at the most, ${(slip / n * 1000).toFixed(1)} mm on the whole)`);
  }

  // ---- its box burns ------------------------------------------------------------------------------------------------
  const heard = []; sfx.play = name => { heard.push(name); };
  {
    lit.level.reset(true); lit.level.playerPos.set(-20, 0, 0); for (let n = 0; n < 40; n++) step(lit);
    heard.length = 0; lit.level.lightFuse(lit.e.cargo); let turned = 0, flashes = 0, was = false, rang = 0, chased = 0;
    for (let n = 0; n < 150; n++) {
      // (he jumps over it, to and fro: it turns after him every time)
      lit.level.playerPos.x = Math.floor(n / 45) % 2 ? 20 : -20; watch(lit.v, 0, 9, 52); const bells = heard.filter(s => s === 'enemySentryCharge').length;
      step(lit); assert.ok(lit.e.cargo.alive && lit.e.cargo.held, 'it still has it'); onBox(lit.v, lit.e.state === 'chase' ? 'chase' : 'turn with a burning box'); finite(lit.v, 'with a burning box');
      const flash = seen(lit.v, 'bulbLit'), bell = heard.filter(s => s === 'enemySentryCharge').length - bells;
      assert.equal(flash, seen(lit.v, 'alarm'), 'its lamp and its screen flash together'); assert.equal(face(lit.v), 'alarm', 'it is alarmed');
      if (lit.e.state === 'chase') { chased++; if (bell) { rang++; assert.ok(flash, 'the alarm sounds as the lamp lights up'); } } else turned++;
      if (flash && !was) flashes++; was = flash;
    }
    assert.ok(turned >= 2 * 11 && chased > 90, `it ran after him and turned round for him (${chased} and ${turned} steps)`); assert.ok(rang >= Math.floor(chased / 60 * CARGO_ALARM_HZ) && rang <= flashes + 1, `an alarm to a flash: ${rang} and ${flashes}`); assert.ok(CARGO_ALARM_HZ <= 3, 'no more than three flashes in a second');
    assert.ok(seen(lit.v, 'drop0') || seen(lit.v, 'drop1') || seen(lit.v, 'drop2'), 'it sweats');
  }

  // ---- its box is gone ----------------------------------------------------------------------------------------------
  {
    lab.level.reset(true); lab.level.playerPos.set(12, 0, 0); for (let n = 0; n < 40; n++) step(lab);
    heard.length = 0; lab.level.breakCrate(lab.e.cargo); const faces = [], stars = [], key = [];
    for (let n = 0; n < 120; n++) { step(lab); finite(lab.v, 'without its box'); faces.push([lab.e.state, face(lab.v)]); stars.push(seen(lab.v, 'star0')); if (n < 60) key.push(...['handL', 'handR'].map(h => bone(lab.v, h).matrixWorld.elements[13])); }
    const of = state => [...new Set(faces.filter(f => f[0] === state).map(f => f[1]))].join();
    assert.equal(of('reel'), 'shock,dizzy', 'shocked, then dizzy'); assert.equal(of('patrol'), 'sad,angry', 'sad over its empty hands, then angry'); assert.ok(Math.max(...key) > 1.6, 'it throws up its arms');
    assert.ok(stars.some(Boolean) && stars.every((s, n) => !s || faces[n][0] === 'reel'), 'it sees stars, as long as it is dizzy'); assert.deepEqual([heard.includes('enemyFrogHop'), heard.filter(s => s === 'enemyDroneHover').length], [true, 1], 'a cry, and one round of dizziness');
  }
  {
    // SURPRISED IN THE MIDDLE OF A TURN. One whose box is smashed is put straight by its rules at once: what is seen of it whirls
    // round to there. One whose box is lit turns on as slowly as it began, and takes hold of it anew.
    const ahead = new THREE.Vector3(), facing = v => { v.group.updateMatrixWorld(true); ahead.set(0, 0, 1).transformDirection(bone(v, 'chest').matrixWorld).transformDirection(visualOf(v).matrixWorld); return Math.atan2(ahead.x, ahead.z); };
    for (const it of [lab, lit]) {
      it.level.reset(true); it.level.playerPos.set(-20, 0, 0); for (let n = 0; n < 900 && !(it.e.state === 'turn' && it.e.stateT > .3); n++) step(it); assert.equal(it.e.state, 'turn');
      let way = facing(it.v), up = bone(it.v, 'handL').matrixWorld.elements[13], most = 0, lift = 0; if (it === lab) it.level.breakCrate(it.e.cargo); else it.level.lightFuse(it.e.cargo);
      for (let n = 0; n < 40; n++) {
        step(it); finite(it.v, 'surprised'); const now = facing(it.v), y = bone(it.v, 'handL').matrixWorld.elements[13];
        most = Math.max(most, Math.abs(Math.atan2(Math.sin(now - way), Math.cos(now - way)))); lift = Math.max(lift, Math.abs(y - up)); way = now; up = y;
      }
      assert.ok(most < .8, `it does not jump round (${(most * 57.3).toFixed(0)} degrees in one step)`); if (it === lit) assert.ok(lift < .06, `its hands do not jump (${(lift * 100).toFixed(1)} cm in one step)`);
      numbers[it === lab ? 'whirls round, degrees a step' : 'takes hold anew, cm a step'] = +(it === lab ? most * 57.3 : lift * 100).toFixed(1);
    }
  }
  for (const flung of [false, true]) {
    lab.level.reset(true); for (let n = 0; n < 40; n++) step(lab);
    lab.level.killEnemy(lab.e, flung ? new THREE.Vector3(6, 9, 0) : undefined, undefined, undefined, flung ? undefined : 'stomp'); heard.length = 0; let low = Infinity, high = 0;
    for (let n = 0; n < 60; n++) { step(lab); finite(lab.v, 'beaten'); if (lab.e.group.visible) { const y = bone(lab.v, 'head').matrixWorld.elements[13]; low = Math.min(low, y); high = Math.max(high, y); assert.equal(face(lab.v), 'out', 'beaten'); } }
    if (!flung) assert.ok(low < .5 && high > 1.1, `pressed flat, and up like a spring: its head from ${low.toFixed(2)} to ${high.toFixed(2)} m`); assert.deepEqual(heard, [], 'a beaten one is silent');
  }

  // ---- rest, no time, a new attempt ---------------------------------------------------------------------------------
  const frame = (over = {}) => ({ kind: 'carrier', state: 'patrol', stateTime: 1, time: 0, speed: 0, verticalVelocity: 0, grounded: true, alive: true, flung: false, holding: true, burning: false, ...over });
  const alone = async url => { const v = createCarrierVisual(url); await v.ready; return v; }, loose = v => { const names = visualOf(v).skeleton.bones.map(b => b.name); return i => !/^(lug|hub|key|happy|puff)/.test(names[i]); };
  for (const url of [undefined, '/nowhere/cargo-bot.glb']) {
    const what = url ? 'without its file' : 'with its file', a = await alone(url), b = await alone(url);
    assert.equal(a.diagnostics.status, url ? 'error' : 'ready', what); if (url) assert.ok(a.diagnostics.error && a.group.userData.assetError, 'it says what is wrong');
    // One of them rolls and stops dead, the other one never moved: five seconds on nobody can tell.
    for (let n = 0; n < 390; n++) { a.update(STEP, frame({ speed: n < 90 ? 4.3 : 0 })); b.update(STEP, frame()); if (n > 95 && n < 100) assert.notDeepEqual(pose(a)[bone(a, 'mast') && visualOf(a).skeleton.bones.indexOf(bone(a, 'mast'))], pose(b)[visualOf(b).skeleton.bones.indexOf(bone(b, 'mast'))], 'it goes on for a moment'); onBox(a, what); }
    same(pose(a), pose(b), `${what} it comes to rest`, loose(a));
    const still = pose(a); a.update(0, frame()); a.update(0, frame()); same(pose(a), still, `${what} a step of no time changes nothing`);
    // The same round twice, and everything there is in between.
    const round = () => { const all = []; for (let n = 0; n < 150; n++) { a.group.position.x = n * .05; a.update(STEP, frame({ speed: 3, state: n > 100 && n < 128 ? 'turn' : 'patrol', stateTime: n > 100 ? (n - 100) / 60 : n / 60 })); all.push(pose(a)); } return all; };
    a.reset(); const first = round(); for (const [state, over] of [['reel', { holding: false }], ['patrol', { holding: false, speed: 5 }], ['chase', { burning: true, speed: 9 }], ['overboard', { holding: false }], ['patrol', { alive: false }], ['patrol', { alive: false, flung: true }]]) for (let n = 0; n < 30; n++) { a.update(1 / 30, frame({ state, stateTime: n / 30, ...over })); finite(a, `${what} ${state}`); }
    a.reset(); round().forEach((m, n) => same(m, first[n], `${what} a new attempt is like the first (step ${n})`));
    // Where no level holds its box, it has one of its own (the roster page).
    a.reset(); for (let n = 0; n < 20; n++) a.update(STEP, frame({ holding: undefined, burning: undefined, speed: 2 })); assert.ok(seen(a, 'crate')); onBox(a, 'on the roster page');
    a.update(STEP, frame({ holding: undefined, burning: undefined, state: 'reel', stateTime: 0 })); assert.ok(!seen(a, 'crate'), 'it loses that one too');
    if (!url) {
      const round = 4000, took = performance.now(); for (let n = 0; n < round; n++) { a.group.position.x += .05; a.update(STEP, frame({ speed: 3 })); } numbers['ms per update'] = +((performance.now() - took) / round).toFixed(4);
    }
    // The last one to go turns off the light.
    const { geometry, material } = visualOf(b); let gone = 0; geometry.addEventListener('dispose', () => gone++); material.addEventListener('dispose', () => gone++);
    if (!url) { lab.level.dispose(); lit.level.dispose(); }
    a.dispose(); a.dispose(); assert.equal(gone, 0, `${what} one goes, the other stays`); a.update(STEP, frame()); assert.equal(a.group.children.length, 0); b.dispose(); assert.equal(gone, 2, `${what} the last one lets go of geometry and paint`);
  }
  // (gone before it has come)
  { const early = createCarrierVisual(); early.dispose(); await early.ready; assert.deepEqual([early.diagnostics.status, early.group.children.length], ['disposed', 0]); }
  for (const [k, [lo, hi]] of Object.entries(worst)) numbers[`hand to box, ${k}`] = `${(lo * 1000).toFixed(1)} to ${(hi * 1000).toFixed(1)} mm`;
  numbers['face in box at the most'] = `${(deepest * 1000).toFixed(1)} mm`;
  void p;
});
console.log('The cargo bot looks right:', JSON.stringify(numbers));
