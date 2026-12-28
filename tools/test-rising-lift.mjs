// Drop onto a lift at the speed of the return from the yards in The Merchant Wreck.
// The board and the rider on foot can stop steering before the two meet.
//   node tools/test-rising-lift.mjs
import assert from 'node:assert/strict';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

const source = {
  v: 1, name: 'Rising lift', spawn: [0, 16, 0], killY: -30, components: [
    { t: 'mover', p: [0, 12.98, 0], s: [8.18, .84, 5.65], axis: 'y', amp: 6.6, speed: 2 * Math.PI / 3.4, phase: 0 },
    { t: 'platform', p: [0, 0, -20], s: [6, 1, 6] }, { t: 'gate', p: [0, .5, -20] },
  ],
};

await withBlockworksRuntime(async ({ p, l, tick, THREE, server, dt }) => {
  const { GEOMETRY_POLICY, setGeometryReplayPolicy } = await server.ssrLoadModule('/src/footMovementPolicy.ts');
  const lift = l.movers[0];
  const top = () => lift.mesh.position.y + .42;
  function lands(height, mounted, verticalSpeed = -32) {
    p.respawn(l, true, false, { position: new THREE.Vector3(0, 16, 0), heading: new THREE.Vector3(0, 0, -1) });
    l.time = 0;
    // Pose at time zero, then advance the clock. Two copies of the zero pose
    // would let the rider rise past a stationary deck on the first tick.
    l.update(dt);
    p.pos.set(0, top() + height, 0);
    p.prevPos.copy(p.pos);
    p.freeSkate = mounted;
    p.speed = 0;
    p.grounded = false;
    p.state = 'air';
    p.vVel = verticalSpeed;
    for (let j = 0; j < 15; j++) {
      tick();
      if (p.grounded) {
        assert.equal(p.groundHit?.moverId, 0);
        // The support moves one tick ahead of the rider.
        assert(Math.abs(p.pos.y + lift.lastDelta.y - top()) < .01);
        for (let k = 0; k < 16; k++) tick();
        return p.grounded && p.groundHit?.moverId === 0;
      }
      if (p.pos.y < top() - 1) return false;
    }
    return false;
  }
  try {
    for (const mounted of [false, true]) {
      for (const policy of [15, GEOMETRY_POLICY]) {
        setGeometryReplayPolicy(policy);
        let misses = 0;
        for (let i = 0; i < 48; i++) if (!lands(3 + i * .02, mounted)) misses++;
        if (policy === 15) assert(misses > 0, 'old takes should still miss a rising lift at certain heights');
        else assert.equal(misses, 0, 'passed through a rising lift');
        assert(!lands(-.8, mounted), 'landed on a lift that was already overhead');
        // Just after the bottom of its stroke the hoist can overtake the last part
        // of a jump. A slower ascent is a descent relative to the moving top.
        let caught = 0;
        for (let i = 0; i < 12; i++) if (lands(.12 + i * .02, mounted, 6)) caught++;
        if (policy === 15) assert(caught < 12, 'legacy replay caught every rising jump');
        else assert.equal(caught, 12, 'the deck passed up through the rider');
        assert(!lands(-.12, mounted, 6), 'pulled a rising rider through the top from below');
        assert(!lands(.12, mounted, 24), 'stopped a rider leaving the lift faster than it rises');
        console.log(mounted ? 'Board' : 'Foot', 'policy', policy, 'missed drops', misses, '/ 48, caught on ascent', caught, '/ 12');
      }
    }
  } finally {
    setGeometryReplayPolicy(GEOMETRY_POLICY);
  }
}, { source: () => source, levelId: 'rising-lift', trace: false });
