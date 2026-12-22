// Side Pipe Lab. Exercise the contact tick (including the zero-time
// collision redraw) and every displayed pose through the first firm grip.
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ server, scene, level: stock, player: p, Level, THREE, CONST }) => {
  const { findLevel } = await server.ssrLoadModule('/src/level.ts');
  const { LADDERS, TRAMPOLINE, PERCH, LIFT1 } = await server.ssrLoadModule('/src/levels/side-pipe-lab.ts');
  const { setLegacyLadderReplay } = await server.ssrLoadModule('/src/boardRulesPolicy.ts');
  stock.dispose();
  const entry = findLevel('side-pipe-lab'), level = new Level(scene, entry);
  scene.updateMatrixWorld(true);
  p.competitionMode = false;
  p.enterLevel(entry.id);
  const dt = CONST.fixedStep;
  const points = ['head', 'hips', 'socket-foot-left', 'socket-foot-right', 'socket-grip-left', 'socket-grip-right']
    .map(name => p.group.getObjectByName(name));
  const pose = () => ({
    turn: points[0].getWorldQuaternion(new THREE.Quaternion()).normalize(),
    at: points.map(node => node.getWorldPosition(new THREE.Vector3())),
  });
  function start(x, y, vy, speed, yaw, board = false) {
    const position = new THREE.Vector3(x, y, 0);
    const heading = new THREE.Vector3(board ? -1 : 1, 0, 0);
    p.respawn(level, true, true, { position, heading });
    p.pos.copy(position);
    p.prevPos.copy(position);
    p.state = vy ? 'air' : 'ride';
    p.grounded = !vy;
    p.freeSkate = board;
    p.stance = -1;
    p.visualYaw = yaw;
    p.vVel = vy;
    p.speed = speed;
    p.walkVelocity.set(speed, 0, 0);
    p.airPeakY = y + 1;
    if (board) {
      p.axisF.copy(heading);
      p.axisL.set(0, 0, -1);
      p.sidePose = p.deckPose = p.skatePose = 1;
    }
  }
  function run(name, frame, jumps, stick, clip, check, limit, through = 15, before = 1) {
    let previous, peak = 0, angle = 0;
    for (let i = 0; i <= frame + through; i++) {
      const [moveX, moveY = 0] = stick(i);
      const input = p.rawInput = makeInput({ moveX, moveY,
        jumpHeld: jumps.some(([down, up]) => i >= down && i < up),
        jumpPressed: jumps.some(([down]) => i === down), jumpReleased: jumps.some(([, up]) => i === up) });
      p.restoreRenderPose();
      p.beginFixedStep();
      p.camDir.set(0, 0, -1);
      p.step(dt, input, level);
      level.update(dt);
      p.commitRenderStep(level);
      if (i < frame - before) continue;
      const current = pose();
      if (i === frame - 1) assert.equal(p.animationRuntime.activeClipId, clip, name);
      if (previous) {
        const delta = current.at.map((point, j) => point.distanceTo(previous.at[j]));
        const turn = THREE.MathUtils.radToDeg(current.turn.angleTo(previous.turn));
        peak = Math.max(peak, ...delta);
        angle = Math.max(angle, turn);
        assert.ok(delta[0] < .43 && delta[1] < .4 && turn < 26, name + ' body jumped on tick ' + i);
        check(i - frame, current, delta);
      }
      previous = current;
    }
    assert.ok(peak < limit, name + ' limb skipped ' + peak.toFixed(3) + ' m');
    console.log(name, 'max step', peak.toFixed(3), 'm, head turn', angle.toFixed(1), 'degrees');
  }
  function grip(edge, top, normal, ladder) {
    const legs = ['knee-left', 'knee-right', 'ankle-left', 'ankle-right'].map(name => p.group.getObjectByName(name));
    return (age, current) => {
      // Both landings are half-metre slabs. Check the approach, including
      // the very last airborne pose, as well as the blended grip.
      const gap = point => normal * (point.x - edge);
      const lower = [...current.at.slice(2, 4), ...legs.map(node => node.getWorldPosition(new THREE.Vector3()))];
      for (const point of lower) {
        assert.ok(gap(point) > .1 || point.y < top - .62, 'leg crossed the slab at ' + age);
      }
      if (age <= 5) assert.ok(gap(current.at[0]) > .3 && gap(current.at[1]) > .3, 'body entered the ledge at ' + age);
      if (ladder) {
        // Approaching from below can line up the skull with the top bar.
        // Keep the side reach on the open part of the deck, even in the
        // older recording where the jump skips automatic rung catches.
        const depth = pt => pt.clone().sub(ladder.anchor).dot(ladder.out);
        assert.ok(depth(current.at[0]) > .5, 'brow crossed the steel post at ' + age);
        if (age >= 9) for (const hand of current.at.slice(4))
          assert.ok(depth(hand) > .4, 'caught the post instead of the lip');
      }
      if (age < 0) return assert.equal(p.state, 'air');
      assert.equal(p.state, 'hang');
      assert.equal(p.ledgePhase, 'grip');
      if (age >= 9) for (const hand of current.at.slice(4)) {
        assert.ok(Math.abs(hand.x - edge) < .004 && Math.abs(hand.y - top - .025) < .004, 'lost the lip');
      }
    };
  }
  try {
    // The recorded approaches predate automatic airborne ladder grabs.
    setLegacyLadderReplay(true);
    // Turn across the shaft on the second rise. The charge's inertia
    // outlives the jump and must not expose the raw hanging pose.
    start(LADDERS.fixed, LADDERS.floor + .41, -20.37, 0, 0);
    const post = level.ladders.find(l => l.anchor.x === LADDERS.fixed);
    assert.ok(post);
    run('Double jump', 37, [[0, 7], [20, 26], [31, 35]], i => [i >= 33 && i < 50 ? -1 : 0],
      'player.double-jump', grip(LADDERS.fixed - .73, LADDERS.top, 1, post), .52, 15, 8);

    start(TRAMPOLINE.x1 - 1.39, TRAMPOLINE.top + .05, -22, 9, -Math.PI / 2);
    run('Spring catch', 30, [], () => [1], 'player.launch-rise', grip(PERCH.x0, PERCH.top, -1), .43, 15, 8);

    // The same approach with Jump held earns enough height to clear the
    // landing. Keep the directional somersault on that higher arc.
    start(TRAMPOLINE.x1 - 1.39, TRAMPOLINE.top + .05, -22, 9, -Math.PI / 2);
    run('High spring', 21, [[-1, 40]], () => [1], 'player.launch-rise',
      () => assert.ok(p.launchSomersaultProgress > 0, 'open rise lost its turn'), .53, 3);

    // Earlier recordings reach this ladder after jumping off the board.
    // The visible rider still includes the deck release overlay.
    start(LADDERS.rope + .27, LADDERS.floor, 0, .766, Math.PI / 2, true);
    run('Ejection to ladder', 30, [[1, 8], [13, 16], [22, 26]], i => [i < 3 ? 1 : 0, i >= 30 ? 1 : 0],
      'player.native-air-jump', () => assert.ok(p.state === 'rope' && p.ladderGrip), .38);
    setLegacyLadderReplay(false);

    // A short hop beside the top of the rising lift enters a tall climb.
    // Both shoes are still airborne when the step's contact solver starts.
    level.time = 17618 * dt;
    level.update(dt);
    start(LIFT1.x0 + 2, .762, 0, 0, -Math.PI / 2);
    run('Hop to climb', 82, [[4, 13], [22, 28], [72, 77], [92, 98]], i => [i >= 29 ? 1 : 0], 'player.jump',
      (age, _, delta) => {
        if (age === 0) assert.ok(Math.max(delta[2], delta[3]) < .15, 'both feet snapped to the wall');
        // The 33rd tick of the recorded climb already carries the first
        // walking step. A lower drawn pelvis must not delay that step.
        if (age < 32) assert.equal(p.animationRuntime.activeClipId, 'player.vert-climb');
        else {
          assert.equal(p.state, 'ride');
          assert.ok(p.grounded && p.speed > 0 && p.pos.x > LIFT1.x1 + .92);
        }
      }, .55, 32);
  } finally {
    setLegacyLadderReplay(false);
    level.dispose();
  }
}, { animationScheme: 'D' });
