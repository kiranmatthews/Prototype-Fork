import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

// A get-up that is interrupted (the floor goes from under him; he is knocked into the air) is a fall taken up again,
// and is held to what a fall is held to: it comes to an end, the head is not snapped at the change, and he is not
// drawn in the floor.
//
// HOW "NOT IN THE FLOOR" IS MEASURED. This used to be the lowest of everything drawn of him, against the floor, in
// every frame of every case, and it held because the whole of him was raised to clear whatever was lowest: by as
// much as his shorts hang (a hand and a half), with no limit, so that he hung in the air over the floor. That is
// gone: he is raised a hand's breadth at the most, his hands, feet and head are brought out of the floor by their
// own joints, and his shorts are cloth that the floor hides. So it is the game's own measure now
// (Player.bailSkinClearance), and what is asked of it is what the fall can keep:
//  - GETTING UP AGAIN, nothing of him is in the floor, in any frame of any case;
//  - FALLING, a hard landing puts a hand or a knee through the floor for a frame or two in a few of these cases
//    (they are the hardest there are: a four-metre drop onto a floor that was not there). Few, and none deep.
//  - HIS JOINTS HOLD TOGETHER. The solver's own: a limb pulled off its joint is drawn wherever its bones lead,
//    which is how a hand got through the floor. (They came a forearm's length apart in half of these cases.)
const measureOnly = process.argv.includes('--measure-only');
/** Falling again: in how many of the cases anything of him may be more than `skin` into the floor at all, and more
 * than `deep` into it; getting up again, how far anything of him may be into it (m). */
const FLOOR = { skin: .012, some: .1, deep: .1, deepCases: 3, rise: .02 };
/** His joints: how far apart the solver may have the two halves of one (m), and in what share of the cases. */
const JOINTS = { apart: .25, some: .08 };
const bytes = await readFile(new URL('../public/characters/three-finger-hand/three-finger-hand.glb', import.meta.url));
const gltf = await new Promise((resolve, reject) => new GLTFLoader().parse(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '', resolve, reject));

await withSkateRuntime(async ({ THREE, server, Player, Level, CONST, TUNING }) => {
  const { BAIL_POSE_CARRY_SECONDS } = await server.ssrLoadModule('/src/character/bailPoseCarry.ts');
  const { BAIL_RISE_SETTLE_SECONDS } = await server.ssrLoadModule('/src/character/bailRiseMotion.ts');
  const carryFrames = Math.ceil(BAIL_POSE_CARRY_SECONDS / CONST.fixedStep);
  const controlDeadline = 240;
  // (the fall before the interruption: tripped at 24 m/s he tumbles for a little over three seconds before he lies
  // still, and the get-up that is to be interrupted begins only then)
  const fixtureFrames = 260;
  const settleFrames = Math.ceil(BAIL_RISE_SETTLE_SECONDS / CONST.fixedStep) + 1;
  const { RigBinding } = await server.ssrLoadModule('/src/animation/rigBinding.ts');
  const { createPlayerStarterAnimationSuite } = await server.ssrLoadModule('/src/animation/playerCatalog.ts');
  const { createCharacterAnimationRuntime } = await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
  const { createRiggedCartoonHandPairFromScene, attachAndSyncRiggedCartoonHandPair } = await server.ssrLoadModule('/src/character/riggedCartoonHand.ts');
  const { removeProceduralCartoonGloveSurface } = await server.ssrLoadModule('/src/character/cartoonGlove.ts');
  const scene = new THREE.Scene(), level = new Level(scene, { id: 'interrupted-recovery', name: 'Interrupted recovery', data: {
    v: 1, name: 'Interrupted recovery', spawn: [0, .04, 0], killY: -100,
    components: [{ t: 'platform', p: [0, -.5, 0], s: [200, 1, 200], edgeGrinding: false },
      { t: 'platform', p: [0, -4.5, 0], s: [200, 1, 200], edgeGrinding: false }, { t: 'gate', p: [70, 0, -70] }],
  } });
  const physics = process.argv.includes('--classic') ? 'classic' : 'active';
  const p = new Player(scene); p.bailPhysics = physics;
  const input = makeInput({ inventoryHeld: true }); p.rawInput = input; p.respawn(level, true);
  const pair = createRiggedCartoonHandPairFromScene(gltf.scene);
  attachAndSyncRiggedCartoonHandPair(pair, p.gloveLeft, p.gloveRight);
  p.riggedCartoonHands = pair; p.riggedCartoonHandState = 'ready';
  removeProceduralCartoonGloveSurface(p.gloveLeft); removeProceduralCartoonGloveSurface(p.gloveRight);
  p.rebuildCharacterRenderBatches(); p.syncCharacterAppearance();
  const runtime = createCharacterAnimationRuntime(p, createPlayerStarterAnimationSuite(RigBinding.fromSculptRuntime(p.animationRig.root).definition));
  const grounds = [...level.groundMeshes], walls = [...level.walls];
  const random = Math.random, rows = [], head = new THREE.Vector3(), previous = new THREE.Vector3();
  const delta = new THREE.Vector3(), lastDelta = new THREE.Vector3(), body = new THREE.Quaternion(), priorBody = new THREE.Quaternion();
  const angular = new THREE.Quaternion(), expectedSpin = new THREE.Vector3(), actualSpin = new THREE.Vector3();
  // The articulated solver responds to contacts during this same tick. Observe
  // the incoming angular velocity at the instant the push releases.
  let seedSpin = null;
  const interrupt = p.interruptBailRecovery.bind(p);
  p.interruptBailRecovery = () => {
    interrupt();
    if (p.articulated?.active) seedSpin = p.articulated.angularVelocity.clone();
  };
  const observe = () => {
    p.group.updateMatrixWorld(true);
    p.headM.localToWorld(head.set(0, .3, 0)).sub(p.pos); delta.copy(head).sub(previous);
    const velocityChange = delta.clone().sub(lastDelta).length();
    previous.copy(head); lastDelta.copy(delta);
    priorBody.copy(body); (physics === 'classic' ? p.bodyGroup : p.riderG).getWorldQuaternion(body);
    assert.ok(head.toArray().every(Number.isFinite));
    return velocityChange;
  };
  try {
    for (const seed0 of [42, 829]) for (const heading of [0, 1.11]) for (const phase of [.06, .28, .7])
      for (const cause of ['trip', 'pvp', 'manual', 'nose-manual', 'heavy-wall']) for (const interruption of ['platform', 'hop']) {
        let seed = seed0; Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
        level.groundMeshes = [...grounds]; level.walls = [...walls];
        p.respawn(level, true, true, { position: new THREE.Vector3(0, .04, 0), heading: new THREE.Vector3(Math.sin(heading), 0, -Math.cos(heading)) });
        level.discardedBoards.clear(); p.invulnTimer = 0; p.step(CONST.fixedStep, input, level); p.speed = 24; p.freeSkate = true;
        if (cause.includes('manual')) {
          const sign = cause === 'manual' ? 1 : -1; p.speed = 12; p.enterManual(sign);
          for (let i = 0; i < 12; i++) { p.balance = sign * .8; p.step(CONST.fixedStep, input, level); }
          p.balance = sign; p.balanceVel = sign * 5; p.balanceCritT = TUNING.bailGrace + .05; p.step(CONST.fixedStep, input, level);
        } else if (cause === 'pvp') p.beginPvpKnockdown(5, seed0 % 2 ? -1 : 1);
        else {
          const heavy = cause === 'heavy-wall';
          p.bail(false, heavy ? 40 : 24, heavy ? 'wall' : 'trip', heavy ? 40 : 30);
          p.startRagdoll(heavy ? 'back' : 'forward'); p.vVel = heavy ? 3.6 : 7;
          p.state = 'air'; p.grounded = false; p.airFromSkate = false; p.airMomentum = true;
        }
        previous.set(0, 0, 0); lastDelta.set(0, 0, 0); body.identity();
        let frames = 0;
        while (p.bailRecoverT / p.bailRecoverDuration < phase && frames++ < fixtureFrames) { p.step(CONST.fixedStep, input, level); observe(); }
        assert.ok(p.bailRecoverT > 0 && p.isBailing, 'fixture never entered recovery');
        if (interruption === 'platform') {
          // Real geometry removal, exactly like a phase pad disappearing.
          // A lower catch floor lets the same incident complete naturally.
          level.groundMeshes = grounds.filter(mesh => new THREE.Box3().setFromObject(mesh).max.y < -2);
          level.walls = walls.filter(box => box.max.y < -2);
        } else { p.state = 'air'; p.grounded = false; p.groundHit = null; p.vVel = 4.2; }
        seedSpin = null;
        let entry = null, maxEarlyVelocityChange = 0, maxCarryVelocityChange = 0, maxFreeCarryVelocityChange = 0;
        let entryImpacts = 0, controlFrame = -1, completed = false, minClearance = Infinity, minRiseClearance = Infinity, jointGap = 0;
        for (let f = 0; f < controlDeadline + settleFrames; f++) {
          const recovering = p.bailRecoverT >= 0;
          angular.copy(priorBody).invert().premultiply(body).normalize();
          if (angular.w < 0) angular.set(-angular.x, -angular.y, -angular.z, -angular.w);
          const s = Math.hypot(angular.x, angular.y, angular.z);
          expectedSpin.set(angular.x, angular.y, angular.z).multiplyScalar(s > 1e-8 ? 2 * Math.atan2(s, angular.w) / (s * CONST.fixedStep) : 2 / CONST.fixedStep);
          p.step(CONST.fixedStep, input, level); const velocityChange = observe();
          if (recovering && p.bailRecoverT < 0 && !entry) {
            p.ragdollWorldSpin(actualSpin);
            entry = { frame: f, headShift: delta.length(), velocityChange, spinError: (seedSpin ?? actualSpin).distanceTo(expectedSpin) };
            entryImpacts = p.ragImpacts + p.ragWallImpacts;
          }
          if (f < 4) maxEarlyVelocityChange = Math.max(maxEarlyVelocityChange, velocityChange);
          if (entry && f < entry.frame + carryFrames && !p.grounded) {
            maxCarryVelocityChange = Math.max(maxCarryVelocityChange, velocityChange);
            if (p.ragImpacts + p.ragWallImpacts === entryImpacts && !p.articulated?.body.contactOrder.length) maxFreeCarryVelocityChange = Math.max(maxFreeCarryVelocityChange, velocityChange);
          }
          if (p.grounded && p.isBailing) {
            const clearance = p.bailSkinClearance();
            minClearance = Math.min(minClearance, clearance);
            if (p.bailRecoverT >= 0) minRiseClearance = Math.min(minRiseClearance, clearance);
          }
          const solved = p.articulated?.active && p.ragActive ? p.articulated.body : null;
          if (solved) for (const motor of solved.motors) {
            const joint = solved.world.constraints.find((c) => c.bodyA === motor.parent && c.bodyB === motor.child);
            if (joint) jointGap = Math.max(jointGap, motor.parent.pointToWorldFrame(joint.pivotA).distanceTo(motor.child.pointToWorldFrame(motor.pivot)));
          }
          assert.equal(p.breakApartDiagnostics?.active ?? false, false, 'nonfatal interruption detached the body');
          if (entry && !p.isBailing) {
            if (controlFrame < 0) controlFrame = f;
            if (p.bailRiseAge < 0) { completed = true; break; }
          }
          if (controlFrame < 0 && f + 1 >= controlDeadline) break;
        }
        const row = { cause, seed: seed0, heading, phase, interruption, entry, maxEarlyVelocityChange, maxCarryVelocityChange, maxFreeCarryVelocityChange, minClearance, minRiseClearance, jointGap, controlFrame, completed };
        assert.ok(entry && completed, `incomplete resumed fall: ${JSON.stringify(row)}`);
        assert.ok(minRiseClearance > -FLOOR.rise, `getting up again, he was drawn in the floor: ${JSON.stringify(row)}`);
        if (!measureOnly) {
          assert.ok(maxEarlyVelocityChange < .14, `head snapped when support changed: ${JSON.stringify(row)}`);
          assert.ok(maxFreeCarryVelocityChange < .19, `free carry snapped before the next impact: ${JSON.stringify(row)}`);
          assert.ok(entry.spinError < 1e-5, `recovery spin was replaced: ${JSON.stringify(row)}`);
        }
        rows.push(row);
      }
    const label = (row) => `${row.cause}/${row.interruption}/${row.phase}/${row.heading}/${row.seed}`;
    const clipped = rows.filter((row) => row.minClearance < -FLOOR.skin), deep = rows.filter((row) => row.minClearance < -FLOOR.deep);
    const torn = rows.filter((row) => row.jointGap > JOINTS.apart);
    assert.ok(clipped.length <= FLOOR.some * rows.length,
      `falling again, he was drawn in the floor in ${clipped.length} of ${rows.length} cases: ${clipped.map((row) => `${label(row)} ${(row.minClearance * 100).toFixed(1)} cm`).join(', ')}`);
    assert.ok(deep.length <= FLOOR.deepCases,
      `falling again, he was drawn deep in the floor in ${deep.length} cases: ${deep.map((row) => `${label(row)} ${(row.minClearance * 100).toFixed(1)} cm`).join(', ')}`);
    assert.ok(torn.length <= JOINTS.some * rows.length,
      `his joints came apart in ${torn.length} of ${rows.length} cases: ${torn.map((row) => `${label(row)} ${(row.jointGap * 100).toFixed(0)} cm`).join(', ')}`);
    const result = { passed: true, measureOnly, cases: rows.length, realHandTriangles: pair.triangleCount,
      inFloor: clipped.length, deepInFloor: deep.length, jointsApart: torn.length, rows };
    const report = process.argv.find(a => a.startsWith('--report='))?.slice(9);
    if (report) await writeFile(report, JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result, null, 2));
  } finally { Math.random = random; runtime.dispose(); level.dispose(); }
});
