// PARK KIT: WHAT GIVES WAY, MOVES OR HURTS.
//
// Some of a toon park does not stand still: rotten boards that fall when one rides over them, a door that bursts, a tower that comes
// down and is a bridge from then on, a carousel, a swinging ship, a jaw, a blowhole. Each of these is a THING: painted meshes and rails of one
// group whose `wreck` names the same thing (`of`). They are drawn, saved and edited like every other part; one of them, the first,
// carries the RULE that says what the thing does. src/toonWrecks.ts plays the rules, on the game's own fixed steps, so a replay sees them again.
//
// A thing is made of decks, slopes, ledges, boxes and rails. It has no transitions: no board hangs over the lip of a wall that may be gone.
// Whatever is drawn of a thing that comes apart is a set of separate pieces (boards with a gap between them): they fall one by one.

type Vec = readonly [number, number, number];
/** Where a thing is when it is not where it was drawn: turned so many degrees about an axis (+X, unless it says) through its pivot, then shifted. (By the right hand: about +X
 * what lies north of the pivot goes up, about +Z what lies east of it, about +Y north goes west.) */
export interface WreckPose { turn?: number; axis?: Vec; move?: Vec }
/** A beat: every so many seconds it is on, for so many seconds. (`late`: how long after the level begins the first round does.) */
export interface WreckBeat { every: number; on: number; late?: number }
/** A box that sets a thing off when he is in it: its middle (from the pivot), its width, height and depth, and how far it is turned (degrees, as `yaw`). */
export type WreckZone = readonly [x: number, y: number, z: number, width: number, height: number, depth: number, yaw?: number];

export type WreckRule = {
  /** The point it turns about, from the place (`p`) of the part that carries the rule. Its middle, unless it says. */
  pivot?: Vec;
} & (
  /** It creaks for `hold` seconds after he first touches it, then falls apart under him. `back` seconds later, when he is away, it rises again. */
  | { does: 'gives'; hold?: number; back?: number; /** As he comes, every third of its boards drops out ahead of him, so that he sees what he is about to ride over; the rest holds as `hold` says. False: nothing gives it away. */ sheds?: boolean }
  /** He bursts through it at `speed` (metres a second) or more, and loses none; to anyone slower it is a wall. */
  | { does: 'smashes'; speed?: number; back?: number }
  /** It is drawn where it comes to lie. It stands as `from` says until he is in its `zone`; then it trembles for `hold` seconds and comes down in `seconds`. */
  | { does: 'topples'; from: WreckPose; zone: WreckZone; hold?: number; seconds?: number; back?: number }
  /** It turns for ever, so many degrees a second (below nothing: the other way), and carries whoever is on it. */
  | { does: 'turns'; speed: number; axis?: Vec }
  /** It goes round in a circle and never turns itself, as a tub of a big wheel does: its pivot is where it hangs, `hub` the middle of the circle (from the pivot), `every` how many
   * seconds one round takes (below nothing: the other way round `axis`, which is +Z unless it says), `late` how far behind its own place it is, in seconds. Its walls stop whoever
   * comes up against their faces and nobody who comes from behind: one plate that looks inwards takes in whoever stands in its way, and keeps him in. */
  | { does: 'circles'; hub: Vec; every: number; axis?: Vec; late?: number }
  /** It swings `angle` degrees to either side, there and back in `every` seconds. `knocks`: whoever it meets is knocked off his board. */
  | { does: 'swings'; angle: number; every: number; axis?: Vec; late?: number; knocks?: boolean }
  /** It is drawn where it lands. It hangs as `from` says, trembles for `warn` seconds (.75), comes down in `fall` seconds (.2; a large one takes its time) just as its beat begins,
   * lies there while the beat is on, and is lifted again in `lift` seconds. */
  | { does: 'slams'; from: WreckPose; beat: WreckBeat; warn?: number; fall?: number; lift?: number }
  /** Its parts are blowholes: on its beat the swell under a pier comes up through them as a spout `high` metres tall, and whoever is over one is
   * thrown up at so many metres a second (18 lifts a board 4.8 m, 24 some 8.7, 30 some 13.6). `aside`: how fast it throws him east and south as well, if he only stands
   * there on his board, so that he does not fall back down a hole he came up through. */
  | { does: 'blows'; up: number; high?: number; aside?: readonly [east: number, south: number]; beat: WreckBeat }
  /** It lies on water: it heaves so many metres and rocks so many degrees, and goes down a little where he stands. */
  | { does: 'floats'; heave?: number; tilt?: number; every?: number; late?: number }
  /** Eyes that follow him. By itself it looks to `looks`, as it was drawn; it turns about its pivot after him, no more than so many degrees to its sides and so many up and down
   * (a pupil on a ball: the pivot is the middle of the ball), or slides so many metres (one that is flat). It is only seen: what is felt of it stays where it is. */
  | { does: 'watches'; looks: Vec; turn: readonly [aside: number, over: number]; slide?: undefined } | { does: 'watches'; looks: Vec; slide: readonly [aside: number, over: number]; turn?: undefined }
);
export type WreckKind = WreckRule['does'];

export interface WreckPart {
  /** The name of the thing this part belongs to, in its group. */
  of: string;
  rule?: WreckRule;
  /** For a rail of a thing that stands in several places (`copies`): in which of them, the first being 0. (A mesh carries its own copies.) */
  copy?: number;
}

const finite = (v: unknown, low: number, high: number): boolean => typeof v === 'number' && Number.isFinite(v) && v >= low && v <= high;
const vector = (v: unknown, most: number): boolean => Array.isArray(v) && v.length === 3 && v.every(n => finite(n, -most, most));
/** (a direction, however long: the game makes it one metre) */
const axis = (v: unknown): boolean => vector(v, 1e4) && Math.hypot(...v as number[]) > .01;
type Check = (v: unknown) => boolean;
/** (nothing but what is listed, all of what must be there, and each as it should be) */
const shaped = (v: unknown, must: Record<string, Check>, may: Record<string, Check> = {}): boolean => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const own = v as Record<string, unknown>;
  return Object.keys(own).every(key => (must[key] ?? may[key])?.(own[key]) === true) && Object.keys(must).every(key => key in own);
};
const seconds: Check = v => finite(v, 0, 600), pose: Check = v => shaped(v, {}, { turn: t => finite(t, -360, 360), axis, move: m => vector(m, 400) }) && Object.keys(v as object).length > 0;
const beat: Check = v => shaped(v, { every: s => finite(s, .5, 120), on: s => finite(s, .05, 120) }, { late: s => finite(s, -120, 120) }) && (v as WreckBeat).on < (v as WreckBeat).every;
const pair = (v: unknown, most: number): boolean => Array.isArray(v) && v.length === 2 && v.every(n => finite(n, 0, most));
const zone: Check = v => Array.isArray(v) && (v.length === 6 || v.length === 7) && v.every(n => finite(n, -400, 400)) && v.slice(3, 6).every(n => n >= .5);
const RULES: Readonly<Record<WreckKind, readonly [must: Record<string, Check>, may?: Record<string, Check>]>> = {
  gives: [{}, { hold: seconds, back: seconds, sheds: v => typeof v === 'boolean' }],
  smashes: [{}, { speed: v => finite(v, 0, 60), back: seconds }],
  topples: [{ from: pose, zone }, { hold: seconds, seconds: v => finite(v, .1, 20), back: seconds }],
  turns: [{ speed: v => finite(v, -360, 360) }, { axis }],
  circles: [{ hub: v => vector(v, 200), every: v => finite(v, -600, 600) && Math.abs(v as number) >= 2 }, { axis, late: v => finite(v, -600, 600) }],
  swings: [{ angle: v => finite(v, 0, 170), every: v => finite(v, .5, 120) }, { axis, late: v => finite(v, -120, 120), knocks: v => typeof v === 'boolean' }],
  slams: [{ from: pose, beat }, { warn: seconds, fall: v => finite(v, .05, 10), lift: v => finite(v, .1, 30) }],
  blows: [{ up: v => finite(v, 1, 60), beat }, { high: v => finite(v, .2, 30), aside: v => Array.isArray(v) && v.length === 2 && v.every(n => finite(n, -20, 20)) }],
  watches: [{ looks: axis }, { turn: v => pair(v, 80), slide: v => pair(v, 5) }],
  floats: [{}, { heave: v => finite(v, 0, 5), tilt: v => finite(v, 0, 30), every: v => finite(v, .5, 120), late: v => finite(v, -120, 120) }],
};
export const validWreckRule = (value: unknown): value is WreckRule => {
  const does = (value as { does?: unknown } | null)?.does, rule = typeof does === 'string' && Object.prototype.hasOwnProperty.call(RULES, does) ? RULES[does as WreckKind] : null;
  return rule !== null && shaped(value, { does: () => true, ...rule[0] }, { pivot: v => vector(v, 1e4), ...rule[1] }) &&
    (does !== 'watches' || ('turn' in (value as object)) !== ('slide' in (value as object))); // (it does the one or the other)
};
export const validWreckPart = (value: unknown): value is WreckPart =>
  shaped(value, { of: v => typeof v === 'string' && v.length > 0 && v.length <= 80 }, { rule: validWreckRule, copy: v => Number.isSafeInteger(v) && finite(v, 0, 1000) });
