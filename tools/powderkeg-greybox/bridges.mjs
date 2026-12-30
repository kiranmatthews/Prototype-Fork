// Each pair starts from rest on its real approach. Do not spawn on the boxes.
// No substitute rail and no crate or switch state edits.
import assert from 'node:assert/strict';
import { walker } from './foot.mjs';

const spans = [
  // Name, departure, direction, number of crates, first lip along travel.
  ['Kindling', [0, 2.5, -84.05], [0, -1], 14, 89],
  ['Log chute', [86.25, -4.9, -452.19], [-1, 0], 16, -81.836],
  ['High wire', [7, 0.08, -570.15], [0, -1], 16, 575],
  ['Firing line', [22.44, 6, -605.75], [1, 0], 17, 26],
  ['Long fuse', [-188.787, 0.02, -295.1], [0, 1], 18, -290.723],
];

export function crossings(r) {
  const { p, l, THREE } = r;
  const { grind, bounce, spin, go, passPress } = walker(r);
  function start([x, y, z], [dx, dz]) {
    p.respawn(l, true, false, {
      position: new THREE.Vector3(x, y + 0.14, z),
      heading: new THREE.Vector3(dx, 0, dz),
    });
    r.stepFor(8);
    assert(p.grounded && !p.freeSkate);
  }

  for (const [name, from, [dx, dz], count, lip] of spans) {
    const far = lip + 1.152 * count;
    const across = () => dx * p.pos.x + dz * p.pos.z >= far;
    const tx = dx ? dx * (far + 6) : from[0],
      tz = dz ? dz * (far + 6) : name === 'Firing line' ? -606 : from[2];
    const lidded = () =>
      l.crateRails.filter((rail) => {
        const boxes = l.crateRunFor(rail);
        if (boxes.length !== count) return false;
        const c = boxes[0].mesh.position;
        return Math.abs(dx ? c.z - tz : c.x - tx) < 0.1;
      });
    for (const ride of [false, true]) {
      start(from, [dx, dz]);
      if (name === 'Firing line') {
        assert.equal(lidded().length, 0, 'Ghost boxes have a grind edge');
        spin();
        // If another box breaks here it masks a missing rail rebuild.
        assert.equal(p.cratesBroken, 0, 'The switch test set off the TNT');
      }
      const rails = lidded();
      assert.equal(rails.length, 2, name + ' needs two exposed grind edges');
      const row = l.crateRunFor(rails[0]);
      if (ride) {
        grind(tx, tz, true);
        assert(row.every((c) => !c.alive));
      } else {
        bounce(tx, tz, across);
        assert(row.filter((c) => !c.alive).length >= 3);
      }
      assert(across() && p.grounded && !p.totalDeaths, name + ' missed the catch');
      console.log(name, ride ? 'grind' : 'stomps', p.cratesBroken + '/' + count);
    }
    // Vary the charge (ticks), run-up and side of the lid (metres).
    // Keep aiming down the off-centre line instead of correcting mid-air.
    const approaches = [
      [9, 0.5, 0.37],
      [16, -0.55, -0.37],
      [12, 1.1, -0.42],
      [15, -0.25, 0.42],
    ];
    for (const [charge, along, acrossLine] of approaches) {
      const x = from[0] + dx * along - dz * acrossLine;
      const z = (dx ? tz : from[2]) + dz * along + dx * acrossLine;
      start([x, from[1], z], [dx, dz]);
      if (name === 'Firing line') {
        // The outer approaches need a step towards the switch to reach it.
        const stepIn = x > 22.5 || acrossLine > 0.3;
        if (stepIn) go(22.5, -605.95);
        spin();
        assert(!l.crates.some((c) => c.pending) && !p.cratesBroken, 'Expected just the switch');
        if (stepIn) go(x, z);
      }
      bounce(x + dx * 33, z + dz * 33, across, charge);
      assert.equal(p.totalDeaths, 0);
    }
    console.log(name, 'landed all four off-centre approaches');

    // A catch from the centre could conceal a blocked or missing edge.
    // Approach each side at two speeds and check the board at the last lid.
    for (const [runUp, side] of [
      [4.9, -0.65],
      [3.15, 0.4],
      [3.15, -0.4],
      [4.9, 0.65],
    ]) {
      const x = dx ? dx * (lip - runUp) : from[0] - dz * side;
      const z = dz ? dz * (lip - runUp) : tz + dx * side;
      if (name === 'Firing line') {
        start(from, [dx, dz]);
        spin();
        // The switch remains solid. Aim past it from the open strip.
        go(x, x < 22 && z < -606 ? -606.05 : z);
      } else start([x, from[1], z], [dx, dz]);
      grind(x + dx * runUp, z + dz * runUp, true);
      const [lastX, , lastZ] = r.trace.findLast((step) => step.state === 'grind').position;
      const offset = dx * (lastZ - tz) - dz * (lastX - from[0]);
      assert(offset * side > 0, name + ' caught the opposite edge');
      assert(across() && p.grounded && p.cratesBroken === count, name + ' missed a lid or landing');
    }
    console.log(name, 'cleared both grind edges from short and long run-ups');
  }

  function fallBack(input, checkpoint) {
    r.until(() => p.state === 'dead', input, {
      label: 'Return to the empty shaft',
      allowDeath: true,
      maxFrames: 210,
    });
    r.until(
      () => p.state === 'ride' && p.grounded,
      {},
      { label: 'Restore checkpoint', allowDeath: true, maxFrames: 400 },
    );
    assert.equal(l.activeCheckpoint, l.checkpoints[checkpoint - 1]);
    assert.equal(p.cratesBroken, 1);
  }

  // Bank C1, destroy the row, then deliberately walk back into the hole.
  start([0, 2.5, -81.1], [0, -1]);
  spin();
  assert(l.checkpoints[0].active);
  go(0, -84.05);
  grind(0, -110, true);
  assert.equal(p.cratesBroken, 15);
  fallBack({ moveY: -1 }, 1);
  assert.equal(l.crateRails.filter((q) => l.crateRunFor(q).length === 14).length, 2);
  go(0, -84.05);
  bounce(0, -110, () => p.pos.z < -105.128);
  // A death at the switch bridge must restore both the unpressed switch
  // and the ghost row, without leaving any grindable ghosts behind.
  start([2.3, 6, -606], [1, 0]);
  go(4, -606, true);
  spin();
  go(10.95, -606, true);
  passPress(14.65, 0.98);
  go(19.9, -604.95, false, false);
  go(22.44, -605.75);
  spin();
  grind(54, -606, true);
  fallBack({ moveX: -1 }, 6);
  assert.equal(l.crates.filter((c) => c.pending).length, 17);
  assert(!l.crates.some((c) => c.bangUsed));
  assert(!l.crateRails.some((q) => l.crateRunFor(q).length === 17));
  console.log('PASS restored both the wooden crossing and the switch crossing');
}
