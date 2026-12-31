import assert from 'node:assert/strict';
import { withGates } from './ancient-gates-runner.mjs';

for (const bonus of [false, true]) await withGates(({ l, source, THREE }) => {
  const groups = new Map(), ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  const lips = source.components.filter(c => c.t === 'vertramp').map(c => ({
    x: c.p[0] - c.w - c.wallRise[0], y: c.p[1] + c.wallRise[0],
  }));
  const count = source.components.filter(c => c.t === 'crate' && !['bang', 'nitrobang'].includes(c.kind)).length;
  assert.equal(l.totalCrates, count + l.checkpoints.length + l.bonusCrateTotal);
  assert.equal(l.nitroClearDiagnostics.switches, l.nitroClearDiagnostics.nitros > 0 ? 1 : 0);
  for (const box of l.crates) {
    if (box.systemicEndNitroBang) continue;
    const c = source.components[box.mesh.userData.editorIdx];
    assert.equal(c.t, 'crate');
    if (!groups.has(c.nm)) groups.set(c.nm, []);
    groups.get(c.nm).push(box);
  }
  let suspended = 0, probes = 0;
  for (const [name, boxes] of groups) {
    const base = Math.min(...boxes.map(b => b.box.min.y));
    const centre = boxes.reduce((n, b) => n + b.mesh.position.x / boxes.length, 0);
    // Lashings are supported by the moving ropes, and every TNT is
    // within the blast of a Nitro for the finish switch to clean up.
    const onShelf = name === 'Second hand';
    if (boxes.some(b => b.tnt || b.nitro)) {
      for (const b of boxes) {
        if (b.held) assert.ok(l.ladders.some(net => net.charges.includes(b)), name);
        else if (!onShelf) assert.ok(l.rails.some(rail => rail.closestDistance(b.mesh.position) < 1.2), name);
        if (b.tnt) assert.ok(boxes.some(n => n.nitro && n.mesh.position.distanceTo(b.mesh.position) < 2.75), name);
      }
      if (!onShelf) continue;
    }
    if (name === 'Hour hand') {
      const lower = groups.get('Second hand');
      assert.ok(lower.length === 2 && boxes.length === 3);
      assert.ok(Math.abs(centre - (lower[0].mesh.position.x + lower[1].mesh.position.x) / 2) < .01);
      assert.ok(Math.abs(base - lower[0].box.min.y - 2.7) < .01, 'charged ollie hits the life above the bombs');
      suspended += boxes.length;
      continue;
    }
    if (source.components.some(c => c.t === 'trampoline' && centre > c.p[0] &&
        centre < c.p[0] + 12 && base > c.p[1] + 5)) {
      suspended += boxes.length;
      continue;
    }
    // Switches and paired bonuses are intentionally above a west wall.
    if (boxes.length <= 2 && !onShelf) {
      assert.ok(boxes.length === 2 || boxes[0].bang);
      assert.ok(lips.some(lip => Math.abs(lip.x - centre) < .2 && base - lip.y > 5 && base - lip.y < 8), name);
      suspended += boxes.length;
      continue;
    }
    for (const { box, mesh } of boxes) {
      if (box.min.y > base + .01) {
        // A connected crossbar can span the centre of a hollow arch.
        const tier = boxes.filter(b => Math.abs(b.box.min.y - box.min.y) < .01);
        assert.ok(tier.some(c => boxes.some(b => Math.abs(b.box.max.y - box.min.y) < .01 &&
          Math.abs(b.mesh.position.x - c.mesh.position.x) < .6)), name + ' unsupported tier');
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
  assert.ok(suspended && probes);
  console.log(source.name, { probes, suspended, groups: groups.size });
}, { bonus });
