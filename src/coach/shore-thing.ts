import { BEACH, GARDEN as A, HIGH, SHORE as S, STEP } from '../levels/shore-thing-course';
import type { Lesson, Now, Remark, Script } from './brain';
import { cheer, cruise3, mount3, onTheWay, pools, ramps, steer, steps } from './shore-thing-garden';
import { OUT, RIGHT, SIDE, UP, against, airborne, among, clinging, closing, crossing, cruising, down, grind, launch, lid, mid, mounting, over, pushing, said, step, stepOff, tap, tapping, vault, type Bowls } from './shore-thing-moves';
import { CoachWatch } from './watch';

export { place } from './shore-thing-moves';

// SHORE THING, TALKED THROUGH: what is taught where, in the order it comes. How each move is taught is in shore-thing-moves.ts, the way
// down the garden in shore-thing-garden.ts, and the words in shore-thing-lines.ts; the places come from the course itself.
//
// `spot` is where the thumbs are wanted, and he has said what he has to say a second before that, however fast the player comes
// (brain.ts). From the side twenty metres of what is ahead can be seen, two seconds at a run: what stops him he may still be
// told about when he stands before it. What a player has already done by himself is `known`, and is not explained to him.
// Getting past something another way is not a mistake: it gets a remark, if anything.

// ---------------------------------------------------------------- on his feet --
// (first he says hello, and that takes four seconds)
const run: Lesson = { id: 'run', from: -40, to: BEACH.rocks[0] - 4, ask: ['run.ask'], askAfter: 4.8, patience: 3, nudges: ['run.nudge', 'run.nudge2'], cue: () => ({ keys: [UP] }),
  passed: n => n.at > 5 || n.at < -13,
  wrong: n => n.held('buttons', n.t > 1 && n.hands.idle < .9 && Math.hypot(n.hands.along, n.hands.across) < .2, 1.4) ? 'buttons' : null, fixes: { buttons: ['run.ask', 'run.nudge'] } };
/** Two rocks to walk around: the first thing that needs more than forward. */
const [ROCK_A, ROCK_B] = BEACH.rocks;
const weave: Lesson = { id: 'weave', from: ROCK_A - 4, to: ROCK_B + 3, patience: 2.4, nudges: ['run.around'], passed: n => n.at > ROCK_B - 4.6 && n.rider.position.x < -1.4 || n.at > ROCK_B - .8,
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

/** A crab in a gap: the first thing that moves, and it is spun away like a box. Whoever jumps on it, or runs past it, has got it right as well. */
const crab: Lesson = { id: 'crab', from: BEACH.crab - 13, to: BEACH.crab + 3, spot: BEACH.crab - 3, patience: 3, ask: ['crab.ask'], nudges: ['crab.nudge'],
  doing: n => BEACH.crab - n.at < 5 && (n.rider.spinning || n.hands.air?.jumped === true), cue: n => ({ keys: [tap('spin')], close: closing(n, BEACH.crab - 3 - n.at) }),
  passed: n => n.rider.beaten > 0 || n.at > BEACH.crab + 1.4, praise: n => n.rider.beaten ? [n.rider.squashed ? 'crab.hop' : 'crab.yes'] : [], after: .1,
  wrong: n => n.hands.sinceBump === 0 ? 'bump' : null, fixes: { bump: ['crab.bump', 'crab.nudge'] },
  slow: n => BEACH.crab - n.at < 6 && !n.rider.spinning ? .6 : 1,
  drive: n => ({ along: 1, across: Math.max(-1, Math.min(1, -n.rider.position.x * .6)), spin: BEACH.crab - n.at < 2.8 && tapping(n, 'spin', .5) }) };

const hop = over('hop', BEACH.log - 12, BEACH.log, { ask: ['hop.ask'], spot: BEACH.log - 2.2 }), hop2 = over('hop2', BEACH.log + 5.2, BEACH.log2), hop3 = over('hop3', SIDE + S.narrow + 2, SIDE + S.hop);

const ledge = step('ledge', BEACH.ledge - 9, BEACH.ledge, BEACH.ledgeY, { ask: n => n.hands.jumps ? null : ['ledge.first'], spot: BEACH.ledge });

const saving: Lesson = { id: 'stop', from: BEACH.ledge + 2.5, to: BEACH.stop + .9, patience: 1.6, nudges: ['spin.box'],
  cue: n => ({ keys: [tap('spin')], close: closing(n, BEACH.stop - 2.2 - n.at) }),
  passed: n => n.at > BEACH.stop - .2 || n.saves > 0, wrong: n => against(n, 'bump', .8, BEACH.stop - n.at < 2.2) ? 'bump' : null, fixes: { bump: ['spin.box'] },
  drive: n => ({ along: 1, spin: BEACH.stop - n.at < 2.2 && tapping(n, 'spin', .8) }) };

/** The steps up to the trees. At a run he climbs them by himself; whoever comes slowly, or aslant, has to jump: that is only said to
 *  somebody who stands before one. */
const halted = (n: Now): boolean => n.hands.stuck > 1.2 && Math.hypot(n.hands.along, n.hands.across) > .3 || n.tries > 0;
const treads = BEACH.steps.map((wall, i) => step(`up${i + 1}`, wall - 5, wall, BEACH.ledgeY + STEP * (i + 1), { patience: 2, nudges: n => halted(n) ? ['ledge.nudge2', 'ledge.nudge'] : null, cue: n => halted(n) ? { keys: [tap('jump')] } : null }));

/** Pushing on up where the path has turned, or right where it has not yet: each has an answer of its own, and that goes before the general one. */
const corner = (n: Now): 'up' | 'fence' | null => { const north = -n.rider.position.z - SIDE; return n.sideways || n.rider.speed >= 1 ? null
  : n.pad.moveY > .5 && n.pad.moveX < .3 && north > -4 ? 'up' : n.pad.moveX > .6 && n.pad.moveY < .2 && north < -11.5 ? 'fence' : null; };
const turn: Lesson = { id: 'turn', from: BEACH.court + 3, to: SIDE + S.narrow, patience: 3, ask: n => n.pad.moveX > .3 ? null : ['turn.ask'], askAfter: 1.5, nudges: n => corner(n) ? null : ['turn.nudge'],
  cue: n => n.at > SIDE - 8 ? { keys: [RIGHT] } : null, passed: n => n.sideways && n.rider.position.x > S.narrow - 4,
  wrong: n => { const way = corner(n); return n.held('up', way === 'up', .7) ? 'up' : n.held('early', way === 'fence', .6) ? 'fence' : null; },
  fixes: { up: ['turn.right', 'turn.nudge'], fence: ['turn.further'] },
  drive: n => n.sideways || -n.rider.position.z < SIDE - 7 ? { along: 1 } : { across: 1, along: .3 } };

const fence = vault('double', S.fence, SIDE + S.fence, { ask: ['double.ask'], praise: ['double.yes'], after: .1 });

// The same two taps out to a rock in a still pool. It is a bet, not a lesson: whoever falls in wades on and climbs out on the far side.
const [NEAR, FAR] = S.pond, [ROCK, ROCK2] = S.rock, wading = (n: Now): boolean => n.rider.position.y < S.rockY - .8 && among(n.rider.position.x, NEAR, FAR + .5);
const bet: Lesson = { id: 'bet', from: SIDE + NEAR - 9, to: SIDE + FAR + 1.5, spot: SIDE + NEAR, lead: .8, ask: ['bet.ask'], patience: 3.4, nudges: n => wading(n) ? ['ledge.nudge', 'ledge.nudge2'] : n.rider.position.x < NEAR ? ['bet.nudge'] : n.hands.sinceBox < n.t ? ['bet.over'] : ['spin.box'],
  cue: n => wading(n) ? n.rider.position.x > ROCK ? { keys: [tap('jump')] } : null : n.rider.position.x < NEAR + 1 ? { keys: [tap('jump'), tap('jump')], join: '>', now: n.hands.air?.jumped ? 1 : NEAR - n.rider.position.x < 1.8 ? 0 : undefined, close: n.hands.air?.jumped ? airborne(n, .36) : closing(n, NEAR - .5 - n.rider.position.x) } : n.hands.sinceBox > n.t && n.rider.position.x < ROCK2 && n.rider.grounded ? { keys: [tap('spin')] } : null, doing: n => n.rider.doubled,
  passed: n => n.rider.position.x > FAR + .3 && n.rider.position.y > HIGH - .6,
  drive: n => { const x = n.rider.position.x, air = n.hands.air, edge = x < NEAR ? NEAR : ROCK2;
    return wading(n) && !air ? { along: 1, jump: FAR - x < 1.3 && tapping(n, 'jump', .9) } : { along: 1, jump: (air ? air.t > .14 && !n.rider.doubled : among(edge - x, 0, 1.3)) && tapping(n, 'jump', .1), spin: x > ROCK - 1.4 && x < mid(ROCK, ROCK2) && tapping(n, 'spin', .8) }; } };

const slam = lid('slam', SIDE + S.cave[0] - 4, S.lid, HIGH, S.lid + S.lidHalf, { ask: ['slam.look'], nudges: ['slam.ask', 'slam.nudge'], praise: ['slam.yes'], after: .85 });

// ---------------------------------------------------------------- the board --
const fetch: Lesson = { id: 'fetch', from: OUT + S.cave[0], to: OUT + S.board + 2, patience: 2.4, nudges: ['board.ask', 'board.nudge'], passed: n => n.board, drive: () => ({ along: 1 }) };
const mount = mounting('mount', OUT + S.board - 2, OUT + S.sand[0] - 12, { ask: ['mount.ask'], askAfter: .3, nudges: ['mount.nudge', 'mount.longer'] });
/** (This is the cheer for getting on it, too.) */
const cruise = cruising('cruise', OUT + S.board - 2, OUT + S.piles[0], n => [n.hands.buttons.jump.down ? 'cruise.ask' : 'cruise.free'], { praise: ['cruise.yes'], after: .1 });
/** Wherever he is on his feet and there is something to ride: after a fall, or because he likes walking. */
const remount = mounting('remount', OUT + S.ride[0], down(A.sand[0] - 10), { again: true, when: n => n.board && !n.rider.onBoard && !n.rider.tumbling && !n.rider.tiptoeing && RIDES.some(([a, b, mounts]) => among(n.at, a, b) && n.hands.mounts > mounts),
  known: n => n.hands.mounts > 3, ask: ['mount.again', 'mount.top'], askAfter: 1.2, nudges: ['mount.walks', 'mount.nudge', 'mount.longer'] });
const mount2 = mounting('mount2', OUT + S.sail[1] + 1.5, OUT + S.log[0] - 3, { ask: ['mount.top', 'mount.again'], askAfter: .9, nudges: ['mount.nudge', 'mount.longer'], fixes: { short: ['mount.short', 'mount.longer'], tapped: ['mount.hold', 'mount.longer'], walks: ['mount.walks', 'mount.again'], bump: ['mount.again', 'mount.longer'] } });
/** (The second time only somebody who still holds it is told to let go.) */
const cruise2 = cruising('cruise2', OUT + S.sail[1] + 1.5, OUT + S.slow[0] - 14, n => n.hands.buttons.jump.down ? ['cruise.again'] : null, { askAfter: .5, passed: n => n.held('cruising', !n.hands.buttons.jump.down && pushing(n), .4), fixes: { holding: ['cruise.again', 'cruise.off'] } });

const offBoard = stepOff('off', OUT + S.piles[1] + 2.5, OUT + S.sand[1] + 1, ['off.ask']);
const climb = step('climb', OUT + S.sand[0] + 2, OUT + S.step, S.stepY, { when: n => !n.rider.onBoard, patience: 2.4, nudges: ['ledge.up', 'ledge.nudge2'], fixes: { bump: ['ledge.up', 'ledge.nudge2'], still: ['ledge.push'], early: ['ledge.close'] } });

/** The same move, the other way up: a slam on the trampoline throws him onto the cliff. A slam without the stick only comes down again: up
 *  there he has a good second to be told so, for the world slows down for him from the first time on. */
const onSail = (n: Now): boolean => n.rider.position.x > S.sail[0] - .3 && n.rider.position.x < S.sail[1] + .3;
/** Thrown up by it, and not on his way to the cliff yet. */
const thrown = (n: Now): boolean => onSail(n) && n.hands.air?.flung === true && !n.rider.slamming && n.rider.position.y > S.sailY + 1.2;
const sail: Lesson = { id: 'sail', from: OUT + S.step + .5, to: OUT + S.sail[1] + 5, patience: 1.2, ask: ['sail.ask'], nudges: n => onSail(n) ? ['slam.air', 'slam.now'] : ['sail.nudge', 'slam.air'], when: n => n.rider.position.y > S.stepY - .5,
  // (nothing more to press for somebody who is on his way over)
  cue: n => n.hands.air?.flung && !onSail(n) ? null : thrown(n) && n.rider.verticalSpeed > -8 ? { keys: [RIGHT] } : { keys: [tap('jump'), tap('grab')], join: '>', now: !onSail(n) ? undefined : n.rider.grounded ? 0 : 1 }, doing: n => n.rider.slamming && onSail(n),
  lives: ['sail.steer', 'sail.whoa'], live: n => !thrown(n) ? clinging(n) : pushing(n) ? (n.rider.verticalSpeed > 20 ? ['sail.whoa'] : null) : n.rider.verticalSpeed > -6 ? ['sail.steer'] : null, liveAgain: 3, liveFor: 1.5,
  passed: n => n.rider.position.y > S.topY - .4 && n.rider.position.x > S.sail[1] - .2 && (n.rider.grounded || n.rider.state === 'hang' || n.rider.position.x > S.sail[1] + 1), praise: ['sail.yes'], after: .3,
  // (every bounce ends one trip and begins the next, with all the time in the world to say so on the way up)
  wrong: (n, air) => n.pad.grabPressed && n.rider.grounded ? 'ground' : air && !air.slammed && n.hands.air && onSail(n) ? air.flung ? 'straight' : 'low' : null,
  fixes: { ground: ['slam.air', 'sail.nudge'], low: ['sail.low', 'sail.nudge'], straight: ['sail.again'] },
  slowAfter: 0, slow: n => thrown(n) && !pushing(n) ? .4 : n.tries > 1 && onSail(n) && !n.rider.grounded && !n.rider.slamming ? .6 : 1,
  drive: n => ({ along: n.rider.position.x < mid(...S.sail) || n.rider.position.y > S.topY - 1 || thrown(n) && n.rider.verticalSpeed < 12 ? 1 : 0, jump: n.rider.grounded && S.sail[0] - n.rider.position.x < 1.2 && tapping(n, 'jump', .5), grab: !!n.hands.air && onSail(n) && !n.hands.air.slammed && !n.hands.air.flung && n.rider.position.y > S.sailY + .8 && n.rider.verticalSpeed < 6 }) };

// ---------------------------------------------------------------- logs, pools, a hill --
const log = grind('grind', S.log, S.topY, ['grind.ask'], { praise: ['grind.yes'], after: .1 });
const log2 = grind('grind2', S.log2, S.midY, n => n.hands.grinds ? ['grind.more'] : n.ago('grind.hold') < 7 || n.ago('grind.landed') < 7 ? null : ['grind.next'], { lead: .6, praise: ['grind.yes'], after: .1,
  // (the last one here: whoever has missed it is not told how, but that it does not matter)
  fixes: { none: ['grind.later'], landed: ['grind.later'], letgo: ['grind.later'], tipped: ['grind.later'], tiptoe: ['grind.tiptoe', 'grind.later'] } });

const POOLS: Bowls = { lips: [S.lip, S.ridge, S.out], top: S.ridgeY, rise: S.wall2 };
const spine = crossing('spine', OUT + S.moss[0] + 8, OUT + S.ridge + 1.5, POOLS, 'spine.ask', 0, { ask: ['spine.ask'], passed: n => n.hands.transfers > 0 || n.rider.position.x > S.ridge + 1.2 && n.rider.onBoard, praise: n => n.hands.transfers ? ['spine.yes'] : [], after: .15 });
const out = crossing('out', OUT + S.moss[0] - 1, OUT + S.out + 6, POOLS, 'out.ask', 4.4, { when: n => n.hands.transfers > 0 || n.hands.level > S.ridge, passed: n => n.rider.position.x > S.out + .6 && n.rider.grounded });
/** The hill turns up at the end of the long way down. Nothing can go wrong there, so he only says when. */
const FLIGHT = 24;
const fly = launch('fly', OUT + S.out + 5, OUT + S.kick + 6, S.kick, { ask: ['home.fast'] });

// ---------------------------------------------------------------- a wall that no board gets over --
/** On the board, in the air with it or just off it: this is about that. Otherwise it is a wall like the first one. (Whoever goes on tapping jumps again as soon as he is down.) */
const boarded = (n: Now): boolean => n.rider.onBoard || n.hands.air?.board === true || n.hands.lastAir?.ejected === true && n.hands.sinceAir < 1;
/** Three quick taps, and he jumps off his board in the air: on the way to the wall, or standing before it. */
const eject: Lesson = { id: 'eject', from: OUT + S.slow3[0] + 4, to: OUT + S.high + 2, spot: OUT + S.high - 9, lead: .5, pace: 13, patience: 3, when: boarded, ask: ['eject.ask'], nudges: ['eject.nudge', 'eject.count'],
  doing: n => n.hands.air?.jumped === true && S.high - n.rider.position.x < 14,
  cue: n => ({ keys: [tap('jump'), tap('jump'), tap('jump')], join: '>', now: n.hands.air?.board ? Math.min(2, CoachWatch.presses(n.hands.air, 'jump') + 1) : S.high - n.rider.position.x < 9 ? 0 : undefined, close: n.hands.air ? undefined : closing(n, S.high - 6 - n.rider.position.x) }),
  lives: ['spine.now'], live: n => n.rider.grounded && n.rider.speed > 6 && among(S.high - n.rider.position.x, 5, 9) && !n.hands.buttons.jump.down ? ['spine.now'] : null, liveAgain: 20,
  passed: n => n.rider.position.x > S.high + .3 && n.rider.position.y > S.highY - .6, praise: n => n.hands.ejects ? ['eject.yes'] : [], after: .1,
  wrong: (n, air) => n.held('stopped', n.rider.grounded && S.high - n.rider.position.x < 2 && Math.abs(n.rider.speed) < 1 && !n.hands.buttons.jump.down && n.hands.hammer < 1, 1.6, 9) ? 'stopped'
    : air?.board && air.jumped && among(S.high - air.x1, -.2, 18) ? CoachWatch.presses(air, 'jump') < 1 ? 'few' : air.ejected ? 'soon' : 'slow' : null,
  fixes: { few: ['eject.count', 'eject.nudge'], slow: ['eject.nudge', 'eject.count'], soon: ['eject.soon'], stopped: ['eject.here', 'eject.count'] },
  slow: n => n.hands.air?.board && !n.hands.air.ejected ? .6 : 1,
  drive: n => ({ along: 1, jump: S.high - n.rider.position.x < 7 && tapping(n, 'jump', .05) }) };
/** The same wall for somebody who has come to it on his feet. */
const wall = vault('wall', S.high, OUT + S.high, { when: n => !boarded(n), ask: n => n.ago('eject.soon') < 9 ? null : ['wall.ask'], known: () => false });

// ---------------------------------------------------------------- the other corner --
const turning = (n: Now): 'right' | 'soon' | null => n.rider.speed > 1 || !n.rider.grounded ? null : !n.sideways && n.pad.moveX > .5 && n.pad.moveY < .3 ? 'right' : n.sideways && n.pad.moveY > .5 && n.pad.moveX < .3 ? 'soon' : null;
const turn2: Lesson = { id: 'turn2', from: OUT + S.end - 5, to: down(A.start - 1), spot: OUT + S.end + 6, lead: .2, pace: 9, patience: 2.4, ask: ['turn2.ask'], nudges: ['turn2.up'],
  cue: n => n.at > OUT + S.end - 5 ? { keys: [UP] } : { keys: [RIGHT] }, passed: n => !n.sideways && n.at > down(A.start - 2),
  wrong: n => { const way = turning(n); return n.held('right', way === 'right', .8) ? 'right' : n.held('soon', way === 'soon', .8) ? 'soon' : null; }, fixes: { right: ['turn2.up', 'turn2.ask'], soon: ['turn2.first'] },
  drive: n => n.sideways ? { along: 1 } : { along: 1, across: Math.max(-1, Math.min(1, (A.x - n.rider.position.x) * .3)) } };

// ---------------------------------------------------------------- the story, and what he notices --
/** Too near to the gate, at his pace, for more than the goodbye. (The gate waits for that: coach.ts.) */
const parting = (n: Now): boolean => down(A.gate) - n.at < 3.2 * Math.max(3, n.rider.speed);
const remarks: Remark[] = [
  { id: 'hello', from: -40, to: 14, say: ['hello'], when: n => !n.before && !n.back, rest: .4, story: true, during: true },
  { id: 'again', from: -40, to: 14, say: ['again'], when: n => n.before || n.back, rest: .4, story: true, during: true },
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
  { id: 'view', from: OUT + S.ride[0] + 3, to: OUT + S.piles[0] - 12, say: ['view'], when: n => n.rider.onBoard && n.rider.speed > 6 && !n.hands.buttons.jump.down, rest: .3, story: true, during: true },
  { id: 'boxes', from: OUT + S.piles[0] - 26, to: OUT + S.piles[1] - 2, say: ['ride.boxes'], when: n => n.rider.onBoard && n.held('slow', Math.abs(n.rider.speed) < 7, .5), rest: .3, during: true },
  { id: 'here', from: OUT + S.log2[2] + 1, to: OUT + S.lip, say: ['pool.here'], when: n => n.rider.grounded, rest: .2, story: true, during: true },
  // (the cheer has the name in it; where he did it himself there was none)
  { id: 'named', from: OUT + S.ridge + .5, to: OUT + S.out, say: ['spine.name'], when: n => n.hands.transfers > 0 && !said(n, 'spine.yes'), fresh: 12, rest: .3, during: true, story: true },
  { id: 'flew', from: OUT + S.kick + 10, to: OUT + S.slow3[1], say: ['fly.yes'], when: n => n.sideways && (n.hands.lastAir?.x1 ?? 0) - (n.hands.lastAir?.x0 ?? 0) > FLIGHT && n.rider.grounded, fresh: 2, rest: .2, during: true, story: true },
  // The sea was on the other side of the hill all along, and there the day is not flat at all.
  { id: 'hear', from: OUT + S.climb[0], to: OUT + S.end, say: ['cove.hear'], when: n => n.rider.grounded, rest: .3, story: true, during: true },
  { id: 'ocean', from: OUT + S.end + 2, to: down(60), say: ['top.ocean'], when: n => n.rider.grounded, rest: .3, story: true, during: true },
  ...onTheWay,
  { id: 'waves', from: down(A.last + 14), to: down(A.gate), say: ['cove.waves'], when: n => n.rider.grounded && !parting(n), rest: .3, story: true, during: true },
  { id: 'end', from: down(A.gate - 26), to: down(A.end), say: ['cove.end'], when: n => said(n, 'cove.waves') || parting(n), rest: .3, story: true, during: true },
  // Left to be found. He never brings these up.
  { id: 'slide', from: 0, to: 999, say: ['found.slide'], when: n => n.hands.slides > 0 && !n.rider.onBoard && !said(n, 'slam.slide'), fresh: 3, rest: .4 },
  { id: 'float', from: 0, to: 999, say: ['found.float'], when: n => n.held('float', !n.rider.grounded && n.rider.spinning, .7), fresh: 3, rest: .4 },
  { id: 'spins', from: -40, to: BEACH.ledge, say: ['found.spins'], when: n => n.hands.spins > 2 && n.hands.boxes === 0, fresh: 4, rest: .4 },
];

// ---------------------------------------------------------------- the whole of it --
/** Where there is something to ride, and how often he has been on the board before that place is this one's business: the first time has a lesson of its own. */
const RIDES: readonly (readonly [number, number, number])[] = [[OUT + S.ride[0], OUT + S.sand[0] - 8, 0], [OUT + S.sail[1] + 2, OUT + S.log[0] - 6, 1], [OUT + S.log[0] + 1, OUT + S.log2[0] - 6, 0], [OUT + S.log2[0] + 1, OUT + S.lip - 2, 0], [OUT + S.out + 4, OUT + S.high - 40, 0], [down(A.slow[0][0] + 4), down(A.sand[0] - 10), 0]];
/** Where he is to get off, not on. */
const OFFS: readonly (readonly [number, number])[] = [[OUT + S.sand[0] - 2, OUT + S.step + 1], [OUT + S.high - 3, OUT + S.high + 1]];

export const SCRIPT: Script = {
  lessons: [run, weave, spin, crab, hop, hop2, ledge, saving, ...treads, turn, hop3, fence, bet, slam, fetch, mount, cruise, offBoard, climb, sail, mount2, cruise2, log, log2, spine, out, fly, wall, eject, turn2, mount3, cruise3, steer, ...ramps.slice(0, 3), steps, pools, ramps[3], remount],
  remarks,
  any: {
    died: ['died'], offer: ['offer', 'offer2', 'offer3', 'offer4'], take: ['take', 'take2'], back: ['back', 'back2'], yours: ['yours'], relief: ['relief', 'relief2'],
    wrong: (n, air) => {
      const { rider, hands, pad } = n, stick = Math.hypot(pad.moveX, pad.moveY);
      return air?.end === 'tumble' ? 'fell'
        : n.held('hangs', rider.state === 'hang' && (stick < .3 || pad.moveY < -.5), .8) ? 'hangs'
        : n.held('left', rider.onBoard && rider.stalled && stick > .4 && !OFFS.some(([a, b]) => among(n.at, a, b)), 1.1) ? 'left'
          : n.sideways && !rider.onBoard && against(n, 'boxbump', 1.2, among(mid(...S.rock) - rider.position.x, 0, 1.8), 7) ? 'box'
            : n.held('fence', !n.sideways && n.at > SIDE - 60 && n.at < BEACH.court + 3 && pad.moveX > .6 && pad.moveY < .2 && rider.speed < 1 && rider.position.x > 3, 1) ? 'fence'
              : n.held('updown', n.sideways && among(n.at, SIDE + S.narrow, OUT + S.climb[0]) && rider.grounded && Math.abs(pad.moveY) > .6 && Math.abs(pad.moveX) < .3, 1.4) ? 'updown'
                  : hands.woke > 45 ? 'awake' : n.held('idle', hands.idle > 20 && rider.grounded && Math.abs(rider.speed) < 1, .1) ? 'idle' : n.held('away', hands.idle > 60, .1) ? 'away' : null; },
    cue: n => n.rider.state === 'hang' && n.hands.inState > .8 ? { keys: [UP] } : null,
    fixes: { fell: ['fell', 'fell2', 'fell3'], hangs: ['edge.up'], fence: ['turn.further'], left: ['ride.left'], box: ['spin.box'], updown: ['updown'], idle: ['idle'], away: ['idle2'], awake: ['idle.back'] },
    stuck: ['box'],
    cheer,
  },
};
