import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

const levelEntry = { id: 'stride', name: 'Stride', data: {
  v: 1, name: 'Stride', spawn: [0, .02, 0], killY: -20,
  components: [{ t: 'platform', p: [0, -.5, 0], s: [100, 1, 100] }, { t: 'gate', p: [0, 0, -45] }],
} };

await withSkateRuntime(async ({ player: p, level, server, THREE, TUNING, CONST }) => {
  const { Recorder, Replayer, isReplayFile } = await server.ssrLoadModule('/src/replay.ts');
  const dt = CONST.fixedStep;
  const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);
  const { createCharacterAnimationRuntime } = await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
  const { RigBinding, createPlayerStarterAnimationSuite } = await server.ssrLoadModule('/src/animation/index.ts');
  const { gameplayAnimationDocument } = await server.ssrLoadModule('/src/gameplayAnimationScheme.ts');
  const { JAK_DIRECT_PHYSICS } = await server.ssrLoadModule('/src/animation/jakDirectMotion.ts');
  const bank = JSON.parse(gunzipSync(await readFile(new URL('../public/motion-study/jak/motion.json.gz', import.meta.url))));
  const rig = RigBinding.fromSculptRuntime(p.animationRig.root).definition;
  const runtime = createCharacterAnimationRuntime(p, gameplayAnimationDocument(createPlayerStarterAnimationSuite(rig), rig, bank));
  p.onFootJumpStudy = { ...JAK_DIRECT_PHYSICS, flip: true };
  const reset = () => p.respawn(level, true);
  const tick = (input = makeInput()) => {
    p.step(dt, input, level);
    level.update(dt);
    p.flushLevelCrateRewards(level);
    p.commitRenderStep(level);
  };
  const step = input => {
    const last = p.pos.clone();
    tick(input);
    assert.ok(p.grounded && !p.freeSkate);
    const speed = Math.hypot(p.pos.x - last.x, p.pos.z - last.z) / dt;
    close(speed, p.walkVelocity.length());
    return speed;
  };

  // Sky Bridge's last moving life. A pit death follows a real jump, forward
  // is pressed again during the blackout and remains held at the checkpoint.
  p.competitionMode = p.endlessDeaths = false;
  p.enterLevel('stride');
  reset();
  p.lives = 1;
  tick();
  tick(makeInput({ jumpPressed: true, jumpHeld: true }));
  tick(makeInput({ jumpReleased: true }));
  assert.equal(p.state, 'air');
  for (let i = 0; i < 90 && !p.grounded; i++) tick();
  assert.ok(runtime.diagnostics.landingOneShotActive, 'a real touchdown still needs its landing');
  for (let i = 0; i < 90; i++) tick();

  p.pos.set(60, -21, 0);
  p.prevPos.copy(p.pos);
  p.state = 'air';
  p.grounded = false;
  p.vVel = -30;
  tick();
  assert.equal(p.state, 'dead');
  assert.equal(p.lives, 0);
  const input = makeInput({ moveY: 1 });
  for (let i = 0; i < 180 && p.state === 'dead'; i++) tick(i >= 66 ? input : undefined);
  assert.equal(p.state, 'ride');
  assert.equal(runtime.activeClipId, 'player.idle', 'respawn inherited the fall as a landing');
  assert.equal(runtime.diagnostics.landingOneShotActive, false);
  close(p.walkRamp, 0);
  close(p.walkVelocity.length(), 0);
  const recorder = new Recorder();
  recorder.start('stride');
  const ticks = Math.round(TUNING.walkRampTime / dt);
  const speeds = [];
  for (let i = 1; i <= ticks; i++) {
    recorder.record(input, p.camDir);
    const speed = step(input);
    assert.ok(speed > (speeds.at(-1) ?? 0));
    speeds.push(speed);
    assert.equal(runtime.activeClipId, 'player.run', 'the landing pose hid a live stride');
    close(p.walkRamp, i / ticks);
    close(p.animationIntent.motion.inputs.locomotionWalkBlend, Math.min(1, 1.5 * (1 - i / ticks)));
  }
  close(speeds.at(-1), TUNING.walkSpeed);
  const distance = -p.pos.z;
  assert.ok(distance > 2.5 && distance < 2.53);
  const take = recorder.export();
  assert.equal(take.footStridePolicy, 1);
  assert.ok(!isReplayFile({ ...take, footStridePolicy: 2 }));
  const playback = new Replayer();
  for (const legacy of [false, true]) {
    reset();
    const file = { ...take };
    if (legacy) delete file.footStridePolicy;
    playback.begin(file);
    try {
      for (let i = 0; i < ticks; i++) {
        assert.ok(playback.feed(input, p.camDir));
        close(step(input), legacy ? TUNING.walkSpeed * (i + 1) / ticks : speeds[i]);
      }
    } finally { playback.end(); }
  }

  // Observe the two animated soles independently of the speed calculation.
  // In a full Walk cycle each shoe sweeps backwards once while supporting the body.
  reset();
  const walk = makeInput({ moveY: 1 / 3, moveAnalog: true });
  for (let i = 0; i < 120; i++) step(walk);
  const start = p.pos.z;
  const ranges = p.proceduralFootwear.map(() => ({ min: Infinity, max: -Infinity }));
  const point = new THREE.Vector3();
  for (let i = 0; i < 80; i++) { // 0.75 cycles per second at 60 Hz
    step(walk);
    p.applyRenderInterpolation(1);
    p.proceduralFootwear.forEach(({ sole }, j) => {
      sole.updateWorldMatrix(true, false);
      if (!sole.geometry.boundingBox) sole.geometry.computeBoundingBox();
      const box = sole.geometry.boundingBox;
      box.getCenter(point);
      point.y = box.min.y;
      const z = point.applyMatrix4(sole.matrixWorld).z - p.renderPosition.z;
      ranges[j].min = Math.min(ranges[j].min, z);
      ranges[j].max = Math.max(ranges[j].max, z);
    });
    p.restoreRenderPose();
  }
  const sweep = ranges.reduce((sum, { min, max }) => sum + max - min, 0);
  const travel = start - p.pos.z;
  assert.ok(Math.abs(sweep - travel) < .08, `walk travelled ${travel} m for ${sweep} m of shoe travel`);

  for (const [x, y] of [[.3, -.4], [-.5, 0], [.71, .71]]) {
    reset();
    const sample = makeInput({ moveX: x, moveY: y, moveAnalog: true });
    for (let i = 0; i < ticks; i++) step(sample);
    const full = x === .71;
    close(p.walkVelocity.length(), full ? TUNING.walkSpeed : 2.53125);
    close(p.animationIntent.motion.inputs.locomotionWalkBlend, full ? 0 : .75);
  }
  runtime.dispose();
  console.log('PASS ground stride, gait timing, partial stick, diagonals and replay compatibility', { distance, travel, sweep });
}, { levelEntry });
