// A level that sets `batchedBlocks` has its plain blocks drawn as instances of one
// cube. The blocks stay in place, visible to rays and to every other reader, and are
// only culled from the views. A block that changes in a way the cube cannot follow
// draws itself.
import assert from 'node:assert/strict';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

const course = {
  v: 1, name: 'Plain blocks', spawn: [0, .1, 0], killY: -20, keepPlayFog: true, batchedBlocks: true, components: [
    { t: 'rigging', p: [0, 0, 15], w: 4, len: 5.6, yaw: 0, amp: 0 },
    { t: 'platform', p: [0, -.5, 0], s: [10, 1, 30], tex: 'solid', color: '#c8b07a' }, { t: 'wall', p: [8, 0, 0], s: [2, 6, 30], tex: 'solid', color: '#6e8068' },
    { t: 'platform', p: [0, -.5, -40], s: [10, 1, 20], tex: 'solid', color: '#c8b07a', slip: true }, { t: 'gate', p: [0, 0, -10] }],
};
await withBlockworksRuntime(async ({ l, p, tick, server, THREE }) => {
  const { PlainBlockBatch } = await server.ssrLoadModule('/src/plainBlockBatch.ts');
  const scene = new THREE.Scene(), owner = new THREE.Group(), components = [];
  scene.add(owner);
  const block = (p, s, { t = 'platform', color = 0x808080, yaw = 0, geometry, material, ...settings } = {}) => {
    const mesh = new THREE.Mesh(geometry ?? new THREE.BoxGeometry(...s),
      material ?? new THREE.MeshPhongMaterial({ color, specular: 0x1a1c20, shininess: 12, fog: false }));
    mesh.position.set(...p); mesh.rotation.y = yaw; mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.editorIdx = components.length;
    components.push({ t, p, s, tex: 'solid', color, ...settings });
    owner.add(mesh);
    return mesh;
  };
  const plain = [
    block([2, 1, -3], [4, 2, 6]), block([9.5, -7, -20], [.35, 12.7, 3], { color: 0x336699, yaw: .7 }),
    block([30, 4, -40], [18, .5, 9], { t: 'wall', color: 0xc8b07a, nm: 'terrace', grp: 3 }),
    block([100, 0, -10], [5, 5, 5]), block([90, 3, -50], [7, 1, 7], { yaw: -2.1, edgeGrinding: false }),
    // Another look: the same cell, but a draw of its own.
    block([12, 2, -30], [2, 2, 2], { material: new THREE.MeshPhongMaterial({ color: 0x55aa55, emissive: 0x101010 }) }),
    block([14, 2, -30], [3, 2, 1], { material: new THREE.MeshPhongMaterial({ color: 0xaa5555, emissive: 0x101010 }) }),
  ];
  const wedge = new THREE.BoxGeometry(2, 2, 2); wedge.attributes.position.setY(0, .5);
  const shared = new THREE.MeshPhongMaterial({ color: 0x777777 });
  const native = [
    block([-500, 0, 900], [4, 4, 4]), // alone in its cell
    block([4, 1, -9], [2, 2, 2], { slip: true }), block([4, 1, -12], [2, 2, 2], { tex: 'plank' }), block([5, 1, -12], [2, 2, 2], { t: 'crate' }),
    block([6, 1, -9], [2, 2, 2], { geometry: wedge }), block([6, 1, -14], [2, 2, 2], { geometry: new THREE.BoxGeometry(2, 2, 2, 2) }),
    block([6, 1, -17], [2, 2, 2], { material: new THREE.MeshPhongMaterial({ transparent: true, opacity: .5 }) }),
    block([6, 1, -20], [2, 2, 2], { material: new THREE.MeshPhongMaterial({ map: new THREE.Texture() }) }),
    block([6, 1, -23], [2, 2, 2], { material: new THREE.MeshLambertMaterial() }),
    block([8, 1, -23], [2, 2, 2], { material: shared }), block([8, 1, -26], [2, 2, 2], { material: shared }),
  ];
  scene.updateMatrixWorld(true);
  const batch = new PlainBlockBatch(owner, components);
  assert.ok(batch.root.children.includes(batch.drawFor(plain[0])), 'playtest observes the instance cell');
  assert.deepEqual(batch.diagnostics, { cells: 3, capacity: 7, visible: 7 }, 'two looks near the start and the far pair');

  const camera = new THREE.OrthographicCamera(-4000, 4000, 4000, -4000, -4000, 4000);
  camera.updateMatrixWorld();
  const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const corners = (matrix, geometry) => Array.from({ length: 24 }, (_, i) => new THREE.Vector3().fromBufferAttribute(geometry.attributes.position, i).applyMatrix4(matrix));
  /** The blocks that the cells draw: every instance has to be one of them, corner for corner and in its colour. */
  const check = (drawn, message) => {
    scene.updateMatrixWorld(true); batch.sync(); scene.updateMatrixWorld(true);
    const left = new Set(drawn), matrix = new THREE.Matrix4(), color = new THREE.Color();
    for (const cell of batch.root.children) {
      assert.equal(cell.visible, cell.count > 0);
      for (let i = 0; i < cell.count; i++) {
        cell.getMatrixAt(i, matrix); cell.getColorAt(i, color);
        const at = corners(matrix.premultiply(cell.matrixWorld), cell.geometry);
        const same = [...left].find(mesh => corners(mesh.matrixWorld, mesh.geometry).every((corner, k) => corner.distanceTo(at[k]) < 1e-4) &&
          Math.hypot(mesh.material.color.r - color.r, mesh.material.color.g - color.g, mesh.material.color.b - color.b) < 1e-6 &&
          mesh.material.emissive.equals(cell.material.emissive) && mesh.material.fog === cell.material.fog);
        assert.ok(same, `${message}: an instance matches no block`); left.delete(same);
        const sphere = cell.boundingSphere.clone().applyMatrix4(cell.matrixWorld);
        assert.ok(at.every(corner => sphere.distanceToPoint(corner) < 1e-3), `${message}: the cell's bounds hold its blocks`);
      }
    }
    assert.equal(left.size, 0, `${message}: a block is not drawn`);
    for (const mesh of [...plain, ...native]) {
      assert.equal(view.intersectsObject(mesh), !drawn.includes(mesh), `${message}: each block is drawn once`);
      assert.equal(mesh.material.visible, true, `${message}: nobody may take a block for an invisible one`);
    }
  };
  check(plain, 'as built');
  const ray = new THREE.Raycaster(new THREE.Vector3(2, 20, -3), new THREE.Vector3(0, -1, 0));
  assert.deepEqual(ray.intersectObject(scene, true).map(hit => hit.object), [plain[0], plain[0]], 'rays meet the block, never the batch');
  assert.equal(new THREE.Box3().setFromObject(plain[0]).max.y, 2, 'its bounds stay its own');

  plain[0].position.y += 3; check(plain, 'moved');
  plain[1].material.color.set(0xff0000); check(plain, 'recoloured');
  plain[4].rotation.y = 1; check(plain, 'turned');
  plain[4].scale.set(1, 2, 1); check(plain, 'stretched');
  plain[2].visible = false; check(plain.filter(mesh => mesh !== plain[2]), 'hidden');
  plain[2].visible = true; check(plain, 'shown again');
  const own = plain[3].material; plain[3].material = new THREE.MeshPhongMaterial({ color: 0x123456 });
  check(plain.filter(mesh => mesh !== plain[3]), 'given another material');
  plain[3].material = own; own.transparent = true; check(plain.filter(mesh => mesh !== plain[3]), 'made see-through');
  own.transparent = false; owner.remove(plain[4]); check([...plain.slice(0, 4), ...plain.slice(5)], 'taken out');
  owner.add(plain[4]); check(plain, 'restored');
  plain[5].visible = plain[6].visible = false; check(plain.slice(0, 5), 'an empty cell');
  plain[5].visible = plain[6].visible = true;

  // The in-game editor hides its ghosts when it closes. The batch carries their mark, but it has to stay.
  for (const object of [batch.root, ...batch.root.children]) object.visible = false;
  check(plain, 'after the editor');
  assert.equal(batch.root.visible, true);
  assert.deepEqual(batch.samples.map(cell => cell.material.emissive.getHex()).sort(), [0, 0x101010], 'one cell of each look to warm up');

  // The app's shadow pass marks the batch as a ghost; the next update takes the blocks' flags again.
  for (const cell of batch.root.children) cell.castShadow = cell.receiveShadow = false;
  batch.sync();
  assert.ok(batch.root.children.every(cell => cell.castShadow && cell.receiveShadow), 'shadow flags follow the blocks');
  plain[0].castShadow = false; batch.sync();
  assert.equal(batch.root.children[0].castShadow, false);

  batch.dispose(); batch.dispose(); batch.sync();
  assert.equal(batch.root.parent, null);
  assert.ok([...plain, ...native].every(mesh => view.intersectsObject(mesh)), 'every block draws itself again');

  // In a real level, which has to ask for it.
  assert.equal(l.ladders.length, 1);
  assert.deepEqual(l.plainBlockBatch?.diagnostics, { cells: 1, capacity: 2, visible: 2 }, 'the landing above the net and the wall share a cell');
  for (let i = 0; i < 60; i++) tick({});
  assert.ok(p.grounded && Math.abs(p.pos.y) < .1, 'he stands on a floor that the batch draws');
  const { Level, normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  const { batchedBlocks, ...quiet } = course, other = new Level(new THREE.Scene(), { id: 'quiet', name: quiet.name, data: quiet });
  assert.equal(other.plainBlockBatch, null, 'no other level is touched'); other.dispose();
  assert.equal(normalizeCustomLevelData(course).batchedBlocks, batchedBlocks, 'the setting survives a save');
  assert.equal(normalizeCustomLevelData({ ...course, batchedBlocks: 'yes' }), null);
  console.log('PASS plain blocks are drawn by the cell, block for block, and stay in place for everything else');
}, { source: () => course, levelId: 'plain-blocks', maxFrames: 600, trace: false });
