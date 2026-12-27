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
    floor(80, 0, -20, 0), floor(100, 1, -20, 10), ...ledge(120, 1.8),
    ...ledge(140, .88),
    { t: 'mesh', p: [140, 0, 0], edgeGrinding: false,
      vertices: [-5,0,-1.15, 5,0,-1.15, -5,1.2,-8.35, 5,1.2,-8.35],
      indices: [0,1,3, 0,3,2] },
    { t: 'gate', p: [0, 0, -18] },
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
    const previousZ = p.pos.z;
    p.beginFixedStep();
    p.step(dt, makeInput({ moveY, moveAnalog: true, ...extra }), level);
    level.update(dt);
    p.commitRenderStep(level);
    return (previousZ - p.pos.z) / dt;
  }
  // The actual clothes and shoes must clear both a square corner and the
  // sloping back of the mill stone, even on a walk with very little travel.
  const lowerY = (x, z) => x === 140 ? Math.max(0, -z - 1.15) / 6 : 0;
  function contacts(x, height) {
    const run = x === 80 ? .25 : 0;
    let seat = Infinity, shoe = Infinity, floor = Infinity;
    const shorts = p.meshyShorts.mesh;
    p.group.updateMatrixWorld(true);
    for (const mesh of [shorts, ...p.proceduralFootwear.map(part => part.sole)]) {
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
        const dy = v.y - height;
        const gap = Math.max(dy, -v.z + dy * run / height);
        if (mesh === shorts) seat = Math.min(seat, gap);
        else {
          shoe = Math.min(shoe, gap);
          floor = Math.min(floor, v.y - lowerY(x, v.z));
        }
      }
    }
    return { seat, shoe, floor };
  }
  function handContact(glove, x, height) {
    const palm = glove.root.getObjectByName('glove-palm-' + glove.side);
    const up = new THREE.Vector3(0, 0, 1).transformDirection(glove.gripSocket.matrixWorld).y;
    const at = palm.getWorldPosition(new THREE.Vector3());
    let gap = Infinity, pad = Infinity;
    glove.root.traverseVisible(mesh => {
      if (!mesh.isMesh) return;
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
        const dy = v.y - height;
        gap = Math.min(gap, Math.max(dy, -v.z + dy * (x === 80 ? .25 : 0) / height));
        if (mesh === palm && v.z >= 0) pad = Math.min(pad, dy);
      }
    });
    return { at, gap, pad, up };
  }
  for (const [x, height, stick, moveX = 0] of [
    [0, 1, 1], [20, .65, .65], [20, .65, .2], [80, .88, 1], [80, .88, 1/3], [80, .88, .2],
    [120, 1.8, 1/3], [120, 1.8, .3, .16], [80, .88, .3, -.16], [140, .88, 1],
  ]) {
    start(x, height, 1.5);
    const pace = tick(stick, { moveX });
    let air = 0, landed = 0, seated = false, maxChange = 0, lastHip;
    let previousHands, planted = false, released = false;
    let tucked = Infinity, extended = 0, compressed = Infinity, rebound = 0;
    const hips = p.animationRig.jointsById.get('hips').node, neck = p.animationRig.jointsById.get('neck').node;
    const neckPosition = new THREE.Vector3();
    for (let i = 0; i < 180 && landed < 40; i++) {
      const speed = tick(stick, { moveX });
      assert.ok(Math.abs(speed - pace) < 1e-6, `pace changed from ${pace} to ${speed} at ${p.pos.z}`);
      const hip = hips.getWorldPosition(v).y;
      const torso = neck.getWorldPosition(neckPosition).distanceTo(v);
      if (lastHip !== undefined) maxChange = Math.max(maxChange, Math.abs(hip - lastHip));
      lastHip = hip;
      const { seat, shoe, floor } = contacts(x, height);
      const where = `at x=${x}, z=${p.pos.z}, pace=${pace}`;
      if (p.dropSoleFit > 0 || p.pos.z < 0) {
        assert.ok(seat >= -.01, `shorts clipped the edge by ${-seat} ${where}`);
        assert.ok(shoe >= -.01, `heel clipped the edge by ${-shoe} ${where}`);
        assert.ok(floor > -.02, `shoe went through the lower floor by ${-floor} ${where}`);
      }
      if (!air && Math.abs(p.pos.z) < .32 && seat < .06 && hip - height < .56) seated = true;
      if (!landed && p.dropSoleFit > 0) {
        const hands = [p.gloveLeft, p.gloveRight].map(glove => handContact(glove, x, height));
        for (const { gap } of hands) assert.ok(gap >= -.01, `glove clipped the edge by ${-gap} ${where}`);
        // The palms must bear on the upper surface together, not follow
        // the moving hips or catch the side of the stone with a fingertip.
        const braced = hands[0].at.x < p.pos.x - .25 && hands[1].at.x > p.pos.x + .25 &&
          hands.every(h => h.up > .85 && h.pad < .06 && h.at.z > 0 && h.at.z < .35);
        if (braced && seated && previousHands &&
            hands.every((h, i) => h.at.distanceTo(previousHands[i].at) < .025)) planted = true;
        if (braced && seated) tucked = Math.min(tucked, torso);
        previousHands = braced ? hands : undefined;
        if (planted && !p.grounded && hands.every(h => h.gap > .08)) released = true;
      }
      if (p.pos.z >= 0) continue;
      assert.ok(seated, `missed the high seat ${where}`);
      assert.ok(!p.isBailing && !p.freeSkate && !p.sliding);
      if (!p.grounded) {
        extended = Math.max(extended, torso);
        assert.equal(landed, 0, 'left the floor again');
        assert.ok(p.pos.y <= p.prevPos.y && p.pos.y >= 0);
        assert.ok(p.prevPos.y - p.pos.y < (height > 1 ? .25 : .2), 'snapped down the lip');
        air++;
      } else {
        // Measure the posed torso so a root bob alone cannot pass. Give it
        // the same time to absorb the impact at walking and running speeds.
        if (landed < 6) compressed = Math.min(compressed, torso);
        if (landed >= 7 && landed <= 10) rebound = Math.max(rebound, torso);
        assert.ok(Math.abs(p.pos.y - lowerY(x, p.pos.z)) < .001, 'planted on a steep face');
        if (landed++ === 0) {
          assert.ok(Math.abs(floor) < .03, `feet missed touchdown by ${floor} ${where}`);
          assert.equal(p.animationRuntime.activeClipId, 'player.jak-run-land-weak');
        }
        assert.ok(hip > .76, `sat on the lower floor ${where}`);
      }
    }
    assert.ok(planted && released, `hand plant ${planted}, release ${released} at x=${x}, pace=${pace}`);
    assert.ok(extended > tucked * 1.35, `missing push stretch at x=${x}, pace=${pace}`);
    assert.ok(compressed < extended * .8 && rebound > compressed * 1.1,
      `missing landing squash or rebound at x=${x}, pace=${pace}`);
    assert.ok(air >= 7 && landed === 40, `fall ${air}, recovery ${landed}`);
    assert.ok(maxChange < .26, `hip moved ${maxChange} in one tick at x=${x}, pace=${pace}`);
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
      assert.ok(!p.dropSoleFit, `unwanted edge seat at ${x}`);
    }
    assert.ok(p.pos.z < -1 && Math.abs(p.pos.y) < .001);
  }
  follow(40, .5);
  follow(60, 1.4);
  follow(0, 1, true);
  // Only the outgoing stride clears the platform's own side wall.
  start(120, 1.8, .2);
  for (let i = 0; i < 24; i++) tick(1/3);
  assert.ok(p.grounded && p.pos.z > -.5 && p.pos.z < 0);
  tick(-1);
  assert.equal(p.state, 'hang', 'turning back should still start the normal climb');
  for (let i = 0; i < 23; i++) tick(-1);
  assert.ok(p.pos.z > 0 && Math.abs(p.pos.y - 1.8) < .001, 'failed to climb back onto the platform');
  setGeometryReplayPolicy(14);
  try {
    start(120, 1.8, .2);
    assert.ok(Array.from({ length: 24 }, () => tick(1/3)).some(speed => speed > 9),
      'old platform wall correction was lost');
  } finally { setGeometryReplayPolicy(GEOMETRY_POLICY); }
  setGeometryReplayPolicy(13);
  try { follow(0, 1); follow(80, .88); }
  finally { setGeometryReplayPolicy(GEOMETRY_POLICY); }
}, { levelEntry, animationScheme: 'D' });
console.log('PASS upper rim seat, planted palms, push-off stretch, heel clearance, feet-first landing, squash and rebound, stride continuity, late jump, steps, stairs, board and replay compatibility');
