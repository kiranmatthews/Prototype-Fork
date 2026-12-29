// Hank and his things as rigs: that they are laid out as skinRig says, that a modelled skin will go on them, and that what the fight does
// to him (letting the straw out, and the wind under his coat) does that and nothing else. Plain Node, a few seconds: no page, no level.
//
//   node tools/test-hank-rig.mjs
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { describe, glbOf, load, playFight, rigsOf } from './hank/export-rigs.mjs';

const warn = console.warn; let warned = []; console.warn = (...a) => { warned.push(a.map(String).join(' ').replace(/data:\S+/g, 'a file')); };
const lib = await load(), { THREE, SkinRig, GLTFLoader } = lib, all = rigsOf(lib), HankRig = lib.modules.map(m => m.exports.HankRig).find(Boolean), hank = all.find(one => one.plan.id === 'hank');
const PARTS = ['leg_l', 'leg_r', 'arm_l', 'arm_r', 'belly', 'chest', 'head'], v = (p = [0, 0, 0]) => new THREE.Vector3(...p), LEAF = /_vol(_[lr])?$/, far = (a, b) => Math.max(...a.map((n, i) => Math.abs(n - b[i])));
let failed = 0;
const group = async (name, run) => { try { console.log(`ok   ${name}: ${await run()}`); } catch (error) { failed++; console.log(`FAIL ${name}: ${error.message.split('\n').slice(0, 4).join(' | ')}`); } };
const each = check => { for (const one of all) check(one, message => `${one.plan.id}: ${message}`); };

/** Every corner of what is drawn, where it is as the rig is posed; and the bone it is on. */
const corners = rig => {
  rig.root.updateMatrixWorld(true); const g = rig.proxy.geometry, at = g.getAttribute('position'), on = g.getAttribute('skinIndex'), move = rig.bindInverses().map((inverse, i) => rig.bones[i].matrixWorld.clone().multiply(inverse));
  return Array.from({ length: at.count }, (_, i) => ({ p: v().fromBufferAttribute(at, i).applyMatrix4(move[on.getX(i)]), on: rig.bones[on.getX(i)].name }));
};
/** How far a place is from the nearest of what is drawn. */
const near = (list, p) => { const t = new THREE.Triangle(), q = v(); let best = 1e9; for (let i = 0; i < list.length; i += 3) { t.set(list[i].p, list[i + 1].p, list[i + 2].p); best = Math.min(best, t.closestPointToPoint(p, q).distanceTo(p)); } return best; };
/** A bone turned until it points that way. */
const point = (rig, id, way) => { rig.root.updateMatrixWorld(true); const bone = rig.bone(id), now = bone.getWorldQuaternion(new THREE.Quaternion()), up = bone.parent.getWorldQuaternion(new THREE.Quaternion()); bone.quaternion.copy(up.invert().multiply(new THREE.Quaternion().setFromUnitVectors(v([0, 1, 0]).applyQuaternion(now), v(way).normalize())).multiply(now)); };

await group('names', () => { let bones = 0; each(({ plan }, say) => { const seen = new Set(); for (const j of plan.joints) { assert.ok(!seen.has(j.id), say(`two bones called ${j.id}`)); assert.ok(j.parent === null || seen.has(j.parent), say(`${j.id} comes before ${j.parent}`)); seen.add(j.id); bones++; } assert.equal(plan.joints.filter(j => j.parent === null).length >= 1, true); }); return `${all.length} rigs, ${bones} bones, each name once in its rig and every parent before its children`; });

await group('mirror', () => {
  let pairs = 0; const flip = ([x, y, z]) => [-x, y, z];
  each(({ plan }, say) => {
    const by = new Map(plan.joints.map(j => [j.id, j]));
    for (const j of plan.joints) if (/_l$/.test(j.id)) { const other = by.get(j.id.replace(/_l$/, '_r')); assert.ok(other, say(`${j.id} has no other side`)); for (const end of ['head', 'tail', 'front']) assert.ok(far(flip(j[end]), other[end]) < 1e-9, say(`${other.id} is not ${j.id} in a mirror (${end})`)); assert.equal(other.parent, j.parent?.replace(/_l$/, '_r') ?? null, say(`${other.id} hangs from ${other.parent}`)); pairs++; }
      else if (/_r$/.test(j.id)) assert.ok(by.has(j.id.replace(/_r$/, '_l')), say(`${j.id} has no other side`));
    if (plan.id === 'hank') for (const [name, s] of Object.entries(plan.sockets)) if (/_l$/.test(name)) assert.ok(far(flip(s.at), plan.sockets[name.replace(/_l$/, '_r')].at) < 1e-9, say(`socket ${name} and its other side`));
  }); return `${pairs} pairs, places mirrored to the last figure`;
});

await group('bind', () => {
  let worst = 0; const I = new THREE.Matrix4().elements;
  each(({ plan, rig }, say) => {
    const check = when => { rig.root.updateMatrixWorld(true); rig.bones.forEach((bone, i) => { const off = far(bone.matrixWorld.clone().multiply(rig.skeleton.boneInverses[i]).elements, I); worst = Math.max(worst, off); assert.ok(off < 1e-5, say(`${bone.name} is ${off.toExponential(1)} off its bind ${when}`)); }); };
    check('at rest'); rig.bones.forEach((bone, i) => { bone.rotateX(.3 + i * .01); bone.scale.setScalar(1.1); }); rig.toRest(); check('after it has been posed'); if (rig.proxy) assert.equal(rig.proxy.skeleton, rig.skeleton, say('the grey box is on bones of its own')); void plan;
  }); return `rest times inverse is nothing at all, within ${worst.toExponential(1)}`;
});

await group('weights', () => { let count = 0; each(({ rig }, say) => { if (!rig.proxy) return; const g = rig.proxy.geometry, on = g.getAttribute('skinIndex'), weight = g.getAttribute('skinWeight'), at = g.getAttribute('position'); for (let i = 0; i < weight.count; i++) { let sum = 0; for (let k = 0; k < 4; k++) { sum += weight.getComponent(i, k); assert.ok(on.getComponent(i, k) < rig.bones.length, say(`corner ${i} is on no bone`)); } assert.ok(Math.abs(sum - 1) < 1e-6, say(`corner ${i} weighs ${sum}`)); assert.ok(Number.isFinite(at.getX(i) + at.getY(i) + at.getZ(i)), say(`corner ${i} is nowhere`)); count++; } }); return `${count} corners, each of them all there`; });

await group('budgets', () => { const told = []; each(({ plan, rig }, say) => { if (!rig.proxy) return told.push(`${plan.id} bones alone`); const n = rig.proxy.geometry.getAttribute('position').count / 3; assert.ok(n <= plan.budget, say(`${n} triangles, of ${plan.budget}`)); assert.ok(plan.budget <= 30000, say(`allowed ${plan.budget}`)); told.push(`${plan.id} ${n}/${plan.budget}`); }); return told.join(', '); });

await group('sockets', () => {
  let count = 0, worst = 0, which = ''; const p = v(), way = v();
  each(({ file, plan, rig }, say) => {
    // (the kite's knot is where its lines meet, and those are drawn from outside: that is for whoever strings it to see to)
    const list = rig.proxy && /hank(Rig|Props)\.ts$/.test(file) ? corners(rig) : null;
    for (const [name, s] of Object.entries(plan.sockets)) {
      rig.socket(name, p, way); assert.ok(p.distanceTo(v(s.at)) < 1e-6, say(`socket ${name} is not where it was put`)); if (s.out) assert.ok(way.dot(v(s.out).normalize()) > .9999, say(`socket ${name} faces the wrong way`)); count++;
      // (and there is something there: nothing is held by, or hung from, the air)
      if (list) { const off = near(list, p); if (off > worst) { worst = off; which = `${plan.id} ${name}`; } }
    }
  }); assert.ok(worst < .16, `${which} is ${worst.toFixed(2)} m from anything drawn`); return `${count} of them where the plans put them, none further than ${worst.toFixed(2)} m from what is drawn (${which})`;
});

await group('grips', () => {
  // His hands go round the shaft: where they do, the middle of it is the middle of the grip. And the blade ends where the point of it is said to be.
  const { rig } = all.find(one => one.plan.id === 'hank scythe'), list = corners(rig), told = [];
  for (const name of ['grip_a', 'grip_b']) { const at = rig.socket(name, v()), ring = list.filter(c => Math.abs(c.p.y - at.y) < .06 && Math.hypot(c.p.x - at.x, c.p.z - at.z) < .06), mid = ring.reduce((sum, c) => sum.add(c.p), v()).divideScalar(ring.length || 1), off = Math.hypot(mid.x - at.x, mid.z - at.z); assert.ok(ring.length > 8 && off < .03, `${name} is ${off.toFixed(3)} m off the shaft`); told.push(off.toFixed(3)); }
  const tip = Math.min(...list.map(c => c.p.distanceTo(rig.socket('tip', v())))); assert.ok(tip < .03, `the tip is ${tip.toFixed(3)} m from its socket`); return `the shaft is ${told.join(' and ')} m off the middle of his fists, the point ${tip.toFixed(3)} m off its socket`;
});

const files = new Map();
await group('files', async () => {
  let bytes = 0; const shine = new Set();
  for (const one of all) {
    const { plan, rig } = one, glb = await glbOf(one, lib); files.set(plan.id, glb); bytes += glb.length; const { scene } = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), ''), skins = []; scene.traverse(o => { if (o.isSkinnedMesh) skins.push(o); }); if (!rig.proxy) continue;
    assert.ok(skins.length, `${plan.id}: no skinned mesh came back`); const g = rig.proxy.geometry, count = g.index?.count ?? g.getAttribute('position').count, colour = g.getAttribute('color'); assert.equal(rig.proxy.parent, rig.root, `${plan.id}: its grey box was not put back`);
    for (const skin of skins) { assert.deepEqual(skin.skeleton.bones.map(b => b.name), plan.joints.map(j => j.id), `${plan.id}: other bones came back`); assert.deepEqual(skin.skeleton.bones.map(b => (b.parent.isBone ? b.parent.name : null)), plan.joints.map(j => j.parent), `${plan.id}: they hang otherwise`); skin.skeleton.boneInverses.forEach((m, i) => assert.ok(far(m.elements, rig.skeleton.boneInverses[i].elements) < 1e-5, `${plan.id}: ${rig.bones[i].name} is bound elsewhere`)); }
    assert.equal(skins.reduce((n, skin) => n + skin.geometry.index.count, 0), count, `${plan.id}: some of it is missing`);
    // (what shines is a lamp of its own colour and not white paint; what is seen from both sides says so; and what comes off by itself is by itself)
    let lamps = 0; for (let i = 0; i < count; i++) if (colour.getX(g.index ? g.index.getX(i) : i) > 1.5) lamps++; const lit = skins.filter(skin => /^Lamp/.test(skin.material.name)); assert.equal(lit.reduce((n, skin) => n + skin.geometry.index.count, 0), lamps, `${plan.id}: not all that shines is a lamp`); for (const { material: m } of lit) { assert.ok(m.emissive.r > .8 && m.emissive.b < .3, `${plan.id}: a lamp shines ${m.emissive.getHexString()}`); shine.add(plan.id); }
    for (const skin of skins) assert.equal(skin.material.side, rig.proxy.material.side, `${plan.id}: seen from the wrong side`); if (skins.some(skin => skin.material.name === 'Hot')) shine.add(plan.id); for (const piece of rig.pieces?.() ?? []) assert.ok(skins.some(skin => skin.name === piece.name && skin.geometry.index.count === piece.count), `${plan.id}: no ${piece.name} in it`);
    const told = describe(one, lib, glb.length); assert.equal(told.joints.length, plan.joints.length); for (const s of told.sockets) { assert.ok(plan.sockets[s.name]); assert.ok(s.what.length > 8, `${plan.id}: it is not said what ${s.name} is for`); } JSON.stringify(told);
  } return `${all.length} of them, ${(bytes / 1048576).toFixed(2)} MB, read back with the same bones bound in the same places; lamps or heat on ${[...shine].join(', ')}`;
});

await group('dress', async () => {
  // (`dress` puts nothing on where there is nothing to draw with: it is told that there is)
  globalThis.WebGL2RenderingContext ??= class {}; globalThis.ProgressEvent ??= class extends Event { constructor(type, more) { super(type); Object.assign(this, more); } };
  const url = glb => `data:model/gltf-binary;base64,${glb.toString('base64')}`, own = new HankRig(), pose = rig => { rig.bone('upperarm_l').rotateZ(.7); rig.bone('jaw').rotateX(.4); rig.stuff('belly', .3); };
  /** The same skin with its bones in another order, and one more of them if it is asked for. */
  const shuffled = async (stranger = '', times = 1) => {
    const rig = new HankRig(), n = rig.bones.length, order = rig.bones.map((_, i) => (i * 29 + 5) % n), g = rig.proxy.geometry.clone(), on = g.getAttribute('skinIndex'), to = new Map(order.map((was, i) => [was, i])); for (let i = 0; i < on.count; i++) on.setX(i, to.get(on.getX(i))); if (stranger) rig.bone('jaw').name = stranger;
    rig.proxy.removeFromParent(); const skeleton = new THREE.Skeleton(order.map(i => rig.bones[i]), order.map(i => rig.skeleton.boneInverses[i].clone())), mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true })); if (times > 1) { const index = []; for (let k = 0; k < times; k++) for (let i = 0; i < on.count; i++) index.push(i); g.setIndex(index); } rig.root.add(mesh); mesh.bind(skeleton, new THREE.Matrix4()); rig.proxy = null;
    return Buffer.from(await new lib.GLTFExporter().parseAsync(rig.root, { binary: true, onlyVisible: false }));
  };
  warned = []; assert.equal(await own.dress(url(await shuffled())), true, `his own skin was refused with its bones in another order (${warned.at(-1)})`); assert.equal(own.proxy.visible, false, 'the grey box is still on');
  // (put on, it moves as the grey box does)
  const plain = new HankRig(); pose(own); pose(plain); const worn = own.root.children.find(o => o.isSkinnedMesh && o !== own.proxy), box = t => { t.root.updateMatrixWorld(true); }, a = v(), b = v(); box(own); box(plain); let worst = 0; for (let i = 0; i < worn.geometry.getAttribute('position').count; i += 97) { worn.getVertexPosition(i, a); plain.proxy.getVertexPosition(i, b); worst = Math.max(worst, a.distanceTo(b)); } assert.ok(worst < 1e-4, `it hangs ${worst.toFixed(3)} m off its bones`);
  const other = new HankRig(); warned = []; assert.equal(await other.dress(url(await shuffled('chin'))), false, 'a skin on a bone he has not got was put on him'); assert.match(warned.join(), /chin/); assert.equal(other.proxy.visible, true, 'and the grey box was taken off'); assert.equal(await other.dress(url(await shuffled('', 3))), false, 'a skin of three times his budget was put on him');
  return 'a skin with its bones in any order goes on by their names and moves with them; one on a strange bone, or far too heavy, is refused and the grey box stays';
});

await group('files as they come', async () => {
  const url = glb => `data:model/gltf-binary;base64,${glb.toString('base64')}`, write = async root => Buffer.from(await new lib.GLTFExporter().parseAsync(root, { binary: true, onlyVisible: false })), worn = rig => rig.root.children.find(o => o.isSkinnedMesh && o !== rig.proxy);
  const a = v(), b = v(), off = (one, other) => { one.root.updateMatrixWorld(true); other.root.updateMatrixWorld(true); let worst = 0; const n = one.geometry?.getAttribute('position').count ?? worn(one).geometry.getAttribute('position').count; for (let i = 0; i < n; i += 97) { worn(one).getVertexPosition(i, a); other.proxy.getVertexPosition(i, b); worst = Math.max(worst, a.distanceTo(b)); } return worst; };
  /** Out of a program that has its Y somewhere else and its metres in hundreds: the bones stand under a frame that puts that right, and the skin is bound in the other space. */
  const foreign = async (tamper = () => {}) => {
    const rig = new HankRig(), frame = new THREE.Group(), g = rig.proxy.geometry.clone(), into = new THREE.Matrix4().makeRotationX(Math.PI / 2).scale(v([100, 100, 100])), out = into.clone().invert(); frame.applyMatrix4(out); g.applyMatrix4(into); rig.proxy.removeFromParent();
    // (the bones are put in the other space as well: longer, and turned)
    const top = rig.bones[0]; top.position.multiplyScalar(100).applyAxisAngle(v([1, 0, 0]), Math.PI / 2); top.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(v([1, 0, 0]), Math.PI / 2)); for (const bone of rig.bones.slice(1)) bone.position.multiplyScalar(100); rig.root.traverse(o => { if (!o.isBone && o !== rig.root && !o.isMesh) o.removeFromParent; }); frame.add(top); rig.root.add(frame); rig.root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(rig.bones, rig.bones.map(bone => bone.matrixWorld.clone().invert().multiply(out))), mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true })); rig.root.add(mesh); mesh.bind(skeleton, new THREE.Matrix4()); tamper(rig); rig.root.updateMatrixWorld(true); return write(rig.root);
  };
  const one = new HankRig(), plain = new HankRig(); warned = []; assert.equal(await one.dress(url(await foreign())), true, `a skin bound in another space was refused (${warned.at(-1)})`); for (const rig of [one, plain]) { rig.bone('upperarm_l').rotateZ(.7); rig.bone('spine_02').rotateX(.3); rig.stuff('chest', .2); } const far = off(one, plain); assert.ok(far < .002, `it stands ${far.toFixed(3)} m from where it should`);
  const bent = new HankRig(); warned = []; assert.equal(await bent.dress(url(await foreign(rig => { rig.bone('calf_l').position.y += 40; }))), false, 'a skin with a knee in another place was put on him'); assert.match(warned.join(), /calf_l is 0\.\d+ m from where it is in the table/);
  // What is on one bone needs no skin; and what is ten times too big is not a hat.
  const { rig: known } = all.find(q => q.plan.id === 'hank hat'), hat = (k, name) => { const root = new THREE.Group(), mesh = new THREE.Mesh(known.proxy.geometry.clone(), new THREE.MeshStandardMaterial({ vertexColors: true })); for (const q of ['skinIndex', 'skinWeight']) mesh.geometry.deleteAttribute(q); mesh.name = name; mesh.scale.setScalar(k); mesh.geometry.scale(1 / Math.min(k, 1), 1 / Math.min(k, 1), 1 / Math.min(k, 1)); root.add(mesh); return write(root); };
  const make = lib.modules.map(m => m.exports.hat).find(Boolean), bare = make(); warned = []; assert.equal(await bare.dress(url(await hat(.01, 'Hat.001'))), true, `a hat with no bones in it was refused (${warned.at(-1)})`); bare.bone('hat').rotateX(.5); const like = make(); like.bone('hat').rotateX(.5); assert.ok(off(bare, like) < 1e-4, 'the hat does not go with its bone'); const huge = make(); warned = []; assert.equal(await huge.dress(url(await hat(10, 'hat'))), false, 'a hat ten times the size was put on'); assert.match(warned.join(), /times the size/);
  // Six crows go about in one crow.
  const CROW = all.find(q => q.plan.id === 'crow').plan, six = Array.from({ length: 6 }, () => new lib.SkinRig(CROW)); assert.equal(await six[0].dress(url(files.get('crow')), six.slice(1)), true); assert.ok(six.every(rig => rig.dressed && worn(rig)?.geometry === worn(six[0]).geometry && worn(rig).skeleton === rig.skeleton), 'they are not all in it'); assert.equal(new Set(six.map(rig => worn(rig).material)).size, 6, 'if one of them flashes they all do');
  return `bound in another space he stands within ${(far * 1000).toFixed(1)} mm; a knee out of place and a hat ten times too big are refused and it is said why; a hat needs no bones; six crows wear one`;
});

await group('what is odd', async () => {
  // What a modelling program does without a word, and what a modeller forgets.
  const url = glb => `data:model/gltf-binary;base64,${glb.toString('base64')}`, write = async root => Buffer.from(await new lib.GLTFExporter().parseAsync(root, { binary: true, onlyVisible: false })), planOf = id => all.find(q => q.plan.id === id).plan, worn = rig => rig.root.children.filter(o => o.isSkinnedMesh && o !== rig.proxy), said = () => warned.join(' | ');
  const boned = plan => { const rig = new SkinRig(plan); rig.root.traverse(o => { if (/^socket/.test(o.name)) o.userData.gone = true; }); return rig; };
  // One bale, drawn on three bones: each is where its own bone is.
  const BALES = planOf('hank bales'), three = boned(BALES), one = new THREE.CylinderGeometry(.5, .5, 3.6, 12).rotateZ(Math.PI / 2), hay = new THREE.MeshStandardMaterial(); for (const n of [1, 2, 3]) three.bone(`bale_${n}_vol`).add(Object.assign(new THREE.Mesh(one, hay), { name: `Bale.00${n}` }));
  const bales = new SkinRig(BALES); warned = []; assert.equal(await bales.dress(url(await write(three.root))), true, said()); assert.deepEqual(worn(bales).map(w => Math.round(new THREE.Box3().setFromBufferAttribute(w.geometry.getAttribute('position')).getCenter(v()).x * 100)), [1, 2, 3].map(n => Math.round(three.bone(`bale_${n}_vol`).getWorldPosition(v()).x * 100)), 'three bales from one mesh are not in their three places'); assert.equal(new Set(worn(bales).map(w => w.material)).size, 1);
  // Mirrored, it is still seen from outside.
  const box = async k => { const root = new THREE.Group(), mesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, .4, 1.2), new THREE.MeshStandardMaterial()); mesh.scale.x = k; mesh.position.y = .15; root.add(mesh); const rig = new SkinRig(planOf('hank hat')); assert.equal(await rig.dress(url(await write(root))), true, said()); const g = worn(rig)[0].geometry, p = i => v().fromBufferAttribute(g.getAttribute('position'), g.index.getX(i)), n = v(); let out = 0; for (let i = 0; i < g.index.count; i += 3) { const [a, b, c] = [p(i), p(i + 1), p(i + 2)]; if (b.sub(a).cross(c.sub(a)).dot(n.fromBufferAttribute(g.getAttribute('normal'), g.index.getX(i))) > 0) out++; } return out / (g.index.count / 3); };
  assert.equal(await box(1), 1); assert.equal(await box(-1), 1, 'a mirrored part is inside out');
  // The grey box left in the file is not worn under what was modelled over it; alone, it is.
  const scythe = lib.modules.map(m => m.exports.scythe).find(Boolean), both = async () => { const rig = scythe(), own = new THREE.SkinnedMesh(rig.proxy.geometry, new THREE.MeshStandardMaterial()); own.name = 'Scythe'; rig.root.add(own); own.bind(rig.skeleton, new THREE.Matrix4()); return write(rig.root); }, held = scythe(), alone = scythe(); warned = []; assert.equal(await held.dress(url(await both())), true, said()); assert.deepEqual(worn(held).map(w => w.name), ['Scythe']); assert.match(said(), /grey box was left in it/); warned = []; assert.equal(await alone.dress(url(files.get('hank scythe'))), true); assert.equal(worn(alone).length, 1); assert.equal(said(), '');
  // A little out is worn, and said; an elbow a hand's breadth too low is not. And nothing has more triangles than the game allows.
  const bent = async (id, by) => { const rig = new HankRig(); rig.bone(id).position.y += by; rig.root.updateMatrixWorld(true); const g = rig.proxy.geometry; rig.proxy.removeFromParent(); const mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial()); rig.root.add(mesh); mesh.bind(new THREE.Skeleton(rig.bones, rig.bones.map(b => b.matrixWorld.clone().invert())), new THREE.Matrix4()); return write(rig.root); };
  const slack = new HankRig(); warned = []; assert.equal(await slack.dress(url(await bent('lowerarm_l', .05))), true, said()); assert.match(said(), /lowerarm_l is 0\.05 m/); assert.ok(!/hand_l/.test(said()), 'and all that hangs from it was blamed as well'); for (const [id, by] of [['lowerarm_l', .12], ['fingers_01_l', .04]]) { const rig = new HankRig(); warned = []; assert.equal(await rig.dress(url(await bent(id, by))), false, `${id} ${by} m out was worn`); assert.match(said(), new RegExp(id)); }
  const many = async n => { const root = new THREE.Group(); root.add(new THREE.Mesh(new THREE.PlaneGeometry(1.3, .4, n / 2, 1), new THREE.MeshStandardMaterial())); return write(root); }, HAT = planOf('hank hat'), heavy = async (budget, n) => { const rig = new SkinRig({ ...HAT, budget }); warned = []; return rig.dress(url(await many(n))); };
  assert.equal(await heavy(3000, 2800), true); assert.equal(said(), ''); assert.equal(await heavy(3000, 3800), true); assert.match(said(), /3800 triangles, where 3000/); assert.equal(await heavy(3000, 5000), false); assert.equal(await heavy(29000, 31000), false); assert.match(said(), /more than 30000/);
  // What is a lamp goes with the rig's glow, and what is hot with its heat.
  const glowing = new SkinRig(BALES); assert.equal(await glowing.dress(url(files.get('hank bales'))), true, said()); const shader = m => { const s = { uniforms: {}, vertexShader: '#include <skinnormal_vertex>', fragmentShader: '#include <common>#include <emissivemap_fragment>#include <opaque_fragment>' }; m.onBeforeCompile(s, null); return s; }, lit = worn(glowing).find(w => w.material.name === 'Lamp'); assert.equal(shader(lit.material).uniforms.uGlow, glowing.glow); assert.equal(worn(glowing).length, 2);
  const crow = new SkinRig(planOf('crow')), other = new SkinRig(planOf('crow')); assert.equal(await crow.dress(url(files.get('crow')), [other]), true, said()); for (const rig of [crow, other]) assert.equal(shader(worn(rig).find(w => w.material.name === 'Hot').material).uniforms.uHeat, rig.heat); for (const w of worn(crow)) assert.equal(shader(w.material).fragmentShader.split('uniform vec4 uFlash').length, 2, 'the same paint was fitted twice');
  return 'one mesh on three bones is in three places; mirrored parts are the right way out; a grey box left in is passed over; a joint 5 cm out is worn and said, 12 is refused; no more than 30000 triangles; lamps glow and beaks go hot';
});

await group('acts', async () => {
  // The start of it and the end of it, flown: what the exporter writes down.
  let rode = 0, snapped = 0, was = null, worst = 0, half = 0; const watch = (fight, { rig, body }) => {
    const hand = rig.bone('hand_r').quaternion, sleeve = rig.bone('lowerarm_twist_r').quaternion; if (fight.act === 'ride' && fight.actT > .2) { rode++; if (was && hand.angleTo(was) > 1) snapped++; half = Math.max(half, sleeve.angleTo(rig.rest[rig.at('lowerarm_twist_r')].q)); } was = hand.clone(); void body;
    rig.bones.forEach((bone, i) => { worst = Math.max(worst, bone.position.distanceTo(rig.rest[i].p)); });
  };
  const first = playFight(lib, { runs: [['good', 5, 1, 6]], acts: ['none'], watch }), last = playFight(lib, { runs: [['good', 9, 4, 45]], acts: ['none'], watch }); assert.ok(rode > 60, `he rode for ${rode} steps`); assert.ok(snapped <= 3, `his hand jumped ${snapped} times in ${rode} steps`); assert.ok(half > .05 && half < 1.65, `his sleeve goes ${half.toFixed(2)} rad round`); assert.ok(worst < .5, `a bone of his was moved ${worst.toFixed(2)} m`);
  const names = clips => clips.map(clip => clip.name); for (const act of ['rest', 'empty', 'sail', 'arms up', 'head round', 'post', 'notice', 'ride']) assert.ok(names(first.clips.get('hank')).includes(act), `no '${act}'`); for (const act of ['kite', 'lash', 'thrown', 'pole']) assert.ok(names(last.clips.get('hank')).includes(act), `no '${act}'`); assert.ok(first.clips.get('crow').length > 2 && first.clips.get('hank kite').length > 4);
  // Out of the file and on to him again, he does as he did.
  const one = all.find(q => q.plan.id === 'hank'), clips = last.clips.get('hank'), glb = await glbOf(one, lib, clips), { scene, animations } = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), ''); assert.deepEqual(names(animations), names(clips)); const bones = new Set(one.plan.joints.map(j => j.id)); for (const clip of animations) for (const track of clip.tracks) assert.ok(bones.has(track.name.split('.')[0]), `${clip.name} moves ${track.name}`);
  const mixer = new THREE.AnimationMixer(scene), pole = animations.find(clip => clip.name === 'pole'), at = clip => { mixer.stopAllAction(); mixer.clipAction(clip).play(); mixer.setTime(clip.duration * .5); scene.updateMatrixWorld(true); return id => scene.getObjectByName(id); }; let bone = at(pole); assert.ok(bone('belly_vol').scale.z < .2, 'on his pole he is full of straw'); bone = at(animations.find(clip => clip.name === 'rest')); assert.ok(Math.abs(bone('belly_vol').scale.z - 1) < 1e-6);
  const swing = first.reach.get('hank')[one.plan.joints.findIndex(j => j.id === 'upperarm_r')].swing; assert.ok(swing > 20 && swing < 180); const told = describe(one, lib, 0, clips, last.reach.get('hank')); assert.ok(told.clips.length === clips.length && told.joints.find(j => j.name === 'belly_vol').reach.squash.z[0] < .2);
  // Begun again out of the middle of something else, he is what he was the first time. (But for his left hand, for a moment: it goes up to the wire, and the kite is hung out after him.)
  const films = []; let clock = Infinity; playFight(lib, { runs: [['good', 5, 2, 12], ['poor', 3, 3, 5], ['good', 5, 2, 12]], acts: ['none'], watch: (fight, { rig }) => { if (fight.clock < clock) films.push([]); clock = fight.clock; films.at(-1).push(rig.bones.map(b => [b.name, b.position.clone(), b.quaternion.clone(), b.scale.clone()])); } }); const again = films.at(-1); assert.equal(films.length, 3);
  films[0].forEach((frame, k) => frame.forEach(([name, p, q, size], j) => { if (k < 60 && /^(clavicle|upperarm|lowerarm|hand|thumb|fingers)_.*l$/.test(name)) return; const [, p2, q2, size2] = again[k][j]; assert.ok(p.distanceTo(p2) < 1e-6 && Math.abs(q.dot(q2)) > 1 - 1e-6 && size.distanceTo(size2) < 1e-6, `begun again, his ${name} is elsewhere ${(k / 60).toFixed(1)} s on`); }));
  return `${clips.length} clips out of the last act alone, and they play; in ${rode} steps of riding his hand jumps ${snapped} times, and his sleeve goes ${(half * 57.3).toFixed(0)} degrees round with it; begun again, a round finds him as it did`;
});

await group('wardrobe', () => {
  const rigs = all.map(one => one.plan.id).sort(), told = Object.keys(lib.WARDROBE).sort(); assert.deepEqual(told, rigs, 'the wardrobe and the rigs of the fight are not the same list'); for (const [id, file] of Object.entries(lib.WARDROBE)) if (file) assert.ok(existsSync(new URL(`../public/enemies/hank-haywire/${file}`, import.meta.url)), `${id}: there is no ${file}`);
  return `${rigs.length} rigs, and a hook for each`;
});

await group('straw', () => {
  const rig = new HankRig(), same = (i, k = 1) => rig.bones[i].position.distanceTo(rig.rest[i].p) < 1e-9 && rig.bones[i].quaternion.angleTo(rig.rest[i].q) < 1e-6 && rig.bones[i].scale.distanceTo(v([k, k, k])) < 1e-9, told = [], took = new Set();
  for (const part of PARTS) {
    rig.toRest(); rig.stuff(part, 0); const moved = rig.bones.filter((_, i) => !same(i)); assert.ok(moved.length, `${part} has no straw in it`);
    for (const bone of moved) { assert.match(bone.name, LEAF, `${part} moves ${bone.name}`); assert.ok(!bone.children.some(c => c.isBone), `${bone.name} is scaled, and has something hanging from it`); assert.ok(!took.has(bone.name), `${bone.name} is in two parts of him`); took.add(bone.name); const { x, y, z } = bone.scale; assert.ok(x >= .45 && y >= .8 && z > .02 && z <= .25 && x > z * 4, `${part} empty is ${[x, y, z].map(n => n.toFixed(2))} of what it was: not cloth`); }
    rig.stuff(part, .5); for (const bone of moved) assert.ok(bone.scale.z > .3 && bone.scale.z < .9, `${part} is not half full at a half`); rig.stuff(part, 1); assert.ok(rig.bones.every((_, i) => same(i)), `${part} full is not as in the table`); told.push(part);
  }
  // (a brow is his face's to take away)
  rig.bones.forEach(bone => { if (LEAF.test(bone.name) && !/^brow_/.test(bone.name)) assert.ok(took.has(bone.name), `${bone.name} is never emptied`); });
  // All of him gone: no thicker than a coat on a hook, but for what is his face, his boots and his gloves, and the hoop of rope his trousers hang from.
  for (const part of PARTS) rig.stuff(part, 0); const deep = corners(rig).filter(c => /^(chest|belly|upperarm|lowerarm)_vol|^spine|^coat|^tail/.test(c.on)).map(c => c.p.z); assert.ok(Math.max(...deep) - Math.min(...deep) < .42, 'he is still fat'); return `${told.length} parts and ${took.size} leaves; nothing with anything hanging from it is scaled, full is as in the table, empty is wide and thin`;
});

await group('sail', () => {
  const rig = new HankRig(), moved = k => { rig.toRest(); rig.spread(k); return rig.bones.filter((bone, i) => bone.quaternion.angleTo(rig.rest[i].q) > 1e-6 || bone.position.distanceTo(rig.rest[i].p) > 1e-9 || bone.scale.distanceTo(v([1, 1, 1])) > 1e-9); };
  assert.equal(moved(0).length, 0, 'it is not at rest when it hangs'); for (const k of [.4, 1, 1.15]) for (const bone of moved(k)) { assert.match(bone.name, /^(coat|tail)_/, `it turns ${bone.name}`); assert.equal(bone.scale.x, 1); } assert.equal(moved(1).length, 10, 'some of his coat stays behind');
  // With his arms along the cross: from wrist to wrist, and from both to the foot of the stake, hardly a hole in it.
  for (const [s, k] of [['l', 1], ['r', -1]]) { point(rig, `clavicle_${s}`, [k, .02, -.1]); point(rig, `upperarm_${s}`, [k, .01, -.1]); point(rig, `lowerarm_${s}`, [k, 0, -.06]); } for (const part of PARTS) rig.stuff(part, 0);
  const list = corners(rig).filter(c => !/^(thigh|calf|foot|ball|head|jaw|eye|lid|brow|neck|rope|hand|thumb|fingers|cross)/.test(c.on)), STEP = .03, hole = new Set(); let whole = 0; for (let x = -1.2; x <= 1.2; x += STEP) for (let y = .66; y < 1.98; y += STEP) if (y > .66 + Math.abs(x) * 1.38 / 1.3) { hole.add(`${Math.round(x / STEP)},${Math.round(y / STEP)}`); whole++; }
  for (let i = 0; i < list.length; i += 3) { const [a, b, c] = [0, 1, 2].map(j => list[i + j].p), area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y); if (Math.abs(area) < 1e-9) continue; for (let gx = Math.floor(Math.min(a.x, b.x, c.x) / STEP); gx <= Math.max(a.x, b.x, c.x) / STEP; gx++) for (let gy = Math.floor(Math.min(a.y, b.y, c.y) / STEP); gy <= Math.max(a.y, b.y, c.y) / STEP; gy++) { const x = gx * STEP, y = gy * STEP, w = (p, q) => ((q.x - p.x) * (y - p.y) - (x - p.x) * (q.y - p.y)) / area; if (w(a, b) >= 0 && w(b, c) >= 0 && w(c, a) >= 0) hole.delete(`${gx},${gy}`); } }
  const torn = hole.size / whole; assert.ok(torn < .05, `${(torn * 100).toFixed(1)} % of it is holes`); return `only coat_* and tail_* turn, and nothing else; stretched, ${(100 - torn * 100).toFixed(1)} % of the kite from his wrists to the foot of the stake is cloth`;
});

await group('face', () => {
  // Seen from before him: what is over the middle of a button, and how wide his mouth is.
  const rig = new HankRig(), over = (list, x, y, names) => { let best = -9, on = ''; for (let i = 0; i < list.length; i += 3) { const [a, b, c] = [0, 1, 2].map(j => list[i + j].p), area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y); if (Math.abs(area) < 1e-10) continue; const w = (p, q) => ((q.x - p.x) * (y - p.y) - (x - p.x) * (q.y - p.y)) / area, w0 = w(b, c), w1 = w(c, a), w2 = w(a, b); if (w0 < 0 || w1 < 0 || w2 < 0) continue; const z = w0 * a.z + w1 * b.z + w2 * c.z; if (z > best && (!names || names.test(list[i].on))) { best = z; on = list[i].on; } } return on; };
  const seen = lid => { rig.toRest(); for (const s of ['l', 'r']) rig.bone(`lid_${s}`).rotateX(lid); const list = corners(rig); let n = 0, all_ = 0; for (const [k, r] of [[1, .08], [-1, .056]]) for (let i = 0; i < 12; i++) for (const q of [.25, .6, .95]) { const a = i / 12 * Math.PI * 2; all_++; if (over(list, k * .11 + Math.cos(a) * r * q, 2.42 + Math.sin(a) * r * q, /^(eye|lid)/).startsWith('eye')) n++; } return n / all_; };
  const open = seen(0), half = seen(.6), shut = seen(1.2); assert.ok(open > .9, `open, only ${(open * 100).toFixed(0)} % of his buttons is to be seen`); assert.ok(half > .2 && half < .85, `half shut, ${(half * 100).toFixed(0)} %`); assert.equal(shut, 0, `shut, ${(shut * 100).toFixed(0)} % of them still is`);
  const gape = jaw => { rig.toRest(); rig.bone('jaw').rotateX(jaw); const y = corners(rig).filter(c => c.on === 'jaw' && Math.abs(c.p.x) < .05 && c.p.z > .16).map(c => c.p.y); return Math.max(...y); }, wide = gape(0) - gape(.6); assert.ok(wide > .07, `his mouth opens ${wide.toFixed(2)} m`); rig.toRest(); const { HankFace, Frame } = lib.fight, face = new HankFace(rig), head = new Frame(), leaf = s => rig.bone(`brow_vol_${s}`).scale.x, shown = s => { const list = corners(rig).filter(c => c.on === `brow_vol_${s}`); return new THREE.Box3().setFromPoints(list.map(c => c.p)).getSize(v()).x; };
  for (let k = 0; k < 30; k++) face.step(1 / 60, null, head, 2, false); assert.ok(shown('l') > .2 && shown('r') > .2, 'he has not both his brows'); for (let k = 0; k < 30; k++) face.step(1 / 60, null, head, 3, false); assert.ok(shown('l') < .001 && shown('r') > .2 && leaf('l') > 0, 'his left brow did not go at the third blow'); face.cut(); face.step(1 / 60, null, head, 3, false); assert.ok(shown('l') < .001); rig.bones.forEach((bone, i) => assert.ok(bone.position.distanceTo(rig.rest[i].p) < .2, `${bone.name} was sent ${bone.position.distanceTo(rig.rest[i].p).toFixed(1)} m away`));
  return `buttons ${(open * 100).toFixed(0)} % to be seen at 0, ${(half * 100).toFixed(0)} at .6 and none at 1.2; his mouth opens ${wide.toFixed(2)} m at .6; one brow goes, where it is`;
});

console.warn = warn; void hank;
console.log(failed ? `${failed} of the groups above failed` : 'PASS Hank and his things: rigs that can be skinned, and a scarecrow that can be emptied and flown'); process.exit(failed ? 1 : 0);
