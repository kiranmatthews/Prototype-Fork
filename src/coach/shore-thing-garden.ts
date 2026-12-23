import { GARDEN as A } from '../levels/shore-thing-course';
import type { Lesson, Now, Pool, Remark } from './brain';
import { LEFT, RIGHT, SIDE, airborne, along, among, crossing, cruising, down, hold, later, launch, leaning, mounting, said, tap, trip } from './shore-thing-moves';
import { CoachWatch, LEAP, type Air } from './watch';

// DOWN THROUGH THE GARDEN, into the screen, on the board. Nothing in here can stop him, so nothing is a mistake that holds him up: at each ramp
// he is asked for the next thing he has not done yet (a jump, a flip, a grab), and when he has landed he hears what it was that he did,
// or the one thing to change at the next. Then rails down the steps, two pools met head-on, and a last ramp to do as he likes.

/** A distance down the garden, along the way he is on (`along`). */
const far = (d: number): number => SIDE + d;
const riding = (n: Now): boolean => n.rider.onBoard && n.rider.speed > 5;

// ---------------------------------------------------------------- getting on --
/** (Not at once: the whole sea has just come into view, and he has something to say about that.) */
export const mount3 = mounting('mount3', down(A.start + 26), down(A.slow[0][1] + 10), { ask: ['garden.mount'], askAfter: .2, nudges: ['garden.nudge', 'mount.longer'],
  fixes: { short: ['mount.short', 'mount.longer'], tapped: ['mount.hold', 'mount.longer'], walks: ['mount.walks', 'garden.nudge'], bump: ['garden.nudge', 'mount.longer'] } });
/** (Only for somebody who still holds it.) */
export const cruise3 = cruising('cruise3', down(A.start), down(A.slow[0][1]), n => n.hands.buttons.jump.down ? ['cruise.up'] : null, { askAfter: .5, passed: n => n.held('cruising', !n.hands.buttons.jump.down && n.hands.along > .3, .5), fixes: { holding: ['cruise.up'] } });

/** From the side there was nothing to steer: here there is, and all the way down to try it on. */
export const steer: Lesson = { id: 'steer', from: down(A.start + 16), to: down(A.ramps[0] - 46), when: n => riding(n) && !n.hands.buttons.jump.down, ask: ['garden.steer'], askAfter: .4, patience: 99,
  cue: n => ({ keys: [Math.sin(n.t * 2.4) < 0 ? LEFT : RIGHT] }), passed: n => n.held('steers', Math.abs(n.hands.across) > .4, .25) };

// ---------------------------------------------------------------- the ramps --
/** What he is asked for at this one: the first thing he has not done yet. */
type Skill = 'leap' | 'flip' | 'grab' | 'best';
const skill = ({ hands }: Now, i: number): Skill => i === 0 || !hands.leaps ? 'leap' : i > 2 ? 'best' : !hands.flips ? 'flip' : !hands.grabs ? 'grab' : 'best';
const ASKS: Readonly<Record<Skill, Pool>> = { leap: ['ramp.ask', 'ramp.again'], flip: ['flip.ask', 'flip.again'], grab: ['grab.ask', 'grab.again'], best: ['trick.any'] };
/** What his hands should show him at it: whatever he has not done yet, up to the last one. */
const thumb = ({ hands }: Now, i: number) => i === 0 || !hands.leaps ? null : !hands.flips ? tap('spin') : !hands.grabs ? hold('grab') : null;
const trick = (air: Air): boolean => air.flipped || air.grabbed || air.turned > 0;

/** His flight off this ramp, once he is down again: what to say about it. */
const verdict = (lip: number, last: boolean) => (n: Now): Pool => {
  const air = n.hands.lastAir;
  if (!air?.board || Math.abs(trip(n, air)[0] - lip) > 3) return [];
  if (last) return [trick(air) ? 'last.yes' : 'last.jump'];
  if (trick(air)) return []; // (cheered by its name: see `cheer`)
  if (air.flip) return ['flip.late'];
  if (air.grab) return ['grab.late'];
  // (a flip needs the air for it: he may have pressed it in time, and there was no room)
  if (air.t < LEAP) return [CoachWatch.press(air, 'jump')?.at === 0 ? 'ramp.held' : 'ramp.flat'];
  return later(air, 'spin') || later(air, 'grab') ? [] : ['ramp.yes'];
};
const ramp = (i: number, end: number): Lesson => {
  const last = i === 3, lip = far(end);
  return launch(last ? 'last' : `ramp${i + 1}`, down(end - 30), down(end + 26), lip, { spot: down(end - 14), lead: .4, pace: 13, when: n => n.rider.onBoard || n.hands.air?.board === true,
    ask: n => last ? ['last.ask'] : ASKS[skill(n, i)], doing: n => n.hands.air?.board === true && along(n) > lip - 4,
    cue: n => { const j = n.hands.buttons.jump, second = thumb(n, i), jump = hold('jump'), left = (lip - along(n)) / Math.max(6, Math.abs(n.rider.speed)), air = n.hands.air;
      if (n.rider.grounded) return { keys: second ? [jump, second] : [jump], join: '>', now: 0, fill: j.down ? Math.min(1, j.for / 1.2) : 0, close: j.down && left < .7 ? left / .7 : undefined };
      if (!air?.board || air.flip || air.grab) return null;
      return second ? { keys: [jump, second], join: '>', now: 1, close: airborne(n, .3) } : last ? { keys: [n.t % 1.6 < .8 ? LEFT : RIGHT, tap('spin')], join: '+' } : null; },
    live: n => n.hands.leaps < 2 && n.rider.grounded && n.hands.buttons.jump.for > .4 && (lip - along(n)) / Math.max(6, Math.abs(n.rider.speed)) < .5 ? ['fly.now'] : null,
    passed: n => along(n) > lip + 3 && n.rider.grounded, praise: verdict(lip, last), after: .1 });
};
export const ramps = [...A.ramps, A.last].map((end, i) => ramp(i, end));

/** What he has just landed on the board, wherever it was: first by its name, and after that whatever else there is to say to it. */
const KINDS: readonly (readonly [say: string, is: (air: Air) => boolean])[] = [
  ['trick.both', a => a.flipped && a.grabbed], ['trick.360', a => a.turned >= 360], ['trick.180', a => a.turned === 180 && !a.flipped && !a.grabbed],
  ['trick.kick', a => a.flipped && a.flip === 'kick'], ['trick.heel', a => a.flipped && a.flip === 'heel'], ['trick.shove', a => a.flipped && a.flip === 'shove'], ['trick.imposs', a => a.flipped && a.flip === 'imposs'], ['trick.flip', a => a.flipped],
  ['trick.indy', a => a.grabbed && a.grab === 'indy'], ['trick.melon', a => a.grabbed && a.grab === 'melon'], ['trick.nose', a => a.grabbed && a.grab === 'nose'], ['trick.tail', a => a.grabbed && a.grab === 'tail'], ['trick.grab', a => a.grabbed],
  ['trick.more', trick], ['trick.more2', trick],
];
export const cheer = (n: Now, air: Air): Pool => air.board && !air.lip && air.end !== 'tumble' && along(n) < far(A.last - 4) ? KINDS.filter(([, is]) => is(air)).map(([say]) => say) : [];

// ---------------------------------------------------------------- steps with handrails, and the pools --
const [r0, r1] = A.rails;
export const steps: Lesson = { id: 'steps', from: down(A.steps - 26), to: down(r1 + 10), spot: down(A.steps - 4), lead: .5, pace: 13, patience: 4, ask: ['steps.ask'], nudges: ['steps.nudge'], when: n => n.rider.onBoard || n.rider.tiptoeing,
  doing: n => n.rider.state === 'grind', live: n => n.rider.state === 'grind' && Math.abs(n.rider.balance) > .5 ? [n.rider.balance > 0 ? 'lean.left' : 'lean.right'] : null, lives: ['lean.left', 'lean.right'], liveAgain: 1.2,
  cue: n => n.rider.state === 'grind' ? leaning(n) : along(n) > far(r1 - 4) ? null : { keys: [hold('grind')], fill: n.hands.buttons.grind.down ? 1 : 0, now: far(A.steps) - along(n) < 7 ? 0 : undefined },
  passed: n => along(n) > far(r0) && n.rider.grounded && (n.hands.railed > far(r0) || along(n) > far(r1)), praise: n => [n.hands.railed > far(r0) ? 'steps.yes' : 'grind.later'], after: .1 };

const [p0, p1, p2] = A.pools;
export const pools = crossing('pools', down(p0 - 24), down(p2 + 8), { lips: [far(p0), far(p1), far(p2)], top: A.y[4], rise: A.wall }, 'pools.ask', 0, { ask: ['pools.ask'], spot: down(p0), lead: .3, pace: 13, liveAgain: 1, when: n => n.board,
  passed: n => along(n) > far(p2 + .6) && n.rider.grounded, praise: n => n.hands.transfers ? ['pools.yes'] : [], after: .1, nudges: n => said(n, 'pools.ask') && along(n) > far(p0) ? ['pools.tap'] : ['garden.go'],
  fixes: { nothing: ['pools.tap'], notap: ['pools.tap'], carried: ['spine.carry'], early: ['spine.early'], late: ['spine.late'], push: ['pools.tap'], long: ['spine.quick'], again: ['spine.again'], near: ['pools.far'], near2: ['pools.far'], foot: ['spine.foot'] } });

/** On the way down, where there is time for it. */
export const onTheWay: readonly Remark[] = [
  // (one flip and one grab are what he was asked for; that each of them is a whole family is for him to try, and there is one more ramp to try it on)
  { id: 'ways', from: down(p2 + 2), to: down(A.last - 60), say: ['trick.ways'], when: n => riding(n) && n.rider.grounded && n.hands.flips + n.hands.grabs > 0, rest: .3, story: true, during: true },
  { id: 'best', from: down(A.ramps[0] + 12), to: down(A.steps - 50), say: ['garden.best'], when: n => riding(n) && !among(n.hands.sinceAir, 0, 2), rest: .8, during: true },
];
