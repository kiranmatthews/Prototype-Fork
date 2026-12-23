import { BEACH, HIGH, LINE, SHORE as S, STEP } from '../levels/shore-thing-course';
import type { Lesson, Now, Place, Pool, Remark, Script } from './brain';
import type { Cue, CueKey } from './types';
import { CoachWatch, type Air, type Button } from './watch';

// SHORE THING, TALKED THROUGH. What is taught where, how one mistake is told from another, and how the friend plays it himself
// if he is asked to. The words are in shore-thing-lines.ts; the places come from the course itself.
//
// `spot` is where the thumbs are wanted, and he has said what he has to say a second before that, however fast the player comes
// (brain.ts). From the side twenty metres of what is ahead can be seen, two seconds at a run: what stops him he may still be
// told about when he stands before it. What a player has already done by himself is `known`, and is not explained to him.
// Getting past something another way is not a mistake: it gets a remark, if anything.

/** Metres along the course: up the beach, round the corner, along the shore; 20 more once he is under the first lid, 20 more under the last. */
const SIDE = -LINE, CAVE = 20, COVE = 40, OUT = SIDE + CAVE;
export function place({ x, y, z }: { readonly x: number; readonly y: number; readonly z: number }): Pick<Place, 'at' | 'sideways'> {
  if (x <= S.turn) return { at: Math.min(SIDE, -z) + (z < LINE + 12 ? Math.max(0, x) : 0), sideways: false };
  const under = x >= S.cave[1] || (x > S.cave[0] && y < HIGH - 2), home = x > S.shelf && y < S.shelfY - 2;
  return { at: SIDE + x + (home ? COVE : under ? CAVE : 0), sideways: true };
}

// ---------------------------------------------------------------- small words for what hands do --
const key = (action: CueKey['action'], how: CueKey['how']): CueKey => ({ action, how });
const tap = (a: Button) => key(a, 'tap'), hold = (a: Button) => key(a, 'hold'), UP = key('move', 'lean'), RIGHT = key('moveSide', 'lean');
/** A tap by his own thumbs: down for a moment, and not again for a while. */
const tapping = (n: Now, b: Button, gap = .5): boolean => { const k = n.hands.buttons[b]; return k.down ? k.for < .06 : k.since > gap; };
/** The next press of a button once he had left the ground. */
const later = (air: Air, b: Button) => CoachWatch.press(air, b, .001);
const pushing = (n: Now): boolean => n.hands.along > .5;
/** Pushing on, and getting nowhere. */
const against = (n: Now, name: string, seconds: number, on = true, again?: number): boolean =>
  n.held(name, on && pushing(n) && n.rider.speed < .6 && n.rider.grounded && !n.rider.spinning && !n.hands.buttons.jump.down, seconds, again);
const said = (n: Now, id: string): boolean => n.ago(id) < Infinity;
const mid = (a: number, b: number): number => (a + b) / 2;
const among = (v: number, a: number, b: number): boolean => v > a && v < b;
/** A ring that closes on the button while he comes nearer, for the eyes to count along: open a good half second before, shut on
 *  the moment. From the first log on it says the same thing; at the pools it is needed. */
const RING = .7;
const closing = (n: Now, metres: number): number | undefined => {
  const { rider } = n; if (!rider.grounded || Math.abs(rider.speed) < 3 || metres > Math.abs(rider.speed) * RING) return undefined;
  return Math.max(0, metres / Math.abs(rider.speed) / RING);
};
/** The same in the air, for the second of two presses: shut this many seconds after he left the ground. */
const airborne = (n: Now, best: number): number | undefined => n.hands.air ? Math.max(0, 1 - n.hands.air.t / best) : undefined;
/** He keeps Jump down on the ground and waits for something to happen: it happens when he lets go. */
const LET_GO: Pool = ['jump.letgo', 'jump.letgo2'];
const clinging = (n: Now): Pool | null => n.rider.grounded && !n.rider.onBoard && n.hands.buttons.jump.for > .6 && n.rider.mounting < .05 ? LET_GO : null;

// ---------------------------------------------------------------- on his feet --
const run: Lesson = { id: 'run', from: -40, to: BEACH.rocks[0] - 4, ask: ['run.ask'], askAfter: 4.2, patience: 3, nudges: ['run.nudge', 'run.nudge2'], cue: () => ({ keys: [UP] }),
  passed: n => n.at > 5 || n.at < -13,
  wrong: n => n.held('buttons', n.t > 1 && n.hands.idle < .9 && Math.hypot(n.hands.along, n.hands.across) < .2, 1.4) ? 'buttons' : null, fixes: { buttons: ['run.nudge'] } };
/** Two rocks to walk around: the first thing that needs more than forward. */
const [ROCK_A, ROCK_B] = BEACH.rocks;
const weave: Lesson = { id: 'weave', from: ROCK_A - 4, to: ROCK_B + 3, patience: 2.4, nudges: ['run.around'], passed: n => n.at > ROCK_B - .8,
  wrong: n => against(n, 'bump', .7, true, 3) ? 'bump' : null, fixes: { bump: ['run.around'] },
  drive: n => { const x = n.rider.position.x, aim = n.at < ROCK_A + 1.6 ? 4.6 : -4.6; return { along: Math.abs(aim - x) > 2.6 && Math.min(Math.abs(ROCK_A - n.at), Math.abs(ROCK_B - n.at)) < 2.4 ? 0 : 1, across: Math.max(-1, Math.min(1, (aim - x) * .6)) }; } };

const spin: Lesson = { id: 'spin', from: BEACH.boxes - 12, to: BEACH.boxes + 1.6, spot: BEACH.boxes - 2, patience: 3,
  known: n => n.hands.boxes > 0, brief: ['spin.know'], ask: ['spin.ask'], nudges: ['spin.nudge'], praise: n => [n.hands.boxes ? 'spin.yes' : 'spin.over'], after: .35, doing: n => n.rider.spinning && BEACH.boxes - n.at < 3,
  cue: n => ({ keys: [tap('spin')], close: closing(n, BEACH.boxes - 2.2 - n.at) }),
  passed: n => n.at > BEACH.boxes - 1.2 && n.hands.boxes > 0 || n.at > BEACH.boxes + .8,
  wrong: n => { const d = BEACH.boxes - n.at, k = n.hands.buttons.spin;
    return n.held('clutch', k.down && k.for > .8 && d < 6, .1) ? 'clutch' : against(n, 'bump', .8, d < 2.2) ? 'bump'
      : n.held('missed', n.hands.spins > 0 && !n.rider.spinning && k.since < .6 && d > 1.9 && d < 9, .3) ? 'far' : d < 6 && (n.pad.grindPressed || n.pad.grabPressed && !n.rider.sliding) ? 'button' : null; },
  fixes: { bump: ['spin.bump', 'spin.nudge'], far: ['spin.close'], button: ['spin.button', 'spin.nudge'], clutch: ['spin.clutch'] },
  drive: n => ({ along: 1, spin: BEACH.boxes - n.at < 2.2 && tapping(n, 'spin', .8) }) };

/** A log across the way: `log` along the course. */
const over = (id: string, from: number, log: number, more: Partial<Lesson> = {}): Lesson => ({ id, from, to: log + 5.5, patience: 3, nudges: n => n.hands.jammed > .5 ? ['hop.bump', 'hop.nudge'] : ['hop.nudge'],
  known: n => n.hands.jumps > 0, doing: n => n.hands.air?.jumped === true && log - n.at < 6, live: clinging,
  cue: n => ({ keys: [tap('jump')], close: closing(n, log - 2.2 - n.at) }),
  passed: n => n.rider.grounded && n.at > log + .6,
  wrong: (n, air) => against(n, 'bump', .9, log - n.at < 1.6) ? 'bump' : air?.jumped && air.pushed <= .4 ? 'still' : null, fixes: { bump: ['hop.bump', 'hop.nudge'], still: ['jump.move'] },
  slow: n => n.hands.buttons.jump.down ? .7 : 1,
  drive: n => ({ along: 1, jump: log - n.at < 2.2 && tapping(n, 'jump', 1) }), ...more });
const hop = over('hop', BEACH.log - 12, BEACH.log, { ask: ['hop.ask'], spot: BEACH.log - 2.2 }), hop2 = over('hop2', BEACH.log + 5.2, BEACH.log2), hop3 = over('hop3', SIDE + S.narrow + 2, SIDE + S.hop);

/** A step up that he can only take with a jump. */
const step = (id: string, from: number, wall: number, top: number, more: Partial<Lesson> = {}): Lesson => ({ id, from, to: wall + 2.5, patience: 2.2, nudges: ['ledge.nudge', 'ledge.nudge2'],
  known: n => n.hands.jumps > 1, cue: n => ({ keys: [tap('jump')], close: closing(n, wall - 1.8 - n.at) }), live: clinging, doing: n => n.hands.air?.jumped === true || n.rider.state === 'hang',
  passed: n => n.rider.position.y > top - .3 && (n.rider.grounded || n.at > wall + .4),
  wrong: (n, air) => n.rider.onBoard ? null : against(n, 'bump', .9, wall - n.at < 1.8) ? 'bump' : air?.jumped && air.end === 'ground' && air.y1 < top - .5 ? (air.pushed < .4 ? 'still' : wall - n.at > 1.4 ? 'early' : null) : null,
  fixes: { bump: ['ledge.nudge', 'ledge.nudge2'], still: ['ledge.push'], early: ['ledge.close'] },
  slow: n => n.hands.buttons.jump.down ? .7 : 1,
  drive: n => ({ along: 1, jump: !n.rider.onBoard && wall - n.at < 2 && tapping(n, 'jump', 1), grab: n.rider.onBoard }), ...more });
const ledge = step('ledge', BEACH.ledge - 9, BEACH.ledge, BEACH.ledgeY, { ask: n => n.hands.jumps ? null : ['ledge.first'], spot: BEACH.ledge });

const saving: Lesson = { id: 'stop', from: BEACH.ledge + 2.5, to: BEACH.stop + .9, patience: 1.6, nudges: ['spin.box'],
  cue: n => ({ keys: [tap('spin')], close: closing(n, BEACH.stop - 2.2 - n.at) }),
  passed: n => n.at > BEACH.stop - .2 || n.saves > 0, wrong: n => against(n, 'bump', .8, BEACH.stop - n.at < 2.2) ? 'bump' : null, fixes: { bump: ['spin.box'] },
  drive: n => ({ along: 1, spin: BEACH.stop - n.at < 2.2 && tapping(n, 'spin', .8) }) };

/** The steps up to the trees. At a run he climbs them by himself; whoever comes slowly, or aslant, has to jump: that is only said to
 *  somebody who stands before one. */
const halted = (n: Now): boolean => n.hands.stuck > 1.2 && Math.hypot(n.hands.along, n.hands.across) > .3 || n.tries > 0;
const treads = BEACH.steps.map((wall, i) => step(`up${i + 1}`, wall - 5, wall, BEACH.ledgeY + STEP * (i + 1), { patience: 1.4, nudges: n => halted(n) ? ['ledge.nudge2', 'ledge.nudge'] : null, cue: n => halted(n) ? { keys: [tap('jump')] } : null }));

const turn: Lesson = { id: 'turn', from: BEACH.court + 3, to: SIDE + S.narrow, patience: 3, ask: n => n.pad.moveX > .3 ? null : ['turn.ask'], askAfter: 1.5, nudges: ['turn.nudge'],
  cue: n => n.at > SIDE - 8 ? { keys: [RIGHT] } : null, passed: n => n.sideways && n.rider.position.x > S.narrow - 4,
  wrong: n => { const north = -n.rider.position.z - SIDE, still = !n.sideways && n.rider.speed < 1;
    return n.held('up', still && n.pad.moveY > .5 && n.pad.moveX < .3 && north > -4, .7) ? 'up' : n.held('fence', still && n.pad.moveX > .6 && n.pad.moveY < .2 && north < -11.5, .6) ? 'fence' : null; },
  fixes: { up: ['turn.right', 'turn.nudge'], fence: ['turn.further'] },
  drive: n => n.sideways || -n.rider.position.z < SIDE - 7 ? { along: 1 } : { across: 1, along: .3 } };

/** The first thing that was wrong with a pair of taps. */
const taps = (air: Air): string => { const second = later(air, 'jump'); return !second ? 'one' : second.held > .22 ? 'long' : second.at > .42 ? 'late' : air.pushed < .5 ? 'push' : 'again'; };
const fence: Lesson = { id: 'double', from: SIDE + S.fence - 14, to: SIDE + S.fence + 2, spot: SIDE + S.fence, lead: -.3, patience: 3.5, known: n => n.hands.doubles > 0, ask: ['double.ask'], nudges: ['double.nudge'], praise: ['double.yes'], after: .1,
  cue: n => ({ keys: [tap('jump'), tap('jump')], join: '>', now: n.hands.air?.jumped ? 1 : S.fence - n.rider.position.x < 3.2 ? 0 : undefined, close: n.hands.air?.jumped ? airborne(n, .3) : closing(n, S.fence - 2.4 - n.rider.position.x) }), doing: n => n.rider.doubled, live: clinging,
  passed: n => n.rider.position.x > S.fence + .5,
  wrong: (n, air) => against(n, 'bump', .9, S.fence - n.rider.position.x < 1.6) ? 'bump'
    : air?.jumped && air.end === 'ground' && air.x1 < S.fence && air.x1 > S.fence - 8 ? (air.doubled && S.fence - air.x0 > 5 ? 'soon' : taps(air)) : null,
  fixes: { one: ['double.one', 'double.one2'], long: ['double.quick'], late: ['double.sooner'], push: ['double.push'], soon: ['ledge.close'], again: ['double.again'], bump: ['double.tall', 'double.nudge'] },
  slow: n => n.hands.air?.jumped && !n.rider.doubled ? Math.max(.3, .65 - n.tries * .05) : 1,
  drive: n => ({ along: 1, jump: (n.hands.air ? n.hands.air.t > .16 && !n.rider.doubled : S.fence - n.rider.position.x < 2.6) && tapping(n, 'jump', .1) }) };

// The same two taps out to a rock in a still pool. It is a bet, not a lesson: whoever falls in wades on and climbs out on the far side.
const [NEAR, FAR] = S.pond, [ROCK, ROCK2] = S.rock, wading = (n: Now): boolean => n.rider.position.y < S.rockY - .8 && among(n.rider.position.x, NEAR, FAR + .5);
const bet: Lesson = { id: 'bet', from: SIDE + NEAR - 9, to: SIDE + FAR + 1.5, spot: SIDE + NEAR, lead: .8, ask: ['bet.ask'], patience: 3.4, nudges: n => wading(n) ? ['ledge.nudge', 'ledge.nudge2'] : n.rider.position.x < NEAR ? ['bet.nudge'] : n.hands.sinceBox < n.t ? ['bet.over'] : ['spin.box', 'spin.nudge'],
  cue: n => wading(n) ? n.rider.position.x > ROCK ? { keys: [tap('jump')] } : null : n.rider.position.x < NEAR + 1 ? { keys: [tap('jump'), tap('jump')], join: '>', now: n.hands.air?.jumped ? 1 : NEAR - n.rider.position.x < 1.8 ? 0 : undefined, close: n.hands.air?.jumped ? airborne(n, .36) : closing(n, NEAR - .5 - n.rider.position.x) } : null, doing: n => n.rider.doubled,
  passed: n => n.rider.position.x > FAR + .3 && n.rider.position.y > HIGH - .6,
  drive: n => { const x = n.rider.position.x, air = n.hands.air, edge = x < NEAR ? NEAR : ROCK2;
    return wading(n) && !air ? { along: 1, jump: FAR - x < 1.3 && tapping(n, 'jump', .9) } : { along: 1, jump: (air ? air.t > .14 && !n.rider.doubled : among(edge - x, 0, 1.3)) && tapping(n, 'jump', .1), spin: x > ROCK - 1.4 && x < mid(ROCK, ROCK2) && tapping(n, 'spin', .8) }; } };

/** A lid of boxes over somewhere worth falling into: up, and Grab. */
const lid = (id: string, from: number, x: number, top: number, wall: number, more: Partial<Lesson>): Lesson => {
  const beside = (n: Now): number => Math.abs(n.rider.position.x - x), on = (n: Now): boolean => beside(n) < S.lidHalf + .2;
  return { id, from, to: from + 24, patience: .6, doing: n => n.rider.slamming,
    cue: n => n.rider.onBoard ? null : { keys: [tap('jump'), tap('grab')], join: '>', now: !on(n) ? undefined : n.hands.air ? 1 : 0, close: on(n) ? airborne(n, .34) : undefined },
    passed: n => n.rider.position.y < top - 1.6, live: clinging,
    wrong: (n, air) => { if (n.rider.onBoard || !said(n, 'slam.ask')) return null; // he has not been told yet
      const grab = air && CoachWatch.press(air, 'grab');
      return n.pad.grabPressed && n.rider.grounded && beside(n) < 6 ? (pushing(n) ? 'slide' : 'ground') : n.pad.spinPressed && beside(n) < 3 ? 'spun'
        : air?.jumped && Math.abs(air.x1 - x) < 8 ? (air.slammed ? (Math.abs(air.x1 - x) > S.lidHalf ? 'beside' : null) : grab && grab.at < .1 ? 'together' : Math.abs(air.x1 - x) < S.lidHalf + .3 ? 'jumped' : null)
          : against(n, 'wall', 2.6, wall - n.rider.position.x < 1.2) ? 'wall' : null; },
    fixes: { slide: ['slam.slide', 'slam.air'], ground: ['slam.air', 'slam.now'], together: ['slam.together'], beside: ['slam.on'], jumped: ['slam.now', 'slam.air'], spun: ['slam.spun', 'slam.air'], wall: ['slam.wall'] },
    slow: n => n.hands.air?.jumped && on(n) && !n.rider.slamming ? .55 : 1,
    drive: n => n.rider.onBoard ? { grab: true } : beside(n) > .7 && !n.hands.air ? { along: Math.sign(x - n.rider.position.x) } : { jump: !n.hands.air && tapping(n, 'jump', .6), grab: !!n.hands.air && n.hands.air.t > .2 }, ...more };
};
const slam = lid('slam', SIDE + S.cave[0] - 4, S.lid, HIGH, S.lid + S.lidHalf, { ask: ['slam.look'], nudges: ['slam.ask', 'slam.nudge'], praise: ['slam.yes'], after: .85 });

// ---------------------------------------------------------------- the board --
const fetch: Lesson = { id: 'fetch', from: OUT + S.cave[0], to: OUT + S.board + 2, patience: 2.4, nudges: ['board.ask', 'board.nudge'], passed: n => n.board, drive: () => ({ along: 1 }) };

const mounting = (id: string, from: number, to: number, more: Partial<Lesson>): Lesson => ({ id, from, to, patience: 3, when: n => n.board,
  cue: n => ({ keys: [hold('jump'), RIGHT], join: '+', fill: n.rider.mounting }),
  live: n => { const j = n.hands.buttons.jump; return n.rider.grounded && j.for > .5 && n.hands.along < .3 && n.quiet > .1 ? ['mount.push'] : n.rider.grounded && n.tries > 0 && j.for > .12 && j.for < .3 && pushing(n) ? ['mount.keep'] : null; },
  passed: n => n.rider.onBoard,
  wrong: (n, air) => air && !air.board && air.jumped && air.end !== 'tumble' ? (n.hands.buttons.jump.last > .2 ? 'short' : 'tapped')
    : against(n, 'bump', .9) ? 'bump' : n.held('walks', pushing(n) && n.rider.speed > 3 && !n.hands.buttons.jump.down && n.rider.grounded, 3.4) ? 'walks' : null,
  fixes: { short: ['mount.short', 'mount.longer'], tapped: ['mount.hold', 'mount.longer'], walks: ['mount.walks', 'mount.nudge'], bump: ['mount.nudge', 'mount.longer'] },
  drive: () => ({ along: 1, jump: true }), ...more });
const mount = mounting('mount', OUT + S.board - 2, OUT + S.sand[0] - 12, { ask: ['mount.ask'], askAfter: .3, nudges: ['mount.nudge', 'mount.longer'], praise: ['mount.yes'], after: .1 });
/** Wherever he is on his feet and there is something to ride: after a fall, or because he likes walking. */
const remount = mounting('remount', OUT + S.ride[0], OUT + S.sand2[0] - 8, { again: true, when: n => n.board && !n.rider.onBoard && !n.rider.tumbling && !n.rider.tiptoeing && RIDES.some(([a, b, mounts]) => among(n.at, OUT + a, OUT + b) && n.hands.mounts > mounts),
  known: n => n.hands.mounts > 3, ask: ['mount.again', 'mount.top'], askAfter: 1.2, nudges: ['mount.walks', 'mount.nudge', 'mount.longer'] });
const mount2 = mounting('mount2', OUT + S.sail[1] + 1.5, OUT + S.log[0] - 3, { ask: ['mount.top', 'mount.again'], askAfter: .9, nudges: ['mount.nudge', 'mount.longer'], fixes: { short: ['mount.short', 'mount.longer'], tapped: ['mount.hold', 'mount.longer'], walks: ['mount.walks', 'mount.again'], bump: ['mount.again', 'mount.longer'] } });

const stepOff = (id: string, from: number, to: number, ask: Pool): Lesson => ({ id, from, to, patience: 2.2, ask, nudges: ['off.nudge', 'off.hold'], when: n => n.rider.onBoard,
  cue: n => ({ keys: [hold('grab')], fill: n.hands.buttons.grab.down ? Math.min(1, n.hands.buttons.grab.for / .8) : 0 }), doing: n => n.hands.buttons.grab.for > .3,
  passed: n => !n.rider.onBoard && n.rider.grounded && !n.rider.tumbling,
  wrong: n => { const g = n.hands.buttons.grab;
    return n.held('tap', !g.down && g.presses > 0 && g.since < .5 && g.last < .5, .3) ? 'tap' : n.held('back', n.hands.along < -.4 && Math.abs(n.rider.speed) < .5, .9) ? 'back' : null; },
  fixes: { tap: ['off.hold'], back: ['off.back'] }, drive: () => ({ grab: true }) });
const off = stepOff('off', OUT + S.piles[1] + 2.5, OUT + S.sand[1] + 1, ['off.ask']);
const off2 = stepOff('off2', OUT + S.sand2[0] - 6, OUT + S.sand2[1] + 1, ['off.again']);
const reach = (id: string): Partial<Lesson> => ({ when: n => !n.rider.onBoard, nudges: [id, 'ledge.nudge2'], fixes: { bump: [id, 'ledge.nudge2'], still: ['ledge.push'], early: ['ledge.close'] } });
const climb = step('climb', OUT + S.sand[0] + 2, OUT + S.step, S.stepY, reach('ledge.up')), climb3 = step('climb3', OUT + S.sand2[0] + 2, OUT + S.shelf, S.shelfY, reach('ledge.last'));

/** The same move, the other way up: a slam on the tight old sail throws him onto the cliff. Bouncing alone does not reach. */
const onSail = (n: Now): boolean => n.rider.position.x > S.sail[0] - .3 && n.rider.position.x < S.sail[1] + .3;
const sail: Lesson = { id: 'sail', from: OUT + S.step + .5, to: OUT + S.sail[1] + 5, patience: 1.2, ask: ['sail.ask'], nudges: n => onSail(n) ? ['slam.air', 'slam.now'] : ['sail.nudge', 'slam.air'], when: n => n.rider.position.y > S.stepY - .5,
  cue: n => ({ keys: [tap('jump'), tap('grab')], join: '>', now: !onSail(n) ? undefined : n.rider.grounded ? 0 : 1 }), doing: n => n.rider.slamming && onSail(n),
  live: n => onSail(n) && n.rider.verticalSpeed > 22 ? ['sail.whoa'] : clinging(n),
  passed: n => n.rider.position.y > S.topY - .4 && n.rider.position.x > S.sail[1] - .2 && (n.rider.grounded || n.rider.state === 'hang' || n.rider.position.x > S.sail[1] + 1), praise: ['sail.yes'], after: .3,
  // (a bounce never ends in a landing: it is seen by the push it gives, and there is all the time in the world to say so on the way up)
  wrong: n => n.pad.grabPressed && n.rider.grounded ? 'ground' : n.held('bounce', onSail(n) && n.rider.position.y < S.sailY + 2.2 && n.rider.verticalSpeed > 12 && n.rider.verticalSpeed < 21, .02) ? 'low' : null,
  fixes: { ground: ['slam.air', 'sail.nudge'], low: ['sail.low', 'sail.nudge'] },
  slow: n => onSail(n) && !n.rider.grounded && !n.rider.slamming ? .6 : 1,
  drive: n => ({ along: n.rider.position.x < mid(...S.sail) || n.rider.position.y > S.topY - 1 ? 1 : 0, jump: n.rider.grounded && S.sail[0] - n.rider.position.x < 1.2 && tapping(n, 'jump', .5), grab: !n.rider.grounded && onSail(n) && n.rider.position.y > S.sailY + .8 && n.rider.verticalSpeed < 6 }) };

// ---------------------------------------------------------------- logs --
const grind = (id: string, [edge, from, to]: readonly [number, number, number], y: number, ask: Pool, more: Partial<Lesson> = {}): Lesson => ({ id, from: OUT + edge - 14, to: OUT + to + 1, spot: OUT + edge, lead: .9, patience: 3.4, ask, nudges: ['grind.nudge'],
  when: n => n.rider.onBoard || n.rider.tiptoeing, doing: n => n.rider.state === 'grind',
  cue: n => { const x = n.rider.position.x, g = n.hands.buttons.grind; return n.rider.state === 'grind' || x > to - 3 ? null : { keys: [hold('grind')], fill: g.down ? 1 : 0, now: edge - x < 7 ? 0 : undefined }; },
  passed: n => n.rider.state === 'grind' && n.rider.position.x > mid(from, to),
  liveAgain: 1.2, live: n => n.rider.state === 'grind' && Math.abs(n.rider.balance) > .5 ? [n.rider.balance > 0 ? 'lean.left' : 'lean.right'] : null,
  wrong: (n, air) => { if (n.held('tiptoe', n.rider.tiptoeing, .25)) return 'tiptoe';
    if (!air || air.x1 < edge + .5 || air.x1 > to || air.end === 'rail' || air.y1 > y - .5 && air.end !== 'tumble') return null;
    // Grind may have been let go of just before the edge: that was no less of a try.
    const g = CoachWatch.press(air, 'grind'), k = n.hands.buttons.grind;
    return n.hands.grinds > 0 && air.x0 > from + 1 ? 'tipped' : g ? (g.down ? 'none' : 'letgo') : k.presses > 0 && k.since < air.t + 1.6 ? 'letgo' : air.end === 'tumble' ? 'landed' : 'none'; },
  fixes: { none: ['grind.hold', 'grind.nudge'], landed: ['grind.landed', 'grind.hold'], letgo: ['grind.keep'], tipped: ['grind.lean'], tiptoe: ['grind.tiptoe', 'grind.hold'] },
  slow: n => n.rider.position.x > edge - .5 && n.rider.position.x < from + 3 && n.rider.state === 'air' ? .5 : 1,
  drive: n => ({ along: n.rider.state === 'grind' ? -n.rider.balance * 2.5 : 1, grind: true }), ...more });
const log = grind('grind', S.log, S.topY, ['grind.ask'], { praise: ['grind.yes'], after: 0 });
const log2 = grind('grind2', S.log2, S.midY, ['grind.more'], { ask: n => n.hands.grinds ? ['grind.more'] : ['grind.next'], praise: ['grind.yes'], after: 0,
  // (the last one here: whoever has missed it is not told how, but that it does not matter)
  fixes: { none: ['grind.later'], landed: ['grind.later'], letgo: ['grind.later'], tipped: ['grind.later'], tiptoe: ['grind.tiptoe', 'grind.later'] } });

// ---------------------------------------------------------------- the pools --
/** One pool, from its near lip over the far one: into the next pool, or out of it. The first time he floats up there it is
 *  pointed at (or, where he has done it once before, he gets a swing to try it in peace: `peace` seconds). From then on he is
 *  talked through it: "wait" over the near side, "now" as he comes up the far one. */
const crossing = (id: string, from: number, to: number, told: string, peace: number, more: Partial<Lesson>): Lesson => {
  const floats = (n: Now, x: number): boolean => n.rider.vertAir && Math.abs(n.rider.position.x - x) < 1.6;
  /** The lips of the pool he is in: the one behind him, and the one to leave by. (Having got over once, he may well swing back.) */
  const lips = (n: Now): readonly [number, number] => n.hands.level < S.ridge ? [S.lip, S.ridge] : [S.ridge, S.out];
  /** Seconds until he leaves the far wall. */
  const soon = (n: Now, lip: number): number => n.rider.onBoard && !n.rider.vertAir && n.hands.climb > 1.5 && n.rider.position.x > lip - 4 && n.rider.position.x < lip + .3 ? (S.ridgeY - n.rider.position.y) / n.hands.climb : Infinity;
  return { id, from: OUT + from, to: OUT + to, patience: 5, nudges: n => said(n, told) && !n.rider.perched ? ['spine.tap'] : [],
    cue: n => { const r = n.rider, [near, lip] = lips(n), up = r.position.x > lip - 5 && r.position.x < lip + .6;
      if (r.perched) return { keys: [tap('jump')] };
      return r.onBoard && r.position.x > near - .5 ? { keys: [RIGHT, tap('jump')], join: '+', now: r.vertAir && up ? 1 : 0, close: !up ? undefined : r.vertAir ? 0 : Math.max(0, Math.min(1, (S.ridgeY - r.position.y) / S.wall2)) } as Cue : null; },
    liveAgain: 1.5, live: n => { const [near, lip] = lips(n);
      return n.held('perch', n.rider.perched && n.quiet > .3, n.knows ? 3 : 1.1) ? ['drop.nudge', 'drop.nudge2']
        : !said(n, told) ? ((peace ? n.t > peace && n.quiet > .4 : floats(n, lip)) ? [told] : null)
          : n.rider.perched || n.quiet < .02 ? null : floats(n, near) && among(n.hands.air?.t ?? 0, .25, .7) ? ['spine.wait'] : soon(n, lip) < .17 ? ['spine.now'] : null; },
    passed: () => false,
    wrong: (n, air) => {
      if (n.held('foot', !n.rider.onBoard && n.rider.grounded && !n.rider.tumbling && n.rider.position.y < S.ridgeY - .8, 1.2)) return 'foot';
      if (!air?.lip || air.end === 'tumble' || !said(n, told) || n.ago(told) < air.t + .4) return null;
      const press = later(air, 'jump'), [near, lip] = lips(n);
      if (Math.abs(air.x0 - near) < 1.6 && air.x1 < lip) return press ? near === S.lip ? 'near' : 'near2' : null;
      if (Math.abs(air.x0 - lip) > 1.6 || air.x1 > lip + .8) return null;
      if (!press) return air.pushed < .3 ? 'nothing' : CoachWatch.press(air, 'jump') ? 'carried' : n.hands.buttons.jump.presses > 0 && n.hands.buttons.jump.since < air.t + .6 ? 'early' : 'notap';
      return air.pushed < .55 ? 'push' : press.held > .3 || press.down ? 'long' : press.at > .7 ? 'late' : 'again'; },
    fixes: { nothing: ['spine.push', 'spine.tap'], notap: ['spine.tap', 'spine.push'], carried: ['spine.carry'], early: ['spine.early'], late: ['spine.late'], push: ['spine.push'], long: ['spine.quick'], again: ['spine.again'], near: ['spine.near'], near2: ['out.near'], foot: ['spine.foot'] },
    slow: n => floats(n, lips(n)[1]) ? .45 : 1,
    drive: n => n.rider.onBoard ? { along: 1, jump: n.rider.perched ? tapping(n, 'jump', .4) : floats(n, lips(n)[1]) && (n.hands.air?.t ?? 0) > .12 && tapping(n, 'jump', .3) } : { along: 1, jump: true }, ...more };
};
const spine = crossing('spine', S.bankStop - 2, S.ridge + 1.5, 'spine.see', 0, { ask: ['pool.here'], askAfter: .3, passed: n => n.hands.transfers > 0 || n.rider.position.x > S.ridge + 1.2 && n.rider.onBoard, praise: n => n.hands.transfers ? ['spine.yes'] : [], after: .15 });
const out = crossing('out', S.moss[0] - 1, S.out + 6, 'out.ask', 4.4, { when: n => n.hands.transfers > 0 || n.hands.level > S.ridge, passed: n => n.rider.position.x > S.out + .6 && n.rider.grounded });
/** The hill turns up at the end of the long way down: hold Jump all the way, and let go on the last of it. Nothing can go wrong there, so he only
 *  says when. */
const brink = (n: Now): number => (S.kick - n.rider.position.x) / Math.max(6, Math.abs(n.rider.speed)), FLIGHT = 24;
const fly: Lesson = { id: 'fly', from: OUT + S.out + 5, to: OUT + S.kick + 6, patience: 99, when: n => n.rider.onBoard || !n.rider.grounded, ask: ['home.fast'], doing: n => n.hands.air?.jumped === true && n.rider.position.x > S.kick - 8,
  cue: n => { const air = !n.rider.grounded, left = brink(n); return air ? null : { keys: [hold('jump')], fill: n.hands.buttons.jump.down ? Math.min(1, n.hands.buttons.jump.for / 1.6) : 0, close: n.hands.buttons.jump.down && left < RING ? left / RING : undefined }; },
  live: n => n.rider.grounded && n.hands.buttons.jump.for > .5 && brink(n) < .5 ? ['fly.now'] : null, liveAgain: 20,
  passed: n => n.rider.position.x > S.kick + 5 };
const slam2 = lid('slam2', OUT + S.shelf + 1.2, S.lid2, S.shelfY, S.lid2 + S.lidHalf, { nudges: ['slam.last', 'slam.nudge'], patience: 1.4 });

// ---------------------------------------------------------------- the story, and what he notices --
const HOME = SIDE + COVE, cove = { from: HOME + S.shelf, to: HOME + S.gate, story: true, during: true };
const remarks: Remark[] = [
  { id: 'hello', from: -40, to: 14, say: ['hello'], when: n => !n.before, rest: .4, story: true, during: true },
  { id: 'again', from: -40, to: 14, say: ['again'], when: n => n.before, rest: .4, story: true, during: true },
  { id: 'behind', from: -40, to: -8, say: ['found.behind'], when: n => n.hands.boxes > 0, fresh: 4, rest: .3, during: true },
  // (told while he hops from one log to the next: a friend does not stop talking for that)
  { id: 'pool', from: BEACH.log + 1, to: SIDE, say: ['story.pool'], when: n => !n.before && n.hands.jumps > 0, rest: .3, story: true, during: true },
  { id: 'board', from: BEACH.log2, to: SIDE + S.hop, say: ['story.board'], when: n => said(n, 'story.pool'), rest: .5, story: true, during: true },
  { id: 'hang', from: 0, to: OUT, say: ['ledge.yes'], when: n => n.rider.state === 'hang', fresh: 2.5, rest: .3, during: true },
  { id: 'saved', from: BEACH.stop - 2, to: BEACH.court, say: ['stop.yes'], when: n => n.saves > 0, fresh: 6, rest: .3, during: true, story: true },
  // (found out before he was told: over the wall and at the pond it is what those are about)
  { id: 'twice', from: 0, to: 999, say: ['double.yes'], when: n => n.hands.lastAir?.doubled === true && !n.hands.air && n.hands.sinceAir < .3 && !among(n.at, SIDE + S.hop, SIDE + S.lid), fresh: 1.2, rest: .3, during: true },
  { id: 'won', from: SIDE + NEAR + 3, to: SIDE + FAR + 3, say: ['bet.won'], when: n => n.hands.sinceBox < .5 && !said(n, 'pond.wet') && !said(n, 'pond.walked') && ['offer', 'offer2', 'offer3', 'offer4'].every(id => n.ago(id) > 9), fresh: 3, rest: .4, during: true, story: true },
  { id: 'wet', from: SIDE + NEAR, to: SIDE + ROCK, say: ['pond.wet'], when: n => wading(n) && n.rider.grounded && n.hands.lastAir?.jumped === true, fresh: 3, rest: .2, during: true },
  { id: 'waded', from: SIDE + NEAR + 2, to: SIDE + ROCK, say: ['pond.walked'], when: n => wading(n) && n.rider.grounded && !n.hands.lastAir?.jumped, fresh: 3, rest: .2, during: true },
  { id: 'climbed', from: SIDE + ROCK - .5, to: SIDE + FAR + 3, say: ['pond.out'], when: n => n.hands.sinceBox < .5 && (said(n, 'pond.wet') || said(n, 'pond.walked')), fresh: 2, rest: .2, during: true },
  { id: 'ollie', from: OUT + S.board, to: OUT + S.sand[0], say: ['ride.hop'], when: n => n.hands.air?.board === true && n.hands.air.jumped, fresh: 2.5, rest: .3, during: true },
  // (the first ride, with the sea in front: nothing to do for three seconds but look)
  { id: 'view', from: OUT + S.ride[0] + 3, to: OUT + S.piles[0] - 12, say: ['view'], when: n => n.rider.onBoard && n.rider.speed > 6, rest: .3, story: true, during: true },
  { id: 'boxes', from: OUT + S.piles[0] - 26, to: OUT + S.piles[1] - 2, say: ['ride.boxes'], when: n => n.rider.onBoard && n.held('slow', Math.abs(n.rider.speed) < 7, .5), rest: .3, during: true },
  // (the cheer has the name in it; where he did it himself there was none)
  { id: 'named', from: OUT + S.ridge + .5, to: OUT + S.out, say: ['spine.name'], when: n => n.hands.transfers > 0 && !said(n, 'spine.yes'), fresh: 12, rest: .3, during: true, story: true },
  { id: 'flew', from: OUT + S.kick + 10, to: OUT + S.sand2[1], say: ['fly.yes'], when: n => (n.hands.lastAir?.x1 ?? 0) - (n.hands.lastAir?.x0 ?? 0) > FLIGHT && n.rider.grounded, fresh: 2, rest: .2, during: true, story: true },
  // The sea was on this side of the hill all along.
  { id: 'hear', ...cove, say: ['cove.hear'], when: n => n.rider.grounded && !n.rider.slamming, rest: .3 },
  { id: 'waves', ...cove, say: ['cove.waves'], when: n => said(n, 'cove.hear'), rest: .5 },
  { id: 'time', ...cove, say: ['cove.time'], when: n => said(n, 'cove.waves'), rest: .4 },
  { id: 'end', ...cove, from: HOME + S.gate - 24, say: ['cove.end'], when: n => said(n, 'cove.time'), rest: .5 },
  // Left to be found. He never brings these up.
  { id: 'slide', from: 0, to: 999, say: ['found.slide'], when: n => n.hands.slides > 0 && !n.rider.onBoard && !said(n, 'slam.slide'), fresh: 3, rest: .4 },
  { id: 'float', from: 0, to: 999, say: ['found.float'], when: n => n.held('float', !n.rider.grounded && n.rider.spinning, .7), fresh: 3, rest: .4 },
  { id: 'tricks', from: OUT, to: 999, say: ['found.tricks'], when: n => { const air = n.hands.air; return air?.board === true && !air.lip && !!(later(air, 'grab') ?? later(air, 'spin')); }, fresh: 3, rest: .4 },
  { id: 'spins', from: -40, to: BEACH.ledge, say: ['found.spins'], when: n => n.hands.spins > 2 && n.hands.boxes === 0, fresh: 4, rest: .4 },
];

// ---------------------------------------------------------------- the whole of it --
/** Where there is something to ride, and how often he has been on the board before that place is this one's business: the first time has a lesson of its own. */
const RIDES: readonly (readonly [number, number, number])[] = [[S.ride[0], S.sand[0] - 8, 0], [S.sail[1] + 2, S.log[0] - 6, 1], [S.log[0] + 1, S.log2[0] - 6, 0], [S.log2[0] + 1, S.lip - 2, 0], [S.out + 4, S.sand2[0] - 8, 0]];
/** Where he is to get off, not on. */
const OFFS: readonly (readonly [number, number])[] = [[S.sand[0] - 2, S.step + 1], [S.sand2[0] - 2, S.shelf + 1]];

export const SCRIPT: Script = {
  lessons: [run, weave, spin, hop, hop2, ledge, saving, ...treads, turn, hop3, fence, bet, slam, fetch, mount, off, climb, sail, mount2, log, log2, spine, out, fly, remount, off2, climb3, slam2],
  remarks,
  expert: (n, results) => !said(n, 'slam.ask') && !said(n, 'mount.ask') && results.get('slam') === 'alone' && results.get('mount') === 'alone',
  any: {
    died: ['died'], offer: ['offer', 'offer2', 'offer3', 'offer4'], take: ['take', 'take2'], back: ['back', 'back2'], yours: ['yours'], relief: ['relief', 'relief2'], expert: ['expert'],
    wrong: (n, air) => {
      const { rider, hands, pad } = n, stick = Math.hypot(pad.moveX, pad.moveY);
      return air?.end === 'tumble' ? 'fell'
        : n.held('hangs', rider.state === 'hang' && (stick < .3 || pad.moveY < -.5), .8) ? 'hangs'
        : n.held('left', rider.onBoard && rider.stalled && stick > .4 && !OFFS.some(([a, b]) => among(n.at, OUT + a, OUT + b)), 1.1) ? 'left'
          : n.sideways && !rider.onBoard && against(n, 'boxbump', 1.2, among(mid(...S.rock) - rider.position.x, 0, 1.8), 7) ? 'box'
            : n.held('fence', !n.sideways && n.at > SIDE - 60 && n.at < BEACH.court + 3 && pad.moveX > .6 && pad.moveY < .2 && rider.speed < 1 && rider.position.x > 3, 1) ? 'fence'
              : n.held('updown', n.sideways && n.at > SIDE + S.narrow && rider.grounded && Math.abs(pad.moveY) > .6 && Math.abs(pad.moveX) < .3, 1.4) ? 'updown'
                  : hands.woke > 45 ? 'awake' : n.held('idle', hands.idle > 20, .1) ? 'idle' : n.held('away', hands.idle > 60, .1) ? 'away' : null; },
    cue: n => n.rider.state === 'hang' && n.hands.inState > .8 ? { keys: [UP] } : null,
    fixes: { fell: ['fell', 'fell2', 'fell3'], hangs: ['edge.up'], fence: ['turn.further'], left: ['ride.left'], box: ['spin.box', 'spin.nudge'], updown: ['updown'], idle: ['idle'], away: ['idle2'], awake: ['idle.back'] },
    stuck: ['box'],
  },
};
