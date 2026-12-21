import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

// The board rules brought over from the Shopify park, on the three kinds of floor the main game has:
// a park behind its chase camera, a side-scrolling line, and a linear course with the camera behind.
// On all three a board that stops is still stood on, it is turned where it stands, and Circle steps off it.
// A stick held through a stop turns him but pushes nothing off; a fresh press does. A climb that runs out of
// speed rolls back fakie, on a hill as on a pipe, unless the stick is pushing him up a runnable slope.
// Separately, a grind caught pathetically slowly up a sloped rail slides back down it.

const floor = (extra = [], more = {}) => ({ id: 'board-rules', name: 'Board rules', data: { v: 1, name: 'Board rules',
  spawn: [0, .12, 0], killY: -30, sky: 'day', ...more,
  components: [{ t: 'platform', p: [0, -.5, 0], s: [400, 1, 400] }, { t: 'gate', p: [150, 0, 150] }, ...extra] } });

await withSkateRuntime(async ({ scene, level: stock, CONST, TUNING, Level, Player, server }) => {
  stock.dispose();
  // What the stood board sounds like: Shopify skate's own one-shots for the push, the deck set down, the pivot's scuff.
  const { sfx } = await server.ssrLoadModule('/src/audio.ts');
  const heard = [], play = sfx.play.bind(sfx);
  sfx.play = (name, ...rest) => { heard.push(name); return play(name, ...rest); };
  const since = (mark, kind) => heard.slice(mark).filter(name => name.startsWith(kind)).length;
  const dt = CONST.fixedStep;
  const run = (entry, script) => {
    const level = new Level(scene, entry); scene.updateMatrixWorld(true);
    const p = new Player(scene); p.rawInput = makeInput(); p.respawn(level, true);
    const input = makeInput();
    /** Hold `over` for `n` steps. `until` ends it early; returns the steps taken. */
    const step = (n, over = {}, until = null) => {
      for (let i = 0; i < n; i++) {
        Object.assign(input, { moveX: 0, moveY: 0, grabHeld: false, brakeHeld: false, jumpHeld: false }, over);
        p.step(dt, input, level); level.update(dt); input.consumeEdges?.();
        input.jumpPressed = false; input.jumpReleased = false;
        if (until?.()) return i + 1;
      }
      return n;
    };
    /** The main game's own way onto a board from foot: X held with the stick, then let go. */
    const mount = (stick, rollout = stick) => {
      step(30);
      step(1, { jumpHeld: true, jumpPressed: true, ...stick }); step(34, { jumpHeld: true, ...stick });
      step(1, { jumpReleased: true, ...rollout }); step(80, rollout);
    };
    try { script({ p, level, step, mount }); } finally { level.dispose(); }
  };
  const stopped = p => Math.abs(p.speed) < .05;
  const facing = (p, x, z) => p.axisF.x * x + p.axisF.z * z;

  // ---- A park, behind its chase camera.
  run(floor([], { skatepark: true }), ({ p, level, step }) => {
    assert.equal(level.parkCamera, true, 'a skatepark is seen from the park camera');
    assert.equal(level.mountedStart, true, 'a park starts its rider on the board');
    assert.ok(p.parkBoardStanding, 'already at rest before the first input');
    let mark = heard.length;
    step(40);
    assert.ok(p.freeSkate && p.parkBoardStanding, 'he waits stood on the board, one foot down');
    assert.equal(since(mark, 'boardDown'), 0, 'arriving stood on the board makes no sound');
    assert.equal(since(mark, 'concrete.walk'), 0, 'the shoe is already planted at spawn');
    mark = heard.length;
    step(90, { moveY: 1 });
    assert.ok(p.freeSkate && p.speed > 6, `the stick forward pushes off (${p.speed.toFixed(2)} m/s)`);
    assert.equal(since(mark, 'boardPush'), 1, 'the push off is heard, once');
    mark = heard.length;
    // Rolled out with nothing held: Shopify's long coast, and then the board stops under him and he stays on it.
    const coast = step(2400, {}, () => stopped(p) && p.parkBoardStanding);
    assert.ok(coast * dt > 15, `the board coasts a long way before it stops, as in the Shopify park (${(coast * dt).toFixed(1)} s)`);
    assert.ok(stopped(p), `the board rolls out to a stop (${p.speed.toFixed(2)} m/s)`);
    assert.ok(p.freeSkate && p.parkBoardStanding, 'a board that stops is still stood on');
    assert.equal(since(mark, 'boardDown'), 1, 'his foot putting the tail down is heard as the board stops');
    step(120);
    assert.ok(p.freeSkate && p.parkBoardStanding, 'and stays stood on for as long as nothing is asked');
    // The stick across the board turns it where it stands.
    const at = p.pos.clone(), was = p.axisF.clone();
    mark = heard.length;
    step(45, { moveX: 1 });
    step(20);
    assert.ok(since(mark, 'boardScuff') >= 1, `the pivot scuffs round on the griptape (${heard.slice(mark).join(', ')})`);
    assert.equal(since(mark, 'boardDown'), 1, 'and the nose is heard set down when it has come round');
    assert.ok(p.pos.distanceTo(at) < .05, `turning on the spot leaves him where he stands (${p.pos.distanceTo(at).toFixed(3)} m)`);
    const turned = Math.acos(Math.max(-1, Math.min(1, facing(p, was.x, was.z)))) * 180 / Math.PI;
    assert.ok(turned > 30, `the stick across the board turns it (${turned.toFixed(1)} degrees)`);
    assert.ok(p.freeSkate && stopped(p), 'and he is still on it, still stopped');
    // L2 holds him where he is against the stick.
    step(60, { brakeHeld: true, moveY: 1 });
    assert.ok(stopped(p) && p.freeSkate, 'L2 held keeps a stood board where it is');
    // Circle steps off, and off by his own choice he stays off.
    mark = heard.length;
    step(60, { grabHeld: true });
    assert.equal(p.freeSkate, false, 'Circle held on a stopped board steps off it');
    assert.ok(since(mark, 'boardDown') === 1 && since(mark, 'concrete.walk') >= 1, `stepping off is heard: the nose down and his foot (${heard.slice(mark).join(', ')})`);
    step(90);
    assert.equal(p.freeSkate, false, 'off the board by his own choice, he stays off it');
  });

  // A wipeout taken on the board in a park: he gets up on foot, as on the Shopify page, and X with the stick
  // puts him back on it. Abandon ship works in a judged competition run, and a huge drop bails him on any level.
  run(floor([], { skatepark: true, hugeDropBail: false }), ({ p, level, step, mount }) => {
    step(40); step(90, { moveY: 1 });
    p.bail(p.speed, 'balance');
    assert.equal(p.freeSkate, false, 'a wipeout throws him off the board');
    step(900, {}, () => p.bailDownT <= 0 && !p.isBailing);
    step(60);
    assert.equal(p.freeSkate, false, 'he gets up from a wipeout on foot, and nothing hands the board back');
    mount({ moveY: 1 });
    assert.ok(p.freeSkate, 'X held with the stick puts him back on the board');
    p.competitionMode = true;
    assert.equal(p.boardAbandonAllowed, true, 'abandon ship works in a judged competition run');
    p.competitionMode = false;
    assert.equal(level.hugeDropBail, false);
    assert.equal(p.fallBails(level), true, 'a huge drop bails him here as on every level, whatever the level says');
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

  // The spin axis belongs to the launch, including grabs and an air
  // crossing the end of the side view. Old takes still use horizontal.
  const { Recorder, Replayer, isReplayFile } = await server.ssrLoadModule('/src/replay.ts');
  const recorder = new Recorder(), playback = new Replayer();
  recorder.start('board-rules'); recorder.record(makeInput({ moveY: 1 }));
  const take = recorder.export();
  const { legacyBoardClimbReplay, legacyContactReplay } = await server.ssrLoadModule('/src/boardRulesPolicy.ts');
  assert.equal(take.contactMotionPolicy, 1);
  assert.equal(isReplayFile({ ...take, contactMotionPolicy: 2 }), false);
  // A player could retune the shared threshold during an old take.
  const liveSpeeds = [TUNING.smashSpeed, TUNING.tntSmashSpeed];
  playback.begin({ ...take, contactMotionPolicy: undefined,
    tuning: { ...take.tuning, smashSpeed: 12.5 }, tuningChanges: [[0, 'smashSpeed', 10]] });
  try {
    assert.equal(legacyContactReplay(), true);
    assert.deepEqual([TUNING.smashSpeed, TUNING.tntSmashSpeed], [12.5, 12.5]);
    playback.feed(makeInput());
    assert.deepEqual([TUNING.smashSpeed, TUNING.tntSmashSpeed], [10, 10]);
  } finally { playback.end(); }
  assert.equal(legacyContactReplay(), false);
  assert.deepEqual([TUNING.smashSpeed, TUNING.tntSmashSpeed], liveSpeeds);
  assert.equal(take.boardClimbPolicy, 1);
  assert.equal(isReplayFile({ ...take, boardClimbPolicy: 2 }), false);
  assert.equal(take.sideSpinPolicy, 1);
  assert.equal(isReplayFile({ ...take, sideSpinPolicy: 2 }), false);
  // The camera is looking at the rolling rider from the front. Up brakes.
  // While the camera comes round behind, the same hold must finish the stop
  // without turning into a push. Previous recordings still carve through it.
  for (const policy of [3, 4, 5]) {
    playback.begin({ ...take, boardRulesPolicy: policy });
    try {
      run(floor([], { skatepark: true }), ({ p, step }) => {
        step(90, { moveY: 1 });
        const speed = p.speed;
        assert.ok(speed > 6 && facing(p, 0, -1) > .999);
        p.camDir.set(0, 0, 1);
        step(1, { moveY: 1 });
        if (policy === 3) {
          assert.ok(!p.parkRidePose.braking && Math.abs(p.axisF.x) > .01, 'old take lost its reverse carve');
          return;
        }
        assert.ok(p.parkRidePose.braking && p.speed < speed, 'up should brake travel toward the camera');
        p.camDir.set(0, 0, -1);
        step(120, { moveY: 1 });
        assert.ok(stopped(p) && p.parkBoardStanding && facing(p, 0, -1) > .999, 'held brake became a push or turn');
        step(1);
        step(60, { moveY: 1 });
        assert.ok(p.speed > 3, 'a fresh push should release the brake');
      });
    } finally { playback.end(); }
  }

  const zone = dir => ({ t: 'zone', p: [0, 0, 0], s: [380, 1, 18], dir, sideOn: true });
  for (const dir of ['E', 'W']) {
    run(floor([zone(dir)]), ({ p, level, step, mount }) => {
      const moveX = dir === 'E' ? 1 : -1;
      mount({ moveX });
      p.chargeTimer = .4; p.chargedJump(dt);
      assert.ok(p.airFromSkate && p.state === 'air');
      step(3, { moveX }); step(2, { moveX: -moveX, moveY: .29 });
      assert.equal(p.grabSpinAngle, 0, 'travel and stick drift do not start a spin');
      level.zones.length = 0;
      step(3, { moveX, moveY: 1 });
      assert.ok(p.grabSpinAngle < 0, 'up turns on the way out of a side view');
      step(7, { moveY: -1, grabHeld: true });
      assert.ok(p.grabPhase !== 'none' && p.grabSpinAngle > 0, 'down rotates a grab the other way');
    });
  }
  for (const legacy of [true, false]) {
    playback.begin(legacy ? { ...take, sideSpinPolicy: undefined, boardClimbPolicy: undefined } : take);
    try {
      assert.equal(legacyBoardClimbReplay(), legacy);
      run(floor(legacy ? [zone('E')] : []), ({ p, step, mount }) => {
        // Holding right through the setup ollie spins the legacy rider into a bail.
        mount(legacy ? { moveX: 1 } : { moveY: 1 }, {});
        assert.ok(p.freeSkate && p.grounded && !p.isBailing, 'begin the spin check riding');
        p.chargeTimer = .4; p.chargedJump(dt);
        step(3, { moveY: 1 });
        assert.equal(p.grabSpinAngle, 0, 'forward travel or a legacy take keeps its original axis');
        step(3, { moveX: -1 });
        assert.ok(p.grabSpinAngle > 0, 'left still rotates');
      });
    } finally { playback.end(); }
    assert.equal(legacyBoardClimbReplay(), false);
  }

  // A pipe can be seen across its section even outside a travel zone.
  run(floor([{ t: 'vertramp', vkind: 'half', sideOn: true, p: [0, 40, 0], len: 12, yaw: 0, w: 2.5, rise: 3.5 }],
    { spawn: [0, 40.2, 0] }), ({ p, step }) => {
    step(30);
    p.freeSkate = true; p.axisF.set(1, 0, 0); p.axisL.set(0, 0, -1); p.speed = 20;
    step(120, { moveX: 1 }, () => p.pipeHang);
    assert.ok(p.pipeHang && p.vertAir, 'the pump launches a hang');
    step(3, { moveX: -1 });
    assert.equal(p.grabSpinAngle, 0, 'reversing travel in the hang is still horizontal');
    step(3, { moveY: -1 });
    assert.ok(p.grabSpinAngle > 0, 'down spins the hang');
  });

  // ---- A side-scrolling line: the board points up the line or down it.
  run(floor([{ t: 'zone', p: [0, 0, 0], s: [380, 1, 18], dir: 'E', sideOn: true }]), ({ p, level, step, mount }) => {
    assert.equal(level.zoneAt(0, 0)?.line, true, 'the floor is played on one line');
    mount({ moveX: 1 });
    assert.ok(p.freeSkate && facing(p, 1, 0) > .99 && p.speed > 5, 'he rides east along the line');
    // The stick pulled back is the brake. It stops him and leaves him on the board; held on, it turns him right
    // round where he stands, quickly, and pushes nothing off.
    let stoppedAt = null, stopStep = 0, turnStart = 0, n = 0;
    step(400, { moveX: -1 }, () => {
      n++;
      if (stoppedAt === null && stopped(p)) { stoppedAt = p.pos.x; stopStep = n; assert.ok(facing(p, 1, 0) > .99, 'he stops facing the way he was going'); }
      if (stoppedAt !== null && !turnStart && facing(p, 1, 0) < .999) turnStart = n;
      return stoppedAt !== null && facing(p, -1, 0) > .99;
    });
    assert.ok(stoppedAt !== null && stopped(p) && p.freeSkate, 'the pull-back brake stops the board and leaves him on it');
    assert.ok(facing(p, -1, 0) > .99, 'the stick held on from the brake turns him right round');
    assert.ok(Math.abs(p.pos.x - stoppedAt) < .05, `he turns where he stands (${(p.pos.x - stoppedAt).toFixed(3)} m)`);
    const grace = (turnStart - stopStep) * dt, turnRound = (n - turnStart) * dt;
    assert.ok(grace > .05 && grace < .2, `he stands a moment before the held stick turns him (${grace.toFixed(2)} s)`);
    assert.ok(turnRound > TUNING.boardTurnRound * .8 && turnRound < TUNING.boardTurnRound + .05,
      `the turn takes the tuner's turn-round time (${turnRound.toFixed(2)} s, tuned ${TUNING.boardTurnRound} s)`);
    step(60, { moveX: -1 });
    assert.ok(stopped(p) && p.freeSkate && p.parkBoardStanding && Math.abs(p.pos.x - stoppedAt) < .05, 'still held, it pushes nothing off');
    // Let go and pressed afresh, the stick pushes him off along the line.
    step(10);
    step(45, { moveX: -1 });
    assert.ok(p.pos.x < stoppedAt - .5 && p.speed > 3, 'pressed afresh, it pushes him off back along the line');
    assert.ok(Math.abs(p.pos.z) < .05, `all of it on the line (${p.pos.z.toFixed(3)} m off it)`);
    // Braked and let go, a fresh press against the board turns him right round and then pushes the other way.
    step(400, { moveX: 1 }, () => stopped(p)); step(20);
    assert.ok(stopped(p) && p.freeSkate && facing(p, -1, 0) > .99, 'braked and let go, he faces the way he was going');
    const freshAt = p.pos.x;
    step(200, { moveX: 1 }, () => facing(p, 1, 0) > .99 && p.speed > .5);
    step(45, { moveX: 1 });
    assert.ok(facing(p, 1, 0) > .99 && p.pos.x > freshAt + .5 && p.speed > 3, 'a fresh press against the board turns him round and pushes off');
    // X pushes a stood board off the way it points.
    step(400, { moveX: -1 }, () => stopped(p)); step(40);
    assert.ok(p.parkBoardStanding, 'he stands on the stopped board');
    assert.ok(stopped(p) && p.freeSkate && facing(p, 1, 0) > .99, 'braked again, he faces the way he was going');
    step(1, { jumpPressed: true, jumpHeld: true }); step(3, { jumpHeld: true }); step(1, { jumpReleased: true }); step(40);
    assert.ok(p.speed > 3 && facing(p, 1, 0) > .99, 'a tap of X pushes the stood board off the way it points');
    // L2 brakes and holds.
    step(160, { brakeHeld: true });
    assert.ok(stopped(p) && p.freeSkate && p.parkBoardStanding, 'L2 brakes to a stop on the board');
    const held = p.pos.x;
    step(60, { brakeHeld: true, moveX: 1 });
    assert.ok(stopped(p) && Math.abs(p.pos.x - held) < .01, 'L2 held keeps him there against the stick');
    step(30); step(40, { grabHeld: true });
    assert.equal(p.freeSkate, false, 'Circle steps off the stopped board');
  });

  // ---- A linear course, camera behind: the stick points across the screen at where he wants to go.
  run(floor(), ({ p, step, mount }) => {
    mount({ moveY: 1 });
    assert.ok(p.freeSkate && facing(p, 0, -1) > .99 && p.speed > 5, 'he rides up the course');
    let braked = null;
    step(400, { moveY: -1 }, () => {
      if (braked || !stopped(p)) return false;
      braked = p.pos.clone();
      assert.ok(facing(p, 0, -1) > .99, 'he stops facing the way he was going');
      return true;
    });
    assert.ok(braked && p.freeSkate, 'the pull-back brake stops the board and leaves him on it');
    step(200, { moveY: -1 });
    assert.ok(p.parkBoardStanding, 'he stands on the stopped board');
    assert.ok(facing(p, 0, 1) > .9 && stopped(p) && p.pos.distanceTo(braked) < .05,
      `held on, the stick from the brake turns him round toward it and pushes nothing off (${facing(p, 0, 1).toFixed(3)})`);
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
    step(200, { brakeHeld: true });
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

  // Standing on a stopped board needs a gentle slope. Pushing only needs
  // running grip. Keep the old 30-degree stall for recorded runs.
  for (const [deg, effort, legacy = false] of [
    [15, 1], [15, 0], [30, 1], [30, 1, true], [55, 1], [55, .2], [76, 1],
  ]) {
    const len = 30, rise = len * Math.tan(deg * Math.PI / 180);
    if (legacy) playback.begin({ ...take, boardRulesPolicy: 4 });
    run(floor([{ t: 'ramp', p: [0, 0, -15], len, rise, w: 12, edgeGrinding: false }]), ({ p, step }) => {
      const what = `${deg} degree hill, input ${effort}, legacy ${legacy}`;
      step(30);
      p.freeSkate = true; p.axisF.set(0, 0, -1); p.axisL.set(-1, 0, 0); p.speed = 6;
      const stance = p.stance, rolls = () => p.rideRulesView?.rollBack.count ?? 0;
      let least = Infinity;
      step(1200, { moveY: effort }, () => {
        if (p.pos.z < -3 && p.pos.z > -27) least = Math.min(least, p.speed);
        return rolls() > 0 || p.pos.z < -28;
      });
      if (!legacy && deg < 76 && effort === 1) {
        assert.ok(p.pos.z < -28 && rolls() === 0, `${what}: he climbs it to the top (z ${p.pos.z.toFixed(2)})`);
        assert.ok(least >= TUNING.climbHoldSpeed - .05, `${what}: never slower than the held climb speed (${least.toFixed(2)} m/s)`);
        return;
      }
      assert.equal(rolls(), 1, `${what}: the climb that ran out of speed rolled back`);
      assert.ok(p.freeSkate && p.stance === -stance, `${what}: on the board, fakie`);
      step(20);
      assert.ok(facing(p, 0, 1) > .9 && p.speed > .3 && !p.parkBoardStanding, `${what}: rolling back down the hill, not stood (${p.speed.toFixed(2)} m/s)`);
      step(600, {}, () => p.pos.z > 1);
      assert.ok(p.pos.z > 1 && p.freeSkate && p.state === 'ride' && p.stance === -stance, `${what}: down on the flat, still on the board, fakie`);
    });
    if (legacy) playback.end();
  }

  // Resume the push just before a stall. The real board speed must
  // recover immediately, even when the rollback helper is slowing it.
  run(floor([{ t: 'ramp', p: [0, 0, -10], len: 20, rise: 28, w: 12, edgeGrinding: false }]), ({p, step}) => {
    step(30);
    p.freeSkate = true; p.axisF.set(0, 0, -1); p.axisL.set(-1, 0, 0); p.speed = 6;
    step(60, { moveY: 1 });
    const stance = p.stance;
    step(20, {}, () => p.speed < 1);
    assert.ok(p.speed < 1 && p.stance === stance);
    step(1, { moveY: 1 });
    assert.ok(p.speed >= TUNING.climbHoldSpeed && p.stance === stance, 'pushing again saves a slow climb');
    step(40, { jumpHeld: true }, () => p.stance !== stance);
    assert.equal(p.stance, -stance, 'X alone cannot prop up a steep climb');
  });

  // ---- A sloped rail. Caught pathetically slowly, a climbing grind stalls and slides back down; caught at any
  // ordinary speed, the grind floor carries him on up it (until, with nothing on the stick, he loses his balance).
  let slid = 0, carried = 0, floorHeld = Infinity;
  for (const slow of [true, false]) {
    run(floor([{ t: 'rail', p: [0, 1, 0], pts: [[0, 0, 0, 0], [0, -20, 0, 6]] }]), ({ p, level, step }) => {
      step(30);
      const rail = level.rails.find(r => r.totalLength > 15);
      p.freeSkate = true; p.axisF.set(0, 0, -1); p.axisL.set(-1, 0, 0); p.speed = slow ? 1.5 : 9; floorHeld = Infinity;
      p.enterGrind(rail, rail.closest(rail.pointAt(1)), level);
      assert.equal(p.state, 'grind');
      const backs = () => p.rideRulesView?.slideBack.count ?? 0, from = p.pos.y;
      step(600, {}, () => { if (p.state === 'grind') floorHeld = Math.min(floorHeld, p.speed); return backs() > 0 || p.state !== 'grind'; });
      if (slow) { assert.equal(backs(), 1, 'a grind caught slowly up a sloped rail stalls and slides back'); slid = p.pos.y - from; }
      else {
        assert.equal(backs(), 0, 'a grind caught at an ordinary speed is carried up');
        assert.ok(floorHeld >= CONST.grindMinSpeed - .01, `the grind floor holds him up the climb (${floorHeld.toFixed(2)} m/s)`);
        carried = p.pos.y - from;
      }
    });
  }
  assert.ok(carried > slid + 1, `the grind floor carries an ordinary catch on up the climb (${carried.toFixed(2)} m against ${slid.toFixed(2)} m)`);

  // ---- Circle held on a walkable 25-degree flagged transition bank steps off cleanly instead of freezing.
  {
    const len = 30, rise = len * Math.tan(25 * Math.PI / 180);
    run(floor([{ t: 'ramp', p: [0, 0, -15], len, rise, w: 12, vert: true, edgeGrinding: false }]), ({ p, level, step }) => {
      step(20);
      const bank = level.groundMeshes.find(m => m.position.z < -5);
      if (bank) bank.userData.pipeTransition = true;
      p.pos.set(0, rise * .5 + .5, -15); p.prevPos.copy(p.pos);
      p.freeSkate = true; p.grounded = true; p.state = 'ride'; p.speed = 0;
      p.axisF.set(0, 0, -1); p.axisL.set(-1, 0, 0);
      step(45, { grabHeld: true });
      assert.equal(p.freeSkate, false, 'holding Circle on a walkable 25-degree flagged bank must step off instead of freezing');
    });
  }

  // ---- Kona has been removed from built-in levels.
  const { BUILTIN_LEVELS } = await server.ssrLoadModule('/src/builtinLevels.ts');
  assert.equal(BUILTIN_LEVELS.some(entry => entry.id === 'kona'), false, 'Kona must not be registered in BUILTIN_LEVELS');

  console.log('Board rules passed: a stopped board is stood on, turned on the spot and stepped off, in a park, on a side-scrolling line and on a linear course; ' +
    `a stalled climb rolls back fakie, pumping across a side-on pipe (${middle['true/true'].toFixed(1)} against ${middle['true/false'].toFixed(1)} m/s); ` +
    'a held stick climbs a runnable hill, releasing it rolls the board back, and only a slow catch slides back down a rail.');
});
