import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { createServer } from 'vite';

// The rigs of King Tide, and the way in for a skin. No level and no screen; about half a minute.
//
//   rigs   what each is made of: bones that stand as they are bound, inverses, weights, pieces that are closed and the right side out, no more triangles than its skin may have, the
//          places the fight asks for where they should be; and every joint by the name, the parent and the place it is pinned at in tools/king-tide/rigs.json. A skin hangs on
//          those. One that is moved or renamed breaks every skin there is, so that it may only be done together with a new TIDE_CONTRACT (src/boss/tideBones.ts):
//            node tools/test-tide-rigs.mjs --pin
//   files  a bind pose taken out and put on again as every modelling program may have mangled it on the way; and what does not fit is refused, by name
//   judge  what the joints of a rigged file do not tell: points that hang on nothing, a mesh that is not bound, that is too big, elsewhere or inside out, left for right, our own grey body still in it
//   fit    a model without bones, all of one piece, turned, of another size and in a pose of its own, its arms beside its belly: brought on to the king and a grom; eyes in the place of its own, or where it has
//          none, and lids of its colour; a log that is cut up, its top level, and what stands on it told of; small things that are not to be called lost; and a model of many parts that comes out as one
//   out    the pictures: four sides on a sheet, no eyes, room for ours in what is asked for, and words for the sheet and for a single picture
//   skins  whatever TIDE_SKINS (src/boss/tideSkin.ts) names is there, and fits
const PARTS = ['rigs', 'files', 'judge', 'fit', 'out', 'skins'], pin = process.argv.includes('--pin'), only = process.argv.slice(2).filter(a => !a.startsWith('--')).flatMap(a => a.split(',')),
  part = name => pin ? name === 'rigs' : !only.length || only.includes(name);
assert.ok(only.every(name => PARTS.includes(name)), `parts, with commas between them: ${PARTS.join(', ')}`);

const root = fileURLToPath(new URL('../', import.meta.url)), PINNED = join(root, 'tools/king-tide/rigs.json'), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  Q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)), cm = d => `${(d * 100).toFixed(1)} cm`;
// (what a browser has, and the exporter and the loader want)
globalThis.ProgressEvent ??= class extends Event { };
globalThis.FileReader ??= class { readAsArrayBuffer(blob) { void blob.arrayBuffer().then(b => { this.result = b; this.onloadend?.(); }); }
readAsDataURL(blob) { void blob.arrayBuffer().then(b => { this.result = `data:application/octet-stream;base64,${Buffer.from(b).toString('base64')}`; this.onloadend?.(); }); } };
globalThis.self ??= globalThis;
const server = await createServer({ root, appType: 'custom', logLevel: 'error', cacheDir: join(tmpdir(), 'king-tide-rigs'), server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] } });
let failed = 0; const bad = (what, how = '') => { failed++; console.log(`  NOT RIGHT  ${what} ${how}`); };
try {
  const load = file => server.ssrLoadModule(`/src/boss/${file}.ts`), RIGS = [];
  for (const file of ['tideKing', 'tideGromView', 'tideProps']) RIGS.push(...(await load(file)).RIGS);
  const { BoneSet, TIDE_CONTRACT } = await load('tideBones'), { rigPlan } = await load('tideProxy'), { TIDE_SKINS, SkinSlot, exportRig, fitSkin, greyBody, readSkin } = await load('tideSkin'), { handoff, LIMIT, amount } = await load('tideRigNotes'), { faults, lies, sheetOf, tops } = await load('tideStrain');
  const rig = id => RIGS.find(r => r.id === id);
  // (what is in the table is looked at in the end, and by itself: till then it is all grey)
  const worn = { ...TIDE_SKINS }; for (const id of Object.keys(worn)) delete TIDE_SKINS[id];
  /** Every point of a skin as its bones stand now. */
  const skinned = (mesh, set) => {
    const P = mesh.geometry.getAttribute('position'), J = mesh.geometry.getAttribute('skinIndex'), W = mesh.geometry.getAttribute('skinWeight'),
      mats = set.p.map((p, i) => new THREE.Matrix4().compose(p, set.q[i], set.s[i]).multiply(set.plan.inverses[i]).multiply(mesh.bindMatrix)), out = new Float32Array(P.count * 3), v = V(), s = V(), t = V();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); s.set(0, 0, 0); for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (w) s.addScaledVector(t.copy(v).applyMatrix4(mats[J.getComponent(i, k)]), w); }
      s.toArray(out, i * 3);
    }
    return out;
  };
  const apart = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - b[i])); return d; };
  /** Every joint turned a little, every leaf squashed. */
  const posed = set => { set.begin(); set.plan.table.forEach((s, i) => { if (s.kind === 'vol') set.swell(s.id, 1.15, .75, 1.1);
  else if (i && s.kind === 'bone') set.turn(s.id, .22 * Math.sin(i * 1.7), .2 * Math.cos(i * 2.3), .18 * Math.sin(i)); }); set.commit(); set.snap(); };

  // ---- what each is made of ------------------------------------------------------------------------------------------------------
  if (part('rigs')) {
    /** Faces that are closed only together: a lid and its lining, a hat's brim, and a log, whose six wedges are each a top, a side, a foot and two raw faces. */
    const OPEN = { grom: ['lid'], hat_bucket: ['seam', 'brim'], stool: ['top', 'edge', 'bark', 'foot', 'split'], throne_log: ['top', 'edge', 'bark', 'foot', 'split'], coconut: ['husk', 'meat', 'edge'] };
    /** What the fight, the lens or another rig asks for by name; and how far off the grey skin it may be, where it has to be on it (m). */
    const PLACES = {
      king: { socket_crown: .02, socket_navel: .06, sole_l: .01, sole_r: .01, palm_l: .12, palm_r: .12, socket_belly: null, socket_band: null, grip_l: null, grip_r: null, socket_mouth: null, socket_nape: null,
        socket_seat: null, ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`socket_piece_0${i + 1}`, null])) },
      staff: { socket_head: null, socket_tip: .05, bell: null }, grom: { socket_headgear: null, socket_crown: .03, eye_l: null, eye_r: null, socket_sole_l: .01, socket_sole_r: .01 } };
    assert.equal(new Set(RIGS.map(r => r.id)).size, RIGS.length, 'no two rigs have the same id'); assert.ok(RIGS.length >= 19, 'none has gone');
    const table = Object.fromEntries(RIGS.map(({ id, joints, size = 1 }) => [id, joints.map(j => `${j.id} ${j.parent ?? '-'} ${j.kind} ${j.head.map(v => +(v * size).toFixed(4)).join(' ')}`)]));
    for (const spec of RIGS) {
      const { id } = spec, plan = rigPlan(spec), body = greyBody(spec), g = body.geometry(), P = g.getAttribute('position').array, N = g.getAttribute('normal').array, F = g.index.array,
        J = g.getAttribute('skinIndex').array, W = g.getAttribute('skinWeight').array, set = new BoneSet(plan), note = handoff(id), used = new Set();
      set.object.updateMatrixWorld(true); let stands = 0, inverse = 0;
      plan.table.forEach((s, i) => {
        const b = plan.bind.get(s.id), one = b.clone().multiply(plan.inverses[i]).elements;
        b.elements.forEach((e, k) => { stands = Math.max(stands, Math.abs(e - set.bones[i].matrixWorld.elements[k])); inverse = Math.max(inverse, Math.abs(one[k] - (k % 5 ? 0 : 1))); });
      });
      if (stands > 1e-6 || inverse > 1e-6) bad(id, `its bones do not stand as they are bound (${stands.toExponential(1)}, ${inverse.toExponential(1)})`);
      const off = apart(skinned({ geometry: g, bindMatrix: new THREE.Matrix4() }, set), P); if (off > 1e-5) bad(id, `it is bound ${cm(off)} from where it was written`);
      for (let i = 0; i < W.length; i += 4) { const sum = W[i] + W[i + 1] + W[i + 2] + W[i + 3]; if (Math.abs(sum - 1) > 1e-5) { bad(id, `a point's weights are ${sum}`); break; } }
      for (let i = 0; i < J.length; i++) if (W[i] > 0) used.add(J[i]);
      for (const [i, s] of plan.table.entries()) {
        if (used.has(i) && (s.kind === 'socket' || s.kind === 'root')) bad(id, `${s.id} carries skin`); if (s.kind === 'vol' && !used.has(i)) bad(id, `nothing is painted to ${s.id}`);
        if (/_l(_|$)/.test(s.id)) {
          const o = plan.index.get(s.id.replace(/_l(?=_|$)/, '_r')); if (o === undefined || V(...s.head).setX(-s.head[0]).distanceTo(V(...plan.table[o].head)) > 1e-6) bad(id, `${s.id} has no other side`);
        }
      }
      // Each piece closed (every edge is met once each way) and the right side out, and no point that looks into it.
      const key = i => [0, 1, 2].map(k => Math.round(P[i * 3 + k] * 2e4)).join(), open = new Set(); let inward = 0, against = 0, whole = 0; const a = V(), b = V(), c = V(), n = V();
      for (const piece of body.pieces) {
        const edges = new Map(); let volume = 0;
        for (let i = piece.from; i < piece.to; i += 3) {
          a.fromArray(P, F[i] * 3); b.fromArray(P, F[i + 1] * 3); c.fromArray(P, F[i + 2] * 3); volume += a.dot(n.crossVectors(b, c)) / 6; n.crossVectors(b.sub(a), c.sub(a));
          if (n.length() > 1e-9) { const look = V(); for (let k = 0; k < 3; k++) look.add(b.fromArray(N, F[i + k] * 3)); if (look.dot(n) < 0) against++; }
          for (let k = 0; k < 3; k++) { const u = key(F[i + k]), v = key(F[i + (k + 1) % 3]); if (u !== v) { const e = u < v ? `${u}|${v}` : `${v}|${u}`; edges.set(e, (edges.get(e) ?? 0) + (u < v ? 1 : -1)); } }
        }
        whole += volume; if ([...edges.values()].some(Boolean)) open.add(piece.part); else if (volume <= 0) inward++;
      }
      if (inward || whole <= 0) bad(id, `${inward} of its pieces are inside out`); if (against) bad(id, `${against} faces look the other way`); const more = [...open].filter(p => !OPEN[id]?.includes(p));
      if (more.length) bad(id, `open: ${more.join(', ')}`);
      if (body.triangles > note.budget || note.budget > LIMIT) bad(id, `${body.triangles} grey triangles, and its skin is to have ${note.budget}`);
      if (!note.squash || !note.holds || !note.seen) bad(id, 'nothing is said of it in tideRigNotes.ts');
      for (const j of note.own) if (!plan.index.has(j)) bad(id, `tideRigNotes.ts speaks of ${j}, and there is none`);
      for (const [name, most] of Object.entries(PLACES[id] ?? {})) {
        const m = plan.bind.get(name); if (!m) { bad(id, `${name} is gone, and the fight asks for it`); continue; } if (most === null) continue; const at = V().setFromMatrixPosition(m);
        let least = /sole/.test(name) ? Math.abs(at.y) : Infinity;
        if (least === Infinity) for (let i = 0; i < F.length; i += 3) least = Math.min(least,
          new THREE.Triangle(a.fromArray(P, F[i] * 3), b.fromArray(P, F[i + 1] * 3), c.fromArray(P, F[i + 2] * 3)).closestPointToPoint(at, n).distanceTo(at));
        if (least > most) bad(id, `${name} is ${cm(least)} off his skin`);
      }
      set.dispose(); g.dispose();
    }
    // The guide says of each what it is.
    const guide = new Map(readFileSync(join(root, 'docs/KING_TIDE_SKINNING.md'), 'utf8').split('\n').map(l => /^\| `(\w+)` \| ([^|]+) \| ([^|]+) \| ([^|]+) \|(.*)/.exec(l)).filter(Boolean).flatMap(m => [[m[1], m.slice(2, 5).join(' | ')], [`${m[1]} stood`, m[5]]]));
    for (const { id, ...spec } of RIGS) {
      const g = greyBody({ id, ...spec }).geometry(), note = handoff(id),
        says = `${g.boundingBox.getSize(V()).toArray().map(v => v.toFixed(2)).join(' × ')} | ${note.budget.toLocaleString('en-US')} | ${note.many}`;
      if (note.stood && !guide.get(`${id} stood`)?.includes(`${note.stood.reach.toFixed(2)} m`)) bad(id, `docs/KING_TIDE_SKINNING.md does not say that its top is to be level out to ${note.stood.reach.toFixed(2)} m`);
      g.dispose(); if (guide.get(id) !== says) bad(id, `docs/KING_TIDE_SKINNING.md has "${guide.get(id) ?? 'nothing'}", and it is "${says}"`);
    }
    // The joints, as they are pinned.
    const was = existsSync(PINNED) ? JSON.parse(readFileSync(PINNED, 'utf8')) : null, breaks = [], added = [];
    for (const [id, joints] of Object.entries(was?.rigs ?? {})) { const now = new Map((table[id] ?? []).map(l => [l.split(' ')[0], l])); if (!now.size) { breaks.push(`the rig ${id} is gone`); continue; }
    for (const l of joints) { const name = l.split(' ')[0], other = now.get(name); if (!other) breaks.push(`${id}: ${name} is gone, or has another name`);
    else if (other !== l) {
      const [p, q] = [l, other].map(x => x.split(' ')), d = V(...p.slice(3).map(Number)).distanceTo(V(...q.slice(3).map(Number)));
      breaks.push(`${id}: ${name} ${d > 1e-4 ? `has moved ${cm(d)}` : p[1] !== q[1] ? `hangs from ${q[1]} and not from ${p[1]}` : `is a ${q[2]} and not a ${p[2]}`}`);
    } }
    const known = new Set(joints.map(l => l.split(' ')[0])); for (const name of now.keys()) if (!known.has(name)) added.push(`${id}: ${name}`); }
    for (const id of Object.keys(table)) if (was && !was.rigs[id]) added.push(`the rig ${id}`);
    if (pin) {
      if (breaks.length && was.contract >= TIDE_CONTRACT) {
        for (const b of breaks.slice(0, 12)) bad('', b);
        console.log(`  Skins made on the old rigs no longer fit these. If that is meant, raise TIDE_CONTRACT in src/boss/tideBones.ts to ${was.contract + 1} first, and pin again.`);
      }
      else {
        writeFileSync(PINNED,
          `${JSON.stringify({
            about: 'Every joint of King Tide\'s rigs: its name, its parent, its kind and where it is bound (m). Finished skins hang on these; tools/test-tide-rigs.mjs holds the rigs to them.',
            contract: TIDE_CONTRACT, rigs: table },
            null, 1)}\n`);
        console.log(`pinned: ${RIGS.length} rigs, ${Object.values(table).flat().length} joints, contract ${TIDE_CONTRACT}`);
      }
    } else {
      if (!was) bad('rigs.json', 'is not there: node tools/test-tide-rigs.mjs --pin'); else if (was.contract !== TIDE_CONTRACT) bad('rigs.json', `is of contract ${was.contract}, and the rigs are of ${TIDE_CONTRACT}: pin it anew`);
      for (const b of breaks.slice(0, 12)) bad('', `${b}. Every skin made on it is broken by that: put it back; or raise TIDE_CONTRACT in src/boss/tideBones.ts, and pin it anew (--pin).`);
      for (const a of added.slice(0, 6)) bad('', `${a} is new: pin it (--pin). No skin is broken by one that is added.`);
      console.log(`rigs: ${RIGS.length}, with ${Object.values(table).flat().length} joints, where they are pinned; the grey bodies ${RIGS.map(r => greyBody(r).triangles).reduce((s, n) => s + n, 0).toLocaleString('en-US')} triangles in all`);
    }
  }

  // ---- out of here, through somebody else's program, and in again ---------------------------------------------------------------------
  if (part('files')) {
    const turned = i => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i * .7, i * 1.3, i * .4)), index = s => s.geometry.getAttribute('skinIndex'),
      renumber = (s, to) => { const J = index(s); for (let i = 0; i < J.count; i++) for (let k = 0; k < 4; k++) J.setComponent(i, k, to(J.getComponent(i, k))); };
    /** One that carries skin, in the middle of things: that is the one that is tampered with. */
    const victim = s => {
      const J = index(s), W = s.geometry.getAttribute('skinWeight'), sums = s.skeleton.bones.map(() => 0);
      for (let i = 0; i < J.count; i++) for (let k = 0; k < 4; k++) sums[J.getComponent(i, k)] += W.getComponent(i, k); return sums.indexOf(Math.max(...sums));
    };
    const WAYS = {
      'as it went': () => { /* nothing */ },
      'axes turned': s => s.skeleton.boneInverses.forEach((m, i) => m.premultiply(turned(i))),
      'joints in another order': s => { const n = s.skeleton.bones.length; renumber(s, j => n - 1 - j); s.skeleton.bones.reverse(); s.skeleton.boneInverses.reverse(); },
      'centimetres, Z up, axes turned': s => {
        const m = new THREE.Matrix4().makeRotationX(Math.PI / 2).multiply(new THREE.Matrix4().makeScale(100, 100, 100)), back = m.clone().invert(); s.geometry.applyMatrix4(m);
        s.skeleton.boneInverses.forEach((b, i) => b.multiply(back).premultiply(turned(i)));
      },
      'sockets thrown away': s => {
        const { bones, boneInverses } = s.skeleton, keep = bones.map((_, i) => i).filter(i => !/^(socket_|grip_|palm_|sole_)/.test(bones[i].name)), to = new Map(keep.map((i, k) => [i, k]));
        renumber(s, j => to.get(j) ?? 0); s.skeleton.bones = keep.map(i => bones[i]); s.skeleton.boneInverses = keep.map(i => boneInverses[i]);
      },
      'NO: a joint 6 cm off': s => { const i = victim(s); s.skeleton.boneInverses[i].premultiply(new THREE.Matrix4().makeTranslation(.06, 0, 0)); return s.skeleton.bones[i].name; },
      'NO: a joint renamed': s => { const b = s.skeleton.bones[victim(s)], was = b.name; b.name = `${was}.001`; return was; },
      'NO: a point without weights': s => { const w = s.geometry.getAttribute('skinWeight'); for (let k = 0; k < 4; k++) w.setComponent(7, k, 0); return 'no weights'; },
    };
    let worst = 0, tried = 0;
    for (const spec of RIGS) {
      const bytes = await exportRig(spec), grey = new BoneSet(rigPlan(spec)), slot = new SkinSlot(spec, grey), all = ['king', 'grom', 'staff', 'crown_03', 'hat_bucket'].includes(spec.id); posed(grey);
      const ours = skinned(slot.meshes[0], grey);
      for (const [name, mangle] of Object.entries(WAYS)) {
        const no = name.startsWith('NO'); if (!all && !['as it went', 'joints in another order'].includes(name)) continue;
        const gltf = await readSkin(bytes.slice(0)); let mesh = null; gltf.scene.traverse(o => { if (o.isSkinnedMesh) mesh = o; }); const who = mangle(mesh); if (/renamed/.test(name)) gltf.parser = undefined;
        const set = new BoneSet(rigPlan(spec)), other = new SkinSlot(spec, set), report = other.wear(gltf); tried++;
        if (no) { if (report.ok || other.dressed || !report.errors.some(e => e.includes(who))) bad(spec.id, `${name}: ${report.ok ? 'it was put on all the same' : `refused, but not by its name: ${report.errors.join('; ')}`}`); }
        else if (!report.ok) bad(spec.id, `${name}: refused: ${report.errors.join('; ')}`);
        else {
          posed(set); const d = apart(ours, skinned(other.meshes[0], set)); worst = Math.max(worst, d); if (d > 1e-4) bad(spec.id, `${name}: ${cm(d)} off`);
          if (report.missing.length || report.extra.length) { if (!/sockets/.test(name)) bad(spec.id, `${name}: ${report.missing.length} joints lost, ${report.extra.length} strange ones`); }
        }
        other.dispose(); set.dispose();
      }
      slot.dispose(); grey.dispose();
    }
    // By the road the game takes: a line in the table. And one that is not there, or does not fit: the grey stays on, with one word about it.
    { const spec = rig('coconut'), set = new BoneSet(rigPlan(spec)), warn = console.warn, said = []; console.warn = (...a) => said.push(a.join(' ')); try {
      const wears = async url => {
        TIDE_SKINS.coconut = url; const slot = new SkinSlot(spec, set); await slot.ready; const out = { dressed: slot.dressed, seen: slot.meshes.filter(m => m.visible).length }; slot.dispose(); return out;
      },
        data = async s => `data:model/gltf-binary;base64,${Buffer.from(await exportRig(rig(s))).toString('base64')}`;
      const good = await wears(await data('coconut')); assert.deepEqual([good.dressed, said.length], [true, 0], `a skin in the table is worn: ${said}`);
      {
        const slot = new SkinSlot(spec, set), gltf = await readSkin(await exportRig(spec)),
          dress = m => { gltf.scene.traverse(o => { if (o.isMesh) o.material = m; }); assert.ok(slot.wear(gltf).ok); return slot.meshes[0].material; };
        assert.equal(dress(new THREE.MeshStandardMaterial({ metalness: 1 })).metalness, 0, 'nothing here is of metal');
        assert.ok(dress(new THREE.MeshBasicMaterial({ transparent: true })).isMeshStandardMaterial, 'what is to be left unlit is lit all the same');
        assert.equal(slot.meshes[0].material.transparent, false, 'and nobody is of glass'); slot.dispose();
      }
      const none = await wears('data:model/gltf-binary;base64,AAAA'); assert.deepEqual([none.dressed, none.seen, said.length], [false, 1, 1], 'a file that is none');
      const wrong = await wears(await data('grom')); assert.deepEqual([wrong.dressed, wrong.seen, said.length], [false, 1, 2], 'somebody else\'s skin');
    } finally { console.warn = warn; delete TIDE_SKINS.coconut; set.dispose(); } }
    console.log(`files: ${tried} times out and in again, at the most ${worst.toExponential(1)} m off; what does not fit is refused by name, and the grey stays on`);
  }

  // ---- what its joints do not tell -----------------------------------------------------------------------------------------------------------
  if (part('judge')) {
    /** A file as it was written, with something in it changed: what it says of itself, and the numbers of its first mesh. */
    const changed = (bytes, change) => {
      const all = new Uint8Array(bytes), n = new DataView(bytes).getUint32(12, true), json = JSON.parse(new TextDecoder().decode(all.subarray(20, 20 + n))), bin = all.slice(28 + n), p = json.meshes[0].primitives[0];
      const of = i => { const a = json.accessors[i], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType]; return new T(bin.buffer, (json.bufferViews[a.bufferView].byteOffset ?? 0) + (a.byteOffset ?? 0), a.count * { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type]); };
      change({ json, P: of(p.attributes.POSITION), N: of(p.attributes.NORMAL), J: of(p.attributes.JOINTS_0), W: of(p.attributes.WEIGHTS_0), F: of(p.indices) }); const text = new TextEncoder().encode(JSON.stringify(json)), long = text.length + (4 - text.length % 4) % 4,
        out = new Uint8Array(28 + long + bin.length), head = new DataView(out.buffer); [0x46546c67, 2, out.length, long, 0x4e4f534a].forEach((v, i) => head.setUint32(i * 4, v, true)); out.fill(32, 20, 20 + long); out.set(text, 20); head.setUint32(20 + long, bin.length, true); head.setUint32(24 + long, 0x004e4942, true); out.set(bin, 28 + long);
      return out.buffer;
    };
    const told = [];
    for (const id of ['king', 'grom']) {
      const spec = rig(id), plan = rigPlan(spec), grey = await exportRig(spec), at = name => plan.index.get(name), swap = plan.table.map(s => plan.index.get(s.id.replace(/_(l|r)(?=_|$)/, (_, S) => S === 'l' ? '_r' : '_l')) ?? plan.index.get(s.id));
      // A skin of somebody's own: a finger thicker than the grey body all over.
      const skin = changed(grey, ({ P, N }) => { for (let i = 0; i < P.length; i++) P[i] += N[i] * (id === 'king' ? .015 : .005); }), tried = async bytes => fitSkin(plan, await readSkin(bytes)), on = joint => ({ J, W }) => { for (let v = 0; v < 25; v++) { J.set([at(joint), 0, 0, 0], v * 4); W.set([1, 0, 0, 0], v * 4); } };
      // What is refused outright, and in what words.
      for (const [name, change, ...words] of [
        ['points without weights', ({ J, W }) => { W.fill(0, 0, 100); J.fill(0, 0, 100); }, '25 points', 'no weights'],
        // (three hands each of those to whichever joint is written first in it, and that may be a hand)
        ['points without weights, in a file that begins with another joint', ({ J, W }) => { W.fill(0, 0, 100); for (let v = 0; v < 25; v++) J.set([at('hand_l'), 0, 0, 0], v * 4); }, '25 points', 'no weights'],
        ['points on a socket', on(id === 'king' ? 'socket_crown' : 'socket_headgear'), '25 points', 'socket_'], ['points on the root', on('root'), '25 points', 'root'],
        ['a mesh that is not bound', ({ json }) => { for (const o of json.nodes) delete o.skin; }, 'not bound'],
        ['twenty joints with other names', ({ json }) => { for (const o of json.nodes) o.name = o.name.replace(/^(upper|lower)arm_(.*)$|^(thigh|calf)_(.*)$/, '$1$3.$2$4').replace(/^(\w+)\.(l|r)$/, (_, n, S) => `${n}.${S.toUpperCase()}`); }, 'renamed']]) {
        const { report } = await tried(changed(skin, change)), said = report.errors.join('; '); if (report.ok || !words.every(w => said.includes(w)) || report.errors.length > 1) bad(id, `${name}: ${report.ok ? 'taken all the same' : `refused with "${said}"`}`);
        if (name.includes('not bound') && !(report.foreign && report.unbound)) bad(id, 'our joints are in the file, and nobody says so');
      }
      { const { report } = await tried(changed(skin, ({ json }) => { json.meshes.push({ primitives: [{ attributes: { POSITION: json.meshes[0].primitives[0].attributes.POSITION }, indices: json.meshes[0].primitives[0].indices }] }); json.nodes.push({ name: 'Eyeballs', mesh: 1 }); json.scenes[0].nodes.push(json.nodes.length - 1); }));
        if (!report.ok || !report.stiff.includes('Eyeballs') || !report.warnings.some(w => w.includes('Eyeballs'))) bad(id, `a part of it that hangs on nothing is left out, and it says "${[...report.errors, ...report.warnings].join('; ')}"`); }
      // What fits by its joints, and is wrong all the same.
      const own = (await tried(grey)).meshes.map(sheetOf), says = async (change, more = []) => { const { report, meshes } = await tried(changed(skin, change)); assert.ok(report.ok, `${id}: ${report.errors}`); return faults(spec, lies(spec, [...meshes.map(sheetOf), ...more])).filter(f => f.bad).map(f => f.text); };
      for (const [name, word, change, more] of [
        ['as it is', null, () => { /* nothing */ }],
        // (a head of hair makes the box round it bigger, and not him)
        ['a hand bigger all over, and with a topknot', null, ({ P }) => { let top = 0; for (let i = 1; i < P.length; i += 3) top = Math.max(top, P[i]); for (let i = 0; i < P.length; i += 3) { const knot = P[i + 1] > top * .985 ? top * .14 : 0; for (let k = 0; k < 3; k++) P[i + k] *= 1.055; P[i + 1] += knot; } }], ['15 % bigger than its bones', /1[4-6] % bigger/, ({ P }) => { for (let i = 0; i < P.length; i++) P[i] *= 1.15; }], ['a fifth smaller', /(19|2[01]) % smaller/, ({ P }) => { for (let i = 0; i < P.length; i++) P[i] *= .8; }],
        ['in front of its bones', /in front of its bones/, ({ P }) => { for (let i = 2; i < P.length; i += 3) P[i] += id === 'king' ? .4 : .1; }], ['inside out', /inside out/, ({ F }) => { for (let i = 0; i < F.length; i += 3) [F[i + 1], F[i + 2]] = [F[i + 2], F[i + 1]]; }],
        ['left for right', /limb it does not lie on/, ({ J }) => { for (let i = 0; i < J.length; i++) J[i] = swap[J[i]]; }], ['with our grey body beside it', /grey body is still in it/, () => { /* nothing */ }, own]]) {
        const said = await says(change, more); if (word ? said.length !== 1 || !word.test(said[0]) : said.length) bad(id, `${name}: "${said.join(' | ') || 'nothing is wrong with it'}"`);
      }
      const alone = lies(spec, own); if (alone.grey !== 'alone' || faults(spec, alone).length) bad(id, 'our own grey body, just as it went out, is found fault with');
      told.push(id);
    }
    { const spec = rig('crown_03'), { meshes } = fitSkin(rigPlan(spec), await readSkin(changed(await exportRig(spec), ({ P }) => { for (let i = 0; i < P.length; i++) P[i] *= 2.54; }))), said = faults(spec, lies(spec, meshes.map(sheetOf))); if (!said.some(f => f.bad && /2\.5 times bigger/.test(f.text))) bad('crown_03', `made in inches: "${said.map(f => f.text).join(' ') || 'nothing is wrong with it'}"`); }
    // (a log somebody has weighted himself, with a stump left standing on it)
    for (const id of ['stool', 'throne_log']) { const spec = rig(id), { meshes } = fitSkin(rigPlan(spec), await readSkin(changed(await exportRig(spec), ({ P }) => { for (let i = 0; i < P.length; i += 3) if (P[i + 1] > -.01 && Math.hypot(P[i], P[i + 2]) < .9) P[i + 1] += .6; }))), said = faults(spec, lies(spec, meshes.map(sheetOf))); if (!said.some(f => f.bad && /level at 0 .* 60 cm too high/.test(f.text))) bad(id, `with a stump on it: "${said.map(f => f.text).join(' ') || 'nothing is wrong with it'}"`); }
    for (const spec of RIGS) { const { meshes } = fitSkin(rigPlan(spec), await readSkin(await exportRig(spec))), said = faults(spec, lies(spec, meshes.map(sheetOf))); if (said.length) bad(spec.id, `its own bind pose is found fault with: ${said.map(f => f.text).join(' ')}`); }
    console.log(`judge: ${told.join(' and ')}: what hangs on nothing is refused; and a mesh that is too big, elsewhere, inside out, left for right, or has our grey body beside it is told by its cause`);
  }

  // ---- a model without bones ------------------------------------------------------------------------------------------------------------
  if (part('fit')) {
    const { readLoose, place, fit, grown } = await load('tideFit'), { skinFile, draws } = await load('tideHandoff'), { seat } = await load('tideSetNotes'), { Surface, facings, closedParts } = await load('tideSurface');
    /** As a generator would have it: a grey body in some pose with everything on it melted into one closed skin. `keep`: only these parts of it. */
    const melted = (spec, pose, fine, keep = () => true) => {
      const body = greyBody(spec), g = body.geometry(), F = Uint32Array.from(g.index.array), set = new BoneSet(rigPlan(spec)); set.begin(); pose(set); set.commit(); set.snap();
      const from = skinned({ geometry: g, bindMatrix: new THREE.Matrix4() }, set), size = g.boundingBox.getSize(V()).length(), skin = melt(from, F, closedParts(from, F, body.pieces.filter(keep)), size / fine);
      return { skin, from, F, size, bind: g.getAttribute('position').array, J: g.getAttribute('skinIndex').array, W: g.getAttribute('skinWeight').array };
    };
    /** Lying askew in a file of its own, with no more said of it than that. */
    const file = ({ P, F, N }, m) => {
      const mesh = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(P, 3)).setIndex(new THREE.BufferAttribute(F, 1)), new THREE.MeshStandardMaterial()),
        scene = new THREE.Group();
      if (N) mesh.geometry.setAttribute('normal', new THREE.BufferAttribute(N, 3)); mesh.applyMatrix4(m); scene.add(mesh); return { scene };
    };
    const askew = (size, x, y, z) => new THREE.Matrix4().compose(V(1.3, -.4, 2.1), Q(x, y, z), V(size, size, size));
    /** His arms hang down beside his belly, further than ours; his legs are apart; and he is built a little otherwise. */
    const slack = down => set => {
      for (const [S, k] of [['l', 1], ['r', -1]]) {
        set.turn(`upperarm_${S}`, .08, 0, -down * k); set.turn(`lowerarm_${S}`, .05, -.1 * k, .06 * k, 1.04); set.turn(`thigh_${S}`, -.03, 0, .08 * k); set.turn(`calf_${S}`, .05, 0, -.04 * k, .97);
      }
      set.turn('head', .06, .05, 0, 1.03); for (const v of ['belly_vol', 'pelvis_vol']) if (set.has(v)) set.swell(v, 1.06, 1, 1.06);
    },
      told = [];
    for (const [id, down, m, fine] of [['king', .42, askew(.17, Math.PI / 2 + .05, 0, 2.1), 105], ['grom', .4, askew(100, .04, -2.6, .03), 80]]) {
      const spec = rig(id), plan = rigPlan(spec), { skin, from, F, size, bind, J, W } = melted(spec, slack(down), fine), gltf = file(skin, m), model = readLoose(gltf), put = place(spec, model),
        out = fit(spec, model, put.matrix, { bend: true, fixed: false, eyes: false }), [sheet] = out.sheets, own = new Surface(from, facings(from, F), F), N = facings(skin.P, skin.F), q = new THREE.Quaternion(), p = V(), k = V();
      put.matrix.clone().multiply(m).decompose(p, q, k);
      const off = 2 * Math.acos(Math.min(1, Math.abs(q.w))) * 180 / Math.PI; if (off > 5) bad(id, `it is ${off.toFixed(0)}° from upright and to the front`);
      // For each of its points: where on the grey body it is, and so which limb it is of, and where that lies in the bind pose.
      const limbs = plan.limbs.map(l => { const j = plan.index.get(l.upper); return new Set([j, ...plan.below[j]]); }), count = skin.P.length / 3, far = [], at = V(), of = new Uint8Array(count);
      const sum = (set, J, W, v) => { let s = 0; for (let n = 0; n < 4; n++) if (set.has(J[v * 4 + n])) s += W[v * 4 + n]; return s; }, near = [];
      for (let i = 0; i < count; i++) {
        const hit = own.near(skin.P[i * 3], skin.P[i * 3 + 1], skin.P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], size, .3); near.push(hit && [0, 1, 2].map(x => [F[hit.face * 3 + x], [hit.a, hit.b, hit.c][x]])); if (!hit) continue;
        at.set(0, 0, 0); for (const [v, k] of near[i]) at.addScaledVector(p.fromArray(bind, v * 3), k); far.push(at.distanceTo(p.fromArray(sheet.P, i * 3)));
        limbs.forEach((set, l) => { if (near[i].reduce((s, [v, k]) => s + k * sum(set, J, W, v), 0) > .5) of[i] = l + 1; });
      }
      // Where an arm has grown on to the belly it hangs beside nobody can tell them apart. But a hand's breadth from there, along the skin, nothing of the one may go with the other: however near it is through the air.
      const next = Array.from({ length: count }, () => new Set()), rings = new Int16Array(count).fill(-1);
      for (let i = 0; i < skin.F.length; i += 3) for (let k = 0; k < 3; k++) { const a = skin.F[i + k], b = skin.F[i + (k + 1) % 3]; next[a].add(b); next[b].add(a); } let edge = [];
      for (let i = 0; i < count; i++) if ([...next[i]].some(n => of[n] !== of[i])) { rings[i] = 0; edge.push(i); }
      for (let r = 1; edge.length; r++) { const on = []; for (const i of edge) for (const n of next[i]) if (rings[n] < 0) { rings[n] = r; on.push(n); } edge = on; }
      let caught = 0, given = 0, limb = 0, beside = 0; const body = new Set(plan.table.map((_, j) => j).filter(j => !limbs.some(set => set.has(j))));
      for (let i = 0; i < count; i++) {
        if (rings[i] >= 0 && rings[i] < 6) continue; const theirs = l => sum(l ? limbs[l - 1] : body, sheet.J, sheet.W, i);
        if (of[i]) { limb++; if (theirs(of[i]) < .95) caught++; } else { beside++; if (theirs(0) < .95) given++; }
      }
      far.sort((a, b) => a - b); const half = far[far.length >> 1], most = far[Math.floor(far.length * .95)]; if (most > size * .016) bad(id, `a twentieth of it is ${cm(most)} and more from where it belongs`);
      if (limb < count * .1 || beside < count * .1) bad(id, `there is next to nothing to go by (${limb}, ${beside})`);
      if (caught) bad(id, `${caught} of ${limb} points of its limbs go with what they hang beside`); if (given) bad(id, `${given} of ${beside} points of its body go with a limb that hangs beside it`);
      let low = Infinity; for (let i = 1; i < sheet.P.length; i += 3) low = Math.min(low, sheet.P[i]); if (Math.abs(low) > size * .002) bad(id, `its soles are ${cm(low)} off the ground`);
      const held = out.report.held.filter(h => /arm/.test(h.name)), want = down * 180 / Math.PI;
      for (const h of held) if (Math.abs(h.off - want) > 6) bad(id, `the ${h.name} hung ${want.toFixed(0)}° low, and ${h.off.toFixed(0)}° were found`);
      const look = facings(sheet.P, sheet.F),
        slant = Array.from({ length: count }, (_, i) => p.fromArray(look, i * 3).angleTo(k.fromArray(sheet.N, i * 3)) * 180 / Math.PI).sort((a, b) => a - b)[Math.floor(count * .95)];
      if (slant > 10) bad(id, `it is lit as if it were still bent: ${slant.toFixed(0)}° off`);
      const back = fitSkin(plan, await readSkin(skinFile(spec, out, gltf)));
      if (!back.report.ok || back.report.warnings.length) bad(id, `the game does not take what comes of it: ${[...back.report.errors, ...back.report.warnings].join('; ')}`);
      told.push(`${id}: ${off.toFixed(1)}° off, half of it within ${cm(half)}, nearly all within ${cm(most)}; of ${limb} points of its limbs ${caught} go with what they hang beside, and of ${beside} of its body ${given} with a limb`);
      if (id === 'grom') {
        const eyes = fit(spec, model, put.matrix, { bend: true, fixed: false, eyes: true }), eye = V().setFromMatrixPosition(plan.bind.get('eye_l')), [skinOnly, ours] = eyes.sheets;
        assert.ok(ours?.ours, 'our own eyes go with it');
        const R = Math.max(...greyBody(spec).pieces.filter(o => o.part === 'eye').flatMap(o => Array.from({ length: o.to - o.from },
          (_, i) => p.fromArray(bind, F[o.from + i] * 3).setX(Math.abs(p.x)).distanceTo(eye))));
        assert.equal(eyes.report.triangles, skin.F.length / 3 + ours.F.length / 3, 'and they are counted');
        let out_ = 0; for (let i = 0; i < count; i++) { p.fromArray(skinOnly.P, i * 3); if (p.x > .1 && p.z > eye.z + R * .6 && p.distanceTo(eye) > R * .97 && p.distanceTo(eye) < R * 1.02) out_++; }
        if (out_ > 6) bad(id, `${out_} points of its own eyes are before ours`); assert.ok(fitSkin(plan, await readSkin(skinFile(spec, eyes, gltf))).report.ok, 'with our eyes in it is taken too');
      }
      { // Nobody has to ask for them. And if it has some painted on, bigger than ours and a little lower, ours are before those, and our lids have the colour of its skin and not of an eye.
        const skinned_ = [.2, .5, .35], own_ = greyBody(spec), named = i => own_.pieces.find(o => i * 3 >= o.from && i * 3 < o.to).part, C = new Float32Array(count * 3), eye = V().setFromMatrixPosition(plan.bind.get('eye_l')), big = Math.max(...own_.pieces.filter(o => o.part === 'eye').flatMap(o => Array.from({ length: o.to - o.from }, (_, i) => p.fromArray(bind, F[o.from + i] * 3).setX(Math.abs(p.x)).distanceTo(eye))));
        const white = new Uint8Array(count); for (let i = 0; i < count; i++) { let least = Infinity; for (const [v, k] of near[i] ?? []) { p.fromArray(bind, v * 3); if (k > .3) least = Math.min(least, p.setX(Math.abs(p.x)).distanceTo(eye)); } const hit = own.near(skin.P[i * 3], skin.P[i * 3 + 1], skin.P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], size, .3); white[i] = hit && (/^(eye|pupil|glint|lid)$/.test(named(hit.face)) || (/^(body|skull|cheek)$/.test(named(hit.face)) && least < big * 1.12)) ? 1 : 0; C.set(white[i] ? [.9, .9, .88] : skinned_, i * 3); }
        const painted = file(skin, m); painted.scene.children[0].geometry.setAttribute('color', new THREE.BufferAttribute(C, 3)); const seen = readLoose(painted), colour = (_m, _u, _v, to) => { to.setRGB(1, 1, 1); return true; }, by = fit(spec, seen, place(spec, seen).matrix, { bend: true, fixed: false, colour }), [face, ours] = by.sheets;
        if (!by.report.eyes || !ours?.ours) bad(id, 'it has no eyes that could move, and ours are not put in'); if (by.report.painted < .1) bad(id, `eyes are painted on it, and ${(by.report.painted * 100).toFixed(0)} % is all that is seen of them`);
        const paint = ours?.more.find(e => e.name === 'color').data ?? [], g = own_.geometry(), index = g.index.array, lid = new Set(own_.pieces.filter(o => o.part === 'lid').flatMap(o => Array.from(index.subarray(o.from, o.to)))), used = [...new Set(own_.pieces.filter(o => handoff(id).eyes.includes(o.part)).flatMap(o => Array.from(index.subarray(o.from, o.to))))]; g.dispose();
        const off_ = used.reduce((d, v, i) => lid.has(v) ? Math.max(d, ...skinned_.map((c, k) => Math.abs(c - paint[i * 3 + k]))) : d, 0); if (off_ > .02) bad(id, `our lids are of another colour than its skin (${off_.toFixed(2)})`);
        let shows = 0, all = 0; for (let i = 0; i < count; i++) if (white[i]) { all++; if (p.fromArray(face.P, i * 3).setX(Math.abs(p.x)).distanceTo(eye) > big * 1.02) shows++; } if (shows > all * .1) bad(id, `${shows} of ${all} points of its painted eyes are seen beside ours`);
        const plain = fit(spec, model, put.matrix); if (!plain.report.eyes) bad(id, 'a face without eyes is left without'); if (plain.report.lids) bad(id, 'nobody knows what colour it has, and its lids are said to have that');
        // Made without eyes, as the pictures have it: its face may lie behind ours all over, and our lids have its colour all the same.
        const { skin: smooth } = melted(spec, () => { /* as it is */ }, 70, o => !handoff(id).eyes.includes(o.part)), S = smooth.P; for (let i = 0; i < S.length; i += 3) { const d = Math.hypot(Math.abs(S[i]) - eye.x, S[i + 1] - eye.y) / big; if (d < 1.6 && S[i + 2] > eye.z - big) S[i + 2] -= (id === 'king' ? .6 : .3) * big * (1 - Math.max(0, d - .8) / .8); }
        const blind = file(smooth, m); blind.scene.children[0].geometry.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: smooth.P.length }, (_, i) => skinned_[i % 3]), 3));
        const face_ = readLoose(blind), { sheets: [, own2], report } = fit(spec, face_, place(spec, face_).matrix, { bend: true, fixed: false, colour }), tint = own2?.more.find(e => e.name === 'color').data ?? [], off2 = used.reduce((d, v, i) => lid.has(v) ? Math.max(d, ...skinned_.map((c, k) => Math.abs(c - tint[i * 3 + k]))) : d, 0);
        if (!report.eyes || !report.lids || report.painted !== 0 || !(off2 < .02)) bad(id, `made without eyes, our lids are of another colour than its skin (${off2.toFixed(2)}), and ${report.lids ? 'it is' : 'it is not'} said that they have it`);
      }
    }
    // Small things: a coconut without white in it, a hat that is open below. They are what they are, and are not to be called lost; and what is something else is.
    { const thing = (g, m) => { const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial()), scene = new THREE.Group(); mesh.applyMatrix4(m); scene.add(mesh); return readLoose({ scene }); };
      const ball = () => new THREE.SphereGeometry(.5, 24, 16).scale(1, 1.06, 1), hat = () => { const body = greyBody(rig('hat_bucket')), g = body.geometry(), F = Array.from(g.index.array), N = g.getAttribute('normal'); return g.setIndex(body.pieces.flatMap(o => { const out = []; for (let i = o.from; i < o.to; i += 3) if (o.part !== 'crown' || N.getY(F[i]) > -.98) out.push(F[i], F[i + 1], F[i + 2]); return out; })); };
      for (const [id, name, g] of [['coconut', 'a plain ball', ball()], ['hat_bucket', 'a hat that is open below', hat()]]) { const spec = rig(id), model = thing(g, askew(2.3, .02, 1, .01)), put = place(spec, model), { report } = fit(spec, model, put.matrix, { bend: true, fixed: put.lost }); if (put.lost !== false || report.middle > .02) bad(id, `${name} is ${put.lost ? 'called lost' : 'found'} (${put.miss.toFixed(2)}), and half of it lies within ${cm(report.middle)}`); }
      // Neither is it to be blown up till its brim meets ours, nor made small till its spines do.
      const flat = hat(), F_ = flat.getAttribute('position'), other = greyBody(rig('hat_urchin')).geometry(), O = other.getAttribute('position'), I = other.index.array; for (let i = 0; i < F_.count; i++) { const r = Math.hypot(F_.getX(i), F_.getZ(i)); if (r > .385) F_.setY(i, F_.getY(i) + .62 * (r - .385)); } flat.computeVertexNormals();
      for (let i = 0; i < O.count; i++) O.setX(i, -O.getX(i)); for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; other.computeVertexNormals();
      for (const [id, name, g, most, long] of [['hat_bucket', 'a hat with a flat brim', flat, .12, 1.35], ['hat_urchin', 'an urchin with other spines', other, .05, 1.12]]) {
        const m = askew(2.3, .02, 1, .01), put = place(rig(id), thing(g, m)), of = grown(put.matrix), size = Math.cbrt(put.matrix.determinant() * m.determinant()), pull = Math.max(...of) / Math.min(...of);
        if (put.lost || Math.abs(size - 1) > most || pull > long) bad(id, `${name} is ${put.lost ? 'called lost' : `made ${(size * 100).toFixed(0)} % of what it is`}, and pulled out ${pull.toFixed(2)} times (${put.miss.toFixed(2)})`);
      }
      for (const [id, name, g] of [['king', 'a ball', ball()], ['coconut', 'a hat', hat()], ['hat_bucket', 'a ball', ball()]]) if (place(rig(id), thing(g, askew(1, 0, 0, 0))).lost !== true) bad(id, `${name} is taken for it`);
      // What is fitted here is not to be found fault with when it comes back: as a file in the table, or dropped on the page once more.
      // A fin that is broader than ours, one that points to the side, and all the rest of them.
      { const fin = (wide, long, aside) => { const g = greyBody(rig('crown_03')).geometry(), B = g.getAttribute('position'); g.computeBoundingBox(); const { min, max } = g.boundingBox; for (let i = 0; i < B.count; i++) { const u = (B.getY(i) - min.y) / (max.y - min.y), t = Math.max(0, u - .8) / .2; B.setXYZ(i, B.getX(i) * (1 + wide * u) + aside * t * (max.x - min.x), B.getY(i) + long * t * (max.y - min.y), B.getZ(i) * (1 + wide * u)); } g.computeVertexNormals(); return g; };
        for (const [id, name, g] of [['crown_03', 'a broader fin', fin(.6, .1, 0)], ['crown_03', 'a fin that points to the side', fin(0, .3, .4)], ['coconut', 'a plain ball', ball()], ['hat_bucket', 'a hat with a flat brim', flat], ['hat_urchin', 'an urchin with other spines', other]]) {
          const spec = rig(id), model = thing(g, askew(2.3, .02, 1, .01)), made = fit(spec, model, place(spec, model).matrix), { report, meshes } = fitSkin(rigPlan(spec), await readSkin(skinFile(spec, made, { scene: new THREE.Group() }))), said = [...report.errors, ...(report.ok ? faults(spec, lies(spec, meshes.map(sheetOf))).map(f => f.text) : [])];
          if (said.length) bad(id, `${name}, as it was fitted here, is found fault with: ${said.join(' ')}`);
        } }
      // The raw faces inside go as far as the model does: under the thick foot of a stump as well.
      const stump = new THREE.CylinderGeometry(2.4, 3.3, 3.6, 40, 8).translate(0, -1.8, 0), spec = rig('stool'), model = thing(stump, new THREE.Matrix4()), out = fit(spec, model, place(spec, model).matrix), [wood, raw] = out.sheets; let gap = 0, past = 0;
      const skin = new Surface(wood.P, facings(wood.P, wood.F), wood.F); for (let i = 0; i < raw.P.length; i += 3) { const [x, y, z] = raw.P.subarray(i, i + 3), d = Math.hypot(x, z), a = Math.atan2(x, z) + .004, r = 20 - skin.reach(V(Math.sin(a) * 20, Math.max(-3.4, Math.min(-.2, y)), Math.cos(a) * 20), V(-Math.sin(a), 0, -Math.cos(a))); if (d > r * .7) gap = Math.max(gap, r - d); past = Math.max(past, d - r); }
      if (gap > .2 || past > .05) bad('stool', `its raw faces end ${cm(gap)} under the bark, or stand ${cm(past)} out of it`); }
    // A board is no cushion: what has an edge in its file has it here.
    {
    const spec = rig('crown_03'), g = greyBody(spec).geometry(), [P, N, F] = [g.getAttribute('position').array, g.getAttribute('normal').array, Uint32Array.from(g.index.array)],
      model = readLoose(file({ P, F, N }, askew(3, -Math.PI / 2 + .05, .03, .7))), [wood] = fit(spec, model, place(spec, model).matrix).sheets, a = V(), b = V(), c = V(),
      lies = (P, N, f, k) => { a.fromArray(P, F[f] * 3); b.fromArray(P, F[f + 1] * 3).sub(a); c.fromArray(P, F[f + 2] * 3).sub(a); return b.cross(c).angleTo(a.fromArray(N, F[f + k] * 3)); };
    let worst = 0, edges = 0; const flat = facings(P, F, model.same);
      for (let f = 0; f < F.length; f += 3) for (let k = 0; k < 3; k++) {
        worst = Math.max(worst, Math.abs(lies(P, N, f, k) - lies(wood.P, wood.N, f, k))); if (Math.abs(lies(P, N, f, k) - lies(P, flat, f, k)) > .3) edges++;
      }
      if (!edges || worst > .02) bad('crown_03', `its edges are ${(worst * 180 / Math.PI).toFixed(1)}° rounder than they were (${edges} corners)`); }
    // A log of one piece: cut in six, each wedge its own bone's and nobody else's, the top where it is stood on.
    {
    const spec = rig('stool'), { skin, size } = melted(spec, () => { /* as it is */ }, 62), gltf = file(skin, askew(.27, .03, .5, -.02)), model = readLoose(gltf),
      out = fit(spec, model, place(spec, model).matrix), [wood, raw] = out.sheets, wedges = new Map(), a = V(), b = V(), c = V();
    let mixed = 0, top = -Infinity;
      for (let i = 0; i < wood.F.length; i += 3) {
        const t = [0, 1, 2].map(k => wood.F[i + k]), j = wood.J[t[0] * 4]; if (t.some(v => wood.J[v * 4] !== j || wood.W[v * 4] < .999)) mixed++; a.fromArray(wood.P, t[0] * 3);
        wedges.set(j, (wedges.get(j) ?? 0) + b.fromArray(wood.P, t[1] * 3).sub(a).cross(c.fromArray(wood.P, t[2] * 3).sub(a)).length() / 2); top = Math.max(top, a.y);
      }
      if (mixed) bad('stool', `${mixed} triangles belong to two wedges`);
      if (wedges.size !== 6 || Math.min(...wedges.values()) < .4 * Math.max(...wedges.values())) bad('stool', `it was cut into ${wedges.size}`);
      if (Math.abs(top) > size * .015) bad('stool', `its top is ${cm(top)} off`); if (!raw?.ours || new Set(raw.J.filter((_, i) => i % 4 === 0)).size !== 6) bad('stool', 'its raw faces are not ours');
      assert.ok(fitSkin(rigPlan(spec), await readSkin(skinFile(spec, out, gltf))).report.ok); told.push(`a log in ${wedges.size} wedges, ${mixed} triangles torn`);
      // It is stood on. What is a little uneven is levelled, and bark that is a little too thick close under the rim is pressed back; anything else is told of, by how much and where.
      const { stood } = handoff('stool'), wave = (x, z) => .09 * Math.sin(x * 2.3 + z) * Math.sin(z * 1.9 - 1), on = f => { const P = skin.P.slice(); for (let i = 0; i < P.length; i += 3) { const [x, y, z] = P.subarray(i, i + 3), r = Math.hypot(x, z); P.set(f(x, y, z, r, y > -.1), i); } return P; };
      for (const [name, f, bad_, word] of [['as it is', (x, y, z) => [x, y, z]], ['uneven by a hand', (x, y, z, _r, top) => [x, y + (top ? wave(x, z) : 0), z]], ['thick bark', (x, y, z, r) => { const k = r > 2.2 ? 1 + .04 * (1 + Math.sin(Math.atan2(x, z) * 7)) : 1; return [x * k, y, z * k]; }],
        ['a stump on it', (x, y, z, r, top) => [x, y + (top && r < .8 ? .9 : 0), z], true, /(8[5-9]|9[0-5]) cm too high 0\.\d+ m/], ['a bowl', (x, y, z, r, top) => [x, y - (top ? .8 * Math.max(0, 1 - r / 2) : 0), z], true, /too low 0\.\d+ m/], ['cut at a slant', (x, y, z, _r, top) => [x, y + (top ? .3 * x : 0), z], true, /too (high|low) \d\.\d+ m from the middle, on the/],
        ['a branch at the rim', (x, y, z, r) => { const k = z > 2 && Math.abs(x) < .4 && y > -.4 && y < -.02 ? 1.4 : 1; return [x, y, z * k]; }, false, /stands out \d+ cm too far .* in front/]]) {
        const loose = readLoose(file({ ...skin, P: on(f) }, askew(.27, .03, .5, -.02))), { sheets: [top_], report } = fit(spec, loose, seat({ body: spec, piece: { stood: { top: 0, reach: stood.reach - .1 } } }, loose).matrix), said = tops(spec, [top_]);
        if (word ? !said.some(t => t.bad === bad_ && word.test(t.text)) : said.length) bad('stool', `${name}: "${said.map(t => t.text).join(' ') || 'nothing is wrong with it'}"`); if (name === 'uneven by a hand' && !(report.evened > .05 && report.evened < .2)) bad('stool', `${name}: levelled by ${cm(report.evened)}`); if (name === 'thick bark' && !(report.pressed > .05)) bad('stool', `${name}: pressed back by ${cm(report.pressed)}`);
      } }
    // One that came in many parts is drawn once for each material, and everything else of it is as it was: every point, and every triangle with its own.
    { const spec = rig('grom'), body = greyBody(spec), g = body.geometry(), F = Array.from(g.index.array), scene = new THREE.Group(), paint = ['Skin', 'Skin.001', 'Claws', 'Nobody'].map(name => new THREE.MeshStandardMaterial({ name })), json = { materials: paint.map(({ name }) => ({ name, pbrMetallicRoughness: { roughnessFactor: /Skin/.test(name) ? .5 : .9 } })) }, parser = { json, associations: new Map(paint.map((m, materials) => [m, { materials }])) };
      const parts = body.pieces.filter(o => !handoff('grom').eyes.includes(o.part)); parts.forEach((o, i) => { const own = g.clone().setIndex(F.slice(o.from, o.to)); scene.add(new THREE.Mesh(own, paint[i % 3])); });
      const gltf = { scene, parser }, model = readLoose(gltf), out = fit(spec, model, new THREE.Matrix4(), { bend: true, fixed: true, eyes: true }), bytes = skinFile(spec, out, gltf), n = new DataView(bytes).getUint32(12, true), said = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, n))), { primitives } = said.meshes[0], [sheet] = out.sheets, read = i => { const { count, byteOffset = 0, bufferView } = said.accessors[i]; return new Uint32Array(bytes.slice(28 + n + said.bufferViews[bufferView].byteOffset + byteOffset).slice(0, count * 4)); };
      const faces = list => { const all = []; for (let i = 0; i < list.length; i += 3) all.push([...list.slice(i, i + 3)].join()); return all.sort().join(' '); }, like = m => (m === 1 ? 0 : m), before = [0, 2].map(m => faces(sheet.runs.filter(r => like(r.material) === m).flatMap(r => [...sheet.F.subarray(r.from, r.to)])));
      if (primitives.length !== 3 || draws(out.sheets, gltf) !== 3) bad('grom', `in ${parts.length} parts of 2 materials it is drawn ${primitives.length} times, our eyes among them, and ${draws(out.sheets, gltf)} is said`); else if (primitives.slice(0, 2).some((o, i) => faces(read(o.indices)) !== before[i] || o.attributes.POSITION !== primitives[0].attributes.POSITION)) bad('grom', 'joined, its triangles are others than they were');
      const back = fitSkin(rigPlan(spec), await readSkin(bytes)); if (!back.report.ok || back.report.triangles !== out.report.triangles) bad('grom', `joined, it is not taken: ${back.report.errors.join('; ')}`); told.push(`${parts.length} parts of a grom drawn in ${primitives.length} goes`); }
    console.log(`fit: ${told.join('\n     ')}`);
  }

  // ---- what goes out ------------------------------------------------------------------------------------------------------------------------
  if (part('out')) {
    const { layout, posed: standing, words } = await load('tideHandoff'), told = [];
    for (const spec of RIGS) {
      const { id } = spec, note = handoff(id), body = greyBody(spec), of = parts => body.pieces.filter(p => parts.includes(p.part)).reduce((n, p) => n + (p.to - p.from) / 3, 0), eyes = of(note.eyes), raw = of(note.apart ?? []);
      // A generator gives up to a tenth more than it is asked for; and with our eyes in it still has to be let in.
      if (note.budget * 1.1 + eyes > LIMIT) bad(id, `${note.budget} triangles are asked for: with a tenth more, and our ${eyes}, that is over ${LIMIT}`);
      if (!note.what) bad(id, 'nobody says what it is'); const { mesh, box, set } = standing(spec, true), shown = mesh.geometry.index.count / 3; if (shown !== body.triangles - eyes - raw) bad(id, `in its pictures it has ${shown} triangles, and without eyes and raw faces they are ${body.triangles - eyes - raw}`);
      const { wide, at } = layout(box), [x, y, z] = box.getSize(V()).toArray(), cells = Object.entries(at).map(([name, c]) => ({ name, c, w: (/front|back/.test(name) ? x : z) / wide, h: y / wide }));
      for (const { name, c, w, h } of cells) if (c.x - w / 2 < c.from[0] + .012 || c.x + w / 2 > c.to[0] - .012 || c.y - h / 2 < c.from[1] + .012 || c.y + h / 2 > c.to[1] - .012) bad(id, `on its sheet the ${name} does not stand clear in its own part`);
      const area = cells.reduce((sum, { c }) => sum + (c.to[0] - c.from[0]) * (c.to[1] - c.from[1]), 0); if (Math.abs(area - 1) > 1e-9) bad(id, `the sheet is cut into ${area.toFixed(3)} of it`); if (id === 'king') told.push(`he is ${Math.round(y / wide * 2048)} pixels high on a sheet of 2048`);
      if (/NO EYES/.test(words(spec)) !== note.eyes.length > 0) bad(id, 'what is said of its eyes is not so');
      // (a generator that takes one picture gets one that was drawn from one, and the words that go with it speak of no four views)
      const one = words(spec, true); if (!note.above && (!/shows one thing, seen at a slant\./.test(one) || !/likeness of the finished sheet/.test(one) || /four views/.test(one) || !one.includes(note.what) || /NO EYES/.test(one) !== note.eyes.length > 0)) bad(id, `what is said with a single picture of it: ${one}`); mesh.geometry.dispose(); set.dispose();
    }
    const king = rig('king'), eyes = greyBody(king).pieces.filter(p => handoff('king').eyes.includes(p.part)).reduce((n, p) => n + (p.to - p.from) / 3, 0), over = amount('king', 29300 + eyes, eyes), all = (29300 + eyes).toLocaleString('en-US');
    assert.equal(amount('king', 29300).kind === 'bad', false, 'a king of 29,300 is let in'); assert.ok(over.kind === 'bad' && over.text.includes(all) && over.text.includes(eyes.toLocaleString('en-US')), `with our eyes in it is not, and that is said: ${over.text}`); assert.equal(amount('king', handoff('king').budget + eyes, eyes).kind, '', 'and one as it was asked for is');
    console.log(`out: ${RIGS.length} rigs, without eyes and raw faces, ${told.join(', ')}; and with our ${eyes.toLocaleString('en-US')} triangles of eyes what is asked for is still let in`);
  }

  // ---- what is worn ------------------------------------------------------------------------------------------------------------------------
  if (part('skins')) {
    const names = Object.entries(worn), told = [];
    for (const [id, url] of names) { const spec = rig(id), path = join(root, 'public', url);
    if (!spec) { bad(id, `TIDE_SKINS dresses it, and there is no such rig: ${RIGS.map(r => r.id).join(' ')}`); continue; } if (!existsSync(path)) { bad(id, `${url} is not under public/`); continue; }
    const bytes = readFileSync(path);
      // (nothing is drawn here: its pictures are left where they are)
      globalThis.createImageBitmap ??= async () => ({ width: 1, height: 1, close() { /* nothing */ } });
      const { report, meshes } = fitSkin(rigPlan(spec), await readSkin(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))); if (!report.ok) bad(id, `${url}: ${report.errors.join('; ')}`);
      if (report.stiff.length) bad(id, `${url}: ${report.stiff.join(', ')} hangs on no joint, and is left out`); if (report.ok) for (const f of faults(spec, lies(spec, meshes.map(sheetOf)))) if (f.bad) bad(id, `${url}: ${f.text}`);
      told.push(`${id} ${report.triangles.toLocaleString('en-US')} triangles, ${(bytes.length / 1048576).toFixed(1)} MB${report.warnings.length ? ` (${report.warnings.join('; ')})` : ''}`); }
    console.log(`skins: ${told.length ? told.join('; ') : 'none in the table yet, all of it is grey'}`);
  }
} finally { await Promise.race([server.close(), new Promise(done => setTimeout(done, 3000))]); }
if (failed) { console.log(`${failed} not right`); process.exit(1); } console.log('PASS King Tide\'s rigs'); process.exit(0);

/** One skin over everything that is inside of any of these: filled in on a grid, softened a little, and walked round. */
function melt(P, F, solids, cell) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
  const n = lo.map((l, k) => Math.ceil((hi[k] - l) / cell) + 8), [nx, ny, nz] = n, at = (i, k) => lo[k] + (i - 3.4863) * cell, id = (x, y, z) => x + nx * (y + ny * z), full = new Float32Array(nx * ny * nz), turns = new Int16Array(nz);
  for (const { runs } of solids) {
    const hits = new Map();
    for (const [from, to] of runs) for (let f = from; f < to; f += 3) {
      const [a, b, c] = [0, 1, 2].map(k => F[f + k] * 3), ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], area = ux * vy - vx * uy;
      // (whatever is thinner than the grid is made as thick as that)
      const steps = Math.max(1, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz)) / cell * 1.4));
      for (let i = 0; i <= steps; i++) for (let j = 0; i + j <= steps; j++) {
        const k = [0, 1, 2].map(x => Math.round((P[a + x] + (P[b + x] - P[a + x]) * i / steps + (P[c + x] - P[a + x]) * j / steps - lo[x]) / cell + 3.5)), o = id(...k); if (full[o] < .62) full[o] = .62;
      }
      if (Math.abs(area) < 1e-12) continue;
      const span = k => [Math.max(0, Math.floor((Math.min(P[a + k], P[b + k], P[c + k]) - lo[k]) / cell + 3)), Math.min(n[k] - 1, Math.ceil((Math.max(P[a + k], P[b + k], P[c + k]) - lo[k]) / cell + 4))],
        [x0, x1] = span(0), [y0, y1] = span(1);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = at(x, 0) - P[a], py = at(y, 1) - P[a + 1], u = (px * vy - vx * py) / area, v = (ux * py - px * uy) / area; if (u < 0 || v < 0 || u + v > 1) continue; const key = x + nx * y;
        if (!hits.has(key)) hits.set(key, []); hits.get(key).push([P[a + 2] + uz * u + vz * v, area > 0 ? -1 : 1]);
      }
    }
    for (const [key, list] of hits) {
      turns.fill(0); for (const [z, way] of list) turns[Math.min(nz - 1, Math.max(0, Math.ceil((z - lo[2]) / cell + 3.4863)))] += way;
      for (let z = 0, s = 0; z < nz; z++) { s += turns[z]; if (s > 0) full[id(key % nx, Math.floor(key / nx), z)] = 1; }
    }
  }
  let field = full, soft = new Float32Array(full.length);
  for (const step of [1, nx, nx * ny]) { for (let i = step; i < field.length - step; i++) soft[i] = (field[i - step] + 2 * field[i] + field[i + step]) / 4; [field, soft] = [soft, field]; }
  const own = new Int32Array(field.length).fill(-1), V3 = [], T = [], corner = [0, 1, 2, 3, 4, 5, 6, 7].map(c => (c & 1) + nx * (c >> 1 & 1) + nx * ny * (c >> 2)),
    edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const i = id(x, y, z), sum = [0, 0, 0]; let k = 0;
    for (const [a, b] of edges) {
      const p = field[i + corner[a]], q = field[i + corner[b]]; if (p > .5 === q > .5) continue; const t = (.5 - p) / (q - p);
      for (const c of [0, 1, 2]) sum[c] += (a >> c & 1) + ((b >> c & 1) - (a >> c & 1)) * t; k++;
    }
    if (k) { own[i] = V3.length / 3; V3.push(at(x + sum[0] / k, 0), at(y + sum[1] / k, 1), at(z + sum[2] / k, 2)); }
  }
  const quad = (a, b, c, d, flip) => { if (flip) T.push(a, c, b, a, d, c); else T.push(a, b, c, a, c, d); }, zz = nx * ny;
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const i = id(x, y, z), here = field[i] > .5; if (here !== field[i + 1] > .5) quad(own[i - nx - zz], own[i - zz], own[i], own[i - nx], !here);
    if (here !== field[i + nx] > .5) quad(own[i - 1 - zz], own[i - 1], own[i], own[i - zz], !here); if (here !== field[i + zz] > .5) quad(own[i - 1 - nx], own[i - nx], own[i], own[i - 1], !here);
  }
  return { P: Float32Array.from(V3), F: Uint32Array.from(T) };
}
