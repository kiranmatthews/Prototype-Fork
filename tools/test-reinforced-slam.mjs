import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

// One long, touching row over open air. A disconnected box is also in reach.
// Put the depth probes beside the dive so the player never hits them directly.
const size = 1.152, y = 7;
const lid = (x, bottom, z = 0, props) =>
  ({ t: 'crate', kind: 'wood', strapped: true, p: [x, bottom, z], ...props });
const data = {
  v: 1, name: 'Reinforced hatches', crateLayoutRevision: 1,
  spawn: [0, .02, 5], killY: -10,
  components: [
    { t: 'platform', p: [0, -.5, 0], s: [36, 1, 36] },
    ...Array.from({ length: 11 }, (_, i) => lid((i - 5) * size, y)),
    lid(0, y, -3), lid(3, y, -2.5),
    lid(size, y - size), lid(size, y - 2 * size), lid(size, y - 3 * size),
    lid(-2 * size, y + 2 * size), lid(0, y, 2, { outline: true }),
    { t: 'crate', kind: 'metal', p: [-2, y, 2] },
    // A separate row that can only be hit by the player's floor impact.
    lid(2.5, 0, 10), lid(2.5 + size, 0, 10), lid(2.5 + 2 * size, 0, 10),
    { t: 'gate', p: [15, 0, -14] },
  ],
};

await withSkateRuntime(async ({ player, level, TUNING, step }) => {
  const radius = TUNING.slamRadius;
  player.enterLevel('reinforced-slam');
  player.competitionMode = false;
  const reset = (x, z = 0) => {
    player.respawn(level, true);
    level.update(0);
    player.pos.set(x, z ? 3 : y + 4, z);
    player.prevPos.copy(player.pos);
    player.grounded = false;
    player.state = 'air';
    player.vVel = 0;
    assert.equal(player.cratesBroken, 0);
    assert(level.strappedCrates.every(c => c.alive && c.metal));
  };
  function drop(slam) {
    step(makeInput({ grabPressed: slam, grabHeld: slam }));
    assert.equal(player.slamActive, slam);
    assert(level.strappedCrates.every(c => c.metal), 'starting a slam exposed distant crates');
    for (let i = 0; i < 100 && !player.grounded; i++) step(makeInput());
    assert(player.grounded);
    assert(!level.crates.some(c => !c.alive && (!c.strapped || c.wasOutline)));
  }
  const broken = () => {
    const hits = level.strappedCrates.filter(c => !c.alive);
    assert.equal(player.cratesBroken, hits.length, 'each box must be counted once');
    return hits;
  };
  try {
    reset(0);
    drop(false);
    assert.equal(broken().length, 0, 'a normal landing broke a reinforced lid');
    step(makeInput({ spinPressed: true, spinHeld: true }));
    assert(player.spinning);
    assert.equal(broken().length, 0, 'a spin broke a reinforced lid');

    // These two dives touch the same lid. Offset right so only the right-hand
    // third neighbour is in range. Both ends of the connected row must survive.
    for (const x of [0, .4]) {
      reset(x);
      TUNING.slamRadius = 3.2;
      drop(true);
      const hits = broken();
      const row = hits.filter(c => c.mesh.position.z === 0 && Math.abs(c.box.min.y - y) < .01);
      assert.deepEqual(row.map(c => Math.round(c.mesh.position.x / size)),
        x ? [-2, -1, 0, 1, 2, 3] : [-2, -1, 0, 1, 2]);
      assert.equal(hits.filter(c => c.mesh.position.z === -3).length, 1);
      assert.equal(hits.filter(c => c.box.min.y < y - .1).length, 2);
      assert.equal(hits.length, row.length + 3, 'hit outside the circle or above the lid');
    }
    reset(0);
    TUNING.slamRadius = 1.6;
    drop(true);
    assert.equal(broken().length, 5, 'smaller impact should reach three lids and two supports');

    // A floor wave includes a centre exactly on the rim, regardless of
    // how much of the crate's face overlaps a slightly smaller circle.
    for (const reach of [2.49, 2.5]) {
      reset(0, 10);
      TUNING.slamRadius = reach;
      drop(true);
      assert.deepEqual(broken().map(c => c.mesh.position.x), reach < 2.5 ? [] : [2.5]);
    }
    console.log('PASS reinforced slam range, landing, height, armour, tally and retry');
  } finally {
    TUNING.slamRadius = radius;
  }
}, { levelEntry: { id: 'reinforced-slam', name: data.name, data } });
