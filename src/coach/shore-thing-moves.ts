import { GARDEN as A, HIGH, LINE, SHORE as S } from '../levels/shore-thing-course';
import type { Lesson, Now, Place, Pool } from './brain';
import type { Cue, CueKey } from './types';
import { CoachWatch, type Air, type Button } from './watch';

// THE MOVES, EACH TAUGHT ONE WAY WHEREVER IT COMES UP: how it is shown, how one mistake is told from another, and how the friend does
// it himself if he is asked to. What is taught where is in shore-thing.ts, and the words are in shore-thing-lines.ts.

// ---------------------------------------------------------------- where he is --
/** Metres along the course: up the beach, round the corner, along the shore (20 more once he is under the lid), round the other corner and down the garden. */
export const SIDE = -LINE, CAVE = 20, OUT = SIDE + CAVE;
/** So many metres down the garden. */
export const down = (d: number): number => OUT + A.x + d;
export function place({ x, y, z }: { readonly x: number; readonly y: number; readonly z: number }): Pick<Place, 'at' | 'sideways'> {
  if (x <= S.turn) return { at: Math.min(SIDE, -z) + (z < LINE + 12 ? Math.max(0, x) : 0), sideways: false };
  if (x > S.end) { const d = Math.max(0, LINE - z), short = Math.max(0, A.x - x); return { at: down(d) - short * Math.max(0, 1 - d / A.start), sideways: false }; }
  return { at: SIDE + x + (x >= S.cave[1] || x > S.cave[0] && y < HIGH - 2 ? CAVE : 0), sideways: true };
}
/** How far he is along the way he is on: to the right from the side, into the screen otherwise. */
export const along = (n: Now): number => n.sideways ? n.rider.position.x : -n.rider.position.z;
/** Where a trip through the air began and ended, along the same way. */
export const trip = (n: Now, air: Air): readonly [from: number, to: number] => n.sideways ? [air.x0, air.x1] : [-air.z0, -air.z1];

// ---------------------------------------------------------------- small words for what hands do --
const key = (action: CueKey['action'], how: CueKey['how']): CueKey => ({ action, how });
export const tap = (a: Button): CueKey => key(a, 'tap'), hold = (a: Button): CueKey => key(a, 'hold'), off = (a: Button): CueKey => key(a, 'off');
export const UP = key('moveUp', 'lean'), RIGHT = key('moveRight', 'lean'), LEFT = key('moveLeft', 'lean');
/** The way on, as the stick is pushed. */
export const onward = (n: Now): CueKey => n.sideways ? RIGHT : UP;
/** A tap by his own thumbs: down for a moment, and not again for a while. */
export const tapping = (n: Now, b: Button, gap = .5): boolean => { const k = n.hands.buttons[b]; return k.down ? k.for < .06 : k.since > gap; };
/** The next press of a button once he had left the ground. */
export const later = (air: Air, b: Button) => CoachWatch.press(air, b, .001);
export const pushing = (n: Now): boolean => n.hands.along > .5;
/** Pushing on, and getting nowhere. */
export const against = (n: Now, name: string, seconds: number, on = true, again?: number): boolean =>
  n.held(name, on && pushing(n) && n.rider.speed < .6 && n.rider.grounded && !n.rider.spinning && !n.hands.buttons.jump.down, seconds, again);
export const said = (n: Now, id: string): boolean => n.ago(id) < Infinity;
export const mid = (a: number, b: number): number => (a + b) / 2;
export const among = (v: number, a: number, b: number): boolean => v > a && v < b;
/** A ring that closes on the button while he comes nearer, for the eyes to count along: open a good half second before, shut on
 *  the moment. From the first log on it says the same thing; at the pools it is needed. */
const RING = .7;
export const closing = (n: Now, metres: number): number | undefined => {
  const { rider } = n; if (!rider.grounded || Math.abs(rider.speed) < 3 || metres > Math.abs(rider.speed) * RING) return undefined;
  return Math.max(0, metres / Math.abs(rider.speed) / RING);
};
/** The same in the air, for the second of two presses: shut this many seconds after he left the ground. */
export const airborne = (n: Now, best: number): number | undefined => n.hands.air ? Math.max(0, 1 - n.hands.air.t / best) : undefined;
/** He keeps Jump down on the ground and waits for something to happen: it happens when he lets go. (On his way he would be on the board by now, if he had it.) */
export const LET_GO: Pool = ['jump.letgo', 'jump.letgo2'];
export const clinging = (n: Now): Pool | null => n.rider.grounded && !n.rider.onBoard && n.hands.buttons.jump.for > .6 && (!n.board || Math.hypot(n.hands.along, n.hands.across) < .3) ? LET_GO : null;

// ---------------------------------------------------------------- on his feet --
/** A log across the way: `log` along the course. */
export const over = (id: string, from: number, log: number, more: Partial<Lesson> = {}): Lesson => ({ id, from, to: log + 5.5, patience: 3, nudges: n => n.hands.jammed > .5 ? ['hop.bump', 'hop.nudge'] : ['hop.nudge'],
  known: n => n.hands.jumps > 0, doing: n => n.hands.air?.jumped === true && log - n.at < 6, live: clinging, lives: LET_GO,
  cue: n => ({ keys: [tap('jump')], close: closing(n, log - 2.2 - n.at) }),
  passed: n => n.rider.grounded && n.at > log + .6,
  wrong: (n, air) => against(n, 'bump', .9, log - n.at < 1.6) ? 'bump' : air?.jumped && air.pushed <= .4 ? 'still' : null, fixes: { bump: ['hop.bump', 'hop.nudge'], still: ['jump.move'] },
  slow: n => n.hands.buttons.jump.down ? .7 : 1,
  drive: n => ({ along: 1, jump: log - n.at < 2.2 && tapping(n, 'jump', 1) }), ...more });

/** A step up that he can only take with a jump. (He is left to find it out: most jump just as somebody would tell them to.) */
export const step = (id: string, from: number, wall: number, top: number, more: Partial<Lesson> = {}): Lesson => ({ id, from, to: wall + 2.5, patience: 3.5, nudges: ['ledge.nudge', 'ledge.nudge2'],
  known: n => n.hands.jumps > 1, cue: n => ({ keys: [tap('jump')], close: closing(n, wall - 1.8 - n.at) }), live: clinging, doing: n => n.hands.air?.jumped === true || n.rider.state === 'hang',
  passed: n => n.rider.position.y > top - .3 && (n.rider.grounded || n.at > wall + .4),
  wrong: (n, air) => n.rider.onBoard ? null : against(n, 'bump', .9, wall - n.at < 1.8) ? 'bump' : air?.jumped && air.end === 'ground' && air.y1 < top - .5 ? (air.pushed < .4 ? 'still' : wall - n.at > 1.4 ? 'early' : null) : null,
  fixes: { bump: ['ledge.nudge', 'ledge.nudge2'], still: ['ledge.push'], early: ['ledge.close'] },
  slow: n => n.hands.buttons.jump.down ? .7 : 1,
  drive: n => ({ along: 1, jump: !n.rider.onBoard && wall - n.at < 2 && tapping(n, 'jump', 1), grab: n.rider.onBoard }), ...more });

/** The first thing that was wrong with a pair of taps. */
const taps = (air: Air): string => { const second = later(air, 'jump'); return !second ? 'one' : second.held > .22 ? 'long' : second.at > .42 ? 'late' : air.pushed < .5 ? 'push' : 'again'; };
/** A wall that takes two jumps, at x on the line; `at` is the same place along the course. */
export const vault = (id: string, x: number, at: number, more: Partial<Lesson> = {}): Lesson => { const left = (n: Now): number => x - n.rider.position.x; return {
  id, from: at - 14, to: at + 2, spot: at, lead: -.3, patience: 3.5, known: n => n.hands.doubles > 0, nudges: ['double.nudge'],
  cue: n => ({ keys: [tap('jump'), tap('jump')], join: '>', now: n.hands.air?.jumped ? 1 : left(n) < 3.2 ? 0 : undefined, close: n.hands.air?.jumped ? airborne(n, .3) : closing(n, left(n) - 2.4) }), doing: n => n.rider.doubled, live: clinging,
  passed: n => left(n) < -.5,
  wrong: (n, air) => against(n, 'bump', .9, left(n) < 1.6) ? 'bump'
    : air?.jumped && air.end === 'ground' && air.x1 < x && air.x1 > x - 8 ? (air.doubled && x - air.x0 > 5 ? 'soon' : taps(air)) : null,
  fixes: { one: ['double.one', 'double.one2'], long: ['double.quick'], late: ['double.sooner'], push: ['double.push'], soon: ['ledge.close'], again: ['double.again'], bump: ['double.tall', 'double.nudge'] },
  slow: n => n.hands.air?.jumped && !n.rider.doubled ? Math.max(.3, .65 - n.tries * .05) : 1,
  drive: n => ({ along: 1, jump: (n.hands.air ? n.hands.air.t > .16 && !n.rider.doubled : left(n) < 2.6) && tapping(n, 'jump', .1) }), ...more }; };

/** A lid of boxes over somewhere worth falling into: up, and Grab. */
export const lid = (id: string, from: number, x: number, top: number, wall: number, more: Partial<Lesson>): Lesson => {
  const beside = (n: Now): number => Math.abs(n.rider.position.x - x), on = (n: Now): boolean => beside(n) < S.lidHalf + .2;
  return { id, from, to: from + 24, patience: .6, doing: n => n.rider.slamming,
    cue: n => n.rider.onBoard ? null : { keys: [tap('jump'), tap('grab')], join: '>', now: !on(n) ? undefined : n.hands.air ? 1 : 0, close: on(n) ? airborne(n, .34) : undefined },
    passed: n => n.rider.position.y < top - 1.6 && n.rider.position.x > x - S.lidHalf - .5, live: clinging,
    wrong: (n, air) => { if (n.rider.onBoard || !said(n, 'slam.ask')) return null; // he has not been told yet
      const grab = air && CoachWatch.press(air, 'grab');
      return n.pad.grabPressed && n.rider.grounded && beside(n) < 6 ? (pushing(n) ? 'slide' : 'ground') : n.pad.spinPressed && beside(n) < 3 ? 'spun'
        : air?.jumped && Math.abs(air.x1 - x) < 8 ? (air.slammed ? (Math.abs(air.x1 - x) > S.lidHalf ? 'beside' : null) : grab && grab.at < .1 ? 'together' : Math.abs(air.x1 - x) < S.lidHalf + .3 ? 'jumped' : null)
          : against(n, 'wall', 2.6, wall - n.rider.position.x < 1.2) ? 'wall' : null; },
    fixes: { slide: ['slam.slide', 'slam.air'], ground: ['slam.air', 'slam.now'], together: ['slam.together'], beside: ['slam.on'], jumped: ['slam.now', 'slam.air'], spun: ['slam.spun', 'slam.air'], wall: ['slam.wall'] },
    slow: n => n.hands.air?.jumped && on(n) && !n.rider.slamming ? .55 : 1,
    drive: n => n.rider.onBoard ? { grab: true } : beside(n) > .7 && !n.hands.air ? { along: Math.sign(x - n.rider.position.x) } : { jump: !n.hands.air && tapping(n, 'jump', .6), grab: !!n.hands.air && n.hands.air.t > .2 }, ...more };
};

// ---------------------------------------------------------------- on the board --
/** Hold Jump on the run, and he is on it. */
export const mounting = (id: string, from: number, to: number, more: Partial<Lesson>): Lesson => ({ id, from, to, patience: 3, when: n => n.board,
  cue: n => ({ keys: [hold('jump'), onward(n)], join: '+', fill: n.rider.mounting }),
  live: n => { const j = n.hands.buttons.jump; return n.rider.grounded && j.for > .5 && n.hands.along < .3 && n.quiet > .1 ? [n.sideways ? 'mount.push' : 'mount.up'] : n.rider.grounded && n.tries > 0 && j.for > .12 && j.for < .3 && pushing(n) ? ['mount.keep'] : null; },
  passed: n => n.rider.onBoard,
  wrong: (n, air) => air && !air.board && air.jumped && air.end !== 'tumble' ? (n.hands.buttons.jump.last > .2 ? 'short' : 'tapped')
    : against(n, 'bump', .9) ? 'bump' : n.held('walks', pushing(n) && n.rider.speed > 3 && !n.hands.buttons.jump.down && n.rider.grounded, 3.4) ? 'walks' : null,
  fixes: { short: ['mount.short', 'mount.longer'], tapped: ['mount.hold', 'mount.longer'], walks: ['mount.walks', 'mount.nudge'], bump: ['mount.nudge', 'mount.longer'] },
  drive: () => ({ along: 1, jump: true }), ...more });

/** Once he is on it, Jump has done its work. Whoever goes on holding it is soon much too fast for what comes next, so he is told to let go of it, and that the stick alone is enough. */
export const cruising = (id: string, from: number, to: number, ask: Lesson['ask'], more: Partial<Lesson> = {}): Lesson => ({ id, from, to, patience: 3, when: n => n.rider.onBoard, ask, nudges: n => [n.sideways ? 'cruise.push' : 'garden.go'],
  cue: n => ({ keys: n.hands.buttons.jump.down ? [off('jump'), onward(n)] : [onward(n)] }),
  passed: n => n.held('cruising', pushing(n) && !n.hands.buttons.jump.down && n.rider.speed > 5, .8),
  wrong: n => n.held('holding', n.hands.buttons.jump.down, 1.3, 6) ? 'holding' : null, fixes: { holding: ['cruise.off', 'cruise.again'] }, ...more });

export const stepOff = (id: string, from: number, to: number, ask: Pool): Lesson => ({ id, from, to, patience: 2.2, ask, nudges: ['off.nudge', 'off.hold'], when: n => n.rider.onBoard,
  cue: n => ({ keys: [hold('grab')], fill: n.hands.buttons.grab.down ? Math.min(1, n.hands.buttons.grab.for / .8) : 0 }), doing: n => n.hands.buttons.grab.for > .3,
  passed: n => !n.rider.onBoard && n.rider.grounded && !n.rider.tumbling,
  wrong: n => { const g = n.hands.buttons.grab;
    return n.held('tap', !g.down && g.presses > 0 && g.since < .5 && g.last < .5, .3) ? 'tap' : n.held('back', n.hands.along < -.4 && Math.abs(n.rider.speed) < .5, .9) ? 'back' : null; },
  fixes: { tap: ['off.hold'], back: ['off.back'] }, drive: () => ({ grab: true }) });

/** While the log tips him: the other way. */
export const leaning = (n: Now): Cue | null => Math.abs(n.rider.balance) > .5 ? { keys: [n.rider.balance > 0 ? LEFT : RIGHT] } : null;
/** A log on the line: `edge` is where the ground ends, and it lies from there to there. */
export const grind = (id: string, [edge, from, to]: readonly [number, number, number], y: number, ask: Lesson['ask'], more: Partial<Lesson> = {}): Lesson => ({ id, from: OUT + edge - 14, to: OUT + to + 14, spot: OUT + edge, lead: .9, pace: 13, patience: 3.4, ask, nudges: ['grind.nudge'],
  when: n => n.rider.onBoard || n.rider.tiptoeing, doing: n => n.rider.state === 'grind',
  cue: n => { const x = n.rider.position.x, g = n.hands.buttons.grind; return n.rider.state === 'grind' ? leaning(n) : x > to - 3 ? null : { keys: [hold('grind')], fill: g.down ? 1 : 0, now: edge - x < 7 ? 0 : undefined }; },
  // (the cheer waits until he is off it: on the log there may be something he has to be told)
  passed: n => n.hands.railed > mid(from, to) && n.rider.state !== 'grind',
  liveAgain: 1.2, lives: ['lean.left', 'lean.right'], live: n => n.rider.state === 'grind' && Math.abs(n.rider.balance) > .5 ? [n.rider.balance > 0 ? 'lean.left' : 'lean.right'] : null,
  wrong: (n, air) => { if (n.held('tiptoe', n.rider.tiptoeing, .25)) return 'tiptoe';
    if (!air || air.x1 < edge + .5 || air.x1 > to || air.end === 'rail' || air.y1 > y - .5 && air.end !== 'tumble') return null;
    // Grind may have been let go of just before the edge: that was no less of a try.
    const g = CoachWatch.press(air, 'grind'), k = n.hands.buttons.grind;
    return n.hands.railed > from && air.x0 > from + 1 ? 'tipped' : g ? (g.down ? 'none' : 'letgo') : k.presses > 0 && k.since < air.t + 1.6 ? 'letgo' : air.end === 'tumble' ? 'landed' : 'none'; },
  fixes: { none: ['grind.hold', 'grind.nudge'], landed: ['grind.landed', 'grind.hold'], letgo: ['grind.keep'], tipped: ['grind.lean'], tiptoe: ['grind.tiptoe', 'grind.hold'] },
  slow: n => n.rider.position.x > edge - .5 && n.rider.position.x < from + 3 && n.rider.state === 'air' ? .5 : 1,
  drive: n => ({ along: n.rider.state === 'grind' ? -n.rider.balance * 2.5 : 1, grind: true }), ...more });

// ---------------------------------------------------------------- pools --
/** Two pools with a ridge between them: the lips he comes in by, changes over at and leaves by, how high the last two are, and how high their walls. */
export interface Bowls { lips: readonly [number, number, number]; top: number; rise: number }
/** From the near lip of a pool over the far one: into the next pool, or out of it. `told` is what he has to have heard before a mistake
 *  is one; said as the lesson begins, or, where he has done it once before, after a swing to try it in peace (`peace` seconds). From then on he is
 *  talked through it: "get ready" over the near side, "now" as he comes up the far one. */
export const crossing = (id: string, from: number, to: number, bowls: Bowls, told: string, peace: number, more: Partial<Lesson>): Lesson => {
  const { lips: [first, ridge, last], top, rise } = bowls;
  const floats = (n: Now, lip: number): boolean => n.rider.vertAir && Math.abs(along(n) - lip) < 1.6;
  /** The lips of the pool he is in: the one behind him, and the one to leave by. (Having got over once, he may well swing back.) */
  const lips = (n: Now): readonly [number, number] => n.hands.level < ridge ? [first, ridge] : [ridge, last];
  /** Seconds until he leaves the far wall. */
  const soon = (n: Now, lip: number): number => n.rider.onBoard && !n.rider.vertAir && n.hands.climb > 1.5 && along(n) > lip - 4 && along(n) < lip + .3 ? (top - n.rider.position.y) / n.hands.climb : Infinity;
  return { id, from, to, patience: 5, nudges: n => said(n, told) && !n.rider.perched ? ['spine.tap'] : [],
    cue: n => { const r = n.rider, [near, lip] = lips(n), at = along(n), up = at > lip - 5 && at < lip + .6;
      if (r.perched) return { keys: [tap('jump')] };
      return r.onBoard && at > near - .5 ? { keys: [onward(n), tap('jump')], join: '+', now: r.vertAir && up ? 1 : 0, close: !up ? undefined : r.vertAir ? 0 : Math.max(0, Math.min(1, (top - r.position.y) / rise)) } as Cue : null; },
    lives: [told, 'spine.wait', 'spine.now', 'drop.nudge'], liveAgain: 1.5, live: n => { const [near, lip] = lips(n);
      return n.held('perch', n.rider.perched && n.quiet > .3, n.knows ? 3 : 1.1) ? ['drop.nudge', 'drop.nudge2']
        : !said(n, told) ? (peace && n.t > peace && n.quiet > .4 ? [told] : null)
          : n.rider.perched || n.quiet < .02 ? null : floats(n, near) && among(n.hands.air?.t ?? 0, .25, .7) ? ['spine.wait'] : soon(n, lip) < .17 ? ['spine.now'] : null; },
    passed: () => false,
    wrong: (n, air) => {
      if (n.held('foot', n.board && !n.rider.onBoard && n.rider.grounded && !n.rider.tumbling && n.rider.position.y < top - .8, 1.2)) return 'foot';
      if (!air?.lip || air.crossed || air.end === 'tumble' || !said(n, told) || n.ago(told) < air.t + .4) return null;
      const press = later(air, 'jump'), [near, lip] = lips(n), [x0, x1] = trip(n, air);
      if (Math.abs(x0 - near) < 1.6 && x1 < lip) return press ? near === first ? 'near' : 'near2' : null;
      if (Math.abs(x0 - lip) > 1.6 || x1 > lip + .8) return null;
      if (!press) return air.pushed < .3 ? 'nothing' : CoachWatch.press(air, 'jump') ? 'carried' : n.hands.buttons.jump.presses > 0 && n.hands.buttons.jump.since < air.t + .6 ? 'early' : 'notap';
      return air.pushed < .55 ? 'push' : press.held > .3 || press.down ? 'long' : press.at > .7 ? 'late' : 'again'; },
    fixes: { nothing: ['spine.push', 'spine.tap'], notap: ['spine.tap', 'spine.push'], carried: ['spine.carry'], early: ['spine.early'], late: ['spine.late'], push: ['spine.push'], long: ['spine.quick'], again: ['spine.again'], near: ['spine.near'], near2: ['out.near'], foot: ['spine.foot'] },
    slow: n => floats(n, lips(n)[1]) ? .45 : 1,
    drive: n => n.rider.onBoard ? { along: 1, jump: n.rider.perched ? tapping(n, 'jump', .4) : floats(n, lips(n)[1]) && (n.hands.air?.t ?? 0) > .12 && tapping(n, 'jump', .3) } : { along: 1, jump: n.board }, ...more };
};

// ---------------------------------------------------------------- flying off things --
/** Hold Jump on the way up, and let go on the last of it. `lip`: where the ground ends, along the way he is on. */
export const launch = (id: string, from: number, to: number, lip: number, more: Partial<Lesson>): Lesson => {
  const left = (n: Now): number => (lip - along(n)) / Math.max(6, Math.abs(n.rider.speed));
  return { id, from, to, patience: 99, when: n => n.rider.onBoard || !n.rider.grounded, doing: n => n.hands.air?.jumped === true && along(n) > lip - 8,
    cue: n => { const j = n.hands.buttons.jump; return n.rider.grounded ? { keys: [hold('jump')], fill: j.down ? Math.min(1, j.for / 1.6) : 0, close: j.down && left(n) < RING ? left(n) / RING : undefined } : null; },
    lives: ['fly.now'], live: n => n.rider.grounded && n.hands.buttons.jump.for > .4 && left(n) < .5 ? ['fly.now'] : null, liveAgain: 9,
    passed: n => along(n) > lip + 5, drive: n => ({ along: 1, jump: left(n) < 1.6 && left(n) > .06 }), ...more };
};
