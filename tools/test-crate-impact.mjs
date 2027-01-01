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
    const raised = x === 24 || x === 36;
    let hit = -1, released = -1, rising = false;
    let closest = Infinity, deck = Infinity;
    for (let i = 0; i < 360; i++) {
      const away = raised && hit >= 0 && i - hit > 36;
      const pad = p.rawInput = makeInput({ moveY: mounted || releaseStick && hit >= 0 ? 0 : direction * (away ? 1 : -1),
        jumpPressed: i === jump - 3, jumpHeld: i >= jump - 3 && i < jump, jumpReleased: i === jump });
      p.restoreRenderPose();
      p.beginFixedStep();
      step(pad);
      p.flushLevelCrateRewards(level);
      p.commitRenderStep(level);
      p.applyRenderInterpolation(1);
      if (raised) {
        // Check the drawn head while pressing into the face and on the
        // very next move. A safe contact must still stop at the crate.
        assert.ok(!p.isBailing && !p.ragActive && !p.looseBoard && p.freeSkate === mounted, label);
        assert.equal(p.cratesBroken, 0, label);
        const gap = distance(joints[1], box);
        assert.ok(gap >= -.012, 'Head inside raised crate by ' + -gap + ' m ' + label + ' at tick ' + i);
        if (hit < 0 && gap < .08) hit = i;
        if (hit < 0) continue;
        if (!mounted && !away) assert.ok(Math.abs(p.pos.z) < 1.3, 'Lost contact ' + label);
        if (i - hit === 54) {
          if (!releaseStick) assert.ok(-direction * p.pos.z > 1.8, 'Failed to move away ' + label);
          return;
        }
        continue;
      }
      if (hit < 0 && p.isBailing) hit = i;
      if (hit < 0) continue;
      const f = i - hit;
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
      for (const id of [1, 4, 7, 10, 13]) {
        const gap = distance(joints[id], box);
        assert.ok(gap > -.012, 'Joint ' + id + ' inside crate by ' + -gap + ' m ' + frame);
        if (f < 20 && (x === 0 ? id === 4 || id === 7 : id === 1 || id === 4 || id === 7))
          closest = Math.min(closest, gap);
      }
      if (f < 15 && p.looseBoard) {
        const gap = distance(p.looseBoard.root, box);
        assert.ok(gap > -.015, 'Loose deck inside steel ' + frame);
        deck = Math.min(deck, gap);
      }
      if (f === 160) {
        assert.ok(released > 0 && rising && !p.isBailing && p.grounded, 'Incomplete recovery ' + frame);
        assert.ok(closest < .08, 'Missed visual contact ' + frame);
        assert.ok(deck < .1, 'Deck missed the impact ' + frame);
        return;
      }
    }
    assert.fail('Missing crate contact ' + label);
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
console.log('Passed crate impact contacts, handoff to physics, recovery and safe head contact.');
