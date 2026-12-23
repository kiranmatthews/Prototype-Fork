// A hidden shore wall (`coastwall`) also holds the player while he hangs from a ledge.
//
// Hanging, he is moved by his hands and not by the ordinary step, which is the one that asks the shore walls. Hand over
// hand he must come to an end at the wall like everywhere else, be able to go back, and still go along a ledge that runs
// beside a wall.
//
//   node tools/test-coast-wall-ledges.mjs
import assert from 'node:assert/strict';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

const TOP = 4, WALL = 8, LEAN = 4, BESIDE = -.75; // the ledge runs along z = 0 with the open side at -z; the walls stand across it at x = ±WALL
// (a block of rock, not a box: a box this low he clambers over in one go)
const block = (x0, x1, z0, z1, y0, y1) => ({ t: 'mesh', p: [0, 0, 0], solid: true, solidSides: true, vertices: [y0, y1].flatMap(y => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].flatMap(([x, z]) => [x, y, z])),
  indices: [0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 4, 5, 6, 4, 6, 7] });
const level = {
  v: 1, name: 'Hand over hand to a shore wall', spawn: [0, TOP + .1, 3], killY: -20,
  components: [
    block(-30, 30, 0, 10, 0, TOP), { t: 'platform', p: [0, -.5, -10], s: [60, 1, 20] },
    { t: 'coastwall', p: [WALL, -2, -8], pts: [[0, 0], [0, 16]], w: .6, rise: 30 }, { t: 'coastwall', p: [-WALL + LEAN, -2, -8], pts: [[0, 0], [-LEAN, 8], [-LEAN * 2, 16]], w: .6, rise: 30 },
    { t: 'coastwall', p: [12, -2, BESIDE], pts: [[0, 0], [14, 0]], w: .3, rise: 30 },
    { t: 'gate', p: [0, TOP, 8] }, { t: 'camnode', p: [0, TOP, 9] }, { t: 'camnode', p: [0, TOP, 1] },
  ],
};
await withBlockworksRuntime(({ p, l, tick, worldDirectionInput, THREE }) => {
  const hang = x => { p.respawn(l, true, false, { position: new THREE.Vector3(0, .1, -6), heading: new THREE.Vector3(0, 0, 1) }); p.pos.set(x, TOP - 1.3, -.5); p.prevPos.copy(p.pos); p.state = 'air'; p.grounded = false; p.vVel = -1;
    for (let i = 0; i < 40 && p.state !== 'hang'; i++) tick(worldDirectionInput({ x: 0, z: 1 }, .4)); assert.equal(p.state, 'hang', `he takes hold of the ledge at x ${x}`); for (let i = 0; i < 20; i++) tick({}); };
  const along = (way, frames) => { const x = p.pos.x; for (let i = 0; i < frames && p.state === 'hang'; i++) tick(worldDirectionInput({ x: way, z: 0 }, 1)); return Math.abs(p.pos.x - x); };
  for (const way of [1, -1]) {
    hang(way * (WALL - 3)); const went = along(way, 420), end = p.pos.x * way;
    assert.ok(went > 1.4, `towards the wall he goes ${went.toFixed(2)} m`); assert.ok(end < WALL, `he ends at x ${(end * way).toFixed(2)}, the wall stands at ${way * WALL}`);
    if (p.state !== 'hang') hang(end * way); const back = along(-way, 90); assert.ok(back > .5, `and back again: ${back.toFixed(2)} m`);
  }
  hang(17); const beside = along(1, 120); assert.ok(beside > .8, `along a wall beside the ledge he goes ${beside.toFixed(2)} m`);
  console.log(`PASS hidden shore walls hold him on a ledge from both sides; beside one he still goes along (${beside.toFixed(1)} m in 2 s)`);
}, { source: () => level, levelId: 'coast-wall-ledges', maxFrames: 60000, trace: false });
