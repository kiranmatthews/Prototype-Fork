// The second study of the Storm head redesigns (middle-b, extreme-b) is sculpted
// at load time from the one rigged head. This checks the sculpt on the shipped
// asset: the surface never folds, the rig and triangle budget are untouched, the
// features the designs are about really change, and the jaw still opens as one
// piece. It then checks the designs as the game mounts them, and their
// comparison sequence.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createServer } from 'vite';

const repoRoot = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const TRIANGLE_BUDGET = 30000;

/** Read the parts of a binary glTF this test needs: float VEC3 attributes, morph targets and index counts. */
function readHead(glb) {
  const view = new DataView(glb.buffer, glb.byteOffset, glb.byteLength);
  assert.equal(view.getUint32(0, true), 0x46546c67, 'head.glb.gz holds a binary glTF');
  const jsonLength = view.getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + jsonLength)));
  const bin = glb.subarray(20 + jsonLength + 8);
  const bytes = (index, offset, length) => {
    const bufferView = gltf.bufferViews[index];
    const start = (bufferView.byteOffset ?? 0) + offset;
    // A fresh copy, so its ArrayBuffer is exactly these bytes.
    return new Uint8Array(bin.subarray(start, start + length));
  };
  const vec3 = index => {
    const accessor = gltf.accessors[index];
    assert.equal(accessor.componentType, 5126);
    assert.equal(accessor.type, 'VEC3');
    const out = accessor.bufferView === undefined
      ? new Float32Array(accessor.count * 3)
      : new Float32Array(bytes(accessor.bufferView, accessor.byteOffset ?? 0, accessor.count * 12).buffer);
    if (accessor.sparse) {
      const { count, indices, values } = accessor.sparse;
      const wide = indices.componentType === 5125 ? 4 : indices.componentType === 5123 ? 2 : 1;
      const raw = bytes(indices.bufferView, indices.byteOffset ?? 0, count * wide);
      const at = wide === 4 ? new Uint32Array(raw.buffer) : wide === 2 ? new Uint16Array(raw.buffer) : raw;
      const moved = new Float32Array(bytes(values.bufferView, values.byteOffset ?? 0, count * 12).buffer);
      for (let i = 0; i < count; i++) out.set(moved.subarray(i * 3, i * 3 + 3), at[i] * 3);
    }
    return out;
  };
  let triangles = 0;
  const meshes = gltf.nodes.filter(node => node.mesh !== undefined).map(node => {
    const mesh = gltf.meshes[node.mesh];
    assert.equal(mesh.primitives.length, 1, mesh.name + ' is one primitive');
    const primitive = mesh.primitives[0], targets = primitive.targets ?? [];
    triangles += gltf.accessors[primitive.indices].count / 3;
    return {
      name: node.name,
      position: vec3(primitive.attributes.POSITION),
      normal: vec3(primitive.attributes.NORMAL),
      color: vec3(primitive.attributes.COLOR_0),
      colorItemSize: 3,
      morphNames: mesh.extras?.targetNames ?? [],
      morphPosition: targets.map(target => vec3(target.POSITION)),
      morphNormal: targets.map(target => vec3(target.NORMAL)),
    };
  });
  const ears = gltf.nodes.filter(node => /^Storm-ear-/.test(node.name ?? '')).length;
  return { meshes, ears, triangles };
}

const copy = head => ({
  meshes: head.meshes.map(mesh => ({
    ...mesh,
    position: mesh.position.slice(), normal: mesh.normal.slice(), color: mesh.color.slice(),
    morphPosition: mesh.morphPosition.map(delta => delta.slice()),
    morphNormal: mesh.morphNormal.map(delta => delta.slice()),
  })),
});

function bounds(position, keep = () => true) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let o = 0; o < position.length; o += 3) {
    if (!keep(position[o], position[o + 1], position[o + 2])) continue;
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], position[o + axis]);
      max[axis] = Math.max(max[axis], position[o + axis]);
    }
  }
  return { min, max, size: max.map((value, axis) => value - min[axis]) };
}

const server = await createServer({ root: repoRoot, appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } });
try {
  const sculpt = await server.ssrLoadModule('/src/character/stormHeadSculpt.ts');
  const glb = gunzipSync(await readFile(resolve(repoRoot, 'public/characters/storm-head/head.glb.gz')));
  const source = readHead(glb);
  const part = (head, name) => head.meshes.find(mesh => mesh.name === name);

  // The asset and its budget: the designs add no geometry, so this is the count for all three.
  assert.equal(source.meshes.length, 13);
  assert.equal(source.triangles, 28266);
  assert.ok(source.triangles <= TRIANGLE_BUDGET, 'the head stays inside the 30,000-triangle model budget');
  assert.equal(part(source, 'Storm-head').morphNames.length, 48, 'the facial rig is 48 morph targets');
  assert.equal(source.ears, 2, 'the two ear sockets that pivot the head on the neck');

  assert.deepEqual(sculpt.STORM_HEAD_SCULPT_AMOUNTS, { 'middle-b': 0.5, 'extreme-b': 1 });
  assert.equal(sculpt.stormHeadSculptRecipe(0), null, 'the original design leaves the asset untouched');

  const designs = {};
  for (const [id, amount] of [['original', 0], ['middle', 0.5], ['extreme', 1]]) {
    const head = copy(source);
    const recipe = sculpt.stormHeadSculptRecipe(amount);
    if (recipe) {
      const report = sculpt.sculptStormHead(head.meshes, recipe);
      assert.ok(report.minDeterminant > 0.2, `${id}: the surface must not fold or pinch (min volume change ${report.minDeterminant})`);
      assert.equal(report.vertices, source.meshes.reduce((sum, mesh) => sum + mesh.position.length / 3, 0));
      // Same result every time: three actors can share one cached design.
      const again = copy(source);
      sculpt.sculptStormHead(again.meshes, sculpt.stormHeadSculptRecipe(amount));
      head.meshes.forEach((mesh, index) => assert.deepEqual(mesh.position, again.meshes[index].position, `${id}: ${mesh.name} is deterministic`));
    }
    for (const mesh of head.meshes) {
      const original = part(source, mesh.name);
      assert.equal(mesh.position.length, original.position.length, `${id}: ${mesh.name} keeps its vertices`);
      assert.equal(mesh.morphPosition.length, original.morphPosition.length, `${id}: ${mesh.name} keeps its morph targets`);
      for (const array of [mesh.position, mesh.normal, ...mesh.morphPosition, ...mesh.morphNormal]) {
        assert.ok(array.every(Number.isFinite), `${id}: ${mesh.name} has only finite values`);
      }
      for (let o = 0; o < mesh.normal.length; o += 3) {
        const length = Math.hypot(mesh.normal[o], mesh.normal[o + 1], mesh.normal[o + 2]);
        assert.ok(Math.abs(length - 1) < 1e-3, `${id}: ${mesh.name} normals stay unit length`);
      }
    }
    designs[id] = head;
  }
  const { original, middle, extreme } = designs;
  part(original, 'Storm-head').position.forEach((value, index) => assert.equal(value, part(source, 'Storm-head').position[index]));

  // Eyes: bigger, and a plain black pupil on white with no blue iris left.
  const blue = head => {
    const { color } = part(head, 'Storm-eye_anim.L');
    let most = 0;
    for (let c = 0; c < color.length; c += 3) most = Math.max(most, color[c + 2] - color[c]);
    return most;
  };
  assert.ok(blue(original) > 0.05, 'the supplied eye has a blue iris');
  for (const [id, head] of [['middle', middle], ['extreme', extreme]]) {
    assert.ok(blue(head) < 0.01, `${id}: no blue iris`);
    const { color } = part(head, 'Storm-eye_anim.L');
    let black = 0;
    for (let c = 0; c < color.length; c += 3) if (color[c] < 0.02 && color[c + 1] < 0.02 && color[c + 2] < 0.02) black++;
    assert.ok(black >= 16, `${id}: has a black pupil`);
  }
  const eyeHeight = head => bounds(part(head, 'Storm-eye_anim.L').position).size[1];
  assert.ok(eyeHeight(middle) > eyeHeight(original) * 1.15 && eyeHeight(extreme) > eyeHeight(middle) * 1.1,
    `eyes grow from design to design (${[original, middle, extreme].map(head => eyeHeight(head).toFixed(4))})`);

  // Mouth and its contents: much bigger, and the two rows of teeth keep their bite.
  const teethWidth = head => bounds(part(head, 'Storm-teeth_top').position).size[0];
  assert.ok(teethWidth(middle) > teethWidth(original) * 1.2, 'in the middle: bigger teeth');
  assert.ok(teethWidth(extreme) > teethWidth(original) * 1.5, 'extreme: much bigger teeth');
  const tongueWidth = head => bounds(part(head, 'Storm-tongue').position).size[0];
  assert.ok(tongueWidth(extreme) > tongueWidth(original) * 1.3, 'extreme: bigger tongue');
  const bite = head => bounds(part(head, 'Storm-teeth_bottom').position).size[0] / teethWidth(head);
  assert.ok(Math.abs(bite(extreme) - bite(original)) < 1e-4 && Math.abs(bite(middle) - bite(original)) < 1e-4,
    'the lower row stays in proportion to the upper row');

  // Jaw: longer and broader below the mouth, while the top of the head stays put.
  const skin = head => part(head, 'Storm-head').position;
  const chin = head => bounds(skin(head)).min[1];
  assert.ok(chin(middle) < chin(original) - 0.005 && chin(extreme) < chin(middle) - 0.01,
    `the chin drops from design to design (${[original, middle, extreme].map(head => chin(head).toFixed(4))})`);
  const jawWidth = head => bounds(skin(head), (x, y) => y < chin(head) + 0.03).size[0];
  assert.ok(jawWidth(middle) > jawWidth(original) * 1.04 && jawWidth(extreme) > jawWidth(original) * 1.15,
    `the chin broadens from design to design (${[original, middle, extreme].map(head => jawWidth(head).toFixed(4))})`);
  assert.ok(Math.abs(bounds(skin(extreme)).max[1] - bounds(skin(original)).max[1]) < 1e-4, 'the top of the head is unchanged');
  // The ears themselves stay where they are while the jaw beside them grows.
  const earTip = head => bounds(skin(head)).max[0];
  assert.ok(Math.abs(earTip(extreme) - earTip(original)) < 0.002, `the ears stay put (${earTip(original).toFixed(4)} → ${earTip(extreme).toFixed(4)})`);

  // The jaw opens as one piece: everything it carries takes the jaw's own
  // scale, so the gums and tongue cannot slide through the chin on the bigger designs.
  const jawOpen = (head, name) => {
    const mesh = part(head, name), index = mesh.morphNames.indexOf('jawOpen');
    assert.ok(index >= 0, name + ' has a jawOpen morph');
    return mesh.morphPosition[index];
  };
  const frontTooth = jawOpen(source, 'Storm-teeth_bottom');
  const reach = Math.hypot(frontTooth[0], frontTooth[1], frontTooth[2]);
  for (const [id, head] of [['middle', middle], ['extreme', extreme]]) {
    // How far the morph now carries each vertex, per axis, against the supplied head.
    const scales = (name, keep = () => true) => {
      const before = jawOpen(source, name), after = jawOpen(head, name), up = [], forward = [];
      for (let o = 0; o < before.length; o += 3) {
        if (!keep(Math.hypot(before[o], before[o + 1], before[o + 2]))) continue;
        if (Math.abs(before[o + 1]) > 0.01) up.push(after[o + 1] / before[o + 1]);
        if (Math.abs(before[o + 2]) > 0.01) forward.push(after[o + 2] / before[o + 2]);
      }
      return { up, forward };
    };
    const bone = scales('Storm-teeth_bottom');
    const jawUp = bone.up[0], jawForward = bone.forward[0];
    assert.ok(jawUp > 1.1, `${id}: the bigger mouth opens further (${jawUp.toFixed(3)}×)`);
    for (const name of ['Storm-teeth_bottom', 'Storm-gums_bottom', 'Storm-tongue']) {
      const { up, forward } = scales(name);
      assert.ok(up.length > 100 && forward.length > 100, `${id}: sampled ${name} (${up.length}, ${forward.length})`);
      assert.ok(up.every(value => Math.abs(value - jawUp) < 1e-3) && forward.every(value => Math.abs(value - jawForward) < 1e-3),
        `${id}: ${name} opens by the jaw's own scale`);
    }
    // Chin skin that swings as far as the front teeth follows the jaw to within one per cent.
    const chinSkin = scales('Storm-head', size => size >= reach * 0.98);
    assert.ok(chinSkin.up.length > 50, `${id}: sampled the chin (${chinSkin.up.length})`);
    assert.ok(chinSkin.up.every(value => Math.abs(value / jawUp - 1) < 0.01) && chinSkin.forward.every(value => Math.abs(value / jawForward - 1) < 0.01),
      `${id}: the chin opens with the jaw`);
  }

  // Plain black pupils on the supplied eyeballs read cross-eyed, so each eye rests turned part of the way out.
  const pupilX = (head, side) => {
    const { position, color } = part(head, 'Storm-eye_anim.' + side);
    let sum = 0, count = 0;
    for (let o = 0; o < position.length; o += 3) {
      if (color[o] < 0.02 && color[o + 1] < 0.02 && color[o + 2] < 0.02) { sum += position[o]; count++; }
    }
    return sum / count;
  };
  const straight = copy(source);
  sculpt.sculptStormHead(straight.meshes, { ...sculpt.stormHeadSculptRecipe(1), restPose: {} });
  assert.ok(pupilX(extreme, 'L') > pupilX(straight, 'L') + 0.004 && pupilX(extreme, 'R') < pupilX(straight, 'R') - 0.004,
    'each pupil rests turned out from the nose');

  // As the game mounts them: each design is a new scene on the one rig, and the supplied head is left alone.
  const { StormHead } = await server.ssrLoadModule('/src/character/stormHead.ts');
  const { scene: supplied } = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '');
  const suppliedSkin = supplied.getObjectByName('Storm-head');
  const suppliedPositions = suppliedSkin.geometry.attributes.position.array.slice();
  const mounted = [new StormHead(supplied), ...Object.keys(sculpt.STORM_HEAD_SCULPT_AMOUNTS).map(design => new StormHead(sculpt.sculptStormHeadTemplate(supplied, design)))];
  assert.deepEqual(suppliedSkin.geometry.attributes.position.array, suppliedPositions, 'building a design keeps the supplied mesh intact');
  for (const [index, head] of mounted.entries()) {
    assert.equal(head.triangles, source.triangles);
    assert.deepEqual([...head.channels.keys()], [...mounted[0].channels.keys()], 'the same 48 facial channels, in the same order');
    assert.equal(head.channels.size, 48);
    assert.deepEqual(head.earMidpoint.toArray(), mounted[0].earMidpoint.toArray(), 'every design pivots on the neck at the same point');
    const skinPart = head.root.getObjectByName('Storm-head');
    if (index) assert.notEqual(skinPart.geometry, suppliedSkin.geometry);
    // The mounted geometry is the sculpt checked above.
    const expected = part(index === 1 ? middle : index === 2 ? extreme : original, 'Storm-head').position;
    assert.deepEqual(skinPart.geometry.attributes.position.array, expected);
    // A highlight across a black pupil reads as grey, so the restyled eyes are matte. The supplied eyes stay glossy.
    const eyeParts = [];
    head.root.traverse(node => { if (node.isMesh && node.name.startsWith('Storm-eye_')) eyeParts.push(node); });
    assert.equal(eyeParts.length, 4, 'two eyes and their two catch-lights');
    const suppliedEye = supplied.getObjectByName(eyeParts[0].name).material;
    assert.ok(suppliedEye.roughness < 0.4, 'the supplied eye material is left as it came');
    for (const eye of eyeParts) {
      if (index) assert.ok(eye.material !== suppliedEye && eye.material.roughness === 1 && eye.material.vertexColors, eye.name + ' is matte');
      else assert.equal(eye.material, suppliedEye);
    }
  }
  assert.throws(() => sculpt.sculptStormHeadTemplate(supplied, 'nonsense'), /Unknown Storm head design/);

  // The comparison sequence: the three heads in a row, performing the hero's take together.
  const { validateCutsceneSequence } = await server.ssrLoadModule('/src/cutscene/schema.ts');
  const sequence = JSON.parse(await readFile(resolve(repoRoot, 'public/characters/storm-head/sequence-storm-heads.json'), 'utf8'));
  assert.deepEqual(validateCutsceneSequence(sequence), []);
  assert.equal(sequence.faceComparison, true);
  const row = [...sequence.actors].sort((a, b) => a.offset[0] - b.offset[0]);
  assert.deepEqual(row.map(actor => actor.displayName), ['Original', 'In the middle', 'Extreme']);
  assert.deepEqual(row.map(actor => actor.appearance.stormSculpt ?? 'original'), ['original', 'middle-b', 'extreme-b']);
  for (const actor of sequence.actors) {
    assert.equal(actor.appearance.head, 'storm');
    if (actor.role === 'primary-player') assert.equal(actor.performanceFile, 'performance-avatar.json');
    else assert.ok(actor.sharePrimaryPerformance && !actor.performanceFile && !actor.proceduralActing, actor.id + ' performs the hero\'s take');
  }
  const misspelt = structuredClone(sequence);
  misspelt.actors[0].appearance.stormSculpt = 'extreme-c';
  assert.ok(validateCutsceneSequence(misspelt).some(error => /unknown stormSculpt extreme-c/.test(error)), 'a misspelt design is reported');

  console.log(`PASS Storm head designs (${source.triangles} triangles, 13 parts, 48 morphs; chin ${[original, middle, extreme].map(head => chin(head).toFixed(3)).join(' → ')}; teeth ×${(teethWidth(middle) / teethWidth(original)).toFixed(2)} / ×${(teethWidth(extreme) / teethWidth(original)).toFixed(2)}; eyes ×${(eyeHeight(middle) / eyeHeight(original)).toFixed(2)} / ×${(eyeHeight(extreme) / eyeHeight(original)).toFixed(2)})`);
} finally {
  await server.close();
}
