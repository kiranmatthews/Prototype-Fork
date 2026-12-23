/**
 * THE WALL PLANT'S SHAPES. What the body does on the wall and in the leap off
 * it, on foot and on the board, as cards: where the hips sit, how the trunk
 * lies, where each hand and foot goes. `wallPlantBody.ts` turns two cards and
 * a clock into motion. Drawing only: nothing here is read by movement.
 *
 * Every triple is in the wall's own frame, in metres or as a direction:
 *   out   — away from the face,
 *   up    — up the face, from the line the rider's feet are on,
 *   along — along the face, to the side his chest opens to (in a shaft seen
 *           from the side, toward the lens).
 * A chain is mostly seen along the wall, so a shape has to read in `out` and
 * `up`: that is where the cards differ.
 *
 * The limbs are named for the flight they leave on. `lead` is the side that
 * goes first to the next wall, `trail` the one that leaves the wall last. The
 * chest turns over between two facing walls, so the arm that leads one flight
 * is the arm that is planted at the end of it.
 */
export type WallVec = readonly [out: number, up: number, along: number];

/** Which way a part of the trunk stands, and which way it faces. */
export interface TrunkLine { readonly up: WallVec; readonly face: WallVec }

export type HandPlace =
  /** The palm flat on the wall, fingers up it or this many radians round from there. */
  | { readonly wall: readonly [up: number, along: number]; readonly elbow?: WallVec; readonly fingers?: number }
  /** Free: a direction from the shoulder, and how much of the arm's length. */
  | { readonly way: WallVec; readonly reach?: number; readonly elbow?: WallVec }
  /** Holding the deck's edge on the toe side (1) or the heel side (-1), this far toward the leading end (-1..1). */
  | { readonly rail: readonly [side: 1 | -1, toLead: number]; readonly elbow?: WallVec };

export type FootPlace =
  /** The ball of the foot on the wall. */
  | { readonly wall: readonly [up: number, along: number]; readonly knee?: WallVec; readonly heel?: number; readonly toes?: number }
  /** Free: a direction from the hip joint, and how much of the leg's length; `point` stretches the toes. */
  | { readonly way: WallVec; readonly reach?: number; readonly knee?: WallVec; readonly point?: number }
  /** On the deck, over its own truck. */
  | { readonly deck: true; readonly knee?: WallVec };

export interface LimbPair { readonly hand: HandPlace; readonly foot: FootPlace }

/** The deck: its middle, its line from the leading end to the trailing one, and the way its grip faces. */
export interface DeckPlace { readonly at: WallVec; readonly line: WallVec; readonly top: WallVec }

interface Pose {
  readonly name: string;
  readonly hips: WallVec;
  readonly pelvis: TrunkLine;
  readonly chest: TrunkLine;
  readonly look: WallVec;
  readonly lead: LimbPair;
  readonly trail: LimbPair;
}

/** On the wall. The hips are measured from the face and the feet's line. */
export interface PlantShape extends Pose {
  /** From the face like the hips; `held` = in the hand, off the wall. */
  readonly deck?: DeckPlace & { readonly held?: true };
  /** The leaps it goes into, best first. */
  readonly leaps: readonly string[];
}

/** Off the wall. The hips are measured from the body itself, the deck from the hips. */
export interface LeapShape extends Pose {
  readonly deck?: DeckPlace;
  /** Extra length at the height of it: the leading arm, the trailing arm, the legs, the trunk. */
  readonly stretch?: readonly [leadArm: number, trailArm: number, legs: number, trunk: number];
  /** Radians the whole of him goes over toward the way he flies while he hangs in it. */
  readonly roll?: number;
}

/* ------------------------------------------------------------------ on foot */

export const FOOT_PLANTS: readonly PlantShape[] = [
  {
    // Both soles and a palm: sat into the wall, chest open, looking over the shoulder at the way out.
    name: 'crouch', leaps: ['open', 'tuck'],
    hips: [0.46, 0.44, -0.02],
    pelvis: { up: [0.3, 0.95, 0], face: [-0.62, 0, 0.78] },
    chest: { up: [0.34, 0.94, 0], face: [-0.36, 0.05, 0.93] },
    look: [0.8, 0.36, 0.48],
    lead: { hand: { way: [0.86, -0.3, 0.42], reach: 0.96, elbow: [0.2, 0.5, 0.8] }, foot: { wall: [0.8, 0.34], knee: [0.5, 0.5, 0.9] } },
    trail: { hand: { wall: [1.2, -0.26], elbow: [0.35, -0.9, -0.3] }, foot: { wall: [0.3, -0.28], knee: [0.8, 0.2, -0.8] } },
  },
  {
    // Hung on the wall by both hands, belly to it, back hollow, his seat out behind him.
    name: 'cat', leaps: ['spring', 'tuck'],
    hips: [0.57, 0.42, 0],
    pelvis: { up: [-0.22, 0.97, 0], face: [-0.97, -0.1, 0.22] },
    chest: { up: [-0.1, 1, 0], face: [-0.98, 0.05, 0.14] },
    look: [0.05, 0.75, 0.75],
    lead: { hand: { wall: [1.3, 0.24], elbow: [0.4, -0.8, 0.5] }, foot: { wall: [0.66, 0.24], knee: [0.45, 0.4, 0.85] } },
    trail: { hand: { wall: [1.5, -0.24], elbow: [0.4, -0.8, -0.5] }, foot: { wall: [0.28, -0.2], knee: [0.6, 0.35, -0.75] } },
  },
  {
    // A stride up the wall: one foot high, the other still at the bottom of its push, a hand reaching past the head.
    name: 'stride', leaps: ['split', 'reach'],
    hips: [0.5, 0.94, 0],
    pelvis: { up: [0.1, 1, 0], face: [-0.8, 0, 0.6] },
    chest: { up: [0.02, 1, 0], face: [-0.62, 0.1, 0.78] },
    look: [0.5, 0.8, 0.35],
    lead: { hand: { way: [0.74, -0.56, 0.38], reach: 0.94, elbow: [0.7, 0.4, 0.3] }, foot: { wall: [0.5, 0.14], knee: [0.9, 0.1, 0.4], heel: 0.7 } },
    trail: { hand: { wall: [2.06, -0.16], elbow: [0.6, -0.1, -0.7] }, foot: { wall: [1.18, -0.12], knee: [0.6, 0.75, -0.2] } },
  },
  {
    // Side-on, his back half to the wall and a foot flat behind him, the other knee up, already pointing across.
    name: 'brace', leaps: ['reach', 'split'],
    hips: [0.52, 0.78, 0],
    pelvis: { up: [0.2, 0.98, 0], face: [0.5, 0, 0.87] },
    chest: { up: [0.3, 0.95, 0], face: [0.42, 0, 0.91] },
    look: [0.95, 0.24, 0.3],
    lead: { hand: { way: [0.93, 0.34, 0.12], reach: 1, elbow: [0, -0.8, 0.4] }, foot: { way: [0.86, -0.36, 0.16], reach: 0.62, knee: [0.6, 0.8, 0.2], point: 0.5 } },
    trail: { hand: { wall: [0.98, 0.16], fingers: 2.9, elbow: [0.1, 0.3, -0.9] }, foot: { wall: [0.42, 0], knee: [0.75, 0.1, 0.7], heel: 0.1, toes: 2.6 } },
  },
  {
    // A swimmer's turn: both feet high, the trunk laid out from the wall, arms already gone ahead.
    name: 'turn', leaps: ['reach', 'spring'],
    hips: [0.6, 0.74, 0],
    pelvis: { up: [0.84, 0.54, 0], face: [-0.2, 0.1, 0.97] },
    chest: { up: [0.94, 0.34, 0], face: [0.05, -0.1, 0.99] },
    look: [0.86, 0.3, 0.42],
    lead: { hand: { way: [0.96, 0.26, 0.05], reach: 1, elbow: [0, 0.5, 0.8] }, foot: { wall: [1.02, 0.16], knee: [0.45, 0.85, 0.35] } },
    trail: { hand: { way: [0.88, -0.36, 0.3], reach: 0.94, elbow: [0, -0.8, 0.5] }, foot: { wall: [0.58, -0.12], knee: [0.7, -0.35, 0.6] } },
  },
];

export const FOOT_LEAPS: readonly LeapShape[] = [
  {
    // One open diagonal from the high hand to the long back leg.
    name: 'open', stretch: [1.08, 1.05, 1.05, 1.03],
    hips: [0, 1.0, 0],
    pelvis: { up: [0.26, 0.97, 0], face: [0.38, 0, 0.92] },
    chest: { up: [0.02, 1, 0], face: [0.4, 0.16, 0.9] },
    look: [0.72, 0.5, 0.46],
    lead: { hand: { way: [0.56, 0.8, 0.2], reach: 1, elbow: [0.4, -0.3, 0.6] }, foot: { way: [0.62, -0.74, 0.2], reach: 0.66, knee: [0.85, 0.5, 0.2], point: 0.6 } },
    trail: { hand: { way: [-0.86, -0.36, 0.3], reach: 1, elbow: [-0.3, -0.4, 0.8] }, foot: { way: [-0.66, -0.75, 0], reach: 0.99, knee: [0.4, -0.2, 0.9], point: 1.1 } },
  },
  {
    // Knees to the chest, hands to the shins: a ball that goes over as it crosses.
    name: 'tuck', roll: 0.5, stretch: [0.97, 0.97, 0.97, 0.96],
    hips: [0, 1.0, 0],
    pelvis: { up: [-0.1, 0.99, 0], face: [0.6, 0.05, 0.8] },
    chest: { up: [0.6, 0.8, 0], face: [0.6, -0.3, 0.74] },
    look: [0.86, 0.1, 0.5],
    lead: { hand: { way: [0.34, -0.9, 0.3], reach: 0.72, elbow: [0.6, 0.1, 0.8] }, foot: { way: [0.72, -0.5, 0.12], reach: 0.5, knee: [0.5, 0.86, 0.1], point: 0.5 } },
    trail: { hand: { way: [0.2, -0.92, 0.4], reach: 0.74, elbow: [-0.5, 0.1, 0.8] }, foot: { way: [0.6, -0.66, 0.1], reach: 0.5, knee: [0.5, 0.86, 0.1], point: 0.5 } },
  },
  {
    // Thrown the whole length of himself at the far wall, one hand out in front.
    name: 'reach', stretch: [1.14, 1.04, 1.08, 1.05],
    hips: [0.02, 1.04, 0],
    pelvis: { up: [0.76, 0.65, 0], face: [0.1, -0.24, 0.96] },
    chest: { up: [0.8, 0.6, 0], face: [0.18, -0.2, 0.96] },
    look: [0.9, 0.36, 0.26],
    lead: { hand: { way: [0.9, 0.43, 0], reach: 1.02, elbow: [0, -0.7, 0.5] }, foot: { way: [-0.72, -0.68, 0.08], reach: 0.92, knee: [0.4, -0.7, 0.5], point: 1.2 } },
    trail: { hand: { way: [-0.72, -0.62, 0.3], reach: 0.98, elbow: [-0.1, 0.5, 0.8] }, foot: { way: [-0.85, -0.5, -0.04], reach: 1, knee: [0.3, -0.8, 0.5], point: 1.25 } },
  },
  {
    // Straight up off the wall, as long as he goes, both hands over his head.
    name: 'spring', stretch: [1.08, 1.08, 1.07, 1.06],
    hips: [-0.02, 1.1, 0],
    pelvis: { up: [0.1, 1, 0], face: [0.2, 0, 0.98] },
    chest: { up: [-0.08, 1, 0], face: [0.24, 0.1, 0.96] },
    look: [0.5, 0.78, 0.4],
    lead: { hand: { way: [0.3, 0.95, 0.1], reach: 1, elbow: [0.8, 0, 0.4] }, foot: { way: [-0.1, -0.99, 0.08], reach: 1, knee: [0.7, 0, 0.7], point: 1.2 } },
    trail: { hand: { way: [-0.26, 0.96, 0.1], reach: 0.98, elbow: [-0.8, 0, 0.4] }, foot: { way: [-0.32, -0.95, -0.04], reach: 0.94, knee: [0.6, -0.2, 0.7], point: 1.2 } },
  },
  {
    // A hurdler's split across the gap, arms against the legs.
    name: 'split', stretch: [1.04, 1.06, 1.06, 1.02],
    hips: [0, 1.04, 0],
    pelvis: { up: [0.16, 0.98, 0], face: [0.62, 0, 0.78] },
    chest: { up: [0.3, 0.95, 0], face: [0.3, 0.05, 0.95] },
    look: [0.86, 0.36, 0.36],
    lead: { hand: { way: [-0.5, 0.74, 0.44], reach: 0.95, elbow: [-0.6, 0.1, 0.7] }, foot: { way: [0.94, -0.3, 0.1], reach: 0.98, knee: [0.2, 0.9, 0.3], point: 0.7 } },
    trail: { hand: { way: [0.9, 0.1, 0.42], reach: 0.92, elbow: [0.3, -0.7, 0.6] }, foot: { way: [-0.9, -0.42, 0], reach: 0.98, knee: [0.2, -0.8, 0.5], point: 1.2 } },
  },
];

/* -------------------------------------------------------------- on the board */

// The deck stands up the wall on its wheels, one end over the other, and he is
// side-on to it: `lead` is the lower end's foot, the first off toward the next
// wall. It arrives there with its other end up, so a chain rocks nose, tail,
// nose like a pendulum and never has to turn round between two walls.
const FLAT_ON: DeckPlace = { at: [0, 0.74, 0], line: [0, 1, 0], top: [1, 0, 0] };

export const BOARD_PLANTS: readonly PlantShape[] = [
  {
    // Slapped flat, the top hand on the wall over it.
    name: 'slap', leaps: ['ollie', 'stretch'],
    deck: { ...FLAT_ON, at: [0, 0.76, 0] },
    hips: [0.62, 0.66, -0.16],
    pelvis: { up: [0.6, 0.8, 0.06], face: [-0.1, 0, 0.99] },
    chest: { up: [0.22, 0.97, 0.08], face: [-0.2, 0, 0.98] },
    look: [0.72, 0.5, 0.48],
    lead: { hand: { way: [0.88, -0.34, 0.34], reach: 0.98, elbow: [0.3, 0.4, 0.8] }, foot: { deck: true, knee: [0.7, -0.3, 0.9] } },
    trail: { hand: { wall: [1.66, 0.04], elbow: [0.5, -0.8, 0.3] }, foot: { deck: true, knee: [0.6, 0.6, 0.8] } },
  },
  {
    // Stamped on and stood straight out from the wall on it, both arms thrown up.
    name: 'stomp', leaps: ['stretch', 'boned'],
    deck: { ...FLAT_ON, at: [0, 0.7, 0] },
    hips: [0.9, 0.72, -0.1],
    pelvis: { up: [0.92, 0.4, 0.04], face: [0, 0, 1] },
    chest: { up: [0.72, 0.69, 0.04], face: [0, 0.05, 1] },
    look: [0.72, 0.6, 0.36],
    lead: { hand: { way: [0.97, 0.06, 0.24], reach: 1, elbow: [0, -0.8, 0.4] }, foot: { deck: true, knee: [0.6, -0.6, 0.8] } },
    trail: { hand: { way: [-0.06, 0.98, 0.2], reach: 1, elbow: [-0.3, 0, 0.8] }, foot: { deck: true, knee: [0.6, 0.6, 0.8] } },
  },
  {
    // A foot off and onto the wall, the deck caught up in the hand under the other knee.
    name: 'fastplant', leaps: ['ollie', 'boned'],
    deck: { at: [0.98, 0.83, 0.02], line: [-0.98, -0.18, 0], top: [-0.18, 0.98, 0], held: true },
    hips: [0.62, 1.24, -0.12],
    pelvis: { up: [0.46, 0.89, 0], face: [0.1, 0, 0.99] },
    chest: { up: [0.7, 0.7, 0.14], face: [0.16, -0.16, 0.97] },
    look: [0.88, 0.26, 0.4],
    lead: { hand: { rail: [1, 0.05], elbow: [0.6, 0, 0.8] }, foot: { deck: true, knee: [0.7, 0.7, 0.4] } },
    trail: { hand: { way: [-0.02, 0.97, 0.24], reach: 1, elbow: [-0.4, 0, 0.8] }, foot: { wall: [0.76, -0.02], knee: [0.5, 0.1, 0.9], heel: 0.3, toes: 0.9 } },
  },
  {
    // Folded down over the deck with a hand round its edge, the other flung out for the way across.
    name: 'grab', leaps: ['indy', 'method'],
    deck: { ...FLAT_ON, at: [0, 0.66, 0] },
    hips: [0.52, 0.5, -0.2],
    pelvis: { up: [0.7, 0.68, 0.2], face: [-0.1, 0, 0.99] },
    chest: { up: [0.5, 0.74, 0.44], face: [-0.3, -0.3, 0.9] },
    look: [0.88, 0.36, 0.3],
    lead: { hand: { way: [0.94, 0.3, 0.12], reach: 1, elbow: [0, -0.7, 0.6] }, foot: { deck: true, knee: [0.7, -0.5, 0.8] } },
    trail: { hand: { rail: [1, -0.26], elbow: [0.4, 0.3, 0.8] }, foot: { deck: true, knee: [0.6, 0.6, 0.7] } },
  },
  {
    // Only the end of the deck and its wheels touch: jammed in, the rest stood off the wall and him up over it.
    name: 'jam', leaps: ['boned', 'method'],
    deck: { at: [0.25, 0.5, 0], line: [-0.8, 0.6, 0], top: [0.6, 0.8, 0] },
    hips: [0.72, 1.12, -0.12],
    pelvis: { up: [0.4, 0.92, 0.04], face: [0.1, 0, 0.99] },
    chest: { up: [0.24, 0.97, 0.06], face: [0.1, 0.05, 0.99] },
    look: [0.8, 0.46, 0.4],
    lead: { hand: { way: [0.86, 0.48, 0.18], reach: 1, elbow: [0.2, -0.6, 0.6] }, foot: { deck: true, knee: [0.8, 0, 0.7] } },
    trail: { hand: { way: [-0.4, 0.88, 0.26], reach: 0.96, elbow: [-0.6, -0.2, 0.6] }, foot: { deck: true, knee: [0.3, 0.5, 0.8] } },
  },
];

export const BOARD_LEAPS: readonly LeapShape[] = [
  {
    // Knees to the chest over a level deck, arms straight out either side.
    name: 'ollie',
    hips: [0, 1.06, -0.1],
    pelvis: { up: [0.16, 0.99, 0], face: [0.26, -0.1, 0.96] },
    chest: { up: [0.34, 0.93, 0.1], face: [0.34, -0.14, 0.92] },
    look: [0.86, 0.3, 0.42],
    deck: { at: [0.04, -0.64, 0.12], line: [-0.98, -0.18, 0], top: [-0.18, 0.98, 0] },
    lead: { hand: { way: [0.94, 0.12, 0.32], reach: 0.98, elbow: [0.1, -0.7, 0.6] }, foot: { deck: true, knee: [0.6, 0.7, 0.6] } },
    trail: { hand: { way: [-0.94, 0.16, 0.3], reach: 0.98, elbow: [-0.3, -0.6, 0.6] }, foot: { deck: true, knee: [-0.3, 0.8, 0.6] } },
  },
  {
    // Folded over the way he flies, a hand round the toe edge, the deck's wheels to the lens, the other arm straight up.
    name: 'indy',
    hips: [-0.04, 1.0, -0.12],
    pelvis: { up: [0.42, 0.9, 0.1], face: [0.3, -0.2, 0.93] },
    chest: { up: [0.7, 0.66, 0.28], face: [0.3, -0.4, 0.87] },
    look: [0.92, -0.02, 0.38],
    deck: { at: [0.12, -0.6, 0.2], line: [-0.9, -0.42, 0], top: [-0.34, 0.78, -0.5] },
    lead: { hand: { way: [0.24, 0.96, 0.14], reach: 1, elbow: [-0.3, 0, 0.8] }, foot: { deck: true, knee: [0.7, 0.7, 0.3] } },
    trail: { hand: { rail: [1, -0.05], elbow: [-0.3, 0.4, 0.8] }, foot: { deck: true, knee: [-0.3, 0.8, 0.4] } },
  },
  {
    // Legs let right down, arms up: as tall as he and the deck go.
    name: 'stretch', stretch: [1.1, 1.1, 1.08, 1.06],
    hips: [0, 1.26, -0.06],
    pelvis: { up: [0.06, 1, 0], face: [0.2, 0, 0.98] },
    chest: { up: [-0.14, 0.99, 0], face: [0.24, 0.12, 0.96] },
    look: [0.7, 0.56, 0.44],
    deck: { at: [-0.24, -1.0, 0.06], line: [-0.82, 0.57, 0], top: [0.57, 0.82, 0] },
    lead: { hand: { way: [0.5, 0.86, 0.1], reach: 1, elbow: [0.5, -0.4, 0.6] }, foot: { deck: true, knee: [0.6, 0, 0.8] } },
    trail: { hand: { way: [-0.56, 0.82, 0.12], reach: 1, elbow: [-0.5, -0.4, 0.6] }, foot: { deck: true, knee: [0.2, 0, 0.9] } },
  },
  {
    // Laid back with the leading leg poked straight, the deck shoved out in front of him.
    name: 'boned', stretch: [1.04, 1.08, 1.05, 1.02],
    hips: [-0.1, 1.1, -0.1],
    pelvis: { up: [-0.38, 0.92, 0], face: [0.4, 0, 0.91] },
    chest: { up: [-0.3, 0.95, 0.04], face: [0.5, 0, 0.86] },
    look: [0.96, 0.02, 0.3],
    deck: { at: [0.46, -0.56, 0.08], line: [-0.76, 0.65, 0], top: [0.65, 0.76, 0] },
    lead: { hand: { way: [0.8, 0.56, 0.2], reach: 0.98, elbow: [0.4, -0.5, 0.6] }, foot: { deck: true, knee: [0.3, 0.7, 0.7] } },
    trail: { hand: { way: [-0.98, -0.14, 0.2], reach: 1, elbow: [-0.3, -0.6, 0.6] }, foot: { deck: true, knee: [0.3, 0.8, 0.6] } },
  },
  {
    // Kneeling on air: heels kicked up behind him, the deck's grip to the lens, a hand back on its heel edge.
    name: 'method', stretch: [1.08, 1, 1, 1.04],
    hips: [0.04, 1.02, 0.1],
    pelvis: { up: [0.3, 0.92, 0.26], face: [0.3, -0.28, 0.91] },
    chest: { up: [0.3, 0.95, -0.1], face: [0.3, 0.2, 0.93] },
    look: [0.9, 0.36, 0.28],
    deck: { at: [-0.14, -0.4, -0.3], line: [-0.94, -0.34, 0], top: [-0.18, 0.5, 0.85] },
    lead: { hand: { way: [0.66, 0.74, 0.12], reach: 1.02, elbow: [0.3, -0.6, 0.6] }, foot: { deck: true, knee: [0.5, -0.8, 0.5] } },
    trail: { hand: { rail: [-1, 0.0], elbow: [-0.7, 0.3, -0.4] }, foot: { deck: true, knee: [-0.1, -0.8, 0.6] } },
  },
];

/* ---------------------------------------------------------------- the choice */

/** What is happening as he comes to a wall, or leaves one: all the choice is made from. */
export interface PlantScene {
  readonly board: boolean;
  /** Which plant of the chain it is, from 1. */
  readonly chain: number;
  /** Is his anatomical left side the one that leads off it? */
  readonly leftLeads: boolean;
  /** Metres a second he comes in with, over the ground. */
  readonly speed: number;
  /** 0 = square to the wall, 1 = along it. */
  readonly slant: number;
  /** Metres a second up (or down) as he meets it. */
  readonly rise: number;
}

/** The first plant of a chain is chosen by how he arrives, unless he has just made that one. */
function firstPlant(at: PlantScene): string {
  if (at.board) return at.rise < -7 ? 'stomp' : at.slant > .62 ? 'grab' : at.speed > 15 ? 'fastplant' : 'slap';
  return at.rise < -9 ? 'cat' : at.slant > .62 ? 'stride' : 'crouch';
}

/** What suits the moment, over and above not having been seen for a while. */
function suits(name: string, at: PlantScene): number {
  switch (name) {
    // falling onto the wall he hangs from it, or is stamped into it; still rising he strides up it
    case 'cat': return at.rise < -2 ? 1.4 : 0;
    case 'stride': return at.rise > 1.5 || at.slant > .5 ? 1.4 : .2;
    case 'brace': return at.leftLeads ? .5 : .1;
    case 'turn': return at.speed > 9 && at.slant < .35 ? .7 : 0;
    case 'crouch': return .3;
    case 'stomp': return at.rise < -2 ? 1.4 : .3;
    case 'fastplant': return at.rise > 1.5 || at.speed > 15 ? 1.4 : .2;
    case 'grab': return at.slant > .5 ? 1.2 : .4;
    case 'jam': return at.leftLeads ? .5 : .1;
    default: return 0;
  }
}

/** Plants (or flights) since it was last drawn: the longer, the better. The last one is out. */
function rest(name: string, seen: readonly string[]): number {
  for (let back = 1; back <= seen.length; back++) if (seen[seen.length - back] === name) return back === 1 ? -Infinity : back;
  return seen.length + 6;
}

function pick<T extends { readonly name: string }>(from: readonly T[], seen: readonly string[], bonus: (card: T) => number): T {
  let best = from[0], most = -Infinity;
  for (const card of from) {
    const worth = rest(card.name, seen) + bonus(card);
    if (worth > most) { most = worth; best = card; }
  }
  return best;
}

/**
 * The shape for the next wall: never the one before it, the longest unseen
 * first, and among those what suits how he arrives. The same climb always
 * gives the same shapes, so a replay draws what its take drew.
 */
export function choosePlant(at: PlantScene, seen: readonly string[]): PlantShape {
  const cards = at.board ? BOARD_PLANTS : FOOT_PLANTS;
  const first = at.chain <= 1 ? firstPlant(at) : null, fresh = !seen.length;
  return pick(cards, seen, card => suits(card.name, at) + (card.name === first ? fresh ? 9 : 3 : 0));
}

/** The leap off it: one this plant goes into, unless that is the one he has just made. */
export function chooseLeap(plant: PlantShape, at: PlantScene, seen: readonly string[]): LeapShape {
  const cards = at.board ? BOARD_LEAPS : FOOT_LEAPS;
  return pick(cards, seen, card => {
    const place = plant.leaps.indexOf(card.name);
    return place < 0 ? 0 : 4.5 - 2 * place;
  });
}
