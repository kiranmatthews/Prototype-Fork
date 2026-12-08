// Skinny rail tightrope walking & hilarious re-land rail wreck verification:
// tests flat/sloped/curved raised rails, exclusion of platform edges and coping,
// random 1-3 s balance timer -> wobble -> slip wipeout, forward & backward walk,
// jump-off before falling (steady & losing balance), jump-to-grind recovery,
// jump-and-reland-on-foot straddle-crunch catapult bail (active & classic modes),
// ground-reset fresh tightrope, end-of-rail step-off, replay determinism, and
// animation / sole-planting / independent elasticity contracts.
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
    // [1] Sloped raised dedicated skinny rail rising along -Z (y = 0.9 -> 2.1)
    { t: 'rail', p: [18, 0.9, 0], pts: [[0, 10, 0, 0], [0, 0, 0, 0.6], [0, -10, 0, 1.2]] },
    // [2] Curved raised dedicated skinny rail
    { t: 'rail', p: [36, 0.9, 0], pts: [[0, 10, 0, 0], [1.5, 2, 3, 0], [0.5, -6, 3, 0], [-2, -12, 0, 0]] },
    // [3] Grindable platform edge (must NOT trigger tightrope when landed on foot!)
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
  const curvedRail = l.rails.find((r) => r.bar && r.pointAt(r.totalLength / 2).x > 30);
  const edgeRails = l.surfaceEdgeRails.filter((r) => !r.bar && !r.coping && r.grindable);
  assert.ok(flatRail && slopedRail && curvedRail && bareEdgeRail, `expected flat/sloped/curved/bare rails`);
  assert.ok(edgeRails.length > 0, 'expected grindable platform edge rails');

  const placeOnFloor = (x, z, y = 0.08, seedReset = true) => {
    p.respawn(l, seedReset, false, { position: new THREE.Vector3(x, y, z), heading: new THREE.Vector3(0, 0, -1) });
    for (let i = 0; i < 15; i++) tick({});
    assert.ok(p.grounded && p.state === 'ride', `not grounded at [${x},${y},${z}]`);
  };

  /** Place BoneMan in a natural on-foot descent just above a point and step until landed/settled. */
  const dropOnto = (x, topY, z, inputFn = () => ({}), maxFrames = 45) => {
    p.pos.set(x, topY + 0.55, z);
    p.prevPos.copy(p.pos);
    p.state = 'air';
    p.grounded = false;
    p.freeSkate = false;
    p.airFromSkate = false;
    p.airGrav = 'foot';
    p.airRose = true;
    p.vVel = -1.5;
    p.speed = 0;
    p.walkVelocity.set(0, 0, 0);
    p.resetRenderInterpolation();
    let landedAt = -1;
    for (let i = 0; i < maxFrames; i++) {
      tick(inputFn(i));
      if (p.tightropeWalking || p.tightropeWreckActive || p.state === 'grind' || (p.grounded && p.state === 'ride')) {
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

  // 3. Random 1-3 s balance timer varies across runs, warns (losing balance), then slips off and wipes out!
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
    assert.equal(p.tightropeWreckActive, false, 'holding grind must never trigger rail wreck');
    assert.equal(p.isBailing, false, 'jumping into a grind must not bail');
    if (p.state === 'grind') { gotGrind = true; break; }
  }
  assert.equal(gotGrind, true, 'jumping off tightrope and catching Triangle must land in a grind');

  // 6. Jump off tightrope + try to land AGAIN on foot -> HILARIOUS RAIL WRECK straddle-crunch & ragdoll catapult!
  for (const bailMode of ['active', 'classic']) {
    p.bailPhysics = bailMode;
    placeOnFloor(0, 14, 0.08, true);
    dropOnto(midFlat.x, flatTopY, midFlat.z);
    for (let f = 0; f < 10; f++) tick({});
    tick({ jumpPressed: true, jumpHeld: true });
    for (let f = 0; f < 5; f++) tick({ jumpHeld: true });
    tick({ jumpReleased: true });
    assert.equal(p.state, 'air');
    let sawWreckBeat = false;
    let sawCatapult = false;
    let wreckLegSpread = 0;
    let launchVy = 0;
    let sawArticulatedRail = false;
    for (let f = 0; f < 120; f++) {
      tick({});
      if (p.tightropeWreckActive) {
        sawWreckBeat = true;
        const legL = p.animationRig.root.getObjectByName('hip-left');
        const legR = p.animationRig.root.getObjectByName('hip-right');
        if (legL && legR) wreckLegSpread = Math.max(wreckLegSpread, Math.abs(legL.rotation.z) + Math.abs(legR.rotation.z));
      } else if (sawWreckBeat && p.isBailing) {
        sawCatapult = true;
        launchVy = Math.max(launchVy, p.vVel);
        if (p.articulated?.rail === flatRail) sawArticulatedRail = true;
        break;
      }
    }
    assert.equal(sawWreckBeat, true, `[${bailMode}] re-landing on foot must trigger rail-wreck straddle beat`);
    assert.ok(wreckLegSpread > 1.1, `[${bailMode}] expected hilariously wide splayed legs on straddle crunch, got ${wreckLegSpread.toFixed(2)} rad`);
    assert.equal(sawCatapult, true, `[${bailMode}] rail-wreck straddle must catapult into ragdoll bail`);
    assert.ok(launchVy >= RAIL_TIGHTROPE.wreckLaunchUp - 0.5, `[${bailMode}] expected dramatic springboard catapult vy, got ${launchVy.toFixed(2)}`);
    if (bailMode === 'active') assert.equal(sawArticulatedRail, true, 'active ragdoll should keep physical rail contact reference');
  }
  p.bailPhysics = 'active';

  // 7. Double-jump / spin-glide mid-air after jumping off tightrope STILL triggers rail wreck on foot re-land!
  placeOnFloor(0, 14, 0.08, true);
  dropOnto(midFlat.x, flatTopY, midFlat.z);
  for (let f = 0; f < 8; f++) tick({});
  tick({ jumpPressed: true, jumpHeld: true });
  for (let f = 0; f < 4; f++) tick({ jumpHeld: true });
  tick({ jumpReleased: true });
  let sawWreckAfterSpin = false;
  for (let f = 0; f < 140; f++) {
    tick({ spinPressed: f === 12, spinHeld: f >= 12 && f < 22 });
    if (p.tightropeWreckActive) { sawWreckAfterSpin = true; break; }
  }
  assert.equal(sawWreckAfterSpin, true, 'using mid-air spin glide before re-landing on foot must still wreck you on the rail');

  // 8. Jump off tightrope -> touch real ground -> jump back onto rail -> starts a FRESH tightrope walk (no wreck!).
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

  // 9. Sloped and curved dedicated skinny rails also support tightrope walking cleanly.
  for (const [label, rail] of [['sloped', slopedRail], ['curved', curvedRail]]) {
    const mid = rail.pointAt(rail.totalLength * 0.5);
    placeOnFloor(mid.x, 14, 0.08, true);
    dropOnto(mid.x, mid.y + RAIL_TIGHTROPE.tubeRadius, mid.z);
    assert.equal(p.tightropeWalking, true, `${label} skinny rail should enter tightrope`);
    const startZ = p.pos.z;
    for (let f = 0; f < 30 && p.tightropeWalking; f++) tick(toward(0, -1));
    assert.ok(p.tightropeWalking && p.pos.z < startZ - 0.8, `${label} rail walk should progress smoothly along curve/slope`);
  }

  // 10. Walking off the open end of a rail steps cleanly off into air (no bail).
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

  // 11. Platform grindable edges and coping rails must NOT trigger tightrope when landed on foot!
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

  // 12. Replay determinism: identical seeded tightrope walk + wobble + slip-off launch are bit-exact.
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
  assert.deepEqual(runA, runB, `tightrope simulation must be deterministic across replays: ${JSON.stringify(runA)} vs ${JSON.stringify(runB)}`);

  console.log('PASS rail tightrope: flat/sloped/curved walk (fwd+back), 1-3s random wobble->wipeout, jump-off, jump-to-grind, hilarious re-land wreck (active+classic), ground-reset, edge/coping exclusion, sole contact & determinism');
}, { levelEntry: { id: 'rail-tightrope-fixture', name: 'Skinny rail tightrope fixture', data: fixture } });
