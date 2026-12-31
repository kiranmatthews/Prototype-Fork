// The regular board from raw controls through the real contact/steering loop.
// Run with node tools/test-fast-skate.mjs. Pose and wheel contacts are tested separately.
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

const origin = [0, .02, 0];
const floor = { t: 'platform', p: [0, -.5, 0], s: [480, 1, 480], edgeGrinding: false };
const gate = { t: 'gate', p: [150, 0, -180] };
const entry = (id, extra = {}) => ({ id, name: id, data: {
  v: 1, name: id, spawn: origin, startWarpPad: false, killY: -20, components: [floor, gate], ...extra,
} });
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${a} != ${b}`);
const stick = angle => ({ moveX: Math.sin(angle), moveY: Math.cos(angle) });
const Q = Math.PI / 2;
await withSkateRuntime(async ({ server, scene, Level, level, player: p, THREE, CONST, TUNING }) => {
  const { Recorder, Replayer, isReplayFile } = await server.ssrLoadModule('/src/replay.ts');
  const { setLegacyFastSkateReplay } = await server.ssrLoadModule('/src/downhill/fastSkate.ts');
  const fast = p.fastSkate, dt = CONST.fixedStep, base = TUNING.maxSpeed;
  const vector = a => new THREE.Vector3(Math.sin(a), 0, -Math.cos(a));
  const yaw = () => Math.atan2(p.axisF.x, -p.axisF.z);
  const make = data => {
    const l = new Level(scene, data);
    l.root.updateMatrixWorld(true); l.prepareWorldSolids?.();
    return l;
  };
  let course;
  p.competitionMode = false;
  p.finishVisualStep = () => {};
  const start = (speed, heading = 0, camera = 0, l = level) => {
    course = l;
    p.respawn(l, true, true, { position: new THREE.Vector3(...origin), heading: vector(heading) });
    p.freeSkate = true; p.speed = p.lastPlanar = speed;
    p.axisF.copy(vector(heading)); p.axisL.set(p.axisF.z, 0, -p.axisF.x);
    p.camDir.copy(vector(camera)); p.grounded = true; p.groundHit = p.queryGround(l);
    assert.ok(p.groundHit); p.rideNormal.copy(p.groundHit.normal);
    p.pos.y = p.groundHit.y; p.prevPos.copy(p.pos);
    assert.ok(!p.downhill && !fast.active);
  };
  const run = (n, keys = {}) => {
    const input = makeInput(keys);
    for (let i = 0; i < n; i++) {
      p.step(dt, input, course); course.update(dt); input.consumeEdges();
      assert.ok(Number.isFinite(p.speed) && !p.isBailing && !p.downhill);
    }
    return p.speed;
  };
  const up = { moveY: 1 }, down = { moveY: -1 }, brake = { brakeHeld: true };
  try {
    for (const park of [false, true]) {
      level.skatepark = park;
      const view = park ? 1.23 : 0;
      for (let i = 0; i < 8; i++) {
        const a = i * Q / 2, dir = vector(view + a);
        start(25, view + a, view); run(30, stick(a));
        assert.ok(fast.ride.tuck > .85 && !fast.ride.sliding, `tuck ${i}, park ${park}`);
        near(p.axisF.dot(dir), 1);
        run(18, stick(a + Math.PI));
        assert.ok(fast.ride.sliding, `reverse ${i}, park ${park}`); near(p.axisF.dot(dir), 1);
        for (const sign of [-1, 1]) {
          start(26, view + a, view); run(20, { ...stick(a + sign * Q), grabHeld: true, grabPressed: true });
          assert.ok(fast.ride.sliding && fast.ride.side === sign && p.axisF.dot(vector(view + a + sign * Q)) > .3,
            `slide ${i}/${sign}, park ${park}`);
        }
      }
    }
    level.skatepark = false;
    // Locked lines must not acquire any motion in depth.
    for (const side of [1, -1]) {
      const zone = { t: 'zone', p: [0, 0, 0], s: [220, 1, 20], dir: side > 0 ? 'E' : 'W', sideOn: true };
      const line = make(entry('side', { components: [floor, gate, zone] }));
      start(26, side * Q, 0, line); run(24, { moveX: side });
      assert.ok(fast.ride.tuck > .75 && line.zoneAt(p.pos.x, p.pos.z)?.line);
      run(6, { moveY: -1 }); assert.ok(!fast.ride.sliding && !fast.controls.tuck);
      run(24, { moveX: -side }); assert.ok(fast.ride.sliding);
      near(p.pos.z, 0); near(p.axisF.x, side);
      line.dispose();
    }
    // A real boulder path. Its camera nodes face up the chase so Down means escape.
    const at = z => [0, 0, z], path = Array.from({ length: 45 }, (_, i) => at(40 - 5 * i));
    const chase = make(entry('chase', {
      boulderChase: { path, radius: 5, speed: 20, headStart: 30, shots: [{ at: at(0), distance: 30, height: 8 }] },
      components: [floor, gate, ...path.slice().reverse().map(p => ({ t: 'camnode', p, radius: 0 }))],
    }));
    assert.ok(chase.boulder?.course);
    start(18, 0, Math.PI, chase); run(100, { ...down, jumpHeld: true, jumpPressed: true });
    assert.ok(p.pos.z < -30 && fast.ride.tuck > .9 && p.speed > base, 'chase acceleration into a tuck');
    run(20, up); assert.ok(fast.ride.sliding); near(p.axisF.z, -1);
    for (const side of [1, -1]) {
      start(26, 0, Math.PI, chase); run(18, { ...brake, moveX: side });
      assert.ok(fast.ride.side === -side && p.axisF.x * side < -.25, 'brake turns toward screen input');
    }
    chase.dispose();

    // A completely unmarked slope, followed by a level runout. Leave X
    // alone and let gravity earn the tuck, then turn on the flat.
    const bank = make(entry('bank', { components: [
      { t: 'ramp', p: [0, 0, -40], len: 80, w: 30, rise: 16, vert: false }, floor, gate,
    ] }));
    const onBank = angle => {
      start(12, angle, 0, bank);
      p.pos.set(0, 16, -75);
      p.groundHit = p.queryGround(bank);
      assert.ok(p.groundHit?.normal.z > .1);
      p.pos.y = p.groundHit.y; p.prevPos.copy(p.pos); p.rideNormal.copy(p.groundHit.normal);
    };
    onBank(0); p.speed = 25; run(3, up); assert.equal(fast.weight, 0, 'uphill push stays upright');
    const rideDown = legacy => {
      setLegacyFastSkateReplay(legacy); onBank(Math.PI);
      for (let i = 0; i < 350 && p.pos.z < 2; i++) run(1, down);
      assert.ok(p.grounded && p.pos.z >= 2 && !p.charging);
      return p.speed;
    };
    const standing = rideDown(true), downhill = rideDown(false);
    assert.ok(downhill > standing && fast.ride.tuck > .9, `slope ${standing} -> ${downhill}`);
    run(20, { moveX: 1, ...brake });
    assert.ok(fast.ride.sliding && p.axisF.x > .3 && fast.ride.side === -1);
    bank.dispose();

    // Presses under the entry threshold have exactly the old result.
    for (const keys of [up, down, { moveX: 1, grabHeld: true }, brake]) {
      const traces = [true, false].map(legacy => {
        setLegacyFastSkateReplay(legacy);
        start(21.9); run(25, keys); assert.ok(!fast.active);
        return [p.speed, ...p.pos.toArray(), yaw(), p.freeSkate];
      });
      assert.deepEqual(...traces);
    }
    start(base * .96); run(1, up); assert.equal(fast.controls.tuck, 1);
    p.speed = 19; run(1, up); assert.equal(fast.controls.tuck, 1);
    p.speed = 18; run(1, up); assert.equal(fast.controls.tuck, 0);
    p.speed = 21; run(1, up); assert.equal(fast.controls.tuck, 0);
    TUNING.maxSpeed = 30;
    start(26); run(2, up); assert.ok(!fast.active);
    start(29); run(2, up); assert.ok(fast.active);
    TUNING.maxSpeed = base;
    start(26); run(12, { moveY: .45 }); assert.equal(fast.controls.tuck, 0);
    run(1, { moveY: .78 }); near(fast.controls.tuck, .5, .06);
    start(32); run(25, up); run(52);
    assert.ok(p.speed > 19 && !fast.active && !fast.ride.tuck, 'release settles even at speed');
    run(1, up); assert.equal(fast.controls.tuck, 1);
    start(26); run(30, { moveX: 1 }); const carve = yaw();
    start(26); run(6, { moveX: 1, ...brake }); run(18, { moveX: 1 });
    assert.ok(fast.ride.sliding); run(6, { moveX: 1 });
    assert.ok(!fast.ride.sliding && yaw() > 1.2 * carve && yaw() < Q);
    const flick = yaw(), kept = p.speed;
    start(26); run(30, { moveX: 1, ...brake }); assert.ok(p.speed < kept - 1);
    run(100, brake); assert.ok(p.freeSkate && p.speed < .16 && !fast.ride.sliding, 'L2 parks on deck');
    start(26); run(150, { grabHeld: true, grabPressed: true });
    assert.ok(!p.freeSkate, 'holding Circle to a stop dismounts');

    start(26); run(25, up); run(9, { ...up, jumpPressed: true, jumpHeld: true }); run(2, { jumpReleased: true });
    assert.ok(p.state === 'air' && !fast.weight && !fast.ride.sliding, 'charge still ollies');
    run(6, { grabHeld: true, grabPressed: true }); assert.ok(!fast.ride.sliding);
    start(25); run(3, up); run(3, down);
    assert.ok(p.manualing && !fast.weight && !fast.ride.sliding, 'manual flick takes priority');
    for (const contact of [{ slippy: true }, { sticky: true }, { beachSand: true }, { groundSpeedLimit: 6 },
      { vert: true }, { conveyorBelt: true }, { moverId: 1 }]) {
      start(26); Object.assign(p.groundHit, contact); run(1, brake);
      assert.ok(!fast.ride.sliding && !fast.weight, JSON.stringify(contact));
    }
    start(26); p.softSkateImpactT = .25; run(3, brake); assert.ok(!fast.ride.sliding);

    // Old recordings keep the previous step even with the overdrive policy present.
    const recorder = new Recorder(); recorder.start('test');
    const take = recorder.export(); assert.equal(take.fastSkatePolicy, 1);
    assert.ok(isReplayFile(take) && !isReplayFile({ ...take, fastSkatePolicy: 2 }));
    const replay = new Replayer(); delete take.fastSkatePolicy;
    replay.begin(take); start(30); const old = run(60, up); assert.ok(!fast.active); replay.end();
    start(30); const tucked = run(60, up); assert.ok(tucked > old + 1 && tucked < 30);
    assert.ok(!p.comboMult && !p.comboPoints && !p.points);
    const degrees = a => +(a * 180 / Math.PI).toFixed(1);
    console.log('PASS fast skate', { standing, downhill, carve: degrees(carve), flick: degrees(flick), kept, old, tucked });
  } finally {
    TUNING.maxSpeed = base;
    setLegacyFastSkateReplay(false);
  }
}, { levelEntry: entry('fast-skate') });
