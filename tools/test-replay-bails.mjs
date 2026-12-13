// A replay must survive a different release pose. Give the physical tumble
// different spin on playback, then compare the controller on every tick.
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

const levelEntry = {
  id: 'replay-bails', name: 'Replay bails',
  data: {
    v: 1, name: 'Replay bails', spawn: [0, .08, 15], killY: -20,
    components: [
      { t: 'platform', p: [0, -.5, 0], s: [200, 1, 200], edgeGrinding: false },
      { t: 'rail', p: [0, .85, 0], len: 22, yaw: 0 },
      { t: 'platform', p: [40, 1.8, -14], s: [20, 3.6, 25] },
      { t: 'gate', p: [0, 0, -35] },
    ],
  },
};

await withSkateRuntime(async ({ server, scene, player: p, level, CONST, THREE }) => {
  const { Recorder, Replayer, isReplayFile, camYawOf } = await server.ssrLoadModule('/src/replay.ts');
  const { SkaterRagdoll } = await server.ssrLoadModule('/src/character/skaterRagdoll.ts');
  const recorder = new Recorder(), playback = new Replayer();
  p.competitionMode = false;

  for (const x of [-1e-8, 0, 1e-8]) {
    const yaw = camYawOf({ x, z: -1 });
    assert.equal(camYawOf({ x: Math.sin(yaw), z: Math.cos(yaw) }), yaw);
  }

  // The standalone Shopify park uses the same channels with an extra
  // before/after hook. A take ending mid-fall must release the last sample.
  const { ParkTakes, isParkReplay } = await server.ssrLoadModule('/src/shopifySkate/replay.ts');
  const park = new ParkTakes(1), stick = makeInput(), aim = new THREE.Vector3(0, 0, -1);
  const sample = { vx: 0, vz: -.2, upright: .15, pinned: true, ready: false, canPush: true, perched: false };
  park.start('beach', { position: [0,0,0], heading: [0,-1], checkpoint: [0,0,0],
    played: false, points: 0, deaths: 0, claimed: [] }, 0);
  park.record(stick, aim);
  park.after(p.pos, sample);
  const parkFile = JSON.parse(JSON.stringify(park.export()));
  assert.ok(isParkReplay(parkFile));
  park.begin(parkFile);
  assert.ok(park.feed(stick, aim));
  assert.deepEqual(stick.replayBail, sample);
  assert.ok(!park.feed(stick, aim));
  assert.equal(stick.replayBail, undefined);

  const begin = SkaterRagdoll.prototype.begin;
  const run = (rail, file) => {
    p.respawn(level, true);
    p.pos.set(rail ? 0 : 10, rail ? 1.5 : 26, 0);
    p.prevPos.copy(p.pos);
    p.state = 'air';
    p.grounded = p.freeSkate = p.airFromSkate = false;
    p.airPeakY = p.pos.y;
    p.airGrav = 'foot';
    p.vVel = -2;
    p.resetRenderInterpolation();
    const input = makeInput(), trace = [];
    if (file) playback.begin(file);
    else recorder.start(level.id);
    try {
      for (let k = 0; k < 390; k++) {
        if (file) {
          input.moveX = -1;
          assert.ok(playback.feed(input, p.camDir));
        } else {
          const yaw = camYawOf({ x: 0, z: -1 });
          p.camDir.set(Math.sin(yaw), 0, Math.cos(yaw));
          input.moveY = !rail || k > 240 ? 1 : 0;
          input.jumpPressed = input.jumpHeld = k === 310;
          input.jumpReleased = k === 311;
          recorder.record(input, p.camDir);
        }
        p.step(CONST.fixedStep, input, level);
        if (!file && p.bailFeedback) recorder.recordBail(p.bailFeedback);
        level.update(CONST.fixedStep);
        p.commitRenderStep(level);
        trace.push([...p.pos.toArray(), ...p.axisF.toArray(), p.speed, p.vVel, p.state, p.grounded,
          p.freeSkate, p.bailTimeLeft, p.bailRecoveryK, p.simSeed]);
        input.consumeEdges();
      }
      assert.ok(!p.isBailing, 'the test must include movement after recovery');
      return trace;
    } finally {
      if (file) playback.end();
    }
  };

  for (const rail of [false, true]) {
    const live = run(rail);
    const file = JSON.parse(JSON.stringify(recorder.export()));
    assert.ok(isReplayFile(file));
    assert.ok(file.bails?.length > 5 && file.bails.length < file.frames / 2, 'sparse tumble readings');
    assert.equal(file.bails.some(row => row.length === 11), rail);
    const { bails, ...legacy } = file;
    assert.ok(isReplayFile(legacy));
    SkaterRagdoll.prototype.begin = function (pose, root, spin, ...args) {
      return begin.call(this, pose, root, new THREE.Vector3(spin.x + 3, spin.y, spin.z - 2), ...args);
    };
    try {
      const old = run(rail, legacy);
      assert.ok(old.some((row, i) => row[0] !== live[i][0]), 'the changed fall must affect the older input-only take');
      const replay = run(rail, file);
      for (let i = 0; i < live.length; i++) assert.deepEqual(replay[i], live[i], 'drift at frame ' + i);
    } finally { SkaterRagdoll.prototype.begin = begin; }

    const first = bails[0];
    for (const invalid of [null, [first, first], [bails[1], first], [[-1, 1, 2, 0, 1]],
      [[file.frames, 0, 0, 0, 0]], [[1, Infinity, 0, 0, 0]], [[1, 0, 0, 2, 0]],
      [[1, 0, 0, 0, 16]], [[1, 0, 0, 0]], [[1, 0, 0, 0, 0, 1, 2, 3, 4, 2, 1]]])
      assert.equal(isReplayFile({ ...file, bails: invalid }), false);
    recorder.start(level.id);
    recorder.record(makeInput());
    assert.equal(recorder.export().bails, undefined);
    console.log('PASS', rail ? 'rail fall' : 'high drop', live.length, 'exact frames,', bails.length, 'ragdoll samples');
  }

  // The Beach take lets go of a ledge and slams after getting up.
  // Removing the clips must not shorten the wind-up, dive or recovery.
  const { Player } = await server.ssrLoadModule('/src/player.ts');
  const bare = new Player(scene);
  bare.onFootJumpStudy = p.onFootJumpStudy;
  const wall = level.walls.find(w => Math.abs(w.max.y - 3.35) < .01);
  const drop = player => {
    player.rawInput = makeInput({ moveY: 1 });
    player.respawn(level, true, true);
    player.freeSkate = player.grounded = false;
    player.camDir.set(0, 0, -1);
    player.pos.set(40, 2.35, -1.1);
    player.prevPos.copy(player.pos);
    player.state = 'air';
    player.vVel = -1;
    player.lastVelZ = -4;
    player.walkVelocity.set(0, 0, -4);
    assert.ok(player.tryLedgeGrab(wall, level));
    const trace = [];
    for (let i = 0; i < 150; i++) {
      player.step(CONST.fixedStep, makeInput({ moveY: -1, grabPressed: i === 20 }), level);
      level.update(CONST.fixedStep);
      player.commitRenderStep(level);
      trace.push([player.state, ...player.pos.toArray(), player.vVel, player.slamActive, player.slamFlatT]);
    }
    assert.ok(trace.some(row => row[5]) && trace.some(row => row[6] > 0), 'the slam must start and land');
    return trace;
  };
  const animated = drop(p);
  const headless = drop(bare);
  for (let i = 0; i < animated.length; i++) assert.deepEqual(headless[i], animated[i], 'ledge or slam drift at frame ' + i);
  console.log('PASS ledge release and slam with and without authored clips');
}, { levelEntry, animationScheme: 'D' });
