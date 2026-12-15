// Side Pipe Lab (Forward). A catch ends the spring flight, even if Boneman
// never touched the floor between the trampoline and the lip.
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ server, scene, level: stock, player: p, THREE, CONST }) => {
  const { Level, findLevel } = await server.ssrLoadModule('/src/level.ts');
  const { TRAMPOLINE, LEDGE_A, PERCH } = await server.ssrLoadModule('/src/levels/side-pipe-lab.ts');
  const { Recorder, Replayer } = await server.ssrLoadModule('/src/replay.ts');
  stock.dispose();
  const entry = findLevel('side-pipe-lab-forward');
  const level = new Level(scene, entry);
  level.update(0);
  scene.updateMatrixWorld(true);
  p.competitionMode = false;
  p.enterLevel(entry.id);
  const tick = (moveX = 0, moveY = 0) => {
    p.camDir.set(1, 0, 0);
    p.step(CONST.fixedStep, makeInput({ moveX, moveY }), level);
    level.update(CONST.fixedStep);
    p.commitRenderStep(level);
  };
  const gloves = () => [p.gloveLeft, p.gloveRight].map(g => g.gripSocket.getWorldPosition(new THREE.Vector3()));
  const onLip = (hand, edge) => Math.abs(hand.x - edge.x0) < .003 && Math.abs(hand.y - edge.top - .025) < .003;
  const catchFromSpring = (delay, edge) => {
    p.respawn(level, true, false, { position: new THREE.Vector3(TRAMPOLINE.x0 + 1, TRAMPOLINE.top + .1, 0) });
    p.state = 'air';
    p.grounded = false;
    p.vVel = -3;
    for (let f = 0; f < 10 && !p.launchPresentation; f++) tick();
    assert.ok(p.launchPresentation, 'missed trampoline');
    for (let f = 0; f < delay; f++) tick();
    for (let f = 0; f < 80 && p.state === 'air'; f++) tick(0, 1);
    assert.equal(p.state, 'hang');
    assert.equal(p.ledgePhase, 'grip');
    assert.ok(Math.abs(p.ledgeLip - edge.top) < .001);
    for (let f = 0; f < 45; f++) tick();
    for (const hand of gloves()) {
      assert.ok(onLip(hand, edge), `glove at ${hand.toArray()} missed the edge at ${edge.x0}, ${edge.top}`);
    }
  };
  const traverse = (edge, direction, frames, distance) => {
    const start = p.pos.z;
    const reached = [false, false];
    for (let f = 0; f < frames; f++) {
      const before = gloves();
      tick(direction);
      assert.equal(p.state, 'hang');
      assert.equal(p.ledgePhase, 'grip');
      const after = gloves();
      assert.ok(after.some((hand, i) => hand.distanceTo(before[i]) < .003 && onLip(hand, edge)),
        `both hands slipped on frame ${f}`);
      after.forEach((hand, i) => { if (hand.y > edge.top + .075) reached[i] = true; });
    }
    assert.deepEqual(reached, [true, true], 'both hands must take turns reaching');
    assert.ok(Math.abs(p.pos.z - start - direction * distance) < .005, 'traverse distance changed');
  };
  const recorder = new Recorder(), playback = new Replayer();
  try {
    // Pre-fix recordings use 2.4 m/s. Changing that could put a later
    // pull-up on the opposite side of a platform or obstacle.
    recorder.start(entry.id);
    recorder.record(makeInput());
    playback.begin({ ...recorder.export(), trampolinePolicy: 4 });
    catchFromSpring(29, LEDGE_A);
    for (const direction of [1, -1]) traverse(LEDGE_A, direction, 20, .8);
    playback.end();

    for (const [delay, edge] of [[5, PERCH], [29, LEDGE_A]]) {
      catchFromSpring(delay, edge);
      for (const direction of [-1, 1]) traverse(edge, direction, 60, p.ledgeHands.traverseSpeed);
      for (let f = 0; f < 30; f++) tick();
      assert.equal(p.ledgeHands.reaching, false);
      if (edge === PERCH) {
        tick(0, 1);
        assert.equal(p.ledgePhase, 'climb');
        for (let f = 0; f < 60 && p.state === 'hang'; f++) tick();
        assert.ok(p.grounded && p.pos.x > edge.x0 && Math.abs(p.pos.y - edge.top) < .003);
      } else {
        for (let f = 0; f < 20 && p.state === 'hang'; f++) tick(0, -1);
        assert.equal(p.state, 'air');
        assert.equal(p.trampolineAir, false, 'drop resumed the previous bounce');
      }
    }
    // The underside of the high perch stops a regular bounce halfway
    // through a mounted tuck. The grab starts on that same simulation tick.
    for (const stance of [-1, 1]) {
      p.respawn(level, true, false, {
        position: new THREE.Vector3(TRAMPOLINE.x0 - .55, TRAMPOLINE.top + 3.5, -1.7),
        heading: new THREE.Vector3(1, 0, 0),
      });
      p.stance = stance;
      p.state = 'air';
      p.grounded = false;
      p.freeSkate = p.airFromSkate = p.airMomentum = true;
      p.airGrav = 'board';
      p.speed = 11.5;
      p.vVel = -1;
      const relative = node => node.getWorldPosition(new THREE.Vector3()).sub(p.pos);
      const head = p.animationRig.jointsById.get('head').node;
      for (let f = 0; f < 80 && !p.boardLedge; f++) {
        const turn = p.launchSomersaultProgress, deck = relative(p.boardG), before = relative(head);
        tick();
        if (!p.boardLedge) continue;
        assert.ok(turn > .4 && turn < .65 && p.boardLedge.kind === 'grab', 'missed the inverted catch');
        assert.ok(relative(p.boardG).distanceTo(deck) < .32, 'deck skipped the rest of the flip');
        assert.ok(relative(head).distanceTo(before) < .35, 'head snapped upright at the lip');
      }
      assert.ok(p.boardLedge && !p.launchPresentation);
      for (let f = 0; f < 8; f++) {
        const before = relative(head);
        tick();
        assert.ok(relative(head).distanceTo(before) < .5, 'rider snapped out of the tuck during the reach');
      }
    }
    console.log('PASS Side Pipe Lab spring catches, hand plants, reversals, climb, drop and mounted flip into a ledge grab');
  } finally {
    if (playback.active) playback.end();
    level.dispose();
  }
}, { animationScheme: 'D' });
