import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

// The board rules brought over from the Shopify park, on the three kinds of floor the main game has:
// a park behind its chase camera, a side-scrolling line, and a linear course with the camera behind.
// On all three a board that stops is still stood on, it is turned where it stands, and Circle steps off it.

const floor = (extra = [], more = {}) => ({ id: 'board-rules', name: 'Board rules', data: { v: 1, name: 'Board rules',
  spawn: [0, .12, 0], killY: -30, sky: 'day', ...more,
  components: [{ t: 'platform', p: [0, -.5, 0], s: [400, 1, 400] }, { t: 'gate', p: [150, 0, 150] }, ...extra] } });

await withSkateRuntime(async ({ scene, level: stock, CONST, Level, Player }) => {
  stock.dispose();
  const dt = CONST.fixedStep;
  const run = (entry, script) => {
    const level = new Level(scene, entry); scene.updateMatrixWorld(true);
    const p = new Player(scene); p.rawInput = makeInput(); p.respawn(level, true);
    const input = makeInput();
    /** Hold `over` for `n` steps. `until` ends it early; returns the steps taken. */
    const step = (n, over = {}, until = null) => {
      for (let i = 0; i < n; i++) {
        Object.assign(input, { moveX: 0, moveY: 0, grabHeld: false, inventoryHeld: false, jumpHeld: false }, over);
        p.step(dt, input, level); level.update(dt); input.consumeEdges?.();
        input.jumpPressed = false; input.jumpReleased = false;
        if (until?.()) return i + 1;
      }
      return n;
    };
    /** The main game's own way onto a board from foot: X held with the stick, then let go. */
    const mount = stick => {
      step(30);
      step(1, { jumpHeld: true, jumpPressed: true, ...stick }); step(34, { jumpHeld: true, ...stick });
      step(1, { jumpReleased: true, ...stick }); step(80, stick);
    };
    try { script({ p, level, step, mount }); } finally { level.dispose(); }
  };
  const stopped = p => Math.abs(p.speed) < .05;
  const facing = (p, x, z) => p.axisF.x * x + p.axisF.z * z;

  // ---- A park, behind its chase camera.
  run(floor([], { skatepark: true }), ({ p, level, step }) => {
    assert.equal(level.parkCamera, true, 'a skatepark is seen from the park camera');
    assert.equal(level.mountedStart, true, 'a park starts its rider on the board');
    step(40);
    assert.ok(p.freeSkate && p.parkBoardStanding, 'he waits stood on the board, one foot down');
    step(90, { moveY: 1 });
    assert.ok(p.freeSkate && p.speed > 6, `the stick forward pushes off (${p.speed.toFixed(2)} m/s)`);
    // Rolled out with nothing held: the board stops under him and he stays on it.
    step(1500, {}, () => stopped(p) && p.parkBoardStanding);
    assert.ok(stopped(p), `the board rolls out to a stop (${p.speed.toFixed(2)} m/s)`);
    assert.ok(p.freeSkate && p.parkBoardStanding, 'a board that stops is still stood on');
    step(120);
    assert.ok(p.freeSkate && p.parkBoardStanding, 'and stays stood on for as long as nothing is asked');
    // The stick across the board turns it where it stands.
    const at = p.pos.clone(), was = p.axisF.clone();
    step(45, { moveX: 1 });
    assert.ok(p.pos.distanceTo(at) < .05, `turning on the spot leaves him where he stands (${p.pos.distanceTo(at).toFixed(3)} m)`);
    const turned = Math.acos(Math.max(-1, Math.min(1, facing(p, was.x, was.z)))) * 180 / Math.PI;
    assert.ok(turned > 30, `the stick across the board turns it (${turned.toFixed(1)} degrees)`);
    assert.ok(p.freeSkate && stopped(p), 'and he is still on it, still stopped');
    // L2 holds him where he is against the stick.
    step(60, { inventoryHeld: true, moveY: 1 });
    assert.ok(stopped(p) && p.freeSkate, 'L2 held keeps a stood board where it is');
    // Circle steps off, and off by his own choice he stays off.
    step(60, { grabHeld: true });
    assert.equal(p.freeSkate, false, 'Circle held on a stopped board steps off it');
    step(90);
    assert.equal(p.freeSkate, false, 'off the board by his own choice, he stays off it');
  });

  // A wipeout taken on the board in a park hands the board back.
  run(floor([], { skatepark: true }), ({ p, step }) => {
    step(40); step(90, { moveY: 1 });
    p.bail(false, p.speed, 'balance');
    assert.equal(p.freeSkate, false, 'a wipeout throws him off the board');
    step(900, {}, () => p.freeSkate && p.bailDownT <= 0);
    assert.ok(p.freeSkate, 'a park hands the board back after a wipeout taken on it');
  });

  // A park whose start stands in a turned stretch: the stretch is the way he faces and the way his board
  // points, and he waits that way round until he is asked to go. (His board started pointing up the screen
  // while he faced along the stretch, and he swung round to it in his first moments.)
  for (const [alwaysSkate, how] of [[undefined, 'on the board'], [false, 'on foot']]) {
    run(floor([{ t: 'zone', p: [0, 0, 0], s: [40, 1, 40], dir: 'E' }], { skatepark: true, ...(alwaysSkate === false ? { alwaysSkate } : {}) }), ({ p, step }) => {
      const east = () => Math.cos(p.visualYaw + Math.PI / 2);
      assert.equal(p.freeSkate, alwaysSkate !== false, `a park's start ${how}`);
      assert.ok(facing(p, 1, 0) > .999 && east() > .999, `${how}, a park's turned start faces him and his board along it (board ${facing(p, 1, 0).toFixed(3)}, him ${east().toFixed(3)})`);
      step(60);
      assert.ok(east() > .999 && p.pos.length() < .3, `${how}, he waits facing the way he started (${east().toFixed(3)})`);
      if (alwaysSkate === false) return;
      assert.ok(facing(p, 1, 0) > .999, `his board waits pointing the way he started (${facing(p, 1, 0).toFixed(3)})`);
      // (the park camera is behind the way he faces: up on the stick is along the stretch)
      p.camDir.set(1, 0, 0);
      step(90, { moveY: 1 });
      assert.ok(p.speed > 6 && p.pos.x > 3 && Math.abs(p.pos.z) < .2, `and pushes off along it (${p.pos.x.toFixed(2)}, ${p.pos.z.toFixed(2)})`);
    });
  }

  // ---- A side-scrolling line: the board points up the line or down it.
  run(floor([{ t: 'zone', p: [0, 0, 0], s: [380, 1, 18], dir: 'E', sideOn: true }]), ({ p, level, step, mount }) => {
    assert.equal(level.zoneAt(0, 0)?.line, true, 'the floor is played on one line');
    mount({ moveX: 1 });
    assert.ok(p.freeSkate && facing(p, 1, 0) > .99 && p.speed > 5, 'he rides east along the line');
    // The stick pulled back is the brake. It stops him; it does not turn him, and it does not take the board away.
    step(200, { moveX: -1 });
    assert.ok(stopped(p) && p.freeSkate, 'the pull-back brake stops the board and leaves him on it');
    assert.ok(facing(p, 1, 0) > .99, 'the stick still held from the brake does not turn him round');
    assert.ok(p.parkBoardStanding, 'he stands on the stopped board');
    const stoppedAt = p.pos.x;
    step(30);
    assert.ok(p.freeSkate && Math.abs(p.pos.x - stoppedAt) < .01, 'let go, he waits on the board');
    // Pressed afresh against the board, the stick turns him right round and then pushes the other way.
    const steps = step(200, { moveX: -1 }, () => facing(p, -1, 0) > .99);
    assert.ok(facing(p, -1, 0) > .99, 'a fresh press against the board turns him right round');
    assert.ok(Math.abs(p.pos.x - stoppedAt) < .05, `he turns where he stands (${(p.pos.x - stoppedAt).toFixed(3)} m)`);
    assert.ok(steps * dt > .6 && steps * dt < 2.2, `the turn takes its time, and no more (${(steps * dt).toFixed(2)} s)`);
    step(45, { moveX: -1 });
    assert.ok(p.pos.x < stoppedAt - .5 && p.speed > 3, 'and then pushes off back along the line');
    assert.ok(Math.abs(p.pos.z) < .05, `all of it on the line (${p.pos.z.toFixed(3)} m off it)`);
    // X pushes a stood board off the way it points.
    step(200, { moveX: 1 }); step(20);
    assert.ok(stopped(p) && p.freeSkate && facing(p, -1, 0) > .99, 'braked again, he faces the way he was going');
    step(1, { jumpPressed: true, jumpHeld: true }); step(3, { jumpHeld: true }); step(1, { jumpReleased: true }); step(40);
    assert.ok(p.speed > 3 && facing(p, -1, 0) > .99, 'a tap of X pushes the stood board off the way it points');
    // L2 brakes and holds.
    step(160, { inventoryHeld: true });
    assert.ok(stopped(p) && p.freeSkate && p.parkBoardStanding, 'L2 brakes to a stop on the board');
    const held = p.pos.x;
    step(60, { inventoryHeld: true, moveX: -1 });
    assert.ok(stopped(p) && Math.abs(p.pos.x - held) < .01, 'L2 held keeps him there against the stick');
    step(30); step(40, { grabHeld: true });
    assert.equal(p.freeSkate, false, 'Circle steps off the stopped board');
  });

  // ---- A linear course, camera behind: the stick points across the screen at where he wants to go.
  run(floor(), ({ p, step, mount }) => {
    mount({ moveY: 1 });
    assert.ok(p.freeSkate && facing(p, 0, -1) > .99 && p.speed > 5, 'he rides up the course');
    step(200, { moveY: -1 });
    assert.ok(stopped(p) && p.freeSkate && p.parkBoardStanding, 'the pull-back brake stops the board and leaves him on it');
    assert.ok(facing(p, 0, -1) > .99, 'the stick still held from the brake does not turn him round');
    step(30);
    // The stick to one side: the board turns on the spot until it all but faces the stick, then pushes.
    const at = p.pos.clone();
    let pushedFacing = null;
    step(60, { moveX: 1 }, () => { if (pushedFacing === null && p.speed > .05) pushedFacing = facing(p, 1, 0); return pushedFacing !== null; });
    assert.ok(pushedFacing !== null, 'the stick to one side ends in a push');
    assert.ok(p.pos.distanceTo(at) < .05, 'the board turns before it moves');
    const off = Math.acos(Math.min(1, pushedFacing)) * 180 / Math.PI;
    assert.ok(off < 26, `it pushes once it all but faces the stick (${off.toFixed(1)} degrees off)`);
    step(140);
    step(200, { inventoryHeld: true });
    assert.ok(stopped(p) && p.freeSkate && p.parkBoardStanding, 'L2 brakes to a stop on the board');
    // Toward the camera, pressed afresh: he turns round and goes.
    step(140, { moveY: -1 });
    assert.ok(facing(p, 0, 1) > .9 && p.speed > 3, 'a fresh press toward the camera turns him round and pushes off');
  });

  // ---- A climb that runs out of speed on a pipe wall rolls back down it fakie.
  // On an ordinary pipe the stick still held up the wall is left out of the roll: it neither brakes him nor
  // carves him back up. On a pipe a course crosses from lip to lip it stays in: held there it is the pump.
  const middle = {};
  for (const sideOn of [true, false]) for (const keep of [true, false]) {
    const pipe = { t: 'vertramp', vkind: 'half', ...(sideOn ? { sideOn: true } : {}), p: [0, 40, 0], len: 12, yaw: 0, w: 2.5, rise: 6 };
    run(floor([pipe], { spawn: [0, 40.2, 0] }), ({ p, level, step }) => {
      const what = `${sideOn ? 'a pipe crossed lip to lip' : 'an ordinary pipe'}, the stick ${keep ? 'held' : 'let go'}`;
      step(30);
      assert.equal(level.halfpipes[0].sideOn, sideOn);
      p.freeSkate = true; p.axisF.set(1, 0, 0); p.axisL.set(0, 0, -1); p.speed = 14;
      const stance = p.stance, rolls = () => p.rideRulesView?.rollBack.count ?? 0;
      step(120, { moveX: 1 }, () => rolls() > 0);
      assert.equal(rolls(), 1, `${what}: the climb that ran out of speed rolled back`);
      assert.ok(p.freeSkate && p.grounded && p.pos.y > 42 && p.pos.y < 45.5, `${what}: on the wall, under its lip (y ${p.pos.y.toFixed(2)})`);
      assert.ok(p.stance === -stance && facing(p, -1, 0) > .99, `${what}: riding backwards down the wall, fakie`);
      step(120, keep ? { moveX: 1 } : {}, () => p.pos.x < 0);
      assert.ok(p.pos.x < 0 && p.freeSkate && p.state === 'ride' && p.stance === -stance, `${what}: he rolls back down to the flat, still fakie`);
      middle[`${sideOn}/${keep}`] = p.speed;
    });
  }
  assert.ok(Math.abs(middle['false/true'] - middle['false/false']) < 1e-6,
    `on an ordinary pipe a stick held through the stop is left out of the roll back (${middle['false/true'].toFixed(2)} m/s held, ${middle['false/false'].toFixed(2)} let go)`);
  assert.ok(middle['true/true'] > middle['true/false'] + 1,
    `across a side-on pipe the held stick still pumps (${middle['true/true'].toFixed(2)} m/s held, ${middle['true/false'].toFixed(2)} let go)`);
  assert.ok(Math.abs(middle['true/false'] - middle['false/false']) < 1e-6, 'let go, the two pipes roll him back alike');

  console.log('Board rules passed: a stopped board is stood on, turned on the spot and stepped off, in a park, on a side-scrolling line and on a linear course; ' +
    `a stalled climb rolls back fakie, pumping across a side-on pipe (${middle['true/true'].toFixed(1)} against ${middle['true/false'].toFixed(1)} m/s).`);
});
