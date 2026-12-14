// Run the two rail gaps and the tiny return wall in isolation in both views.
// node tools/test-vert-rail-exit.mjs
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ server, scene, level: stock, player: p, CONST, Level, THREE }) => {
  const { findLevel } = await server.ssrLoadModule('/src/level.ts');
  const { RAIL_PIPE, LONG_PIPE, RAIL_CATCH } = await server.ssrLoadModule('/src/levels/side-pipe-lab.ts');
  stock.dispose();
  p.competitionMode = false;
  p.endlessDeaths = true;

  for (const id of ['side-pipe-lab', 'side-pipe-lab-forward']) {
    const forward = id.endsWith('forward');
    const level = new Level(scene, findLevel(id));
    scene.updateMatrixWorld(true);
    p.enterLevel(id);
    function place(x, y, dir, speed) {
      p.respawn(level, true);
      p.resetPosition(level, new THREE.Vector3(x, y, 0), new THREE.Vector3(dir, 0, 0));
      p.speed = speed;
      p.skateOn = true;
      p.invulnTimer = 0;
      p.camDir.set(forward ? 1 : 0, 0, forward ? 0 : -1);
    }
    function step(buttons) {
      const input = makeInput(buttons);
      p.step(CONST.fixedStep, input, level);
      level.update(CONST.fixedStep);
      p.stepDropInPresentation();
      input.consumeEdges();
    }
    const outward = { moveX: forward ? 0 : 1, moveY: forward ? 1 : 0 };

    for (const pipe of [RAIL_PIPE, LONG_PIPE]) {
      const label = id + ' at lip ' + pipe.eastLip;
      place(pipe.cross, pipe.floorY, 1, 20);
      let air = 0, left = false, descending = false;
      for (let k = 0; k < 155 && p.state !== 'grind'; k++) {
        if (air || p.vertAir) air++;
        const before = p.vVel;
        // Tap out of the hang, then tap again outside the eject window.
        step({
          ...outward,
          jumpPressed: air === 3 || air === 25, jumpReleased: air === 7 || air === 28,
          jumpHeld: (air >= 3 && air < 7) || (air >= 25 && air < 28),
          grindPressed: air === 30, grindHeld: air >= 30,
        });
        if (air && p.state === 'air' && !p.vertAir && p.pos.x > pipe.eastLip + .2) left = true;
        if (p.state === 'grind') descending = before < 0;
        if (air) assert.ok(p.freeSkate && !p.isBailing, label + ' keeps the board');
      }
      assert.ok(left, label + ' leaves the wall before contact');
      assert.ok(descending && p.state === 'grind' && p.pos.x > pipe.eastLip + 1, label + ' lands on the rail');
    }

    // Separate the exit decision from the grind input. A missing rail leaves
    // a bare drop, and leaving a wall never presses Grind on the player's behalf.
    const rail = level.rails.find(r => r.bar && Math.abs(r.points[0].x - RAIL_PIPE.eastLip) < 1);
    assert.ok(rail?.grindable);
    for (const route of ['direct', 'no grind', 'missing']) {
      place(RAIL_PIPE.cross, RAIL_PIPE.floorY, 1, 20);
      rail.grindable = route !== 'missing';
      let air = 0, crossed = false;
      for (let k = 0; k < 155; k++) {
        if (air || p.vertAir) air++;
        step(route === 'direct'
          ? { ...outward, grindPressed: air === 30, grindHeld: air >= 30 }
          : { ...outward, jumpPressed: air === 3, jumpHeld: air >= 3 && air < 7, jumpReleased: air === 7 });
        if (p.pos.x > RAIL_PIPE.eastLip + 1) crossed = true;
        if (air && p.state !== 'air') break;
      }
      assert.ok(air, id + ' reached the hang');
      assert.equal(crossed, route === 'no grind', id + ' exit over the gap on ' + route);
      assert.equal(p.state === 'grind', route === 'direct', id + ' catch on ' + route);
    }
    rail.grindable = true;

    // The one-metre west wall could skip the coping in one step, adding a
    // full horizontal launch to the vertical one. Include the recorded speed.
    for (const speed of [21.6, 25.867, 29]) {
      place(RAIL_CATCH.westLip + 1.51186, RAIL_CATCH.floorY, -1, speed);
      let launched = false;
      for (let k = 0; k < 180; k++) {
        step({ jumpHeld: k < 30 });
        if (p.state === 'air') {
          launched = true;
          assert.ok(p.vertAir && p.hangPipe && Math.abs(p.speed) < .01 && p.pos.x >= RAIL_CATCH.westLip - .01,
            id + ' stays above the small wall at ' + speed);
        } else if (launched) break;
      }
      assert.ok(launched && p.grounded && p.freeSkate && !p.isBailing, id + ' returns to the pipe at ' + speed);
    }
    level.dispose();
  }
  console.log('PASS short and long rail exits and small-wall returns in both views');
}, { levelEntry: { id: 'test', name: 'test', data: { v: 1, name: 'test', spawn: [0, 1, 0], killY: -10,
  components: [{ t: 'gate', p: [0, 0, -20] }] } } });
