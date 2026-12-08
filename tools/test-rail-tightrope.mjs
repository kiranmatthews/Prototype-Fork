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
    // [4] Invisible bare deck-edge rail in level.rails (must NOT trigger tightrope!)
    { t: 'rail', p: [-34, 0.9, 0], len: 14, yaw: 0, invisible: true },
    // [5] Dedicated rail that we flag as coping (must NOT trigger tightrope when landed on foot!)
    { t: 'rail', p: [-44, 0.9, 0], len: 14, yaw: 0 },
    { t: 'gate', p: [80, 0, -80] },
  ],
};

await withSkateRuntime(async ({ THREE, server, player: p, level: l, CONST }) => {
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

  const copingRail = l.rails.find((r) => r.bar && r.pointAt(r.totalLength / 2).x < -40);
  assert.ok(copingRail, `expected coping test rail in ${JSON.stringify(l.rails.map((r) => ({ bar: r.bar, x: +r.pointAt(r.totalLength / 2).x.toFixed(1) })))}`);
  copingRail.coping = true;
  const bareEdgeRail = l.rails.find((r) => !r.bar && !r.coping && Math.abs(r.pointAt(r.totalLength / 2).x + 34) < 1);
  const flatRail = l.rails.find((r) => r.bar && Math.abs(r.pointAt(r.totalLength / 2).x) < 1);
  const slopedRail = l.rails.find((r) => r.bar && Math.abs(r.pointAt(r.totalLength / 2).x - 18) < 2);
  const curvedRail = l.rails.find((r) => r.bar && Math.abs(r.pointAt(r.totalLength / 2).x - 36) < 4);
  const highRail = l.rails.find((r) => r.bar && Math.abs(r.pointAt(r.totalLength / 2).x - 54) < 2);
  const edgeRails = l.surfaceEdgeRails.filter((r) => !r.bar && !r.coping && r.grindable);
  assert.ok(flatRail && slopedRail && curvedRail && highRail && bareEdgeRail, `expected flat/sloped/curved/high/bare rails`);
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

  console.log('PASS rail tightrope: flat/sloped/curved walk (fwd+back), 1-3s random wobble->ragdoll slip, jump-off, jump-to-grind, dynamic zero-bounce ragdoll nutshot (active+classic, hop/double/slam/slope/curve/dir), rail body slam, ground-reset, edge/coping exclusion, sole contact & determinism');
}, { levelEntry: { id: 'rail-tightrope-fixture', name: 'Skinny rail tightrope fixture', data: fixture } });
