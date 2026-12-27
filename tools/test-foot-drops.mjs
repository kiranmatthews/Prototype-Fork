import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

const floor = (x, y, from, to) => ({
  t: 'platform', p: [x, y - .5, (from + to) / 2], s: [10, 1, to - from], edgeGrinding: false,
});
const ledge = (x, height) => [floor(x, height, 0, 10), floor(x, 0, -20, 0)];
const levelEntry = { id: 'foot-drops', name: 'Foot drops', data: {
  v: 1, name: 'Foot drops', spawn: [0, 1.01, 4], killY: -20, components: [
    ...ledge(0, 1), ...ledge(20, .65), ...ledge(40, .5),
    floor(60, 1.4, 0, 10), floor(60, .7, -1, 0), floor(60, 0, -20, -1),
    // The mill stone has a .88 m back over .25 m of travel. Each individual
    // tick of even a full run descends less than the normal step allowance.
    { t: 'mesh', p: [80, 0, 0], solidSides: true, edgeGrinding: false,
      vertices: [-5,.88,10, 5,.88,10, -5,.88,0, 5,.88,0, -5,0,-.25, 5,0,-.25],
      indices: [0,1,3, 0,3,2, 2,3,5, 2,5,4] },
    floor(80, 0, -20, 0), floor(100, 1, -20, 10), { t: 'gate', p: [0, 0, -18] },
  ],
} };

await withSkateRuntime(async ({ THREE, player: p, level, server, CONST, TUNING }) => {
  const { GEOMETRY_POLICY, setGeometryReplayPolicy } = await server.ssrLoadModule('/src/footMovementPolicy.ts');
  const dt = CONST.fixedStep, v = new THREE.Vector3();
  p.competitionMode = false;
  p.enterLevel(levelEntry.id);
  function start(x, height, z = .43) {
    p.respawn(level, true);
    p.animationRuntime.restart();
    p.resetPosition(level, new THREE.Vector3(x, height, z), new THREE.Vector3(0, 0, -1), true);
    p.walkRamp = 1;
  }
  function tick(moveY, extra = {}) {
    p.beginFixedStep();
    p.step(dt, makeInput({ moveY, moveAnalog: true, ...extra }), level);
    level.update(dt);
    p.commitRenderStep(level);
    return (p.prevPos.z - p.pos.z) / dt;
  }
  function soleHeight() {
    let min = Infinity;
    for (const { sole } of p.proceduralFootwear) {
      sole.updateWorldMatrix(true, false);
      const points = sole.geometry.getAttribute('position');
      for (let i = 0; i < points.count; i++)
        min = Math.min(min, v.fromBufferAttribute(points, i).applyMatrix4(sole.matrixWorld).y);
    }
    return min;
  }
  for (const [x, height, stick] of [[0, 1, 1], [20, .65, .65], [80, .88, 1], [80, .88, 1/3], [80, .88, .2]]) {
    start(x, height, 1.5);
    const pace = tick(stick);
    let air = 0, landed = 0, low = Infinity, maxChange = 0, lastHip;
    for (let i = 0; i < 180 && landed < 40; i++) {
      const speed = tick(stick);
      assert.ok(Math.abs(speed - pace) < 1e-6, `pace changed from ${pace} to ${speed} at ${p.pos.z}`);
      const hip = p.animationRig.jointsById.get('hips').node.getWorldPosition(v).y;
      if (lastHip !== undefined) maxChange = Math.max(maxChange, Math.abs(hip - lastHip));
      lastHip = hip;
      if (p.pos.z >= 0) continue;
      assert.ok(!p.isBailing && !p.freeSkate && !p.sliding);
      if (!p.grounded) {
        assert.equal(landed, 0, 'left the floor again');
        assert.ok(p.pos.y <= p.prevPos.y && p.pos.y >= 0);
        assert.ok(p.prevPos.y - p.pos.y < .2, 'snapped down the lip');
        air++;
      } else {
        assert.ok(Math.abs(p.pos.y) < .001, 'planted on a steep face');
        if (landed++ === 0) assert.equal(p.animationRuntime.activeClipId, 'player.jak-run-land');
        low = Math.min(low, hip);
        assert.ok(soleHeight() > -.02, 'a shoe went through the landing');
      }
    }
    assert.ok(air >= 7 && landed === 40, `fall ${air}, recovery ${landed}`);
    assert.ok(low < .55 && maxChange < .3, `hip low ${low}, maximum step ${maxChange}`);
    assert.equal(p.animationRuntime.activeClipId, 'player.run');
  }
  // Release, steer and accelerate again on exactly the same ticks as a flat walk.
  function trace(x) {
    start(x, 1);
    return Array.from({ length: 25 }, (_, i) => {
      tick(i < 5 ? 1 : i < 9 ? 0 : .65, { moveX: i < 9 ? 0 : .3 });
      return [p.pos.x - x, p.pos.z];
    });
  }
  const flat = trace(100);
  trace(0).forEach(([x, z], i) => assert.ok(Math.hypot(x - flat[i][0], z - flat[i][1]) < 1e-6));

  start(0, 1);
  for (let i = 0; i < 4; i++) tick(1);
  assert.ok(!p.grounded);
  tick(1, { jumpPressed: true, jumpHeld: true });
  tick(1, { jumpReleased: true });
  assert.ok(p.vVel > 0 && !p.strideDrop, 'ledge jump did not take over');

  function follow(x, height, board = false) {
    start(x, height, .385);
    if (board) { p.freeSkate = true; p.skateMountT = -1; p.speed = TUNING.walkSpeed; }
    for (let i = 0; i < 15; i++) {
      tick(1);
      assert.ok(p.grounded, `unwanted fall at ${x}`);
    }
    assert.ok(p.pos.z < -1 && Math.abs(p.pos.y) < .001);
  }
  follow(40, .5);
  follow(60, 1.4);
  follow(0, 1, true);
  setGeometryReplayPolicy(13);
  try { follow(0, 1); follow(80, .88); }
  finally { setGeometryReplayPolicy(GEOMETRY_POLICY); }
}, { levelEntry, animationScheme: 'D' });
console.log('PASS on-foot falls, hip contact, stride continuity, late jump, steps, stairs, board and replay compatibility');
