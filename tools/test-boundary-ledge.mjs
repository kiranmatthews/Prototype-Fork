// Nobody is drawn through an unseen boundary of the course to the side of a slab he has jumped up into.
//
// A side view is played on one line between two such boundaries, and the floors in it are wider than that. Under one of them its
// side can be nearer to him than its end, and still metres away. His hands took hold there: he was drawn out of the picture, and
// stood beside the lane or fell. The end of a floor is still a ledge, and where no boundary stands nothing is different. A recorded
// run from before geometry policy 12 keeps the old rule.
//
//   node tools/test-boundary-ledge.mjs
import assert from 'node:assert/strict';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

// An upper floor 7 m deep that ends at x = 0, and a cellar 3.5 m under it. The line runs along x, 2 m from the floor's side,
// between two unseen walls (they hold his body; a hang goes through them). The same again at z = 40 without the walls.
const OPEN = 40, floors = z => [{ t: 'platform', p: [-15, -.75, z + 1.5], s: [30, 1.5, 7], nm: 'Floor' }, { t: 'platform', p: [0, -4.5, z + 1.5], s: [40, 2, 7], nm: 'Cellar' }, { t: 'platform', p: [16, -.75, z + 1.5], s: [8, 1.5, 7], nm: 'Floor' },
  { t: 'zone', p: [0, 0, z + 1.5], s: [60, 1, 12], dir: 'E', sideOn: true }];
const level = { v: 1, name: 'A floor over a cellar', spawn: [-10, .1, 0], killY: -40, components: [...floors(0), ...floors(OPEN),
  ...[-1, 1].map(e => ({ t: 'wallpath', p: [0, -20, 0], pts: [[-30, e * 1.2], [30, e * 1.2]], w: .6, rise: 40, invisible: true, containment: true })), { t: 'gate', p: [18, 0, 1.5] }] };

await withBlockworksRuntime(async ({ p, l, tick, THREE, server }) => {
  const { setGeometryReplayPolicy, GEOMETRY_POLICY } = await server.ssrLoadModule('/src/footMovementPolicy.ts');
  const jump = (z, x, stick, policy) => { setGeometryReplayPolicy(policy); p.respawn(l, true, false, { position: new THREE.Vector3(x, -3.42, z), heading: new THREE.Vector3(1, 0, 0) }); for (let i = 0; i < 30; i++) tick({});
    assert.ok(p.grounded && p.pos.y < -3, 'he stands in the cellar'); let off = 0, held = false, up = false;
    for (let i = 0; i < 100; i++) { tick({ jumpPressed: i === 0, jumpHeld: i < 14, moveX: stick }); off = Math.max(off, Math.abs(p.pos.z - z)); held ||= p.state === 'hang'; if (p.grounded && p.pos.y > -.2) { up = true; break; } }
    setGeometryReplayPolicy(GEOMETRY_POLICY); return { off, held, up }; };
  let pulled = 0, n = 0, climbed = 0;
  for (const x of [-3.4, -2.9, -2.5, -2.2, -1.8, -1.2, -.7, .5]) for (const stick of [-1, 0]) { n++; const old = jump(0, x, stick, 11), now = jump(0, x, stick, GEOMETRY_POLICY), free = jump(OPEN, x, stick, GEOMETRY_POLICY), before = jump(OPEN, x, stick, 11);
    if (process.env.SHOW) console.log(x, stick, 'old', JSON.stringify(old), 'now', JSON.stringify(now), 'open', JSON.stringify(free));
    if (old.off > 1.1) pulled++; if (now.up) climbed++;
    assert.ok(now.off <= 1.1, `from ${x} he was drawn ${now.off.toFixed(1)} m off the line`); assert.deepEqual(free, before, `from ${x}, with no boundary there, something is different`); }
  assert.ok(pulled > 0, 'nobody left the line under the older rule, so nothing was tried'); assert.ok(climbed > 0, 'nobody got out of the cellar at the end of the floor');
  console.log(`PASS ${n} jumps from a cellar between two unseen boundaries keep to the line, and ${climbed} climb out at the floor's end; under the older rule ${pulled} were drawn off the line. With no boundary all ${n} go as before`);
}, { source: () => level, levelId: 'boundary-ledge', maxFrames: 90000, trace: false });
