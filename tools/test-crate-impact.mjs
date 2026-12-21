import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

const data = {
  v: 1, name: 'Crate impacts', spawn: [0, .1, 9], killY: -40,
  components: [
    { t: 'platform', p: [0, -.5, 0], s: [120, 1, 90], edgeGrinding: false },
    { t: 'crate', p: [0, 0, 0], kind: 'metal' },
    { t: 'crate', p: [12, 0, 0], kind: 'metal' },
    { t: 'crate', p: [12, .96, 0], kind: 'metal' },
    { t: 'crate', p: [24, 2.15, 0], kind: 'wood' },
    { t: 'crate', p: [36, 2.15, 0], kind: 'metal' },
    { t: 'gate', p: [0, 0, -35] },
  ],
};

await withSkateRuntime(async ({ player: p, level, THREE, CONST, step }) => {
  const v = (...xyz) => new THREE.Vector3(...xyz);
  const at = v(), bounds = new THREE.Box3();
  // Test the rendered skater and detached deck independently of the
  // contact solver. A joint can be clear while a fingertip is inside.
  function distance(root, box) {
    let gap = Infinity;
    root.updateWorldMatrix(true, true);
    root.traverseVisible(mesh => {
      if (!mesh.isMesh || mesh.isInstancedMesh || mesh.userData.characterRenderProxy) return;
      if (!mesh.isSkinnedMesh) {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        bounds.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
        if (!bounds.expandByScalar(.11).intersectsBox(box)) return;
      }
      const a = box.min, b = box.max;
      for (let k = 0; k < mesh.geometry.attributes.position.count; k++) {
        const { x, y, z } = mesh.getVertexPosition(k, at).applyMatrix4(mesh.matrixWorld);
        gap = Math.min(gap, Math.max(a.x - x, x - b.x, a.y - y, y - b.y, a.z - z, z - b.z));
      }
    });
    return gap;
  }

  function soleGap() {
    let floor = Infinity;
    for (const { sole } of p.proceduralFootwear) {
      sole.updateWorldMatrix(true, false);
      const points = sole.geometry.attributes.position;
      for (let k = 0; k < points.count; k++)
        floor = Math.min(floor, at.fromBufferAttribute(points, k).applyMatrix4(sole.matrixWorld).y);
    }
    return floor;
  }

  function run(x, speed, stance, direction, jump = -10, releaseStick = false) {
    const mounted = x !== 24;
    const label = [x, speed, stance, direction, jump, releaseStick].join('/');
    const position = v(x, .02, -direction * (!mounted ? 4.8 : speed >= 12 ? 5 : 4.5)), heading = v(0, 0, direction);
    p.restoreRenderPose();
    level.reset(true);
    level.update(CONST.fixedStep);
    p.competitionMode = false;
    p.enterLevel('crate-impacts');
    p.respawn(level, true, mounted, { position, heading });
    p.animationRuntime?.restart();
    p.pos.copy(position);
    p.prevPos.copy(position);
    p.axisF.copy(heading);
    p.axisL.set(direction, 0, 0);
    p.camDir.copy(heading);
    p.visualYaw = Math.atan2(0, direction) - Math.PI;
    p.freeSkate = p.airFromSkate = p.airMomentum = mounted;
    p.airGrav = mounted ? 'board' : 'foot';
    p.skateMountT = -1;
    p.skatePose = p.sidePose = p.deckPose = mounted ? 1 : 0;
    p.stance = stance;
    p.speed = speed;
    p.vVel = p.invulnTimer = 0;
    p.state = 'ride';
    p.grounded = true;
    p.groundHit = p.queryGround(level);
    const box = new THREE.Box3();
    for (const c of level.crates) if (Math.abs(c.mesh.position.x - x) < 1) box.union(c.box);
    const joints = p.ragdollPoseJoints();
    const previous = v(), velocity = v(), travel = v();
    const chest = p.animationRig.jointsById.get('chest').node;
    const ankles = [joints[10], joints[13]], lastAnkles = [v(), v()];
    let lastChest = 0, upright = -1;
    let hit = -1, released = -1, rising = false, left = false;
    let closest = Infinity, deck = Infinity, rest = Infinity;
    for (let i = 0; i < 360; i++) {
      const away = hit >= 0 && i - hit > 160 && i - hit <= 188;
      const pad = p.rawInput = makeInput({ moveY: mounted || releaseStick && hit >= 0 ? 0 : direction * (away ? 1 : -1),
        jumpPressed: i === jump - 3, jumpHeld: i >= jump - 3 && i < jump, jumpReleased: i === jump });
      p.restoreRenderPose();
      p.beginFixedStep();
      step(pad);
      p.flushLevelCrateRewards(level);
      p.commitRenderStep(level);
      p.applyRenderInterpolation(1);
      if (hit < 0 && p.isBailing) hit = i;
      if (hit < 0) continue;
      const f = i - hit;
      if (f > 160) {
        left ||= Math.abs(p.pos.z) > 2.3;
        if (left && p.isBailing) return;
        continue;
      }
      const frame = label + ' at tick ' + f;
      assert.equal(p.state === 'dead', false, frame);
      const skull = joints[1].getWorldPosition(at);
      travel.subVectors(skull, previous);
      previous.copy(skull);
      if (f) assert.ok(travel.length() < .34, 'Head snapped ' + frame);
      if (released < 0 && p.articulated.body.age > 0) {
        released = f;
        assert.ok(f >= 15 && f < 30, 'Missing impact opening ' + frame);
        assert.ok(travel.distanceTo(velocity) < .09, 'Lost release velocity ' + frame);
      }
      velocity.copy(travel);
      rising ||= p.bailRecoverT >= 0;
      if (!mounted && rising) {
        if (!p.isBailing && upright < 0) upright = f;
        // Both heels can be high in the underlying run cycle. While the
        // get-up holds the shoes flat there should still be a support foot.
        const handoff = upright < 0 ? p.bailRecoverT >= .95 * p.bailRecoverDuration : f - upright <= 3;
        if (handoff) {
          const gap = soleGap();
          assert.ok(gap >= -.012 && gap < .065, 'Sole clearance ' + gap + ' m ' + frame);
        }
        const height = chest.getWorldPosition(at).y;
        if (handoff) assert.ok(Math.abs(height - lastChest) < .075, 'Chest snapped ' + frame);
        lastChest = height;
        for (const [k, ankle] of ankles.entries()) {
          ankle.getWorldPosition(at);
          if (handoff) assert.ok(at.distanceTo(lastAnkles[k]) < .15, 'Ankle snapped ' + frame);
          lastAnkles[k].copy(at);
        }
      }
      for (const id of [1, 4, 7, 10, 13]) {
        const gap = distance(joints[id], box);
        assert.ok(gap > -.012, 'Joint ' + id + ' inside crate by ' + -gap + ' m ' + frame);
        if (!p.isBailing && f >= 115 && id === 1) rest = Math.min(rest, gap);
        if (f < 20 && (x === 0 ? id === 4 || id === 7 : id === 1 || id === 4 || id === 7))
          closest = Math.min(closest, gap);
      }
      if (mounted && f < 15 && p.looseBoard) {
        const gap = distance(p.looseBoard.root, box);
        assert.ok(gap > -.015, 'Loose deck inside steel ' + frame);
        deck = Math.min(deck, gap);
      }
      if (f === 160) {
        assert.ok(released > 0 && rising && !p.isBailing && p.grounded, 'Incomplete recovery ' + frame);
        assert.ok(closest < .08, 'Missed visual contact ' + frame);
        if (x < 24) assert.ok(deck < .1, 'Deck missed the impact ' + frame);
        if (mounted || releaseStick) return;
        // The idle animation can tip the chin down or sway back after touching.
        assert.ok(rest < .1 && Math.abs(p.pos.z) < 1.25 && Math.abs(p.speed) < .25,
          'Held run failed to rest at the face ' + frame);
      }
    }
    assert.fail('Missing impact or fresh run-up ' + label);
  }

  for (const dir of [-1, 1]) {
    run(0, dir < 0 ? 10 : 16, dir, dir);
    run(12, 12, -dir, dir);
    run(24, dir < 0 ? 0 : 9, dir, dir);
  }
  run(24, 0, -1, -1, -10, true);
  run(12, 16, 1, -1, 8);
  run(36, 14, -1, -1);
}, { levelEntry: { id: 'crate-impacts', name: data.name, data }, animationScheme: process.env.GAMEPLAY_ANIMATION_SCHEME ?? 'D' });
console.log('Passed crate impact contacts, handoff to physics, recovery, held input and fresh run-up.');
