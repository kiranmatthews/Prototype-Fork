// Skinny rail tightrope walking & real-ragdoll rail bails (nutshot, body slam, slip):
// tests flat/sloped/curved raised rails, exclusion of platform edges and coping,
// random 1-3 s balance timer -> wobble -> zero-bounce ragdoll slip wipeout,
// forward & backward walk, jump-off before falling, jump-to-grind recovery,
// second-jump on-foot physical ragdoll nutshot (active & classic modes, zero bounce,
// genuine legs-astride straddle, dynamic variation across fall momentum/body slam,
// rail slope/curve, and approach direction), first-jump Body Slam onto rail,
// ground-reset fresh tightrope, end-of-rail step-off, sole planting, and determinism.
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

const fixture = {
  v: 1,
  name: 'Skinny rail tightrope fixture',
  spawn: [0, 0.1, 20],
  killY: -30,
  components: [
    // Wide flat arena floor (edgeGrinding: false so only our test platforms provide edges)
    { t: 'platform', p: [0, -0.5, 0], s: [240, 1, 240], nm: 'Arena floor', edgeGrinding: false },
    // [0] Flat raised dedicated skinny rail along -Z (y = 0.85, top = 0.94)
    { t: 'rail', p: [0, 0.85, 0], len: 22, yaw: 0 },
    // [1] Sloped raised dedicated skinny rail rising along -Z (y = 0.9 -> 2.7)
    { t: 'rail', p: [18, 0.9, 0], pts: [[0, 10, 0, 0], [0, 0, 0, 0.9], [0, -10, 0, 1.8]] },
    // [2] Curved raised dedicated skinny rail
    { t: 'rail', p: [36, 0.9, 0], pts: [[0, 10, 0, 0], [1.5, 2, 3, 0], [0.5, -6, 3, 0], [-2, -12, 0, 0]] },
    // [3] High raised dedicated skinny rail (1.65 m, similar to Shopify Beach handrails)
    { t: 'rail', p: [54, 1.65, 0], len: 22, yaw: 0 },
    // [4] Grindable platform edge (must NOT trigger tightrope when landed on foot!)
    { t: 'platform', p: [-24, 0.5, 0], s: [8, 1, 18], nm: 'Edge-grindable deck', edgeGrinding: true },
    // [5] Flush deck with invisible bare deck-edge rail (must NOT trigger tightrope!)
    { t: 'platform', p: [-34, 0.4, 0], s: [4, 1, 14], nm: 'Flush deck under bare edge', edgeGrinding: false },
    { t: 'rail', p: [-34, 0.9, 0], len: 14, yaw: 0, invisible: true },
    // [6] Dedicated rail that we flag as coping (must NOT trigger tightrope when landed on foot!)
    { t: 'rail', p: [-44, 0.9, 0], len: 14, yaw: 0 },
    // [7] Raised freestanding invisible rail (models ported THPS/woodpath handrails: MUST trigger tightrope!)
    { t: 'rail', p: [-56, 0.95, 0], len: 14, yaw: 0, invisible: true },
    // [8] Standalone / sole rope (MUST trigger tightrope, sag under feet, and have slightly worse balance!)
    { t: 'rope', p: [72, 1.35, 0], len: 16, yaw: 0, shake: 3, amp: 0.65, nm: 'Standalone test rope' },
    // [9] Rope bridge deck + side hand rope (MUST trigger tightrope!)
    { t: 'platform', p: [90, 0.15, 0], s: [4, 0.3, 18], bridgeSpan: [[90, 0.3, 9], [90, 0.3, -9]], edgeGrinding: false, nm: 'Test bridge deck' },
    { t: 'rope', p: [92.3, 1.35, 0], len: 18, yaw: 0, shake: 3, amp: 0.65, bridgeSpan: [[90, 0.3, 9], [90, 0.3, -9]], nm: 'Bridge side hand rope' },
    // [10] Travelling / moving skinny rail (MUST carry BoneMan & have slightly worse balance!)
    { t: 'rail', p: [108, 1.0, 0], len: 14, yaw: 0, axis: 'x', amp: 3.2, speed: 1.5, phase: 0, nm: 'Moving test rail' },
    // [11] Cross-corridor X-axis rail for left/right walk-off & flail alignment tests
    { t: 'rail', p: [0, 0.85, -30], len: 16, yaw: 90, nm: 'Cross-corridor X rail' },
    // Just high enough to balance on, low enough to block a walker like a kerb.
    { t: 'rail', p: [-12, 0.27, 0], len: 16, yaw: 0, nm: 'Shin-height rail' },
    { t: 'gate', p: [80, 0, -80] },
  ],
};

await withSkateRuntime(async ({ THREE, server, Level, Player, player: p, level: l, CONST }) => {
  p.competitionMode = false;
  p.endlessDeaths = true;
  const { RAIL_TIGHTROPE } = await server.ssrLoadModule('/src/railTightropeMotion.ts');
  const dt = CONST.fixedStep;
  const tick = (input = {}) => {
    p.camDir.set(0, 0, -1);
    p.step(dt, makeInput(input), l);
    l.update(dt);
    p.commitRenderStep(l);
  };
  const toward = (x, z, pace = 1) => ({ moveX: x * pace, moveY: -z * pace });

  const copingRail = l.rails.find((r) => r.bar && Math.abs(r.pointAt(r.totalLength / 2).x + 44) < 1);
  assert.ok(copingRail, `expected coping test rail in ${JSON.stringify(l.rails.map((r) => ({ bar: r.bar, x: +r.pointAt(r.totalLength / 2).x.toFixed(1) })))}`);
  copingRail.coping = true;
  const bareEdgeRail = l.rails.find((r) => !r.bar && !r.coping && Math.abs(r.pointAt(r.totalLength / 2).x + 34) < 1);
  const raisedHiddenRail = l.rails.find((r) => !r.bar && !r.coping && Math.abs(r.pointAt(r.totalLength / 2).x + 56) < 1);
  const flatRail = l.rails.find((r) => r.bar && Math.abs(r.pointAt(r.totalLength / 2).x) < 1 && Math.abs(r.pointAt(r.totalLength / 2).z) < 2);
  const crossRail = l.rails.find((r) => r.bar && Math.abs(r.pointAt(r.totalLength / 2).z + 30) < 2);
  const slopedRail = l.rails.find((r) => r.bar && Math.abs(r.pointAt(r.totalLength / 2).x - 18) < 2);
  const curvedRail = l.rails.find((r) => r.bar && Math.abs(r.pointAt(r.totalLength / 2).x - 36) < 4);
  const highRail = l.rails.find((r) => r.bar && Math.abs(r.pointAt(r.totalLength / 2).x - 54) < 2);
  const soloRope = l.ropes.find((r) => Math.abs(r.rest[0].x - 72) < 1)?.rail ?? null;
  const bridgeSideRope = l.ropes.find((r) => Math.abs(r.rest[0].x - 92.3) < 1)?.rail ?? null;
  const movingRail = l.movingRails[0]?.rail ?? null;
  const edgeRails = l.surfaceEdgeRails.filter((r) => !r.bar && !r.coping && r.grindable);
  assert.ok(
    flatRail && crossRail && slopedRail && curvedRail && highRail && bareEdgeRail && raisedHiddenRail && soloRope && bridgeSideRope && movingRail,
    `expected all fixture rails and ropes`,
  );
  assert.ok(edgeRails.length > 0, 'expected grindable platform edge rails');

  const placeOnFloor = (x, z, y = 0.08, seedReset = true) => {
    p.respawn(l, seedReset, false, { position: new THREE.Vector3(x, y, z), heading: new THREE.Vector3(0, 0, -1) });
    for (let i = 0; i < 15; i++) tick({});
    assert.ok(p.grounded && p.state === 'ride', `not grounded at [${x},${y},${z}]`);
  };

  /** Place BoneMan in a natural on-foot descent just above a point and step until landed/settled. */
  const dropOnto = (x, topY, z, inputFn = () => ({}), maxFrames = 45, heightOffset = 0.55, initVy = -1.5) => {
    p.pos.set(x, topY + heightOffset, z);
    p.prevPos.copy(p.pos);
    p.state = 'air';
    p.grounded = false;
    p.freeSkate = false;
    p.airFromSkate = false;
    p.airGrav = 'foot';
    p.airRose = true;
    p.vVel = initVy;
    p.speed = 0;
    p.walkVelocity.set(0, 0, 0);
    p.resetRenderInterpolation();
    let landedAt = -1;
    for (let i = 0; i < maxFrames; i++) {
      tick(inputFn(i));
      if (p.tightropeWalking || p.tightropeWreckActive || p.isBailing || p.state === 'grind' || (p.grounded && p.state === 'ride')) {
        landedAt = i;
        break;
      }
    }
    return landedAt;
  };

  const midFlat = flatRail.pointAt(flatRail.totalLength * 0.5);
  const flatTopY = midFlat.y + RAIL_TIGHTROPE.tubeRadius;

  // 1. First on-foot landing onto a raised skinny rail enters tightrope walk cleanly.
  placeOnFloor(0, 14);
  const baselineScale = p.animationRig.root.scale.clone();
  const landF = dropOnto(midFlat.x, flatTopY, midFlat.z);
  assert.ok(landF >= 0, 'failed to land onto flat skinny rail');
  assert.equal(p.tightropeWalking, true, 'expected tightropeWalking on skinny rail');
  assert.equal(p.tightropeState, 'steady', 'expected steady tightrope state on initial landing');
  assert.equal(p.grounded, true, 'tightrope walk should report grounded');
  assert.equal(p.freeSkate, false, 'tightrope walk stays on foot');
  assert.equal(p.isBailing, false, 'first landing on skinny rail must not bail');
  assert.ok(Math.abs(p.pos.y - flatTopY) < 0.02, `expected feet on rail top ${flatTopY.toFixed(3)}, got ${p.pos.y.toFixed(3)}`);
  assert.ok(Math.abs(p.pos.x - midFlat.x) < 0.02, `expected centered on rail x=${midFlat.x}, got ${p.pos.x.toFixed(3)}`);

  // Verify animation posing, planted soles on rail top, wide balancing arms, and elasticity.
  for (let i = 0; i < 12; i++) tick({});
  assert.ok(p.tightropeWalking, 'should still be balancing during first 0.2 s');
  const armL = p.animationRig.root.getObjectByName('shoulder-left');
  const armR = p.animationRig.root.getObjectByName('shoulder-right');
  const soleMeshes = p.proceduralFootwear.map((f) => f.sole);
  assert.equal(soleMeshes.length, 2, 'expected both procedural footwear soles');
  assert.ok(armL && armR, 'expected left/right shoulder bones');
  assert.ok(Math.abs(armL.rotation.z) > 0.65 && Math.abs(armR.rotation.z) > 0.65,
    `expected wide tightrope balancing arms, got L=${armL.rotation.z.toFixed(2)}, R=${armR.rotation.z.toFixed(2)}`);
  assert.ok(p.animationRig.root.scale.distanceTo(baselineScale) < 1e-4,
    `never scale the whole skeleton during tightrope animation: ${baselineScale.toArray()} -> ${p.animationRig.root.scale.toArray()}`);
  const v = new THREE.Vector3();
  let minSoleY = Infinity;
  for (const sole of soleMeshes) {
    sole.updateWorldMatrix(true, false);
    const pos = sole.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(sole.matrixWorld);
      minSoleY = Math.min(minSoleY, v.y);
    }
  }
  assert.ok(Math.abs(minSoleY - flatTopY) < 0.02,
    `expected lowest sole planted on rail top ${flatTopY.toFixed(3)}, got ${minSoleY.toFixed(3)}`);

  // 2. Forward AND backward walking along the skinny rail.
  const zBeforeFwd = p.pos.z;
  for (let i = 0; i < 24 && p.tightropeWalking; i++) tick(toward(0, -1));
  assert.ok(p.tightropeWalking, 'should still be on tightrope after short forward walk');
  const zAfterFwd = p.pos.z;
  assert.ok(zAfterFwd < zBeforeFwd - 0.7, `forward tightrope walk barely moved: ${zBeforeFwd.toFixed(2)} -> ${zAfterFwd.toFixed(2)}`);

  for (let i = 0; i < 24 && p.tightropeWalking; i++) tick(toward(0, 1));
  assert.ok(p.tightropeWalking, 'should still be on tightrope during backward walk');
  const zAfterBack = p.pos.z;
  assert.ok(zAfterBack > zAfterFwd + 0.5, `backward tightrope walk did not move back: ${zAfterFwd.toFixed(2)} -> ${zAfterBack.toFixed(2)}`);

  // A light stick should produce alternating, planted steps, including in reverse.
  // Measure the drawn soles in world space, not just the player's displacement.
  for (const moveY of [0.19, -0.22]) {
    placeOnFloor(0, 14);
    dropOnto(midFlat.x, flatTopY, midFlat.z);
    p.tightropeDuration = 4;
    const facing = p.axisF.clone();
    const feet = () => soleMeshes.map(sole => new THREE.Box3().setFromObject(sole, true));
    for (let i = 0; i < 12; i++) tick({ moveY: 0.03 });
    assert.equal(p.pos.z, midFlat.z, 'neutral stick noise moved the rider');
    const lifted = new Set();
    let contacts = 0, previous = feet();
    for (let i = 0; i < 94; i++) {
      tick({ moveY, moveAnalog: true });
      assert.ok(p.tightropeWalking && p.skateCameraHeading.dot(facing) > 0.99);
      assert.ok(Math.abs(p.visualYaw) < 0.02, 'backsteps turned the body around');
      const current = feet();
      for (const [foot, box] of current.entries()) {
        if (box.min.y < flatTopY + 0.05) continue;
        lifted.add(foot);
        const support = 1 - foot;
        assert.ok(Math.abs(current[support].min.y - flatTopY) < 0.015, 'support foot floated');
        assert.ok(Math.abs(current[support].min.z - previous[support].min.z) < 0.002, 'support foot slid');
        if (Math.abs(box.min.z - current[support].min.z) < 0.10) {
          assert.ok(Math.abs(box.min.x - current[support].min.x) > 0.18, 'swinging shoe passed through the planted shoe');
        }
        contacts++;
      }
      previous = current;
    }
    assert.ok(lifted.size === 2 && contacts > 24, 'slow walk did not take two clear steps');
    const travel = (midFlat.z - p.pos.z) * Math.sign(moveY);
    assert.ok(travel > 0.6 && travel < 1, `expected a controlled creep, moved ${travel} m`);
    for (let i = 0; i < 14; i++) tick();
    assert.ok(feet().every(box => Math.abs(box.min.y - flatTopY) < 0.015), 'both shoes should settle when stopped');
    assert.equal(p.speed, 0);
  }

  // A recording made before paced reversals still changes direction on the original tick.
  {
    const { Recorder, Replayer, isReplayFile } = await server.ssrLoadModule('/src/replay.ts');
    const recorder = new Recorder(), playback = new Replayer();
    recorder.start('rail-tightrope-fixture');
    for (const moveY of [1, 1, 1, 1, 1, 1, 1, -1]) recorder.record(makeInput({ moveY }), p.camDir);
    const take = recorder.export();
    assert.equal(take.tightropePolicy, 1);
    assert.ok(!isReplayFile({ ...take, tightropePolicy: 2 }));
    for (const legacy of [true, false]) {
      placeOnFloor(0, 14);
      dropOnto(midFlat.x, flatTopY, midFlat.z);
      playback.begin(legacy ? { ...take, tightropePolicy: undefined } : take);
      try {
        const input = makeInput();
        for (let i = 0; i < take.frames; i++) {
          assert.ok(playback.feed(input, p.camDir));
          tick(input);
        }
        if (legacy) assert.equal(p.speed, -RAIL_TIGHTROPE.backSpeed);
        else assert.ok(p.speed > 0 && p.speed < RAIL_TIGHTROPE.walkSpeed, 'full reversal skipped braking');
      } finally { playback.end(); }
    }
  }

  // A low bar cannot accommodate the hanging legs of a folded slip. Force both
  // fold rolls and check the fall, get-up and first ordinary collision frames.
  for (const side of [-1, 1]) {
    placeOnFloor(-12, 14);
    dropOnto(-12, 0.27 + RAIL_TIGHTROPE.tubeRadius, 0);
    assert.ok(p.tightropeWalking);
    p.tightropeSlipSide = side;
    p.tightropeDuration = 0.25;
    p.simSeed = side === 1 ? 1 : 4; // next draw is 0.627 (straddle) or 0.924 (tummy)
    for (let i = 0; i < 80 && p.tightropeWalking; i++) tick({ moveY: -0.25 });
    assert.equal(p.railSlipVariant, 'side');
    assert.ok(p.articulated?.active && p.vVel <= 0, 'low slip should drop into the live ragdoll');
    for (let i = 0; i < 200 && p.isBailing; i++) {
      tick();
      assert.ok((p.pos.x + 12) * side > 0 && p.pos.y >= -0.05, 'low slip crossed the bar or sank into the floor');
    }
    assert.ok(!p.isBailing && p.grounded && !p.tightropeWalking);
    assert.ok((p.pos.x + 12) * side >= p.hitboxHalf.x + CONST.railBlockRadius, 'stood inside the bar collision skin');
    const stood = p.pos.clone();
    for (let i = 0; i < 5; i++) tick();
    assert.ok(p.pos.distanceTo(stood) < 0.1 && !p.isBailing, 'ordinary collision shoved the rider after recovery');
  }

  // 3. Random 1-3 s balance timer varies across runs, warns (losing balance), then slips off into zero-bounce real ragdoll!
  const durations = [];
  for (let trial = 0; trial < 8; trial++) {
    placeOnFloor(0, 14, 0.08, false); // keep advancing simRand without reseeding!
    dropOnto(midFlat.x, flatTopY, midFlat.z);
    assert.equal(p.tightropeWalking, true, `trial ${trial}: failed to enter tightrope`);
    let steadyFrames = 0;
    let wobbleFrames = 0;
    let bailedAt = -1;
    for (let f = 0; f < 300; f++) {
      if (p.tightropeState === 'steady') steadyFrames++;
      else if (p.tightropeState === 'wobble') wobbleFrames++;
      tick({});
      if (p.isBailing) { bailedAt = f; break; }
    }
    const steadySec = steadyFrames * dt;
    assert.ok(steadySec >= RAIL_TIGHTROPE.minDuration - 0.05 && steadySec <= RAIL_TIGHTROPE.maxDuration + 0.05,
      `trial ${trial}: steady balance time ${steadySec.toFixed(2)}s outside [1, 3]s`);
    assert.ok(wobbleFrames >= 20, `trial ${trial}: expected losing-balance warning window, got ${wobbleFrames} frames`);
    assert.ok(bailedAt > 0 && p.isBailing && !p.tightropeWalking, `trial ${trial}: expected wipeout after balance runs out`);
    assert.equal(p.railBailType, 'slip', `trial ${trial}: expected railBailType === 'slip'`);
    assert.equal(p.articulated?.active, true, `trial ${trial}: expected live SkaterRagdoll on slip wipeout`);
    assert.equal(p.articulated?.rail, flatRail, `trial ${trial}: expected ragdoll bound to rail collider`);
    assert.ok(p.vVel <= 0.35, `trial ${trial}: slip off rail should not bounce upward, got vy=${p.vVel.toFixed(2)}`);
    durations.push(steadySec);
  }
  const minDur = Math.min(...durations), maxDur = Math.max(...durations);
  assert.ok(maxDur - minDur > 0.35, `expected randomized 1-3s tightrope durations, got ${durations.map((d) => d.toFixed(2)).join(', ')}`);

  // 4. Jump off before falling (both while steady AND while losing balance).
  for (const waitForWobble of [false, true]) {
    placeOnFloor(0, 14, 0.08, true);
    dropOnto(midFlat.x, flatTopY, midFlat.z);
    assert.equal(p.tightropeWalking, true);
    if (waitForWobble) {
      for (let f = 0; f < 220 && !p.tightropeLosingBalance; f++) tick({});
      assert.equal(p.tightropeLosingBalance, true, 'never reached losing-balance state');
      for (let f = 0; f < 6; f++) tick({});
    } else {
      for (let f = 0; f < 15; f++) tick({});
    }
    tick({ ...toward(1, 0), jumpPressed: true, jumpHeld: true });
    for (let f = 0; f < 6; f++) tick({ ...toward(1, 0), jumpHeld: true });
    tick({ ...toward(1, 0), jumpReleased: true });
    assert.equal(p.state, 'air', `jump off tightrope (wobble=${waitForWobble}) did not launch into air`);
    assert.equal(p.tightropeWalking, false);
    assert.equal(p.isBailing, false);
    assert.ok(p.vVel > 5, `expected strong jump vy off tightrope, got ${p.vVel.toFixed(2)}`);
    for (let f = 0; f < 100 && !p.grounded; f++) tick(toward(1, 0));
    assert.ok(p.grounded && !p.isBailing && !p.tightropeWalking, `expected clean floor landing after jump-off (wobble=${waitForWobble})`);
  }

  // 5. Jump off tightrope + press/hold Triangle -> lands back on the rail in a GRIND (no bail!).
  placeOnFloor(0, 14, 0.08, true);
  dropOnto(midFlat.x, flatTopY, midFlat.z);
  for (let f = 0; f < 10; f++) tick({});
  tick({ jumpPressed: true, jumpHeld: true });
  for (let f = 0; f < 6; f++) tick({ jumpHeld: true });
  tick({ jumpReleased: true });
  assert.equal(p.state, 'air');
  let gotGrind = false;
  for (let f = 0; f < 90; f++) {
    const wantGrind = f >= 10;
    tick({ grindPressed: f === 10, grindHeld: wantGrind });
    assert.equal(p.tightropeWreckActive, false, 'holding grind must never trigger rail nutshot');
    assert.equal(p.isBailing, false, 'jumping into a grind must not bail');
    if (p.state === 'grind') { gotGrind = true; break; }
  }
  assert.equal(gotGrind, true, 'jumping off tightrope and catching Triangle must land in a grind');

  // Helper to run a second-jump nutshot scenario on any rail with custom air inputs and collect telemetry.
  const runNutshotScenario = ({ rail, bailMode = 'active', airInputFn = () => ({}), jumpHold = 5, startFrac = 0.5, seedReset = true }) => {
    p.bailPhysics = bailMode;
    const pt = rail.pointAt(rail.totalLength * startFrac);
    const topY = pt.y + RAIL_TIGHTROPE.tubeRadius;
    placeOnFloor(pt.x, pt.z + 4, 0.08, seedReset);
    dropOnto(pt.x, topY, pt.z);
    assert.equal(p.tightropeWalking, true, 'failed to enter tightrope before nutshot jump');
    for (let f = 0; f < 8; f++) tick({});
    tick({ jumpPressed: true, jumpHeld: true });
    for (let f = 0; f < jumpHold; f++) tick({ jumpHeld: true, ...airInputFn(f, 'rise') });
    tick({ jumpReleased: true, ...airInputFn(jumpHold, 'release') });
    assert.equal(p.state, 'air');

    let hitFrame = -1;
    let peakVy = -Infinity;
    let peakPelvisVy = -Infinity;
    let startPelvisY = NaN;
    let peakPelvisY = -Infinity;
    let minHeadY = Infinity;
    let straddleOpposite = false;
    let straddleSpan = 0;
    let sawArticulatedRail = false;
    let entrySeverity = 0;
    let touchedGroundFrame = -1;
    let recovered = false;

    for (let f = 0; f < 320; f++) {
      tick(hitFrame < 0 ? airInputFn(f, 'air') : {});
      if (hitFrame < 0 && p.isBailing && p.railBailType === 'nutshot') {
        hitFrame = f;
        entrySeverity = p.bailSeverity;
        sawArticulatedRail = p.articulated?.active === true && p.articulated.rail === rail;
        if (p.articulated?.active) {
          const pts = p.articulated.body.points;
          // Points 0 = pelvis, 9 = left knee, 12 = right knee
          startPelvisY = pts[1];
          peakPelvisY = pts[1];
          const closest = rail.closestXZ(new THREE.Vector3(pts[0], pts[1], pts[2]));
          const tan = closest.tangent;
          const tLen = Math.hypot(tan.x, tan.z) || 1;
          const px = -tan.z / tLen, pz = tan.x / tLen;
          const kneeL = (pts[9 * 3] - closest.point.x) * px + (pts[9 * 3 + 2] - closest.point.z) * pz;
          const kneeR = (pts[12 * 3] - closest.point.x) * px + (pts[12 * 3 + 2] - closest.point.z) * pz;
          straddleOpposite = kneeL * kneeR < 0;
          straddleSpan = Math.abs(kneeL - kneeR);
        }
      }
      if (hitFrame >= 0) {
        const after = f - hitFrame;
        if (after <= 90) {
          peakVy = Math.max(peakVy, p.vVel);
          if (p.articulated?.active) {
            const pts = p.articulated.body.points;
            peakPelvisVy = Math.max(peakPelvisVy, p.articulated.body.velocity.y);
            peakPelvisY = Math.max(peakPelvisY, pts[1]);
            minHeadY = Math.min(minHeadY, pts[4]);
          }
        }
        if (touchedGroundFrame < 0 && p.grounded) touchedGroundFrame = after;
        assert.ok(Number.isFinite(p.pos.x) && Number.isFinite(p.pos.y) && Number.isFinite(p.pos.z), 'NaN player pos during rail nutshot');
        if (!p.isBailing && p.grounded) {
          recovered = true;
          break;
        }
      }
    }
    return {
      hitFrame,
      peakVy: +peakVy.toFixed(3),
      peakPelvisVy: Number.isFinite(peakPelvisVy) ? +peakPelvisVy.toFixed(3) : null,
      pelvisRise: Number.isFinite(startPelvisY) ? +(peakPelvisY - startPelvisY).toFixed(3) : null,
      headFoldDrop: Number.isFinite(startPelvisY) && Number.isFinite(minHeadY) ? +(startPelvisY - minHeadY).toFixed(3) : null,
      straddleOpposite,
      straddleSpan: +straddleSpan.toFixed(3),
      sawArticulatedRail,
      entrySeverity: +entrySeverity.toFixed(2),
      touchedGroundFrame,
      recovered,
      endPos: p.pos.clone(),
    };
  };

  // 6. Second jump on foot -> ALWAYS physical ragdoll nutshot with ZERO bounce (active & classic modes)!
  for (const bailMode of ['active', 'classic']) {
    const res = runNutshotScenario({ rail: flatRail, bailMode });
    console.log(`  nutshot [${bailMode}]:`, JSON.stringify({ ...res, endPos: res.endPos.toArray().map((n) => +n.toFixed(2)) }));
    assert.ok(res.hitFrame >= 0, `[${bailMode}] second jump on foot must trigger rail nutshot`);
    assert.ok(res.peakVy <= 0.65, `[${bailMode}] must NOT bounce off the nutshot, got peakVy=${res.peakVy}`);
    assert.equal(res.recovered, true, `[${bailMode}] must recover cleanly after nutshot ragdoll`);
    assert.equal(p.railBailType, 'none', `[${bailMode}] railBailType should clear after recovery`);
    if (bailMode === 'active') {
      assert.equal(res.sawArticulatedRail, true, 'active nutshot must use live SkaterRagdoll bound to rail collider');
      assert.equal(res.straddleOpposite, true, `expected left & right legs astride opposite sides of the bar, span=${res.straddleSpan}`);
      assert.ok(res.straddleSpan > 0.35, `expected clear straddle span across bar, got ${res.straddleSpan}`);
      assert.ok(res.pelvisRise !== null && res.pelvisRise <= 0.16, `pelvis should not bounce up off rail, rose ${res.pelvisRise}m`);
      assert.ok(res.peakPelvisVy !== null && res.peakPelvisVy <= 0.75, `pelvis velocity should not bounce up off rail, got ${res.peakPelvisVy}`);
      const endRailClear = flatRail.closestXZ(res.endPos).distXZ;
      assert.ok(endRailClear >= 0.4, `must roll clear of steel rail before standing up, got distXZ=${endRailClear.toFixed(2)}`);
    }
  }
  p.bailPhysics = 'active';

  // 7. Double-jump / spin-glide mid-air after jumping off tightrope STILL triggers ragdoll nutshot!
  const spinNut = runNutshotScenario({
    rail: flatRail,
    airInputFn: (f, phase) => (phase === 'air' ? { spinPressed: f === 12, spinHeld: f >= 12 && f < 22 } : {}),
  });
  assert.ok(spinNut.hitFrame >= 0 && spinNut.sawArticulatedRail, 'spin glide before re-landing on foot must still trigger ragdoll nutshot');
  assert.ok(spinNut.peakVy <= 0.65, `spin-glide nutshot must not bounce, got peakVy=${spinNut.peakVy}`);

  // 8. Dynamic variation: nutshot plays out differently across fall momentum (glided drop vs jump vs Body Slam),
  //    rail shape & height (flat vs tall 1.65 m vs sloped vs curved), and approach direction (forward vs backward)!
  const glideNut = runNutshotScenario({
    rail: flatRail,
    jumpHold: 4,
    airInputFn: (f, phase) => (phase === 'air' ? { spinPressed: f === 14, spinHeld: f >= 14 && f < 45 } : {}),
  });
  const hopNut = runNutshotScenario({ rail: flatRail, jumpHold: 5 });
  const slamNut = runNutshotScenario({
    rail: flatRail,
    jumpHold: 6,
    airInputFn: (f, phase) => (phase === 'air' && f === 14 ? { grabPressed: true, grabHeld: true } : {}),
  });
  const highSlamNut = runNutshotScenario({
    rail: highRail,
    jumpHold: 6,
    airInputFn: (f, phase) => (phase === 'air' && f === 14 ? { grabPressed: true, grabHeld: true } : {}),
  });
  const slopedNut = runNutshotScenario({ rail: slopedRail, jumpHold: 5, startFrac: 0.55 });
  const curvedNut = runNutshotScenario({ rail: curvedRail, jumpHold: 5, startFrac: 0.45 });
  const fwdNut = runNutshotScenario({
    rail: flatRail,
    jumpHold: 5,
    airInputFn: (f, phase) => (phase === 'air' && f < 16 ? toward(0.25, -1, 0.7) : {}),
  });
  const backNut = runNutshotScenario({
    rail: flatRail,
    jumpHold: 5,
    airInputFn: (f, phase) => (phase === 'air' && f < 16 ? toward(-0.25, 1, 0.7) : {}),
  });
  console.log('  nutshot variation:', JSON.stringify({
    glide: { sev: glideNut.entrySeverity, vy: glideNut.peakVy, rise: glideNut.pelvisRise, end: glideNut.endPos.toArray().map((n) => +n.toFixed(2)) },
    hop: { sev: hopNut.entrySeverity, vy: hopNut.peakVy, rise: hopNut.pelvisRise, end: hopNut.endPos.toArray().map((n) => +n.toFixed(2)) },
    slam: { sev: slamNut.entrySeverity, vy: slamNut.peakVy, rise: slamNut.pelvisRise, end: slamNut.endPos.toArray().map((n) => +n.toFixed(2)) },
    highSlam: { sev: highSlamNut.entrySeverity, vy: highSlamNut.peakVy, rise: highSlamNut.pelvisRise, end: highSlamNut.endPos.toArray().map((n) => +n.toFixed(2)), groundAt: highSlamNut.touchedGroundFrame },
    sloped: { sev: slopedNut.entrySeverity, vy: slopedNut.peakVy, end: slopedNut.endPos.toArray().map((n) => +n.toFixed(2)) },
    curved: { sev: curvedNut.entrySeverity, vy: curvedNut.peakVy, end: curvedNut.endPos.toArray().map((n) => +n.toFixed(2)) },
    fwd: { end: fwdNut.endPos.toArray().map((n) => +n.toFixed(2)) },
    back: { end: backNut.endPos.toArray().map((n) => +n.toFixed(2)) },
  }));
  for (const [label, res] of [
    ['glide', glideNut], ['hop', hopNut], ['slam', slamNut], ['highSlam', highSlamNut],
    ['sloped', slopedNut], ['curved', curvedNut], ['fwd', fwdNut], ['back', backNut],
  ]) {
    assert.ok(res.hitFrame >= 0 && res.sawArticulatedRail && res.straddleOpposite,
      `[${label}] second-jump re-land must ALWAYS produce a physical ragdoll nutshot`);
    assert.ok(res.peakVy <= 0.75, `[${label}] nutshot must not bounce off the bar, got peakVy=${res.peakVy}`);
    assert.equal(res.recovered, true, `[${label}] must recover cleanly`);
  }
  assert.ok(hopNut.entrySeverity > glideNut.entrySeverity + 4,
    `Jump nutshot should carry higher fall momentum than a gentle spin-glided drop: hop=${hopNut.entrySeverity} vs glide=${glideNut.entrySeverity}`);
  assert.ok(slamNut.entrySeverity > hopNut.entrySeverity + 12,
    `Body Slam nutshot must be much more impactful than a normal jump: slam=${slamNut.entrySeverity} vs hop=${hopNut.entrySeverity}`);
  assert.ok(highSlamNut.touchedGroundFrame > 5 && highSlamNut.touchedGroundFrame < 120,
    `High-rail Body Slam nutshot must roll off the bar and fall to ground without perching indefinitely (touchedGroundFrame=${highSlamNut.touchedGroundFrame})`);
  assert.ok(fwdNut.endPos.distanceTo(backNut.endPos) > 1.2,
    `forward vs backward/angled nutshots must play out differently: dist=${fwdNut.endPos.distanceTo(backNut.endPos).toFixed(2)}`);
  // Downhill slope carries him downhill along +Z relative to starting point
  const slopeMidPt = slopedRail.pointAt(slopedRail.totalLength * 0.55);
  assert.ok(slopedNut.endPos.z > slopeMidPt.z + 0.15,
    `sloped rail nutshot should slide/tumble downhill (+Z): endZ=${slopedNut.endPos.z.toFixed(2)} vs startZ=${slopeMidPt.z.toFixed(2)}`);

  // 9. First-jump Body Slam directly onto a skinny rail -> heavy SkaterRagdoll rail slam bail (no tightrope walk!).
  placeOnFloor(midFlat.x, 14, 0.08, true);
  dropOnto(midFlat.x, flatTopY, midFlat.z, (i) => (i === 1 ? { grabPressed: true, grabHeld: true } : {}), 90, 2.8, 0.2);
  let slamHit = false, slamSeverity = 0, slamPeakVy = -Infinity, slamRecovered = false;
  for (let f = 0; f < 320; f++) {
    if (!slamHit && p.isBailing && p.railBailType === 'slam') {
      slamHit = true;
      slamSeverity = p.bailSeverity;
      assert.equal(p.tightropeWalking, false, 'body slam onto skinny rail must never enter tightrope walk');
      assert.equal(p.articulated?.active, true, 'rail body slam must use live SkaterRagdoll');
      assert.equal(p.articulated?.rail, flatRail, 'rail body slam ragdoll must bind rail collider');
    }
    if (slamHit) {
      slamPeakVy = Math.max(slamPeakVy, p.vVel);
      if (!p.isBailing && p.grounded) { slamRecovered = true; break; }
    }
    tick({});
  }
  console.log('  rail body slam:', JSON.stringify({ slamHit, slamSeverity: +slamSeverity.toFixed(2), slamPeakVy: +slamPeakVy.toFixed(2), slamRecovered }));
  assert.equal(slamHit, true, 'first-jump Body Slam onto skinny rail must trigger high-impact rail slam bail');
  assert.ok(slamSeverity >= 20, `expected impactful rail body slam severity >= 20, got ${slamSeverity.toFixed(2)}`);
  assert.ok(slamPeakVy <= 0.85, `rail body slam should arrest into the rail without springboard bounce, got peakVy=${slamPeakVy.toFixed(2)}`);
  assert.equal(slamRecovered, true, 'rail body slam must recover cleanly');

  // 10. Jump off tightrope -> touch real ground -> jump back onto rail -> starts a FRESH tightrope walk (no nutshot!).
  placeOnFloor(0, 14, 0.08, true);
  dropOnto(midFlat.x, flatTopY, midFlat.z);
  for (let f = 0; f < 8; f++) tick({});
  tick({ ...toward(1, 0), jumpPressed: true, jumpHeld: true });
  for (let f = 0; f < 5; f++) tick({ ...toward(1, 0), jumpHeld: true });
  tick({ ...toward(1, 0), jumpReleased: true });
  for (let f = 0; f < 100 && !p.grounded; f++) tick(toward(1, 0));
  assert.ok(p.grounded && !p.tightropeWalking);
  dropOnto(midFlat.x, flatTopY, midFlat.z);
  assert.equal(p.tightropeWalking, true, 'touching real ground must reset re-land trap so next rail landing starts a fresh tightrope');
  assert.equal(p.tightropeWreckActive, false);

  // 11. Sloped and curved dedicated skinny rails also support tightrope walking cleanly.
  for (const [label, rail] of [['sloped', slopedRail], ['curved', curvedRail]]) {
    const mid = rail.pointAt(rail.totalLength * 0.5);
    placeOnFloor(mid.x, 14, 0.08, true);
    dropOnto(mid.x, mid.y + RAIL_TIGHTROPE.tubeRadius, mid.z);
    assert.equal(p.tightropeWalking, true, `${label} skinny rail should enter tightrope`);
    const startZ = p.pos.z;
    for (let f = 0; f < 30 && p.tightropeWalking; f++) tick(toward(0, -1));
    assert.ok(p.tightropeWalking && p.pos.z < startZ - 0.8, `${label} rail walk should progress smoothly along curve/slope`);
  }

  // 12. Walking off the open end of a rail steps cleanly off into air (no bail).
  const startEnd = flatRail.pointAt(0.5);
  const farEnd = flatRail.pointAt(flatRail.totalLength - 0.5);
  const nearEnd = startEnd.z < farEnd.z ? startEnd : farEnd;
  placeOnFloor(0, 14, 0.08, true);
  dropOnto(nearEnd.x, nearEnd.y + RAIL_TIGHTROPE.tubeRadius, nearEnd.z);
  assert.equal(p.tightropeWalking, true);
  let steppedOff = false;
  for (let f = 0; f < 45; f++) {
    tick(toward(0, -1));
    if (!p.tightropeWalking && p.state === 'air' && !p.isBailing) { steppedOff = true; break; }
  }
  assert.equal(steppedOff, true, 'walking off open end of a skinny rail should step off into air without bailing');

  // 13. Platform grindable edges and coping rails must NOT trigger tightrope when landed on foot!
  const edgeMid = edgeRails[0].pointAt(edgeRails[0].totalLength * 0.5);
  placeOnFloor(-24, 14, 0.08, true);
  dropOnto(edgeMid.x, edgeMid.y + 0.09, edgeMid.z);
  assert.equal(p.tightropeWalking, false, 'grindable platform edge must NEVER trigger skinny-rail tightrope');
  assert.equal(p.tightropeWreckActive, false);

  const bareMid = bareEdgeRail.pointAt(bareEdgeRail.totalLength * 0.5);
  placeOnFloor(-34, 14, 0.08, true);
  dropOnto(bareMid.x, bareMid.y + 0.09, bareMid.z);
  assert.equal(p.tightropeWalking, false, 'invisible bare edge rail must NEVER trigger skinny-rail tightrope');

  const copingMid = copingRail.pointAt(copingRail.totalLength * 0.5);
  placeOnFloor(-44, 14, 0.08, true);
  dropOnto(copingMid.x, copingMid.y + 0.09, copingMid.z);
  assert.equal(p.tightropeWalking, false, 'coping rail must NEVER trigger skinny-rail tightrope');

  // 14. Replay determinism: identical seeded tightrope walk + wobble + slip-off launch are bit-exact.
  const runDeterministic = () => {
    placeOnFloor(0, 14, 0.08, true);
    dropOnto(midFlat.x, flatTopY, midFlat.z);
    let steady = 0, wobble = 0, slipFrame = -1;
    for (let f = 0; f < 260; f++) {
      if (p.tightropeState === 'steady') steady++;
      else if (p.tightropeState === 'wobble') wobble++;
      tick(toward(0, -1, 0.5));
      if (p.isBailing) { slipFrame = f; break; }
    }
    return {
      steady,
      wobble,
      slipFrame,
      x: +p.pos.x.toFixed(4),
      y: +p.pos.y.toFixed(4),
      z: +p.pos.z.toFixed(4),
      vy: +p.vVel.toFixed(4),
      fx: +p.axisF.x.toFixed(4),
      fz: +p.axisF.z.toFixed(4),
    };
  };
  const runA = runDeterministic();
  const runB = runDeterministic();
  assert.ok(runA.slipFrame > 0, 'expected deterministic run to slip off');
  const { vy: vyA, ...stateA } = runA;
  const { vy: vyB, ...stateB } = runB;
  assert.deepEqual(stateA, stateB, `tightrope simulation must be deterministic across replays: ${JSON.stringify(runA)} vs ${JSON.stringify(runB)}`);
  assert.ok(Math.abs(vyA - vyB) < 0.005, `tightrope slip ragdoll vy diverged: ${vyA} vs ${vyB}`);

  // 15. Raised freestanding hidden rails, standalone sole ropes, and rope bridge side ropes ALL support tightrope!
  //     Ropes visibly sag under feet, do not prematurely break, and have slightly worse balance while moving.
  const hiddenMid = raisedHiddenRail.pointAt(raisedHiddenRail.totalLength * 0.5);
  placeOnFloor(-56, 14, 0.08, true);
  dropOnto(hiddenMid.x, hiddenMid.y + RAIL_TIGHTROPE.tubeRadius, hiddenMid.z);
  assert.equal(p.tightropeWalking, true, 'raised freestanding hidden handrail must enter tightrope');

  const avgSteadyOn = (rail, radius) => {
    let sum = 0;
    const runs = 5;
    for (let trial = 0; trial < runs; trial++) {
      const approx = rail.pointAt(rail.totalLength * 0.5).clone();
      placeOnFloor(approx.x, approx.z + 10, 0.08, trial === 0);
      const pt = rail.pointAt(rail.totalLength * 0.5).clone();
      dropOnto(pt.x, pt.y + radius, pt.z, () => ({}), 45, 0.35, -3.5);
      assert.equal(p.tightropeWalking, true, `expected tightrope entry on rail trial ${trial}`);
      let steady = 0;
      for (let f = 0; f < 240; f++) {
        if (p.tightropeState === 'steady') steady++;
        tick({});
        if (p.tightropeState === 'wobble' || p.isBailing) break;
      }
      sum += steady * dt;
    }
    return sum / runs;
  };

  for (const [label, ropeRail] of [['soloRope', soloRope], ['bridgeSideRope', bridgeSideRope]]) {
    const restMid = ropeRail.pointAt(ropeRail.totalLength * 0.5).clone();
    placeOnFloor(restMid.x, 14, 0.08, true);
    dropOnto(restMid.x, restMid.y + RAIL_TIGHTROPE.ropeRadius, restMid.z, () => ({}), 45, 0.75, -4.0);
    assert.equal(p.tightropeWalking, true, `${label}: landing on foot atop rope must enter tightrope`);
    assert.equal(p.surfaceName, 'rope', `${label}: surfaceName should report rope`);
    let minMidY = restMid.y;
    const zStart = p.pos.z;
    for (let f = 0; f < 30 && p.tightropeWalking; f++) {
      tick(toward(0, -1));
      minMidY = Math.min(minMidY, ropeRail.pointAt(ropeRail.totalLength * 0.5).y);
    }
    assert.ok(p.tightropeWalking, `${label}: should stay walking on rope without breaking`);
    assert.ok(p.pos.z < zStart - 0.6, `${label}: walking forward along rope should advance`);
    assert.ok(minMidY < restMid.y - 0.025, `${label}: rope should visibly sag under tightrope footsteps (${restMid.y.toFixed(3)} -> ${minMidY.toFixed(3)})`);
    assert.equal(ropeRail.grindable, true, `${label}: tightrope walk must not prematurely snap the rope`);
  }

  const staticAvgSteady = avgSteadyOn(flatRail, RAIL_TIGHTROPE.tubeRadius);
  const ropeAvgSteady = avgSteadyOn(soloRope, RAIL_TIGHTROPE.ropeRadius);
  const movingAvgSteady = avgSteadyOn(movingRail, RAIL_TIGHTROPE.tubeRadius);
  console.log('  steady balance averages (s):', JSON.stringify({
    static: +staticAvgSteady.toFixed(2),
    rope: +ropeAvgSteady.toFixed(2),
    movingRail: +movingAvgSteady.toFixed(2),
  }));
  assert.ok(ropeAvgSteady < staticAvgSteady,
    `swaying rope balance (${ropeAvgSteady.toFixed(2)}s) should be slightly worse than static rail (${staticAvgSteady.toFixed(2)}s)`);
  assert.ok(movingAvgSteady < staticAvgSteady,
    `moving rail balance (${movingAvgSteady.toFixed(2)}s) should be slightly worse than static rail (${staticAvgSteady.toFixed(2)}s)`);

  // 16. Moving rail carries BoneMan cleanly in world X while standing still AND allows walking along it.
  {
    const midMov = movingRail.pointAt(movingRail.totalLength * 0.5).clone();
    placeOnFloor(midMov.x, 14, 0.08, true);
    const liveMid = movingRail.pointAt(movingRail.totalLength * 0.5).clone();
    dropOnto(liveMid.x, liveMid.y + RAIL_TIGHTROPE.tubeRadius, liveMid.z);
    assert.equal(p.tightropeWalking, true, 'moving rail must enter tightrope');
    const z0 = p.pos.z;
    // The rail can reverse midway through the sample. Check that the rider
    // follows the live midpoint each tick and count distance in both directions.
    let travel = 0;
    for (let f = 0; f < 32 && p.tightropeWalking; f++) {
      const before = p.pos.x, railX = movingRail.pointAt(movingRail.totalLength * .5).x;
      tick({});
      travel += Math.abs(p.pos.x - before);
      assert.ok(Math.abs(p.pos.x - railX) < .1, 'rider slipped off the moving rail');
    }
    assert.ok(p.tightropeWalking, 'standing on moving rail should stay attached');
    assert.ok(travel > 0.3, `moving rail must carry BoneMan horizontally: ${travel.toFixed(2)} m`);
    for (let f = 0; f < 20 && p.tightropeWalking; f++) tick(toward(0, -1));
    assert.ok(p.pos.z < z0 - 0.5, `walking along moving rail should advance cleanly: ${z0.toFixed(2)} -> ${p.pos.z.toFixed(2)}`);
  }

  // 17. Frantic flailing loss-of-balance animation + EXACT SAME-DIRECTION bail across ALL 8 heading x slipSide combos!
  {
    const headNode = p.animationRig.root.getObjectByName('head') ?? p.headM;
    const armLNode = p.animationRig.root.getObjectByName('shoulder-left');
    const armRNode = p.animationRig.root.getObjectByName('shoulder-right');
    assert.ok(headNode && armLNode && armRNode, 'expected head and arm bones for flail/alignment check');
    const headWorld = new THREE.Vector3();
    const cases = [
      { label: '-Z rail dir=+1', rail: flatRail, heading: [0, -1], side: 1 },
      { label: '-Z rail dir=+1', rail: flatRail, heading: [0, -1], side: -1 },
      { label: '+Z rail dir=-1', rail: flatRail, heading: [0, 1], side: 1 },
      { label: '+Z rail dir=-1', rail: flatRail, heading: [0, 1], side: -1 },
      { label: '+X rail dir=+1', rail: crossRail, heading: [1, 0], side: 1 },
      { label: '+X rail dir=+1', rail: crossRail, heading: [1, 0], side: -1 },
      { label: '-X rail dir=-1', rail: crossRail, heading: [-1, 0], side: 1 },
      { label: '-X rail dir=-1', rail: crossRail, heading: [-1, 0], side: -1 },
    ];
    for (const c of cases) {
      const mid = c.rail.pointAt(c.rail.totalLength * 0.5);
      p.respawn(l, true, false, {
        position: new THREE.Vector3(mid.x, 0.08, mid.z + 6),
        heading: new THREE.Vector3(c.heading[0], 0, c.heading[1]),
      });
      for (let i = 0; i < 8; i++) tick({});
      p.visualYaw = Math.atan2(c.heading[0], c.heading[1]) - Math.PI;
      dropOnto(mid.x, mid.y + RAIL_TIGHTROPE.tubeRadius, mid.z);
      assert.equal(p.tightropeWalking, true, `${c.label} side=${c.side}: failed tightrope entry`);
      // Force exact slip side and short steady window so we test every single heading/side pair deterministically.
      p.tightropeSlipSide = c.side;
      p.tightropeDuration = 0.25;
      const perpX = -p.axisF.z * c.side;
      const perpZ = p.axisF.x * c.side;
      let maxArmSwingSpan = 0;
      let minArmL = Infinity, maxArmL = -Infinity;
      let leanSum = 0, leanSamples = 0;
      let slipStartX = 0, slipStartZ = 0, bailed = false;
      for (let f = 0; f < 160; f++) {
        tick({});
        if (p.tightropeState === 'wobble' && p.tightropeWobble > 0.55) {
          p.group.updateMatrixWorld(true);
          headNode.getWorldPosition(headWorld);
          const leanDot = (headWorld.x - p.pos.x) * perpX + (headWorld.z - p.pos.z) * perpZ;
          leanSum += leanDot;
          leanSamples++;
          minArmL = Math.min(minArmL, armLNode.rotation.x);
          maxArmL = Math.max(maxArmL, armLNode.rotation.x);
          maxArmSwingSpan = Math.max(maxArmSwingSpan, maxArmL - minArmL);
        }
        if (p.isBailing) {
          bailed = true;
          slipStartX = p.pos.x;
          slipStartZ = p.pos.z;
          break;
        }
      }
      assert.ok(bailed && leanSamples >= 8, `${c.label} side=${c.side}: never reached wobble & slip bail`);
      const avgLeanDot = leanSum / leanSamples;
      for (let f = 0; f < 12; f++) tick({});
      const bailDispDot = (p.pos.x - slipStartX) * perpX + (p.pos.z - slipStartZ) * perpZ;
      assert.ok(maxArmSwingSpan > 1.0, `${c.label} side=${c.side}: expected frantic flailing arm swing span > 1.0 rad, got ${maxArmSwingSpan.toFixed(2)}`);
      assert.ok(avgLeanDot > 0.08, `${c.label} side=${c.side}: visual wobble lean must tip toward slip side (avgLeanDot=${avgLeanDot.toFixed(3)})`);
      assert.ok(bailDispDot > 0.12, `${c.label} side=${c.side}: bail MUST fall in the exact same direction as balance loss (bailDispDot=${bailDispDot.toFixed(3)})`);
    }
  }

  // 18. Walking off the end of a rail succeeds AND animates normally in ALL directions:
  //     forwards, backwards, right, left, towards camera (+Z), and away from camera (-Z)!
  {
    const endCases = [
      { label: 'fwd away from cam (-Z)', rail: flatRail, facing: [0, -1], walkDir: [0, -1] },
      { label: 'back toward cam (+Z)', rail: flatRail, facing: [0, -1], walkDir: [0, 1] },
      { label: 'fwd toward cam (+Z)', rail: flatRail, facing: [0, 1], walkDir: [0, 1] },
      { label: 'back away from cam (-Z)', rail: flatRail, facing: [0, 1], walkDir: [0, -1] },
      { label: 'fwd right (+X)', rail: crossRail, facing: [1, 0], walkDir: [1, 0] },
      { label: 'back left (-X)', rail: crossRail, facing: [1, 0], walkDir: [-1, 0] },
      { label: 'fwd left (-X)', rail: crossRail, facing: [-1, 0], walkDir: [-1, 0] },
      { label: 'back right (+X)', rail: crossRail, facing: [-1, 0], walkDir: [1, 0] },
    ];
    for (const ec of endCases) {
      const p0 = ec.rail.pointAt(0.5);
      const p1 = ec.rail.pointAt(ec.rail.totalLength - 0.5);
      // Pick the endpoint lying in walkDir
      const dot0 = p0.x * ec.walkDir[0] + p0.z * ec.walkDir[1];
      const dot1 = p1.x * ec.walkDir[0] + p1.z * ec.walkDir[1];
      const startPt = dot0 > dot1 ? p0 : p1;
      p.respawn(l, true, false, {
        position: new THREE.Vector3(startPt.x, 0.08, startPt.z + 4),
        heading: new THREE.Vector3(ec.facing[0], 0, ec.facing[1]),
      });
      for (let i = 0; i < 6; i++) tick({});
      p.visualYaw = Math.atan2(ec.facing[0], ec.facing[1]) - Math.PI;
      dropOnto(startPt.x, startPt.y + RAIL_TIGHTROPE.tubeRadius, startPt.z);
      assert.equal(p.tightropeWalking, true, `${ec.label}: failed tightrope entry near end`);
      const walkInp = toward(ec.walkDir[0], ec.walkDir[1]);
      let offFrame = -1;
      let offPos = null;
      for (let f = 0; f < 55; f++) {
        tick(walkInp);
        if (!p.tightropeWalking) {
          offFrame = f;
          offPos = p.pos.clone();
          break;
        }
      }
      assert.ok(offFrame >= 0, `${ec.label}: never walked off the end of the rail`);
      assert.equal(p.isBailing, false, `${ec.label}: walking off rail end must not bail`);
      assert.equal(p.state, 'air', `${ec.label}: walking off rail end should enter normal air state`);
      assert.equal(p.animationClipHint, 'player.fall', `${ec.label}: expected normal fall clip on step-off, got ${p.animationClipHint}`);
      // Keep holding walkDir for 25 frames: must keep progressing cleanly in walkDir (no snag/reversal) and land on floor!
      let landed = false;
      for (let f = 0; f < 45; f++) {
        tick(walkInp);
        assert.equal(p.tightropeWalking, false, `${ec.label}: must not re-catch rail tip after stepping off`);
        assert.equal(p.isBailing, false, `${ec.label}: must not bail after stepping off rail end`);
        if (p.grounded && p.state === 'ride') { landed = true; break; }
      }
      assert.equal(landed, true, `${ec.label}: expected clean floor landing after walking off rail end`);
      const prog = (p.pos.x - offPos.x) * ec.walkDir[0] + (p.pos.z - offPos.z) * ec.walkDir[1];
      assert.ok(prog > 0.35, `${ec.label}: expected continued normal movement in walkDir after step-off, got prog=${prog.toFixed(2)}`);
      // One more run step on floor confirms normal run animation
      for (let f = 0; f < 10; f++) tick(walkInp);
      assert.equal(p.animationClipHint, 'player.run', `${ec.label}: expected normal player.run after landing, got ${p.animationClipHint}`);
    }
  }

  // Deliberately jumping back onto a shin-high bar still hits the rail, then
  // clears its full walking radius before the collision filter switches off.
  const low = l.rails.find(r => r.bar && Math.abs(r.pointAt(r.totalLength / 2).x + 12) < 0.1);
  const reentry = runNutshotScenario({ rail: low });
  assert.ok(reentry.sawArticulatedRail && reentry.recovered && reentry.peakVy <= 0.75);
  assert.ok(low.closestXZ(reentry.endPos).distXZ >= p.hitboxHalf.x + CONST.railBlockRadius);
  tick();
  assert.ok(p.pos.distanceTo(reentry.endPos) < 0.08, 'walk collision popped the rider sideways after a low re-landing');

  // Backing off at a fraction of walking speed must not turn into a running launch.
  placeOnFloor(0, 14);
  dropOnto(0, flatTopY, flatRail.totalLength / 2 - 0.1);
  assert.ok(p.tightropeWalking);
  for (let i = 0; i < 50 && p.tightropeWalking; i++) tick({ moveY: -0.16, moveAnalog: true });
  assert.ok(!p.tightropeWalking && !p.isBailing && p.state === 'air');
  assert.ok(p.walkVelocity.z > 0 && p.walkVelocity.z < 0.5, 'slow backstep gained speed at the rail tip');

  console.log('PASS rail tightrope fixture: low bails, planted slow steps and reversals, flat/sloped/curved/moving rails, solo+bridge ropes, flail+same-dir bails (8/8), all-dir end walk-offs (8/8), nutshots, slams & determinism');

  // 19. Real SidePlatformLab & Sky Bridge checks (reusing the same Vite SSR server):
  //     - SidePlatformLab moving ferry rail: walks East & West, walks off ends cleanly, and losing balance
  //       over the pit falls cleanly past the invisible single-plane Z walls and dies (ZERO soft-lock!).
  //     - SidePlatformLab sole ropes & rope bridge hand ropes + Sky Bridge side hand ropes trigger tightrope!
  const { findLevel } = await server.ssrLoadModule('/src/level.ts');
  {
    const sideScene = new THREE.Scene();
    const sideLevel = new Level(sideScene, findLevel('side-platform-lab'));
    sideScene.updateMatrixWorld(true);
    const sp = new Player(sideScene);
    sp.competitionMode = false;
    sp.endlessDeaths = true;
    sp.rawInput = makeInput();
    sp.respawn(sideLevel, true);
    const sTick = (input = {}) => {
      sp.camDir.set(0, 0, -1);
      sp.step(dt, makeInput(input), sideLevel);
      sideLevel.update(dt);
      sp.commitRenderStep(sideLevel);
    };
    const dropOn = (x, topY, z) => {
      sp.pos.set(x, topY + 0.55, z);
      sp.prevPos.copy(sp.pos);
      sp.state = 'air';
      sp.grounded = false;
      sp.freeSkate = false;
      sp.airFromSkate = false;
      sp.airGrav = 'foot';
      sp.airRose = true;
      sp.vVel = -1.8;
      sp.speed = 0;
      sp.walkVelocity.set(0, 0, 0);
      sp.resetRenderInterpolation();
      for (let f = 0; f < 45; f++) {
        sTick({});
        if (sp.tightropeWalking || sp.isBailing || (sp.grounded && sp.state === 'ride')) break;
      }
    };

    try {
      assert.ok(sideLevel.movingRails.length >= 1, 'expected moving ferrying rail in SidePlatformLab');
      const ferryRail = sideLevel.movingRails[0].rail;
      const soleRopes = sideLevel.ropes.filter((r) => Math.abs(r.rest[0].z) < 0.2);
      const bridgeHandRopes = sideLevel.ropes.filter((r) => Math.abs(r.rest[0].z) > 1.5);
      assert.ok(soleRopes.length >= 2, `expected >=2 sole ropes in SidePlatformLab, got ${soleRopes.length}`);
      assert.ok(bridgeHandRopes.length >= 2, `expected >=2 bridge side hand ropes in SidePlatformLab, got ${bridgeHandRopes.length}`);

      // 19a. Ferrying moving rail: enters tightrope, walks East (+X) and West (-X), walks off both ends, and dies cleanly over pit!
      {
        const mid = ferryRail.pointAt(ferryRail.totalLength * 0.5).clone();
        sp.respawn(sideLevel, true, false, { position: new THREE.Vector3(mid.x - 10, mid.y, 0), heading: new THREE.Vector3(1, 0, 0) });
        for (let i = 0; i < 6; i++) sTick({});
        const liveMid = ferryRail.pointAt(ferryRail.totalLength * 0.5).clone();
        dropOn(liveMid.x, liveMid.y + RAIL_TIGHTROPE.tubeRadius, liveMid.z);
        assert.equal(sp.tightropeWalking, true, 'SidePlatformLab moving rail must enter tightrope');

        const t0 = sp.tightropeT;
        const xStartRel = sp.pos.x - ferryRail.pointAt(0).x;
        for (let f = 0; f < 24 && sp.tightropeWalking; f++) sTick({ moveX: 1 });
        assert.ok(sp.tightropeWalking, 'should stay tightrope-walking on moving rail while walking East');
        const xAfterEastRel = sp.pos.x - ferryRail.pointAt(0).x;
        assert.ok(xAfterEastRel > xStartRel + 0.65,
          `SidePlatformLab moving rail MUST walk East when holding Right: relX ${xStartRel.toFixed(2)} -> ${xAfterEastRel.toFixed(2)} (t: ${t0.toFixed(2)} -> ${sp.tightropeT.toFixed(2)})`);

        for (let f = 0; f < 24 && sp.tightropeWalking; f++) sTick({ moveX: -1 });
        const xAfterWestRel = sp.pos.x - ferryRail.pointAt(0).x;
        assert.ok(xAfterWestRel < xAfterEastRel - 0.5,
          `SidePlatformLab moving rail MUST walk West when holding Left: relX ${xAfterEastRel.toFixed(2)} -> ${xAfterWestRel.toFixed(2)}`);

        for (const [dirLabel, moveX, endFrac] of [['moving East end', 1, 0.94], ['moving West end', -1, 0.06]]) {
          const endStart = ferryRail.pointAt(ferryRail.totalLength * endFrac).clone();
          sp.respawn(sideLevel, true, false, { position: new THREE.Vector3(endStart.x - 10, endStart.y, 0), heading: new THREE.Vector3(1, 0, 0) });
          for (let i = 0; i < 4; i++) sTick({});
          const livePt = ferryRail.pointAt(ferryRail.totalLength * endFrac).clone();
          dropOn(livePt.x, livePt.y + RAIL_TIGHTROPE.tubeRadius, livePt.z);
          assert.equal(sp.tightropeWalking, true, `${dirLabel}: failed tightrope entry`);
          let stepped = false;
          for (let f = 0; f < 55; f++) {
            sTick({ moveX });
            if (!sp.tightropeWalking) { stepped = true; break; }
          }
          assert.equal(stepped, true, `${dirLabel}: failed to walk off moving rail end`);
          assert.equal(sp.isBailing, false, `${dirLabel}: walking off moving rail end must not bail`);
          assert.equal(sp.state, 'air', `${dirLabel}: walking off moving rail end must enter normal air`);
          assert.equal(sp.animationClipHint, 'player.fall', `${dirLabel}: expected player.fall clip after walk-off, got ${sp.animationClipHint}`);
          for (let f = 0; f < 10; f++) {
            sTick({ moveX });
            assert.equal(sp.tightropeWalking, false, `${dirLabel}: must not re-snag moving rail end`);
          }
        }

        const mid2 = ferryRail.pointAt(ferryRail.totalLength * 0.5).clone();
        sp.respawn(sideLevel, true, false, { position: new THREE.Vector3(mid2.x - 10, mid2.y, 0), heading: new THREE.Vector3(1, 0, 0) });
        for (let i = 0; i < 6; i++) sTick({});
        const liveMid2 = ferryRail.pointAt(ferryRail.totalLength * 0.5).clone();
        dropOn(liveMid2.x, liveMid2.y + RAIL_TIGHTROPE.tubeRadius, liveMid2.z);
        assert.equal(sp.tightropeWalking, true);
        sp.tightropeDuration = 0.2;
        sp.tightropeAge = 0.15;
        let sawBail = false, sawDead = false;
        for (let f = 0; f < 240; f++) {
          sTick({});
          if (sp.isBailing && sp.railBailType === 'slip') sawBail = true;
          if (sp.state === 'dead') { sawDead = true; break; }
        }
        assert.equal(sawBail, true, 'SidePlatformLab moving rail must trigger slip bail when balance runs out');
        assert.equal(sawDead, true, `SidePlatformLab moving rail slip over pit must fall cleanly and die (no soft-lock!), final pos=${sp.pos.toArray().map((n) => +n.toFixed(2))}`);
      }

      // 19b. SidePlatformLab sole rope over solid trench: enters tightrope, slips, and recovers inside Z playable plane!
      {
        const trenchRope = soleRopes[0].rail;
        const mid = trenchRope.pointAt(trenchRope.totalLength * 0.5).clone();
        sp.respawn(sideLevel, true, false, { position: new THREE.Vector3(mid.x - 10, mid.y, 0), heading: new THREE.Vector3(1, 0, 0) });
        for (let i = 0; i < 6; i++) sTick({});
        dropOn(mid.x, mid.y + RAIL_TIGHTROPE.ropeRadius, mid.z);
        assert.equal(sp.tightropeWalking, true, 'SidePlatformLab trench sole rope must enter tightrope');
        sp.tightropeDuration = 0.2;
        sp.tightropeAge = 0.15;
        let recovered = false;
        for (let f = 0; f < 300; f++) {
          sTick({});
          if (!sp.tightropeWalking && !sp.isBailing && sp.grounded && sp.state === 'ride') { recovered = true; break; }
        }
        assert.equal(recovered, true, 'SidePlatformLab trench sole rope slip should land and recover cleanly');
        assert.ok(Math.abs(sp.pos.z) < 0.52, `recovered position after side-scroll rope slip must stay inside playable Z plane, got z=${sp.pos.z.toFixed(2)}`);
      }

      // 19c. SidePlatformLab long sole rope over pit: enters tightrope and dies cleanly on balance loss!
      {
        const pitRope = soleRopes[1].rail;
        const mid = pitRope.pointAt(pitRope.totalLength * 0.5).clone();
        sp.respawn(sideLevel, true, false, { position: new THREE.Vector3(mid.x - 12, mid.y, 0), heading: new THREE.Vector3(1, 0, 0) });
        for (let i = 0; i < 6; i++) sTick({});
        dropOn(mid.x, mid.y + RAIL_TIGHTROPE.ropeRadius, mid.z);
        assert.equal(sp.tightropeWalking, true, 'SidePlatformLab long pit sole rope must enter tightrope');
        sp.tightropeDuration = 0.2;
        sp.tightropeAge = 0.15;
        let sawDead = false;
        for (let f = 0; f < 240; f++) {
          sTick({});
          if (sp.state === 'dead') { sawDead = true; break; }
        }
        assert.equal(sawDead, true, 'SidePlatformLab long pit sole rope slip must fall cleanly into pit and die');
      }

      // 19d. SidePlatformLab rope bridge hand ropes AND lower bearer ropes are bound!
      {
        const handRope = bridgeHandRopes[0].rail;
        const mid = handRope.pointAt(handRope.totalLength * 0.5).clone();
        assert.equal(sp.isTightropeRail(handRope, sideLevel, mid, handRope.tangentAt(handRope.totalLength * 0.5)), true,
          'SidePlatformLab rope bridge hand rope must be eligible for tightrope');
        assert.equal(sideLevel.ropeBridges.bearerRopes.length, 4,
          `expected 4 rope bridge lower bearer ropes in SidePlatformLab, got ${sideLevel.ropeBridges.bearerRopes.length}`);
        for (const bearer of sideLevel.ropeBridges.bearerRopes) {
          assert.equal(sideLevel.isBearerRopeRail(bearer.rail), true);
          assert.equal(sideLevel.isRopeRail(bearer.rail), true);
          assert.equal(sideLevel.grindRails.includes(bearer.rail), true);
        }
      }
      console.log('PASS SidePlatformLab tightrope: moving ferry rail (walk E/W + end walk-offs + clean pit death), sole ropes (trench recovery + pit death), bridge hand & bearer ropes');
    } finally {
      sideLevel.dispose();
    }
  }

  // 20. Real Sky Bridge rope bridge side hand rope tightrope check!
  {
    const skyScene = new THREE.Scene();
    const skyLevel = new Level(skyScene, findLevel('sky'));
    skyScene.updateMatrixWorld(true);
    const kp = new Player(skyScene);
    kp.competitionMode = false;
    kp.endlessDeaths = true;
    kp.rawInput = makeInput();
    kp.respawn(skyLevel, true);
    const kTick = (input = {}) => {
      kp.camDir.set(0, 0, -1);
      kp.step(dt, makeInput(input), skyLevel);
      skyLevel.update(dt);
      kp.commitRenderStep(skyLevel);
    };
    try {
      assert.ok(skyLevel.ropes.length >= 2, 'expected rope bridge side ropes in Sky Bridge');
      const sideRope = skyLevel.ropes[0].rail;
      const mid = sideRope.pointAt(sideRope.totalLength * 0.5).clone();
      for (let i = 0; i < 6; i++) kTick({});
      kp.pos.set(mid.x, mid.y + RAIL_TIGHTROPE.ropeRadius + 0.55, mid.z);
      kp.prevPos.copy(kp.pos);
      kp.state = 'air';
      kp.grounded = false;
      kp.freeSkate = false;
      kp.airFromSkate = false;
      kp.airGrav = 'foot';
      kp.airRose = true;
      kp.vVel = -2.0;
      kp.walkVelocity.set(0, 0, 0);
      kp.resetRenderInterpolation();
      for (let f = 0; f < 45; f++) {
        kTick({});
        if (kp.tightropeWalking) break;
      }
      assert.equal(kp.tightropeWalking, true, 'Sky Bridge rope bridge side rope MUST trigger tightrope when landed on foot');
      assert.equal(kp.surfaceName, 'rope');

      // 20b. Real Sky Bridge rope bridge LOWER BEARER ROPES (the ropes boardwalks rest on!):
      assert.ok(skyLevel.ropeBridges.bearerRopes.length >= 16,
        `expected >=16 lower bearer ropes in Sky Bridge, got ${skyLevel.ropeBridges.bearerRopes.length}`);
      // Span 1 left bearer rope (x = -1.72, z = -2.35..-36.65; open gap at z = -10..-12.5, intact boards at z = -12.5..-17.5).
      const span1Bearer = skyLevel.ropeBridges.bearerRopes.find((b) => {
        const p0 = b.rest[0], p1 = b.rest[b.rest.length - 1];
        return Math.abs(p0.x + 1.72) < 0.05 && Math.max(p0.z, p1.z) > -5 && Math.min(p0.z, p1.z) < -34;
      });
      assert.ok(span1Bearer, 'expected Span 1 left lower bearer rope at x=-1.72');
      assert.equal(skyLevel.isBearerRopeRail(span1Bearer.rail), true);
      assert.equal(skyLevel.isRopeRail(span1Bearer.rail), true);
      assert.equal(skyLevel.grindRails.includes(span1Bearer.rail), true);

      // (i) Covered by intact plank at z = -15: landing on foot lands on the plank (NOT tightrope),
      //     and pressing Grind does NOT steal onto the buried bearer rope beneath the plank.
      skyLevel.reset();
      kp.respawn(skyLevel, true, false);
      for (let i = 0; i < 6; i++) kTick({});
      kp.pos.set(-1.72, 0.45, -15);
      kp.prevPos.copy(kp.pos);
      kp.state = 'air'; kp.grounded = false; kp.freeSkate = false; kp.airFromSkate = false; kp.airGrav = 'foot'; kp.airRose = true; kp.vVel = -1.8;
      kp.walkVelocity.set(0, 0, 0); kp.speed = 0; kp.resetRenderInterpolation();
      for (let f = 0; f < 30; f++) { kTick({}); if (kp.grounded) break; }
      assert.equal(kp.grounded, true, 'should land normally on intact Sky Bridge plank above bearer rope');
      assert.equal(kp.tightropeWalking, false, 'intact plank above bearer rope must NOT trigger tightrope');
      kTick({ grindPressed: true, grindHeld: true });
      assert.notEqual(kp.grindRail, span1Bearer.rail, 'pressing Grind on intact plank must NOT snap down onto buried bearer rope');

      // (ii) Open gap at z = -11.2: landing on foot enters tightrope on the bearer rope, sags the bridge,
      //      and walking forward into the intact plank at z = -12.5 smoothly steps UP onto the plank!
      skyLevel.reset();
      kp.respawn(skyLevel, true, false);
      for (let i = 0; i < 6; i++) kTick({});
      const restGapY = span1Bearer.rail.closest(new THREE.Vector3(-1.72, -0.3, -11.2)).point.y;
      kp.pos.set(-1.72, restGapY + span1Bearer.radius + 0.55, -11.2);
      kp.prevPos.copy(kp.pos);
      kp.state = 'air'; kp.grounded = false; kp.freeSkate = false; kp.airFromSkate = false; kp.airGrav = 'foot'; kp.airRose = true; kp.vVel = -2.0;
      kp.walkVelocity.set(0, 0, 0); kp.speed = 0; kp.resetRenderInterpolation();
      for (let f = 0; f < 45; f++) {
        kTick({});
        if (kp.tightropeWalking) break;
      }
      assert.equal(kp.tightropeWalking, true, 'open gap bearer rope MUST trigger tightrope on foot');
      assert.equal(kp.tightropeRail, span1Bearer.rail, 'should tightrope on Span 1 bearer rope');
      assert.equal(kp.surfaceName, 'rope');
      let minSagGapY = restGapY;
      let steppedOntoPlank = false;
      for (let f = 0; f < 80; f++) {
        kTick({ moveY: 1 });
        minSagGapY = Math.min(minSagGapY, span1Bearer.rail.closest(new THREE.Vector3(-1.72, -0.3, -11.2)).point.y);
        if (!kp.tightropeWalking && kp.grounded && kp.state === 'ride' && kp.pos.z <= -12.3 && !kp.isBailing) {
          steppedOntoPlank = true;
          break;
        }
      }
      assert.ok(minSagGapY < restGapY - 0.02, `bearer rope should sag under tightrope footsteps (rest=${restGapY.toFixed(3)}, min=${minSagGapY.toFixed(3)})`);
      assert.equal(steppedOntoPlank, true, `walking along bearer rope into intact plank should smoothly step up onto plank, got state=${kp.state} grounded=${kp.grounded} pos=${kp.pos.toArray().map((n) => +n.toFixed(2))}`);

      // (iii) Open gap at z = -10.8: pressing/holding Grind catches and grinds the bearer rope, sags the bridge,
      //       and cleanly pops up onto the intact plank at z = -12.5 instead of clipping through it!
      skyLevel.reset();
      kp.respawn(skyLevel, true, false);
      for (let i = 0; i < 6; i++) kTick({});
      const restGrindY = span1Bearer.rail.closest(new THREE.Vector3(-1.72, -0.3, -10.6)).point.y;
      kp.pos.set(-1.72, restGrindY + 0.45, -10.6);
      kp.prevPos.copy(kp.pos);
      kp.axisF.set(0, 0, -1); kp.axisL.set(1, 0, 0);
      kp.state = 'air'; kp.grounded = false; kp.freeSkate = true; kp.airFromSkate = true; kp.airGrav = 'board'; kp.airRose = true;
      kp.speed = 6.5; kp.vVel = -1.6; kp.walkVelocity.set(0, 0, -6.5); kp.resetRenderInterpolation();
      let groundBearer = false, poppedOntoPlank = false, minGrindY = restGrindY;
      for (let f = 0; f < 80; f++) {
        kTick({ moveY: 1, grindPressed: f === 1, grindHeld: !groundBearer || f < 6 });
        if (kp.state === 'grind' && kp.grindRail === span1Bearer.rail) {
          groundBearer = true;
          minGrindY = Math.min(minGrindY, span1Bearer.rail.closest(kp.pos).point.y);
        } else if (groundBearer && !kp.isBailing && kp.pos.z <= -12.2) {
          const ropeYHere = span1Bearer.rail.closest(kp.pos).point.y;
          if (kp.pos.y > ropeYHere + span1Bearer.radius) {
            poppedOntoPlank = true;
            break;
          }
        }
      }
      assert.equal(groundBearer, true, 'open gap bearer rope MUST allow grinding');
      assert.ok(minGrindY < restGrindY - 0.01, `bearer rope should sag while grinding (rest=${restGrindY.toFixed(3)}, min=${minGrindY.toFixed(3)})`);
      assert.equal(poppedOntoPlank, true, `grinding bearer rope into intact plank should cleanly pop up onto the plank (state=${kp.state} bail=${kp.isBailing} pos=${kp.pos.toArray().map((n) => +n.toFixed(2))})`);

      // (iv) Rotten crumble span (Span 2, z = -49.5, x = -1.72): when the rotten boards collapse beneath
      //      BoneMan's feet, he drops 18 cm straight onto the exposed bearer rope in tightrope mode!
      //      And grinding a bearer rope never snaps it after 3 s.
      const span2Bearer = skyLevel.ropeBridges.bearerRopes.find((b) => {
        const p0 = b.rest[0], p1 = b.rest[b.rest.length - 1];
        return Math.abs(p0.x + 1.72) < 0.05 && Math.max(p0.z, p1.z) > -46 && Math.min(p0.z, p1.z) < -62;
      });
      assert.ok(span2Bearer, 'expected Span 2 left lower bearer rope at x=-1.72');
      skyLevel.reset();
      kp.respawn(skyLevel, true, false);
      for (let i = 0; i < 6; i++) kTick({});
      kp.pos.set(-1.72, 0.08, -49.5);
      kp.prevPos.copy(kp.pos);
      kp.state = 'ride'; kp.grounded = true; kp.freeSkate = false; kp.vVel = 0; kp.speed = 0; kp.walkVelocity.set(0, 0, 0);
      kp.resetRenderInterpolation();
      let caughtAfterCrumble = false;
      for (let f = 0; f < 140; f++) {
        kTick({});
        if (kp.tightropeWalking && kp.tightropeRail === span2Bearer.rail) {
          caughtAfterCrumble = true;
          break;
        }
      }
      assert.equal(caughtAfterCrumble, true, 'standing at x=-1.72 when rotten bridge boards crumble must catch the exposed lower bearer rope in tightrope mode');
      assert.equal(span2Bearer.rail.grindable, true, 'bearer rope remains grindable after rotten boards fall');

      // Verify grinding the exposed Span 2 bearer rope works across the fallen rotten section & never breaks!
      kp.pos.set(-1.72, span2Bearer.rail.closest(new THREE.Vector3(-1.72, -0.3, -47.0)).point.y + 0.3, -47.0);
      kp.prevPos.copy(kp.pos);
      kp.axisF.set(0, 0, -1); kp.axisL.set(1, 0, 0);
      kp.tightropeRail = null; kp.state = 'air'; kp.grounded = false; kp.freeSkate = true; kp.airFromSkate = true;
      kp.speed = 4.5; kp.vVel = -1.2; kp.walkVelocity.set(0, 0, -4.5); kp.resetRenderInterpolation();
      let span2GrindTicks = 0;
      for (let f = 0; f < 100; f++) {
        kTick({ moveX: Math.max(-1, Math.min(1, -kp.balance * 8 - kp.balanceVel * 0.8)), grindPressed: f === 1, grindHeld: true });
        if (kp.state === 'grind' && kp.grindRail === span2Bearer.rail) span2GrindTicks++;
      }
      assert.ok(span2GrindTicks >= 20, `expected sustained grind on exposed Span 2 bearer rope, got ${span2GrindTicks} ticks`);
      assert.equal(span2Bearer.rail.grindable, true, 'structural bearer rope must never snap while grinding');

      // 20c. Rope balance-loss fall physics: steep downward drop (NOT flung horizontally!),
      //      zero upward rope-recoil ping, and natural mix of tight side-slips, nutshots,
      //      and tummy-shots — ALL falling cleanly toward tightropeSlipSide!
      {
        const seenVariants = new Set();
        let sawNutshotStraddle = false;
        let sawTummyContact = false;
        const ropeTargets = [
          { label: 'Sky hand rope', rail: sideRope, radius: RAIL_TIGHTROPE.ropeRadius, z: -11.2 },
          { label: 'Sky bearer rope', rail: span1Bearer.rail, radius: span1Bearer.radius, z: -11.2 },
        ];
        for (const target of ropeTargets) {
          for (let trial = 0; trial < 9; trial++) {
            skyLevel.reset();
            kp.respawn(skyLevel, true, false);
            for (let k = 0; k < trial * 3 + (target.label.includes('bearer') ? 2 : 0); k++) kp.simRand();
            for (let i = 0; i < 6; i++) kTick({});
            const approx = target.rail.closest(new THREE.Vector3(target.rail.pointAt(target.rail.totalLength * 0.5).x, 0, target.z)).point;
            kp.pos.set(approx.x, approx.y + target.radius + 0.45, target.z);
            kp.prevPos.copy(kp.pos);
            kp.state = 'air'; kp.grounded = false; kp.freeSkate = false; kp.airFromSkate = false;
            kp.airGrav = 'foot'; kp.airRose = true; kp.vVel = -1.8; kp.speed = 0; kp.walkVelocity.set(0, 0, 0);
            kp.resetRenderInterpolation();
            for (let f = 0; f < 40; f++) {
              kTick({});
              if (kp.tightropeWalking) break;
            }
            assert.equal(kp.tightropeWalking, true, `${target.label} trial ${trial}: expected tightrope entry`);
            const slipSide = -1; // outward into chasm so free-fall trajectory is unobstructed
            kp.tightropeSlipSide = slipSide;
            kp.tightropeDuration = 0.25;
            const perpX = -kp.axisF.z * slipSide;
            const perpZ = kp.axisF.x * slipSide;
            let startPos = null, variant = 'none', peakVy = -Infinity, disp12 = 0, contactFrames = 0;
            let bailF = 0;
            for (let f = 0; f < 160; f++) {
              kTick({});
              if (!startPos && kp.isBailing) {
                startPos = kp.pos.clone();
                variant = kp.railSlipVariant;
                seenVariants.add(variant);
                if (variant === 'nutshot' && kp.articulated?.active) {
                  const pts = kp.articulated.body.points;
                  const rs = target.rail.closestXZ(new THREE.Vector3(pts[0], pts[1], pts[2]));
                  const kl = (pts[27] - rs.point.x) * perpX + (pts[29] - rs.point.z) * perpZ;
                  const kr = (pts[36] - rs.point.x) * perpX + (pts[38] - rs.point.z) * perpZ;
                  if (kl * kr < 0) sawNutshotStraddle = true;
                }
              }
              if (startPos) {
                bailF++;
                peakVy = Math.max(peakVy, kp.vVel);
                if (kp.articulated?.body.perchedOnRail) contactFrames++;
                if (bailF === 12) disp12 = (kp.pos.x - startPos.x) * perpX + (kp.pos.z - startPos.z) * perpZ;
                if (bailF >= 60 || kp.grounded || kp.state === 'dead') break;
              }
            }
            assert.ok(startPos, `${target.label} trial ${trial}: expected balance-loss bail`);
            assert.ok(variant === 'side' || variant === 'nutshot' || variant === 'tummy',
              `${target.label} trial ${trial}: unexpected railSlipVariant=${variant}`);
            if (variant === 'tummy' && contactFrames >= 4) sawTummyContact = true;
            assert.ok(peakVy <= 0.35,
              `${target.label} trial ${trial} (${variant}): rope slip must not bounce or get pinged upward (peakVy=${peakVy.toFixed(2)})`);
            assert.ok(disp12 > 0.11,
              `${target.label} trial ${trial} (${variant}): must fall toward tightropeSlipSide (disp12=${disp12.toFixed(3)})`);
            const dXZ = Math.hypot(kp.pos.x - startPos.x, kp.pos.z - startPos.z);
            const dropY = startPos.y - kp.pos.y;
            assert.ok(dropY > 2.8,
              `${target.label} trial ${trial} (${variant}): expected brisk downward drop over 1 s, got dropY=${dropY.toFixed(2)}`);
            assert.ok(dXZ < 1.15 && dropY > dXZ * 3.0,
              `${target.label} trial ${trial} (${variant}): rope fall must drop steeply down without horizontal fling (dXZ=${dXZ.toFixed(2)}, dropY=${dropY.toFixed(2)})`);
          }
        }
        assert.ok(seenVariants.has('side') && seenVariants.has('nutshot') && seenVariants.has('tummy'),
          `expected all 3 rope slip variants (side, nutshot, tummy), saw [${[...seenVariants].join(', ')}]`);
        assert.equal(sawNutshotStraddle, true, 'balance-loss rope nutshot must physically straddle the rope');
        assert.equal(sawTummyContact, true, 'balance-loss rope tummy-shot must physically catch belly on the rope');
      }

      console.log('PASS Sky Bridge rope bridge side ropes & lower bearer ropes (tightrope, grind, sag, plank step-up/pop-up, crumble-drop catch, steep rope-slip/nutshot/tummy falls)');
    } finally {
      skyLevel.dispose();
    }
  }
}, { levelEntry: { id: 'rail-tightrope-fixture', name: 'Skinny rail tightrope fixture', data: fixture } });

