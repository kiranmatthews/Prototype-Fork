// The spine transfer that goes over forwards as well.
//
// A transfer is half a forward turn already: the lie he is kept on goes from one wall's normal, through
// wheels-down over the spine, to the far wall's. Shopify's skater sometimes makes a whole turn more on
// the way (a front flip from one vert to the next), and BoneMan now does the same, in his own way: one
// in three of the transfers with the flight for it (SPINE_FLIP in src/vertSkateMotion.ts), chosen by
// the transfer's number among those, as the rest of what varies between transfers is chosen by its
// number among them all. It is the transfer drawn another way and nothing else. This holds it to that:
//
//   - which transfers go over: never one with too little flight; of those with it, never the first of
//     a session, the second and the fourth, one of every three after, never more than two in a row
//     and never more than four without; and a hop too short to go over is not counted, so in the Side
//     Pipe Lab's cascade (a short hop, then a long transfer) the long one goes over on the second and
//     fourth times through;
//   - its turn: from rest, at a steady pace, to rest, inside the transfer's own progress;
//   - his body through it: thrown into it, folded small while it goes round, opened out of it to stop
//     it, every part starting from nothing and ending on nothing, and none of it a pop;
//   - on the rig, in the Side Pipe Lab's cascade: the drawn body makes a whole turn more than the lie
//     the simulation keeps (which turns as evenly as ever), about his hips (they stay over the board's
//     own place; halfway round he is upside down with the board over him), and it is round and still
//     before he lands; both soles stay on the deck; nothing is grabbed, no trick is called, nothing more
//     is scored; the same instant drawn again is the same pose; a transfer with too little flight, and
//     the session's first with it, are drawn as they always were;
//   - a turn the landing cuts short is brought round the nearer way, quickly and without a jump;
//   - the same through the game's own animation runtime.
//
// (In Shopify's parks the same variant is checked on the real page: the `spine` case of
// tools/test-shopify-browser.mjs.)
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';
import { makeCourseBot } from './side-pipe-lab-bot.mjs';

const f2 = v => v.toFixed(2), deg = v => v * 180 / Math.PI;

/** The Side Pipe Lab's cascade, ridden once more in the session as it stands: every frame of each of its
 * turns. With `time`, the session is first put where that time through the cascade starts from. */
function cascade({ p, level, CONST, THREE, bot, lab }, each = () => {}, time = 0) {
  const run = bot.start({ from: [lab.C1.westLip - 3, lab.C1.westLipY + 0.15] });
  // (each time through is two transfers, and one of them with the flight to go over)
  if (time > 0) { p.spinePoseVariant = 2 * (time - 1); p.spineFlipChances = time - 1; }
  const UP = new THREE.Vector3(0, 1, 0), node = name => p.riderG.getObjectByName(name);
  const score = () => p.points + (p.comboPoints ?? 0);
  const turns = []; let wasTurning = false, cur = null, bodyWas = null, lieWas = null, normalWas = null;
  for (let k = 0; k < 14 * 60; k++) {
    const pad = run.decide(), input = Object.assign(makeInput({ moveX: pad.moveX, moveY: pad.moveY }), pad), before = score();
    p.step(CONST.fixedStep, input, level); level.update(CONST.fixedStep); p.stepDropInPresentation();
    p.group.updateMatrixWorld(true);
    const over = run.observe();
    const turning = p.spinePoseDuration > 0 && p.vertAir;
    if (turning && !wasTurning) {
      cur = { number: p.spinePoseVariant, chance: p.spineFlipChances, duration: p.spinePoseDuration, flips: p.spinePoseFlips, turn: p.spinePoseTurn, gained: score() - before, frames: [],
        bodySwept: 0, lieSwept: 0, normalSwept: 0, evenStep: 0, sole: 0, grab: 0, trick: 0 };
      turns.push(cur); bodyWas = lieWas = normalWas = null;
    }
    if (turning) {
      // (the body as it is drawn; and the lie the rig is laid on under it, thrown as a transfer's is, before the flip)
      const body = new THREE.Vector3().setFromMatrixColumn(p.bodyGroup.matrixWorld, 1).normalize(), lie = UP.clone().applyQuaternion(p.group.quaternion);
      const hips = p.legs.getWorldPosition(new THREE.Vector3()), head = node('head').getWorldPosition(new THREE.Vector3());
      const board = p.boardG.getWorldPosition(new THREE.Vector3());
      const step = bodyWas ? body.angleTo(bodyWas) : 0;
      if (bodyWas) {
        const even = p.alignNormal.angleTo(normalWas);
        cur.bodySwept += step; cur.lieSwept += lie.angleTo(lieWas); cur.normalSwept += even; cur.evenStep = Math.max(cur.evenStep, even);
      }
      bodyWas = body; lieWas = lie; normalWas = p.alignNormal.clone();
      cur.sole = Math.max(cur.sole, p.boardG.userData.skateContact.footError);
      cur.grab = Math.max(cur.grab, p.grabPose); cur.trick = Math.max(cur.trick, p.flipT, p.specialFlip ? 1 : 0);
      const frame = { progress: p.spinePoseElapsed / p.spinePoseDuration, flip: p.spineFlipAngle, step,
        // along the lie he is kept on: his hips over the board's own place, his head over his hips, the board over his hips
        hipsUp: hips.clone().sub(p.pos).dot(lie), headUp: head.clone().sub(hips).dot(lie), boardUp: board.clone().sub(hips).dot(lie), off: body.angleTo(lie) };
      cur.frames.push(frame);
      each(cur, frame, input);
    }
    if (!turning && wasTurning) { cur.left = p.spineFlipAngle; cur.end = { state: p.state, grounded: p.grounded, bail: p.isBailing }; }
    wasTurning = turning;
    if (over || (turns.length >= 2 && !turning && cur.end)) break;
  }
  // (a few steps on: whatever was left of a turn is done with)
  for (let k = 0; k < 12; k++) { p.step(CONST.fixedStep, makeInput({ moveX: 1 }), level); level.update(CONST.fixedStep); p.stepDropInPresentation(); }
  return turns;
}

await withSkateRuntime(async ({ server, scene, player: p, level: stock, CONST, THREE }) => {
  const { sampleSpineTransfer, spineTransferFlips, spineTransferFlipTurn, SPINE_FLIP } = await server.ssrLoadModule('/src/vertSkateMotion.ts');

  // ---- which transfers go over ------------------------------------------------------------
  {
    const room = SPINE_FLIP.least + 0.2, numbers = Array.from({ length: 600 }, (_, k) => k + 1);
    assert.ok(numbers.every(n => spineTransferFlips(n, SPINE_FLIP.least - 0.01) === 0), 'with too little flight no transfer goes over');
    assert.deepEqual([1, 2, 3, 4].map(n => spineTransferFlips(n, room)), [0, 1, 0, 1], 'of the transfers with the flight, the session\'s second and fourth go over; its first never does');
    const over = numbers.map(n => spineTransferFlips(n, room)), share = over.reduce((a, b) => a + b, 0) / over.length;
    assert.ok(over.every(v => v === 0 || v === 1) && Math.abs(share - SPINE_FLIP.odds) < 1e-9, `one in three of them does (${f2(share)})`);
    let run = 0, longest = 0, gap = 0, widest = 0;
    for (const v of over) { run = v ? run + 1 : 0; gap = v ? 0 : gap + 1; longest = Math.max(longest, run); widest = Math.max(widest, gap); }
    assert.ok(longest <= 2 && widest <= 4, `never more than two in a row (${longest}), and never more than four without one (${widest})`);
    assert.ok(new Set(Array.from({ length: 60 }, (_, g) => over.slice(3 * g, 3 * g + 3).indexOf(1))).size === 3, 'and which of each three it is changes from one three to the next');
  }

  // ---- its turn ---------------------------------------------------------------------------
  {
    const N = 1000, turn = Array.from({ length: N + 1 }, (_, k) => spineTransferFlipTurn(k / N));
    assert.ok(turn[0] === 0 && turn[N] === 1, 'the turn is nothing at the start of the transfer and whole at its end');
    assert.ok(turn.every((v, k) => k / N > SPINE_FLIP.from || v === 0) && turn.every((v, k) => k / N < SPINE_FLIP.to || Math.abs(v - 1) < 1e-9),
      'it is made inside the transfer: after the wind-up, and done before the catch');
    const pace = turn.slice(1).map((v, k) => (v - turn[k]) * N), fastest = Math.max(...pace);
    assert.ok(pace.every(v => v >= -1e-12), 'it never goes back');
    const even = 1 / (SPINE_FLIP.to - SPINE_FLIP.from);
    assert.ok(fastest < even * 1.25 && pace.filter(v => v > fastest * 0.999).length > 0.5 * N * (SPINE_FLIP.to - SPINE_FLIP.from),
      `it goes round at a steady pace (${f2(fastest / even)} of an even turn at its fastest, and at that for most of it)`);
    assert.ok(Math.max(...pace.slice(1).map((v, k) => Math.abs(v - pace[k]))) < fastest * 0.02, 'and gathers and loses that pace gradually: no step of it is a jerk');
  }

  // ---- his body through it ------------------------------------------------------------------
  for (const number of [3, 4, 8, 13]) {
    const N = 600, over = Array.from({ length: N + 1 }, (_, k) => sampleSpineTransfer(k / N, 1, number, 1)), plain = Array.from({ length: N + 1 }, (_, k) => sampleSpineTransfer(k / N, 1, number));
    const first = over[0], last = over[N], flat = s => [s.tuck, s.reach, s.rebound, s.lead, s.head, s.boardLag, s.wobble, s.twist, s.busy, s.hold, ...s.arms, ...s.fore];
    assert.ok(flat(first).every(v => Math.abs(v) < 1e-6) && flat(last).every(v => Math.abs(v) < 1e-6), `transfer ${number}: every part of it starts from nothing and ends on nothing`);
    assert.ok(over.every((s, k) => s.turn === plain[k].turn), `transfer ${number}: the transfer's own drawn turn is the plain one's: the flip is on top of it`);
    const turning = over.filter(s => { const t = spineTransferFlipTurn(s.progress); return t > 0.15 && t < 0.70; });
    assert.ok(turning.every(s => s.tuck > 0.95), `transfer ${number}: he is folded small while it goes round (${f2(Math.min(...turning.map(s => s.tuck)))} at the least)`);
    const half = over.reduce((best, s) => Math.abs(spineTransferFlipTurn(s.progress) - 0.5) < Math.abs(spineTransferFlipTurn(best.progress) - 0.5) ? s : best);
    assert.ok(Math.max(...over.filter(s => s.progress < 0.4).map(s => s.arms[0])) > 1.0, `transfer ${number}: the leading arm is thrown into it`);
    assert.ok(Math.max(...half.arms.map(Math.abs)) < 0.12 && half.reach < 0.05, `transfer ${number}: upside down his arms are in (${half.arms.map(f2)}) and he has not begun to open`);
    const late = over.filter(s => s.progress > 0.7);
    assert.ok(Math.max(...late.map(s => s.arms[0])) > 0.85 && Math.max(...late.map(s => s.arms[1])) > 0.75 && Math.max(...late.map(s => s.reach)) > 0.95,
      `transfer ${number}: he opens out of it, both arms wide and legs reaching, to stop it and meet the wall`);
    assert.ok(Math.max(...late.map(s => s.rebound)) > 0.9, `transfer ${number}: and the catch rebounds as a plain transfer's does`);
    assert.ok(Math.max(...over.filter(s => s.progress > 0.55).map(s => s.head)) > 0.18, `transfer ${number}: his head comes round ahead of him, looking for the wall`);
    // (the quickest thing in a plain transfer is the idle handing the upper body over, at its start: nothing here is quicker)
    const quickest = samples => { let most = 0; for (let k = 1; k <= N; k++) most = Math.max(most, ...flat(samples[k]).map((v, i) => Math.abs(v - flat(samples[k - 1])[i]))); return most; };
    const pop = quickest(over), plainPop = quickest(plain);
    assert.ok(pop < plainPop * 1.05 + 1e-9, `transfer ${number}: no part of it pops (${pop.toFixed(3)} at most between two of ${N} instants; a plain transfer: ${plainPop.toFixed(3)})`);
  }

  // ---- on the rig, in the Side Pipe Lab's cascade -----------------------------------------------
  const lab = await server.ssrLoadModule('/src/levels/side-pipe-lab.ts');
  const { Level, findLevel } = await server.ssrLoadModule('/src/level.ts');
  stock.dispose();
  const entry = findLevel('side-pipe-lab'), level = new Level(scene, entry);
  scene.updateMatrixWorld(true);
  p.competitionMode = false; p.endlessDeaths = true;
  const bot = makeCourseBot({ p, level, CONST, lab, makeInput, parts: entry.data.components });
  const world = { p, level, CONST, THREE, bot, lab };
  const upper = ['spine', 'chest', 'neck', 'head', 'shoulder-left', 'shoulder-right', 'elbow-left', 'elbow-right'];
  const local = () => [p.bodyGroup.quaternion.clone(), ...upper.map(name => p.riderG.getObjectByName(name).quaternion.clone())];

  // Ridden again and again in the one session, nothing put in place. The hop into the middle pipe is too
  // short to go over and is not counted; the long transfer after it is the session's first with the
  // flight (plain), then its second (over), its third (plain) and its fourth (over).
  const plain = cascade(world);
  assert.equal(plain.length, 2, 'reference: the cascade makes its two transfers');
  assert.ok(plain.every(t => t.flips === 0 && t.frames.every(f => f.flip === 0)),
    'the first time through neither transfer goes over: the hop is too short, and the long one is the session\'s first with the flight');
  assert.ok(plain[0].chance === 0 && plain[1].chance === 1, 'the hop is not counted towards the next to go over; the long one is');

  let repeat = 0, redrawnAt = 0;
  const over = cascade(world, (turn, frame, input) => {
    // The same instant drawn four more times, a third of the way round: the same pose.
    if (turn.flips > 0 && !redrawnAt && frame.flip > 2) {
      redrawnAt = frame.flip;
      const before = local(), at = p.bodyGroup.position.clone();
      for (let again = 0; again < 4; again++) { p.syncVisual(input, 0); p.group.updateMatrixWorld(true); }
      repeat = Math.max(...local().map((q, i) => q.angleTo(before[i])), p.bodyGroup.position.distanceTo(at));
    }
  });
  assert.equal(over.length, 2, 'reference: the cascade makes its two transfers again, the second time through');
  const [short, long] = over;
  if (process.env.SPINE_FLIP_TRACE) console.log('TRACE', JSON.stringify({ plain: plain.map(t => ({ d: t.duration, body: deg(t.bodySwept), lie: deg(t.lieSwept), gained: t.gained })),
    over: over.map(t => ({ d: t.duration, flips: t.flips, body: deg(t.bodySwept), lie: deg(t.lieSwept), gained: t.gained, sole: t.sole, even: t.evenStep, left: t.left,
      sharpest: deg(Math.max(...t.frames.map(f => f.step))), hips: [Math.min(...t.frames.map(f => f.hipsUp)), Math.max(...t.frames.map(f => f.hipsUp))] })), repeat, redrawnAt }));

  // The first of them has too little flight, and is drawn as it always was.
  assert.ok(short.number === 3 && short.chance === 1 && short.duration + SPINE_FLIP.settle < SPINE_FLIP.least && short.flips === 0 && short.frames.every(f => f.flip === 0),
    `the hop has ${f2(short.duration)} s to turn in, too little flight to go over as well: it does not, and it uses up no turn at it`);
  assert.ok(Math.abs(short.duration - plain[0].duration) < 1e-9 && Math.abs(short.bodySwept - plain[0].bodySwept) < 0.12,
    `and is drawn as the plain transfer from the same place is (${f2(deg(short.bodySwept))} degrees against ${f2(deg(plain[0].bodySwept))})`);

  // The second has the flight for it.
  assert.ok(long.number === 4 && long.chance === 2 && long.flips === 1,
    `the long one is the session's second with the flight (its turn is given ${f2(long.duration)} s) and goes over forwards as well`);
  const flips = long.frames.map(f => f.flip);
  assert.ok(flips.every((v, k) => !k || v >= flips[k - 1] - 1e-9) && Math.abs(Math.max(...flips) - 2 * Math.PI) < 1e-6, 'it goes round the one way, a whole turn');
  assert.ok(long.bodySwept - long.lieSwept > 2 * Math.PI - 0.6 && long.bodySwept - plain[1].bodySwept > 2 * Math.PI - 0.6,
    `the drawn body turns a whole turn more than the lie he is kept on (${f2(deg(long.bodySwept))} degrees against ${f2(deg(long.lieSwept))}; the plain transfer there: ${f2(deg(plain[1].bodySwept))})`);
  assert.ok(Math.abs(long.lieSwept - plain[1].lieSwept) < 0.35,
    `that lie is thrown as a plain transfer's is, and no more (${f2(deg(long.lieSwept))} degrees; plain: ${f2(deg(plain[1].lieSwept))})`);
  assert.ok(Math.abs(long.normalSwept - long.turn) < 0.1 && long.evenStep < 0.2,
    `and under it the normal the simulation eases, and a camera reads for its up, makes the transfer's own turn as evenly as ever (${f2(deg(long.normalSwept))} of ${f2(deg(long.turn))} degrees, ${f2(long.evenStep)} rad at most in a step)`);
  const sharpest = Math.max(...long.frames.map(f => f.step)), jerk = Math.max(...long.frames.slice(2).map((f, k) => Math.abs(f.step - long.frames[k + 1].step)));
  assert.ok(sharpest < 0.30 && jerk < 0.07, `it is not a snap: ${f2(deg(sharpest))} degrees in a frame at most, its pace changing by ${f2(deg(jerk))} at most from one frame to the next`);
  // About his hips: they stay over the board's own place the whole way round; halfway he is upside down, the board over him.
  const hipsPlain = plain[1].frames.map(f => f.hipsUp), hips = long.frames.map(f => f.hipsUp);
  assert.ok(Math.min(...hips) > Math.min(...hipsPlain) - 0.35 && Math.max(...hips) < Math.max(...hipsPlain) + 0.2,
    `his hips stay where a plain transfer has them, over the board's own place (${f2(Math.min(...hips))} to ${f2(Math.max(...hips))} along his lie; plain: ${f2(Math.min(...hipsPlain))} to ${f2(Math.max(...hipsPlain))})`);
  const halfway = long.frames.reduce((best, f) => Math.abs(f.flip - Math.PI) < Math.abs(best.flip - Math.PI) ? f : best);
  assert.ok(halfway.headUp < -0.3 && halfway.boardUp > 0.3, `halfway round he is upside down about them: his head ${f2(-halfway.headUp)} under his hips, the board ${f2(halfway.boardUp)} over them`);
  const done = long.frames.filter(f => f.progress > SPINE_FLIP.to + 0.01);
  assert.ok(done.length >= 2 && done.every(f => Math.abs(f.flip - 2 * Math.PI) < 1e-9), `it is round with ${done.length} frames of the turn still to go`);
  assert.ok(long.frames.at(-1).off < plain[1].frames.at(-1).off + 0.05 && long.left === 0,
    `and he ends on the far wall as a plain transfer does (${f2(long.frames.at(-1).off)} rad off his lie; plain: ${f2(plain[1].frames.at(-1).off)}), with nothing of it left`);
  assert.ok(long.end.state === 'ride' && long.end.grounded && !long.end.bail, 'he lands it and rides on');
  for (const turn of [...plain, ...over]) assert.ok(turn.sole < 0.003, `both soles stay on the deck through transfer ${turn.number} (worst ${(turn.sole * 1000).toFixed(1)} mm)`);
  assert.ok(over.every(t => t.grab < 0.01 && t.trick === 0), 'nothing is grabbed and no trick is called');
  assert.ok(long.gained === plain[1].gained && short.gained === plain[0].gained, `and it scores what the plain transfer there scores (${long.gained}), no more`);
  assert.ok(redrawnAt > 0 && repeat < 1e-4, `drawing one instant of it five times gives one pose (${repeat.toExponential(1)})`);

  // The third and fourth times through, still with nothing put in place: plain, then over again.
  const third = cascade(world), fourth = cascade(world);
  assert.deepEqual([third, fourth].map(turns => turns.map(t => t.flips)), [[0, 0], [0, 1]],
    'the third time through is plain and the fourth goes over again: the hops between have used up nothing');
  assert.ok(fourth[1].number === 8 && fourth[1].chance === 4, 'eight transfers into the session, four of them with the flight for it');

  // ---- cut short ------------------------------------------------------------------------------
  // A landing that comes before the turn is round ends the transfer under it (the engine zeroes its
  // clock). What was drawn is then brought round the nearer way, at once but not in one frame.
  for (const [name, stopAt, way] of [['past halfway', 3.6, 1], ['before halfway', 1.2, -1]]) {
    let cut = null;
    cascade(world, (turn, frame, input) => {
      if (cut || turn.flips === 0 || frame.flip < stopAt) return;
      const from = p.spineFlipAngle, duration = p.spinePoseDuration, elapsed = p.spinePoseElapsed, angles = [from];
      p.spinePoseDuration = 0; p.spinePoseElapsed = 0;
      for (let k = 0; k < 40 && p.spinePoseFlips > 0; k++) { p.syncVisual(input, CONST.fixedStep); angles.push(p.spineFlipAngle); }
      cut = { from, angles, flips: p.spinePoseFlips };
      // (back as it was: the rest of the run is not what is measured)
      p.spinePoseDuration = duration; p.spinePoseElapsed = elapsed; p.spinePoseFlips = 1;
    }, 2);
    assert.ok(cut, `reference: the turn was cut short ${name}`);
    const steps = cut.angles.slice(1, -1).map((v, k) => v - cut.angles[k]);
    assert.ok(cut.flips === 0 && cut.angles.at(-1) === 0, `cut short ${name} (${f2(deg(cut.from))} degrees round), it is finished and let go`);
    assert.ok(steps.every(s => Math.sign(s) === way), `the nearer way round (${way > 0 ? 'on' : 'back'})`);
    assert.ok(cut.angles.length - 1 <= Math.ceil(0.3 / CONST.fixedStep) && steps.every(s => Math.abs(s) < 0.55),
      `in ${cut.angles.length - 1} frames, ${f2(deg(Math.max(...steps.map(Math.abs))))} degrees at most in one`);
  }

  level.dispose();
  console.log(`PASS spine transfer flip: of the transfers with the flight for it the session's second and fourth go over forwards (one of every three after), never its first, ` +
    `never one too short, and a hop too short uses up no turn (the Side Pipe Lab's cascade, four times through: plain, over, plain, over); ` +
    `in the Side Pipe Lab the drawn body turns ${deg(long.bodySwept).toFixed(0)} degrees for a lie that turns ${deg(long.lieSwept).toFixed(0)}, about his hips, ` +
    `${deg(sharpest).toFixed(1)} degrees a frame at most, round ${done.length} frames before the turn ends; soles on the deck; nothing grabbed, called or scored beyond the transfer; cut short, it finishes the nearer way.`);
});

// ---- the same, drawn the way the game draws it ----------------------------------------------------
await withSkateRuntime(async ({ server, scene, player: p, level: stock, CONST, THREE }) => {
  const lab = await server.ssrLoadModule('/src/levels/side-pipe-lab.ts');
  const { Level, findLevel } = await server.ssrLoadModule('/src/level.ts');
  stock.dispose();
  const entry = findLevel('side-pipe-lab'), level = new Level(scene, entry);
  scene.updateMatrixWorld(true);
  p.competitionMode = false; p.endlessDeaths = true;
  const bot = makeCourseBot({ p, level, CONST, lab, makeInput, parts: entry.data.components });
  const [, long] = cascade({ p, level, CONST, THREE, bot, lab }, undefined, 2);
  assert.ok(long && long.flips === 1 && Math.abs(Math.max(...long.frames.map(f => f.flip)) - 2 * Math.PI) < 1e-6 && long.left === 0,
    'through the game\'s own animation runtime the long transfer of the second time through goes over forwards, a whole turn, with nothing of it left');
  assert.ok(long.bodySwept - long.lieSwept > 2 * Math.PI - 0.6, `the drawn body turns a whole turn more than his lie (${f2(deg(long.bodySwept))} against ${f2(deg(long.lieSwept))} degrees)`);
  assert.ok(long.sole < 0.003 && long.end.state === 'ride' && long.end.grounded && !long.end.bail, `both soles on the deck (worst ${(long.sole * 1000).toFixed(2)} mm), landed and riding`);
  level.dispose();
  console.log(`PASS the same through the game's own animation runtime: ${long.frames.length} frames, soles within ${(long.sole * 1000).toFixed(2)} mm.`);
}, { animationScheme: 'D' });
