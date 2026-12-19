import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { solveTwoBoneIk } from '../animation/ik';
import { characterElasticityAmplitudes } from '../animation/elasticity';
import { RIG_SCHEMA, RIG_SCHEMA_VERSION, type RigDefinition, type RigJointDefinition } from '../animation/types';

// THE TITAN RIG: a real bone skeleton with greybox segments, built to be skinned later.
//
// Every joint is a THREE.Bone with a conventional name (pelvis, spine_01..03, neck_01, head, jaw,
// clavicle_l, upperarm_l, lowerarm_l, hand_l, index_metacarpal_l, index_01_l..03_l, thumb_01_l..03_l
// and the _r mirror), its +Y running down the segment to its child and its +Z to the front of the
// body (the back of the hand on the hand and fingers). The rest pose is a relaxed A-pose with flat,
// open hands: the bind pose an artist models a skin around. `skeleton` binds a SkinnedMesh as it is
// (`mesh.bind(rig.skeleton)`) and `definition` describes the same joints to the animation system.
//
// The greybox is three instanced draws (segments, joint caps, claws) plus the head: every segment is
// a box drawn from its bone's world matrix, so a skin can replace it without touching the animation.
//
// Squash and stretch never scale a bone. A segment's length is a control (1 = rest): its children are
// moved down its +Y and only its own greybox is scaled, thinner as it lengthens (volume kept). The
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
  /** The length scale after the last two steps, and the one drawn between them (only the greybox reads it). */
  s0: number;
  s1: number;
  shown: number;
}

interface Segment {
  bone: THREE.Bone;
  length: number;
  draw: number;
  half: [number, number];
  /** Drawn by the square trunk mesh or the tapered limb mesh, at this instance. */
  mesh: 'trunk' | 'limb';
  instance: number;
  elastic: ElasticSegment | null;
  kind: SegmentKind;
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
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _inv = new THREE.Matrix4();
const _p = new THREE.Vector3(), _target = new THREE.Vector3(), _pole = new THREE.Vector3();
const _m3 = new THREE.Matrix4(), _q4 = new THREE.Quaternion(), _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _color = new THREE.Color();
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _ta = new THREE.Vector3(), _td = new THREE.Vector3(), _hm = new THREE.Matrix4();
const _hx = new THREE.Vector3(), _hy = new THREE.Vector3(), _hz = new THREE.Vector3(), _dv = new THREE.Vector3();
const _mouthA = new THREE.Vector3(), _mouthB = new THREE.Vector3();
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
  colors?: Partial<Record<'body' | 'limb' | 'hand' | 'joint' | 'claw' | 'eye' | 'target', number>>;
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
  readonly colliders: TitanColliders;
  /** Glow of the weak points: each palm's eye, the gem on the back of each hand and the head's two
   * eyes (0..1, plus a hit flash); `maw` the magma pooled in his open mouth and `rage` the heat of his
   * head (0..1). */
  readonly glow = { palm: { l: 0, r: 0 }, back: { l: 0, r: 0 }, eyes: .6, flash: 0, rage: 0, maw: 0 };

  private readonly specs: JointSpec[];
  private readonly rest = new Map<string, { position: THREE.Vector3; quaternion: THREE.Quaternion }>();
  /** Every bone's local pose after the last two fixed steps: a frame is drawn between them (present). */
  private readonly kept: { bone: THREE.Bone; p0: THREE.Vector3; q0: THREE.Quaternion; p1: THREE.Vector3; q1: THREE.Quaternion }[] = [];
  private readonly segments: Segment[] = [];
  private readonly elastic: ElasticSegment[] = [];
  private readonly elasticById = new Map<string, ElasticSegment>();
  private readonly handRigs: Record<Side, HandRig>;
  private readonly trunkMesh: THREE.InstancedMesh;
  private readonly limbMesh: THREE.InstancedMesh;
  private readonly capMesh: THREE.InstancedMesh;
  private readonly clawMesh: THREE.InstancedMesh;
  private readonly caps: { bone: THREE.Bone; radius: number; at: 'head' | 'tail'; length: number }[] = [];
  private readonly claws: THREE.Bone[] = [];
  private readonly headMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private readonly jawMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  /** Magma pooled on his tongue: seen only with the jaw open. */
  private readonly mawMesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private readonly eyeMeshes: THREE.Mesh[] = [];
  private readonly palmTargets: Record<Side, THREE.Mesh>;
  private readonly backTargets: Record<Side, THREE.Mesh>;
  /** A ring round each back gem, swelling out from it: the bullseye on a hand that can be stomped. */
  private readonly backRings: Record<Side, THREE.Mesh>;
  /** Every drawn piece of each hand (palm, fingers, knuckles, claws) and its own colour: the whole hand
   * glows hot while its gem is lit. */
  private readonly handTint: Record<Side, { mesh: THREE.InstancedMesh; instance: number; base: THREE.Color }[]> = { l: [], r: [] };
  private readonly tintShown = { l: 0, r: 0 };
  private readonly hot = new THREE.Color();
  private readonly materials: THREE.Material[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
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

    // Greybox.
    const colors = {
      body: 0x56606a, limb: 0x606b76, hand: 0x8a949e, joint: 0x343b42, claw: 0xd3d7db, eye: 0xffb04a, target: 0xff5a1f,
      ...options.colors,
    };
    const trunkGeometry = roundedSegment(0), limbGeometry = roundedSegment(.2);
    const capGeometry = new THREE.SphereGeometry(1, 14, 10);
    const clawGeometry = new THREE.ConeGeometry(1, 1, 7, 1).translate(0, .5, 0);
    this.geometries.push(trunkGeometry, limbGeometry, capGeometry, clawGeometry);
    const surface = (color: number): THREE.MeshStandardMaterial => {
      const material = new THREE.MeshStandardMaterial({ color, roughness: .82, metalness: 0 });
      this.materials.push(material);
      return material;
    };
    const white = surface(0xffffff);
    let trunkCount = 0, limbCount = 0;
    for (const spec of this.specs) {
      if (spec.kind === 'none' || !spec.half) continue;
      const bone = this.bone(spec.id);
      const length = Math.hypot(spec.tail[0] - spec.head[0], spec.tail[1] - spec.head[1], spec.tail[2] - spec.head[2]) * S;
      // A segment that narrows to its far end takes the tapered box, drawn at its near end's width.
      const mesh = (spec.taper ?? 1) < .97 ? 'limb' : 'trunk';
      this.segments.push({ bone, length, draw: spec.draw ?? 1, half: [spec.half[0] * S, spec.half[1] * S], mesh,
        instance: mesh === 'trunk' ? trunkCount++ : limbCount++, elastic: this.elasticById.get(spec.id) ?? null, kind: spec.kind });
      if (spec.cap) this.caps.push({ bone, radius: spec.cap * S, at: 'head', length });
      if ((spec.tags ?? []).includes('phalanx-3')) {
        this.claws.push(bone);
        this.caps.push({ bone, radius: (spec.half[0] * .9) * S, at: 'tail', length });
      }
    }
    this.trunkMesh = new THREE.InstancedMesh(trunkGeometry, white, Math.max(1, trunkCount));
    this.trunkMesh.name = 'Titan trunk segments';
    this.limbMesh = new THREE.InstancedMesh(limbGeometry, white, Math.max(1, limbCount));
    this.limbMesh.name = 'Titan limb segments';
    const color = new THREE.Color();
    for (const segment of this.segments) {
      const c = segment.kind === 'trunk' ? colors.body : segment.kind === 'limb' ? colors.limb : colors.hand;
      (segment.mesh === 'trunk' ? this.trunkMesh : this.limbMesh).setColorAt(segment.instance, color.setHex(c));
    }
    // (white, with each cap's colour its own: on the joint's near-black albedo a hot hand's tint scaled the black
    // and its caps stayed dark between glowing bones)
    this.capMesh = new THREE.InstancedMesh(capGeometry, white, this.caps.length);
    this.capMesh.name = 'Titan joints';
    this.clawMesh = new THREE.InstancedMesh(clawGeometry, surface(colors.claw), this.claws.length);
    this.clawMesh.name = 'Titan claws';
    // The hands' pieces, for their glow (knuckles and claws take a colour each now, so the shader they are
    // drawn with is the one a hot hand needs: nothing compiles mid-fight).
    color.setHex(colors.joint);
    for (let i = 0; i < this.caps.length; i++) this.capMesh.setColorAt(i, color);
    color.setRGB(1, 1, 1);
    for (let i = 0; i < this.claws.length; i++) this.clawMesh.setColorAt(i, color);
    const kindOf = new Map(this.specs.map(spec => [spec.id, spec.kind]));
    const handPiece = (bone: THREE.Bone): Side | null => {
      const kind = kindOf.get(bone.name);
      if (kind !== 'palm' && kind !== 'finger') return null;
      return bone.name.endsWith('_l') ? 'l' : bone.name.endsWith('_r') ? 'r' : null;
    };
    for (const segment of this.segments) {
      const side = handPiece(segment.bone);
      if (!side) continue;
      const mesh = segment.mesh === 'trunk' ? this.trunkMesh : this.limbMesh;
      this.handTint[side].push({ mesh, instance: segment.instance, base: new THREE.Color(colors.hand) });
    }
    this.caps.forEach((cap, i) => {
      const side = handPiece(cap.bone);
      if (side) this.handTint[side].push({ mesh: this.capMesh, instance: i, base: new THREE.Color(colors.joint) });
    });
    this.claws.forEach((bone, i) => {
      const side = handPiece(bone);
      if (side) this.handTint[side].push({ mesh: this.clawMesh, instance: i, base: new THREE.Color(1, 1, 1) });
    });
    this.hot.setHex(colors.target).multiplyScalar(2.4);
    for (const mesh of [this.trunkMesh, this.limbMesh, this.capMesh, this.clawMesh]) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      this.object.add(mesh);
    }
    // The head: a blocky idol's skull on the head bone, the jaw on its own bone. Greybox, not a skin.
    const headGeometry = buildHeadGeometry(S), jawGeometry = buildJawGeometry(S);
    this.geometries.push(headGeometry, jawGeometry);
    this.headMesh = new THREE.Mesh(headGeometry, surface(colors.body));
    this.headMesh.name = 'Titan head';
    this.headMesh.castShadow = true;
    this.bone('head').add(this.headMesh);
    this.jawMesh = new THREE.Mesh(jawGeometry, surface(colors.limb));
    this.jawMesh.name = 'Titan jaw';
    this.jawMesh.castShadow = true;
    this.bone('jaw').add(this.jawMesh);
    // (jaw bone frame: +Y forward and down to the chin, +Z up: a flat pool on top of the jaw, inside the head
    // while the jaw is shut)
    const mawGeometry = new THREE.SphereGeometry(.95 * S, 20, 12);
    this.geometries.push(mawGeometry);
    const mawMaterial = new THREE.MeshBasicMaterial({ color: 0xff8a24, toneMapped: false, transparent: true, opacity: 0 });
    this.materials.push(mawMaterial);
    this.mawMesh = new THREE.Mesh(mawGeometry, mawMaterial);
    this.mawMesh.name = 'Titan maw';
    this.mawMesh.position.set(0, 1.75 * S, .5 * S);
    this.mawMesh.scale.set(1.45, 1, .5);
    this.mawMesh.visible = false;
    this.bone('jaw').add(this.mawMesh);
    const eyeGeometry = new THREE.SphereGeometry(.42 * S, 16, 12);
    this.geometries.push(eyeGeometry);
    for (const sx of SIDES) {
      const material = new THREE.MeshBasicMaterial({ color: colors.eye, toneMapped: false });
      this.materials.push(material);
      const eye = new THREE.Mesh(eyeGeometry, material);
      eye.name = `Titan eye ${sx}`;
      this.bone(`eye_${sx}`).add(eye);
      this.eyeMeshes.push(eye);
    }
    // A weak point in each palm: a glowing disc on the palm side of the hand.
    const targetGeometry = new THREE.CircleGeometry(.8 * S, 24);
    this.geometries.push(targetGeometry);
    const palmTarget = (sx: Side): THREE.Mesh => {
      const material = new THREE.MeshBasicMaterial({ color: colors.target, toneMapped: false, transparent: true, opacity: 0,
        side: THREE.DoubleSide, depthWrite: false });
      this.materials.push(material);
      const disc = new THREE.Mesh(targetGeometry, material);
      disc.name = `Titan palm eye ${sx}`;
      // Bone frame: +Y along the hand, +Z out of its back. The disc faces out of the palm (-Z).
      disc.position.set(0, PALM_LENGTH * .55 * S, -(.46 * S + .04));
      disc.rotation.x = Math.PI;
      this.bone(`hand_${sx}`).add(disc);
      return disc;
    };
    this.palmTargets = { l: palmTarget('l'), r: palmTarget('r') };
    // A gem on the back of each hand: a dome, so it reads from the side when the hand lies flat.
    const gemGeometry = new THREE.SphereGeometry(.62 * S, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    this.geometries.push(gemGeometry);
    const backTarget = (sx: Side): THREE.Mesh => {
      const material = new THREE.MeshBasicMaterial({ color: colors.target, toneMapped: false, transparent: true, opacity: 0, depthWrite: false });
      this.materials.push(material);
      const gem = new THREE.Mesh(gemGeometry, material);
      gem.name = `Titan back gem ${sx}`;
      // Bone frame: the dome stands out of the back of the hand (+Z).
      gem.position.set(0, PALM_LENGTH * .5 * S, .42 * S);
      gem.rotation.x = Math.PI / 2;
      gem.scale.set(1, .7, 1);
      this.bone(`hand_${sx}`).add(gem);
      return gem;
    };
    this.backTargets = { l: backTarget('l'), r: backTarget('r') };
    const ringGeometry = new THREE.RingGeometry(.92 * S, 1.22 * S, 40);
    this.geometries.push(ringGeometry);
    const backRing = (sx: Side): THREE.Mesh => {
      const material = new THREE.MeshBasicMaterial({ color: colors.target, toneMapped: false, transparent: true, opacity: 0,
        side: THREE.DoubleSide, depthWrite: false });
      this.materials.push(material);
      const ring = new THREE.Mesh(ringGeometry, material);
      ring.name = `Titan back ring ${sx}`;
      // Bone frame: flat on the back of the hand (+Z), round the gem.
      ring.position.set(0, PALM_LENGTH * .5 * S, .47 * S + .05);
      ring.visible = false;
      this.bone(`hand_${sx}`).add(ring);
      return ring;
    };
    this.backRings = { l: backRing('l'), r: backRing('r') };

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
  present(alpha: number): void {
    const k = THREE.MathUtils.clamp(alpha, 0, 1);
    for (const kept of this.kept) {
      kept.bone.position.lerpVectors(kept.p0, kept.p1, k);
      kept.bone.quaternion.slerpQuaternions(kept.q0, kept.q1, k);
    }
    for (const segment of this.elastic) segment.shown = segment.s0 + (segment.s1 - segment.s0) * k;
    this.object.updateMatrixWorld(true);
    this.drawSegments();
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
    // 6. Greybox and colliders.
    this.drawSegments();
    this.measure(toWorld);
    // Glow.
    this.glow.flash = Math.max(0, this.glow.flash - dt * 3);
    const eyeHeat = THREE.MathUtils.clamp(this.glow.eyes + this.glow.flash * .8, 0, 1.6);
    // The magma in his mouth shows as the jaw drops.
    const maw = THREE.MathUtils.clamp(this.glow.maw, 0, 1) * THREE.MathUtils.smoothstep(this.jawOpen, .08, .3);
    this.mawMesh.visible = maw > .01;
    this.mawMesh.material.opacity = maw;
    this.mawMesh.material.color.setRGB(1, .45 + .35 * Math.sin(this.time * 11) ** 2 * maw, .1);
    // His head runs hot with rage on a heartbeat, a hard thump and a softer echo, between which the stone
    // cools back toward its grey: a steady tint would read as a different material rather than heat.
    const beat = (this.time * 1.6) % 1;
    const thump = Math.exp(-(((beat - .08) / .07) ** 2)) + .55 * Math.exp(-(((beat - .3) / .08) ** 2));
    const rage = THREE.MathUtils.clamp(this.glow.rage, 0, 1) * (.1 + .72 * thump) + this.glow.flash * .35;
    this.headMesh.material.emissive.setRGB(rage * .62, rage * .13, rage * .02);
    this.jawMesh.material.emissive.setRGB(rage * .62, rage * .13, rage * .02);
    for (const eye of this.eyeMeshes) {
      const material = eye.material as THREE.MeshBasicMaterial;
      material.color.setRGB(1, .45 + .4 * Math.min(1, eyeHeat), .18 + .5 * Math.max(0, eyeHeat - 1));
      eye.scale.setScalar(.75 + .35 * Math.min(1, eyeHeat));
    }
    for (const side of SIDES) {
      const disc = this.palmTargets[side], material = disc.material as THREE.MeshBasicMaterial;
      const heat = this.glow.palm[side];
      material.opacity = Math.min(1, heat);
      disc.visible = heat > .01;
      const pulse = 1 + .12 * Math.sin(this.time * 9) * heat;
      disc.scale.setScalar(pulse);
      const gem = this.backTargets[side], gemMaterial = gem.material as THREE.MeshBasicMaterial;
      const back = this.glow.back[side];
      gemMaterial.opacity = Math.min(1, back);
      gem.visible = back > .01;
      const beat = 1 + .16 * Math.sin(this.time * 10) * back;
      gem.scale.set(beat, .7 * beat, beat);
      // The bullseye swells out from the gem and fades, over and over.
      const ring = this.backRings[side], ringMaterial = ring.material as THREE.MeshBasicMaterial;
      const swell = (this.time * 1.6) % 1;
      ring.visible = back > .01;
      ring.scale.setScalar(.85 + .75 * swell);
      ringMaterial.opacity = Math.min(1, back) * (1 - swell) * .95;
      // The whole hand runs hot with it, throbbing on the gem's beat.
      const hot = back > .01 ? Math.min(1, back) * (.72 + .28 * Math.sin(this.time * 10)) : 0;
      if (hot !== this.tintShown[side]) {
        this.tintShown[side] = hot;
        for (const piece of this.handTint[side]) {
          piece.mesh.setColorAt(piece.instance, _color.copy(piece.base).lerp(this.hot, hot * .8));
          piece.mesh.instanceColor!.needsUpdate = true;
        }
      }
    }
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
    const splay = rig.splay;
    for (const digit of rig.digits) {
      const isThumb = digit.digit === 'thumb';
      if (digit.metacarpal) {
        // The palm cups: outer metacarpals fold toward the palm and roll in.
        const edge = digit.fan;
        _q.setFromAxisAngle(X, -rig.cup * .14 * Math.abs(edge));
        _q2.setFromAxisAngle(Y, rig.cup * .12 * edge * rig.thumbSign);
        digit.metacarpal.quaternion.multiply(_q).multiply(_q2);
      }
      for (let i = 0; i < 3; i++) {
        const bone = digit.bones[i];
        const curl = digit.curl[i] - (i === 0 ? splay * .25 : splay * .1);
        const angle = curl * (isThumb ? THUMB_CURL[i] : CURL_ANGLE[i]);
        _q.setFromAxisAngle(X, -angle);
        bone.quaternion.multiply(_q);
        if (i === 0) {
          // Spread fans about the back-of-hand axis; the thumb's spread is its opposition across the palm.
          const fan = isThumb
            ? (-rig.thumb * .55 + rig.spread * .35 + splay * .3)
            : (rig.spread * .16 + splay * .14) * digit.fan;
          // About +Z a positive turn carries +Y toward -X; +X is thumbward when thumbSign is 1.
          _q.setFromAxisAngle(Z, -fan * rig.thumbSign);
          bone.quaternion.multiply(_q);
          if (isThumb) bone.quaternion.multiply(_q.setFromAxisAngle(Y, -rig.thumb * .7 * rig.thumbSign));
        }
      }
    }
  }

  private drawSegments(): void {
    _inv.copy(this.object.matrixWorld).invert();
    for (const segment of this.segments) {
      const s = segment.elastic?.shown ?? 1;
      const across = 1 / Math.sqrt(s);
      _m.copy(_inv).multiply(segment.bone.matrixWorld);
      _m2.makeScale(segment.half[0] * 2 * across, segment.length * s * segment.draw, segment.half[1] * 2 * across);
      _m.multiply(_m2);
      (segment.mesh === 'trunk' ? this.trunkMesh : this.limbMesh).setMatrixAt(segment.instance, _m);
    }
    this.trunkMesh.instanceMatrix.needsUpdate = true;
    this.limbMesh.instanceMatrix.needsUpdate = true;
    this.caps.forEach((cap, i) => {
      _m.copy(_inv).multiply(cap.bone.matrixWorld);
      if (cap.at === 'tail') {
        const s = this.elasticById.get(cap.bone.name)?.shown ?? 1;
        _m.multiply(_m2.makeTranslation(0, cap.length * s, 0));
      }
      _m.multiply(_m2.makeScale(cap.radius, cap.radius, cap.radius));
      this.capMesh.setMatrixAt(i, _m);
    });
    this.capMesh.instanceMatrix.needsUpdate = true;
    this.claws.forEach((bone, i) => {
      const segment = this.segments.find(seg => seg.bone === bone)!;
      const s = segment.elastic?.shown ?? 1;
      _m.copy(_inv).multiply(bone.matrixWorld)
        .multiply(_m2.makeTranslation(0, segment.length * s * .96, -segment.half[1] * .25))
        .multiply(_m3.makeRotationX(-.32))
        .multiply(_m2.makeScale(segment.half[0] * .62, segment.half[0] * 2.4, segment.half[1] * .5));
      this.clawMesh.setMatrixAt(i, _m);
    });
    this.clawMesh.instanceMatrix.needsUpdate = true;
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
      segments: this.segments.length,
      caps: this.caps.length,
      claws: this.claws.length,
      drawCalls: 4 + 2 + this.eyeMeshes.length + 6,
    };
  }

  dispose(): void {
    this.object.removeFromParent();
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.trunkMesh.dispose(); this.limbMesh.dispose(); this.capMesh.dispose(); this.clawMesh.dispose();
  }
}

/** A unit box from y = 0 to 1 with rounded edges, its far end narrowed by `taper` (shared by a mesh). */
function roundedSegment(taper: number): THREE.BufferGeometry {
  const geometry = new RoundedBoxGeometry(1, 1, 1, 2, .16);
  geometry.translate(0, .5, 0);
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const t = 1 - taper * y;
    position.setX(i, position.getX(i) * t);
    position.setZ(i, position.getZ(i) * t);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** The skull, in the head bone's frame (+Y up the head, +Z out of the face). Blocks only. */
function buildHeadGeometry(S: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const block = (w: number, h: number, d: number, x: number, y: number, z: number, radius = .25, rx = 0): void => {
    const g = new RoundedBoxGeometry(w * S, h * S, d * S, 2, radius * S);
    if (rx) g.rotateX(rx);
    g.translate(x * S, y * S, z * S);
    parts.push(g);
  };
  // Head bone frame: +Y up the head from the top of the neck, +Z out of the face. The eyes (their own
  // bones) sit at y 2.1, z 2.9, in the hollow under the brow.
  block(5.2, 4.0, 4.0, 0, 2.0, -.2, .7);           // cranium
  block(4.8, 1.7, .9, 0, 1.4, 2.05, .35);          // the face: a flat mask below the eyes, over the mouth
  for (const x of [-1.5, -.5, .5, 1.5]) block(.5, .42, .5, x, .44, 2.2, .1); // the upper teeth, hung from it
  block(5.6, .95, 1.5, 0, 2.95, 2.25, .4);         // brow shelf, overhanging the eyes
  block(.9, 1.5, .9, 0, 1.6, 2.65, .3);            // nose ridge between them
  block(1.5, .5, .8, 1.25, 1.42, 2.45, .2);        // the sockets' lower rims
  block(1.5, .5, .8, -1.25, 1.42, 2.45, .2);
  block(3.6, 1.2, 3.4, 0, 4.25, -.5, .5);          // crown
  block(1.1, 2.6, 2.6, 2.8, 1.7, -.4, .45);        // temples / ears
  block(1.1, 2.6, 2.6, -2.8, 1.7, -.4, .45);
  const merged = mergeParts(parts);
  for (const part of parts) part.dispose();
  return merged;
}

function buildJawGeometry(S: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const block = (w: number, h: number, d: number, x: number, y: number, z: number, radius = .25): void => {
    const g = new RoundedBoxGeometry(w * S, h * S, d * S, 2, radius * S);
    g.translate(x * S, y * S, z * S);
    parts.push(g);
  };
  // Jaw bone frame: +Y forward and down to the chin, +Z up.
  block(4.0, 2.6, 1.2, 0, 1.3, -.2, .4);           // jaw slab
  block(4.3, .8, 1.5, 0, 2.45, -.1, .35);          // chin
  for (const x of [-1.5, -.5, .5, 1.5]) block(.5, .45, .7, x, 2.2, .75, .12); // teeth along the lip
  block(.55, .5, 1.3, 1.85, 2.15, .9, .12);        // tusks
  block(.55, .5, 1.3, -1.85, 2.15, .9, .12);
  const merged = mergeParts(parts);
  for (const part of parts) part.dispose();
  return merged;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let count = 0, indexCount = 0;
  for (const part of parts) { count += part.getAttribute('position').count; indexCount += part.index ? part.index.count : 0; }
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3);
  const index: number[] = [];
  let offset = 0;
  for (const part of parts) {
    const p = part.getAttribute('position') as THREE.BufferAttribute, n = part.getAttribute('normal') as THREE.BufferAttribute;
    position.set(p.array as Float32Array, offset * 3);
    normal.set(n.array as Float32Array, offset * 3);
    if (part.index) for (let i = 0; i < part.index.count; i++) index.push(part.index.getX(i) + offset);
    else for (let i = 0; i < p.count; i++) index.push(i + offset);
    offset += p.count;
  }
  void indexCount;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}

