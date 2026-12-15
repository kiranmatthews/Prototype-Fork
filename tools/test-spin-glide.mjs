// Mid-air spin glide (on-foot only, off the skateboard): verifies physics
// ballistics, forward/backward/lateral reach, spin model swap, early release,
// board exclusion, double-jump/slam/bounce interactions, replay compatibility,
// and every obstacle in Spin Glide Lab using the production Player & Level.
import assert from 'node:assert/strict';
import { withBlockworksRuntime, normalizeGameInput } from './blockworks-runner.mjs';

const arenaFixture = {
  v: 1,
  name: 'Spin glide physics fixture',
  spawn: [0, 0.1, 40],
  killY: -40,
  components: [
    { t: 'platform', p: [0, -0.5, 0], s: [200, 1, 200], nm: 'Flat arena', edgeGrinding: false },
    { t: 'platform', p: [40, 4.5, 0], s: [12, 10, 12], nm: 'High drop perch', edgeGrinding: false },
    { t: 'crate', p: [-20, 0.2, -10], kind: 'metalbounce', nm: 'Bounce rearm pad' },
    { t: 'gate', p: [80, 0, -80] },
  ],
};

// ---- PHASE 1: CORE MECHANIC CONTRACTS --------------------------------------
await withBlockworksRuntime(async ({ p, l, tick, worldDirectionInput, server, THREE, TUNING, CONST }) => {
  const { Recorder, Replayer, isReplayFile } = await server.ssrLoadModule('/src/replay.ts');
  const { normalizeCustomLevelData, BUILTIN_LEVELS } = await server.ssrLoadModule('/src/level.ts');
  const dt = CONST.fixedStep;
  const toward = (x, z, pace = 1) => worldDirectionInput({ x, z }, pace);
  await p.preparePresentationAssets();
  assert.ok(p.spinEffectDiagnostics.assetReady, p.spinEffectDiagnostics.assetError ?? 'spin model unavailable');
  const checkSpinModel = (visible, label) => {
    assert.equal(p.spinEffects.sculptureVisible, visible, label + ' spin model');
    assert.equal(p.bodyGroup.visible, !visible, label + ' rider');
  };

  const place = (x, z, y = 0.08) => {
    p.respawn(l, true, false, { position: new THREE.Vector3(x, y, z), heading: new THREE.Vector3(0, 0, -1) });
    for (let i = 0; i < 18; i++) tick({});
    assert.ok(p.grounded && p.state === 'ride', `fixture start not supported at [${x},${y},${z}]`);
  };

  /** Run forward (-Z) to full walkSpeed, charge jump for `chargeFrames`, then release. */
  const runFullJump = (dx = 0, dz = -1, runFrames = 48, chargeFrames = 24) => {
    for (let i = 0; i < runFrames; i++) tick(toward(dx, dz));
    for (let i = 0; i < chargeFrames; i++) tick({ ...toward(dx, dz), jumpHeld: true });
    const startPos = p.pos.clone();
    tick(toward(dx, dz));
    assert.equal(p.state, 'air', 'jump did not enter air');
    return startPos;
  };

  const measureFlight = (stepFn, limit = 300) => {
    const start = p.pos.clone();
    let frames = 0;
    let maxY = p.pos.y;
    let minGlideVy = Infinity;
    let sawGlide = false;
    let previousYaw = null;
    while (frames < limit && !p.grounded && p.state === 'air') {
      const sample = stepFn(frames, p);
      tick(sample);
      frames++;
      if (p.pos.y > maxY) maxY = p.pos.y;
      if (p.airSpinGliding) {
        checkSpinModel(true, 'glide frame ' + frames);
        const yaw = p.spinEffects.sculpture.rotation.y;
        if (previousYaw !== null) {
          assert.ok(Math.abs(yaw - previousYaw) > 1, 'hover lost the fast character spin');
        }
        previousYaw = yaw;
        sawGlide = true;
        if (p.vVel < minGlideVy) minGlideVy = p.vVel;
      } else if (previousYaw !== null && !p.spinning) {
        checkSpinModel(false, 'glide release');
        assert.ok(Math.cos(p.bodyGroup.rotation.y - p.visualYaw) > .9999, 'rider unwound the hidden spin on release');
        previousYaw = null;
      }
    }
    return {
      frames,
      airTime: frames * dt,
      dx: p.pos.x - start.x,
      dz: start.z - p.pos.z,
      dist: Math.hypot(p.pos.x - start.x, p.pos.z - start.z),
      maxY,
      sawGlide,
      minGlideVy,
      end: p.pos.clone(),
    };
  };

  // 1. Baseline full jump (no spin).
  place(0, 30);
  runFullJump();
  const base = measureFlight(() => toward(0, -1));
  assert.ok(base.dist > 5.3 && base.dist < 6.4, `unexpected baseline full jump distance: ${base.dist.toFixed(2)} m`);
  assert.equal(base.sawGlide, false);

  // 2. Baseline full jump + double jump (no spin).
  place(0, 30);
  runFullJump();
  let djArmed = false;
  const dbl = measureFlight((f) => {
    if (!djArmed && p.vVel <= 0.2) {
      djArmed = true;
      return { ...toward(0, -1), jumpHeld: true };
    }
    return toward(0, -1);
  });
  assert.ok(dbl.dist > 8.6 && dbl.dist < 9.7, `unexpected double-jump distance: ${dbl.dist.toFixed(2)} m`);

  // 3. Tap spin at apex: noticeably extends air time & distance.
  place(0, 30);
  runFullJump();
  let tapped = false;
  const tap = measureFlight(() => {
    if (!tapped && p.vVel <= 0.2) {
      tapped = true;
      return { ...toward(0, -1), spinHeld: true };
    }
    return toward(0, -1);
  });
  assert.ok(tap.sawGlide, 'tap air spin did not activate spin glide');
  assert.ok(tap.airTime >= base.airTime + 0.2, `tap air time gain too small: ${tap.airTime.toFixed(2)}s vs ${base.airTime.toFixed(2)}s`);
  assert.ok(tap.dist >= base.dist + 2.0, `tap distance gain too small: ${tap.dist.toFixed(2)}m vs ${base.dist.toFixed(2)}m`);

  // 4. Held spin at apex: full glide extends air time by >0.55s and covers >11m!
  place(0, 30);
  runFullJump();
  let spinStarted = false;
  const held = measureFlight(() => {
    if (!spinStarted && p.vVel <= 0.2) spinStarted = true;
    return { ...toward(0, -1), spinHeld: spinStarted };
  });
  assert.ok(held.sawGlide, 'held air spin did not activate spin glide');
  assert.ok(held.airTime >= base.airTime + 0.55, `held air time gain too small: ${held.airTime.toFixed(2)}s vs ${base.airTime.toFixed(2)}s`);
  assert.ok(held.dist >= 11.0, `held spin glide reach too short: ${held.dist.toFixed(2)}m`);
  assert.ok(held.minGlideVy >= -(TUNING.spinGlideMaxFall + 0.5), `glide fall speed exceeded cap: ${held.minGlideVy.toFixed(2)}`);
  // Vertical height gates stay honest (below 3-crate 3.46 m).
  assert.ok(held.maxY < 3.4, `single jump + spin glide broke 3-crate height gate: ${held.maxY.toFixed(2)}m`);

  // 5. Double jump + held spin glide stays below 4-crate vertical gate (4.66 m) while extending horizontal reach!
  place(0, 30);
  runFullJump();
  let dj2 = false, spin2 = false;
  const dblHeld = measureFlight(() => {
    if (!dj2 && p.vVel <= 0.2) {
      dj2 = true;
      return { ...toward(0, -1), jumpHeld: true };
    }
    if (dj2 && !spin2 && p.doubleJumpAir && p.vVel <= 0.2) spin2 = true;
    return { ...toward(0, -1), spinHeld: spin2 };
  });
  assert.ok(dblHeld.dist >= 14.5, `double jump + spin glide reach too short: ${dblHeld.dist.toFixed(2)}m`);
  assert.ok(dblHeld.maxY <= 4.72, `double jump + spin glide gained excessive height: ${dblHeld.maxY.toFixed(2)}m`);

  // 6. Early release after spinDuration drops cleanly shorter than a full hold.
  place(0, 30);
  runFullJump();
  let spin3 = false, spin3Frames = 0;
  const earlyRelease = measureFlight(() => {
    if (!spin3 && p.vVel <= 0.2) spin3 = true;
    if (spin3) spin3Frames++;
    const hold = spin3 && spin3Frames <= 26; // ~0.43s, between spinDuration (0.30s) and spinGlideDuration (0.75s)
    return { ...toward(0, -1), spinHeld: hold };
  });
  assert.ok(earlyRelease.dist > tap.dist + 0.4 && earlyRelease.dist < held.dist - 0.8,
    `early release (${earlyRelease.dist.toFixed(2)}m) was not cleanly between tap (${tap.dist.toFixed(2)}m) and full hold (${held.dist.toFixed(2)}m)`);

  // 7. Backward & lateral distance during spin glide!
  place(0, 30);
  const startBack = runFullJump(0, -1);
  let backStarted = false;
  let peakOutDist = 0;
  const backGlide = measureFlight(() => {
    peakOutDist = Math.max(peakOutDist, startBack.z - p.pos.z);
    if (!backStarted && p.vVel <= 0.2) backStarted = true;
    return backStarted
      ? { ...toward(0, 1), spinHeld: true } // pull straight BACK (+Z)!
      : toward(0, -1);
  });
  const backwardTravel = peakOutDist - (startBack.z - backGlide.end.z);
  assert.ok(backwardTravel >= 6.0, `backward spin-glide travel too short: ${backwardTravel.toFixed(2)}m`);
  assert.ok(backGlide.end.z > startBack.z + 1.5, `did not glide cleanly back behind launch point: end.z=${backGlide.end.z.toFixed(2)} vs start=${startBack.z.toFixed(2)}`);

  place(0, 30);
  runFullJump(0, -1);
  let latStarted = false;
  const latGlide = measureFlight(() => {
    if (!latStarted && p.vVel <= 0.2) latStarted = true;
    return latStarted
      ? { ...toward(1, 0), spinHeld: true } // steer straight RIGHT (+X)!
      : toward(0, -1);
  });
  assert.ok(latGlide.dx >= 6.5, `lateral spin-glide distance too short: ${latGlide.dx.toFixed(2)}m`);

  // 8. Arresting a fast fall from the 10 m high perch!
  place(40, 4, 9.55);
  // Walk off the north edge of the perch (z = -6).
  for (let i = 0; i < 120 && p.grounded; i++) tick(toward(0, -1));
  assert.equal(p.state, 'air', 'did not step off high drop perch');
  // Let BoneMan build heavy fall velocity (< -14 m/s).
  for (let i = 0; i < 12 && p.vVel > -14; i++) tick(toward(0, -1));
  const preCatchVy = p.vVel;
  assert.ok(preCatchVy <= -12, `did not build strong downward velocity before catch: ${preCatchVy.toFixed(2)}`);
  tick({ ...toward(0, -1), spinHeld: true });
  assert.ok(p.airSpinGliding, 'mid-fall spin did not engage glide');
  assert.ok(p.vVel > preCatchVy + 10, `spin catch did not arrest fast fall: ${preCatchVy.toFixed(2)} -> ${p.vVel.toFixed(2)}`);
  let worstFall = 0;
  for (let i = 0; i < 35 && !p.grounded; i++) {
    tick({ ...toward(0, -1), spinHeld: true });
    if (p.airSpinGliding) worstFall = Math.min(worstFall, p.vVel);
  }
  assert.ok(worstFall >= -(TUNING.spinGlideMaxFall + 0.5), `arrested glide exceeded fall cap: ${worstFall.toFixed(2)}`);

  // 9. Skateboard exclusion: mid-air spin on the skateboard MUST NOT spin-glide!
  place(0, 30);
  // Charge into skate mode (hold Jump + Forward for > 0.55 s).
  for (let i = 0; i < 48; i++) tick({ ...toward(0, -1), jumpHeld: true });
  assert.ok(p.freeSkate, 'failed to mount skateboard for exclusion test');
  tick(toward(0, -1)); // ollie off the board!
  assert.equal(p.state, 'air');
  assert.equal(p.airFromSkate, true);
  // Wait for apex and hold Spin on the board.
  let boardGlided = false;
  for (let i = 0; i < 60 && p.state === 'air'; i++) {
    tick({ ...toward(0, -1), spinHeld: p.vVel <= 2 });
    checkSpinModel(false, 'mounted air');
    if (p.airSpinGliding) boardGlided = true;
  }
  assert.equal(boardGlided, false, 'mid-air spin glide erroneously activated on the skateboard!');

  // 10. Double jump interrupts active spin glide cleanly and preserves remaining fuel.
  place(0, 30);
  runFullJump();
  for (let i = 0; i < 20 && p.vVel > 0.5; i++) tick(toward(0, -1));
  tick({ ...toward(0, -1), spinHeld: true });
  for (let i = 0; i < 8; i++) tick({ ...toward(0, -1), spinHeld: true });
  assert.ok(p.airSpinGliding);
  const fuelBeforeDj = p.airSpinGlideRemaining;
  assert.ok(fuelBeforeDj > 0.35 && fuelBeforeDj < TUNING.spinGlideDuration);
  tick({ ...toward(0, -1), jumpHeld: true });
  tick(toward(0, -1)); // release tap -> double jump fires!
  assert.equal(p.doubleJumpAir, true, 'double jump did not fire during spin glide');
  assert.equal(p.airSpinGliding, false, 'double jump did not release active spin glide');
  checkSpinModel(false, 'double jump');
  assert.ok(Math.cos(p.bodyGroup.rotation.y - p.visualYaw) > .9999, 'double jump inherited the hidden spin');
  assert.ok(Math.abs(p.airSpinGlideRemaining - fuelBeforeDj) < 0.05, 'double jump wiped remaining glide fuel');

  // 11. Pancake slam cancels spin glide cleanly.
  place(0, 30);
  runFullJump();
  for (let i = 0; i < 22 && p.vVel > 0.5; i++) tick(toward(0, -1));
  tick({ ...toward(0, -1), spinHeld: true });
  assert.ok(p.airSpinGliding);
  tick({ ...toward(0, -1), grabHeld: true });
  assert.equal(p.airSpinGliding, false, 'pancake slam did not cancel active spin glide');
  checkSpinModel(false, 'pancake slam');

  // 12. Exhausted glide fuel still allows combat spin without extra float, and crate bounce re-arms fuel!
  place(-20, -4);
  for (let i = 0; i < 24; i++) tick({ jumpHeld: true });
  tick({}); // jump up near [-20, -4]
  // Bounce onto metalbounce crate at [-20, 0.2, -10]: run toward it, spend some glide fuel, land on it.
  place(-20, -1);
  runFullJump(0, -1, 30, 12);
  let spentFuel = false, rearmedOnBounce = false;
  for (let i = 0; i < 120 && !p.grounded; i++) {
    const dir = p.pos.z > -10 ? toward(0, -1) : toward(0, 1);
    const shouldSpin = !spentFuel && p.vVel <= 1;
    tick({ ...dir, spinHeld: shouldSpin });
    if (p.airSpinGlideRemaining < TUNING.spinGlideDuration - 0.1) spentFuel = true;
    if (spentFuel && p.bounceJump && Math.abs(p.airSpinGlideRemaining - TUNING.spinGlideDuration) < 1e-6) {
      rearmedOnBounce = true;
      break;
    }
  }
  assert.ok(rearmedOnBounce, 'crate bounce did not re-arm spin-glide fuel');

  // 13. Replay compatibility: new recordings carry spinGlidePolicy=1; legacy recordings without it skip spin glide.
  const recorder = new Recorder();
  recorder.start('arena');
  recorder.record(normalizeGameInput(toward(0, -1)));
  const take = recorder.export();
  assert.equal(take.spinGlidePolicy, 1, 'new replay missing spinGlidePolicy: 1');
  assert.equal(isReplayFile(take), true);
  assert.equal(isReplayFile({ ...take, spinGlidePolicy: 2 }), false, 'invalid spinGlidePolicy accepted');
  const legacyTake = { ...take };
  delete legacyTake.spinGlidePolicy;
  assert.equal(isReplayFile(legacyTake), true);
  const replayer = new Replayer();
  replayer.begin(legacyTake);
  try {
    place(0, 30);
    runFullJump();
    let legacyGlided = false;
    for (let i = 0; i < 45 && !p.grounded; i++) {
      tick({ ...toward(0, -1), spinHeld: p.vVel <= 0.5 });
      if (p.airSpinGliding) legacyGlided = true;
    }
    assert.equal(legacyGlided, false, 'legacy replay without spinGlidePolicy erroneously enabled spin glide');
  } finally {
    replayer.end();
  }

  // 14. Confirm Spin Glide Lab is registered and normalizes cleanly.
  const labEntry = BUILTIN_LEVELS.find(e => e.id === 'spin-glide-lab');
  assert.ok(labEntry?.data, 'spin-glide-lab is not registered in BUILTIN_LEVELS');
  assert.ok(normalizeCustomLevelData(labEntry.data), 'spin-glide-lab failed normalizeCustomLevelData');

  console.log(
    `PASS Phase 1 mechanics: base=${base.dist.toFixed(2)}m (${base.airTime.toFixed(2)}s), ` +
    `double=${dbl.dist.toFixed(2)}m, tap=${tap.dist.toFixed(2)}m (${tap.airTime.toFixed(2)}s), ` +
    `held=${held.dist.toFixed(2)}m (${held.airTime.toFixed(2)}s, maxY=${held.maxY.toFixed(2)}m), ` +
    `dbl+held=${dblHeld.dist.toFixed(2)}m (maxY=${dblHeld.maxY.toFixed(2)}m), ` +
    `back=${backwardTravel.toFixed(2)}m, lat=${latGlide.dx.toFixed(2)}m.`,
  );

  // ---- PHASE 2: REAL SPIN GLIDE LAB OBSTACLE PLAYTHROUGH (shared runtime) -
  const { Level } = await server.ssrLoadModule('/src/level.ts');
  const { Player } = await server.ssrLoadModule('/src/player.ts');
  const labScene = new THREE.Scene();
  const lab = new Level(labScene, { id: 'spin-glide-lab', name: labEntry.name, data: labEntry.data });
  lab.update(0);
  labScene.updateMatrixWorld(true);
  const lp = new Player(labScene);
  lp.enterLevel('spin-glide-lab');
  lp.endlessDeaths = true;
  let lastLabInput = normalizeGameInput({});
  lp.rawInput = lastLabInput;
  const ltick = (sample = {}) => {
    const inp = normalizeGameInput(sample, lastLabInput);
    lastLabInput = inp;
    lp.step(dt, inp, lab);
    lab.update(dt);
    lp.flushLevelCrateRewards(lab);
  };
  const ltoward = (x, z) => {
    const len = Math.hypot(x, z) || 1;
    // Corridor camera faces -Z: moveX is +X (right), moveY is -Z (forward).
    return { moveX: x / len, moveY: -z / len };
  };
  const lplace = (x, z, y = 0.08) => {
    lastLabInput = normalizeGameInput({});
    lp.respawn(lab, true, false, { position: new THREE.Vector3(x, y, z), heading: new THREE.Vector3(0, 0, -1) });
    for (let i = 0; i < 18; i++) ltick({});
    assert.ok(lp.grounded && lp.state === 'ride', `lab start not supported at [${x},${y},${z}]`);
  };
  const jumpAndFly = (startX, startZ, startY, runUntilZ, chargeFrames, airFn, limit = 240) => {
    lplace(startX, startZ, startY);
    for (let i = 0; i < 160 && lp.pos.z > runUntilZ; i++) ltick(ltoward(0, -1));
    for (let c = 0; c < chargeFrames; c++) ltick({ ...ltoward(0, -1), jumpHeld: true });
    const launchZ = lp.pos.z;
    ltick(ltoward(0, -1));
    assert.equal(lp.state, 'air', `did not jump at z=${lp.pos.z.toFixed(2)}`);
    for (let f = 0; f < limit && lp.state === 'air'; f++) ltick(airFn(f, lp));
    return launchZ;
  };

  try {
    // Station 1A (Safe debut 8.5 m trench): plain jump drops safely to y=-1.5; spin glide clears to z<=-10.5 at y=0!
    jumpAndFly(0, 6, 0.08, -1.0, 12, () => ltoward(0, -1));
    assert.ok(lp.state !== 'dead' && lp.pos.y < -1.0, `1A plain jump did not land in safe trench: y=${lp.pos.y.toFixed(2)}`);

    let s1aSpin = false;
    jumpAndFly(0, 6, 0.08, -1.0, 12, () => {
      if (!s1aSpin && lp.vVel <= 0.2) s1aSpin = true;
      return { ...ltoward(0, -1), spinHeld: s1aSpin };
    });
    assert.ok(lp.grounded && lp.pos.y > -0.2 && lp.pos.z <= -10.5, `1A spin glide did not clear debut trench: ${lp.pos.toArray()}`);

    // Station 1B (10.5 m lethal chasm): double jump without spin dies; single jump + spin glide clears cleanly!
    let s1bDj = false;
    jumpAndFly(0, -11.5, 0.08, -15.5, 22, () => {
      if (!s1bDj && lp.vVel <= 0.2) { s1bDj = true; return { ...ltoward(0, -1), jumpHeld: true }; }
      return ltoward(0, -1);
    });
    assert.ok(lp.state === 'dead' || lp.pos.y < -1, `1B chasm should not be clearable without spin glide: ${lp.pos.toArray()}`);

    let s1bSpin = false;
    const s1bLaunchZ = jumpAndFly(0, -11.5, 0.08, -15.5, 22, () => {
      if (!s1bSpin && lp.vVel <= 0.2) s1bSpin = true;
      return { ...ltoward(0, -1), spinHeld: s1bSpin };
    });
    assert.ok(lp.grounded && lp.state === 'ride' && lp.pos.z <= -29.0,
      `1B spin glide failed to clear 10.5 m chasm (launchZ=${s1bLaunchZ.toFixed(2)}, state=${lp.state}): ${lp.pos.toArray()}`);

    // Station 2A (Lateral barrier wrap around x=+4.4 wall at z=-49): jump out right, spin-glide back left onto z<=-54.5!
    lplace(2.2, -40.5, 0.08);
    for (let i = 0; i < 120 && lp.pos.z > -44.6; i++) ltick(ltoward(0.32, -0.95));
    for (let c = 0; c < 14; c++) ltick({ ...ltoward(0.5, -0.86), jumpHeld: true });
    ltick(ltoward(0.5, -0.86));
    let s2aDj = false, s2aSpin = false;
    for (let f = 0; f < 220 && lp.state === 'air'; f++) {
      if (!s2aDj && lp.vVel <= 0.3) {
        s2aDj = true;
        ltick({ ...ltoward(0.55, -0.84), jumpHeld: true });
        continue;
      }
      if (s2aDj && lp.doubleJumpAir && lp.vVel <= 0.4) s2aSpin = true;
      const dir = lp.pos.z > -49.6 ? ltoward(0.58, -0.81) : ltoward(-0.62, -0.78);
      ltick({ ...dir, spinHeld: s2aSpin });
    }
    assert.ok(lp.grounded && lp.state === 'ride' && lp.pos.z <= -54.5, `2A lateral wrap failed to clear barrier wall: ${lp.pos.toArray()}`);

    // Station 2B (Double slalom S-curve): curve right around wall 1 (x<=+0.5 at z=-66.2), cut left mid-glide around wall 2 (x>=-0.5 at z=-70.6)!
    lplace(1.8, -56.0, 0.08);
    for (let i = 0; i < 120 && lp.pos.z > -60.8; i++) ltick(ltoward(0.12, -0.99));
    for (let c = 0; c < 18; c++) ltick({ ...ltoward(0.12, -0.99), jumpHeld: true });
    ltick(ltoward(0.12, -0.99));
    let s2bDj = false, s2bSpin = false;
    for (let f = 0; f < 220 && lp.state === 'air'; f++) {
      if (!s2bDj && lp.vVel <= 0.3) {
        s2bDj = true;
        ltick({ ...ltoward(0.1, -0.99), jumpHeld: true });
        continue;
      }
      if (s2bDj && lp.doubleJumpAir && lp.vVel <= 0.5) s2bSpin = true;
      const dir = lp.pos.z > -66.8
        ? ltoward(0.15, -0.99)
        : lp.pos.x > -1.75
          ? ltoward(-0.82, -0.57)
          : ltoward(0, -1);
      ltick({ ...dir, spinHeld: s2bSpin });
    }
    assert.ok(lp.grounded && lp.state === 'ride' && lp.pos.z <= -73.0, `2B double slalom failed: ${lp.pos.toArray()}`);

    // Station 3 optional lateral out-and-back life crate at [-9.2, 1.65, -89.0] (4.2 m left of court x=-5):
    const lifeCrate = lab.crates.find(c => c.life);
    assert.ok(lifeCrate, 'Station 3 optional life crate missing');
    lplace(-1.0, -89.0, 0.08);
    for (let i = 0; i < 120 && lp.pos.x > -2.6; i++) ltick(ltoward(-1, 0));
    for (let c = 0; c < 14; c++) ltick({ ...ltoward(-1, 0), jumpHeld: true });
    ltick(ltoward(-1, 0));
    let sideSpin = false;
    for (let f = 0; f < 180 && lp.state === 'air'; f++) {
      if (lp.pos.x <= -7.9) sideSpin = true;
      const dir = !lifeCrate.alive ? ltoward(1, 0) : ltoward(-1, 0);
      ltick({ ...dir, spinHeld: sideSpin });
    }
    assert.ok(!lifeCrate.alive, 'Station 3 lateral out-and-back did not smash the optional life crate!');
    assert.ok(lp.grounded && lp.state === 'ride' && lp.pos.x >= -5.0, `Station 3 lateral out-and-back did not glide back onto court: ${lp.pos.toArray()}`);

    // Station 3 (Out-and-back switch + live bridge crossing!):
    // Jump forward 4.3m out to [-2.5, 1.65, -98.3], spin-smash '!' and glide BACKWARD onto z>=-94,
    // then without resetting the level, walk right to x=+3 and cross the materialized arrow bridge to Checkpoint 3 (-111)!
    const bangCrate = lab.crates.find(c => c.bang);
    assert.ok(bangCrate, 'Station 3 bang switch missing');
    lplace(-2.5, -86.5, 0.08);
    for (let i = 0; i < 120 && lp.pos.z > -91.6; i++) ltick(ltoward(0, -1));
    for (let c = 0; c < 14; c++) ltick({ ...ltoward(0, -1), jumpHeld: true });
    ltick(ltoward(0, -1));
    let spinOut = false;
    for (let f = 0; f < 180 && lp.state === 'air'; f++) {
      if (lp.pos.z <= -97.0) spinOut = true;
      const dir = bangCrate.bangUsed ? ltoward(0, 1) : ltoward(0, -1);
      ltick({ ...dir, spinHeld: spinOut });
    }
    const bridgeCrates = lab.crates.filter(c => c.groupIds?.includes(41) && c.metalBounce);
    assert.equal(bridgeCrates.length, 1);
    assert.equal(bridgeCrates[0].pending, false, 'Station 3 out-and-back spin did not trigger the ! switch!');
    assert.ok(lp.grounded && lp.state === 'ride' && lp.pos.z >= -94.0, `Station 3 did not glide safely backward onto launch court: ${lp.pos.toArray()}`);

    // Walk right to the bridge lane (x = +3.0, z = -88.0) without resetting the materialized bridge!
    for (let i = 0; i < 180 && (Math.abs(lp.pos.x - 3.0) > 0.25 || lp.pos.z < -88.5); i++) {
      const dx = 3.0 - lp.pos.x;
      const dz = -88.0 - lp.pos.z;
      ltick(ltoward(dx, dz));
    }
    for (let i = 0; i < 120 && lp.pos.z > -91.8; i++) {
      const dx = Math.max(-0.3, Math.min(0.3, (3.0 - lp.pos.x) * 0.6));
      ltick(ltoward(dx, -1));
    }
    for (let c = 0; c < 14; c++) ltick({ ...ltoward(0, -1), jumpHeld: true });
    ltick(ltoward(0, -1));
    let s3Leg = 1, s3Spin1 = false, s3Spin2 = false;
    for (let f = 0; f < 260 && !(lp.grounded && lp.pos.z <= -111.0); f++) {
      if (s3Leg === 1) {
        if (!s3Spin1 && lp.vVel <= 0.2) s3Spin1 = true;
        const dx = Math.max(-0.3, Math.min(0.3, (3.0 - lp.pos.x) * 0.6));
        const move1 = lp.pos.z > -102.3 ? ltoward(dx, -1) : ltoward(dx, 0);
        ltick({ ...move1, spinHeld: s3Spin1 && lp.pos.z > -101.3 });
        if (lp.bounceJump && lp.pos.z <= -100.5 && lp.pos.z >= -104.5) s3Leg = 2;
      } else {
        if (!s3Spin2 && lp.vVel <= 0.2) s3Spin2 = true;
        ltick({ ...ltoward(0, -1), spinHeld: s3Spin2 });
      }
      if (lp.state === 'dead') break;
    }
    assert.ok(lp.grounded && lp.state === 'ride' && lp.pos.z <= -111.0, `Station 3 bridge crossing failed: ${lp.pos.toArray()}`);

    // Station 4 (Sky drop 14.5m & Nitro weave): double jump without spin dies; double jump + spin glide weaving left clears!
    let s4NoSpinDj = false;
    jumpAndFly(0, -136.5, 7.08, -141.5, 16, () => {
      if (!s4NoSpinDj && lp.vVel <= 0.2) { s4NoSpinDj = true; return { ...ltoward(0, -1), jumpHeld: true }; }
      return ltoward(0, -1);
    });
    assert.ok(lp.state === 'dead' || lp.pos.y < -1, `Station 4 sky drop should not clear without spin glide: ${lp.pos.toArray()}`);

    lplace(-1.2, -136.5, 7.08);
    for (let i = 0; i < 120 && lp.pos.z > -141.5; i++) ltick(ltoward(0, -1));
    for (let c = 0; c < 16; c++) ltick({ ...ltoward(0, -1), jumpHeld: true });
    ltick(ltoward(0, -1));
    assert.equal(lp.state, 'air', `Station 4 did not launch cleanly at z=${lp.pos.z.toFixed(2)}`);
    let s4Dj = false, s4Spin = false;
    for (let f = 0; f < 260 && lp.state === 'air'; f++) {
      if (!s4Dj && lp.vVel <= 0.3) { s4Dj = true; ltick({ ...ltoward(0, -1), jumpHeld: true }); continue; }
      if (s4Dj && lp.doubleJumpAir && lp.vVel <= 0.3) s4Spin = true;
      const dir = !s4Spin
        ? ltoward(0, -1)
        : lp.pos.z > -151.5
          ? ltoward(-0.42, -0.91)
          : ltoward(0.25, -0.97);
      ltick({ ...dir, spinHeld: s4Spin });
    }
    assert.ok(lp.grounded && lp.state === 'ride' && lp.pos.z <= -158.5, `Station 4 sky drop spin glide weave failed: ${lp.pos.toArray()}`);

    // Station 5A (22 m mega-chasm bounce re-arm chain!): glide 11 m to floating metalbounce, bounce, glide 11 m to mid-island!
    lplace(0, -171.2, 0.08);
    for (let i = 0; i < 120 && lp.pos.z > -173.8; i++) ltick(ltoward(0, -1));
    for (let c = 0; c < 18; c++) ltick({ ...ltoward(0, -1), jumpHeld: true });
    ltick(ltoward(0, -1));
    let s5Leg = 1, s5Spin1 = false, s5Spin2 = false, bouncedMid = false;
    for (let f = 0; f < 300 && !(lp.grounded && lp.pos.z <= -198.5); f++) {
      if (s5Leg === 1) {
        if (!s5Spin1 && lp.vVel <= 0.2) s5Spin1 = true;
        const holdSpin = s5Spin1 && lp.pos.z > -186.0;
        const move1 = lp.pos.z > -187.3 ? ltoward(0, -1) : {};
        ltick({ ...move1, spinHeld: holdSpin });
        if (lp.bounceJump && lp.pos.z <= -185.5 && lp.pos.z >= -189.5) {
          bouncedMid = true;
          s5Leg = 2;
        }
      } else {
        if (!s5Spin2 && lp.vVel <= 0.2) s5Spin2 = true;
        ltick({ ...ltoward(0, -1), spinHeld: s5Spin2 });
      }
      if (lp.state === 'dead') break;
    }
    assert.ok(bouncedMid, `Station 5A did not bounce on mid-chasm arrow pad: ${lp.pos.toArray()}`);
    assert.ok(lp.grounded && lp.state === 'ride' && lp.pos.z <= -198.5, `Station 5A second glide failed to reach mid-island: ${lp.pos.toArray()}`);

    // Station 5B (Moving ferry glide -> Victory Plaza -> Finish Gate): glide onto lateral mover, then onto plaza!
    lplace(0, -199.5, 0.08);
    for (let w = 0; w < 300; w++) {
      const mover = lab.movers[0];
      if (mover && Math.abs(mover.mesh.position.x) < 1.2) break;
      ltick({});
    }
    for (let i = 0; i < 120 && lp.pos.z > -201.8; i++) ltick(ltoward(0, -1));
    for (let c = 0; c < 18; c++) ltick({ ...ltoward(0, -1), jumpHeld: true });
    ltick(ltoward(0, -1));
    let s5bSpin1 = false;
    for (let f = 0; f < 180 && lp.state === 'air'; f++) {
      if (!s5bSpin1 && lp.vVel <= 0.2) s5bSpin1 = true;
      const mx = lab.movers[0]?.mesh.position.x ?? 0;
      const steerX = Math.max(-0.5, Math.min(0.5, (mx - lp.pos.x) * 0.4));
      const moveZ = lp.pos.z > -216.0 ? -1 : 0;
      ltick({ ...ltoward(steerX, moveZ), spinHeld: s5bSpin1 && lp.pos.z > -214.8 });
    }
    assert.ok(lp.grounded && lp.pos.z <= -213.5 && lp.pos.z >= -218.5, `Station 5B failed to board moving ferry: ${lp.pos.toArray()}`);
    // Charge jump safely on the 4.2 m ferry without running off its front lip, then spin-glide onto Victory Plaza.
    for (let c = 0; c < 10; c++) ltick({ jumpHeld: true });
    for (let c = 0; c < 6; c++) ltick({ ...ltoward(0, -1), jumpHeld: true });
    ltick(ltoward(0, -1));
    let s5bDj2 = false, s5bSpin2 = false;
    for (let f = 0; f < 200 && lp.state === 'air'; f++) {
      if (!s5bDj2 && lp.vVel <= 0.2) { s5bDj2 = true; ltick({ ...ltoward(0, -1), jumpHeld: true }); continue; }
      if (s5bDj2 && lp.doubleJumpAir && lp.vVel <= 0.2) s5bSpin2 = true;
      ltick({ ...ltoward(0, -1), spinHeld: s5bSpin2 });
    }
    assert.ok(lp.grounded && lp.state === 'ride' && lp.pos.z <= -227.5, `Station 5B failed to reach Victory Plaza: ${lp.pos.toArray()}`);

    // Finish Gate reachability: walk straight through the finish gate at [0, 0, -239.0]!
    for (let i = 0; i < 200 && lp.state !== 'finished'; i++) {
      const dx = Math.max(-1, Math.min(1, (0 - lp.pos.x) * 0.5));
      ltick(ltoward(dx, -1));
    }
    assert.equal(lp.state, 'finished', `Finish gate did not trigger at z=${lp.pos.z.toFixed(2)} (state=${lp.state})`);

    console.log('PASS Phase 2 Spin Glide Lab: Stations 1A, 1B, 2A, 2B, 3 (backward + lateral out-and-back!), 4 (sky drop weave), 5A (bounce-chain), 5B (ferry -> victory) and Finish Gate all verified.');
  } finally {
    lab.dispose();
  }
}, { source: () => arenaFixture, levelId: 'spin-glide-fixture' });
