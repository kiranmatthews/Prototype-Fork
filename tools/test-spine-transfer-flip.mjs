// The spine transfer that goes over forwards as well.
//
// A transfer is half a forward turn already: the lie he is kept on goes from one wall's normal, through
// wheels-down over the spine, to the far wall's. Shopify's skater sometimes makes a whole turn more on
// the way (a front flip from one vert to the next), and BoneMan does the same, the way that skater
// does: in the grab he has, folded small, at one steady pace from the lip to the landing. One in three
// of the transfers with the flight for it go over (SPINE_FLIP in src/vertSkateMotion.ts), chosen by
// the transfer's number among those. It is the transfer drawn another way and nothing else. This holds
// it to that:
//
//   - which transfers go over: never one with too little flight; of those with it, the take's (the
//     run's) first, then its fifth and its eighth, one of every three, never two running and never more than
//     four without; one turn where the flight is short and two in a long one, never turning faster
//     than he can; and a hop too short to go over is not counted;
//   - its turn: from nothing to the whole of it over the transfer's own clock, at one pace, gathered
//     and lost at the ends, never back;
//   - on the rig, in the Side Pipe Lab's cascade, four times through in one take with nothing put
//     in place: the hop goes over the first time and the third, the long transfer the fourth; and a
//     new run starts the count over, as its replay starts from a level load. The
//     drawn body makes a whole turn more than the lie the simulation keeps (which turns as evenly as
//     ever), about his hips; he is in the grab the whole way round, knees folded, his hand on the
//     board, and halfway he is upside down with the board over him; it is round before he lands and
//     he lands it; both soles stay on the deck; no grab is taken, no trick is called and nothing more
//     is scored than a plain transfer at the same place in a take scores; the same instant drawn again
//     is the same pose;
//   - a turn the landing cuts short is brought round the nearer way, quickly and without a jump;
//   - the same through the game's own animation runtime.
//
// (In Shopify's parks the same variant is checked on the real page: the `spine` case of
// tools/test-shopify-browser.mjs.)
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';
import { makeCourseBot } from './side-pipe-lab-bot.mjs';

const f2 = v => v.toFixed(2), deg = v => v * 180 / Math.PI;

/** The Side Pipe Lab's cascade, ridden once: every frame of each of its transfers. A new run is a new
 * take, and a take starts its count over; `again` rides it once more in the take as it stands instead,
 * back on its deck the way a death puts him back. With `stage`, the take is first put where it says:
 * `variant` transfers made so far, and `chances` of them with the flight to go over. */
function cascade({ p, level, CONST, THREE, bot, lab }, each = () => {}, stage = null, again = false) {
  const run = bot.start({ from: [lab.C1.westLip - 3, lab.C1.westLipY + 0.15], again });
  if (stage) { p.spinePoseVariant = stage.variant; p.spineFlipChances = stage.chances; }
  const UP = new THREE.Vector3(0, 1, 0), node = name => p.riderG.getObjectByName(name);
  // Everything the game pays while this goes on, by its label (the route's own pickups are not paid through here).
  const paid = [], pay = p.score.bind(p);
  p.score = (base, label, held) => { const result = pay(base, label, held); paid.push({ label: label ?? '', pay: result?.pay ?? null }); return result; };
  const turns = []; let wasTurning = false, cur = null, bodyWas = null, lieWas = null, normalWas = null;
  const deckUp = new THREE.Vector3(), deckQ = new THREE.Quaternion();
  for (let k = 0; k < 14 * 60; k++) {
    const pad = run.decide(), input = Object.assign(makeInput({ moveX: pad.moveX, moveY: pad.moveY }), pad), before = paid.length;
    p.step(CONST.fixedStep, input, level); level.update(CONST.fixedStep); p.stepDropInPresentation();
    p.group.updateMatrixWorld(true);
    const over = run.observe();
    const turning = p.spinePoseDuration > 0 && p.vertAir && !p.grounded;
    if (turning && !wasTurning) {
      cur = { number: p.spinePoseVariant, chance: p.spineFlipChances, duration: p.spinePoseDuration, flight: p.spinePoseFlight, flips: p.spinePoseFlips, turn: p.spinePoseTurn,
        kind: p.spinePoseGrab, paid: paid.slice(before), paidFrom: paid.length, frames: [], bodySwept: 0, lieSwept: 0, normalSwept: 0, evenStep: 0, sole: 0, taken: 0, trick: 0 };
      turns.push(cur); bodyWas = lieWas = normalWas = null;
    }
    if (turning) {
      // (the body as it is drawn; and the lie the rig is laid on under it, turned as a transfer's is, before the flip)
      const body = new THREE.Vector3().setFromMatrixColumn(p.bodyGroup.matrixWorld, 1).normalize(), lie = UP.clone().applyQuaternion(p.group.quaternion);
      const hips = p.legs.getWorldPosition(new THREE.Vector3()), head = node('head').getWorldPosition(new THREE.Vector3());
      const board = p.boardG.getWorldPosition(new THREE.Vector3());
      deckUp.copy(UP).applyQuaternion(p.boardG.getWorldQuaternion(deckQ));
      const step = bodyWas ? body.angleTo(bodyWas) : 0, d = p.spineTransferDiagnostics;
      if (bodyWas) {
        const even = p.alignNormal.angleTo(normalWas);
        cur.bodySwept += step; cur.lieSwept += lie.angleTo(lieWas); cur.normalSwept += even; cur.evenStep = Math.max(cur.evenStep, even);
      }
      bodyWas = body; lieWas = lie; normalWas = p.alignNormal.clone();
      cur.sole = Math.max(cur.sole, p.boardG.userData.skateContact.footError);
      // (a grab taken as a trick, or a flip of the board called: neither is what a transfer draws)
      cur.taken = Math.max(cur.taken, p.grabPhase !== 'none' || p.grabbing ? 1 : 0); cur.trick = Math.max(cur.trick, p.flipT, p.specialFlip ? 1 : 0);
      const frame = { progress: p.spinePoseElapsed / p.spinePoseDuration, flip: p.spineFlipAngle, step, grab: d.grabDrawn, knee: p.boardG.userData.vertMotion?.kneeFlex ?? 0,
        hand: d.grabDrawn > 0 ? p.boardG.userData.skateGrab?.error ?? 1 : 0,
        arms: ['elbow-left', 'wrist-left', 'elbow-right', 'wrist-right'].map(name =>
          p.legs.worldToLocal(node(name).getWorldPosition(new THREE.Vector3()))),
        // along the lie he is kept on: his hips over the board's own place, his head over his hips, the board over his hips
        hipsUp: hips.clone().sub(p.pos).dot(lie), headUp: head.clone().sub(hips).dot(lie), boardUp: board.clone().sub(hips).dot(lie), off: body.angleTo(lie),
        // and how far his hips are off the deck, along the deck's own up
        hipsOff: hips.clone().sub(board).dot(deckUp) };
      cur.frames.push(frame);
      each(cur, frame, input);
    }
    if (!turning && wasTurning) { cur.left = p.spineFlipAngle; cur.end = { state: p.state, grounded: p.grounded, bail: p.isBailing }; cur.paidInFlight = paid.slice(cur.paidFrom); }
    wasTurning = turning;
    if (over || (turns.length >= 2 && !turning && cur.end)) break;
  }
  // (a few steps on: whatever was left of a turn is done with)
  for (let k = 0; k < 12; k++) { p.step(CONST.fixedStep, makeInput({ moveX: 1 }), level); level.update(CONST.fixedStep); p.stepDropInPresentation(); }
  for (const turn of turns) turn.leftAfter = p.spineFlipAngle;
  p.score = pay;
  turns.paid = paid;
  return turns;
}

await withSkateRuntime(async ({ server, scene, player: p, level: stock, CONST, THREE }) => {
  const { spineTransferFlips, spineTransferFlipTurn, SPINE_FLIP } = await server.ssrLoadModule('/src/vertSkateMotion.ts');

  // ---- which transfers go over ------------------------------------------------------------
  {
    const room = SPINE_FLIP.least + 0.05, numbers = Array.from({ length: 600 }, (_, k) => k + 1);
    assert.ok(numbers.every(n => spineTransferFlips(n, SPINE_FLIP.least - 0.01) === 0), 'with too little flight no transfer goes over');
    assert.ok(spineTransferFlips(0, room) === 0, 'nor does one that was never counted');
    assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(n => spineTransferFlips(n, room)), [1, 0, 0, 0, 1, 0, 0, 1],
      'of the transfers with the flight, the take\'s first goes over, then its fifth and its eighth');
    const over = numbers.map(n => spineTransferFlips(n, room)), share = over.reduce((a, b) => a + b, 0) / over.length;
    assert.ok(over.every(v => v === 0 || v === 1) && Math.abs(share - SPINE_FLIP.odds) < 1e-9, `one in three of them does (${f2(share)})`);
    let run = 0, longest = 0, gap = 0, widest = 0;
    for (const v of over) { run = v ? run + 1 : 0; gap = v ? 0 : gap + 1; longest = Math.max(longest, run); widest = Math.max(widest, gap); }
    if (process.env.SPINE_FLIP_TRACE) console.log('TRACE schedule', JSON.stringify({ longest, widest, first: over.slice(0, 30).join('') }));
    assert.ok(longest <= 2 && widest <= 4, `never more than two running (${longest}), and never more than four without one (${widest})`);
    assert.ok(new Set(Array.from({ length: 60 }, (_, g) => over.slice(3 * g, 3 * g + 3).indexOf(1))).size === 3, 'and which of each three it is changes from one three to the next');
    // how many turns: as many as his pace makes of the flight, and never one that would have to go faster than he can
    const turnsIn = flight => Math.max(...numbers.slice(0, 9).map(n => spineTransferFlips(n, flight)));
    assert.deepEqual([0.65, 0.9, 1.35, 1.6, 2.1, 2.6, 6].map(turnsIn), [1, 1, 1, 2, 2, 3, 3], 'one turn in a hop and in a second and a third of air, two in a longer flight, never more than three');
    for (let flight = SPINE_FLIP.least; flight < 4; flight += 0.01) {
      const turns = turnsIn(flight);
      assert.ok(turns >= 1 && turns <= SPINE_FLIP.most && (turns === 1 || turns * 360 / flight <= SPINE_FLIP.rate * SPINE_FLIP.fastest + 1e-9), `${f2(flight)} s: ${turns} turn(s), no faster than he can turn`);
    }
  }

  // ---- its turn ---------------------------------------------------------------------------
  {
    const N = 1000, turn = Array.from({ length: N + 1 }, (_, k) => spineTransferFlipTurn(k / N));
    assert.ok(turn[0] === 0 && Math.abs(turn[N] - 1) < 1e-12, 'the turn is nothing at the start of the transfer and whole at its end');
    assert.ok(spineTransferFlipTurn(-0.5) === 0 && Math.abs(spineTransferFlipTurn(1.5) - 1) < 1e-12, 'and stays whole once the clock has run past it');
    const pace = turn.slice(1).map((v, k) => (v - turn[k]) * N), fastest = Math.max(...pace);
    assert.ok(pace.every(v => v >= -1e-12), 'it never goes back');
    const steady = pace.filter(v => v > fastest * 0.999).length / N;
    assert.ok(pace[0] < .001 && pace.at(-1) < .001 && fastest < 1.18 && steady > 1 - 2 * SPINE_FLIP.ease - 0.01,
      `it goes round at one pace from the lip to the landing (${f2(fastest)} of an even turn, and at that for ${f2(steady)} of the flight)`);
    assert.ok(Math.max(...pace.slice(1).map((v, k) => Math.abs(v - pace[k]))) <= fastest * .0101, 'velocity eases into and out of the extra rotation without a jerk');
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
  const node = name => p.riderG.getObjectByName(name), where = name => node(name).getWorldPosition(new THREE.Vector3());
  const TRUNK = ['spine', 'chest', 'neck', 'head'], ARMS = ['elbow-left', 'wrist-left', 'elbow-right', 'wrist-right'];

  // Ridden again and again in the one take, nothing put in place: a new run, then back on the cascade's deck
  // three times the way a death puts him back. Both of the cascade's transfers have the flight for it (the
  // hop only just: two thirds of a second to the wall), so each time through is two of the take's chances:
  // the hop is its first (over), its third (plain), its fifth (over) and its seventh (plain); the long
  // transfer its second, fourth and sixth (plain) and its eighth (over).
  let repeat = null;
  const first = cascade(world, (turn, frame, input) => {
    // The same instant drawn four more times, a third of the way round: the same pose.
    if (turn.flips > 0 && !repeat && frame.flip > 2) {
      const trunk = [p.bodyGroup.quaternion.clone(), ...TRUNK.map(name => node(name).quaternion.clone())], at = p.bodyGroup.position.clone(), arms = ARMS.map(where);
      for (let again = 0; again < 4; again++) { p.syncVisual(input, 0); p.group.updateMatrixWorld(true); }
      repeat = { at: frame.flip, turned: Math.max(p.bodyGroup.quaternion.angleTo(trunk[0]), ...TRUNK.map((name, i) => node(name).quaternion.angleTo(trunk[i + 1]))),
        shifted: p.bodyGroup.position.distanceTo(at), moved: Math.max(...ARMS.map((name, i) => where(name).distanceTo(arms[i]))) };
    }
  });
  const second = cascade(world, undefined, null, true), third = cascade(world, undefined, null, true), fourth = cascade(world, undefined, null, true);
  const passes = [first, second, third, fourth], all = passes.flat();
  // A rigid grab could pass the turn and grip checks purely by spinning
  // about the hips. Look for follow-through inside that moving frame.
  let heldWindows = 0;
  for (const { frames } of all) for (let i = 9; i < frames.length; i++) {
    const window = frames.slice(i - 9, i + 1);
    if (!window.every(f => f.grab > .95)) continue;
    heldWindows++;
    assert.ok(window.some(f => f.arms.some((v, j) => v.distanceTo(window[0].arms[j]) > .004)),
      'both arms froze during the held transfer');
  }
  assert.ok(heldWindows > 0, 'missing a sustained transfer grab');
  const sharpest = t => Math.max(...t.frames.map(f => f.step)), jerk = t => Math.max(...t.frames.slice(2).map((f, k) => Math.abs(f.step - t.frames[k + 1].step)));
  if (process.env.SPINE_FLIP_TRACE) console.log('TRACE', JSON.stringify({ repeat, passes: passes.map(turns => turns.map(t => ({ n: t.number, chance: t.chance, kind: t.kind, flight: +t.flight.toFixed(3), d: +t.duration.toFixed(3),
    flips: t.flips, frames: t.frames.length, body: +deg(t.bodySwept).toFixed(1), lie: +deg(t.lieSwept).toFixed(1), normal: +deg(t.normalSwept).toFixed(1), turn: +deg(t.turn).toFixed(1), paid: t.paid, inFlight: t.paidInFlight,
    sole: +(1000 * t.sole).toFixed(2), even: +t.evenStep.toFixed(3), left: t.left, taken: t.taken, trick: t.trick, sharpest: +deg(sharpest(t)).toFixed(1), jerk: +deg(jerk(t)).toFixed(1),
    hips: [Math.min(...t.frames.map(f => f.hipsUp)), Math.max(...t.frames.map(f => f.hipsUp))].map(v => +v.toFixed(2)), off: +t.frames.at(-1).off.toFixed(3) }))) }));

  assert.ok(passes.every(turns => turns.length === 2), 'reference: the cascade makes its two transfers each time through');
  assert.ok(all.every(t => t.flight >= SPINE_FLIP.least), `reference: both have the flight for it (${f2(first[0].flight)} s and ${f2(first[1].flight)} s to the wall)`);
  assert.deepEqual(all.map(t => t.number), [1, 2, 3, 4, 5, 6, 7, 8], 'reference: eight transfers into the take');
  assert.deepEqual(all.map(t => t.chance), [1, 2, 3, 4, 5, 6, 7, 8], 'every one of them is counted towards the next to go over');
  assert.deepEqual(passes.map(turns => turns.map(t => t.flips)), [[1, 0], [0, 0], [1, 0], [0, 1]],
    'the hop goes over the first time through and the third, the long transfer the fourth: the take\'s first, fifth and eighth with the flight for it');
  assert.ok(all.every(t => t.flips > 0 || t.frames.every(f => f.flip === 0)), 'and a transfer that does not go over is turned not at all');
  // A new run is a new take, and its replay starts from a level load: the count starts over with it, so the
  // replay draws the same transfers going over as the run did.
  const fresh = cascade(world);
  assert.deepEqual(fresh.map(t => [t.number, t.chance, t.flips]), [[1, 1, 1], [2, 2, 0]],
    `a new run starts the count over: the hop is its first transfer again, and goes over (${JSON.stringify(fresh.map(t => [t.number, t.chance, t.flips]))})`);

  // Each that goes over, against the plain transfer from the same place.
  const hopPlain = second[0], longPlain = first[1];
  for (const [name, t, plain] of [['the hop, the first time through', first[0], hopPlain], ['the hop, the third time through', third[0], hopPlain], ['the long transfer, the fourth time through', fourth[1], longPlain]]) {
    const whole = 2 * Math.PI * t.flips, flips = t.frames.map(f => f.flip);
    assert.equal(t.flips, 1, `${name}: one turn in ${f2(t.flight)} s`);
    assert.ok(flips.every((v, k) => !k || v >= flips[k - 1] - 1e-9) && Math.abs(Math.max(...flips) - whole) < 1e-6, `${name}: it goes round the one way, a whole turn`);
    assert.ok(t.frames.every(f => Math.abs(f.flip - whole * spineTransferFlipTurn(f.progress)) < 1e-9), `${name}: at one pace on the transfer's own clock, from the lip`);
    assert.ok(t.bodySwept - t.lieSwept > whole - 0.6 && t.bodySwept - plain.bodySwept > whole - 0.6,
      `${name}: the drawn body turns a whole turn more than the lie he is kept on (${f2(deg(t.bodySwept))} degrees against ${f2(deg(t.lieSwept))}; the plain transfer there: ${f2(deg(plain.bodySwept))})`);
    assert.ok(Math.abs(t.lieSwept - plain.lieSwept) < 0.01, `${name}: that lie is turned as a plain transfer's is, and no more (${f2(deg(t.lieSwept))} degrees; plain: ${f2(deg(plain.lieSwept))})`);
    assert.ok(Math.abs(t.normalSwept - t.turn) < 0.1 && t.evenStep < 0.2,
      `${name}: and under it the normal the simulation eases, and a camera reads for its up, makes the transfer's own turn as evenly as ever (${f2(deg(t.normalSwept))} of ${f2(deg(t.turn))} degrees, ${f2(t.evenStep)} rad at most in a step)`);
    // not a snap: he turns a turn and a half in the flight he has, and is never far off the pace that makes
    const even = (whole + t.turn) / t.frames.length;
    assert.ok(sharpest(t) < 1.7 * even && jerk(t) < 0.5 * even, `${name}: it is not a snap: ${f2(deg(sharpest(t)))} degrees in a frame at most (${f2(deg(even))} would be an even pace), ` +
      `its pace changing by ${f2(deg(jerk(t)))} at most from one frame to the next`);
    // About his hips: they stay over the board's own place the whole way round.
    const hipsPlain = plain.frames.map(f => f.hipsUp), hips = t.frames.map(f => f.hipsUp);
    assert.ok(Math.min(...hips) > Math.min(...hipsPlain) - 0.25 && Math.max(...hips) < Math.max(...hipsPlain) + 0.2,
      `${name}: his hips stay where a plain transfer has them, over the board's own place (${f2(Math.min(...hips))} to ${f2(Math.max(...hips))} along his lie; plain: ${f2(Math.min(...hipsPlain))} to ${f2(Math.max(...hipsPlain))})`);
    // In the grab he has: folded small with his hand on the board while it goes round; upside down halfway, the board over him.
    const folded = t.frames.filter(f => f.flip > 0.3 * whole && f.flip < 0.5 * whole);
    assert.ok(folded.length >= 5 && folded.every(f => f.grab > 0.95 && f.knee > 2 && f.hand < 0.005 && f.hipsOff < 0.8),
      `${name}: he goes round in his ${t.kind} grab, folded small (${folded.length} frames: knees ${f2(Math.min(...folded.map(f => f.knee)))} rad at the least, hips ${f2(Math.max(...folded.map(f => f.hipsOff)))} m off the deck at the most, ` +
      `his hand ${(1000 * Math.max(...folded.map(f => f.hand))).toFixed(1)} mm off the board at the most)`);
    const halfway = t.frames.reduce((best, f) => Math.abs(f.flip - whole / 2) < Math.abs(best.flip - whole / 2) ? f : best);
    assert.ok(halfway.headUp < -0.3 && halfway.boardUp > 0.2, `${name}: halfway round he is upside down about his hips: his head ${f2(-halfway.headUp)} under them, the board ${f2(halfway.boardUp)} over them`);
    assert.ok(t.frames.at(-1).grab < 0.05, `${name}: and he has let the board go for the wall (${f2(t.frames.at(-1).grab)} of the grab left)`);
    const done = t.frames.filter(f => Math.abs(f.flip - whole) < 1e-9);
    assert.ok(done.length >= 2 && t.left === 0 && t.leftAfter === 0, `${name}: it is round with ${done.length} frames still to the wall, and nothing of it is left after`);
    assert.ok(t.frames.at(-1).off < plain.frames.at(-1).off + 0.05, `${name}: he ends on the far wall as a plain transfer does (${f2(t.frames.at(-1).off)} rad off his lie; plain: ${f2(plain.frames.at(-1).off)})`);
    assert.ok(t.end.state === 'ride' && t.end.grounded && !t.end.bail, `${name}: he lands it and rides on`);
  }
  for (const t of all) assert.ok(t.sole < 0.003, `both soles stay on the deck through transfer ${t.number} (worst ${(t.sole * 1000).toFixed(1)} mm)`);
  // It is the transfer drawn another way: nothing taken, nothing called, nothing more paid.
  assert.ok(all.every(t => t.taken === 0 && t.trick === 0), 'no grab is taken and no trick is called in any of them: the grab he is drawn in is the transfer\'s, not a trick');
  assert.ok(passes.every(turns => turns.paid.every(entry => entry.label === 'Spine Transfer') && turns.paid.length === 2), 'nothing is paid, the whole way through, but the two transfers');
  assert.ok(all.every(t => t.paid.length === 1 && t.paidInFlight.length === 0), 'each is paid once, as it is made, and nothing more while he is in the air');
  // In one take each Spine Transfer pays less than the one before it (a trick loses value as a run repeats it),
  // so the plain transfer to set one that goes over against is the one at the same place in another take: one
  // put a chance on, nothing else, in which the long transfer goes over the second time through and the hop
  // the fourth, and every transfer that goes over above is plain.
  const shifted = [cascade(world, undefined, { variant: 0, chances: 1 })];
  for (let k = 0; k < 3; k++) shifted.push(cascade(world, undefined, null, true));
  const payOf = runs => runs.flat().map(t => t.paid[0]?.pay ?? null);
  assert.deepEqual(shifted.map(turns => turns.map(t => t.flips)), [[0, 0], [0, 1], [0, 0], [1, 0]],
    'reference: put a chance on, the long transfer goes over the second time through and the hop the fourth');
  assert.ok(shifted.every(turns => turns.length === 2 && turns.paid.length === 2 && turns.paid.every(entry => entry.label === 'Spine Transfer')),
    'reference: and nothing is paid there either but the two transfers each time through');
  assert.deepEqual(payOf(passes), payOf(shifted),
    `and one that goes over is paid what the plain one at the same place in the take is (${payOf(passes).join(', ')}: ` +
    `the first, fifth and eighth over here and plain there, the fourth and seventh the other way round)`);
  assert.ok(repeat && repeat.turned < 1e-4 && repeat.shifted < 1e-4 && repeat.moved < 0.001,
    `drawing one instant of it five times gives one pose (trunk and head ${repeat?.turned.toExponential(1)} rad, elbows and wrists ${(1000 * (repeat?.moved ?? 1)).toFixed(2)} mm)`);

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
    }, { variant: 0, chances: 0 });
    assert.ok(cut, `reference: the turn was cut short ${name}`);
    const steps = cut.angles.slice(1, -1).map((v, k) => v - cut.angles[k]);
    assert.ok(cut.flips === 0 && cut.angles.at(-1) === 0, `cut short ${name} (${f2(deg(cut.from))} degrees round), it is finished and let go`);
    assert.ok(steps.every(s => Math.sign(s) === way), `the nearer way round (${way > 0 ? 'on' : 'back'})`);
    assert.ok(cut.angles.length - 1 <= Math.ceil(0.3 / CONST.fixedStep) && steps.every(s => Math.abs(s) < 0.55),
      `in ${cut.angles.length - 1} frames, ${f2(deg(Math.max(...steps.map(Math.abs))))} degrees at most in one`);
  }

  level.dispose();
  const [hop, , long] = [first[0], third[0], fourth[1]];
  console.log(`PASS spine transfer flip: of the transfers with the flight for it the take's first, fifth and eighth go over forwards (one of every three), ` +
    `never one too short (the Side Pipe Lab's cascade, four times through: the hop, nothing, the hop, the long one); ` +
    `the hop's drawn body turns ${deg(hop.bodySwept).toFixed(0)} degrees for a lie that turns ${deg(hop.lieSwept).toFixed(0)}, about his hips, in his ${hop.kind} grab, ` +
    `${deg(sharpest(hop)).toFixed(1)} degrees a frame at most (the long one: ${deg(sharpest(long)).toFixed(1)}); round before the wall; soles on the deck; no grab taken, no trick called, nothing paid beyond the transfer; cut short, it finishes the nearer way.`);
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
  // (a take's first transfer with the flight: the hop)
  const [hop] = cascade({ p, level, CONST, THREE, bot, lab });
  assert.ok(hop && hop.flips === 1 && Math.abs(Math.max(...hop.frames.map(f => f.flip)) - 2 * Math.PI) < 1e-6 && hop.left === 0,
    'through the game\'s own animation runtime the take\'s first transfer goes over forwards, a whole turn, with nothing of it left');
  assert.ok(hop.bodySwept - hop.lieSwept > 2 * Math.PI - 0.6, `the drawn body turns a whole turn more than his lie (${f2(deg(hop.bodySwept))} against ${f2(deg(hop.lieSwept))} degrees)`);
  assert.ok(hop.sole < 0.003 && hop.end.state === 'ride' && hop.end.grounded && !hop.end.bail, `both soles on the deck (worst ${(hop.sole * 1000).toFixed(2)} mm), landed and riding`);
  assert.ok(hop.taken === 0 && hop.trick === 0 && hop.paid.length === 1 && hop.paid[0].label === 'Spine Transfer', 'and it is no trick there either');
  level.dispose();
  console.log(`PASS the same through the game's own animation runtime: ${hop.frames.length} frames, soles within ${(hop.sole * 1000).toFixed(2)} mm.`);
}, { animationScheme: 'D' });
