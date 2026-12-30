import type { KingAct } from './tideTypes';

// WHAT EACH OF HIS ACTS IS, AND HOW LONG. The one list of them: the fight plays them by it, and whoever has to tell them apart
// (the body the rider meets, the lens, the sea, the voice, his rig, the review page) asks it. An act that is not in it does
// not compile.

export interface ActSpec {
  /** Which end of him is down. (`laugh` may be any: he laughs where he is.) */
  readonly rests: 'feet' | 'seat' | 'back';
  /** How long it takes (s). A warning or a wait differs from time to time, and says so when it is played: this is then what it mostly is. */
  readonly span: number;
  /** He is on his throne. */
  readonly throne?: true;
  /** Off the ground, under water or being carried off: nobody walks into him, and nobody comes down on him. */
  readonly loose?: true;
  /** From his first slap to his last breath: he comes down on a stool himself. */
  readonly leaps?: true;
  /** He is on his way to `target`, and it is that which is to be watched. */
  readonly goes?: true;
  /** The rider has died in the middle of it: he ends it, and laughs then. */
  readonly ends?: true;
  /** How high he holds the top of his head over his soles, or his seat (m); 5.9 where nothing is said. */
  readonly head?: number;
}

export const ACT: Readonly<Record<KingAct, ActSpec>> = {
  heap: { rests: 'seat', span: 2.2, head: 1.7 }, wake: { rests: 'seat', span: 1.4, ends: true, head: 4.5 }, rise: { rests: 'feet', span: 1, ends: true },
  idle: { rests: 'feet', span: 1 }, squeeze: { rests: 'feet', span: 1.7, goes: true, ends: true },
  slamUp: { rests: 'feet', span: 1.6 }, slam: { rests: 'feet', span: .2, ends: true, head: 4.9 }, wedged: { rests: 'feet', span: 3.3, head: 5.6 }, freed: { rests: 'feet', span: .9 },
  sweepUp: { rests: 'feet', span: 1.1, head: 4.9 }, sweep: { rests: 'feet', span: .8, ends: true, head: 5.3 }, boomUp: { rests: 'feet', span: 1.1 }, boom: { rests: 'feet', span: .85, ends: true },
  spun: { rests: 'feet', span: 1.35, head: 5.3 }, giveUp: { rests: 'feet', span: 2.1, head: 5.5 },
  pat: { rests: 'feet', span: .45, leaps: true, goes: true, head: 5.7 }, crouch: { rests: 'feet', span: .95, leaps: true, goes: true, head: 4.4 }, leap: { rests: 'feet', span: .9, loose: true, leaps: true, goes: true, ends: true },
  land: { rests: 'feet', span: .26, leaps: true, ends: true, head: 4.4 }, winded: { rests: 'seat', span: 2.7, leaps: true, head: 4.5 }, crowned: { rests: 'seat', span: 1, leaps: true, head: 4.9 },
  flounder: { rests: 'feet', span: 1.7, loose: true, goes: true, ends: true, head: 3.4 },
  sit: { rests: 'seat', span: .7, head: 4.3 }, sitUp: { rests: 'seat', span: .6, head: 4.6 }, sitBoom: { rests: 'seat', span: .6, ends: true, head: 3.8 },
  throne: { rests: 'seat', span: 1, throne: true, head: 4.5 }, lobUp: { rests: 'seat', span: .8, throne: true, head: 4.6 }, lob: { rests: 'seat', span: .55, throne: true, ends: true, head: 4.2 }, peek: { rests: 'seat', span: 1.15, throne: true, head: 3.5 },
  dropped: { rests: 'seat', span: .65, throne: true, ends: true, head: 4.6 }, thud: { rests: 'seat', span: 1.5, throne: true, ends: true, head: 4.5 },
  topple: { rests: 'back', span: 1.25, loose: true, goes: true, ends: true }, afloat: { rests: 'back', span: 1 }, floatUp: { rests: 'back', span: 1 }, floatBoom: { rests: 'back', span: .6, ends: true }, bounced: { rests: 'back', span: .9, ends: true },
  swept: { rests: 'back', span: 2.4, loose: true }, marooned: { rests: 'seat', span: 4.6, loose: true, head: 3.9 },
  laugh: { rests: 'feet', span: 1.3 },
};
/** The acts of which something is so. */
export const acts = (so: (act: ActSpec) => unknown): ReadonlySet<KingAct> => new Set((Object.keys(ACT) as KingAct[]).filter(name => so(ACT[name])));
/** On his back in the water, where the rider bounces on him. */
export const FLOATS = acts(a => a.rests === 'back' && !a.loose);

/** What happens so long into an act (s): his toe meets the staff in `giveUp`; the staff comes out in `freed`, and the log up after it in `spun`; and he notices that he is falling in `dropped`. */
export const AT = { toe: 1, out: .3, cork: 1.1, falls: .3 } as const;
/** Once round with the staff, and how long a coconut is in the air (s); and how long before he lets go of it it is marked where it will come down. */
export const ROUND = .8, FLIGHT = 1, LEAD = .35;
/** Where he swings his staff from, as seen from the way he faces, which is the rider: on the side he has it on, and away from there (rad). So it never comes over the rider before it has been all the way round. */
export const SETS = -1.2;
/** When it is to come back the other way it stops beside the rider's side of him, so far round from the rider, where it can be seen, and hangs there so long (rad, s). */
export const TURNS_AT = 1.9, HANGS = .62;
/** How far past that it goes (rad), so far (0..1) into the time it hangs: soon there, held, and soon on its way back. */
export const hung = (u: number): number => .34 * (1 - (2 * u - 1) ** 4);
/** How far his staff reaches from the middle of him, and how far apart the middles of two stools may be that are next door to each other (m). */
export const REACH = 7.3, NEXT = 8.6;
/** Bounces on his belly that end it. */
export const BOUNCES = 5;
