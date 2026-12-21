import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ THREE, server, player, level, CONST, TUNING }) => {
  const { BailObstruction } = await server.ssrLoadModule('/src/character/bailObstruction.ts');
  const { BailTrial } = await server.ssrLoadModule('/src/bailLab/trials.ts');
  const { groundSpeedForGait } = await server.ssrLoadModule('/src/animation/locomotionBlend.ts');
  const step = CONST.fixedStep, detector = new BailObstruction();
  const root = new THREE.Vector3(), centre = new THREE.Vector3(0, .8, .25);
  const carrier = new THREE.Object3D();

  // A solver can report several metres per second even as a wood rail holds
  // the bent torso still. The actual movement relative to the floor decides.
  for (const movingSupport of [false, true]) {
    detector.reset();
    for (let i = 0; i < 80; i++) {
      carrier.position.set(0, movingSupport ? i * .025 : 0, 0);
      carrier.rotation.y = movingSupport ? .02 * i : 0;
      carrier.updateMatrixWorld();
      root.set(.3, 0, 0).applyMatrix4(carrier.matrixWorld);
      centre.set(.24, .9, .04 * Math.sin(i)).applyMatrix4(carrier.matrixWorld);
      const pinned = detector.stalled(step, root, centre, -.94, carrier, true, 1, false);
      if (i < 38) assert.ok(!pinned, 'short contact unlocked the fall');
      if (i >= 59) assert.ok(pinned, 'supported stationary torso never unlocked');
    }
  }
  for (const kind of ['sliding', 'tumbling', 'falling', 'losing support']) {
    detector.reset();
    for (let i = 0; i < 180; i++) {
      root.set(kind === 'sliding' ? i * .012 : 0, kind === 'falling' ? -i * .02 : 0, 0);
      centre.copy(root).y += .8;
      const upright = kind === 'tumbling' ? Math.sin(i * .12) : -.8;
      assert.ok(!detector.stalled(step, root, centre, upright, undefined,
        kind !== 'falling' && !(kind === 'losing support' && i % 25 === 24), 1, true), kind);
    }
  }

  const trial = new BailTrial(player, level, 'boardwalk');
  // Approach the seaward rope on the Beachside cargo pier at Z = -61.1. The
  // collision releases the moving rider with the production animation, bone
  // axes and scenery. Once pinned, he must rise with the controls neutral.
  player.bailPhysics = 'active';
  trial.reset('boardwalk');
  const passive = makeInput({});
  player.rawInput = passive;
  const livesAtRail = player.lives;
  const point = new THREE.Vector3();
  const joints = player.ragdollPoseJoints();
  const heights = () => [0, 1, 10, 13].map(part => joints[part].getWorldPosition(point).y);
  let previousHeight, rise, verticalStep;
  let restored = -1;
  for (let tick = 0; tick < 245; tick++) {
    trial.tick(step, passive);
    if (player.isBailing) {
      if (!rise && player.bailRecoverT >= 0) {
        const rig = player.articulated;
        rise = { tick, perched: rig.riseHipHeight - rig.riseStand, blocked: player.bailObstruction.seconds,
          ordinaryRise: rig.body.behavior.ready, mode: rig.riseMode };
      }
      previousHeight = heights();
    } else if (previousHeight) {
      restored = tick;
      verticalStep = heights().map((height, i) => Math.abs(height - previousHeight[i]));
      break;
    }
  }
  assert.ok(rise && restored > rise.tick, 'supported rail pin never relinquished the rider');
  assert.ok(rise.blocked >= .94 && !rise.ordinaryRise, 'the approach missed passive obstruction recovery');
  assert.ok(rise.perched > .2 && rise.mode !== 'crouch', 'the rail did not hold the fallen hips above standing height');
  assert.ok(Math.max(...verticalStep) < .05, `pelvis, head or ankle jumped vertically at handoff: ${verticalStep}`);
  assert.ok(player.grounded && player.state === 'ride' && player.groundHit?.name === 'wood');
  const railExit = player.pos.clone();
  passive.moveX = -1;
  // A fresh walk now covers 0.87 m in half a second. Check every step
  // against the ordinary walk-to-run curve, including the first input
  // after recovery. A delayed release from the rail must fail here.
  const rampTicks = Math.ceil(TUNING.walkRampTime / step);
  for (let tick = 1; tick <= rampTicks; tick++) {
    const before = player.pos.x;
    trial.tick(step, passive);
    const gait = Math.min(1, tick * step / TUNING.walkRampTime);
    const inland = groundSpeedForGait(gait) * TUNING.walkSpeed * player.axisL.x * step;
    assert.ok(player.grounded && Math.abs(before - player.pos.x - inland) < .002,
      `rail interfered with the recovered stride on step ${tick}`);
  }
  assert.ok(player.grounded && player.pos.x < railExit.x - 1, 'could not steer inland from the rope');
  passive.moveX = 0;
  for (let tick = 0; tick < 45; tick++) trial.tick(step, passive);
  assert.ok(player.walkVelocity.length() < .01 && player.grounded, 'the recovered rider kept moving after release');
  assert.equal(player.lives, livesAtRail);
  console.log('perched rail, recovery / control steps', rise.tick, restored,
    'hip excess', rise.perched.toFixed(2), 'm, largest handoff step', Math.max(...verticalStep).toFixed(3), 'm');

  for (const mode of ['classic', 'active']) {
    player.bailPhysics = mode;
    trial.reset('boardwalk');
    const input = makeInput({});
    player.rawInput = input;
    const lives = player.lives;
    let contact = -1, restored = -1;
    for (let tick = 0; tick < 245; tick++) {
      trial.tick(step, input);
      if (player.isBailing && contact < 0) contact = tick;
      if (!player.isBailing && contact >= 0) { restored = tick; break; }
    }
    assert.ok(contact >= 0 && contact < 20, mode + ' failed to hit the real Beachside rope');
    assert.ok(restored > contact, mode + ' never regained control at the rail');
    assert.equal(player.lives, lives);
    assert.ok(player.grounded && player.state === 'ride' && player.groundHit?.name === 'wood');
    assert.ok(Math.abs(player.pos.x + 13.48) < 5 && Math.abs(player.pos.z + 61.1) < 6, 'recovery left the boardwalk');
    const before = player.pos.clone();
    input.moveY = -1;
    for (let tick = 0; tick < 45; tick++) trial.tick(step, input);
    assert.ok(player.pos.distanceTo(before) > .5, 'restored player could not leave under own input');
    console.log(mode, 'boardwalk impact', contact, 'restored', restored, 'walked', player.pos.distanceTo(before).toFixed(2), 'm');
  }
}, { animationScheme: 'D', levelEntry: { id: 'beachfront', name: 'Beachside Run' } });
