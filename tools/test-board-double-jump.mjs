// The board's X in an ollie's air: one tap is the board double jump (the deck
// pops again and stays under him), and Abandon Ship is a rapid double tap.
// Ridden on the production player: real run-ups, real ollies, pad edges.
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

const data = { v: 1, name: 'Board double jump', spawn: [0, .05, 180], killY: -40,
  components: [{ t: 'platform', p: [0, -.5, 0], s: [400, 1, 400] }, { t: 'gate', p: [0, 0, -190] }] };

await withSkateRuntime(async ({ server, player: p, level, CONST, TUNING }) => {
  const dt = CONST.fixedStep, saved = { ...TUNING };
  const { sfx } = await server.ssrLoadModule('/src/audio.ts');
  const sounds = [], previousListener = sfx.onSound;
  const { Recorder, Replayer, isReplayFile } = await server.ssrLoadModule('/src/replay.ts');
  const { BOARD_EJECT_POLICY, setBoardEjectReplayPolicy, legacyBoardEjectReplay, legacyVertReleaseReplay, legacyVertLandingReplay } =
    await server.ssrLoadModule('/src/boardEjectPolicy.ts');
  const { setLegacyBoardRulesReplay } = await server.ssrLoadModule('/src/boardRulesPolicy.ts');
  let held = false, grabbed = false, frame = 0;
  const tick = (sample = {}) => {
    const jumpHeld = !!sample.jumpHeld, grabHeld = !!sample.grabHeld;
    const input = makeInput({ ...sample, jumpHeld, jumpPressed: jumpHeld && !held, jumpReleased: !jumpHeld && held,
      grabHeld, grabPressed: grabHeld && !grabbed });
    held = jumpHeld; grabbed = grabHeld; p.rawInput = input;
    p.step(dt, input, level); level.update(dt); frame++;
  };
  /** Ride up to speed and ollie off a long hold: a full-charge ollie's air. Returns its launch. */
  const ollie = ({ competition = false } = {}) => {
    p.competitionMode = competition; p.enterLevel('board-double-jump'); p.respawn(level, true); held = grabbed = false;
    for (let i = 0; i < 900 && !(p.freeSkate && p.grounded && p.speed > 14); i++) tick({ moveY: 1, jumpHeld: true });
    assert.ok(p.freeSkate && p.grounded && p.speed > 14, 'the run-up never mounted the board');
    tick({ moveY: 1 }); // release: ollie
    assert.equal(p.lastJumpType, 'Board Ollie');
    assert.ok(p.state === 'air' && p.boardOllieAir && p.freeSkate && !p.grounded, 'no ollie air');
    frame = 0;
    return { vy: p.launchVy, speed: p.speed };
  };
  /** Script X by frame of the air: [[press, release], ...]. Runs to `until`, or to the ground. */
  const fly = (presses, until = 400, extra = {}) => {
    const log = { peak: p.pos.y, pops: [], ejectAt: -1, labels: new Set() };
    for (let i = 0; i < until && !(p.grounded && frame > 3); i++) {
      const before = p.lastJumpType, wasBoard = p.freeSkate;
      tick({ ...extra, jumpHeld: presses.some(([a, b]) => frame >= a && frame < b) });
      log.peak = Math.max(log.peak, p.pos.y); log.labels.add(p.lastJumpType);
      if (p.lastJumpType !== before) log.pops.push({ frame: frame - 1, label: p.lastJumpType, vy: p.vVel });
      if (wasBoard && !p.freeSkate && log.ejectAt < 0) log.ejectAt = frame - 1;
    }
    return log;
  };
  const onBoard = () => p.freeSkate && !p.looseBoard && !p.boardAbandonActive && !p.isBailing;
  const report = [];

  try {
    sfx.onSound = ({ request }) => {
      if (request === 'ollie' || request.startsWith('woosh')) sounds.push({ request, frame });
    };
    // 1. A plain ollie, for the comparison.
    const launch = ollie();
    assert.equal(sounds.at(-1)?.request, 'ollie', 'the first pop lost its deck sound');
    sounds.length = 0;
    const plain = fly([]);
    assert.deepEqual(sounds, [], 'a plain ollie played a second launch sound');
    assert.ok(p.grounded && onBoard(), 'the plain ollie did not land on the board');
    assert.deepEqual([...plain.labels], ['Board Ollie']);

    // 2. One tap: the board double jump. The deck pops again and he keeps it, with all his travel.
    ollie();
    sounds.length = 0;
    let entry = p.speed;
    let run = fly([[8, 10]], 14);
    assert.deepEqual(run.pops.map(pop => pop.label), ['Board Double Jump'], 'one tap in an ollie\'s air did not double jump');
    assert.equal(run.pops[0].frame, 10, 'the double jump did not fire on the tap\'s release');
    assert.ok(run.pops[0].vy <= TUNING.boardDoubleJumpVelocity && run.pops[0].vy > TUNING.boardDoubleJumpVelocity - 1,
      `the second pop rose at ${run.pops[0].vy}, not ${TUNING.boardDoubleJumpVelocity}`);
    assert.ok(onBoard() && p.boardOllieAir && p.airFromSkate, 'the double jump took the board away');
    assert.equal(p.doubleJumpAir, false, 'the on-foot double jump pose was drawn on the board');
    assert.equal(p.animationClipHint, 'player.skate');
    assert.ok(Math.abs(p.speed - entry) < .2, `the double jump changed his travel: ${entry} to ${p.speed}`);
    // ...one per air: a later tap (too late to pair with the first) is not another pop.
    const second = fly([[40, 42]]);
    assert.deepEqual(second.pops, [], 'a second tap in the same air popped again');
    assert.deepEqual(sounds, [{ request: 'woosh2', frame: 10 }], 'only the accepted tap should whoosh, on release');
    assert.ok(p.grounded && onBoard(), 'the double jump did not land on the board');
    const peak = Math.max(run.peak, second.peak);
    assert.ok(peak > plain.peak + .5, `the double jump peaked at ${peak.toFixed(2)} m against the ollie's ${plain.peak.toFixed(2)}`);
    report.push(`ollie ${plain.peak.toFixed(2)} m, with the board double jump ${peak.toFixed(2)} m`);
    // ...and it re-arms on the ground: the next ollie has its own.
    for (let i = 0; i < 20; i++) tick({ moveY: 1, jumpHeld: true });
    tick({ moveY: 1 }); frame = 0;
    assert.ok(p.boardOllieAir, 'the second ollie did not leave the ground');
    assert.deepEqual(fly([[6, 8]]).pops.map(pop => pop.label), ['Board Double Jump'], 'the double jump did not re-arm on landing');

    // 3. A rapid double tap: Abandon Ship. The second press's release throws the board.
    ollie();
    run = fly([[8, 10], [14, 18]], 19);
    assert.equal(run.ejectAt, 18, `the double tap threw the board at frame ${run.ejectAt}, not on the second release`);
    assert.equal(p.lastJumpType, 'Emergency Eject');
    assert.ok(!p.freeSkate && p.boardAbandonActive && p.looseBoard, 'the double tap did not abandon ship');
    const quick = p.launchVy;
    // ...charged by the second press's hold, as the eject always was.
    ollie();
    run = fly([[8, 10], [14, 14 + 24]], 14 + 25);
    assert.ok(!p.freeSkate && p.boardAbandonActive, 'a held second press did not abandon ship');
    assert.ok(p.launchVy > quick + 2 && Math.abs(p.launchVy - 15) < .01, `a full hold jumped off at ${p.launchVy}, a tap at ${quick}`);
    report.push(`double tap ejects at ${quick.toFixed(1)}..${p.launchVy.toFixed(1)} m/s`);
    // ...and it needs no double jump to spend: with that switched off, one tap is nothing and two still throw.
    TUNING.doubleJump = 0;
    ollie();
    run = fly([[8, 10]], 14);
    assert.deepEqual(run.pops, [], 'the double jump fired with the double jump switched off');
    ollie();
    fly([[8, 10], [14, 18]], 19);
    assert.ok(!p.freeSkate && p.boardAbandonActive, 'Abandon Ship needs the double jump switch');
    TUNING.doubleJump = saved.doubleJump;

    // 4. Two taps too far apart are not a double tap: the board stays.
    const gap = Math.ceil(TUNING.boardEjectDoubleTap / dt) + 2;
    ollie();
    run = fly([[8, 10], [8 + gap, 10 + gap]]);
    assert.equal(run.ejectAt, -1, 'two slow taps threw the board');
    assert.ok(p.grounded && onBoard(), 'two slow taps did not land on the board');
    // ...and the tuner sets how close they must be.
    TUNING.boardEjectDoubleTap = .1;
    ollie();
    run = fly([[8, 10], [20, 22]]);
    assert.equal(run.ejectAt, -1, 'presses 0.2 s apart threw the board with the double tap set to 0.1 s');
    TUNING.boardEjectDoubleTap = saved.boardEjectDoubleTap;

    // 5. A hold is not a tap: X held in the air loads the landing, and its release in the air is neither move.
    ollie();
    run = fly([[8, 8 + 16]]);
    assert.deepEqual(run.pops, [], 'a held press double jumped');
    assert.equal(run.ejectAt, -1, 'a held press threw the board');
    assert.ok(p.grounded && onBoard());

    // 6. The double jump has the window the on-foot one has, scaled from a full ollie: late in a long
    // fall a tap is not a save. Abandon Ship has none, as it never had.
    ollie();
    fly([], 4);
    p.pos.y += 40; p.prevPos.y += 40;
    const window = TUNING.doubleJumpWindow * Math.min(2, Math.max(.3, launch.vy / TUNING.ollieVelocity));
    const late = Math.ceil(window / dt) + 4;
    run = fly([[late, late + 2]], late + 6);
    assert.deepEqual(run.pops, [], `a tap ${(late * dt).toFixed(2)} s into the air double jumped past its ${window.toFixed(2)} s window`);
    assert.ok(onBoard() && !p.grounded);
    run = fly([[late + 10, late + 12], [late + 16, late + 20]], late + 22);
    assert.ok(!p.freeSkate && p.boardAbandonActive, 'a late double tap did not abandon ship');
    report.push(`double jump window ${window.toFixed(2)} s on a ${launch.vy.toFixed(1)} m/s ollie`);

    // 7. A judged run has the double jump on one tap, and abandons ship on a double tap as any course does
    // (the owner's answer: under the board rules Abandon Ship works in competitions). A take recorded
    // before the board rules keeps him on the board through the double tap.
    ollie({ competition: true });
    run = fly([[8, 10]]);
    assert.deepEqual(run.pops.map(pop => pop.label), ['Board Double Jump'], 'a competition run has no board double jump');
    assert.equal(run.ejectAt, -1, 'one tap in a competition run threw the board');
    assert.ok(p.grounded && onBoard());
    ollie({ competition: true });
    run = fly([[8, 10], [14, 18]]);
    assert.ok(run.ejectAt > 0 && !p.freeSkate, 'a double tap in a competition run did not abandon ship');
    setLegacyBoardRulesReplay(true);
    try {
      ollie({ competition: true });
      run = fly([[8, 10], [14, 18]]);
      assert.equal(run.ejectAt, -1, 'an older take of a competition run threw the board');
      assert.ok(p.grounded && onBoard());
    } finally { setLegacyBoardRulesReplay(false); }
    p.competitionMode = false;

    // 8. A grab owns its air, as on foot: no double jump while one is held.
    ollie();
    run = fly([[8, 10]], 14, { grabHeld: true });
    assert.ok(p.grabbing, 'the fixture did not grab');
    assert.deepEqual(run.pops, [], 'a tap during a grab double jumped');

    // 9. A take from before the double tap replays with the gesture it was played with: one press and
    // release throws the board, and the board has no double jump.
    setBoardEjectReplayPolicy(0);
    try {
      ollie();
      run = fly([[8, 10]], 12);
      assert.equal(run.ejectAt, 10, 'an older take did not eject on its one press and release');
      assert.equal(p.lastJumpType, 'Emergency Eject');
    } finally { setBoardEjectReplayPolicy(BOARD_EJECT_POLICY); }
    const recorder = new Recorder(); recorder.start('rolling-bones'); recorder.record(makeInput());
    const take = recorder.export();
    assert.ok(isReplayFile(take));
    assert.equal(take.boardEjectPolicy, 3, 'a new take does not carry boardEjectPolicy');
    assert.equal(isReplayFile({ ...take, boardEjectPolicy: 4 }), false, 'an invalid boardEjectPolicy was accepted');
    const older = { ...take }; delete older.boardEjectPolicy;
    assert.ok(isReplayFile(older));
    const replay = new Replayer();
    const railTake = { ...take, boardEjectPolicy: 2 };
    assert.ok(isReplayFile(railTake));
    replay.begin(railTake);
    assert.ok(legacyVertLandingReplay() && !legacyVertReleaseReplay());
    replay.end();
    assert.ok(!legacyVertLandingReplay(), 'ending an old take kept the landing requirement');
    replay.begin({ ...take, boardEjectPolicy: 1 });
    assert.ok(!legacyBoardEjectReplay() && legacyVertReleaseReplay());
    replay.end();
    assert.ok(!legacyVertReleaseReplay());
    replay.begin(take); assert.equal(legacyBoardEjectReplay(), false); replay.end();
    replay.begin(older); assert.equal(legacyBoardEjectReplay(), true, 'a take without the policy did not replay by the old gesture');
    replay.end(); assert.equal(legacyBoardEjectReplay(), false, 'ending playback left the old gesture on');

    console.log(report.join('\n'));
    console.log('PASS board double jump on one tap (one per air, windowed, board kept); Abandon Ship on a rapid double tap, charged by the second press; slow taps, holds, grabs, competitions and older takes.');
  } finally { sfx.onSound = previousListener; Object.assign(TUNING, saved); setBoardEjectReplayPolicy(BOARD_EJECT_POLICY); p.competitionMode = false; }
}, { levelEntry: { id: 'board-double-jump', name: data.name, data } });
