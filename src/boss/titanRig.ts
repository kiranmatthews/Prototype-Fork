import * as THREE from 'three';
import type { LukePose } from './lukeActing';
import { pulse, stroke } from './lukeRecoil';
import { SCATTER_DELAYS, THROW_DELAYS } from './titanBrood';
import { LukeBeacon } from './lukeBeacon';
import { LukeSlap } from './lukeSlap';
import { MonkeyLuke } from './monkeyLuke';
import { solveTwoBoneIk } from '../animation/ik';
import { characterElasticityAmplitudes } from '../animation/elasticity';
import { RIG_SCHEMA, RIG_SCHEMA_VERSION, type RigDefinition, type RigJointDefinition } from '../animation/types';

// THE TITAN RIG: Monkey Luke's skeleton, animation controllers and hit volumes.
//
// Every joint is a THREE.Bone with a conventional name (pelvis, spine_01..03, neck_01, head, jaw,
// clavicle_l, upperarm_l, lowerarm_l, hand_l, index_metacarpal_l, index_01_l..03_l, thumb_01_l..03_l
// and the _r mirror), its +Y running down the segment to its child and its +Z to the front of the
// body (the back of the hand on the hand and fingers). The rest pose is a relaxed A-pose with flat,
// open hands: the bind pose an artist models a skin around. `skeleton` binds a SkinnedMesh as it is
// (`mesh.bind(rig.skeleton)`) and `definition` describes the same joints to the animation system.
//
// Squash and stretch never scale a bone. A segment's length is a control (1 = rest): its children are
// moved down its +Y and only its own skin is scaled, thinner as it lengthens (volume kept). The
// amplitudes are the shared character elasticity profiles (src/animation/elasticity.ts).
//
// Animation is layered each update: body lean and breath, look-at, segment lengths, two-bone arm IK to
// a sprung wrist target with an aimed hand, then every finger's three joints, each with its own spring
// so a hand closes and opens as a ripple instead of a snap. Controls are given in the rig's PARENT
// space (the stage the boss stands in); the colliders come back in that space too.

export type Side = 'l' | 'r';
export const SIDES: readonly Side[] = ['l', 'r'];
export const DIGITS = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const;
export type Digit = typeof DIGITS[number];

/** A hand's finger pose. Each digit has three curls (knuckle, middle, tip), 0 = straight, 1 = closed;
 * negative bends back. `spread` fans the fingers, `thumb` brings the thumb across the palm, `cup`
 * folds the palm itself. */
export interface HandShape {
  curl: Record<Digit, [number, number, number]>;
  spread: number;
  thumb: number;
  cup: number;
}

const shape = (base: number, mid: number, tip: number, spread: number, thumb: number, cup: number,
  overrides: Partial<Record<Digit, [number, number, number]>> = {}): HandShape => ({
  curl: {
    thumb: overrides.thumb ?? [base * .6, mid * .8, tip * .8],
    index: overrides.index ?? [base, mid, tip],
    middle: overrides.middle ?? [base, mid, tip],
    ring: overrides.ring ?? [base * 1.06, mid * 1.04, tip],
    pinky: overrides.pinky ?? [base * 1.12, mid * 1.08, tip],
  },
  spread, thumb, cup,
});

/** The pose library for the hands. Blend between them with `blendHandShape`. */
export const HAND_SHAPES = {
  relaxed: shape(.14, .22, .16, .28, .25, .12),
  open: shape(-.04, 0, 0, .95, -.15, -.08),
  /** Palm flat on a surface at impact: fingers splayed and pressed back. */
  slam: shape(-.16, -.06, .02, 1, -.2, -.2),
  fist: shape(1, 1, .85, 0, .95, .55, { thumb: [.55, .75, .55] }),
  wipe: shape(1.029,.974,1.11,.051,.871,.794,{
    thumb: [.682,.863,.604], index: [.933,1.086,1.14], middle: [1.03,1.049,1.091],
    ring: [1.098,1.017,1.017], pinky: [1.152,1.01,.975],
  }),
  claw: shape(.12, .78, .9, .85, .45, .3),
  /** Closed round a beam or a lip: the fingers wrap, the thumb comes round the other side. */
  grip: shape(.58, .72, .6, .12, .8, .38),
  /** Bearing an edge from beneath: the palm cups it, the fingers lie loosely along it, the thumb stands up. */
  cradle: shape(.18, .16, .12, .05, .35, .25),
  point: shape(1, 1, .85, .05, .7, .45, { index: [0, .02, .02], thumb: [.45, .6, .4] }),
  /** The middle finger cocked behind the thumb, ready to flick. */
  flickLoad: shape(.4, .5, .4, .3, .85, .3, { middle: [.85, 1, .9], thumb: [.5, .7, .55] }),
  flick: shape(-.05, -.05, 0, .5, .3, 0, { middle: [-.2, -.1, 0] }),
  beckon: shape(.2, .3, .2, .4, .3, .15, { index: [.1, .8, .7] }),
} satisfies Record<string, HandShape>;
export type HandShapeName = keyof typeof HAND_SHAPES;

export function createHandShape(from: HandShape = HAND_SHAPES.relaxed): HandShape {
  return copyHandShape({ curl: { thumb: [0, 0, 0], index: [0, 0, 0], middle: [0, 0, 0], ring: [0, 0, 0], pinky: [0, 0, 0] },
    spread: 0, thumb: 0, cup: 0 }, from);
}

export function copyHandShape(out: HandShape, from: HandShape): HandShape {
  for (const digit of DIGITS) for (let i = 0; i < 3; i++) out.curl[digit][i] = from.curl[digit][i];
  out.spread = from.spread; out.thumb = from.thumb; out.cup = from.cup;
  return out;
}

export function blendHandShape(out: HandShape, a: HandShape, b: HandShape, t: number): HandShape {
  for (const digit of DIGITS)
    for (let i = 0; i < 3; i++) out.curl[digit][i] = a.curl[digit][i] + (b.curl[digit][i] - a.curl[digit][i]) * t;
  out.spread = a.spread + (b.spread - a.spread) * t;
  out.thumb = a.thumb + (b.thumb - a.thumb) * t;
  out.cup = a.cup + (b.cup - a.cup) * t;
  return out;
}

/** The flicking hand closed, the middle finger cocked behind the thumb; and the flick, that finger alone flung straight.
 * (Its other fingers loose and then flung straight with it, as they were, they hung out under the stage over the pipe
 * and stood out over the decks either side of the mark.) */
export const FLICK_LOAD = (() => {
  const shape = createHandShape(HAND_SHAPES.fist);
  shape.curl.middle = [.85, 1, .9]; shape.curl.thumb = [.5, .7, .55]; shape.thumb = .85;
  return shape;
})();
export const FLICK_SNAP = (() => {
  const shape = createHandShape(HAND_SHAPES.fist);
  shape.curl.middle = [-.2, -.1, 0]; shape.curl.thumb = [.45, .6, .4]; shape.thumb = .7;
  return shape;
})();

/** What the encounter commands one hand to do, in the rig's parent space. */
export interface HandControl {
  /** Where the wrist should be. */
  target: THREE.Vector3;
  /** Which way the fingers point (the hand's +Y). */
  aim: THREE.Vector3;
  /** Which way the back of the hand faces (the hand's +Z); the palm faces the other way. */
  dorsal: THREE.Vector3;
  /** Where the elbow bends toward. */
  pole: THREE.Vector3;
  /** 0 hangs the arm in its rest swing, 1 drives the wrist to `target`. */
  weight: number;
  /** The finger pose. */
  shape: HandShape;
  /** Follow-through of the wrist toward `target`: spring frequency (Hz) and damping ratio.
   * Heavy and loose (2 Hz, .5) for a looming reach; a snap (12 Hz, .8) for a strike. */
  follow: number;
  damping: number;
  /** How quickly the fingers take up `shape` (Hz). */
  fingerFollow: number;
  /** The wrist is ON `target` this step, with no spring: a blow that must land where the fight says it
   * lands, a grip that holds the stage. The speed it moved still stretches the arm, and the spring
   * takes over from that speed when the pin is let go. */
  pin: boolean;
}

export interface BodyControl {
  /** Offset of the whole body from where it was built (rise out of the pit, sink, lunge). */
  offset: THREE.Vector3;
  /** Forward pitch, sideways roll and twist of the trunk, radians, spread down the spine. */
  lean: THREE.Vector3;
  /** Where the head looks, or null to look ahead. */
  look: THREE.Vector3 | null;
  lookWeight: number;
  /** 0 shut .. 1 wide open. */
  jaw: number;
  /** Breathing amplitude (1 = a slow giant's breath). */
  breath: number;
  /** Spring frequency of the trunk's follow (Hz). */
  follow: number;
}

export interface Capsule { a: THREE.Vector3; b: THREE.Vector3; r: number; }

/** A hand's collision volumes, in the rig's parent space. */
export interface HandColliders {
  wrist: THREE.Vector3;
  /** Centre of the palm, its normal out of the palm side, and the back-of-hand centre. */
  palm: THREE.Vector3;
  palmNormal: THREE.Vector3;
  back: THREE.Vector3;
  /** The palm slab as an oriented box: centre, unit axes (across, along, dorsal) and half sizes. */
  box: { center: THREE.Vector3; x: THREE.Vector3; y: THREE.Vector3; z: THREE.Vector3; half: THREE.Vector3 };
  /** Fifteen phalanges, thumb first, knuckle to tip. */
  fingers: Capsule[];
  fingertips: THREE.Vector3[];
  forearm: Capsule;
  upperarm: Capsule;
  /** Speed of the wrist this step (parent space, m/s). */
  velocity: THREE.Vector3;
}

export interface TitanColliders {
  hands: Record<Side, HandColliders>;
  head: { center: THREE.Vector3; radius: number };
  eyes: [THREE.Vector3, THREE.Vector3];
  /** Between his upper lip and his lower teeth: where anything he spits leaves from. */
  mouth: THREE.Vector3;
  chest: { center: THREE.Vector3; radius: number };
}

// ---------------------------------------------------------------------------------------------
// The skeleton, built once from a joint table in model space (the boss faces +Z, +X is his left).

type V3 = [number, number, number];
type SegmentKind = 'trunk' | 'limb' | 'palm' | 'finger' | 'none';

interface JointSpec {
  id: string;
  parent: string | null;
  head: V3;
  tail: V3;
  /** Direction the joint's +Z is turned toward (orthogonalised against its +Y). */
  front: V3;
  kind: SegmentKind;
  /** Greybox half sizes across (+X) and through (+Z) at the joint end, and the taper to the far end. */
  half?: [number, number];
  taper?: number;
  role?: string;
  /** Show a cap sphere of this radius at the joint. */
  cap?: number;
  /** Draw only this fraction of the segment's length (the heel of a palm whose metacarpals draw the rest). */
  draw?: number;
  /** Segment length can be animated (translate-children stretch). */
  stretch?: boolean;
  tags?: string[];
}

const add = (a: V3, b: V3, s = 1): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const norm = (v: V3): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const mirror = (v: V3): V3 => [-v[0], v[1], v[2]];

// The hands are the character: half again the size an ape's would be on these arms, with long,
// slender, three-jointed fingers that read from across the arena.
const FINGER_LENGTHS: Record<Digit, [number, number, number]> = {
  thumb: [1.35, 1.1, .9], index: [1.62, 1.12, .9], middle: [1.85, 1.26, 1.0], ring: [1.7, 1.18, .94], pinky: [1.3, .92, .78],
};
const FINGER_HALF: Record<Digit, number> = { thumb: .36, index: .3, middle: .32, ring: .3, pinky: .26 };
/** Knuckle of each finger in the hand's frame: (toward the thumb, along the hand, toward the back). */
const KNUCKLES: Record<Exclude<Digit, 'thumb'>, { base: V3; knuckle: V3; splay: number }> = {
  index: { base: [.84, .3, 0], knuckle: [1.22, 2.95, .05], splay: .1 },
  middle: { base: [.3, .3, 0], knuckle: [.42, 3.12, .08], splay: .015 },
  ring: { base: [-.27, .3, 0], knuckle: [-.4, 3.0, .05], splay: -.08 },
  pinky: { base: [-.74, .3, 0], knuckle: [-1.14, 2.66, 0], splay: -.2 },
};
const PALM_LENGTH = 3.05;

/** Hand frame helper: (thumbward, along, dorsal) → model space, from the wrist frame. */
interface HandFrame { origin: V3; x: V3; y: V3; z: V3; thumbSign: number; }
const inHand = (f: HandFrame, p: V3): V3 => [
  f.origin[0] + f.x[0] * p[0] * f.thumbSign + f.y[0] * p[1] + f.z[0] * p[2],
  f.origin[1] + f.x[1] * p[0] * f.thumbSign + f.y[1] * p[1] + f.z[1] * p[2],
  f.origin[2] + f.x[2] * p[0] * f.thumbSign + f.y[2] * p[1] + f.z[2] * p[2],
];
const dirInHand = (f: HandFrame, d: V3): V3 => norm([
  f.x[0] * d[0] * f.thumbSign + f.y[0] * d[1] + f.z[0] * d[2],
  f.x[1] * d[0] * f.thumbSign + f.y[1] * d[1] + f.z[1] * d[2],
  f.x[2] * d[0] * f.thumbSign + f.y[2] * d[1] + f.z[2] * d[2],
]);

function frameOf(head: V3, tail: V3, front: V3): { x: V3; y: V3; z: V3 } {
  const y = norm([tail[0] - head[0], tail[1] - head[1], tail[2] - head[2]]);
  const d = front[0] * y[0] + front[1] * y[1] + front[2] * y[2];
  let z: V3 = [front[0] - y[0] * d, front[1] - y[1] * d, front[2] - y[2] * d];
  if (Math.hypot(...z) < 1e-4) z = Math.abs(y[1]) < .9 ? [0, 1, 0] : [0, 0, 1];
  z = norm(z);
  const x: V3 = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]];
  return { x, y, z };
}

/** The joint table at size 1: about 12 m from the waist to the crown, arms 13 m from the shoulder. */
function titanJoints(): JointSpec[] {
  const J: JointSpec[] = [];
  const fwd: V3 = [0, 0, 1], up: V3 = [0, 1, 0];
  const trunk = (id: string, parent: string | null, head: V3, tail: V3, half: [number, number], taper: number,
    role?: string, cap?: number): void => {
    J.push({ id, parent, head, tail, front: fwd, kind: 'trunk', half, taper, role, cap, stretch: true, tags: ['trunk'] });
  };
  J.push({ id: 'root', parent: null, head: [0, 0, 0], tail: [0, 1, 0], front: fwd, kind: 'none', role: 'root' });
  trunk('pelvis', 'root', [0, 0, 0], [0, 1.6, .05], [1.9, 1.55], 1.04, 'hips');
  trunk('spine_01', 'pelvis', [0, 1.6, .05], [0, 3.3, .25], [2.2, 1.7], 1.08, 'spine');
  trunk('spine_02', 'spine_01', [0, 3.3, .25], [0, 5.0, .35], [2.95, 2.1], 1.1, 'spine');
  trunk('spine_03', 'spine_02', [0, 5.0, .35], [0, 7.25, .15], [3.95, 2.45], 1.0, 'chest');
  trunk('neck_01', 'spine_03', [0, 7.1, .55], [0, 8.4, 1.15], [1.35, 1.35], 1.0, 'neck');
  J.push({ id: 'head', parent: 'neck_01', head: [0, 8.4, 1.15], tail: [0, 11.7, 1.3], front: fwd, kind: 'none',
    role: 'head', stretch: true, tags: ['head'] });
  J.push({ id: 'jaw', parent: 'head', head: [0, 9.05, .95], tail: [0, 8.35, 3.35], front: up, kind: 'none', tags: ['head'] });
  for (const s of [1, -1] as const) {
    const sx = s > 0 ? 'l' : 'r';
    const m = (v: V3): V3 => (s > 0 ? v : mirror(v));
    const eye = m([1.05, 10.5, 4.05]);
    J.push({ id: `eye_${sx}`, parent: 'head', head: eye, tail: add(eye, [0, 0, 1]), front: up, kind: 'none', tags: ['eye'] });
    const shoulder = m([3.75, 7.15, .3]);
    J.push({ id: `clavicle_${sx}`, parent: 'spine_03', head: m([.75, 6.75, .7]), tail: shoulder, front: fwd,
      kind: 'limb', half: [1.1, 1.3], taper: 1.05, role: s > 0 ? 'clavicleLeft' : 'clavicleRight', stretch: true, tags: ['arm'] });
    const elbow = add(shoulder, norm(m([.62, -.7, .36])), 5.4);
    J.push({ id: `upperarm_${sx}`, parent: `clavicle_${sx}`, head: shoulder, tail: elbow, front: fwd, kind: 'limb',
      half: [1.08, 1.08], taper: .8, cap: 1.2, role: s > 0 ? 'upperArmLeft' : 'upperArmRight', stretch: true, tags: ['arm'] });
    const wrist = add(elbow, norm(m([.4, -.52, .75])), 5.2);
    J.push({ id: `lowerarm_${sx}`, parent: `upperarm_${sx}`, head: elbow, tail: wrist, front: fwd, kind: 'limb',
      half: [.98, .92], taper: .72, cap: .98, role: s > 0 ? 'lowerArmLeft' : 'lowerArmRight', stretch: true, tags: ['arm'] });
    // The hand continues the forearm with its back turned up: a flat, open, palm-down bind pose.
    const handDir = norm(m([.4, -.52, .75]));
    const handTail = add(wrist, handDir, PALM_LENGTH);
    const hf = frameOf(wrist, handTail, up);
    const midline: V3 = [-s, 0, 0];
    const thumbSign = Math.sign(hf.x[0] * midline[0] + hf.x[1] * midline[1] + hf.x[2] * midline[2]) || 1;
    const frame: HandFrame = { origin: wrist, x: hf.x, y: hf.y, z: hf.z, thumbSign };
    J.push({ id: `hand_${sx}`, parent: `lowerarm_${sx}`, head: wrist, tail: handTail, front: up, kind: 'palm',
      half: [1.3, .5], taper: 1, cap: .8, draw: .36, role: s > 0 ? 'handLeft' : 'handRight', stretch: true, tags: ['hand'] });
    for (const digit of ['index', 'middle', 'ring', 'pinky'] as const) {
      const k = KNUCKLES[digit];
      const base = inHand(frame, k.base), knuckle = inHand(frame, k.knuckle);
      J.push({ id: `${digit}_metacarpal_${sx}`, parent: `hand_${sx}`, head: base, tail: knuckle, front: hf.z, kind: 'palm',
        half: [digit === 'pinky' ? .3 : .33, .44], taper: 1, stretch: true, tags: ['hand', 'metacarpal', digit] });
      const dir = dirInHand(frame, [Math.sin(k.splay), Math.cos(k.splay), 0]);
      let at = knuckle;
      FINGER_LENGTHS[digit].forEach((length, i) => {
        const tail = add(at, dir, length);
        J.push({ id: `${digit}_0${i + 1}_${sx}`, parent: i === 0 ? `${digit}_metacarpal_${sx}` : `${digit}_0${i}_${sx}`,
          head: at, tail, front: hf.z, kind: 'finger', half: [FINGER_HALF[digit] * Math.pow(.86, i), FINGER_HALF[digit] * .92 * Math.pow(.86, i)],
          taper: .86, cap: FINGER_HALF[digit] * Math.pow(.86, i) * 1.08, stretch: true, tags: ['finger', digit, `phalanx-${i + 1}`] });
        at = tail;
      });
    }
    // The thumb leaves the heel of the palm toward the midline and under the palm.
    const thumbBase = inHand(frame, [1.1, .55, -.22]);
    const thumbDir = dirInHand(frame, [.66, .58, -.48]);
    let at = thumbBase;
    FINGER_LENGTHS.thumb.forEach((length, i) => {
      const tail = add(at, thumbDir, length);
      J.push({ id: `thumb_0${i + 1}_${sx}`, parent: i === 0 ? `hand_${sx}` : `thumb_0${i}_${sx}`, head: at, tail,
        front: hf.z, kind: 'finger', half: [FINGER_HALF.thumb * Math.pow(.88, i), FINGER_HALF.thumb * .95 * Math.pow(.88, i)],
        taper: .88, cap: FINGER_HALF.thumb * Math.pow(.88, i) * 1.08, stretch: true, tags: ['finger', 'thumb', `phalanx-${i + 1}`] });
      at = tail;
    });
  }
  return J;
}

// ---------------------------------------------------------------------------------------------
// Springs.

const TAU = Math.PI * 2;
/** One step of a damped spring toward `target` (semi-implicit, stable at any stiffness). */
function springStep(x: number, v: number, target: number, hz: number, zeta: number, dt: number): [number, number] {
  const w = TAU * hz, k = w * w, c = 2 * zeta * w;
  const nv = (v + dt * k * (target - x)) / (1 + dt * c + dt * dt * k);
  return [x + nv * dt, nv];
}

/** A spring whose speed and change of speed are bounded: a big move ramps up over a few steps. */
function springLimited(x: number, v: number, target: number, hz: number, zeta: number, dt: number, rate: number, accel: number): [number, number] {
  const [, sprung] = springStep(x, v, target, hz, zeta, dt);
  const nv = THREE.MathUtils.clamp(THREE.MathUtils.clamp(sprung, v - accel * dt, v + accel * dt), -rate, rate);
  return [x + nv * dt, nv];
}

interface ElasticSegment {
  bone: THREE.Bone;
  /** Rest length (m). */
  length: number;
  /** Current length scale and its rate. */
  s: number;
  v: number;
  /** Where the length settles this step (1 + driven stretch). */
  goal: number;
  /** Profile channel: 0 torso, 1 upper arm, 2 forearm (hands and fingers use the forearm's). */
  channel: 0 | 1 | 2;
  min: number;
  max: number;
  /** Children, with their rest local positions. */
  children: { bone: THREE.Bone; rest: THREE.Vector3 }[];
  /** The length scale after the last two steps, and the one drawn between them (only the skin reads it). */
  s0: number;
  s1: number;
  shown: number;
}

interface DigitRig {
  digit: Digit;
  bones: [THREE.Bone, THREE.Bone, THREE.Bone];
  metacarpal: THREE.Bone | null;
  /** Spread direction sign: +1 fans this finger toward the thumb side about its +Z. */
  fan: number;
  /** Per joint curl state and rate (spring), knuckle to tip. */
  curl: [number, number, number];
  rate: [number, number, number];
  /** How much this finger lags the others (ripple), 0..1. */
  lag: number;
}

interface HandRig {
  side: Side;
  clavicle: THREE.Bone;
  upper: THREE.Bone;
  lower: THREE.Bone;
  hand: THREE.Bone;
  digits: DigitRig[];
  thumbSign: number;
  /** Sprung wrist in parent space, and its rate. */
  wrist: THREE.Vector3;
  wristRate: THREE.Vector3;
  aim: THREE.Vector3;
  dorsal: THREE.Vector3;
  spread: number; spreadRate: number;
  thumb: number; thumbRate: number;
  cup: number; cupRate: number;
  /** Elastic kick held in the hand after an impact (fingers splay, palm spreads). */
  splay: number; splayRate: number;
  /** The hand's turn from its forearm as last solved, kept on the side of half a turn it was bent to. */
  bend: THREE.Quaternion;
  /** The forearm's roll about its own length (rad): the twist the wrist does not bend. */
  roll: number;
  /** How far (0..1) a pin has taken the wrist over from its spring. */
  pinned: number;
  /** The wrist's own spring, run on under a pin's takeover, and its rate: the takeover blends from it. */
  free: THREE.Vector3;
  freeRate: THREE.Vector3;
  /** How fast the hand turned last step (rad/s): a turn speeds up from it, never starts at full speed. */
  spin: number;
}

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4();
const _p = new THREE.Vector3(), _target = new THREE.Vector3(), _pole = new THREE.Vector3();
const _q4 = new THREE.Quaternion(), _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _ta = new THREE.Vector3(), _td = new THREE.Vector3(), _hm = new THREE.Matrix4();
const _hx = new THREE.Vector3(), _hy = new THREE.Vector3(), _hz = new THREE.Vector3(), _dv = new THREE.Vector3();
const _mouthA = new THREE.Vector3(), _mouthB = new THREE.Vector3();
// Hand poses in seconds relative to the slap. Gain height before turning
// the palm, so the last part is a cut across the cheek, not a slow reach.
// The fingers wrap the rounded muzzle. A flat hand here would leave
// daylight beneath the knuckles and push his thumb through the ear.
const CUPPED_CHEEK = shape(.065,.186,.179,.54,-.194,.068,{
  thumb: [-.039,.107,.18], index: [.03,.174,.21],
  ring: [.105,.186,.218], pinky: [.123,.197,.252],
});
// Bend at the large knuckle first. Pressure travels to the fingertip
// just as the thumb lets go. Allow a small rebound after the snap.
const snap = stroke([-.271,0],[-.119,-.037],[-.066,-.014],[-.033,.118],[-.004,.383],
  [.023,.721],[.047,.939],[.073,1.031],[.124,.989],[.182,1.004],[.231,1]);
const recoilFinger = stroke([-.33,0],[-.097,.21],[.012,.38],[.096,-1],[.173,.32],
  [.255,-.144],[.366,0]);
// Shift the weight onto the heels before the flick. There is room
// for the thumb to roll underneath the middle finger without going
// through the breast. The hips come forward on the release.
const leanBack = stroke([-1.17,0],[-.899,1.862],[-.521,7.469],[-.267,9.448],
  [-.151,9.841],[.009,11.44],[.226,8.446],[.344,8.837],[.558,12.667],
  [.679,10.263],[.852,4.22],[1.091,-.334],[1.247,0]);
const tuckWrist = stroke([-1.82,0],[-1.5,.236],[-1.235,.828],[-1.017,1],[-.691,.163],[-.485,0]);
// The right deck is a horizontal sweep, distinct from the flick
// towards the camera. Draw back first, then unfold the pads along
// the full length of the red patch. The nail straightens last.
const drawSide = stroke([-2.4,.034],[-1.803,.137],[-1.31,.053],[-.81,.191],[-.398,.838],
  [-.244,1],[-.111,.729],[-.041,.274],[.012,-.109],[.072,-.247],[.137,-.186],
  [.218,.237],[.351,.672],[.569,.481],[.782,.292]);
const rake = stroke([-.817,0],[-.387,-.103],[-.183,-.191],[-.113,.117],[-.037,.791],
  [.014,.997],[.054,1.021],[.114,.983],[.153,.938],[.25,.467],[.322,.341],[.453,.61],[.7,.383]);
const turnDown = stroke([-1.95,0],[-1.361,.146],[-1.1,.029],[-.537,-.041],[-.223,-.181],
  [-.147,-.159],[-.04,.437],[.017,.882],[.093,1],[.153,.783],[.269,.046],[.37,-.306],
  [.491,-.233],[.592,.013],[.783,-.024]);
const skimAir = stroke([-.263,0],[-.191,.031],[-.116,.134],[-.054,.276],
  [-.035,.284],[-.014,.154],[.008,.038],[.031,-.031],[.078,-.044],
  [.119,.044],[.172,.154],[.221,.255],[.304,.109],[.422,0]);

// The heel stops first. Middle finger and ring catch the carving,
// the two outside fingertips straighten and fold over a beat later.
const knuckle = stroke([-.219,0],[-.103,-.071],[-.031,.036],[.026,.083],
  [.093,-.192],[.171,.076],[.241,-.038],[.396,.062],[.672,0]);
const flickTip = stroke([-.174,0],[-.086,.083],[-.029,.243],[.015,.087],
  [.082,-.39],[.163,.121],[.229,-.128],[.321,.083],[.524,-.041],[.686,0]);
const lockPad = stroke([-.022,0],[.033,.543],[.079,1],[.147,-.411],[.266,.218],
  [.441,-.073],[.621,0]);
// Pull once on the sticking hand. The index feels for an escape route
// while the other three fingers bunch at the front of the pipe.
const hook = stroke([1.176,0],[1.47,.416],[1.67,.058],[1.949,-.39],[2.208,1],
  [2.463,-.277],[2.739,.137],[2.943,0]);

// When the swinging palm lands the other hand flies open a beat
// later. Let the outside fingers hook back towards the wrist first.
const tighten = stroke([-2.5,.116],[-1.92,.468],[-1.499,.107],[-.921,.443],
  [-.671,.278],[-.289,.868],[-.168,.78],[-.046,.29],[.075,-.388],
  [.227,.136],[.347,-.068],[.548,.466],[.929,.363],[1.224,.612],[1.563,.29],
  [1.964,.666],[2.291,.517],[2.598,.342],[3.007,.636],[3.69,.427]);
const throwWrist = stroke([-2.13,.103],[-1.61,-.068],[-1.12,.186],[-.61,-.163],
  [-.251,.251],[-.107,.21],[.047,-.493],[.158,-.345],[.32,.416],[.482,.114],
  [.649,.182],[.821,.123],[1.321,-.079],[1.813,.176],[2.517,.061]);
const feelSlap = stroke([-.491,0],[-.396,-.214],[-.258,.461],[-.045,.303],
  [.089,-.621],[.236,.043],[.353,-.118],[.511,.165],[.597,0]);

// Roll the thumb under the folded fingertip. It slides off its pad
// a fraction before the joint straightens, then bobs on the follow-through.
const thumbSlip = stroke([-.516,.234],[-.311,0],[-.139,-.026],[-.078,.018],[-.014,.766],
  [.047,1.223],[.113,.752],[.199,.926],[.298,.871],[.43,.885],[.624,.412],[.76,0]);
const windFinger = stroke([-.267,0],[-.073,.263],[.007,.453],[.026,.343],[.042,.076],
  [.057,-.006],[.079,-.044],[.121,.016],[.182,0],[.37,0],[.491,.27],[.6,.162],
  [.69,-.031],[.757,.108],[.874,.303],[1.097,.292],[1.307,0]);
// The thumb has to clear the far corner before he can lift the stage.
const reachUnder = stroke([0,0],[.052,.364],[.126,.94],[.164,1],[.251,.654],[.372,0]);
// The line of knuckles rolls open in a wave. Each pad pushes down,
// then gives as the weight comes off it.
const clapFinger = stroke([.359,0],[.493,.123],[.608,.019],[.663,-.044],[.757,.203],[.846,.115],
  [.943,.148],[1.082,.049],[1.212,0]);
// Roll each thumb out of the cheek silhouette before the hands
// close. The thumb joint lags the base at both direction changes.
const clapThumb = stroke([.314,0],[.476,.114],[.568,.671],[.664,1.047],
  [.751,.917],[.861,1],[.979,.883],[1.082,1.027],[1.251,0]);
const shakeDrop = stroke([-.141,0],[-.022,-.519],[.067,1],[.17,-.181],[.23,0]);
const letSlip = stroke([-.188,.073],[-.059,.118],[.017,-.068],[.072,-.116],[.182,.097],[.251,.045],[.395,.094]);
const loadFinger = stroke([-.24,0],[-.103,.273],[.003,1],[.023,.943],[.051,.47],[.101,0],
  [.356,0],[.493,.865],[.553,1.287],[.711,0]);
// Brace the pipe as he catches the shot. Uncurl from the little
// finger inwards, the thumbs keeping their purchase until last.
const braceGrip = stroke([-.158,0],[-.026,-.23],[.003,-.18],[.052,.549],[.117,1],
  [.245,.702],[.369,-.216],[.508,.049],[.581,0]);
// Let the wrists and then the knuckles follow the stone. His
// fingers are still on the way up as the shoulders start to give.
// As the stone floats he sinks out of the extension into a wide
// stance, keeping the wrists up. Straighten just before the catch.
const under = stroke([.017,0],[.094,.634],[.237,2.306],[.423,2.746],[.621,3.641],
  [.826,5.382],[1.17,7.158],[1.492,7.332],[1.734,6.994],[1.926,5.536],[2.17,3.324],
  [2.365,1.73],[2.54,0]);
const readTilt = stroke([.28,0],[.441,-.263],[.776,-.54],[1.18,.422],[1.603,1],
  [1.876,.783],[2.125,.637],[2.381,0]);
const reachUp = stroke([.014,0],[.158,.117],[.459,.671],[.714,.956],[.932,1],
  [1.274,.874],[1.687,.832],[1.859,.726],[2.048,.481],[2.316,.143],[2.524,0]);
const reachOut = stroke([.054,0],[.493,.698],[.924,1],[1.326,.809],[1.796,1.026],[2.081,.863],[2.304,.321],[2.536,0]);
const cup = stroke([.145,0],[.287,-.083],[.705,.726],[1.049,.917],
  [1.453,.58],[1.716,.62],[1.871,.443],[2.157,.11],[2.443,0]);
// The base grip is already moving up when it releases. The heel
// stays under the stone, then the fingertips finish the throw.
// On the way back the palms come up to meet the corners first.
const followStone = stroke([0,0],[.038,.226],[.107,.814],[.162,1],[.294,.76],
  [.435,.199],[.596,0],[1.812,0],[2.057,.575],[2.211,.77],[2.334,.591],[2.467,.21],[2.549,0]);
// Keep the outside pads under the rising corners until he has
// pushed the stone clear. On its way back, meet it with the heel.
const support = stroke([.102,0],[.138,.058],[.186,.613],[.261,1.374],
  [.334,1.21],[.497,0],[2.04,0],[2.268,1.41],[2.362,1.713],[2.449,1.028],
  [2.514,.486],[2.56,.046],[2.579,0]);
const tipStone = stroke([0,0],[.058,.349],[.162,1],[.228,.88],[.405,.364],[.528,0],
  [1.86,0],[2.19,.691],[2.291,.759],[2.403,.186],[2.516,0]);
const elbowKick = stroke([-.133,0],[.012,-.19],[.071,.456],[.158,1],[.27,.666],[.409,-.164],[.58,0]);
const loosen = stroke([-.122,0],[.015,-.35],[.058,.181],[.127,1],[.213,.712],[.344,-.329],
  [.429,-.242],[.544,.079],[.616,0]);
const buckle = stroke([-.5,0],[-.472,.812],[-.45,1],[-.39,0],[-.336,-.169],[-.248,0]);
const scoop = stroke([-.446,0],[-.321,.371],[-.194,1],[-.113,.833],[-.062,.594],[-.032,.374],[-.011,.149],[.006,0]);
const swing = stroke([-.419,0],[-.284,.237],[-.153,.588],[-.065,.787],[-.029,.895],[-.009,.963],[.007,1]);
const turnPalm = stroke([-.411,0],[-.292,.186],[-.161,.59],[-.055,.836],[-.018,.93],[.016,1]);
const roundSkater = stroke([-.138,0],[-.091,.46],[-.061,1],[-.042,.94],[-.013,0]);
const heel = stroke([-.007,0],[.014,.441],[.042,1],[.064,.711],[.103,0]);
const skim = stroke([-.144,0],[-.059,.679],[-.028,1],[.023,0]);
const liftOff = stroke([.044,0],[.114,.341],[.217,1],[.297,.91],[.485,0]);
const peel = stroke([.069,0],[.139,.61],[.192,1],[.236,.77],[.319,0]);
const clearEar = stroke([.076,0],[.142,.59],[.196,1],[.255,.87],[.346,.232],[.43,0]);
const flyClear = stroke([.113,0],[.203,.89],[.246,1],[.331,.317],[.406,0]);
const retract = stroke([.306,0],[.622,.6],[.79,1],[.922,.839],[1.174,0]);
const settlePads = stroke([-.063,0],[-.014,.94],[.019,1],[.075,0]);
const underChin = stroke([.433,0],[.544,.73],[.606,1],[.67,.71],[.744,0]);
const unroll = stroke([-.248,0],[-.157,.331],[-.058,.748],[.015,1],[.088,1],[.212,.351],[.326,0]);

/** The turn whose +Y is `aim` and +Z is `dorsal` (made square to it); false when the two are parallel. */
function handBasis(aim: THREE.Vector3, dorsal: THREE.Vector3, out: THREE.Quaternion): boolean {
  _hx.crossVectors(aim, dorsal);
  if (_hx.lengthSq() < 1e-8) return false;
  _hx.normalize();
  const y = _hy.copy(aim).normalize();
  const z = _hz.crossVectors(_hx, y).normalize();
  _hm.makeBasis(_hx, y, z);
  out.setFromRotationMatrix(_hm);
  return true;
}
/** A detached rig's world (nothing writes it: the scratch matrices are rewritten while the segments draw). */
const IDENTITY = new THREE.Matrix4();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

/** Bend of each joint at a curl of 1 (radians): a full fist. */
const CURL_ANGLE: [number, number, number] = [1.45, 1.7, 1.15];
const THUMB_CURL: [number, number, number] = [.55, 1.0, 1.1];
/** The most a wrist bends from its forearm (rad, about 85°), and the fastest it turns (rad/s). */
/** How far a wrist bends from its forearm (rad), how fast it can be seen to turn (rad/s), and how much shorter
 * the other way round must be before a wrist wound near half a turn crosses over to it (rad). */
const WRIST_BEND = 1.48, WRIST_TURN = 12, WRIST_KEEP = .5;
/** How fast a forearm rolls about its own length to take a hand's twist (rad/s). */
const FOREARM_TURN = 12;
const wrapAngle = (a: number): number => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
/** Seconds a pin takes to take a wrist over from its spring when it begins away from its target. */
const PIN_IN = .12;
/** The arm's soft end, as a share of its length, and the most it stretches to reach. */
const SOFT_REACH = .045, ARM_STRETCH = 1.14;
/** The fastest a hand turns (rad/s) and how fast it may speed up its turn (rad/s²). The fingertips are 17 m from
 * the wrist: a turn that started at full speed moved them metres in one step. */
const HAND_TURN = 7, HAND_SPIN = 90;
/** The fastest a finger joint curls (curl/s; 1 is closed) and how fast it may speed up (curl/s²). Sprung at
 * eight hertz a closing fist swept a ten-metre finger most of its arc in one step. */
const CURL_RATE = 6, CURL_ACCEL = 80;
/** How fast a sprung wrist may change its velocity (m/s²): a move begins over a few steps, not with a kick. */
const WRIST_ACCEL = 900;

export interface TitanRigOptions {
  /** Metres per unit of the joint table (1 = about 12 m waist to crown). */
  size?: number;
  colors?: { target?: number };
}

export class TitanRig {
  readonly object = new THREE.Group();
  readonly root: THREE.Bone;
  readonly bones = new Map<string, THREE.Bone>();
  readonly skeleton: THREE.Skeleton;
  readonly definition: RigDefinition;
  readonly size: number;
  readonly hands: Record<Side, HandControl>;
  readonly body: BodyControl;
  /** Foot counters in X/Z, leg extension in Y, compression at the knee in W. */
  readonly stride = new THREE.Vector4();
  readonly colliders: TitanColliders;
  /** Back controls the floating targets only. The eye, mouth and
   * rage values drive Luke's facial expressions and lighting. */
  readonly glow = { back: { l: 0, r: 0 }, eyes: .6, flash: 0, rage: 0, maw: 0 };

  private readonly specs: JointSpec[];
  private readonly rest = new Map<string, { position: THREE.Vector3; quaternion: THREE.Quaternion }>();
  /** Every bone's local pose after the last two fixed steps: a frame is drawn between them (present). */
  private readonly kept: { bone: THREE.Bone; p0: THREE.Vector3; q0: THREE.Quaternion; p1: THREE.Vector3; q1: THREE.Quaternion }[] = [];
  private readonly skin: MonkeyLuke;
  readonly ready: Promise<void>;
  private readonly elastic: ElasticSegment[] = [];
  private readonly elasticById = new Map<string, ElasticSegment>();
  readonly wipe = {
    time: -10, reach: 0, nose: new THREE.Vector3(), knuckle: new THREE.Vector3(),
    pads: Array.from({length: 4}, () => new THREE.Vector3()),
    releases: [] as readonly THREE.Vector3[],
  };
  private readonly throwPads: readonly THREE.Vector3[];
  private readonly scatterPads: readonly THREE.Vector3[];
  readonly fixedFace = { nose: new THREE.Vector3(), lips: new THREE.Vector3() };
  readonly nose = new THREE.Vector3();
  readonly nostrils = [new THREE.Vector3(), new THREE.Vector3()] as const;
  readonly lips = new THREE.Vector3();
  private readonly looseShape = createHandShape();
  private readonly flickShape = createHandShape();
  private readonly wipeShape = createHandShape();
  private readonly slapShape = createHandShape();
  readonly cheekContact: Record<Side,number> = { l: 0, r: 0 };
  private readonly handRigs: Record<Side, HandRig>;
  private readonly targets: Record<Side, LukeBeacon>;
  private readonly stars: LukeSlap;
  private readonly amplitude = { torso: .065, upper: .03, fore: .05 };
  private readonly lean = new THREE.Vector3();
  private readonly leanRate = new THREE.Vector3();
  private readonly look = new THREE.Vector3(0, 0, 40);
  private readonly lookRate = new THREE.Vector3();
  private jawOpen = 0; private jawRate = 0;
  private breathPhase = 0;
  private flinchHead = 0; private flinchRate = 0;
  private settled = false;
  private time = 0;

  constructor(options: TitanRigOptions = {}) {
    this.size = options.size ?? 1;
    const S = this.size;
    this.object.name = 'Titan';
    this.specs = titanJoints();
    // Bones, from the joint table: world frames → local transforms.
    const frames = new Map<string, { origin: THREE.Vector3; rotation: THREE.Matrix4 }>();
    for (const spec of this.specs) {
      const f = frameOf(spec.head, spec.tail, spec.front);
      const rotation = new THREE.Matrix4().makeBasis(
        new THREE.Vector3(...f.x), new THREE.Vector3(...f.y), new THREE.Vector3(...f.z));
      const origin = new THREE.Vector3(...spec.head).multiplyScalar(S);
      frames.set(spec.id, { origin, rotation });
      const bone = new THREE.Bone();
      bone.name = spec.id;
      const parentFrame = spec.parent ? frames.get(spec.parent)! : null;
      const worldQ = new THREE.Quaternion().setFromRotationMatrix(rotation);
      if (parentFrame) {
        const parentQ = new THREE.Quaternion().setFromRotationMatrix(parentFrame.rotation);
        const inv = parentQ.clone().invert();
        bone.position.copy(origin).sub(parentFrame.origin).applyQuaternion(inv);
        bone.quaternion.copy(inv.multiply(worldQ));
        this.bones.get(spec.parent!)!.add(bone);
      } else {
        bone.position.copy(origin);
        bone.quaternion.copy(worldQ);
      }
      this.bones.set(spec.id, bone);
      this.rest.set(spec.id, { position: bone.position.clone(), quaternion: bone.quaternion.clone() });
      this.kept.push({ bone, p0: bone.position.clone(), q0: bone.quaternion.clone(), p1: bone.position.clone(), q1: bone.quaternion.clone() });
    }
    this.root = this.bones.get('root')!;
    this.object.add(this.root);
    this.object.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton([...this.bones.values()]);
    this.definition = this.buildDefinition();
    const profile = characterElasticityAmplitudes('slam');
    this.amplitude.torso = profile[0]; this.amplitude.upper = profile[1]; this.amplitude.fore = profile[2];

    // Elastic segments: every stretchable joint moves its children down its own +Y.
    for (const spec of this.specs) {
      if (!spec.stretch) continue;
      const bone = this.bone(spec.id);
      const length = Math.hypot(spec.tail[0] - spec.head[0], spec.tail[1] - spec.head[1], spec.tail[2] - spec.head[2]) * S;
      const tags = spec.tags ?? [];
      const channel: 0 | 1 | 2 = tags.includes('trunk') || tags.includes('head') ? 0 : spec.id.startsWith('upperarm') || spec.id.startsWith('clavicle') ? 1 : 2;
      const segment: ElasticSegment = {
        bone, length, s: 1, v: 0, goal: 1, channel,
        min: tags.includes('finger') ? .72 : .8, max: tags.includes('finger') ? 1.32 : 1.22,
        children: bone.children.filter((c): c is THREE.Bone => (c as THREE.Bone).isBone)
          .map(child => ({ bone: child, rest: child.position.clone() })),
        s0: 1, s1: 1, shown: 1,
      };
      this.elastic.push(segment);
      this.elasticById.set(spec.id, segment);
    }

    this.skin = new MonkeyLuke(this);
    this.ready = this.skin.ready;
    const beacon = (side: Side) => {
      const sight = new LukeBeacon(.93 * S, options.colors?.target);
      sight.position.set(0, PALM_LENGTH * .47 * S, .686 * S);
      this.bone(`hand_${side}`).add(sight);
      return sight;
    };
    this.targets = { l: beacon('l'), r: beacon('r') };
    this.stars = new LukeSlap(S);
    this.bone('head').add(this.stars);

    // Hands.
    const handRig = (side: Side): HandRig => {
      const sideSign = side === 'l' ? 1 : -1;
      const hand = this.bone(`hand_${side}`);
      const digits: DigitRig[] = DIGITS.map((digit, index) => {
        const bones = [1, 2, 3].map(i => this.bone(`${digit}_0${i}_${side}`)) as [THREE.Bone, THREE.Bone, THREE.Bone];
        const metacarpal = digit === 'thumb' ? null : this.bone(`${digit}_metacarpal_${side}`);
        const fan = digit === 'thumb' ? 1 : digit === 'index' ? 1 : digit === 'middle' ? .15 : digit === 'ring' ? -.7 : -1.3;
        return { digit, bones, metacarpal, fan, curl: [0, 0, 0], rate: [0, 0, 0], lag: index * .18 };
      });
      // Thumbward sign in the hand's own frame: +X of the hand bone points to the midline or away.
      const handSpec = this.specs.find(spec => spec.id === `hand_${side}`)!;
      const f = frameOf(handSpec.head, handSpec.tail, handSpec.front);
      const thumbSign = Math.sign(-sideSign * f.x[0]) || 1;
      return {
        side, clavicle: this.bone(`clavicle_${side}`), upper: this.bone(`upperarm_${side}`), lower: this.bone(`lowerarm_${side}`),
        hand, digits, thumbSign, wrist: new THREE.Vector3(), wristRate: new THREE.Vector3(),
        aim: new THREE.Vector3(), dorsal: new THREE.Vector3(),
        spread: 0, spreadRate: 0, thumb: 0, thumbRate: 0, cup: 0, cupRate: 0, splay: 0, splayRate: 0,
        bend: new THREE.Quaternion(), pinned: 0, free: new THREE.Vector3(), freeRate: new THREE.Vector3(), roll: 0, spin: 0,
      };
    };
    this.handRigs = { l: handRig('l'), r: handRig('r') };
    this.object.updateMatrixWorld(true);
    const control = (side: Side): HandControl => {
      const rig = this.handRigs[side];
      const target = rig.hand.getWorldPosition(new THREE.Vector3());
      const sideSign = side === 'l' ? 1 : -1;
      return {
        target, aim: new THREE.Vector3(0, -.3, 1).normalize(), dorsal: new THREE.Vector3(0, 1, 0),
        pole: new THREE.Vector3(sideSign * 14 * S, 2 * S, -8 * S), weight: 0,
        shape: createHandShape(HAND_SHAPES.relaxed), follow: 2.2, damping: .55, fingerFollow: 3.2, pin: false,
      };
    };
    this.hands = { l: control('l'), r: control('r') };
    for (const side of SIDES) {
      this.handRigs[side].wrist.copy(this.hands[side].target);
      this.handRigs[side].aim.copy(this.hands[side].aim);
      this.handRigs[side].dorsal.copy(this.hands[side].dorsal);
    }
    this.body = { offset: new THREE.Vector3(), lean: new THREE.Vector3(), look: null, lookWeight: 1, jaw: 0, breath: 1, follow: 1.4 };
    const capsule = (): Capsule => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0 });
    const handColliders = (): HandColliders => ({
      wrist: new THREE.Vector3(), palm: new THREE.Vector3(), palmNormal: new THREE.Vector3(), back: new THREE.Vector3(),
      box: { center: new THREE.Vector3(), x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3(), half: new THREE.Vector3() },
      fingers: Array.from({ length: 15 }, capsule), fingertips: Array.from({ length: 5 }, () => new THREE.Vector3()),
      forearm: capsule(), upperarm: capsule(), velocity: new THREE.Vector3(),
    });
    this.colliders = {
      hands: { l: handColliders(), r: handColliders() },
      head: { center: new THREE.Vector3(), radius: 2.2 * S },
      eyes: [new THREE.Vector3(), new THREE.Vector3()],
      mouth: new THREE.Vector3(),
      chest: { center: new THREE.Vector3(), radius: 3.6 * S },
    };
    this.throwPads = this.releasePads(THROW_DELAYS);
    this.scatterPads = this.releasePads(SCATTER_DELAYS);
    this.sync(0);
  }

  bone(id: string): THREE.Bone {
    const bone = this.bones.get(id);
    if (!bone) throw new Error(`Titan rig has no joint ${id}`);
    return bone;
  }

  /** Put the rig straight onto its commanded pose, with no follow-through (a cut, a respawn). */
  snap(): void {
    for (const side of SIDES) {
      const rig = this.handRigs[side], control = this.hands[side];
      rig.wrist.copy(control.target); rig.wristRate.set(0, 0, 0);
      rig.aim.copy(control.aim); rig.dorsal.copy(control.dorsal);
      for (const digit of rig.digits) {
        for (let i = 0; i < 3; i++) { digit.curl[i] = control.shape.curl[digit.digit][i]; digit.rate[i] = 0; }
      }
      rig.spread = control.shape.spread; rig.thumb = control.shape.thumb; rig.cup = control.shape.cup;
      rig.spreadRate = rig.thumbRate = rig.cupRate = 0; rig.splay = rig.splayRate = 0;
      rig.pinned = control.pin ? 1 : 0;
    }
    this.lean.copy(this.body.lean); this.leanRate.set(0, 0, 0);
    if (this.body.look) this.look.copy(this.body.look);
    this.lookRate.set(0, 0, 0);
    this.jawOpen = this.body.jaw; this.jawRate = 0;
    for (const segment of this.elastic) { segment.s = 1; segment.v = 0; }
    this.flinchHead = this.flinchRate = 0;
    this.settled = false;
  }

  /** A hand meets something hard: the palm spreads, the fingers splay and the arm takes the blow and
   * rebounds. `strength` 0..1. */
  impact(side: Side, strength: number): void {
    const rig = this.handRigs[side];
    rig.splayRate += 9 * strength;
    const k = Math.min(1, Math.max(0, strength));
    this.kick(`hand_${side}`, -1.1 * k);
    this.kick(`lowerarm_${side}`, -1.4 * k);
    this.kick(`upperarm_${side}`, -.8 * k);
    for (const digit of rig.digits) for (let i = 0; i < 3; i++) this.kick(digit.bones[i].name, .9 * k);
  }

  /** Exhale against the braced arms. The neck leads the head by the
   * difference in spring response of the two elastic segments. */
  sneeze(power: number): void {
    this.kick('neck_01', -1.36*power);
    this.kick('head', -.83*power);
    this.kick('spine_03', -1.31*power);
    this.kick('spine_02', .72*power);
  }

  /** A blow lands on him: the head snaps back and squashes, the trunk whips. */
  flinch(strength: number): void {
    const k = Math.min(1.5, Math.max(0, strength));
    this.flinchRate += 7 * k;
    this.kick('head', -1.6 * k);
    this.kick('neck_01', 1.2 * k);
    this.kick('spine_03', -.9 * k);
    this.glow.flash = 1;
  }

  /** Push a segment's length rate (in units of its profile amplitude per second ×10). */
  private kick(id: string, amount: number): void {
    const segment = this.elasticById.get(id);
    if (!segment) return;
    segment.v += amount * this.amplitudeOf(segment) * 10;
  }

  private amplitudeOf(segment: ElasticSegment): number {
    // The shared profiles are tuned on a 2 m skater; a giant seen across 60 m needs a bolder line.
    const BOLD = 2.2;
    const a = segment.channel === 0 ? this.amplitude.torso : segment.channel === 1 ? this.amplitude.upper : this.amplitude.fore;
    return a * BOLD;
  }

  update(dt: number): void {
    this.time += dt;
    this.sync(dt);
  }

  /** Draw the frame `alpha` of the way from the last step's pose to this step's, as the stage he holds is
   * drawn (StageFrame.present). Drawn at the step's own pose, a hand gripping a stage that moves 16 m/s
   * shook against it by up to a step's travel on any screen faster than the step. Only the drawing moves:
   * each step starts again from the rest pose, and the colliders are the step's own. */
  present(alpha: number, deckFromWorld?: THREE.Matrix4, defeat = 0, rider?: THREE.Vector3, acting?: LukePose): void {
    const k = THREE.MathUtils.clamp(alpha, 0, 1);
    for (const kept of this.kept) {
      kept.bone.position.lerpVectors(kept.p0, kept.p1, k);
      kept.bone.quaternion.slerpQuaternions(kept.q0, kept.q1, k);
    }
    for (const segment of this.elastic) segment.shown = segment.s0 + (segment.s1 - segment.s0) * k;
    this.stars.present(acting);
    if (acting?.gesture.steady) {
      for (const id of ['neck_01','head']) {
        this.bone(id).quaternion.slerp(this.rest.get(id)!.quaternion,acting.gesture.steady);
      }
    }
    // Let him bend at the knees as he dips for a throw. The weighted
    // leg takes more of the load. Release the footing in deep water.
    let reach = 0;
    if (acting?.gesture.flickWeight && deckFromWorld) {
      const { flickTime, flickWeight, flickFollow } = acting.gesture;
      // As the elbow folds back he rocks onto his heels, leaving
      // room for the cuff between his chest and the rising wrist.
      const give = pulse(flickFollow,0,.205,.485,.783)*(1-THREE.MathUtils.smoothstep(flickTime,.568,.873));
      reach = (leanBack(flickTime)+3.12*give)*flickWeight;
    }
    const airborne = acting?.gesture.lifting.airborne ?? -1;
    const sink = under(airborne);
    this.root.position.y -= sink;
    this.root.position.z -= reach;
    const { x, y, z } = this.root.position;
    const feet = THREE.MathUtils.smoothstep(y,-13,-4);
    const brace = 5.27*(acting?.recoil.chest.x ?? 0)-.591*y;
    const flex = THREE.MathUtils.clamp(brace,-1.57,3.47)*Math.min(1.31,15.38*this.amplitude.torso);
    this.stride.set(-x,THREE.MathUtils.clamp(y,-4,5.6),-z,flex).multiplyScalar(feet);
    this.skin.act(acting,k,this.amplitude.fore);
    if (acting) {
      const { chest, neck, shoulder } = acting.recoil;
      // The shock travels down the neck to the ribcage. Counter-rotate
      // the clavicles in chest space to keep both arm solves in place.
      _q.setFromEuler(_euler.set(chest.x,chest.y,chest.z));
      const chestBone = this.bone('spine_03');
      // On the last grab the stage can still be on its way up.
      // Rock back over the planted arm as he spots the palm. This
      // keeps the skater below the little finger even at full tilt.
      const braceHigh = deckFromWorld && acting.recovery === 'carry' && acting.slap < .58
        ? .743*THREE.MathUtils.smoothstep(-deckFromWorld.elements[13],5.29,7.51)*pulse(acting.slap,-.424,-.024,.106,.58)
        : 0;
      const pull = (acting.gesture.arch+braceHigh)*this.size;
      // Take the extra travel out of the forearm solve at the elbow.
      // Both hands can still carry the slab during the first sniff.
      _u.set(acting.gesture.shift*this.size,.537*pull,-1.443*pull);
      chestBone.position.add(_u);
      _u.applyQuaternion(_q3.copy(chestBone.quaternion).invert());
      chestBone.quaternion.multiply(_q);
      _q.invert();
      this.bone('neck_01').quaternion.multiply(_q2.setFromEuler(_euler.set(neck.x,neck.y,neck.z)));
      for (const side of SIDES) {
        const { clavicle, upper, lower } = this.handRigs[side];
        clavicle.position.sub(_u).applyQuaternion(_q);
        clavicle.quaternion.premultiply(_q);
        // Roll one shoulder forward and up, with a smaller opposing
        // motion on the far side. Take the displacement out at the elbow.
        const shrug = (side === 'l' ? 1 : -1)*shoulder;
        _v.set(0,acting.shoulders*3.61+shrug*2.43,shrug*3.7)
          .multiplyScalar(this.size*this.amplitude.torso).addScaledVector(_u,.72).applyQuaternion(_q2.copy(clavicle.quaternion).invert());
        upper.position.add(_v);
        // On a successful flick the open hand has its own target.
        // Let the elbow follow the shoulder as it rolls back. Pinning
        // it here would carry the hidden wrist's twist into the cuff.
        const free = side === 'l' && acting.gesture.flickFollow >= 0
          ? acting.gesture.flickWeight*THREE.MathUtils.smoothstep(acting.gesture.flickTime,.57,.86) : 0;
        lower.position.sub(_v.multiplyScalar(1-free).applyQuaternion(_q2.copy(upper.quaternion).invert()));
      }
    }
    this.object.updateMatrixWorld(true);
    if (reach) this.holdThroughFlick(reach);
    if (acting?.recoil.pursuit && deckFromWorld && rider) {
      // Look from between the eyes in the moving pipe's frame. Leave
      // the arms, aim and hit volumes on the fixed simulation pose.
      const head = this.bone('head');
      _inv.copy(this.object.parent?.matrixWorld ?? IDENTITY).invert()
        .premultiply(deckFromWorld).multiply(head.matrixWorld).invert();
      _v.set(rider.x,rider.y+1.38,rider.z).applyMatrix4(_inv).divideScalar(this.size);
      _v.y -= 2.18; _v.z -= 2.48;
      const turn = acting.recoil.pursuit;
      head.rotateY(turn*THREE.MathUtils.clamp(.588*Math.atan2(_v.x,Math.max(.71,_v.z)),-.418,.418));
      head.rotateX(turn*THREE.MathUtils.clamp(-.39*Math.atan2(_v.y,Math.hypot(_v.z,_v.x)),-.096,.096));
      head.updateMatrixWorld(true);
    }
    if (acting?.gesture.landing) this.rollPads(acting);
    const guard = acting?.gesture.guard ?? 0;
    if (guard) {
      const rig = this.handRigs[guard > 0 ? 'l' : 'r'];
      const thumb = rig.digits[0].bones[0];
      thumb.rotateZ(-.368*rig.thumbSign*Math.abs(guard));
      thumb.updateMatrixWorld(true);
    }
    const scoopTime = acting?.gesture.lifting.scoop ?? -1;
    if (scoopTime > 0 && scoopTime < .476) {
      const rig = this.handRigs.r;
      const thumb = rig.digits[0].bones;
      const slip = reachUnder(scoopTime);
      thumb[0].rotateZ(-.49*rig.thumbSign*slip);
      thumb[1].rotateX(-.165*reachUnder(scoopTime-.033));
      thumb[2].rotateX(-.144*reachUnder(scoopTime-.062));
      thumb[0].updateMatrixWorld(true);
    }
    const clap = acting?.gesture.lifting.clapTime ?? -1;
    if (clap > .314 && clap < 1.341) {
      // The bases stop first. Carry the loose fingertips through the
      // impact, then catch them on a second, smaller recoil.
      for (const side of SIDES) {
        const rig = this.handRigs[side];
        const thumb = rig.digits[0].bones;
        const near = side === 'l';
        const lead = clap-(near ? 0 : .028);
        const bank = clapThumb(lead);
        thumb[0].rotateX((near ? .642 : .538)*bank);
        thumb[0].rotateZ((near ? .134 : .195)*bank);
        thumb[1].rotateX(-.127*clapThumb(lead-.034));
        thumb[2].rotateX(-.167*clapThumb(lead-.053));
        thumb[0].updateMatrixWorld(true);
        for (let i=1; i<5; i++) {
          const finger = rig.digits[i];
          for (let j=0; j<3; j++) {
            const give = clapFinger(clap-.009*i-.019*j);
            finger.bones[j].rotateX(-give*(.59+.124*i+4*this.amplitude.fore));
          }
          finger.bones[0].updateMatrixWorld(true);
        }
      }
    }
    if (airborne > 0 && airborne < 2.66)
      this.heaveHands(airborne,sink,(deckFromWorld?.elements[4] ?? 0)/.296);
    if (acting?.gesture.sweep.x && deckFromWorld) this.sweepDeck(acting.gesture.sweep,deckFromWorld);
    if (acting?.gesture.counter.x) this.counterHand(acting);
    if (acting?.gesture.fist) this.cockFist(acting.gesture.fist,acting.gesture.unfurl);
    if (acting?.gesture.elbow.x) this.settlePunch(acting.gesture.elbow);
    if (acting?.drawBack) {
      // Make room for his last laugh as the skater slides down the glass.
      const { hand, upper, lower } = this.handRigs.l;
      hand.getWorldQuaternion(_q4);
      _target.set(1,-.047,-.164).transformDirection(this.object.matrixWorld).multiplyScalar(this.size*2.35*acting.drawBack)
        .add(hand.getWorldPosition(_v));
      solveTwoBoneIk({root:upper,mid:lower,end:hand,target:_target,pole:lower.getWorldPosition(_pole)});
      hand.quaternion.copy(lower.getWorldQuaternion(_q2).invert().multiply(_q4));
      hand.updateMatrixWorld(true);
    }
    this.wipe.time = -10; this.wipe.reach = 0;
    this.cheekContact.l = this.cheekContact.r = 0;
    for (const side of SIDES) this.targets[side].present(acting?.time ?? this.time, this.glow.back[side],
      acting?.hand === side ? acting : undefined);
    if (acting && deckFromWorld && acting.wipe > -1.459 && acting.wipe < acting.lastDrop+.862) {
      this.wipeNose(acting, deckFromWorld);
    } else if (acting && acting.slap > -.5 && acting.slap < 1.174) {
      this.slapCheek(acting);
    } else if (acting?.recoil.blast) {
      for (const side of SIDES) this.catchBlast(this.handRigs[side],acting);
    }
    if (acting?.gesture.flickWeight && deckFromWorld) this.flick(acting,deckFromWorld);
    this.skin.present(this.elasticById, deckFromWorld, defeat, rider);
    if (deckFromWorld) {
      // Cancel the previous rendered parent transform, then follow the
      // acting pass on the actual head and jaw in this frame's stage space.
      const stage = _inv.copy(this.object.parent?.matrixWorld ?? IDENTITY).invert().premultiply(deckFromWorld);
      this.faceSockets(stage,this,acting);
      // Sample the animated nostrils at the same compression, flare and
      // snarl as the muzzle shader. These are visual launch points only.
      const pinch = acting?.face.z ?? 0, flare = acting?.flare ?? 0;
      const snarl = acting ? acting.face.x*(.65+.35*acting.face.w) : 0;
      for (let i=0;i<2;i++) {
        const sign = i ? 1 : -1;
        const dilation = flare+sign*(acting?.gesture.nostril ?? 0);
        const x = .497*(1+.124*snarl+.12*pinch+.168*dilation);
        const y = 1.281+.121*snarl+.115*pinch+.087*dilation;
        const z = 3.573+.068*snarl-.151*pinch+.142*dilation;
        this.nostrils[i].set(sign*x,y,z)
          .multiplyScalar(this.size).applyMatrix4(this.bone('head').matrixWorld).applyMatrix4(stage);
      }
    }
  }

  /** Measure the same sockets on the simulation skeleton for debris and
   * again on the interpolated performance for the film of slime. */
  private faceSockets(space: THREE.Matrix4, face: { nose: THREE.Vector3; lips: THREE.Vector3 }, acting?: LukePose): void {
    const skull = this.bone('head').matrixWorld;
    face.nose.set(0,1.246,3.63).multiplyScalar(this.size).applyMatrix4(skull).applyMatrix4(space);
    // The upper lip lifts over the teeth on a snarl. For the drawn
    // shot, move the opening up and in with the compressed muzzle.
    const lift = acting ? .436*acting.face.x+.178*acting.face.z : 0;
    const pinch = acting ? .42*acting.recoil.tissue.w : 0;
    _mouthA.set(0,.042+lift,2.99-pinch).multiplyScalar(this.size).applyMatrix4(skull);
    _mouthB.set(0,3.078,-.289).multiplyScalar(this.size).applyMatrix4(this.bone('jaw').matrixWorld);
    face.lips.lerpVectors(_mouthA,_mouthB,.5).applyMatrix4(space);
  }

  /** Palms and finger pads for the stonework's contact shading, in the stage frame. */
  get palmShadows() { return this.skin.palms; }

  trackLob(point: THREE.Vector3, strength: number): void {
    this.skin.track(point,strength);
  }

  /** Keep this step's pose to draw from; a step that is not blended from the last (a cut) starts afresh. */
  private keepStep(blend: boolean): void {
    for (const kept of this.kept) {
      if (blend) { kept.p0.copy(kept.p1); kept.q0.copy(kept.q1); }
      kept.p1.copy(kept.bone.position); kept.q1.copy(kept.bone.quaternion);
      if (!blend) { kept.p0.copy(kept.p1); kept.q0.copy(kept.q1); }
    }
    for (const segment of this.elastic) { segment.s0 = blend ? segment.s1 : segment.s; segment.s1 = segment.shown = segment.s; }
  }

  // -------------------------------------------------------------------------------------------

  private sync(dt: number): void {
    const parent = this.object.parent;
    if (parent) parent.updateMatrixWorld();
    const toWorld = parent ? parent.matrixWorld : IDENTITY;
    // 1. Every bone back to rest.
    for (const [id, rest] of this.rest) {
      const bone = this.bones.get(id)!;
      bone.position.copy(rest.position);
      bone.quaternion.copy(rest.quaternion);
    }
    const body = this.body;
    const live = dt > 0 && this.settled;
    // 2. Trunk: lean (sprung), breath, a flinch's snap.
    if (live) {
      const hz = body.follow;
      for (const axis of ['x', 'y', 'z'] as const) {
        const [x, v] = springStep(this.lean[axis], this.leanRate[axis], body.lean[axis], hz, .7, dt);
        this.lean[axis] = x; this.leanRate[axis] = v;
      }
      [this.jawOpen, this.jawRate] = springStep(this.jawOpen, this.jawRate, body.jaw, 3.5, .45, dt);
      [this.flinchHead, this.flinchRate] = springStep(this.flinchHead, this.flinchRate, 0, 2.4, .32, dt);
      this.breathPhase += dt * TAU / 4.2;
    } else {
      this.lean.copy(body.lean); this.jawOpen = body.jaw;
    }
    this.root.position.add(body.offset);
    const breath = Math.sin(this.breathPhase) * body.breath;
    const spineShare = [.2, .3, .5];
    ['spine_01', 'spine_02', 'spine_03'].forEach((id, i) => {
      const bone = this.bone(id);
      _q.setFromEuler(_euler.set(
        this.lean.x * spineShare[i] + (i === 2 ? breath * .018 : 0) - this.flinchHead * .12 * spineShare[i],
        this.lean.z * spineShare[i],
        this.lean.y * spineShare[i], 'YXZ'));
      bone.quaternion.multiply(_q);
    });
    // Shoulders ride the breath.
    for (const side of SIDES) {
      _q.setFromAxisAngle(Z, (side === 'l' ? 1 : -1) * breath * .02);
      this.bone(`clavicle_${side}`).quaternion.multiply(_q);
    }
    // 3. Segment lengths: springs toward their goals (1 + any driven stretch), children moved down +Y.
    for (const segment of this.elastic) {
      if (live) {
        const [s, v] = springStep(segment.s, segment.v, segment.goal, segment.channel === 0 ? 2.1 : 3.1, .34, dt);
        segment.s = THREE.MathUtils.clamp(s, segment.min, segment.max); segment.v = v;
      }
      segment.goal = 1;
      const extra = (segment.s - 1) * segment.length;
      for (const child of segment.children) {
        // translate-children: only the part of the child's offset along this segment's +Y grows.
        child.bone.position.copy(child.rest);
        const along = child.rest.y / Math.max(1e-3, segment.length);
        child.bone.position.y += extra * THREE.MathUtils.clamp(along, 0, 1.05);
      }
    }
    // 4. The head looks (neck takes 35 %, the head the rest), the jaw drops, a flinch snaps it back.
    this.object.updateMatrixWorld(true);
    const headBone = this.bone('head'), neck = this.bone('neck_01');
    if (body.look && body.lookWeight > 0) {
      _w.copy(body.look).applyMatrix4(toWorld);
      if (live) {
        for (const axis of ['x', 'y', 'z'] as const) {
          const [x, v] = springStep(this.look[axis], this.lookRate[axis], _w[axis], 1.6, .8, dt);
          this.look[axis] = x; this.lookRate[axis] = v;
        }
      } else this.look.copy(_w);
      this.aimJoint(neck, this.look, .35 * body.lookWeight, .5);
      headBone.updateMatrixWorld(true);
      this.aimJoint(headBone, this.look, .65 * body.lookWeight, .7);
    }
    headBone.quaternion.multiply(_q.setFromAxisAngle(X, -this.flinchHead * .22));
    this.bone('jaw').quaternion.multiply(_q.setFromAxisAngle(X, -this.jawOpen * .8));
    this.object.updateMatrixWorld(true);
    // 5. Arms and hands.
    for (const side of SIDES) this.solveHand(side, dt, live, toWorld);
    this.object.updateMatrixWorld(true);
    this.keepStep(live);
    this.settled = true;
    // 6. Measure each fixed step. Fit the skin at presentation time,
    // and on a reset so the first pose can be drawn immediately.
    if (!live) this.skin.present(this.elasticById);
    this.measure(toWorld);
    // Glow.
    this.glow.flash = Math.max(0, this.glow.flash - dt * 3);
    const eyeHeat = THREE.MathUtils.clamp(this.glow.eyes + this.glow.flash * .8, 0, 1.6);
    // The magma in his mouth shows as the jaw drops.
    const maw = THREE.MathUtils.clamp(this.glow.maw, 0, 1) * THREE.MathUtils.smoothstep(this.jawOpen, .08, .3);
    const beat = (this.time * 1.6) % 1;
    const thump = Math.exp(-(((beat - .08) / .07) ** 2)) + .55 * Math.exp(-(((beat - .3) / .08) ** 2));
    const rage = THREE.MathUtils.clamp(this.glow.rage, 0, 1) * (.1 + .72 * thump);
    this.skin.expression(this.time, this.look, eyeHeat, rage, maw, live);
  }

  /** Turn a joint so its +Z (its front) points more toward `target` (world space), by `weight`. */
  private aimJoint(bone: THREE.Bone, target: THREE.Vector3, weight: number, limit: number): void {
    bone.updateMatrixWorld(true);
    const origin = _p.setFromMatrixPosition(bone.matrixWorld);
    const want = _v.copy(target).sub(origin);
    if (want.lengthSq() < 1e-6) return;
    want.normalize();
    bone.getWorldQuaternion(_q2);
    const front = _w.copy(Z).applyQuaternion(_q2);
    _q3.setFromUnitVectors(front, want);
    // Clamp the turn.
    const angle = 2 * Math.acos(THREE.MathUtils.clamp(_q3.w, -1, 1));
    const scale = angle > 1e-5 ? Math.min(angle, limit) / angle : 0;
    _q3.slerp(_q.identity(), 1 - scale * weight);
    // world delta → local: q_local' = q_parentWorld^-1 · delta · q_world
    bone.parent!.getWorldQuaternion(_q4).invert();
    bone.quaternion.copy(_q4.multiply(_q3).multiply(_q2));
  }

  /** Turn the hand's aim and dorsal `turn` (0..1) of the way toward the control's, no faster than HAND_TURN and
   * speeding up by at most HAND_SPIN each second. */
  private turnHand(rig: HandRig, control: HandControl, turn: number, dt: number): void {
    if (!handBasis(rig.aim, rig.dorsal, _qa)) { rig.aim.copy(control.aim); rig.dorsal.copy(control.dorsal); rig.spin = 0; return; }
    _ta.copy(rig.aim).lerp(control.aim, turn);
    _td.copy(rig.dorsal).lerp(control.dorsal, turn);
    if (!handBasis(_ta, _td, _qb)) return;
    const angle = 2 * Math.acos(THREE.MathUtils.clamp(Math.abs(_qa.dot(_qb)), 0, 1));
    const most = Math.min(HAND_TURN, rig.spin + HAND_SPIN * dt) * dt;
    if (angle > most) _qa.slerp(_qb, most / angle); else _qa.copy(_qb);
    rig.spin = Math.min(angle, most) / dt;
    rig.aim.copy(Y).applyQuaternion(_qa);
    rig.dorsal.copy(Z).applyQuaternion(_qa);
  }

  /** One step of a free wrist's spring to its target, the change in its speed capped (WRIST_ACCEL). */
  private springWrist(at: THREE.Vector3, rate: THREE.Vector3, control: HandControl, dt: number): void {
    for (const axis of ['x', 'y', 'z'] as const) {
      const [, v] = springStep(at[axis], rate[axis], control.target[axis], control.follow, control.damping, dt);
      _dv[axis] = v - rate[axis];
    }
    if (_dv.lengthSq() > (WRIST_ACCEL * dt) ** 2) _dv.setLength(WRIST_ACCEL * dt);
    rate.add(_dv);
    at.addScaledVector(rate, dt);
  }

  private solveHand(side: Side, dt: number, live: boolean, toWorld: THREE.Matrix4): void {
    const rig = this.handRigs[side], control = this.hands[side];
    // Sprung wrist (parent space): the follow-through that sells weight. A pinned wrist is put on its
    // target and keeps the speed it moved at, for the stretch and for the spring that takes it back. A pin
    // takes the wrist over in a few steps (put there in one, it was drawn blinking from one place to the
    // other): the wrist's own spring runs on beneath, and the pin blends from it to the target. (Blended from
    // where the wrist stood, a hand moving to its pin stopped dead for a step and then lunged after it.)
    if (live && control.pin) {
      const was = rig.pinned;
      rig.pinned = Math.min(1, rig.pinned + dt / PIN_IN);
      _p.copy(rig.wrist);
      if (was < 1) {
        if (was === 0) { rig.free.copy(rig.wrist); rig.freeRate.copy(rig.wristRate); }
        this.springWrist(rig.free, rig.freeRate, control, dt);
        rig.wrist.copy(rig.free).lerp(control.target, rig.pinned * rig.pinned * (3 - 2 * rig.pinned));
      } else rig.wrist.copy(control.target);
      rig.wristRate.copy(rig.wrist).sub(_p).divideScalar(dt);
      if (rig.wristRate.lengthSq() > 120 * 120) rig.wristRate.setLength(120);
      this.turnHand(rig, control, 1 - Math.exp(-dt * Math.max(10, control.follow) * 4), dt);
    } else if (live) {
      rig.pinned = 0;
      this.springWrist(rig.wrist, rig.wristRate, control, dt);
      this.turnHand(rig, control, 1 - Math.exp(-dt * control.follow * 4), dt);
    } else {
      rig.pinned = control.pin ? 1 : 0;
      rig.wrist.copy(control.target); rig.wristRate.set(0, 0, 0);
      rig.aim.copy(control.aim); rig.dorsal.copy(control.dorsal); rig.spin = 0;
    }
    // Motion stretch: a fast hand draws its arm long down the line it travels.
    const speed = rig.wristRate.length() * (live ? 1 : 0);
    const stretch = THREE.MathUtils.clamp(speed / (26 * this.size), 0, 1);
    for (const id of [`upperarm_${side}`, `lowerarm_${side}`]) {
      const segment = this.elasticById.get(id)!;
      segment.goal = 1 + stretch * this.amplitudeOf(segment) * 1.6;
    }
    if (control.weight > 0) {
      // Reach: lengthen the arm (within its stretch) when the target is past the bones' reach, far enough
      // to leave the elbow a soft bend short of straight.
      const shoulder = rig.upper.getWorldPosition(_u);
      const wristWorld = _v.copy(rig.wrist).applyMatrix4(toWorld);
      const upper = this.elasticById.get(`upperarm_${side}`)!, lower = this.elasticById.get(`lowerarm_${side}`)!;
      const soft = SOFT_REACH * (upper.length + lower.length);
      const distance = shoulder.distanceTo(wristWorld);
      const need = (distance + soft) / (upper.length + lower.length);
      if (need > 1) {
        upper.goal = Math.max(upper.goal, Math.min(ARM_STRETCH, need));
        lower.goal = Math.max(lower.goal, Math.min(ARM_STRETCH, need));
      }
      // Soft reach: in the last `soft` of the arm's length the hand eases toward full stretch and never quite
      // gets there. An elbow bends by the square root of the arm's slack, so an arm let go straight and
      // a hair short of it swung its elbow metres each time its spring crossed full length.
      const elbow = rig.lower.getWorldPosition(_p);
      const length = shoulder.distanceTo(elbow) + elbow.distanceTo(rig.hand.getWorldPosition(_target)), start = length - soft;
      _target.copy(wristWorld);
      if (distance > start) {
        const eased = start + soft * (1 - Math.exp(-(distance - start) / soft));
        _target.sub(shoulder).multiplyScalar(eased / distance).add(shoulder);
      }
      _pole.copy(control.pole).applyMatrix4(toWorld);
      solveTwoBoneIk({ root: rig.upper, mid: rig.lower, end: rig.hand, target: _target, pole: _pole, weight: control.weight });
      // Aim the hand: +Y along `aim`, +Z out of the back of the hand along `dorsal`.
      const aim = _v.copy(rig.aim).transformDirection(toWorld);
      const dorsal = _w.copy(rig.dorsal).transformDirection(toWorld);
      const xAxis = _u.crossVectors(aim, dorsal);
      if (xAxis.lengthSq() > 1e-6) {
        xAxis.normalize();
        dorsal.crossVectors(xAxis, aim).normalize();
        _m.makeBasis(xAxis, aim, dorsal);
        _q2.setFromRotationMatrix(_m);
        rig.lower.updateMatrixWorld(true);
        rig.lower.getWorldQuaternion(_q);
        const local = _q.invert().multiply(_q2);
        // The twist about the forearm's own length is the forearm's to take: it rolls. What is left is the
        // wrist's bend. (Clamped as one turn, a hand turned palm out from its forearm's roll read as a bend near
        // half a turn: it sat on the clamp's edge in most poses, and flipped across it.)
        const twist = 2 * Math.atan2(local.y, local.w);
        rig.roll = live ? wrapAngle(rig.roll + THREE.MathUtils.clamp(wrapAngle(twist - rig.roll), -FOREARM_TURN * dt, FOREARM_TURN * dt))
          : wrapAngle(twist);
        _q3.setFromAxisAngle(Y, rig.roll);
        rig.lower.quaternion.multiply(_q3);
        local.premultiply(_q3.invert());
        // The short way round: a bend of at most half a turn.
        if (local.w < 0) local.set(-local.x, -local.y, -local.z, -local.w);
        // Wound near half a turn, the short way round changes side from one step to the next: clamped, the hand
        // flipped to the other side of its forearm and the fingers jumped the length of the hand. A wrist bent
        // one way keeps that side until the other way is WRIST_KEEP shorter than half a turn, and the turn
        // limit below carries it across.
        if (live && 2 * Math.acos(Math.min(1, local.w)) > Math.PI - WRIST_KEEP &&
          local.x * rig.bend.x + local.y * rig.bend.y + local.z * rig.bend.z < 0) local.set(-local.x, -local.y, -local.z, -local.w);
        // Keep the wrist inside WRIST_BEND of the forearm, along the bend's own arc, so a wild aim cannot break it.
        const half = Math.acos(THREE.MathUtils.clamp(local.w, -1, 1));
        if (2 * half > WRIST_BEND) {
          const k = Math.sin(WRIST_BEND / 2) / Math.max(1e-6, Math.sin(half));
          local.set(local.x * k, local.y * k, local.z * k, Math.cos(WRIST_BEND / 2));
        }
        if (live) {
          // ...and turn it no faster than a wrist can be seen to turn.
          const turn = 2 * Math.acos(THREE.MathUtils.clamp(Math.abs(local.dot(rig.bend)), 0, 1)), most = WRIST_TURN * dt;
          if (turn > most) local.copy(_q3.copy(rig.bend).slerp(local, most / turn));
        }
        rig.bend.copy(local);
        rig.hand.quaternion.slerp(local, control.weight);
      }
    }
    // Fingers: each joint sprung toward its curl; later fingers lag (the ripple).
    const shape = control.shape;
    if (live) {
      const hz = control.fingerFollow;
      // (a snap, such as a flick, asks for a fast follow and is let go faster)
      const boost = Math.max(1, hz / 8), rate = CURL_RATE * boost, accel = CURL_ACCEL * boost * boost;
      [rig.spread, rig.spreadRate] = springLimited(rig.spread, rig.spreadRate, shape.spread, hz, .6, dt, rate, accel);
      [rig.thumb, rig.thumbRate] = springLimited(rig.thumb, rig.thumbRate, shape.thumb, hz, .6, dt, rate, accel);
      [rig.cup, rig.cupRate] = springLimited(rig.cup, rig.cupRate, shape.cup, hz * .8, .65, dt, rate, accel);
      [rig.splay, rig.splayRate] = springStep(rig.splay, rig.splayRate, 0, 3.2, .3, dt);
      for (const digit of rig.digits) {
        for (let i = 0; i < 3; i++) {
          const goal = shape.curl[digit.digit][i];
          const [x, v] = springLimited(digit.curl[i], digit.rate[i], goal, hz * (1 - digit.lag * .35) * (1 + i * .12), .52 + i * .06, dt,
            rate, accel);
          digit.curl[i] = x; digit.rate[i] = v;
        }
      }
    } else {
      rig.spread = shape.spread; rig.thumb = shape.thumb; rig.cup = shape.cup;
      for (const digit of rig.digits) for (let i = 0; i < 3; i++) digit.curl[i] = shape.curl[digit.digit][i];
    }
    this.poseDigits(rig);
  }

  /** Apply the sprung finger angles at a fixed step, or blend a hand from
   * its displayed pose into a closed fist without disturbing those springs. */
  private poseDigits(rig: HandRig, shape?: HandShape, weight = 1): void {
    const splay = shape ? 0 : rig.splay, cup = shape?.cup ?? rig.cup;
    const spread = shape?.spread ?? rig.spread, thumb = shape?.thumb ?? rig.thumb;
    for (const digit of rig.digits) {
      const isThumb = digit.digit === 'thumb';
      if (digit.metacarpal) {
        // The palm cups: outer metacarpals fold toward the palm and roll in.
        const edge = digit.fan;
        _q.setFromAxisAngle(X, -cup * .14 * Math.abs(edge));
        _q2.setFromAxisAngle(Y, cup * .12 * edge * rig.thumbSign);
        const bone = digit.metacarpal;
        const target = shape ? _qa.copy(this.rest.get(bone.name)!.quaternion) : bone.quaternion;
        target.multiply(_q).multiply(_q2);
        if (shape) bone.quaternion.slerp(target,weight);
      }
      for (let i = 0; i < 3; i++) {
        const bone = digit.bones[i];
        const target = shape ? _qa.copy(this.rest.get(bone.name)!.quaternion) : bone.quaternion;
        const curl = (shape ? shape.curl[digit.digit][i] : digit.curl[i]) - (i === 0 ? splay * .25 : splay * .1);
        const angle = curl * (isThumb ? THUMB_CURL[i] : CURL_ANGLE[i]);
        _q.setFromAxisAngle(X, -angle);
        target.multiply(_q);
        if (i === 0) {
          // Spread fans about the back-of-hand axis; the thumb's spread is its opposition across the palm.
          const fan = isThumb
            ? (-thumb * .55 + spread * .35 + splay * .3)
            : (spread * .16 + splay * .14) * digit.fan;
          // About +Z a positive turn carries +Y toward -X; +X is thumbward when thumbSign is 1.
          _q.setFromAxisAngle(Z, -fan * rig.thumbSign);
          target.multiply(_q);
          if (isThumb) target.multiply(_q.setFromAxisAngle(Y, -thumb * .7 * rig.thumbSign));
        }
        if (shape) bone.quaternion.slerp(target,weight);
      }
    }
  }

  /** Slide in from the open end and skim the raised kerb. The
   * encounter still owns the red strip and the whole contact interval. */
  private sweepDeck(sweep: THREE.Vector2, deckFromWorld: THREE.Matrix4): void {
    const { x: weight, y: t } = sweep;
    const rig = this.handRigs.l, { upper, lower, hand } = rig;
    const deck = _inv.copy(deckFromWorld).invert().premultiply(this.object.parent?.matrixWorld ?? IDENTITY);
    const coil = drawSide(t);
    const slap = turnDown(t);
    const raise = THREE.MathUtils.smoothstep(t,.117,.363);
    const flinch = pulse(t,.061,.139,.177,.31);
    const aim = -.031-.124*slap+.108*raise+skimAir(t);
    const bank = .467+.756*slap;
    const reach = rake(t);
    const twist = 1.049-.331*slap+.124*raise;
    handBasis(_v.set(-1,aim,twist).transformDirection(deck),
      _w.set(0,Math.sin(bank),Math.cos(bank)).transformDirection(deck),_qa);
    _target.set(23.08+3.492*coil+1.861*slap+.595*flinch,9.662+1.218*coil-.574*slap+1.493*raise,
      -12.21-1.88*coil+3.85*slap-1.125*raise).applyMatrix4(deck);
    _target.lerp(hand.getWorldPosition(_v),1-weight);
    _target.addScaledVector(_v.setFromMatrixColumn(deck,0),(t < 0 ? 3.159 : .34)*4*weight*(1-weight));
    _pole.set(33.72,2.61,-32.134).applyMatrix4(deck).lerp(lower.getWorldPosition(_u),1-weight);
    hand.getWorldQuaternion(_q4).slerp(_qa,weight);
    solveTwoBoneIk({root:upper,mid:lower,end:hand,target:_target,pole:_pole,chainOnly:true});
    hand.quaternion.copy(lower.getWorldQuaternion(_q2).invert().multiply(_q4));
    const shape = this.looseShape;
    shape.cup = .327-.258*reach;
    shape.spread = .194+.175*reach;
    shape.thumb = .796-.297*reach;
    for (let i=0;i<rig.digits.length;i++) {
      const curl = shape.curl[rig.digits[i].digit];
      const lag = i < 3 ? 0 : .006*(i-2);
      for (let j=0;j<3;j++) {
        const snap = rake(t-lag-.01*j);
        curl[j] = i === 0 ? .698-.32*snap : (.611+.068*i+.116*j)*(1-snap)
          + .027*j-.039 + 1.22*flinch*this.amplitude.fore;
        // His long finger catches the rider first. Take the sting
        // out through the first knuckle, with the index trailing.
        if (i === 2) curl[j] += .036*pulse(t,-.034,.002,.011,.037) - .08*pulse(t,.014,.079,.135,.222);
        if (i === 1) curl[j] -= .027*pulse(t,.031,.098,.134,.207);
        if (i === 3) curl[j] -= .047*pulse(t,.014,.094,.199,.267);
        if (i === 4) curl[j] -= .149*pulse(t,-.104,-.048,.193,.255);
      }
    }
    this.poseDigits(rig,shape,weight);
    upper.updateMatrixWorld(true);
  }

  /** Take the impact in the fingertips without moving the planted wrist.
   * On the release, clear these offsets before the palm crosses his face. */
  private rollPads(pose: LukePose): void {
    const { landing, landTime: t } = pose.gesture;
    const weight = Math.abs(landing);
    const rig = this.handRigs[landing > 0 ? 'l' : 'r'];
    const hold = THREE.MathUtils.smoothstep(t,.021,.159);
    const flex = Math.min(1.41,.7+6*this.amplitude.fore);
    for (let i=1;i<rig.digits.length;i++) {
      const { bones, fan } = rig.digits[i];
      const time = t-(i === 1 ? .042 : i === 2 ? 0 : i === 3 ? .014 : .058);
      const tuck = hook(time-.047*i);
      const lag = i === 1 ? 1.13 : i >= 3 ? .61 : .83;
      const press = lockPad(time)*flex;
      const spring = knuckle(time)*flex;
      bones[0].rotateX(weight*(.439*spring*lag+.077*Math.abs(fan)*press+(.012+.035*i)*hold-.083*fan*tuck));
      bones[0].rotateZ(-weight*rig.thumbSign*fan*(.075*press+.047*tuck));
      bones[1].rotateX(weight*(.526*flex*flickTip(time-.038)+.106*tuck+.008*hold));
      bones[2].rotateX(weight*(.629*flex*flickTip(time-.061)+.124*tuck-.024*hold));
    }
    rig.hand.updateMatrixWorld(true);
  }

  /** The loose hand balances the striking arm. Interrupt the idle
   * tapping, including through the short pause when the other palm
   * hits his cheek. Leave both the slap IK and the strike volume alone. */
  private counterHand(pose: LukePose): void {
    const { x, y: t } = pose.gesture.counter;
    const weight = Math.abs(x);
    const rig = this.handRigs[x > 0 ? 'l' : 'r'];
    const delay = pose.slap;
    const flex = (lag: number) => tighten(t-lag)+feelSlap(delay-lag);
    const bank = throwWrist(t)+.32*feelSlap(delay-.047);
    const shape = this.looseShape;
    const close = flex(0);
    shape.cup = .175+.273*close;
    shape.spread = .508-.426*close;
    shape.thumb = .127+.517*flex(.053);
    for (let i=0; i<rig.digits.length; i++) {
      const { digit } = rig.digits[i];
      const curl = shape.curl[digit];
      const lag = i === 0 ? .019 : (4-i)*.026;
      const scale = i === 0 ? .608 : .52+.131*i;
      curl[0] = (.169+.356*flex(lag))*scale;
      curl[1] = (.213+.58*flex(lag+.028))*scale;
      curl[2] = (.112+.463*flex(lag+.051))*scale;
    }
    this.poseDigits(rig,shape,weight);
    const { hand, thumbSign } = rig;
    hand.rotateX(-.302*weight*bank);
    hand.rotateZ(.082*thumbSign*weight*(1+.614*bank));
    hand.rotateY(.24*thumbSign*weight*(bank-.52*close));
    hand.updateMatrixWorld(true);
  }

  /** Keep the supporting palm on the same stone as his hips rock back.
   * The shoulder slides forward, taking the last bit of reach across
   * the chest. The target, wrist turn and elbow plane stay in world space. */
  private holdThroughFlick(reach: number): void {
    const { upper, lower, hand, clavicle } = this.handRigs.r;
    _u.setFromMatrixColumn(this.object.matrixWorld,2).multiplyScalar(reach);
    _target.setFromMatrixPosition(hand.matrixWorld).add(_u);
    _pole.setFromMatrixPosition(lower.matrixWorld).addScaledVector(_u,.486);
    hand.getWorldQuaternion(_q4);
    upper.position.add(_u.multiplyScalar(.256).applyQuaternion(clavicle.getWorldQuaternion(_q).invert()));
    solveTwoBoneIk({root:upper,mid:lower,end:hand,target:_target,pole:_pole,chainOnly:true});
    hand.quaternion.copy(lower.getWorldQuaternion(_q2).invert().multiply(_q4));
    hand.updateMatrixWorld(true);
  }

  /** Cock the thumb outside his cheek. Aim through the locked mark in
   * deck space even when he's reaching across to the opposite lip. The
   * fingertip uncurls behind the stone before crossing the play plane. */
  private flick(pose: LukePose, deckFromWorld: THREE.Matrix4): void {
    const { flickTime: age, flickWeight: weight, flickFollow, mark } = pose.gesture;
    const grip = this.handRigs.l, { upper, lower, hand } = grip;
    const deck = _inv.copy(deckFromWorld).invert().premultiply(this.object.parent?.matrixWorld ?? IDENTITY);
    const smooth = THREE.MathUtils.smoothstep, mix = THREE.MathUtils.lerp;
    // Let the curled pad flatten against the mark for a frame before
    // it follows the skater out of the pipe. His head starts to travel
    // on the next step, so the finger must stay behind the play plane.
    const t = age-.0246*smooth(age,.034,.073)*(1-smooth(age,.087,.216));
    const coil = tuckWrist(t);
    const ready = smooth(t,-.963,-.521);
    const lip = smooth(mark.y,2.36,5.931);
    const west = lip*(1-smooth(mark.x,-7.95,-5));
    const reach = smooth(t,-.496,-.151);
    const withdraw = smooth(t,.439,.857);
    const press = reach*(1-withdraw);
    const spring = recoilFinger(t)*this.amplitude.fore;
    const angle = mix(.309+.157*coil,THREE.MathUtils.clamp(.346-.043*mark.x,-.183,.587),press);
    handBasis(_v.set(-Math.sin(angle),-.126-.139*(1-press)-spring,Math.cos(angle)).transformDirection(deck),
      _w.set(.143*(1-press)+.328*coil,1,0).transformDirection(deck),_qa);
    const advance = smooth(t,.017,.109)*(1-smooth(t,.343,.456));
    const retreat = loadFinger(t);
    const depth = 16.377-1.436*advance+.75*spring+4.026*retreat;
    _target.set(mark.x,mark.y,0).applyMatrix4(deck)
      .sub(_v.set(1.15,depth,1.188).applyQuaternion(_qa));
    _target.addScaledVector(_w.setFromMatrixColumn(deck,2),-1.252*pulse(t,.348,.524,.566,.648));
    const duck = west*retreat;
    _target.addScaledVector(_w.setFromMatrixColumn(deck,1),.657*smooth(mark.x,12.2,13.6)-3.53*duck+.439*smooth(t,.474,.544));
    _qa.multiply(_q.setFromAxisAngle(X,windFinger(t)+.231*duck+.148*coil));
    // A clean hit carries the finger past the departing board. Fan the
    // tip out of the skater's silhouette, then relax the wrist again.
    const follow = pulse(flickFollow,.012,.112,.269,.548)*(1-smooth(age,.383,.625));
    const fan = pulse(flickFollow,.096,.316,.501,.673)*(1-smooth(age,.497,.738));
    if (follow || fan) {
      // Up out of the bowl first. The backswing above a lip has
      // room to sweep across immediately.
      const bowl = 1-lip;
      const turn = .414*follow*(1-.68*bowl*(1-smooth(flickFollow,.094,.21)));
      _qa.multiply(_q.setFromEuler(_euler.set((.105+.217*bowl)*follow,0,turn)));
      _target.addScaledVector(_w.setFromMatrixColumn(deck,1),2.18*bowl*follow+(2.716+.93*lip)*fan);
      _target.addScaledVector(_w.setFromMatrixColumn(deck,2),-2.34*follow);
    }
    const up = smooth(t,.686,.92);
    _v.set(20.02-7.7*ready+6.183*withdraw-1.827*coil,
      16.63-10.581*ready+.827*withdraw+8.538*up+1.684*coil,
      -14.371-.963*ready+3.14*up-1.96*coil).applyMatrix4(deck);
    _target.lerp(_v,1-press);
    _target.addScaledVector(_w.setFromMatrixColumn(deck,1),(t < 0 ? -1.71 : .786-2.875*west)*4*press*(1-press));
    _target.lerp(hand.getWorldPosition(_v),1-weight);
    _target.addScaledVector(_w.setFromMatrixColumn(deck,1),(t>0 ? 0 : 1.123)*4*weight*(1-weight)+2.159*withdraw*(1-up));
    // Bring the wrist home on the far side of the stone so the
    // finger can uncurl freely, clear of the wall and the rider.
    _target.addScaledVector(_w.setFromMatrixColumn(deck,2),-2.176*pulse(t,.536,.614,.757,.951));
    _target.addScaledVector(_w.setFromMatrixColumn(deck,1),2.45*pulse(t,.631,.776,.846,1.062));
    const high = lip*smooth(mark.x,0,8.1)*press;
    _pole.set(29.1,2.745,-27.76+10.32*high).applyMatrix4(deck).lerp(lower.getWorldPosition(_u),1-weight);
    hand.getWorldQuaternion(_q4).slerp(_qa,weight);
    // Set the roll before the shoulder lines up with the target. Drawing
    // the shoulder up and back gives the folded elbow room to swing.
    upper.quaternion.slerp(this.rest.get(upper.name)!.quaternion,smooth(weight,0,.46));
    const brace = smooth(t,-.97,-.39)*(1-smooth(t,.649,1.024));
    // On the near lip the folded wrist comes almost back to the
    // shoulder. Let the whole shoulder blade slide back under it.
    if (high) {
      const clavicle = grip.clavicle;
      _v.set(0,.263,-2.067).applyQuaternion(clavicle.parent!.getWorldQuaternion(_q).invert());
      clavicle.position.addScaledVector(_v,high*weight);
      clavicle.updateMatrixWorld(true);
    }
    _v.set(.343,3.25,-3.533+2.066*high).applyQuaternion(grip.clavicle.getWorldQuaternion(_q).invert());
    upper.position.addScaledVector(_v,brace*weight);
    solveTwoBoneIk({root:upper,mid:lower,end:hand,target:_target,pole:_pole,chainOnly:true});
    const local = lower.getWorldQuaternion(_q2).invert().multiply(_q4);
    _q.identity().slerp(_qa.set(0,local.y,0,local.w).normalize(),weight);
    lower.quaternion.multiply(_q);
    hand.quaternion.copy(local.premultiply(_q.invert()));

    const cock = smooth(t,-1.09,-.479)*(1-smooth(t,.553,.757));
    const shape = this.flickShape;
    blendHandShape(shape,FLICK_LOAD,FLICK_SNAP,smooth(t,-.123,.017));
    // The thumb has already let go. Fold the middle finger partway,
    // base to tip, then open the palm. A second tight coil here reads
    // like another flick and snaps the nail back through the silhouette.
    for (let i=0; i<3; i++) {
      const load = FLICK_LOAD.curl.middle[i];
      const out = snap(t-.009*i);
      const back = .534*smooth(t-.023*i,.433,.732);
      shape.curl.middle[i] = mix(load,FLICK_SNAP.curl.middle[i],out*(1-back));
    }
    // Carry some of the snap into the neighbouring fingers. The
    // long finger droops at its base as the knuckles unfold.
    if (fan) {
      shape.spread += .494*fan;
      for (let i=0;i<3;i++) {
        shape.curl.middle[i] += (.284-.076*i)*fan;
        shape.curl.index[i] -= (.433+.051*i)*fan;
        shape.curl.ring[i] -= (.439+.076*i)*fan;
        shape.curl.pinky[i] -= (.283+.033*i)*fan;
      }
    }
    const pinch = cock*(1-smooth(t,-.068,-.003));
    shape.curl.middle[0] -= .023*pinch;
    shape.curl.middle[1] -= .124*pinch;
    shape.curl.middle[2] -= .246*pinch;
    const slip = thumbSlip(t);
    shape.curl.thumb[0] = mix(shape.curl.thumb[0],1.609-.154*slip,cock);
    shape.curl.thumb[1] = mix(shape.curl.thumb[1],.478+.104*slip,cock);
    shape.curl.thumb[2] = mix(shape.curl.thumb[2],.511-.446*thumbSlip(t-.014),cock);
    shape.thumb = mix(shape.thumb,.153-.37*slip,cock);
    // Coming straight out of a wave, let his fingers fall closed
    // a beat behind the palm. The two faster follow-ups begin curled.
    const relax = Math.max(.92*(1-smooth(t,-1.212,-.949)),smooth(t,.733,.942));
    blendHandShape(shape,shape,HAND_SHAPES.relaxed,relax);
    this.poseDigits(grip,shape,weight);
    grip.digits[0].bones[0].rotateY(1.951*cock*weight);
    upper.updateMatrixWorld(true);
  }

  private heaveHands(t: number, sink: number, tilt: number): void {
    // One palm stays up under the departing pipe. The other overtakes
    // it as he reads the tilt, so it reaches the high end first.
    const balance = readTilt(t)*tilt;
    for (const side of SIDES) {
      const sign = side === 'l' ? 1 : -1;
      const u = t-(sign+1)*.018;
      const high = reachUp(u), out = reachOut(u), palm = cup(u);
      const lead = sign*balance;
      const { upper, lower, hand, digits } = this.handRigs[side];
      hand.getWorldQuaternion(_q4);
      this.object.getWorldQuaternion(_q);
      // Sweep the little finger wide of the lower corner on the rise.
      const clear = 1.318*THREE.MathUtils.smoothstep(t,.37,.719)*(1-THREE.MathUtils.smoothstep(t,.931,1.304));
      const heel = followStone(t);
      const spring = tipStone(t);
      const press = support(t);
      _target.set(sign*(5.11*out+clear-.783*lead+.441*heel-.665*press),13.582*high+.81*sink+3.43*lead+2.043*heel+.82*press,
        -1.888*high-2.416*lead).applyQuaternion(_q).add(hand.getWorldPosition(_v));
      _q4.premultiply(_q2.setFromAxisAngle(_v.set(1,0,0).applyQuaternion(_q),-.211*spring));
      _pole.set(sign*5.33*out,3.17*high+1.6*lead,-2.284*out).applyQuaternion(_q).add(lower.getWorldPosition(_v));
      solveTwoBoneIk({root:upper,mid:lower,end:hand,target:_target,pole:_pole,chainOnly:true});
      hand.quaternion.copy(lower.getWorldQuaternion(_q2).invert().multiply(_q4));
      hand.rotateY(sign*(-.517*out+.217*lead));
      hand.rotateX(-.59*palm-.273*lead);
      hand.rotateZ(-sign*(.107*high+.176*lead));
      // Make a pocket for the descending corner, then let the thumb
      // slide up the end face as the weight folds the elbow.
      digits[0].bones[0].rotateZ(-.066*this.handRigs[side].thumbSign*pulse(t,2.349,2.49,2.516,2.582));
      for (let i=1; i<digits.length; i++) {
        const { bones } = digits[i];
        const delay = u-.027*i;
        for (let j=0; j<bones.length; j++) {
          const lag = cup(delay-.023*j);
          bones[j].rotateX((palm-lag)*(.193+2*this.amplitude.fore)-(.034*i+.05)*lag);
        }
      }
      upper.updateMatrixWorld(true);
    }
  }

  /** Swing the elbow about the shoulder-to-wrist line. Both endpoints
   * and the segment stretches stay exact all the way into the plant. */
  private settlePunch(arm: THREE.Vector2): void {
    const { upper, lower, hand } = this.handRigs[arm.x > 0 ? 'l' : 'r'];
    const shoulder = upper.getWorldPosition(_p);
    const axis = hand.getWorldPosition(_v).sub(shoulder).normalize();
    const offset = lower.getWorldPosition(_w).sub(shoulder);
    const up = _u.set(0,1,0).addScaledVector(axis,-axis.y);
    const across = _pole.crossVectors(up,axis);
    const sign = Math.sign(arm.x);
    const turn = Math.atan2(offset.dot(across),offset.dot(up));
    hand.getWorldQuaternion(_q4);
    axis.applyQuaternion(upper.getWorldQuaternion(_q).invert());
    upper.rotateOnAxis(axis,(turn-sign*arm.y)*Math.abs(arm.x));
    hand.quaternion.copy(lower.getWorldQuaternion(_q2).invert().multiply(_q4));
    upper.updateMatrixWorld(true);
  }

  /** Take the windup around his cheek. The wrist squares up over
   * the red mark before the knuckles cross the lip, and stays planted
   * until the forearm has lifted clear of the stone. */
  private cockFist(amount: number, unfurl: number): void {
    const { upper, lower, hand } = this.handRigs[amount > 0 ? 'l' : 'r'];
    hand.getWorldQuaternion(_q4);
    this.object.getWorldQuaternion(_q);
    const rise = Math.abs(amount);
    _target.set(5.51*amount,1.58*rise,-.183*rise).applyQuaternion(_q).add(hand.getWorldPosition(_v));
    _pole.set(1.327*amount,.73*rise,-.51*rise).applyQuaternion(_q).add(lower.getWorldPosition(_v));
    solveTwoBoneIk({root:upper,mid:lower,end:hand,target:_target,pole:_pole,chainOnly:true});
    hand.quaternion.copy(lower.getWorldQuaternion(_q2).invert().multiply(_q4));
    hand.rotateZ(-.161*amount+.563*Math.sign(amount)*unfurl);
    hand.rotateX(.383*unfurl);
    hand.rotateY(.163*amount);
    upper.updateMatrixWorld(true);
  }

  /** Take the force of the projectile in the shoulders. The pipe is
   * still in his hands, so solve back to the same wrists as the elbows
   * kick out. Roll the knuckles about the grip and let each finger give. */
  private catchBlast(grip: HandRig, pose: LukePose): void {
    const { hand, lower, upper, clavicle, digits } = grip;
    const s = grip.side === 'l' ? 1 : -1;
    const { blast, blastAge } = pose.recoil;
    const t = blastAge - (s < 0 ? .019 : 0);
    if (t < -.158 || t > .704) return;
    const force = blast*(s > 0 ? 1 : .82);
    const flex = force*braceGrip(t), lift = force*elbowKick(t);
    const roll = force*loosen(t-.014);
    hand.getWorldPosition(_target);
    hand.getWorldQuaternion(_q4);
    this.object.getWorldQuaternion(_q);
    lower.getWorldPosition(_pole);
    _pole.add(_v.set(s*1.31,1.63,-.669).multiplyScalar(lift*this.size).applyQuaternion(_q));
    _v.set(s*.276,.688,-.538).multiplyScalar(this.size*flex*(.61+6*this.amplitude.torso))
      .applyQuaternion(_q).applyQuaternion(clavicle.getWorldQuaternion(_q2).invert());
    upper.position.add(_v);
    // Stretch above the elbow instead of pulling the wrist off the
    // ledge at full reach. The pole can now drive the elbow in an arc.
    lower.position.sub(_v.applyQuaternion(_q2.copy(upper.quaternion).invert()));
    solveTwoBoneIk({root: upper, mid: lower, end: hand, target: _target, pole: _pole, chainOnly: true});
    hand.quaternion.copy(lower.getWorldQuaternion(_q2).invert().multiply(_q4));
    hand.rotateY(.067*s*roll);
    hand.rotateX(.036*roll);
    for (let i=0; i<digits.length; ++i) {
      const { bones, fan } = digits[i];
      const release = t-(4-i)*.013;
      const pull = force*(.631+.151*i);
      bones[0].rotateZ(.077*grip.thumbSign*fan*loosen(release)*pull);
      for (let j=0; j<3; ++j) {
        const slack = loosen(release-.009*j);
        bones[j].rotateX((.027+.073*j)*slack*pull);
      }
    }
    upper.updateMatrixWorld(true);
  }

  /** The board has cleared the fingers. Whip the same hand round,
   * palm first, and catch the cheek on the interpolated head. The other
   * hand can keep carrying the moving stage throughout. */
  private slapCheek(pose: LukePose): void {
    const t = pose.slap, s = pose.hand === 'l' ? 1 : -1;
    const grip = this.handRigs[pose.hand], { hand, upper, lower } = grip;
    const head = this.bone('head').matrixWorld;
    const smooth = THREE.MathUtils.smoothstep;
    const flick = pose.recovery === 'flick', carry = pose.recovery === 'carry';
    const end = carry ? .607 : .556;
    // In the first round, guide the thumb past his mouth on the way
    // into the next overhead wind-up. Clear before the new strike.
    const draw = pose.recovery === 'free' && pose.hp > 6 ? retract(t) : 0;
    if (t >= (flick ? .744 : end) && !draw) return;
    const drive = swing(t), release = smooth(t,.067,end);
    const kick = smooth(t,-.494,-.393)*(1-smooth(t,-.393,-.266));
    // On the grab, route the hand outside the shoulder until the
    // underlying wrist has passed it on the way into the next flick.
    const cock = flick ? smooth(t,.149,.419) : 0;
    const back = flick ? smooth(t,.444,.744) : release;
    const weight = drive*(1-back);
    const load = scoop(t), away = liftOff(t);
    // The rider crosses the silhouette of the hand at different
    // heights on a rocking deck and when Luke is holding up the pipe.
    const impact = buckle(t), high = carry ? 0 : flyClear(t);
    // Use the same approach either side of the health change. The
    // last few degrees of the swing continue into the first held frame.
    const wide = pose.hp - (t < 0 ? 1 : 0) >= 5 ? 2.41*load : 0;
    // The first grabs send the board almost level with the palm. Start
    // lifting the elbow earlier and let the wrist follow one smooth arc
    // over the rider before the little finger closes around the cheek.
    const over = Math.max(0,pose.recoil.heel)*pulse(t,-.179,-.067,-.041,.035);
    const overhead = 2.036*over + (flick ? 1.98*smooth(t,-.137,-.048)*(1-smooth(t,-.048,.003))
      : carry ? 1.21*roundSkater(t) : 0);
    const press = Math.abs(pose.recoil.tissue.x);
    const spring = this.amplitude.fore;
    const bank = flick ? underChin(t) : 0;
    const tip = peel(t), seat = heel(t);
    const slide = smooth(t,.011,.088)*(1-smooth(t,.113,.281));
    this.cheekContact[pose.hand] = Math.max(smooth(weight,.1,.78),bank);

    // Hit with the pad under the fingers. Yield into the cheek, retain
    // contact for the first part of the turn, then let the heel lift off
    // while the pads are still brushing the muzzle.
    // Keep the elbow clear of the rider until the last part of the
    // rise. The low slap pushes up under his grin, with the wrist
    // sliding after it. A high graze rolls down from the hairline.
    const palmTilt = pose.recoil.heel*pulse(t,-.127,-.002,.102,.301);
    const heelDrop = palmTilt*(1-.437*smooth(t,.054,.174))*smooth(t,-.113,.061);
    _target.set(s*(3.444+.215*slide-4.3*spring*press-.566*seat-.089*palmTilt),
      -1.853+.397*slide-.047*press+.076*seat-.836*heelDrop,
      1.201+.164*slide-3.91*spring*press+.072*seat+.105*palmTilt)
      .multiplyScalar(this.size).applyMatrix4(head);
    if (cock) _target.lerp(_v.set(s*6.814,7.51,2.43).multiplyScalar(this.size)
      .applyMatrix4(this.object.matrixWorld),cock);
    _target.lerp(hand.getWorldPosition(_v),1-weight);
    const lift = carry ? smooth(t,.074,.238)*(1-smooth(t,.253,.457)) : 0;
    // The board drives the wrist down and back first. The elbow
    // catches up on the way up, after the wrist changes direction.
    _target.add(_v.set(s*(1.432*kick+4.93*load+wide+4.967*away+1.52*lift+.283*tip+3.65*draw),
      -.485*impact-.303*kick+4.69*load+(carry ? 5.791 : 2.655)*away+1.618*lift-2.45*bank+(flick ? 2.78 : 1.46)*high+.67*draw+overhead,
      -.615*impact-.64*kick+2.159*load-(carry ? 4.164 : 2.49)*away+2.28*bank+.26*tip-.94*draw)
      .applyQuaternion(this.object.getWorldQuaternion(_q)));
    // Clear the ear before curling the fingers. On a flick the arm
    // has to travel further out to the side to round the skater.
    const out = clearEar(t);
    if (!carry && out) _target.add(_v.set(s*(flick ? 1.357 : .384),-.064,flick ? .415 : .171)
      .applyQuaternion(this.bone('head').getWorldQuaternion(_q2)).multiplyScalar(this.size*out));
    // Draw the shoulder back as the elbow leads up. This also leaves
    // room for his cuff at the tightest bend, where the wrist would
    // otherwise pass almost exactly through the shoulder pivot.
    const tuck = smooth(t,-.231,-.023)*(1-smooth(t,.064,.367));
    if (tuck) {
      _v.set(-s*.135,.274,-2.58).multiplyScalar(this.size*(.82+6*this.amplitude.upper)*tuck)
        .applyQuaternion(_q).applyQuaternion(grip.clavicle.getWorldQuaternion(_q2).invert());
      upper.position.add(_v);
      upper.updateMatrixWorld(true);
    }
    _pole.set(s*(8.47-1.82*tuck),-6.21-1.05*tuck,-3.68+3.13*tuck)
      .multiplyScalar(this.size).applyQuaternion(_q).add(upper.getWorldPosition(_u));
    _pole.lerp(lower.getWorldPosition(_u),1-weight);
    if (t < -.218) _pole.add(_v.set(s*.88,-.576,-.846).applyQuaternion(_q).multiplyScalar(buckle(t-.027)));
    hand.getWorldQuaternion(_q4);
    solveTwoBoneIk({root:upper,mid:lower,end:hand,target:_target,pole:_pole,chainOnly:true});

    const unwind = flick ? smooth(t,.492,.699) : carry ? smooth(t,.161,.581) : smooth(t,.089,.513);
    const roll = turnPalm(t)*(1-unwind);
    // Keep the nails on the outside of the brow as the wrist rolls
    // over, even on the steeper reach back down into a grip.
    const arc = .548-.038*slide+.36*load+.056*away+(flick ? .528 : carry ? .371 : .184)*tip;
    handBasis(_v.set(-s*(.24+.08*slide+.181*load+.28*away-.135*seat+.169*palmTilt),
      .827-.125*load-.424*away-.148*palmTilt,arc+.09*palmTilt)
      .transformDirection(head),_w.set(s*(.78-.103*slide),-.184+.229*away-.035*load-.159*palmTilt,
        .65+.061*slide).transformDirection(head),_qa);
    if (cock) {
      handBasis(_v.set(-s*.163,.17,1).transformDirection(this.object.matrixWorld),
        _w.set(0,1,0).transformDirection(this.object.matrixWorld),_qb);
      _qa.slerp(_qb,cock);
    }
    _q4.slerp(_qa,roll);
    if (impact) _q4.multiply(_q2.setFromAxisAngle(X,-.079*impact));
    const local = lower.getWorldQuaternion(_q2).invert().multiply(_q4);
    _q.identity().slerp(_qa.set(0,local.y,0,local.w).normalize(),roll);
    lower.quaternion.multiply(_q);
    hand.quaternion.copy(local.premultiply(_q.invert()));
    const shape = this.slapShape;
    const wrap = unroll(t);
    blendHandShape(shape,HAND_SHAPES.relaxed,CUPPED_CHEEK,wrap);
    shape.thumb += (.37+.189*load+.074*away)*(1-wrap);
    // Turn the thumb clear of the ear until the wrist rolls over.
    shape.thumb -= .373*skim(t);
    shape.curl.thumb[0] += .129*(1-wrap);
    shape.curl.thumb[1] += .136*away;
    shape.spread -= .135*settlePads(t);
    shape.spread += .103*heel(t-.019)+.117*palmTilt;
    // The large knuckles open before the distal pads. Drag the tips
    // around the turning cheek, then curl the little finger in first.
    for (let i=1;i<DIGITS.length;i++) {
      const digit = DIGITS[i], curl = shape.curl[digit];
      const close = smooth(t+.012*i,.077,.238);
      for (let j=0;j<3;j++) {
        const age = t-.006*(i-1)-.011*j;
        const flex = j === 0 ? .094 : j === 1 ? .21 : .17;
        const free = HAND_SHAPES.relaxed.curl[digit][j] + flex*(1+.32*close);
        const catchUp = (j === 1 ? .046 : .027)*settlePads(age);
        const fold = (j === 1 ? .142 : .073)*high*(i-1)/3;
        curl[j] = THREE.MathUtils.lerp(free,CUPPED_CHEEK.curl[digit][j],unroll(age))+catchUp+fold;
      }
    }
    if (cock) blendHandShape(shape,shape,HAND_SHAPES.fist,cock);
    this.poseDigits(grip,shape,roll);
    if (t < -.186) {
      for (let i=1;i<grip.digits.length;i++) {
        const { bones } = grip.digits[i];
        const age = t-.005*(i-1);
        bones[0].rotateX(.105*buckle(age));
        bones[1].rotateX(-.289*buckle(age-.015));
        bones[2].rotateX(-.175*buckle(age-.027));
      }
    }
    if (draw) {
      const thumb = grip.digits[0].bones;
      thumb[0].rotateZ(.238*grip.thumbSign*draw);
      thumb[1].rotateX(-.363*draw);
      thumb[2].rotateX(-.26*draw);
    }
    upper.updateMatrixWorld(true);
  }

  /** Solve the seven release points once on the resting fingers before
   * sync starts. Sampling the last displayed contact can move a drop by
   * an entire hand width between a 120 Hz and a 30 Hz draw. */
  private releasePads(delays: readonly number[]): THREE.Vector3[] {
    const grip = this.handRigs.l;
    return delays.map((at,i) => {
      this.openWipe(at,delays,_p,_qb);
      this.aroundLip(at,_p,IDENTITY);
      this.poseDigits(grip,this.wipeShape);
      const point = new THREE.Vector3(0,.54,i === 0 ? .174 : 0).multiplyScalar(this.size);
      const finger = grip.digits[i+1];
      for (let j=2; j>=0; j--) {
        const bone = finger.bones[j];
        point.applyQuaternion(bone.quaternion).add(bone.position);
      }
      const root = finger.metacarpal!;
      return point.applyQuaternion(root.quaternion).add(root.position).applyQuaternion(_qb).add(_p);
    });
  }

  private openWipe(t: number, drops: readonly number[], point: THREE.Vector3, turn: THREE.Quaternion): void {
    const smooth = THREE.MathUtils.smoothstep;
    const spread = smooth(t,-.262,-.012), cradle = drops.length === 4;
    const spring = this.amplitude.upper*Math.sin(Math.PI*smooth(t,-.368,-.06));
    const settle = smooth(t,-.026,.18)-.34*smooth(t,.18,.406);
    // Follow through toward the centre of the pipe as the three drops
    // come off in sequence. In the scatter the two outer pairs alternate.
    const sweep = cradle ? 0 : smooth(t,-.11,.168)*(1-smooth(t,.189,.513));
    const loose = smooth(t-Math.max(...drops),-.083,.164);
    let flick = 0;
    for (let i=0; i<drops.length; i++) {
      // A single wrist accent on the way in and out of a quick throw.
      const weight = cradle || i === 0 ? 1 : i === 2 ? .636 : 0;
      flick += weight*shakeDrop(t-drops[i]);
    }
    const height = 17.036+1.794*spread+.811*sweep+this.amplitude.upper*(9.06*flick-7.36*settle);
    const reach = 13.34+(cradle ? 2.88 : 2.579)*spread+.536*settle-1.079*sweep+1.323*loose;
    point.set(reach,height,-6.43-10.799*spread);
    // Turn the palm toward camera, but release just behind the pipe so
    // a high jump off the right lip stays in front of the fingertips.
    const turnOut = (cradle ? .128 : .186)*spread;
    handBasis(_v.set(-.358+turnOut+.067*loose,-.163-.227*spread-spring+.046*flick,.79),
      _w.set(-.21-.044*flick,.94,.43),turn);
    blendHandShape(this.wipeShape,HAND_SHAPES.wipe,HAND_SHAPES.open,spread);
    this.wipeShape.spread -= .197*spread;
    // The wave down each digit lags the base knuckle. Keep the
    // outside pads round for longer when all four are carrying slime.
    for (let i=0; i<4; i++) {
      const name = DIGITS[i+1], delay = drops[i];
      const curl = this.wipeShape.curl[name];
      for (let j=0; j<3; j++) {
        const lag = .021*j+.012*i;
        const uncoil = smooth(t-lag,-.341,-.048);
        const give = delay === undefined ? .147 : letSlip(t-delay-.019*j);
        curl[j] = THREE.MathUtils.lerp(HAND_SHAPES.wipe.curl[name][j],
          HAND_SHAPES.open.curl[name][j]+give*(.63+7.4*this.amplitude.fore),uncoil);
      }
    }
  }

  private aroundLip(t: number, point: THREE.Vector3, deck: THREE.Matrix4): void {
    const smooth = THREE.MathUtils.smoothstep;
    const pull = smooth(t,-.438,-.211)*(1-smooth(t,-.168,.008));
    point.addScaledVector(_w.set(3.969,.823,1.537).transformDirection(deck),4.275*pull);
    // A skater can still be rising off either wall. Turn the knuckles
    // through the plane only after they've swung wide of the coping.
    const toss = smooth(t,-.349,-.204)*(1-smooth(t,-.123,.036));
    point.addScaledVector(_w.setFromMatrixColumn(deck,0),3.385*toss)
      .addScaledVector(_w.setFromMatrixColumn(deck,1),.963*toss)
      .addScaledVector(_w.setFromMatrixColumn(deck,2),-2.931*toss);
  }

  /** The rubbing knuckles follow the moving muzzle in head space. The open
   * hand then aims over the deck. Resolve both on the existing arm, after
   * interpolation, so the deck support and the release simulation stay exact. */
  private wipeNose(pose: LukePose, deckFromWorld: THREE.Matrix4): void {
    const t = pose.wipe, smooth = THREE.MathUtils.smoothstep;
    const grip = this.handRigs.l, { hand, upper, lower } = grip;
    const head = this.bone('head').matrixWorld;
    const deck = _inv.copy(deckFromWorld).invert().premultiply(this.object.parent?.matrixWorld ?? IDENTITY);
    const rise = smooth(t,-1.459,-.824), away = smooth(t-pose.lastDrop,.123,.862);
    const carry = rise*(1-away), rub = smooth(t,-.742,-.241);
    const release = smooth(t,-.368,-.06);
    const cradle = pose.drops.length === 4;

    // Bring the thumb side of the closed fist across the underside of the
    // nostrils. Start outside the stage on the way up and return around it.
    const depth = 5.647+.317*(1-smooth(rub,0,.32))+.094*smooth(rub,0,.29)-.519*rub*rub;
    const across = 1.49+3.04*rub;
    const press = .369+.218*Math.sin(Math.PI*rub)+.026*(1-smooth(rub,.5,.93));
    _target.set(across, press, depth+.663*(1-rise))
      .multiplyScalar(this.size).applyMatrix4(head);
    this.openWipe(t,pose.drops,_p,_qb);
    _target.lerp(_p.applyMatrix4(deck),release);
    this.aroundLip(t,_target,deck);
    _target.lerp(hand.getWorldPosition(_v),1-carry);
    // In round three he holds the underside of the stone. Draw the wrist
    // out sideways before rotating or closing the fingers around the edge.
    const arc = 4*carry*(1-carry);
    const lift = cradle ? 3.78 : 6.557;
    const out = cradle ? 15.57-8.743*carry : 5.442+8.073*(1-carry)**2;
    const front = 3.042-7.362*carry+(cradle ? 1.46*(1-carry)**2 : 0);
    _target.addScaledVector(_w.setFromMatrixColumn(deck,0),out*arc)
      .addScaledVector(_w.setFromMatrixColumn(deck,1),lift*arc)
      .addScaledVector(_w.setFromMatrixColumn(deck,2),front*arc);
    hand.getWorldQuaternion(_q4);
    _pole.set(10.1,4.53,3.31).multiplyScalar(this.size).applyMatrix4(this.object.matrixWorld);
    _pole.lerp(lower.getWorldPosition(_u),1-carry);
    // As the fist opens, sweep the elbow out behind the wrist. The
    // forearm takes the turn before the fingers tip down to let go.
    // Rotate round the reach so all the release sockets stay put.
    const settle = smooth(t-pose.lastDrop,cradle ? .282 : .403,cradle ? .659 : .786);
    const wind = smooth(t,-.292,-.046)*(1-settle);
    if (wind) {
      const shoulder = upper.getWorldPosition(_u);
      const axis = _w.subVectors(_target,shoulder).normalize();
      _pole.sub(shoulder).applyAxisAngle(axis,(1.061+.124*smooth(t,-.04,.434))*wind).add(shoulder);
    }
    solveTwoBoneIk({root:upper,mid:lower,end:hand,target:_target,pole:_pole,weight:1});

    // The elbow takes the twist. Let the palm lead the fingers into the
    // release, then the tips uncurl through the same hand-shape library.
    // Roll the back of the hand towards the camera on approach, and
    // let the leading row of knuckles slip underneath the nostrils.
    const roll = .728-.211*rub+.088*Math.sin(Math.PI*rise);
    handBasis(_v.set(-1,-.091+.162*rub,-.134).transformDirection(head),
      _w.set(0,Math.cos(roll),Math.sin(roll)).transformDirection(head),_qa);
    _qb.premultiply(_q.setFromRotationMatrix(deck));
    _qa.slerp(_qb,release);
    _q4.slerp(_qa,cradle ? smooth(carry,.155,.954) : carry);
    const local = lower.getWorldQuaternion(_q2).invert().multiply(_q4);
    _q.set(0,local.y,0,local.w).normalize();
    lower.quaternion.multiply(_q);
    hand.quaternion.copy(local.premultiply(_q.invert()));
    this.poseDigits(grip,this.wipeShape,smooth(rise,0,.87)*(1-away));
    upper.updateMatrixWorld(true);

    // Sockets for the wet string and the drops, in the stage frame.
    const w = this.wipe;
    w.time = t; w.reach = smooth(carry,.09,.753);
    w.releases = cradle ? this.scatterPads : this.throwPads;
    deck.invert();
    w.nose.set(.39,1.19,3.456).multiplyScalar(this.size).applyMatrix4(head).applyMatrix4(deck);
    w.knuckle.set(.231,.31,.34).multiplyScalar(this.size)
      .applyMatrix4(grip.digits[1].bones[0].matrixWorld).applyMatrix4(deck);
    // Only the first drop rolls over the index knuckle. Keep the others
    // centered on their pads so the wrist turn can't pull them through a nail.
    for (let i=0; i<4; i++) {
      const finger = grip.digits[i+1].bones;
      w.pads[i].set(0,.54,i === 0 ? .174 : 0).multiplyScalar(this.size)
        .applyMatrix4(finger[2].matrixWorld).applyMatrix4(deck);
    }
  }

  /** Read the collision volumes back out, in parent space. */
  private measure(toWorld: THREE.Matrix4): void {
    _inv.copy(toWorld).invert();
    const at = (bone: THREE.Bone, y: number, out: THREE.Vector3, z = 0): THREE.Vector3 =>
      out.set(0, y, z).applyMatrix4(bone.matrixWorld).applyMatrix4(_inv);
    for (const side of SIDES) {
      const rig = this.handRigs[side], c = this.colliders.hands[side];
      const handSeg = this.elasticById.get(`hand_${side}`)!;
      const S = this.size;
      at(rig.hand, 0, c.wrist);
      const palmHalf = .46 * S;
      at(rig.hand, handSeg.length * handSeg.s * .55, c.palm, -palmHalf);
      at(rig.hand, handSeg.length * handSeg.s * .55, c.back, palmHalf);
      c.palmNormal.copy(c.palm).sub(c.back).normalize();
      // Palm box: from the wrist to the knuckles, across the four metacarpals.
      at(rig.hand, handSeg.length * handSeg.s * .5, c.box.center);
      _m.copy(_inv).multiply(rig.hand.matrixWorld);
      c.box.x.setFromMatrixColumn(_m, 0).normalize();
      c.box.y.setFromMatrixColumn(_m, 1).normalize();
      c.box.z.setFromMatrixColumn(_m, 2).normalize();
      c.box.half.set(1.55 * S, handSeg.length * handSeg.s * .5, palmHalf);
      let k = 0;
      for (const digit of rig.digits) {
        for (let i = 0; i < 3; i++) {
          const bone = digit.bones[i];
          const segment = this.elasticById.get(bone.name)!;
          const capsule = c.fingers[k++];
          at(bone, 0, capsule.a);
          at(bone, segment.length * segment.s, capsule.b);
          capsule.r = FINGER_HALF[digit.digit] * Math.pow(.86, i) * S;
          if (i === 2) c.fingertips[DIGITS.indexOf(digit.digit)].copy(capsule.b);
        }
      }
      const lower = this.elasticById.get(`lowerarm_${side}`)!, upper = this.elasticById.get(`upperarm_${side}`)!;
      at(rig.lower, 0, c.forearm.a); at(rig.lower, lower.length * lower.s, c.forearm.b); c.forearm.r = .9 * S;
      at(rig.upper, 0, c.upperarm.a); at(rig.upper, upper.length * upper.s, c.upperarm.b); c.upperarm.r = 1.05 * S;
      c.velocity.copy(rig.wristRate);
    }
    const head = this.bone('head');
    at(head, 1.6 * this.size, this.colliders.head.center, .9 * this.size);
    at(this.bone('eye_l'), 0, this.colliders.eyes[0]);
    at(this.bone('eye_r'), 0, this.colliders.eyes[1]);
    // The mouth: midway between the upper teeth and the lower ones, at the front of the open mouth.
    at(head, .3 * this.size, _mouthA, 2.45 * this.size);
    at(this.bone('jaw'), 2.25 * this.size, _mouthB, 1 * this.size);
    this.colliders.mouth.copy(_mouthA).add(_mouthB).multiplyScalar(.5);
    this.faceSockets(_inv,this.fixedFace);
    at(this.bone('spine_03'), 1.2 * this.size, this.colliders.chest.center);
  }

  private buildDefinition(): RigDefinition {
    const joints: RigJointDefinition[] = this.specs.map(spec => {
      const rest = this.rest.get(spec.id)!;
      const mirrorId = spec.id.endsWith('_l') ? spec.id.slice(0, -2) + '_r' : spec.id.endsWith('_r') ? spec.id.slice(0, -2) + '_l' : undefined;
      return {
        id: spec.id, nodeName: spec.id, parentId: spec.parent,
        rest: { position: rest.position.toArray() as V3, quaternion: rest.quaternion.toArray() as [number, number, number, number], scale: [1, 1, 1] },
        role: spec.role, type: 'bone', mirrorId, tags: spec.tags,
        ...(spec.stretch ? { stretch: {
          mode: 'translate-children' as const, controlId: `deform.${spec.id}.length`, lengthAxis: [0, 1, 0] as V3,
          min: (spec.tags ?? []).includes('finger') ? .72 : .8, max: (spec.tags ?? []).includes('finger') ? 1.32 : 1.22,
          preserveVolume: true,
          childIds: this.specs.filter(other => other.parent === spec.id).map(other => other.id),
        } } : {}),
      };
    });
    const controls = this.specs.filter(spec => spec.stretch).map(spec => ({
      id: `deform.${spec.id}.length`, defaultValue: 1, min: .7, max: 1.35,
      mirrorId: spec.id.endsWith('_l') ? `deform.${spec.id.slice(0, -2)}_r.length` : spec.id.endsWith('_r') ? `deform.${spec.id.slice(0, -2)}_l.length` : undefined,
    }));
    const pairs = this.specs.filter(spec => spec.id.endsWith('_l')).map(spec => [spec.id, spec.id.slice(0, -2) + '_r'] as [string, string]);
    return {
      schema: RIG_SCHEMA, version: RIG_SCHEMA_VERSION, id: 'titan', name: 'Titan (boss greybox rig)', rootJointId: 'root',
      coordinateSystem: { handedness: 'right', up: 'Y', localForward: '+Z', units: 'm', worldUnitApproximation: 'metres' },
      joints, sockets: [
        { id: 'palm_l', nodeName: 'hand_l', parentJointId: 'hand_l', mirrorId: 'palm_r', tags: ['weak-point'] },
        { id: 'palm_r', nodeName: 'hand_r', parentJointId: 'hand_r', mirrorId: 'palm_l', tags: ['weak-point'] },
        { id: 'back_l', nodeName: 'hand_l', parentJointId: 'hand_l', mirrorId: 'back_r', tags: ['weak-point'] },
        { id: 'back_r', nodeName: 'hand_r', parentJointId: 'hand_r', mirrorId: 'back_l', tags: ['weak-point'] },
        { id: 'eye_l', nodeName: 'eye_l', parentJointId: 'eye_l', mirrorId: 'eye_r', tags: ['weak-point'] },
        { id: 'eye_r', nodeName: 'eye_r', parentJointId: 'eye_r', mirrorId: 'eye_l', tags: ['weak-point'] },
      ],
      controls,
      mirror: { axis: 'x', jointPairs: pairs },
      metadata: { purpose: 'boss rig; bind a SkinnedMesh to TitanRig.skeleton in this rest pose' },
    };
  }

  get diagnostics() {
    return {
      bones: this.bones.size,
      segments: this.elastic.length,
      skins: this.skin.meshes.length,
      drawCalls: this.skin.meshes.reduce((n, mesh) => n + Math.max(1,mesh.geometry.groups.length), 0) + 2 + SIDES.length,
    };
  }

  dispose(): void {
    this.object.removeFromParent();
    for (const side of SIDES) this.targets[side].dispose();
    this.stars.dispose();
    this.skin.dispose();
    this.skeleton.dispose();
  }
}
