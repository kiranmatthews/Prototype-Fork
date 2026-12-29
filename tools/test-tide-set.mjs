import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { createServer } from 'vite';

// What King Tide's fight is played round, and what goes to pieces in it. No level and no screen; a few seconds.
//
//   grey    every piece of the beach (src/boss/tideSet.ts) keeps its own rules, and nothing that lies on the sand hangs over it
//   files   each goes out as a file and comes in again as the same thing in the same place, however it is packed; and what will not do is refused, in words, and the grey one stays
//   sea     what lies under the flood is not drawn, and is there again when the sea goes out
//   logs    a log, a throne log and a coconut are solid pieces once they are apart, and nothing is drawn of their insides before that: grey or in a skin
//   burst   a coconut's shell and milk go as far as it hits
//   table   whatever TIDE_SET names is there, and will do
//     node tools/test-tide-set.mjs [grey,files,sea,logs,burst,table]
const PARTS = ['grey', 'files', 'sea', 'logs', 'burst', 'table'], only = process.argv[2]?.split(',') ?? PARTS, part = name => only.includes(name);
assert.ok(only.every(name => PARTS.includes(name)), `parts, with commas between them: ${PARTS.join(', ')}`);
const root = fileURLToPath(new URL('../', import.meta.url)), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// (what a browser has, and the exporter and the loader want)
globalThis.ProgressEvent ??= class extends Event { };
globalThis.FileReader ??= class { readAsArrayBuffer(blob) { void blob.arrayBuffer().then(b => { this.result = b; this.onloadend?.(); }); }
readAsDataURL(blob) { void blob.arrayBuffer().then(b => { this.result = `data:application/octet-stream;base64,${Buffer.from(b).toString('base64')}`; this.onloadend?.(); }); } };
globalThis.self ??= globalThis;
const server = await createServer({ root, appType: 'custom', logLevel: 'error', cacheDir: join(tmpdir(), 'king-tide-set'), server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
const { warn } = console, said = []; console.warn = (...a) => said.push(a.join(' '));
try {
  const load = file => server.ssrLoadModule(`/src/boss/${file}.ts`);
  const [{ KING }, { SET, SetSlot, TIDE_SET, TideSet, tryPiece }, { setPieces, exportPiece, greyMesh }, { sandHeight }, { TideProps, RIGS }, { readSkin, greyBody, exportRig }, { greyPiece }, { handoff }] = await Promise.all([server.ssrLoadModule('/src/levels/king-tide.ts'),
    ...['tideSet', 'tideSetNotes', 'tideSea', 'tideProps', 'tideSkin', 'tidePropRock', 'tideRigNotes'].map(load)]);
  const of = id => SET.find(p => p.id === id), grey = id => { const o = new THREE.Group(); o.add(greyMesh(of(id))); return o; }, tries = (id, change) => { const o = grey(id); change?.(o, o.children[0].geometry); return tryPiece(of(id), o).report; };

  // ---- the grey ones
  if (part('grey')) {
    const told = [];
    for (const info of setPieces()) {
      const { report } = tryPiece(info.piece, grey(info.id)); assert.deepEqual([report.errors, report.warnings], [[], []], `the grey ${info.id} keeps its own rules`);
      assert.ok(info.triangles <= info.budget && info.budget <= 30000 && info.what && info.seen && info.rules.length, `${info.id}: what is said of it`); told.push(`${info.id} ${info.triangles}`);
    }
    // Everything that lies there: each thing by itself, and along all of it.
    let most = -Infinity;
    for (const { id, at } of SET.filter(p => ['boulders', 'planks', 'trunk_left', 'trunk_right'].includes(p.id))) {
      const P = greyPiece(id, at).getAttribute('position'), up = [], find = i => { while (up[i] !== i) i = up[i]; return i; }, met = new Map();
      for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(v => v.toFixed(3)).join(); if (met.has(k)) up[i] = met.get(k); else { met.set(k, i); up[i] = i; } }
      for (let i = 0; i < P.count; i += 3) for (const k of [1, 2]) up[find(i + k)] = find(i);
      const things = new Map(); for (let i = 0; i < P.count; i++) { const r = find(i), y = P.getY(i) + at[1] - sandHeight(P.getX(i) + at[0], P.getZ(i) + at[2]); things.set(r, Math.min(things.get(r) ?? Infinity, y)); }
      // (a branch grows out of its trunk: it is the lowest of each piece that counts, and for loose things all of them)
      const low = id.startsWith('trunk') ? [Math.min(...things.values())] : [...things.values()]; for (const y of low) { most = Math.max(most, y); assert.ok(y < .01, `${id}: something hangs ${(y * 100).toFixed(1)} cm over the sand`); }
    }
    console.log(`grey: ${SET.length} pieces, all by their own rules (triangles: ${told.join(', ')}); nothing hangs (the highest underside at ${(most * 100).toFixed(1)} cm)`);
  }

  // ---- out, and in again
  if (part('files')) {
    let off = 0;
    for (const piece of SET) {
      const bytes = await exportPiece(piece.id), gltf = await readSkin(bytes), slot = new SetSlot(piece, new THREE.MeshLambertMaterial(), undefined), own = new THREE.Box3().setFromObject(slot.object), top = slot.top, note = gltf.scene.children[0].userData;
      assert.deepEqual([note.piece, note.units, note.up, note.rules.length > 0], [piece.id, 'metres', '+Y', true], 'what is said of it goes along');
      // As another program may give it back: turned and scaled by its nodes, and turned back again.
      const inner = gltf.scene.children[0], q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), hold = new THREE.Group(); hold.quaternion.copy(q).invert(); hold.scale.setScalar(.01); const turn = new THREE.Group(); turn.quaternion.copy(q); turn.scale.setScalar(100); turn.add(inner); hold.add(turn); gltf.scene.add(hold);
      const report = slot.wear(gltf); assert.deepEqual([report.ok, report.errors, report.warnings, slot.dressed, slot.meshes.length], [true, [], [], true, 1], `${piece.id}: ${report.errors}`);
      slot.object.updateMatrixWorld(true); const now = new THREE.Box3().setFromObject(slot.meshes[0]); off = Math.max(off, own.min.distanceTo(now.min), own.max.distanceTo(now.max)); assert.ok(slot.meshes[0].castShadow && slot.meshes[0].receiveShadow && slot.meshes[0].material.metalness === 0);
      let given = 0; const [{ geometry, material }] = slot.meshes; for (const o of [geometry, material]) o.addEventListener('dispose', () => given++); slot.bare(); assert.deepEqual([slot.dressed, slot.meshes[0].visible, given, slot.top], [false, true, 2, top], 'back to the grey one, and the other given back'); slot.dispose();
    }
    assert.ok(off < 1e-3, `it comes back ${off} m from where it was`);
    const move = (x, y, z) => (_o, g) => g.translate(x, y, z), add = (g, x, y, z) => o => { const m = new THREE.Mesh(g.translate(x, y, z), new THREE.MeshStandardMaterial()); o.add(m); }, each = (g, f) => { const P = g.getAttribute('position'); for (let i = 0; i < P.count; i++) P.setXYZ(i, ...f(P.getX(i), P.getY(i), P.getZ(i))); };
    const no = [
      ['rock', move(0, -.2, 0), /2\d cm too low/], ['rock', move(0, .15, 0), /1\d cm too high/], ['rock', (_o, g) => each(g, (x, y, z) => [x * .9, y, z * .9]), /nothing 4\.45 m from the middle/], ['rock', (_o, g) => each(g, (x, y, z) => [x, y + (y > 4.7 ? .06 * x : 0), z]), /too (high|low)/],
      ['rock', add(new THREE.BoxGeometry(1, 2, 1), 0, 1, 6), /past the edge of its top in front/], ['rock', add(new THREE.BoxGeometry(.4, .5, .4), 1, 5.1, 3), /too high/], ['rock', (_o, g) => each(g, (x, y, z) => [x, Math.max(y, -.9), z]), /foot does not go down/],
      ['rock', (o, g) => { const P = g.getAttribute('position'), a = V(), b = V(); for (let i = 0; i < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); P.setXYZ(i, ...b.toArray()); P.setXYZ(i + 1, ...a.toArray()); } }, /faces look down/],
      ['rock', (_o, g) => g.scale(100, 100, 100), /metres are wanted/], ['net', (_o, g) => g.scale(.01, .01, .01), /metres are wanted/], ['trunk_left', (_o, g) => g.rotateX(-Math.PI / 2), /Y is to be up/],
      ['boulders', move(0, .6, 0), /hangs \d+ cm over the sand/], ['trunk_left', move(4, 0, 0), /into the sand the player walks on/], ['planks', add(new THREE.CylinderGeometry(.1, .1, 2.4), 18, .9, -4), /stands out of the flood/], ['boulders', move(0, -3, 0), /under the sand/],
      ['bank', add(new THREE.SphereGeometry(.5), 0, .2, 0), /too high/], ['bank', move(0, .8, 0), /too high/], ['buoy', move(0, -.6, 0), /stand upright round its origin/], ['buoy', move(.4, 0, 0), /stand upright round its origin/], ['rock', add(new THREE.BoxGeometry(2, 9, 2), 0, 0, -14), /further than the grey one/],
      ['bank', add(new THREE.SphereGeometry(.2, 200, 90), 3, -.6, 0), /is the most a model may have/], ['net', o => o.clear(), /no mesh/],
      ['buoy', o => { const g = new THREE.BoxGeometry(1.3, 2.2, 1.3), n = g.getAttribute('position').count; g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).fill(.25), 4)); const m = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial()), b = new THREE.Bone(); m.add(b); m.bind(new THREE.Skeleton([b])); o.add(m); }, /it has bones/],
    ];
    for (const [id, change, why] of no) { const { ok, errors } = tries(id, change); assert.ok(!ok && errors.some(e => why.test(e)), `${id} should be refused for ${why}, and is told: ${errors.join('; ') || 'nothing'}`); }
    // By the table: a good one, one that is none, one that is not there, and somebody else's.
    const data = async id => `data:model/gltf-binary;base64,${Buffer.from(await exportPiece(id)).toString('base64')}`, stands = async url => { TIDE_SET.net = url; const slot = new SetSlot(of('net'), new THREE.MeshLambertMaterial()); await slot.ready; const out = [slot.dressed, slot.meshes.filter(m => m.visible).length]; slot.dispose(); return out; };
    said.length = 0; assert.deepEqual([await stands(await data('net')), said], [[true, 1], []]); assert.deepEqual(await stands('data:model/gltf-binary;base64,AAAA'), [false, 1]); assert.equal(said.length, 1, 'a file that is none is told of'); assert.deepEqual(await stands(await data('rock')), [false, 1]);
    assert.ok(said.length === 2 && /will not do for net/.test(said[1]), `somebody else's: ${said[1]}`); delete TIDE_SET.net;
    console.log(`files: ${SET.length} out and in again, at most ${(off * 1000).toFixed(3)} mm off; ${no.length} that will not do are refused by name; a bad file leaves the grey one, and says so`);
  }

  const scene = () => ({ time: 0, round: 1, king: {}, groms: [], stools: Array.from({ length: 12 }, (_, id) => ({ id, name: String(id), kind: id < 9 ? 'log' : 'throne', r: id < 9 ? KING.stool.r : KING.throne.r, tall: id < 9 ? KING.stool.tall : KING.throne.tall, at: V(id * 7 - 40, KING.sea.race + KING.stool.out, 0), tiltX: 0, tiltZ: 0, turn: id, rim: 'plain', heat: 0, arcs: 0, cracked: 0, state: 'whole', t: 0 })),
    nuts: Array.from({ length: 3 }, (_, id) => ({ id, state: 'off', t: 0, at: V(), to: V(), spin: 0 })), waves: [], marks: [], events: [], water: { level: KING.sea.low, before: KING.sea.low, race: 0, deep: 0, fins: 0, front: null }, rider: { at: V(), v: V(), alive: true, supported: true } });

  // ---- under the flood
  if (part('sea')) {
    const set = new TideSet(), s = scene(), seen = () => set.slots.filter(o => o.object.visible).map(o => o.piece.id).join(' '), run = t => { for (let i = 0; i < t * 60; i++) set.step(1 / 60, s, false); }, all = SET.map(p => p.id).join(' ');
    set.step(0, s, true); assert.equal(seen(), all); Object.assign(s.water, { level: KING.sea.flood, deep: 1 }); run(1); assert.equal(seen(), all, 'not before the water is dark'); run(1); assert.equal(seen(), 'rock buoy');
    s.water.deep = .99; run(.1); assert.equal(seen(), all, 'and there again as soon as it is not'); s.water.deep = 1; set.step(0, s, true); assert.equal(seen(), 'rock buoy', 'at once, at the start of a round in the flood');
    s.water.level = .5; run(.1); assert.ok(/trunk_left.*net/.test(seen()), `what stands out of the water is there: ${seen()}`); set.dispose(); console.log(`sea: ${SET.length} pieces over the sand, 2 in the flood and the race`);
  }

  // ---- what goes to pieces
  if (part('logs')) {
    const told = [];
    for (const spec of RIGS) {
      const body = greyBody(spec), g = body.geometry(), P = g.getAttribute('position'), J = g.getAttribute('skinIndex'), F = g.index.array, by = new Map(), [a, b, c] = [V(), V(), V()], n = V();
      for (let i = 0; i < F.length; i += 3) { a.fromBufferAttribute(P, F[i]); b.fromBufferAttribute(P, F[i + 1]); c.fromBufferAttribute(P, F[i + 2]); const o = by.get(J.getX(F[i])) ?? { open: V(), holds: 0 }; by.set(J.getX(F[i]), o); o.holds += a.dot(n.crossVectors(b, c)) / 6; o.open.addScaledVector(n.crossVectors(b.sub(a), c.sub(a)), .5); }
      // (what is closed has as much of it looking one way as the other)
      for (const [j, o] of by) assert.ok(o.open.length() < 1e-5 && o.holds > 0, `${spec.id}: piece ${j} is open by ${o.open.length().toExponential(1)} m2`); told.push(`${spec.id} ${by.size}`);
      const raw = handoff(spec.id).apart, names = body.pieces.map(p => raw.includes(p.part)); assert.ok(names.includes(true) && names.lastIndexOf(false) < names.indexOf(true), `${spec.id}: its raw faces come last, and nothing but them`);
    }
    const props = new TideProps(), s = scene(), inside = o => { const list = []; o.thing.set.object.traverseVisible(m => { if (m.isMesh) for (const p of [m.material].flat()) if (/_ours$/.test(p.name) && p.visible) list.push(p.name); }); return list.length; };
    for (const nut of s.nuts) { nut.state = 'held'; nut.at.set(0, 12, -10); }
    const step = () => { props.update(1 / 60, s); props.present(1, s); }; props.cut(s); step(); const bodies = [props.logs[2], props.logs[10], props.nuts[1]];
    assert.deepEqual(bodies.map(inside), [0, 0, 0], 'nothing of the inside of what is whole'); s.stools[2].cracked = .4; s.stools[10].state = 'broken'; s.nuts[1].state = 'burst'; step(); assert.deepEqual(bodies.map(inside), [1, 1, 1], 'and all of it once it cracks');
    Object.assign(s.stools[2], { cracked: 0 }); Object.assign(s.stools[10], { state: 'whole' }); s.nuts[1].state = 'held'; step(); assert.deepEqual(bodies.map(inside), [0, 0, 0], 'whole again');
    // In a skin they are what has the material of that name.
    const spec = RIGS[0], gltf = await readSkin(await exportRig(spec)); gltf.scene.traverse(m => { if (m.isSkinnedMesh) { const own = m.clone(); own.material = m.material.clone(); own.material.name = `${spec.id}_ours`; own.skeleton = m.skeleton; m.parent.add(own); own.bindMatrix = m.bindMatrix; } });
    assert.ok(bodies[0].thing.slot.wear(gltf).ok); step(); const worn = bodies[0].thing.slot.meshes; assert.deepEqual(worn.map(m => m.visible), [true, false]); s.stools[2].state = 'broken'; step(); assert.deepEqual(worn.map(m => m.visible), [true, true]);
    props.dispose(); console.log(`logs: ${told.join(', ')} pieces, each of them closed; their insides are drawn only once they are to be seen, grey and in a skin`);
  }

  if (part('burst')) {
    const props = new TideProps(), s = scene(), nut = s.nuts[0], log = s.stools[5], [body] = props.nuts; s.water.level = KING.sea.race; props.cut(s); const from = V(1, 14, -12), way = V(); nut.to.copy(log.at);
    for (let i = 0; i <= 60; i++) { nut.state = 'air'; nut.t = i / 60; nut.at.lerpVectors(from, log.at, nut.t); nut.spin += .15; props.update(1 / 60, s); } nut.state = 'burst'; nut.t = 0; nut.at.copy(log.at); let far = 0, sides, milk = 0;
    for (let i = 0; i < 40; i++) { log.at.x += .05; props.update(1 / 60, s); props.present(1, s); milk = Math.max(milk, props.rims.geometry.instanceCount); nut.t += 1 / 60; const out = body.thing.pieces.map(p => way.copy(p.at).sub(nut.at).setY(0).length()); if (body.thing.pieces.every(p => p.at.y > log.at.y - .3)) { far = Math.min(...out); sides = body.thing.pieces.map(p => Math.atan2(p.at.x - nut.at.x, p.at.z - nut.at.z)).sort((a, b) => a - b); } }
    const gaps = sides.map((a, i) => (i ? a - sides[i - 1] : a - sides[3] + Math.PI * 2)); assert.ok(far > 2.2, `its shell gets only ${far.toFixed(2)} m from where it struck, and it hits 2.6 m round`); assert.ok(Math.max(...gaps) < 2.3, `its shell goes to one side: ${gaps.map(v => v.toFixed(1))}`); assert.equal(milk, 1, 'its milk is on the log');
    // (what bursts in the water spills nothing)
    nut.state = 'off'; props.update(1 / 60, s); nut.state = 'burst'; nut.t = 0; nut.at.set(0, 3, 9); props.update(1 / 60, s); props.present(1, s); assert.equal(props.rims.geometry.instanceCount, 0); props.dispose();
    console.log(`burst: a quarter to every side, ${far.toFixed(1)} m out before it falls below the top of the log; its milk goes along with the log`);
  }

  if (part('table')) {
    const told = [];
    for (const [id, url] of Object.entries(TIDE_SET)) {
      const path = join(root, 'public', url); assert.ok(of(id), `TIDE_SET names ${id}, and there is no such piece`); assert.ok(existsSync(path), `${url} is not under public/`); const bytes = readFileSync(path);
      // (nothing is drawn here: its pictures are left where they are)
      globalThis.createImageBitmap ??= async () => ({ width: 1, height: 1, close() { /* nothing */ } }); const { report } = tryPiece(of(id), (await readSkin(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))).scene);
      assert.ok(report.ok, `${url}: ${report.errors.join('; ')}`); told.push(`${id} ${report.triangles} triangles${report.warnings.length ? ` (${report.warnings.join('; ')})` : ''}`);
    }
    console.log(`table: ${told.join(', ') || 'none in it yet, all of it is grey'}`);
  }
  console.log('PASS what King Tide\'s fight is played round');
} finally { console.warn = warn; await Promise.race([server.close(), new Promise(done => setTimeout(done, 3000))]); }
process.exit(0);
