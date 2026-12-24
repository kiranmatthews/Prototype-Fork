// A fallen rider whose body is wedged off the floor gets up again.
//
// To get up he needs something that carries him. His body also meets scenery he can ride through, and a head caught between a
// tunnel's prop and its wall held it off the floor with nothing under it: he lay there for good, and in a chase that was a
// life. A body that stays where it is for a second with nothing under it is wedged, and he may get up from where he stands.
// A recorded run from before geometry policy 12 keeps the old rule.
//
//   node tools/test-bail-wedge.mjs
import assert from 'node:assert/strict';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

const FACES = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 3, 7, 6, 3, 6, 2, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 0, 4, 7, 0, 7, 3];
const box = (nm, [x, y, z], [w, h, d], more) => ({ t: 'mesh', p: [0, 0, 0], tex: 'solid', color: '#888888', nm, ...more, indices: FACES,
  vertices: [[-1, 0, -1], [1, 0, -1], [1, 1, -1], [-1, 1, -1], [-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]].flatMap(([a, b, c]) => [x + a * w / 2, y + b * h, z + c * d / 2]) });
// A tunnel 7.4 m wide. Its props stand a hand's breadth from the walls and are only scenery to him, not to his body.
const components = [{ t: 'platform', p: [0, -.5, 0], s: [30, 1, 90] }, { t: 'platform', p: [-60, -.5, 50], s: [8, 1, 8] }, { t: 'gate', p: [-60, 0, 50] }, { t: 'camnode', p: [0, 0, 60] }, { t: 'camnode', p: [0, 0, -60] }];
for (const side of [-1, 1]) { components.push(box('Wall', [side * 5.2, -.2, 0], [3, 6, 60], { solidSides: true })); for (let z = -24; z <= 0; z += 3) components.push(box('Prop', [side * 3.2, -.2, z], [.42, 4.6, .42], { solid: false })); }
const level = { v: 1, name: 'Props along a wall', spawn: [0, .1, 10], killY: -40, components };

await withBlockworksRuntime(async ({ p, l, tick, THREE, server }) => {
  const { setGeometryReplayPolicy, GEOMETRY_POLICY } = await server.ssrLoadModule('/src/footMovementPolicy.ts');
  const thrown = ({ x, z, deg, v, lift }, policy) => { setGeometryReplayPolicy(policy); const a = deg * Math.PI / 180; p.respawn(l, true, false, { position: new THREE.Vector3(x, .08, z), heading: new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)) }); for (let i = 0; i < 4; i++) tick({});
    p.freeSkate = true; p.speed = v; p.vVel = lift; p.grounded = false; p.state = 'air'; p.bail(); let up = -1;
    for (let i = 0; i < 480; i++) { tick({}); if (!p.isBailing) { up = i / 60; break; } }
    const high = p.articulated?.body ? p.articulated.body.center.y - p.pos.y : 0; setGeometryReplayPolicy(GEOMETRY_POLICY); return { up, high }; };
  let before = 0, slowest = 0; const stuck = [], tries = [];
  // He rides through a prop, and crashes into the wall while he is still in it.
  for (const x of [2.9, 3.1]) for (const z of [-6, -5.8]) for (const deg of [30, 60]) for (const v of [4, 13]) tries.push({ x, z, deg, v, lift: 2 });
  for (const t of tries) { const old = thrown(t, 11), now = thrown(t, GEOMETRY_POLICY); if (process.env.SHOW) console.log(JSON.stringify(t), 'old', old.up.toFixed(1), old.high.toFixed(2), 'now', now.up.toFixed(1), now.high.toFixed(2));
    if (old.up < 0) before++; if (now.up < 0) stuck.push(t); else slowest = Math.max(slowest, now.up); }
  assert.ok(before > 0, 'nobody was wedged under the older rule, so nothing was tried'); assert.deepEqual(stuck, [], 'he never got up');
  console.log(`PASS crashed inside a prop ${tries.length} times he gets up every time, after ${slowest.toFixed(1)} s at the latest; under the older rule ${before} lay there for good`);
}, { source: () => level, levelId: 'bail-wedge', maxFrames: 120000, trace: false });
