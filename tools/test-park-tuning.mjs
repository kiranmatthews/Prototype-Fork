import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ THREE, server, Player, Level, TUNING, CONST }) => {
  const { TUNING_RANGES, TUNING_SECTIONS, PARK_CAMERA_DEFAULTS } = await server.ssrLoadModule('/src/tuning.ts');
  const { migrateParkDrive, LEGACY_DRIVE_DEFAULTS } = await server.ssrLoadModule('/src/legacyParkTuning.ts');
  const { Recorder, Replayer } = await server.ssrLoadModule('/src/replay.ts');
  const defaults = { ...TUNING };
  const sections = TUNING_SECTIONS.flatMap(section => section.keys);
  const drive = ['cruiseSpeed', 'maxSpeed', 'chargeDecay', 'chargeBoost', 'ollieMinVelocity', 'ollieVelocity'];
  assert.deepEqual(Object.keys(TUNING).filter(key => key.startsWith('park')).sort(), Object.keys(PARK_CAMERA_DEFAULTS).sort());
  for (const key of [...drive, ...Object.keys(PARK_CAMERA_DEFAULTS)]) {
    assert.equal(sections.filter(k => k === key).length, 1, key);
    assert.ok(TUNING[key] >= TUNING_RANGES[key].min && TUNING[key] <= TUNING_RANGES[key].max);
  }
  assert.equal(TUNING_RANGES.maxSpeed.step,.5);
  assert.equal(TUNING_RANGES.chargeBoost.step,.5);
  const components = [
    { t: 'platform', p: [0,-.5,0], s: [600,1,600], edgeGrinding: false },
    { t: 'rail', p: [80,1,0], len: 75, yaw: 0 },
    { t: 'ramp', p: [120,0,0], w: 10, len: 12, rise: 3 },
    { t: 'gate', p: [200,0,-200] },
  ];
  function venue(id, options) {
    const scene = new THREE.Scene();
    const level = new Level(scene, { id, name: id, data: { spawn: [0,0,40], killY: -50, components, ...options } });
    scene.updateMatrixWorld(true);
    const player = new Player(scene);
    player.endlessDeaths = true;
    return { level, player };
  }
  const venues = [
    venue('board-course', {}),
    venue('board-park', { skatepark: true }),
    venue('board-import', { skatepark: true, skateReference: { kind: 'thps1', metresPerUnit: .0254, stats: { speed: 10, air: 10, ollie: 10 } } }),
  ];
  function trace({ level, player: p }, frames, sample, { x=0, y=0, z=40, speed=12 } = {}) {
    const position = new THREE.Vector3(x,y,z), heading = new THREE.Vector3(0,0,-1);
    p.rawInput = makeInput();
    p.respawn(level, true, true, { position, heading });
    p.pos.copy(position); p.prevPos.copy(position); p.axisF.copy(heading); p.axisL.set(1,0,0); p.camDir.copy(heading);
    p.freeSkate = true; p.grounded = true; p.speed = speed;
    p.groundHit = p.queryGround(level);
    if (p.groundHit) p.rideNormal.copy(p.groundHit.normal);
    const result = [];
    for (let i = 0; i < frames; i++) {
      const input = makeInput(sample(i));
      p.step(CONST.fixedStep, input, level);
      result.push({ speed:p.speed, vy:p.vVel, x:p.pos.x, y:p.pos.y, z:p.pos.z, heading:p.axisF.toArray(), state:p.state, grounded:p.grounded });
    }
    return result;
  }
  function compare(label, ...args) {
    const [base, ...parks] = venues.map(v => trace(v, ...args));
    for (const park of parks) {
      for (let i = 0; i < base.length; i++) assert.deepEqual(park[i], base[i], label + ' at step ' + i);
    }
    return base;
  }
  const charge = () => ({ moveY:1, jumpHeld:true });
  const jump = hold => i => ({ moveY:1, jumpPressed:i===0, jumpHeld:i<hold, jumpReleased:i===hold });
  const peak = trace => Math.max(...trace.map(p => p.y));
  try {
    const cruise = compare('cruise pickup',100,()=>({moveY:1}),{speed:4});
    const charged = compare('charged pickup',82,charge);
    const brake = compare('handbrake',12,()=>({grabHeld:true}),{speed:20});
    const coast = compare('rollout',30,()=>({}),{speed:18});
    const steer = compare('carve',20,()=>({moveX:.6,moveY:.8}));
    assert.equal(cruise.at(-1).speed, defaults.cruiseSpeed);
    assert.equal(charged.at(-1).speed, defaults.maxSpeed);
    assert.ok(brake.at(-1).speed < 20 && coast.at(-1).speed < 18);
    assert.ok(Math.abs(steer.at(-1).heading[0])>.05);
    const tap = compare('tap ollie',100,jump(1)), full = compare('charged ollie',105,jump(29));
    assert.ok(peak(full)>peak(tap)+.5 && full.at(-1).grounded);
    const rail = compare('rail entry and ollie out',75,i=>({moveY:1,grindHeld:i<28,grindPressed:i===0,jumpHeld:i>=10&&i<25,jumpReleased:i===25}),{x:80,y:1,z:25});
    assert.ok(rail.some(p=>p.state==='grind') && rail.some(p=>p.state==='air'));
    const ramp = compare('ramp approach and launch',110,i=>({moveY:1,jumpHeld:i<90,jumpReleased:i===90}),{x:120,z:12});
    assert.ok(peak(ramp)>1 && ramp.some(p=>!p.grounded));
    Object.assign(TUNING,{cruiseSpeed:15,maxSpeed:27,chargeDecay:14,chargeBoost:15,ollieMinVelocity:8,ollieVelocity:14});
    const faster = compare('edited speed and pickup',65,charge);
    assert.equal(faster.at(-1).speed,27); assert.ok(faster[12].speed>charged[12].speed);
    assert.equal(compare('edited cruise',120,()=>({moveY:1}),{speed:4}).at(-1).speed,15);
    assert.ok(peak(compare('edited full pop',110,jump(29)))>peak(full)+.5);
    assert.ok(peak(compare('edited tap pop',110,jump(1)))>peak(tap)+.1);
    const edited = compare('edited baseline',45,charge);
    TUNING.parkCamLens += 9; TUNING.parkCamElevation += 10; TUNING.parkCamStrafeHold = 1;
    assert.deepEqual(compare('camera-only edit',45,charge),edited);

    assert.deepEqual(migrateParkDrive({cruiseSpeed:12,parkCruiseSpeed:16},LEGACY_DRIVE_DEFAULTS),{cruiseSpeed:16});
    assert.deepEqual(migrateParkDrive({cruiseSpeed:15,parkCruiseSpeed:16},LEGACY_DRIVE_DEFAULTS),{});
    Object.assign(TUNING,defaults);
    const rec = new Recorder(); rec.start('jungle-cup'); rec.record(makeInput());
    const take = rec.export();
    take.tuning.parkChargeSpeed=26; take.tuning.parkBoardFallGravity=95;
    take.tuningChanges=[[0,'parkCruiseAcceleration',14],[0,'parkCruiseSpeedScale',2]];
    const replay = new Replayer();
    replay.begin(take);
    try {
      assert.equal(TUNING.maxSpeed,26);
      replay.feed(makeInput());
      assert.equal(TUNING.chargeDecay,14);
      for(const key of ['parkChargeSpeed','parkBoardFallGravity','parkCruiseSpeedScale','parkCruiseAcceleration']) assert.ok(!(key in TUNING));
    } finally { replay.end(); }
    assert.deepEqual(TUNING,defaults);
    console.log('PASS identical fixed-step drive, brake, coast, carve, ollies, ramp and rail traces in campaign, park and source-stat park. Factory cruise/charge',cruise.at(-1).speed,charged.at(-1).speed,'m/s; measured tap/full peaks',peak(tap).toFixed(3),peak(full).toFixed(3),'m. Shared tuning, separate camera and legacy replay migration passed.');
  } finally { Object.assign(TUNING,defaults); for(const {level} of venues) level.dispose(); }
});
