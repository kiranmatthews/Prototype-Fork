// A crash that goes over an edge ends at the water, not far under it.
//
// The short protection after a crash is there for enemies and second hits. It used to shield him from a `pit` as well:
// he sank through it and died at the floor of the world. Whoever falls in dies there now, however he falls. A tumble
// along a floor whose edge a pit reaches over still costs nothing. A recorded run from before geometry policy 12 keeps
// the old rule.
//
//   node tools/test-bail-pit.mjs
import assert from 'node:assert/strict';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

const WATER = -12, WORLD = -70, SIDE = 40;
const level = {
  v: 1, name: 'Tumble into a pit', spawn: [0, .1, 0], killY: WORLD, components: [
    { t: 'platform', p: [0, -.5, 0], s: [12, 1, 24] }, { t: 'pit', p: [0, WATER, -60], s: [80, 1, 90], invisible: true },
    { t: 'platform', p: [SIDE, -.5, 0], s: [12, 1, 60] }, { t: 'pit', p: [SIDE, .4, -10], s: [12, 1, 8], invisible: true },
    { t: 'platform', p: [-60, -.5, 50], s: [8, 1, 8] }, { t: 'gate', p: [-60, 0, 50] }, { t: 'camnode', p: [0, 0, 60] }, { t: 'camnode', p: [0, 0, -60] },
  ],
};

await withBlockworksRuntime(async ({ p, l, tick, THREE, server }) => {
  const { setGeometryReplayPolicy, GEOMETRY_POLICY } = await server.ssrLoadModule('/src/footMovementPolicy.ts');
  const tumble = (x, z, frames, policy = GEOMETRY_POLICY) => {
    setGeometryReplayPolicy(policy); p.respawn(l, true, false, { position: new THREE.Vector3(x, .08, z), heading: new THREE.Vector3(0, 0, -1) }); for (let i = 0; i < 4; i++) tick({});
    p.freeSkate = true; p.speed = 20; p.vVel = 6; p.grounded = false; p.state = 'air'; p.pos.y += .4; p.bail(); let low = p.pos.y, fell = false, inPit = false;
    for (let i = 0; i < frames && p.state !== 'dead'; i++) { tick({}); fell ||= p.isBailing; inPit ||= Math.abs(p.pos.z + 10) < 4; low = Math.min(low, p.pos.y); }
    setGeometryReplayPolicy(GEOMETRY_POLICY); assert.ok(fell, 'he did not fall over'); return { dead: p.state === 'dead', low, inPit };
  };
  const before = tumble(0, -8, 420, 11), now = tumble(0, -8, 420), floor = tumble(SIDE, 2, 60);
  assert.ok(before.dead && before.low < WORLD + 8, `under the older rule he died at ${before.low.toFixed(0)} m, so nothing was tried`);
  assert.ok(now.dead && now.low > WATER - 4, `he died ${(WATER - now.low).toFixed(0)} m under the water`);
  assert.ok(floor.inPit && !floor.dead, 'a tumble along the floor beside a pit costs a life');
  console.log(`PASS a crash ends at the water at ${WATER} m: ${now.low.toFixed(1)} m now, ${before.low.toFixed(1)} m under the older rule`);
}, { source: () => level, levelId: 'bail-pit', maxFrames: 60000, trace: false });
