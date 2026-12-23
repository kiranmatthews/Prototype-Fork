// Somebody plays Shore Thing with the friend beside them: the real Level, the real Player, the friend's real head (src/coach/brain.ts)
// and his real queue of lines, one physics step after the other and without a sound. Used by test-shore-thing.mjs.
//
//   const v = visit(runtime);  v.from(x, y, z, { board });  v.play(hands, seconds, until);  v.lines, v.said('spin.ask'), v.faults …
//
// `hands(v)` says what is pressed in this step: { moveX, moveY, jumpHeld, spinHeld, grabHeld, grindHeld }.
import { makeInput } from './jungle-cup-harness.mjs';

export async function coachModules(server) {
  const load = name => server.ssrLoadModule(`/src/${name}.ts`), [brain, voice, script, words, speech, roll, lending, takes, course] = await Promise.all(
    ['coach/brain', 'coach/voice', 'coach/shore-thing', 'coach/shore-thing-lines', 'coach/speech', 'coach/roll', 'coach/lending', 'coach/shore-thing-recordings', 'levels/shore-thing-course'].map(load));
  return { ...brain, ...voice, ...script, ...words, ...speech, ...roll, ...lending, ...takes, course };
}

const BUTTONS = ['jump', 'spin', 'grab', 'grind', 'transfer'];
/** Which way he looks at a place: along the line where it is seen from the side, into the screen before and after it. */
const facing = (C, x) => x < 9 || x > C.course.SHORE.end ? [0, 0, -1] : [1, 0, 0];

export function visit({ coach: C, level, player: p, THREE, dt }, { family = 'xbox', done = false } = {}) {
  const clip = id => { const line = C.LINES[id]; return { file: null, seconds: line ? C.RECORDINGS[C.clipName(id, line, family)] ?? C.readingSeconds(C.spoken(line, family)) : .01 }; };
  const v = { t: 0, real: 0, lines: [], p, level, C, dt, clip, driven: 0 };
  let voice, brain, roll, lending, before;
  const sit = () => {
    voice?.dispose(); before = {}; roll = new C.RollOn(); lending = new C.Lending(); v.lines = []; v.driven = 0; v.start = v.t;
    // `at` is his time, `real` the listener's: where the friend slows the world down for a moment, his own voice goes on as ever
    voice = new C.CoachVoice(clip, '', id => { if (id) v.lines.push({ id, at: v.t, real: v.real, where: C.place(p.pos).at, long: clip(id).seconds }); });
    v.brain = brain = new C.CoachBrain(C.SCRIPT, voice, { done });
  };
  const seconds = id => v.lines.find(l => l.id === id)?.at;
  Object.defineProperties(v, { at: { get: () => C.place(p.pos).at }, faults: { get: () => brain.faults }, results: { get: () => brain.results } });
  v.said = id => seconds(id) !== undefined;
  /** The lines that something else was said into, and by how many seconds. */
  v.cut = () => v.lines.slice(1).flatMap((b, k) => { const a = v.lines[k], short = a.long - (b.real - a.real); return short > .03 ? [`"${a.id}" by "${b.id}", ${short.toFixed(1)} s before its end`] : []; });
  v.fromStart = () => { level.reset(true); p.respawn(level, true, false); sit(); return v; };
  /** From here, as if everything before had been done: `board` in hand or not, `knows` what he has done before (hands of the watch). */
  v.from = (x, y, z, { board = true, knows = [] } = {}) => {
    level.reset(true); p.respawn(level, true, false, { position: new THREE.Vector3(x, y + .1, z), heading: new THREE.Vector3(...facing(C, x)) });
    if (board) level.lostBoard.give(); sit(); for (const k of knows) brain.hands[k] = 9; return v;
  };
  v.step = hands => {
    const mine = makeInput(hands); for (const b of BUTTONS) { const on = mine[`${b}Held`]; mine[`${b}Pressed`] = on && !before[b]; mine[`${b}Released`] = !on && !!before[b]; before[b] = on; }
    const pad = { ...mine }; pad.consumeEdges = mine.consumeEdges;
    if (lending.pass(pad, brain.driving)) v.driven += dt; else roll.help(pad, p.coachRider);
    p.step(dt, pad, level); level.update(dt); p.flushLevelCrateRewards(level); p.commitRenderStep(level);
    const place = C.place(p.pos); roll.watch(p.coachRider, place.sideways);
    brain.step(dt, p.coachRider, mine, { ...place, board: level.lostBoard.waiting !== true, saves: level.checkpoints.reduce((n, c) => n + Number(c.active), 0) });
    pad.consumeEdges(); v.t += dt; const real = dt / Math.max(.2, brain.scale); v.real += real; voice.update(real, false);
  };
  v.play = (hands, limit, until = () => p.state === 'finished') => { const end = v.t + limit; while (v.t < end && !until(v)) v.step(hands(v) ?? {}); return v; };
  sit(); return v;
}

/** A button down for `held` seconds, every `gap`. */
export const every = (v, gap, held = .1, from = 0) => { const t = v.t - v.start - from; return t >= 0 && t % gap < held; };
const clamp = (x, a = -1, b = 1) => Math.max(a, Math.min(b, x));

/** Somebody who has played platformers before and never stops: round the rocks, through the boxes and the crab, over the logs, and so on to the gate.
 *  `tricks` is what he does over each ramp of the garden: nothing, a flip, a grab, or both. */
export function runner({ course: C }, tricks = [null, 'flip', 'grab', 'both']) {
  const S = C.SHORE, B = C.BEACH, A = C.GARDEN, L = -C.LINE, RAMPS = [...A.ramps, A.last];
  const m = { jump: -9, spin: -9, hang: 0, perch: undefined, off: undefined };
  return v => {
    const { p, level, t } = v, x = p.pos.x, z = -p.pos.z, y = p.pos.y, out = {}, riding = p.freeSkate, board = !level.lostBoard.waiting, air = p.state === 'air';
    /** A tap, if there has been none for `gap` seconds. */
    const jump = gap => { if (p.grounded && t - m.jump > gap) m.jump = t; }, spin = () => { if (t - m.spin > .5) m.spin = t; }, balance = () => clamp(-p.balance * 2.5);

    if (x < 9 && z < L - 1) beach(); else if (x < S.end - 2) shore(); else garden();
    if (t - m.jump < .1) out.jumpHeld = true;
    if (t - m.spin < .12) out.spinHeld = true;
    return out;

    /** Up the beach, on foot. */
    function beach() {
      const near = (d, reach) => d - z < reach && d - z > -.5, [a, b] = B.rocks;
      const aim = z > 2 && z < a + 1.6 ? 4.8 : z >= a + 1.6 && z < b + 1.6 ? -4.8 : z < B.boxes - 9 ? -4.8 * Math.max(0, 1 - (z - b) / 16) : 0;
      if (z < L - 7) { out.moveX = clamp((aim - x) * .45); out.moveY = 1; } else { out.moveX = 1; out.moveY = .4; }
      if ([B.log, B.log2, B.ledge, ...B.steps].some(d => near(d, 2))) jump(.35);
      if (near(B.boxes, 2.1) || near(B.stop, 2) || near(B.crab, 2.8) || B.more.some((d, i) => near(d, 1.6) && Math.abs(x - (i % 2 ? -2.2 : 2.2)) < 2.4)) spin();
    }

    /** Along the shore, seen from the side: down into the cave, up the cliff, through the pools, down the hill and over the high wall. */
    function shore() {
      const before = (edge, reach) => edge - x < reach && edge - x > 0;
      const twice = (edge, lead, past) => { if (riding) return; if (before(edge, lead)) jump(.8); if (x > edge - lead - 1 && x < past && air && !p.airJumpUsed && p.vVel < 6 && p.vVel > 1 && t - m.jump < .8) out.jumpHeld = true; };
      out.moveX = 1;
      if (!riding && [S.mouth, S.stop, S.topStop, S.topPile, S.bankStop].some(c => Math.abs(c - x) < 2)) spin();
      if (before(S.hop - .5, 2)) jump(.5);
      twice(S.fence, 2.5, S.fence + 1); twice(S.pond[0], 1.2, S.rock[0]); twice(S.high, 2.5, S.high + 1);
      if (p.grounded && x > S.rock[0] && before(S.rock[1], .9)) jump(.5);
      if (y < C.HIGH - 1 && x > S.rock[1] && x < S.pond[1] + .3 && S.pond[1] - x < 1.5) jump(.8);
      if (y > C.HIGH - .5 && Math.abs(x - S.lid) < 1.2) { if (Math.abs(x - S.lid) < .5) out.moveX = 0; jump(1); if (air && t - m.jump > .25) out.grabHeld = true; }
      if (!riding && before(S.step, 2)) jump(.8);
      if (!riding && y > S.stepY - .5 && x > S.step && x < S.sail[1]) {
        if (before(S.sail[0], 1.2)) jump(.8);
        if (x > S.sail[0] + .3 && y > S.sailY + .6 && y < S.sailY + 5 && !p.slamActive && p.vVel < 5) out.grabHeld = true;
        if (x > S.sail[0] + 1 && y < S.topY - 2 && p.slamActive) out.moveX = 0;
      }
      const rides = [[S.board, S.sand[0] - 6], [S.sail[1] + 2, S.log[0] - 3], [S.log[2] + 2, S.log2[0] - 4], [S.log2[2] + 2, S.moss[0]], [S.out + 4, S.high - 30]];
      if (board && !riding && p.grounded && rides.some(([a, b]) => x > a && x < b)) out.jumpHeld = true;
      if (riding && x > S.sand[0] && x < S.sand[1]) out.grabHeld = true;
      if ([S.log, S.log2].some(([edge, , end]) => x > edge - 6 && x < end - 1)) { out.grindHeld = true; if (p.state === 'grind') out.moveX = balance(); }
      if (p.lipStallT > 0 && p.dropInPerch) { m.perch ??= t; if (t - m.perch > 1 && t - m.perch < 1.1) out.jumpHeld = true; }
      m.hang = p.vertAir ? m.hang + 1 : 0; if (m.hang > 6 && m.hang < 12) out.jumpHeld = true;
      if (riding && x > S.out + 8 && x < S.kick - .6) out.jumpHeld = true; // down the hill, and over the boxes
      if (x > S.high - 7 && x < S.high + .4 && (riding || air)) out.jumpHeld = t % .15 < .075; // off the board, and over the wall
    }

    /** Down through the garden, into the screen: ramps, handrails, two pools and a last ramp. */
    function garden() {
      const d = z - L, u = x - A.x, ridge = [A.pools[1], A.pools[2]].some(q => Math.abs(d - q) < 1.9);
      out.moveY = 1; out.moveX = d < A.start ? Math.max(0, clamp(-u * .3)) + (d > 0 ? clamp(-u * .4) : 0) : clamp(-u * .4);
      for (const [i, pile] of A.piles.entries()) if (d > pile - 24 && d < pile + 1) out.moveX = clamp(((i ? -2.4 : 2.4) - u) * .35);
      if (!riding && A.stops.some(q => Math.abs(q - d) < 2)) spin();
      if (board && !riding && p.grounded && d > A.start + 1 && d < A.sand[0] - 10) out.jumpHeld = true;
      const i = RAMPS.findIndex(end => d > end - 22 && d < end + 26);
      if (i >= 0 && (riding || air)) {
        if (d < RAMPS[i] - .6) out.jumpHeld = true;
        if (air && d > RAMPS[i] - 1) {
          m.off ??= t; const flown = t - m.off, trick = tricks[i];
          if ((trick === 'flip' || trick === 'both') && flown > .1 && flown < .2) out.spinHeld = true;
          if ((trick === 'grab' && flown > .1 || trick === 'both' && flown > .55) && flown < .85) out.grabHeld = true;
        } else m.off = undefined;
      }
      if (d > A.steps - 6 && d < A.rails[1] - .5) out.grindHeld = true;
      if (p.state === 'grind') { out.moveY = 0; out.moveX = balance(); }
      if (p.coachRider.perched) out.jumpHeld = t % .8 < .1;
      m.hang = p.vertAir && ridge ? m.hang + 1 : 0; if (m.hang > 6 && m.hang < 12) out.jumpHeld = true;
    }
  };
}
