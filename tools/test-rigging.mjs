// Compare real rope geometry with the holds, including after an editor turn and resize.
import assert from 'node:assert/strict';
import { withSkateRuntime } from './jungle-cup-harness.mjs';

const nets = [
  { t: 'rigging', p: [0, 5.6, 0] },
  { t: 'rigging', p: [-5, 8, -11], len: 7.45, w: 5.7, yaw: 37, amp: .21, speed: 1.4, phase: -.8 },
  { t: 'rigging', p: [4, 2.4, -21], len: 2.4, w: 2.4, amp: 0 },
  { t: 'rigging', p: [4, 30, -28], len: 30, w: 12.8, amp: .35, speed: 4 },
];
const data = { v: 1, name: 'Ship rigging', spawn: [0, .1, 1], killY: -10, components: [
  ...nets, { t: 'platform', p: [0, -.5, 0], s: [20, 1, 14] }, { t: 'gate', p: [0, 0, -5] },
] };
let released = 0;
await withSkateRuntime(async ({ server, THREE, level }) => {
  const { normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  const { Editor } = await server.ssrLoadModule('/src/editor.ts');
  const saved = normalizeCustomLevelData(structuredClone(level.captureData()));
  assert.deepEqual(saved?.components.filter(c => c.t === 'rigging'), nets);
  for (const patch of [{ w: 2.39 }, { w: 12.81 }, { w: '7' }, { len: 2 }, { len: 31 },
    { speed: -1 }, { speed: 4.1 }, { amp: -.1 }, { amp: .36 }, { t: 'ropeladder', amp: 0 }]) {
    const invalid = structuredClone(data);
    Object.assign(invalid.components[0], patch);
    assert.equal(normalizeCustomLevelData(invalid), null, JSON.stringify(patch));
  }
  const [plain, moving, still] = level.ladders;
  assert.ok(plain.rigging && plain.rope);
  assert.deepEqual([plain.columns, plain.count, plain.cellWidth], [8, 8, .8]);
  const triangles = level.ladders.map(net => {
    let total = 0;
    net.root.traverse(mesh => {
      if (!mesh.isMesh) return;
      total += mesh.geometry.index.count / 3 * (mesh.isInstancedMesh ? mesh.count : 1);
      if (mesh.isInstancedMesh) mesh.addEventListener('dispose', () => released++);
    });
    assert.ok(total < 30000, `net has ${total} triangles`);
    return total;
  });
  const rows = moving.root.getObjectByName('Ratlines');
  const lines = moving.root.getObjectByName('Shrouds');
  const pinned = still.root.getObjectByName('Ratlines');
  const fixedVersion = pinned.instanceMatrix.version, movingVersion = rows.instanceMatrix.version;
  assert.equal(rows.count, moving.count + 1);
  assert.equal(lines.count, moving.columns + 1);
  const ray = new THREE.Raycaster(), point = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
  const offset = new THREE.Matrix4();
  let worst = 0;
  for (const dt of [.17, .68, .73, 1, .94]) {
    level.update(dt);
    moving.root.updateWorldMatrix(true, true);
    for (let i = 0; i < rows.count; i++) {
      const height = moving.len - moving.pitch * i;
      for (let j = 0; j < moving.columns; j++) {
        const x = (j + .5) * moving.cellWidth - moving.halfWidth;
        const hold = moving.at(height, new THREE.Vector3(), x);
        // Probe the actual top of the hemp under a shoe.
        ray.set(point.copy(hold).addScaledVector(down, -.3), down);
        const hit = ray.intersectObject(rows)[0];
        assert.equal(hit?.instanceId, i, 'one visible ratline at each hold');
        worst = Math.max(worst, Math.abs(hit.distance - (.3 - .061)));
        if (i < moving.count) {
          ray.set(moving.feet(height - moving.pitch / 2, point, x), moving.out.clone().negate());
          assert.equal(ray.intersectObjects([rows, lines]).length, 0, 'the square stays open');
        }
      }
    }
    // Check both ends of every moving vertical cord against the same curve.
    const pos = lines.geometry.attributes.position;
    for (let j = 0; j < lines.count; j++) {
      lines.getMatrixAt(j, offset);
      const x = j * moving.cellWidth - moving.halfWidth;
      for (const height of [0, moving.len]) {
        const ring = height ? 0 : pos.count - 9;
        const centre = new THREE.Vector3();
        for (let k = 0; k < 8; k++) centre.add(point.fromBufferAttribute(pos, ring + k));
        lines.localToWorld(centre.multiplyScalar(1 / 8).applyMatrix4(offset));
        worst = Math.max(worst, centre.distanceTo(moving.at(height, point, x)));
      }
    }
  }
  assert.ok(worst < .00001, `moving rendered contact error ${worst} m`);
  assert.ok(rows.instanceMatrix.version > movingVersion);
  assert.equal(pinned.instanceMatrix.version, fixedVersion, 'pinned nets do not re-upload');

  const editor = Object.assign(Object.create(Editor.prototype), {
    data: structuredClone(data), sel: [0], commit() {}, renderProps() {},
  });
  editor.rotateSelection(90);
  const c = editor.data.components[0];
  assert.equal(c.yaw, 90);
  const handles = editor.handleDefsFor(c);
  assert.equal(handles.length, 3);
  assert.equal(c.w, undefined, 'inspecting a sparse net preserves the source');
  const orig = editor.concreteClone(c);
  const right = handles.find(h => h.dir.z < -.99);
  right.apply(orig, c, 100);
  assert.equal(c.w, 12.8);
  assert.ok(Math.abs(c.p[2] + c.w / 2 - orig.w / 2) < 1e-9, 'far edge stays planted');
  handles.find(h => h.dir.y === -1).apply(orig, c, -100);
  assert.equal(c.len, 2.4);
  editor.applyScaleNoCommit(2, 2, .5, new THREE.Vector3());
  assert.equal(c.w, 6.4);
  assert.equal(c.len, 4.8);
  assert.ok(normalizeCustomLevelData(editor.data));
  console.log(`PASS rigging · ${triangles[0]} default / ${Math.max(...triangles)} max triangles · ${(worst * 1e3).toFixed(4)} mm peak hold error · editor round trip`);
}, { levelEntry: { id: 'rigging-check', name: data.name, data } });
assert.equal(released, nets.length * 2, 'release all instance buffers on level disposal');
