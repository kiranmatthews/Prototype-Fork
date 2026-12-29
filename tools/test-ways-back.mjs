// WAYS BACK: what brings a rider back into the course where he used to be lost, with the real Player in the real Level.
//
//   node tools/test-ways-back.mjs        (part of npm run check:pier-pressure)
//
//   · A SPEED PAD boosts a rider. With `boards` it redirects a returning rider along its chevrons.
//     A runner crosses either strip on foot and can still mount by holding Jump with a direction.
//   · A CHECKPOINT with `boards` brings him back on his board, standing. Without it he comes back on foot;
//   · A RAMP that rises faster than a jumping rider still does is landed on, from wherever he jumps: never gone into;
//   · A CARGO NET takes him again when he leaps along it from its near edge with the stick alone;
//   · THROWN UP by a net from far below what he stood on last, he is not falling: the lens goes on following him;
//   · A TNT that burns as he banks a checkpoint goes on burning after his next fall, unless it is right where he comes back.
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ THREE, Level, player: p, level: stock, CONST, TUNING, server }) => {
  const DT = CONST.fixedStep, made = []; stock.dispose(); p.competitionMode = false; p.endlessDeaths = true;
  const FLOOR = { t: 'platform', p: [0, -.5, -60], s: [40, 1, 200] };
  const build = (parts, floor = FLOOR) => {
    for (const old of made.splice(0)) old.dispose();
    const scene = new THREE.Scene(), level = new Level(scene, { id: '__lab', name: 'lab', data: { v: 1, name: 'lab', spawn: [0, .1, 0], killY: -30, crateLayoutRevision: 1, components: [...floor ? [floor] : [], { t: 'gate', p: [0, 0, -150] }, ...parts] } });
    scene.updateMatrixWorld(true); made.push(level); return level;
  };
  let was = {};
  const step = (level, hand = {}) => {
    const key = name => ({ [`${name}Held`]: !!hand[name], [`${name}Pressed`]: !!hand[name] && !was[name], [`${name}Released`]: !hand[name] && !!was[name] });
    p.camDir.set(0, 0, -1); p.step(DT, makeInput({ moveX: hand.x ?? 0, moveY: hand.y ?? 0, ...key('jump'), ...key('spin') }), level); was = hand; level.update(DT); p.flushLevelCrateRewards(level); p.commitRenderStep(level);
  };
  const start = (level, z, { board = false, speed = 0, way = -1, y = .01, x = 0 } = {}) => {
    was = {}; level.reset(true); p.respawn(level, true); p.pos.set(x, y, z); p.prevPos.copy(p.pos); p.grounded = true; p.state = 'ride'; p.vVel = 0;
    p.freeSkate = board; p.axisF.set(0, 0, way); p.axisL.set(way, 0, 0); p.speed = speed; p.visualYaw = way < 0 ? 0 : Math.PI;
  };
  const flat = () => (p.axisF.z * p.speed).toFixed(1);

  // ---- the pad --------------------------------------------------------------
  const { Recorder, Replayer } = await server.ssrLoadModule('/src/replay.ts');
  const recorder = new Recorder(), replay = new Replayer();
  recorder.start('__lab');
  recorder.record(makeInput());
  const recorded = recorder.export();
  assert.equal(recorded.boardRulesPolicy, 7);
  for (const boards of [true, false]) {
    const level = build([{ t: 'speedpad', p: [0, .06, -20], s: [6, .12, 5], yaw: 0, speed: 30, cycle: .6, ...(boards ? { boards } : {}) }]), said = boards ? 'a pad with `boards`' : 'a pad without it';
    start(level, -8, { speed: 9 }); for (let i = 0; i < 160 && p.pos.z > -21; i++) step(level, { y: 1 });
    assert.ok(p.groundHit?.speedPadId && !p.freeSkate && !p.grindBoostT && Math.abs(p.speed) < 12, `${said} leaves a runner alone (${flat()} m/s)`);
    start(level, -20, { y: .07 });
    for (let i = 0; i < 10; i++) step(level);
    for (let i = 0; i < 20; i++) step(level, { jump: true });
    assert.ok(!p.freeSkate && !p.skateChargeT, 'holding Jump without direction on a strip cannot call the board');
    for (let i = 0; i < 50 && !p.freeSkate; i++) step(level, { jump: true, y: 1 });
    assert.ok(p.freeSkate && p.skateChargeT >= TUNING.skateHoldTime, 'the usual hold puts the board down first');
    step(level, { jump: true, y: 1 });
    assert.ok(p.speed > 29 && p.grindBoostT > 0, `${said} boosts a deliberate mount (speed ${p.speed}, charge ${p.skateChargeT}, z ${p.pos.z}, board ${p.freeSkate})`);
    if (boards) for (const boardRulesPolicy of [5, 6, 7]) {
      replay.begin({ ...recorded, boardRulesPolicy });
      try {
        start(level, -8, { speed: 9 });
        for (let i = 0; i < 160 && p.pos.z > -21; i++) step(level, { y: 1 });
        assert.ok(p.groundHit?.speedPadId, 'crossed the pad');
        assert.equal(p.freeSkate, boardRulesPolicy === 6, 'only V6 recorded the automatic mount');
        if (p.freeSkate) assert.ok(p.axisF.z * p.speed < -25, 'the V6 recording keeps its boost');
      } finally { replay.end(); }
    }
    start(level, -8, { board: true, speed: 12 }); for (let i = 0; i < 90 && p.pos.z > -21; i++) step(level);
    assert.ok(p.axisF.z * p.speed < -25, `${said} speeds a rider up (${flat()} m/s)`);
    start(level, -32, { board: true, speed: 8, way: 1 }); let turned = false; for (let i = 0; i < 120; i++) { step(level); turned ||= p.axisF.z * p.speed < -25; }
    assert.equal(turned, boards, `${said}, rolled over from its far side, ${boards ? 'turns him round' : 'speeds him up the way he goes'} (${flat()} m/s, z ${p.pos.z.toFixed(1)})`);
    assert.ok(p.freeSkate && !p.isBailing, '...and he is still on his board');
  }

  // A mark on the landing can govern ledge climbs, never the mount button.
  {
    const level = build([], { ...FLOOR, feetOnly: true });
    for (const [x, y] of [[0, 1], [1, 0], [-.6, -.8]]) {
      start(level, -8);
      for (let i = 0; i < 25; i++) step(level, { x, y });
      for (let i = 0; i < 90 && !p.freeSkate; i++) step(level, { x, y, jump: true });
      assert.ok(p.freeSkate && p.skateChargeT >= TUNING.skateHoldTime && p.speed > 0, 'hold + direction mounts on marked ground');
    }
    for (const boardRulesPolicy of [4, 5, 6, 7]) {
      replay.begin({ ...recorded, boardRulesPolicy });
      try {
        start(level, -8);
        for (let i = 0; i < 60; i++) step(level, { jump: true, y: 1 });
        assert.equal(p.freeSkate, boardRulesPolicy !== 5 && boardRulesPolicy !== 6,
          'only V5 and V6 blocked a push-off on a marked floor, testing V' + boardRulesPolicy);
      } finally { replay.end(); }
    }
  }

  // ---- the checkpoint -------------------------------------------------------
  for (const boards of [true, false]) {
    const level = build([{ t: 'checkpoint', p: [0, 0, -12], ...(boards ? { boards } : {}) }]);
    start(level, -4, { speed: 9 }); for (let i = 0; i < 160 && !level.activeCheckpoint; i++) step(level, { y: 1, spin: p.pos.z < -10.2 }); assert.ok(level.activeCheckpoint, 'he spun through it');
    const deaths = p.totalDeaths; p.pos.set(0, -40, -30); p.prevPos.copy(p.pos); p.grounded = false; p.state = 'air';
    for (let i = 0; i < 600 && (p.totalDeaths === deaths || p.state === 'dead'); i++) step(level); for (let i = 0; i < 40; i++) step(level);
    assert.ok(p.totalDeaths > deaths && Math.abs(p.pos.z + 12) < 2 && p.grounded, `back at it (z ${p.pos.z.toFixed(1)})`);
    assert.equal(p.freeSkate, boards, boards ? 'a checkpoint with `boards` brings him back on his board' : 'any other one brings him back on foot'); assert.ok(Math.abs(p.speed) < .3, `...standing (${p.speed.toFixed(2)} m/s)`);
    for (let i = 0; i < 60; i++) step(level, { y: 1 }); assert.equal(p.freeSkate, boards, '...and he goes on as he came');
    level.reset(true); p.respawn(level, true); assert.ok(!p.freeSkate, 'a new run begins on foot');
  }

  // ---- the ramp -------------------------------------------------------------
  {
    const RISE = 4, LEN = 6, NEAR = -20, level = build([{ t: 'ramp', p: [0, 0, NEAR - LEN / 2], len: LEN, rise: RISE, w: 8, yaw: 0 }]);
    const face = z => z > NEAR || z < NEAR - LEN ? 0 : (NEAR - z) / LEN * RISE; let landed = 0, over = 0, tries = 0, deepest = 0;
    for (const speed of [9, 12, 16]) for (let from = 0; from < 10; from++) for (const held of [2, 12]) {
      start(level, NEAR + 1 + from * .55 + held * speed / 60, { board: true, speed }); tries++; let on = false, flew = false;
      for (let i = 0; i < 150 && p.pos.z > NEAR - LEN + .1; i++) {
        step(level, { jump: i < held }); flew ||= p.state === 'air'; const under = face(p.pos.z) - p.pos.y; if (p.pos.z < NEAR) deepest = Math.max(deepest, under); if (flew && p.grounded && p.pos.z < NEAR) on = true;
        assert.ok(p.pos.z > NEAR - .3 || under < .35, `jumped at ${speed} m/s, ${(from * .55 + 1).toFixed(2)} m before the ramp: he is not in it (${under.toFixed(2)} m under its face at z ${p.pos.z.toFixed(2)})`);
      }
      assert.ok(!p.isBailing && p.state !== 'dead', 'and nothing throws him'); on ? landed++ : over++;
    }
    assert.ok(landed > tries / 2, `he lands on it (${landed} of ${tries})`);
    console.log(`PASS the ramp: ${tries} jumps at it, ${landed} landed on its face, ${over} went over it or rolled up it, none into it (${deepest.toFixed(2)} m under the face at the most)`);
  }

  // ---- the net --------------------------------------------------------------
  {
    const level = build([{ t: 'rigging', p: [0, 14, -30], len: 9, w: 5, amp: 0 }]), net = level.ladders[0]; let caught = 0;
    for (const hold of [2, 6, 12]) {
      was = {}; level.reset(true); p.respawn(level, true); level.syncLadders(); p.pos.set(-1.7, 14 - 6, -29.55); p.prevPos.copy(p.pos); p.state = 'air'; p.grounded = false; p.vVel = -1;
      for (let i = 0; i < 60 && p.state !== 'rope'; i++) step(level, { y: 1 }); assert.equal(p.state, 'rope', 'he has hold of the net'); for (let i = 0; i < 24; i++) step(level);
      const from = p.pos.x; for (let i = 0; i < hold; i++) step(level, { x: 1, jump: true }); let left = false; for (let i = 0; i < 120 && !(left && p.state === 'rope') && !p.grounded; i++) { step(level, { x: 1 }); left ||= p.state === 'air'; }
      assert.ok(left && p.state === 'rope' && p.ladderGrip?.ladder === net && p.pos.x > from + 1.2, `leapt along it (Jump for ${hold} steps) with the stick alone it has him again (${p.state} at x ${p.pos.x.toFixed(1)}, from ${from.toFixed(1)})`); caught++;
    }
    console.log(`PASS the net: it took him again ${caught} of ${caught} times`);
  }

  // ---- over a cargo net ------------------------------------------------------
  // Release while hanging. Check the actual crossing of the spar, not just
  // the landing: a board clamber on the hidden lip can mask a bad jump.
  let vaults = 0;
  for (const yaw of [0, -40, -66, 54]) {
    const a = yaw * Math.PI / 180, top = 6.4, out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    const level = build([
      { t: 'rigging', p: [0, top, 0], w: 8, len: top, yaw, amp: yaw && yaw !== -66 ? .074 : 0, speed: 1.4 },
      { t: 'platform', p: out.clone().multiplyScalar(-5.21).setY(top - .25).toArray(), s: [14, .5, 10], yaw },
    ], null);
    const net = level.ladders[0];
    function spring(board, depth, held, x, y, load = {y:1}) {
      const from = net.feet(top - Math.max(1.55, depth), new THREE.Vector3());
      start(level, from.z, { board, x: from.x, y: from.y });
      level.syncLadders();
      net.feet(top - Math.max(1.55, depth), p.pos);
      p.prevPos.copy(p.pos);
      p.state = 'air'; p.grounded = false; p.airFromSkate = board; p.vVel = -2;
      for (let i = 0; i < 22; i++) step(level);
      assert.equal(p.ladderGrip?.board, board, 'caught the web in the incoming mode');
      for (let i = 0; i < 90 && p.pos.y < top - depth - .01; i++) step(level, { y: 1 });
      for (let i = 0; i < held; i++) step(level, { jump: true, ...load });
      step(level, { x, y });
      assert.equal(p.state, 'air');
      assert.equal(p.freeSkate, board);
    }
    for (const board of [false, true]) {
      for (const [depth, held, x] of [[1.48, 3, 0], [1.88, 4, 0], [2.26, 24, -.29], [.57, 12, .23], [1.83, 13, .71], [1.83, 13, -.71], [2.27, 12, .71], [2.37, 12, .71], [1.74, 7, .78]]) {
        const tag = JSON.stringify({ yaw, board, depth, held, x });
        const diagonal = Math.abs(x) >= .71;
        const y = Math.abs(x) === .71 ? .71 : Math.sqrt(1 - x * x);
        spring(board, depth, held, x, y);
        let crossing;
        for (let i = 0; i < 60 && p.state === 'air'; i++) {
          // Let the stick centre immediately on one of the taps.
          step(level, diagonal ? { x, y } : { y: depth === 1.48 ? 0 : 1 });
          if (p.pos.dot(out) < 0) crossing ??= p.pos.y - top;
          assert.ok(!p.boardLedge, 'no clamber through the web ' + tag);
        }
        assert.ok(crossing > .14, 'feet clear the yard ' + tag + ' ' + crossing);
        assert.ok(p.grounded && p.freeSkate === board && p.pos.dot(out) < -.45 && Math.abs(p.pos.y - top) < .02,
          'land beyond the lip in the incoming mode ' + tag + ' ' + p.state + ' ' + p.pos.toArray());
        vaults++;
      }
      const toward = {x:-Math.sign(yaw)};
      if(Math.abs(yaw)>45) {
        spring(board, 1.77, 24, toward.x, 0, toward);
        for(let i=0; i<60 && p.state==='air'; i++) step(level,toward);
        assert.ok(p.grounded && p.freeSkate===board && p.pos.dot(out)<-.45,
          'screen horizontal clears the angled net at '+yaw);
        vaults++;
      }
      spring(board, 3.4, 5, 0, 1);
      for (let i = 0; i < 60 && p.state === 'air'; i++) step(level, { y: 1 });
      assert.ok(p.heldLadder === net && p.ladderGrip.board === board && p.pos.y > top - 3.4, 'a low jump regains a higher hold');
      // A deliberate reversal at release must beat any buffered aim.
      spring(board, 1.48, 9, 0, -1, toward);
      for (let i = 0; i < 15; i++) step(level, { y: -1 });
      assert.ok(p.state === 'air' && p.pos.dot(out) > 1, 'pulling back still jumps away');
    }
  }
  console.log('PASS cargo nets: ' + vaults + ' jumps over flat and moving yards, higher catches and jumps away.');

  // ---- the lens -------------------------------------------------------------
  {
    const level = build([{ t: 'platform', p: [0, -4.5, -8], s: [6, 1, 8] }, { t: 'trampoline', p: [0, -14, -20], s: [6, .3, 12], bounce: 26 }], null);
    start(level, -8, { board: true, speed: 9, y: -3.98 }); let up = 0, held = 0; for (let i = 0; i < 260 && !(up && p.vVel <= 0); i++) { step(level, { y: 1 }); if (p.bounceJump && p.vVel > 0) { up++; if (!p.cameraCanRecoverFall(level)) held++; } }
    assert.ok(up > 10 && held === 0, `thrown up from 10 m under the last floor the lens follows him all the way (${up} steps up, held for ${held})`);
  }

  // ---- the fuse -------------------------------------------------------------
  {
    const level = build([{ t: 'crate', kind: 'tnt', p: [0, 0, -10] }, { t: 'checkpoint', p: [0, 0, -18] }, { t: 'crate', kind: 'wood', p: [1.2, 0, -10] }]), tnt = level.crates.find(c => c.tnt), wood = level.crates.find(c => !c.tnt && c.kind !== 'tnt' && c !== tnt);
    start(level, 3, { speed: 9 }); let lit = null;
    for (let i = 0; i < 200 && !level.activeCheckpoint; i++) { step(level, { y: 1, jump: p.pos.z < -4.4 && p.pos.z > -5.4, spin: p.pos.z < -16.2 }); if (lit === null && tnt.fuse !== undefined) lit = i; }
    assert.ok(lit !== null && level.activeCheckpoint && tnt.alive, `he hopped off the TNT's lid (${lit === null ? 'never lit' : 'lit'}) and banked the checkpoint while it burned`);
    p.pos.set(0, -40, -30); p.prevPos.copy(p.pos); p.grounded = false; p.state = 'air'; const deaths = p.totalDeaths; for (let i = 0; i < 600 && (p.totalDeaths === deaths || p.state === 'dead'); i++) step(level);
    assert.ok(tnt.alive && tnt.fuse !== undefined, 'come back, it is there and burning'); let gone = null; for (let i = 0; i < 260 && gone === null; i++) { step(level); if (!tnt.alive) gone = i / 60; }
    for (let i = 0; i < 40; i++) step(level); // (a blast grows)
    assert.ok(gone !== null && gone < 3.2 && !wood.alive && p.state !== 'dead', `...and goes off by itself, with the box beside it (${gone === null ? 'never' : gone.toFixed(1) + ' s'})`);
  }
  for (const old of made) old.dispose();
  console.log('PASS ways back: pad, checkpoint, ramp, net, lens and fuse.');
});
