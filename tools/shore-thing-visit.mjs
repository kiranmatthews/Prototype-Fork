// Somebody plays Shore Thing with the friend beside them: the real Level, the real Player, the friend's real head (src/coach/brain.ts)
// and his real queue of lines, one physics step after the other and without a sound. Used by test-shore-thing.mjs.
//
//   const v = visit(runtime);  v.from(x, y, z, { board });  v.play(hands, seconds, until);  v.lines, v.said('spin.ask'), v.faults …
//
// `hands(v)` says what is pressed in this step: { moveX, moveY, jumpHeld, spinHeld, grabHeld, grindHeld }.
import { makeInput } from './jungle-cup-harness.mjs';

export async function coachModules(server) {
  const load = name => server.ssrLoadModule(`/src/${name}.ts`), [brain, voice, script, words, speech, roll, takes, course] = await Promise.all(
    ['coach/brain', 'coach/voice', 'coach/shore-thing', 'coach/shore-thing-lines', 'coach/speech', 'coach/roll', 'coach/shore-thing-recordings', 'levels/shore-thing-course'].map(load));
  return { ...brain, ...voice, ...script, ...words, ...speech, ...roll, ...takes, course };
}

const BUTTONS = ['jump', 'spin', 'grab', 'grind', 'transfer'];
export function visit({ coach: C, level, player: p, THREE, dt }, { family = 'xbox', done = false } = {}) {
  const clip = id => { const line = C.LINES[id]; return { file: null, seconds: line ? C.RECORDINGS[C.clipName(id, line, family)] ?? C.readingSeconds(C.spoken(line, family)) : .01 }; };
  const v = { t: 0, lines: [], p, level, C, dt, clip, driven: 0 };
  let voice, brain, roll, before;
  const sit = () => {
    voice?.dispose(); before = {}; roll = new C.RollOn(); v.lines = []; v.driven = 0; v.start = v.t;
    voice = new C.CoachVoice(clip, '', id => { if (id) v.lines.push({ id, at: v.t, where: C.place(p.pos).at, long: clip(id).seconds }); });
    v.brain = brain = new C.CoachBrain(C.SCRIPT, voice, { done });
  };
  const seconds = id => v.lines.find(l => l.id === id)?.at;
  Object.defineProperties(v, { at: { get: () => C.place(p.pos).at }, faults: { get: () => brain.faults }, results: { get: () => brain.results } });
  v.said = id => seconds(id) !== undefined;
  v.fromStart = () => { level.reset(true); p.respawn(level, true, false); sit(); return v; };
  /** From here, as if everything before had been done: `board` in hand or not, `knows` what he has done before (hands of the watch). */
  v.from = (x, y, z, { board = true, knows = [] } = {}) => {
    level.reset(true); p.respawn(level, true, false, { position: new THREE.Vector3(x, y + .1, z), heading: new THREE.Vector3(...(x < 9 ? [0, 0, -1] : [1, 0, 0])) });
    if (board) level.lostBoard.give(); sit(); for (const k of knows) brain.hands[k] = 9; return v;
  };
  v.step = hands => {
    const mine = makeInput(hands); for (const b of BUTTONS) { const on = mine[`${b}Held`]; mine[`${b}Pressed`] = on && !before[b]; mine[`${b}Released`] = !on && !!before[b]; before[b] = on; }
    const pad = { ...mine }, his = brain.driving; pad.consumeEdges = mine.consumeEdges;
    if (his) { Object.assign(pad, his); v.driven += dt; } else roll.help(pad, p.coachRider);
    p.step(dt, pad, level); level.update(dt); p.flushLevelCrateRewards(level); p.commitRenderStep(level); roll.watch(p.coachRider);
    brain.step(dt, p.coachRider, mine, { ...C.place(p.pos), board: level.lostBoard.waiting !== true, saves: level.checkpoints.reduce((n, c) => n + Number(c.active), 0) });
    pad.consumeEdges(); v.t += dt; voice.update(dt / Math.max(.2, brain.scale), false);
  };
  v.play = (hands, limit, until = () => p.state === 'finished') => { const end = v.t + limit; while (v.t < end && !until(v)) v.step(hands(v) ?? {}); return v; };
  sit(); return v;
}

/** A button down for `held` seconds, every `gap`. */
export const every = (v, gap, held = .1, from = 0) => { const t = v.t - v.start - from; return t >= 0 && t % gap < held; };

/** Somebody who has played platformers before and never stops: round the rocks, through the boxes, over the logs, and so on to the gate. */
export function runner({ course: C }) {
  const S = C.SHORE, B = C.BEACH, L = -C.LINE, m = { jump: -9, hang: 0 };
  const steer = p => { const z = -p.pos.z, [a, b] = B.rocks, aim = z > 2 && z < a + 1.6 ? 4.8 : z >= a + 1.6 && z < b + 1.6 ? -4.8 : z < B.boxes - 9 ? -4.8 * Math.max(0, 1 - (z - b) / 16) : 0; return { moveX: Math.max(-1, Math.min(1, (aim - p.pos.x) * .45)), moveY: 1 }; };
  return v => {
    const { p, level, t } = v, x = p.pos.x, z = -p.pos.z, y = p.pos.y, out = {}, near = (a, d) => a - z < d && a - z > -.5, before = (e, d) => e - x < d && e - x > 0;
    const jump = gap => { if (p.grounded && t - m.jump > gap) m.jump = t; };
    const twice = (e, lead, past) => { if (before(e, lead) && !p.freeSkate) jump(.8); if (x > e - lead - 1 && x < past && p.state === 'air' && !p.airJumpUsed && p.vVel < 6 && p.vVel > 1 && t - m.jump < .8) out.jumpHeld = true; };
    if (x < 9 && z < L - 1) {
      if (z < L - 7) Object.assign(out, steer(p)); else { out.moveX = 1; out.moveY = .4; }
      if ([B.log, B.log2, B.ledge, ...B.steps].some(d => near(d, 2))) jump(.35);
      if (near(B.boxes, 2.1) || near(B.stop, 2) || B.more.some((d, i) => near(d, 1.6) && Math.abs(x - (i % 2 ? -2.2 : 2.2)) < 2.4)) out.spinHeld = t % .5 < .12;
    } else {
      out.moveX = 1; if (!p.freeSkate && [S.mouth, S.stop, S.topStop, S.topPile, S.bankStop].some(c => Math.abs(c - x) < 2)) out.spinHeld = t % .5 < .12;
      if (before(S.hop - .5, 2)) jump(.5); twice(S.fence, 2.5, S.fence + 1); twice(S.pond[0], 1.2, S.rock[0]);
      if (p.grounded && x > S.rock[0] && before(S.rock[1], .9)) jump(.5);
      if (y < C.HIGH - 1 && x > S.rock[1] && x < S.pond[1] + .3 && S.pond[1] - x < 1.5) jump(.8);
      for (const [c, top] of [[S.lid, C.HIGH - .5], [S.lid2, S.shelfY - .5]]) if (y > top && Math.abs(x - c) < 1.2) { if (Math.abs(x - c) < .5) out.moveX = 0; jump(1); if (p.state === 'air' && t - m.jump > .25) out.grabHeld = true; }
      if (y > S.stepY - .5 && x > S.step && x < S.sail[1] && !p.freeSkate) { if (before(S.sail[0], 1.2)) jump(.8); if (x > S.sail[0] + .3 && y > S.sailY + .6 && !p.slamActive && p.vVel < 5 && y < S.sailY + 5) out.grabHeld = true; if (x > S.sail[0] + 1 && y < S.topY - 2 && p.slamActive) out.moveX = 0; }
      const rides = [[S.board, S.sand[0] - 6], [S.sail[1] + 2, S.log[0] - 3], [S.log[2] + 2, S.log2[0] - 4], [S.log2[2] + 2, S.moss[0]], [S.out + 4, S.sand2[0] - 6]];
      if (!level.lostBoard.waiting && !p.freeSkate && p.grounded && rides.some(([a, b]) => x > a && x < b)) out.jumpHeld = true;
      if (p.freeSkate && [S.sand, S.sand2].some(([a, b]) => x > a && x < b)) out.grabHeld = true;
      if (!p.freeSkate && (before(S.step, 2) || before(S.shelf, 2) && y < S.shelfY - 1)) jump(.8);
      if ([S.log, S.log2].some(([edge, , to]) => x > edge - 6 && x < to - 1)) { out.grindHeld = true; if (p.state === 'grind') out.moveX = Math.max(-1, Math.min(1, -p.balance * 2.5)); }
      if (p.lipStallT > 0 && p.dropInPerch) { m.perch ??= t; if (t - m.perch > 1 && t - m.perch < 1.1) out.jumpHeld = true; }
      m.hang = p.vertAir ? m.hang + 1 : 0; if (m.hang > 6 && m.hang < 12) out.jumpHeld = true;
    }
    if (t - m.jump < .1) out.jumpHeld = true;
    return out;
  };
}
