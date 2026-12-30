import assert from 'node:assert/strict';
import { withGates } from './ancient-gates-runner.mjs';

for (const bonus of [false, true]) await withGates(({ l, source, THREE }) => {
  const groups = new Map(), ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  const lips = source.components.filter(c => c.t === 'vertramp').map(c => ({
    x: c.p[0] - c.w - c.wallRise[0], y: c.p[1] + c.wallRise[0],
  }));
  assert.equal(l.totalCrates, bonus ? 46 : 209);
  for (const box of l.crates) {
    const c = source.components[box.mesh.userData.editorIdx];
    assert.equal(c.t, 'crate');
    if (!groups.has(c.nm)) groups.set(c.nm, []);
    groups.get(c.nm).push(box);
  }
  let suspended = 0, probes = 0;
  for (const [name, boxes] of groups) {
    const base = Math.min(...boxes.map(b => b.box.min.y));
    const centre = boxes.reduce((n, b) => n + b.mesh.position.x / boxes.length, 0);
    // Switches and paired bonuses are intentionally above a west wall.
    if (boxes.length <= 2) {
      assert.ok(boxes.length === 2 || boxes[0].bang);
      assert.ok(lips.some(lip => Math.abs(lip.x - centre) < .2 && base - lip.y > 5 && base - lip.y < 8), name);
      suspended += boxes.length;
      continue;
    }
    for (const { box, mesh } of boxes) {
      if (box.min.y > base + .01) {
        assert.ok(boxes.some(b => Math.abs(b.box.max.y - box.min.y) < .01 &&
          Math.abs(b.mesh.position.x - mesh.position.x) < .6), name + ' unsupported stack');
        continue;
      }
      for (const dx of [-.55, .55]) for (const dz of [-.55, .55]) {
        ray.set(new THREE.Vector3(mesh.position.x + dx, base + 3, mesh.position.z + dz), down);
        ray.far = 6;
        const hit = l.raycastGround(ray)[0];
        assert.ok(hit && Math.abs(hit.point.y - base) < .04, name + ' footing');
        probes++;
      }
    }
  }
  assert.equal(suspended, bonus ? 5 : 14);
  console.log(source.name, { probes, suspended, groups: groups.size });
}, { bonus });
