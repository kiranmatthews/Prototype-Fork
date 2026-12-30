import * as THREE from 'three';
import { BoneSet, Joints, Spring, Spring3, armOf, lay, legOf, planRig, plus, unit, type JointSpec, type Limb, type Side, type V3 } from './tideBones';

// THE KING'S BONES, and what moves them. An act (tideActing.ts) says once a step what he is to look like: where his hips
// are and how his back bends, what each hand is on and each foot, how his belly lies, what his face does. Nothing here knows
// what he is up to. It takes him there from wherever he was.
//
// Two ways of getting there. His trunk, his head, his belly and his face are on springs, so that one act runs on into the next
// and his weight comes after him. Whatever has to be at a place at a moment (a hand on his belly, his staff on a stool, a foot
// in the air) is put there outright, and what lay between there and where it was when it was told so runs out of itself: that
// is a `Catch`. A foot on the ground is neither. It stands where it was set down until it is taken up again.
//
// His own space: the middle between his soles is the origin, he faces +Z, and his left is +X.

const UP: V3 = [0, 1, 0], FRONT: V3 = [0, 0, 1];
export const SIDES: readonly Side[] = ['l', 'r'];
export const FINGERS = ['index', 'middle', 'ring'] as const;
/** The nine pieces of his crown stand so far round its band, the fifth over his nose (radians). */
const pieceAngle = (i: number): number => (i - 4) * Math.PI * 2 / 9;
/** The cloths of his wrap, from the front round to the back, and where they hang (radians from straight ahead). */
export const LAPPETS = [['f', .42], ['s', 1.19], ['t', 1.95], ['b', 2.72]] as const;

function joints(): readonly JointSpec[] {
  const J = new Joints(); J.root()
    .bone('pelvis', 'root', [0, 1.95, -.05], [0, 2.4, -.06]).vol('pelvis_vol', 'pelvis', [0, 1.95, 0])
    .bone('spine_01', 'pelvis', [0, 2.4, -.06], [0, 3.05, -.1]).bone('spine_02', 'spine_01', [0, 3.05, -.1], [0, 3.7, -.06]).bone('spine_03', 'spine_02', [0, 3.7, -.06], [0, 4.38, .06]).vol('chest_vol', 'spine_03', [0, 3.9, .02])
    .bone('belly_01', 'spine_01', [0, 2.76, .05], [0, 2.62, 1.2], UP).vol('belly_vol', 'belly_01', [0, 2.72, .4], .4, [0, -.12, .993], UP).bone('belly_02', 'belly_01', [0, 2.62, 1.2], [0, 2.6, 1.9], UP)
    .bone('neck_01', 'spine_03', [0, 4.38, .06], [0, 4.66, .18]).bone('head', 'neck_01', [0, 4.66, .18], [0, 5.9, .18]).vol('head_vol', 'head', [0, 4.66, .18])
    .bone('jaw', 'head', [0, 4.92, .26], [0, 4.52, 1.02], UP);
  J.pair((S, _s, m) => {
    J.bone(`eye_${S}`, 'head', m([.34, 5.22, .82]), m([.34, 5.22, 1.08]), UP).bone(`lid_${S}`, 'head', m([.34, 5.22, .82]), m([.34, 5.22, 1.1]), UP).bone(`squint_${S}`, 'head', m([.34, 5.22, .82]), m([.34, 5.22, 1.1]), UP)
      .bone(`brow_${S}`, 'head', m([.36, 5.5, .9]), m([.66, 5.5, .76]), UP).bone(`ear_${S}`, 'head', m([.76, 5.12, .1]), m([1.02, 5.24, .02]), FRONT).vol(`cheek_${S}`, 'head', m([.42, 4.86, .62]), .2);
    // The arms stand off him, the palms down and the thumbs forward.
    const shoulder = m([1.02, 4.14, -.02]), out = unit(m([.74, -.67, -.05])), on = unit(m([.74, -.65, .18])), elbow = plus(shoulder, out, 1.18), wrist = plus(elbow, on, 1.12);
    J.bone(`clavicle_${S}`, 'spine_03', m([.24, 4.1, .06]), shoulder).limb(armOf(S), `clavicle_${S}`, shoulder, elbow, wrist).bone(`hand_${S}`, `lowerarm_${S}`, wrist, plus(wrist, on, .52), UP);
    FINGERS.forEach((n, i) => { const k = plus(plus(wrist, on, .52), FRONT, .2 - .2 * i); J.bone(`${n}_01_${S}`, `hand_${S}`, k, plus(k, on, .27), UP).bone(`${n}_02_${S}`, `${n}_01_${S}`, plus(k, on, .27), plus(k, on, .5), UP); });
    const thumb = unit(plus(on, [0, -.25, 1.05])), base = plus(plus(wrist, on, .14), FRONT, .22);
    J.bone(`thumb_01_${S}`, `hand_${S}`, base, plus(base, thumb, .26), UP).bone(`thumb_02_${S}`, `thumb_01_${S}`, plus(base, thumb, .26), plus(base, thumb, .46), UP)
      .socket(`grip_${S}`, `hand_${S}`, plus(plus(wrist, on, .42), [0, -.2, 0]), FRONT, UP).socket(`palm_${S}`, `hand_${S}`, plus(plus(wrist, on, .4), UP, -.17), [0, -1, 0], FRONT);
    J.limb(legOf(S), 'pelvis', m([.54, 1.85, -.02]), m([.6, 1.125, .09]), m([.62, .4, -.04])).bone(`foot_${S}`, `calf_${S}`, m([.62, .4, -.04]), m([.66, .13, .56]), UP).bone(`ball_${S}`, `foot_${S}`, m([.66, .13, .56]), m([.68, .11, .95]), UP)
      .vol(`toe_${S}`, `ball_${S}`, m([.46, .13, .88]), .2, FRONT, UP).socket(`sole_${S}`, `foot_${S}`, m([.64, 0, .2]));
  });
  // What hangs on him: a rope of net floats round his neck, and a torn sail round his hips.
  for (const [n, x] of [['l', .62], ['c', 0], ['r', -.62]] as const) J.bone(`floats_${n}`, 'spine_03', [x * .9, 4.2, .5 - Math.abs(x) * .4], [x * 1.05, 3.78, 1.12 - Math.abs(x) * .55], FRONT);
  for (const [n, a] of LAPPETS) J.pair((S, _s, m) => {
    const x = Math.sin(a), z = Math.cos(a), top = m([x * 1.2, 2.06, z * 1.14 + .06]), mid = m([x * 1.36, 1.66, z * 1.28 + .06]), hem = m([x * 1.45, 1.24, z * 1.36 + .04]), front = m([x, .2, z]);
    J.bone(`sail_${n}_01_${S}`, 'pelvis', top, mid, front).bone(`sail_${n}_02_${S}`, `sail_${n}_01_${S}`, mid, hem, front);
  });
  J.bone('knot', 'pelvis', [1.28, 2.04, .5], [1.42, 1.6, .58], [.8, 0, .6]);
  for (let i = 0; i < 9; i++) { const a = pieceAngle(i), x = Math.sin(a), z = Math.cos(a); J.socket(`socket_piece_0${i + 1}`, 'head_vol', [x * .7, 5.56 + z * .11, .15 + z * .68], [x * .34, .94, z * .34 - .1], [x, -.2, z]); }
  J.socket('socket_band', 'head_vol', [0, 5.55, .15], [0, 1, -.16]).socket('socket_crown', 'head_vol', [0, 5.9, .18]).socket('socket_nape', 'spine_03', [0, 4.3, -.62]).socket('socket_mouth', 'jaw', [0, 4.72, 1], FRONT, UP)
    .socket('socket_belly', 'belly_vol', [0, 2.68, .95], FRONT, UP).socket('socket_navel', 'belly_02', [0, 2.6, 1.92], FRONT, UP).socket('socket_seat', 'pelvis_vol', [0, 1.42, 0]);
  // In the two hinges of an arm that have none yet: a leaf each, which lies as what turns in it does.
  J.pair(S => { for (const [leaf, on] of [['shoulder', 'upperarm'], ['wrist', 'hand']] as const) { const { head, tail, front } = J.table.find(j => j.id === `${on}_${S}`)!; J.vol(`${leaf}_${S}`, `${on}_${S}`, head, .3, plus(tail, head, -1), front); } });
  return J.table;
}
export const KING_JOINTS = joints();

/** How high his hips stand, his ankles over his soles, how far a leg goes before it has to be let out; where the ball of a foot and its heel are from under
 * the ankle (m); and his belly, from its middle to the skin of it: across, forward, up. */
export const KING_MEASURES = { hips: 1.95, ankle: .4, leg: 1.44, ball: .6, heel: -.36, belly: [1.47, 1.5, 1.12] as V3 } as const;
const M = KING_MEASURES;

const { clamp } = THREE.MathUtils;
const PI = Math.PI;
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const v3 = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ---- what he is asked for

export interface FootPose {
  /** `ground`: set down there, and left standing for as long as that will do. `air`: exactly there. */
  on: 'ground' | 'air';
  /** The sole under the ankle (his own space). */
  readonly at: THREE.Vector3;
  yaw: number;
  /** Up on its toes (+), back on its heel (-). */
  pitch: number;
  /** The toes, spread and bent up (+). */
  toes: number;
  /** Which way the knee points (his own space). */
  readonly knee: THREE.Vector3;
}
/** What a hand is on. `free`: its wrist is `at` (his own space). `belly`: its palm lies on it, `at.x` round to his left and `at.y` up (radians), `gap` metres off it.
 * `head`: its palm is `at` in the head's own space. `level`: its palm is `at` a place in the level. `staff`: it holds it, `along` from the butt. */
export type HandOn = 'free' | 'belly' | 'head' | 'level' | 'staff';
export interface HandPose {
  on: HandOn;
  readonly at: THREE.Vector3;
  /** Where the fingers point, and the back of the hand. */
  readonly aim: THREE.Vector3; readonly back: THREE.Vector3;
  /** Which way the elbow points. */
  readonly elbow: THREE.Vector3;
  gap: number; along: number;
  /** 0 flat .. 1 shut; and how many of the three fingers are held out all the same. */
  fist: number; count: number;
  /** How fast it gets there from somewhere else (Hz). */
  hz: number;
}
/** His staff: the point `along` from its butt is `at`, and it points `pitch` over the level (a quarter turn: straight up) and `yaw` to his left; both in his own space, or, `stuck`, in the level's.
 * `flies`: nobody has hold of it, and nothing holds it back. */
export interface StaffPose { stuck: boolean; flies: boolean; readonly at: THREE.Vector3; along: number; pitch: number; yaw: number; bend: number; hz: number; }
export interface KingPose {
  /** Turned so far on top of the way the fight has him facing. */
  spin: number;
  /** The joint his trunk stands on, and how it is turned: forward, to his left, over to his right; and about his own length, for when he lies. */
  readonly hips: THREE.Vector3; pitch: number; yaw: number; roll: number; rock: number;
  /** How low his hips may come when a part of him is held somewhere (m). */
  low: number;
  /** The back over all its length: forward, over to his right, round to his left; and how long it is drawn (1 as he stands). */
  bend: number; sway: number; twist: number; stretch: number;
  /** The head on it: how long the neck is, a nod, over to his right, round to his left. */
  neck: number; nod: number; tilt: number; face: number;
  /** What he looks at (level space), how much of it his head does, and how much his eyes. */
  readonly gaze: THREE.Vector3; look: number; eyes: number;
  readonly foot: Record<Side, FootPose>; readonly hand: Record<Side, HandPose>;
  readonly staff: StaffPose;
  /** Across, forward, up (1 as he stands); and how far his navel is pushed in (m). */
  wide: number; deep: number; tall: number; dent: number;
  /** -1 angry .. 1 surprised; how worried; how far shut each lid is, and the lower one; how far open the mouth; cheeks blown up; eyes going round. */
  brow: number; worry: number; lids: number; squint: number; jaw: number; puff: number; dizzy: number;
  /** The skull, squashed (< 1) or drawn up. */
  skull: number;
  /** The toe he has kicked something with: how much bigger it is. */
  sore: number;
  /** The pieces of his crown: -.2 on end .. 1 lying flat. */
  wilt: number;
  /** How quick his trunk is (1 as ever), and how loose his belly. */
  haste: number;
}
const foot = (): FootPose => ({ on: 'ground', at: v3(), yaw: 0, pitch: 0, toes: 0, knee: v3() });
const hand = (): HandPose => ({ on: 'free', at: v3(), aim: v3(), back: v3(), elbow: v3(), gap: 0, along: 0, fist: .3, count: 0, hz: 2.3 });

/** On his feet, at ease, his arms hanging: what every act begins from. */
export function stand(p: KingPose): KingPose {
  p.spin = p.pitch = p.yaw = p.roll = p.rock = p.bend = p.sway = p.twist = p.nod = p.tilt = p.face = p.dent = p.brow = p.worry = p.squint = p.jaw = p.puff = p.dizzy = p.wilt = p.sore = 0;
  p.stretch = p.neck = p.wide = p.deep = p.tall = p.skull = p.haste = p.look = p.eyes = 1; p.lids = .3; p.low = .85; p.hips.set(0, 1.9, -.05);
  for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1, f = p.foot[S], h = p.hand[S];
    f.on = 'ground'; f.at.set(.72 * s, 0, 0); f.yaw = .26 * s; f.pitch = f.toes = 0; f.knee.set(.35 * s, .1, 1);
    h.on = 'free'; h.at.set(1.95 * s, 2.3, .1); h.aim.set(.25 * s, -.95, .2); h.back.set(s, .25, .1); h.elbow.set(.7 * s, -.25, -.75); h.gap = 0; h.fist = .35; h.count = 0; h.hz = 2.3;
  }
  Object.assign(p.staff, { stuck: false, flies: false, along: 2.7, pitch: PI / 2, yaw: 0, bend: 0, hz: 2.3 }); p.staff.at.set(-1.8, 2.7, .62); return p;
}
const kingPose = (): KingPose => stand({ hips: v3(), gaze: v3(0, 3, 20), foot: { l: foot(), r: foot() }, hand: { l: hand(), r: hand() }, staff: { at: v3() } } as unknown as KingPose);

// ---- getting there

/** Told outright where to be. When that is suddenly somewhere else, the way there is taken up, and runs out. */
class Catch {
  readonly now = v3(); readonly rate = v3();
  private readonly off = v3(); private readonly v = v3(); private readonly to = v3(); private fresh = true;
  /** `cut`: something else is asked for from this step on. `most`: how far it is led in a step at the most, and `cap`: how far it goes in one at all; what is over is made up afterwards. `runs`: how far what is left of the way runs out in one. */
  step(to: THREE.Vector3, dt: number, hz: number, most: number, cut: boolean, keep = 1, cap = Infinity, runs = .14): THREE.Vector3 {
    if (this.fresh) { this.fresh = false; this.off.set(0, 0, 0); this.v.set(0, 0, 0); this.rate.set(0, 0, 0); this.to.copy(to); return this.now.copy(to); }
    const led = to.distanceTo(this.to); if (cut || led > 3 * most) { this.off.subVectors(this.now, to); this.v.copy(this.rate).multiplyScalar(keep); } else if (led > most) this.off.addScaledVector(_a.subVectors(to, this.to), most / led - 1);
    this.to.copy(to); _a.copy(this.now); runOut(this.off, this.v, dt, hz, runs);
    this.now.copy(to).add(this.off); const went = this.now.distanceTo(_a); if (went > cap) { this.now.sub(_a).multiplyScalar(cap / went).add(_a); this.off.subVectors(this.now, to); }
    this.rate.subVectors(this.now, _a).divideScalar(dt); return this.now;
  }
  /** He who holds it has gone from there to here and turned so far, and it with him. */
  carry(from: THREE.Vector3, to: THREE.Vector3, turn: THREE.Quaternion): void { for (const p of [this.now, this.to]) p.sub(from).applyQuaternion(turn).add(to); for (const v of [this.off, this.v, this.rate]) v.applyQuaternion(turn); }
  /** How far it still has to go. */
  get left(): number { return this.off.length(); }
  /** It is there, and nothing led up to it. */
  forget(): void { this.fresh = true; }
  /** What is meant is another point of the same thing: so far off from where this one is, and so far from where it is led. */
  shift(now: THREE.Vector3, to: THREE.Vector3): void { this.now.add(now); this.to.add(to); this.off.subVectors(this.now, this.to); }
  /** It is not quite there, but so far off that. */
  nudge(by: THREE.Vector3): void { this.now.add(by); this.off.add(by); }
  /** It has struck: it is there, and all its way with it is gone. */
  lands(to: THREE.Vector3): void { this.now.copy(to); this.to.copy(to); this.off.set(0, 0, 0); this.v.set(0, 0, 0); this.rate.set(0, 0, 0); }
}
/** The same of a turn. */
class CatchTurn {
  readonly now = new THREE.Quaternion();
  private readonly off = v3(); private readonly v = v3(); private readonly rate = v3(); private readonly to = new THREE.Quaternion(); private fresh = true;
  /** Where it is led. */
  get led(): THREE.Quaternion { return this.to; }
  carry(turn: THREE.Quaternion): void { this.now.premultiply(turn); this.to.premultiply(turn); for (const v of [this.off, this.v, this.rate]) v.applyQuaternion(turn); }
  /** `most`: how far it is led in a step, and `runs`: how far what is left of the way runs out in one. */
  step(to: THREE.Quaternion, dt: number, hz: number, most: number, cut: boolean, keep = 1, runs = .12): THREE.Quaternion {
    if (this.fresh) { this.fresh = false; this.off.set(0, 0, 0); this.v.set(0, 0, 0); this.rate.set(0, 0, 0); this.to.copy(to); return this.now.copy(to); }
    const led = to.angleTo(this.to); if (cut || led > 5 * most) { between(this.now, to, this.off); this.v.copy(this.rate).multiplyScalar(keep); }
    // (what it is led too far in one step is made up afterwards: it is where it was, and that much further)
    else if (led > most) { _q.copy(this.to).slerp(to, most / led).multiply(_r.copy(this.to).invert()).multiply(this.now); between(_q, to, this.off); }
    this.to.copy(to); _q.copy(this.now); runOut(this.off, this.v, dt, hz, runs);
    this.now.copy(to); const a = this.off.length(); if (a > 1e-6) this.now.premultiply(_r.setFromAxisAngle(_a.copy(this.off).divideScalar(a), a)).normalize();
    between(this.now, _q, this.rate).divideScalar(dt); return this.now;
  }
  get left(): number { return this.off.length(); }
  forget(): void { this.fresh = true; }
  lands(to: THREE.Quaternion): void { this.now.copy(to); this.to.copy(to); this.off.set(0, 0, 0); this.v.set(0, 0, 0); this.rate.set(0, 0, 0); }
}
/** Critically damped, down to nothing; no further than `most` in one step. */
function runOut(off: THREE.Vector3, v: THREE.Vector3, dt: number, hz: number, most: number): void {
  const w = PI * 2 * hz, f = Math.exp(-w * dt); _b.copy(v).addScaledVector(off, w).multiplyScalar(dt); _c.copy(off).add(_b).multiplyScalar(f); v.addScaledVector(_b, -w).multiplyScalar(f);
  const go = _c.distanceTo(off); if (go > most) { _c.sub(off).multiplyScalar(most / go); v.copy(_c).divideScalar(dt); off.add(_c); } else off.copy(_c);
  if (off.lengthSq() < 1e-8 && v.lengthSq() < 1e-6) { off.set(0, 0, 0); v.set(0, 0, 0); }
}
/** Turn `now` about a line toward `want`, square to it as they both are: a share of the way, and no more than `most`. */
function about(now: THREE.Vector3, line: THREE.Vector3, want: THREE.Vector3, share: number, most: number): void {
  now.addScaledVector(line, -now.dot(line)); if (now.lengthSq() < 1e-6) now.copy(want); now.normalize(); now.applyAxisAngle(line, clamp(Math.atan2(_b.crossVectors(now, want).dot(line), now.dot(want)) * share, -most, most));
}
/** How far a wrist or an ankle bends that is on nothing (radians): from the first of these on it gives, and it never gets past the second. */
const GIVES = .9, BENDS = 1.3;
/** A hand or a foot under the bone it hangs from, `rest` as it was made: rolled as far as it is asked to be, but no further bent than such a joint goes. */
function loosely(q: THREE.Quaternion, rest: THREE.Quaternion): void {
  _q3.copy(rest).invert().premultiply(q); const c = Math.hypot(_q3.y, _q3.w), bend = 2 * Math.acos(Math.min(1, c)); if (bend < GIVES || c < 1e-4) return;
  _q4.set(0, _q3.y / c, 0, _q3.w / c); _q3.multiply(_q5.copy(_q4).invert()); if (_q3.w < 0) _q3.set(-_q3.x, -_q3.y, -_q3.z, -_q3.w);
  q.copy(_q5.identity().slerp(_q3, (GIVES + (BENDS - GIVES) * Math.tanh((bend - GIVES) / (BENDS - GIVES))) / bend)).multiply(_q4).multiply(rest);
}
/** The turn from `b` to `a`, as an axis times an angle. */
function between(a: THREE.Quaternion, b: THREE.Quaternion, out: THREE.Vector3): THREE.Vector3 {
  _r.copy(b).invert().premultiply(a); if (_r.w < 0) _r.set(-_r.x, -_r.y, -_r.z, -_r.w);
  const sin = Math.hypot(_r.x, _r.y, _r.z), angle = 2 * Math.atan2(sin, _r.w); return out.set(_r.x, _r.y, _r.z).multiplyScalar(sin > 1e-9 ? angle / sin : 2);
}

/** A spring that is not told to go further in one step than it could be seen to. */
class Soft extends Spring {
  private to: number;
  constructor(x: number, private readonly hz: number, private readonly damping: number, private readonly most: number) { super(x); this.to = x; }
  go(to: number, dt: number, haste = 1): number { const most = this.most * Math.min(1.25, haste); this.to += clamp(to - this.to, -most, most); return this.step(this.to, this.hz * haste, this.damping, dt); }
  put(x: number): void { this.set(x); this.to = x; }
}
/** Every number of his body that is on a spring: how fast (Hz), how it settles, and the most it is asked to go in a step. */
const SPRINGS = {
  pitch: [3.1, .62, .07], yaw: [3.1, .62, .1], roll: [3, .6, .07], rock: [2, .5, .05], bend: [3, .52, .1], sway: [2.8, .5, .09], twist: [2.9, .52, .1], stretch: [4, .42, .04], neck: [4.4, .42, .12],
  nod: [3.3, .55, .1], tilt: [3, .52, .1], face: [3.3, .6, .12], wide: [2.7, .26, .06], deep: [2.7, .26, .06], tall: [2.7, .26, .06], dent: [7, .45, .2],
  brow: [9, .75, .3], worry: [8, .8, .3], lids: [13, .9, .22], squint: [11, .9, .3], jaw: [8, .7, .25], puff: [7, .55, .25], dizzy: [4, 1, .1], skull: [5.2, .3, .1], sore: [6, .4, .2], wilt: [2.4, .42, .08],
} as const satisfies Record<string, readonly [number, number, number]>;
type Sprung = keyof typeof SPRINGS;
const SPRUNG = Object.keys(SPRINGS) as Sprung[];
/** Those that go faster when he does. */
const TRUNK: ReadonlySet<Sprung> = new Set<Sprung>(['pitch', 'yaw', 'roll', 'rock', 'bend', 'sway', 'twist', 'stretch', 'nod', 'tilt', 'face']);

/** A foot: where it stands, or where it is on its way to. All of it from the middle of his footing, along the level's axes, but for what is said to be his own. */
interface Print {
  state: 'down' | 'step' | 'air';
  /** Where it was set down last, and how it lies there; how long ago (s). */
  readonly at: THREE.Vector3; yaw: number; since: number;
  /** A step: from where to where, how far through it (0..1), and how long it takes (s). */
  readonly from: THREE.Vector3; readonly goal: THREE.Vector3; fromYaw: number; k: number; span: number;
  /** Through the air (his own space). */
  readonly fly: Catch;
  /** Where the sole of it is now, how it is rocked, and what its toes and its knee do. */
  readonly now: THREE.Vector3; pitch: number; toes: number; curl: number; readonly knee: THREE.Vector3; readonly bend: THREE.Vector3;
  /** The ankle from the hip, and the foot under the shin; and whether the leg has got both to where they should be. */
  readonly leg: THREE.Vector3; readonly bent: THREE.Quaternion; there: boolean; square: boolean;
}
interface Arm {
  /** What it is on (by its number in `HandOn`), and whether it has got hold of it: only then is it expected to keep it. */
  key: number; fast: boolean;
  readonly wrist: Catch; readonly turn: CatchTurn; readonly curl: Spring[];
  /** On his staff: how far from its butt it is asked to be, and is; and which way the back of it is. */
  readonly slide: Spring; on: number; readonly out: THREE.Vector3;
  /** The shoulder, forward and up; the wrist from there; the way the elbow points; the wrist from his feet (all of it his own space). */
  readonly shrug: THREE.Vector2; readonly reach: THREE.Vector3; readonly bend: THREE.Vector3; readonly own: THREE.Vector3;
  /** The hand on its forearm, and in his own space. */
  readonly bent: THREE.Quaternion; readonly face: THREE.Quaternion;
  /** The upper arm under its shoulder and the lower under that; and from the shoulder the wrist and the way the elbow points. */
  readonly up: THREE.Quaternion; readonly low: THREE.Quaternion; readonly arm: THREE.Vector3; readonly pole: THREE.Vector3;
}

/** What of him is held at a place by the fight. */
export type Hold = 'crown' | 'belly' | 'navel';
const HELD: Readonly<Record<Hold, string>> = { crown: 'socket_crown', belly: 'socket_belly', navel: 'socket_navel' };
/** How far from the shoulder a wrist gets with the arm as good as straight (m); and how fast an elbow or a shoulder is led, and a knee or a hip, and either half of an arm turns at all (radians a step). */
const REACH = 2.22, FAST = .165, FAST_LEG = .12, TURNS = .235;
/** Within so much of its full length a leg begins to give out (m). */
const EASY = .07;
/** How near the middle of his belly the bones of a wrist may come (1: its skin), and the shaft of his staff where he has hold of it; and over how much of that it is felt. */
const CLEAR = 1.08, CLEAR_SHAFT = 1.2, SOFT = .07;
/** And how near the middle of it the middle of a lower arm is let. */
const OVER = 1.14;
/** The most his head goes in a step (m), and the places on it that is measured at: its top, its brow and the back of it. */
const HEAD = .22, ROUND_HEAD = ['socket_crown', 'socket_piece_01', 'socket_piece_05', 'socket_piece_09'] as const;
/** He may sway so far off it (m). */
const SWAY = .06;

export class KingRig {
  readonly set = new BoneSet(planRig(KING_JOINTS));
  readonly pose = kingPose();
  /** Set by the act for this step: he is striking, and his hands are not held back; or stamping, and his feet are not; the blow that was led up to lands in it; a new act has begun; his feet stand still while he goes on. */
  strike = false; stamp = false; lands = false; fresh = false; walks = false;
  /** How the thing he stands on slopes: up toward +X, up toward +Z. */
  readonly slope = new THREE.Vector2();
  /** What is held, and where (level space). */
  hold: Hold | null = null; readonly holdAt = v3();
  /** His staff as it is: its butt, how it is turned, and how far the middle of it bows out of the line between its two ends (m, along its own X and Z). */
  readonly staff = { butt: v3(), turn: new THREE.Quaternion(), bow: new THREE.Vector2() };

  private readonly at = v3(); private readonly was = v3(); private heading = 0;
  private readonly r = new THREE.Quaternion(); private readonly back = new THREE.Quaternion();
  private readonly hips = new Spring3(); private readonly hipsTo = v3();
  private readonly s = Object.fromEntries(SPRUNG.map(k => [k, new Soft(['stretch', 'neck', 'wide', 'deep', 'tall', 'skull'].includes(k) ? 1 : 0, SPRINGS[k][0], SPRINGS[k][1], SPRINGS[k][2])])) as Record<Sprung, Soft>;
  private spin = 0; private readonly spun = v3(); private readonly spinV = v3(); private spinTo = 0; private spinning = 0;
  private readonly prints: Record<Side, Print>; private readonly arms: Record<Side, Arm>;
  private readonly shaft = new Catch(); private readonly shaftTurn = new CatchTurn(); private along = 0; private faced = 0; private readonly bow = [new Spring(), new Spring()] as const; private readonly mid = v3(); private readonly midV = v3();
  private heldFor = 0; private readonly heldOff = v3(); private holding: Hold | null = null;
  // Looking about: how far round and up his head goes for it, and his eyes on top of that.
  private readonly lookX = new Spring(); private readonly lookY = new Spring(); private readonly eyeX = new Spring(); private readonly eyeY = new Spring(); private dizzy = 0; private blink = 1.7; private shut = 0; private lid = 0; private seed = 0x3e7;
  // What hangs, and comes after.
  private readonly belly = new Spring3(); private readonly drum = new Spring(); private readonly anchor = v3(); private readonly anchorV = v3(); private readonly bob = new Spring(); private rootV = 0;
  private readonly chest = v3(); private readonly chestV = v3(); private readonly floats = [new Spring(), new Spring()]; private readonly ears = [new Spring(), new Spring()]; private readonly headV = v3(); private readonly headP = v3();
  private readonly cloths = Array.from({ length: LAPPETS.length * 2 + 1 }, () => new Spring()); private readonly hipV = v3(); private readonly hipP = v3();
  private sunk = 0; private readonly before: number[] = []; private readonly hipsWas = v3(); private readonly head_ = ROUND_HEAD.map(() => v3());
  private first = true;

  // ---- for whoever wants to know how well he keeps to what he is told

  /** Which way he faces, spun round and all. */
  get facing(): number { return this.heading; }
  /** In the last step he struck, or came down on his feet. */
  struck = false; stamped = false;
  /** A foot that is down, and where the sole of it is. */
  standing(S: Side): boolean { return this.prints[S].state === 'down'; }
  sole(S: Side, out: THREE.Vector3): THREE.Vector3 { return out.copy(this.prints[S].now).add(this.at); }
  /** How far a foot that is down is from where it was put (m). */
  offPrint(S: Side): number { return this.set.socket(`foot_${S}`, _a).distanceTo(this.ankle(S, _b)); }
  /** Where the head of his staff is. */
  head(out: THREE.Vector3): THREE.Vector3 { return this.onStaff(STAFF_HEAD, out); }
  /** How far a hand that holds the staff is off it (m), or null; and how far a palm is off his belly. */
  offStaff(S: Side): number | null { const a = this.arms[S]; return a.key === 4 && a.fast ? this.set.socket(`grip_${S}`, _a).distanceTo(this.onStaff(a.on, _b)) : null; }
  offBelly(S: Side): number { const { set } = this, [a, b, c] = M.belly, i = set.id('belly_vol'), k = set.s[i], p = set.socket(`palm_${S}`, _a).sub(set.p[i]).applyQuaternion(_q.copy(set.q[i]).invert());
    return Math.abs(Math.hypot(p.x / (a * k.x), p.y / (b * k.y), p.z / (c * k.z)) - 1) * 1.3 - this.s.dent.x; }

  /** How flat the pieces of his crown lie, and how his skull is squashed, as it is now. */
  get wilted(): number { return this.s.wilt.x; }
  get skull(): number { return this.s.skull.x; }

  constructor() {
    const print = (): Print => ({ at: v3(), yaw: 0, state: 'down', k: 1, span: .2, from: v3(), goal: v3(), fromYaw: 0, since: 1, fly: new Catch(), now: v3(), pitch: 0, toes: 0, curl: 0, knee: v3(), bend: v3(), leg: v3(0, -1, 0), there: true, square: true, bent: new THREE.Quaternion() });
    const arm = (): Arm => ({ wrist: new Catch(), turn: new CatchTurn(), bend: v3(), reach: v3(0, -1, 0), shrug: new THREE.Vector2(), key: -1, curl: Array.from({ length: 4 }, () => new Spring(.3)), slide: new Spring(), out: v3(1),
      bent: new THREE.Quaternion(), face: new THREE.Quaternion(), up: new THREE.Quaternion(), low: new THREE.Quaternion(), arm: v3(), pole: v3(), on: 0, own: v3(), fast: true });
    this.prints = { l: print(), r: print() }; this.arms = { l: arm(), r: arm() };
  }

  /** A slap on his belly, or something coming down on it: it goes in, and rings (1: as hard as he slaps it himself). */
  slap(power: number): void { this.s.dent.kick(5.5 * power); this.drum.kick(3.4 * power); this.belly.v.z -= 1.6 * power; this.belly.v.y -= .8 * power; }
  /** His staff is hit, and hums. */
  twang(power: number): void { this.bow[0].kick(power * 3); this.bow[1].kick(power * 2); }
  /** The whole of him is knocked down, or up (m/s). */
  jolt(v: number): void { this.bob.kick(v); this.belly.v.y += v * .8; }

  /** As he is asked to be, with nothing behind him. */
  cut(at: THREE.Vector3, yaw: number): void { this.set.snap(); this.first = true; this.step(1 / 60, at, yaw); this.first = true; this.step(1 / 60, at, yaw); this.set.snap(); }

  step(dt: number, at: THREE.Vector3, yaw: number): void {
    const { set, pose: p, s, first } = this; this.was.copy(first ? at : this.at); this.at.copy(at); set.begin();
    if (first) { this.holding = null; this.heldOff.set(0, 0, 0); this.heldFor = this.sunk = this.shut = this.dizzy = 0; this.blink = 1.7; this.seed = 0x3e7; this.lookX.set(0); this.lookY.set(0); for (const S of SIDES) { this.arms[S].reach.set(0, -1, 0); this.prints[S].curl = 0; } }
    // Where he faces. A turn that is broken off goes on round to where he is to face now, the short way.
    const { spun, spinV } = this, last = this.spin; if (first) { spun.set(0, 0, 0); spinV.set(0, 0, 0); this.spinning = 0; } else if (this.fresh || Math.abs(wrap(p.spin - this.spinTo)) > .4) { spun.x = wrap(this.spin - p.spin); spinV.x = this.spinning; }
    this.spinTo = p.spin; runOut(spun, spinV, dt, 1.7, .2); this.spin = p.spin + spun.x; if (!first) { const go = wrap(this.spin - last), over = go - clamp(go, -.28, .28); spun.x -= over; this.spin -= over; } if (!first) this.spinning = clamp(wrap(this.spin - last) / dt, -9, 9);
    this.heading = yaw + this.spin; this.r.setFromAxisAngle(_Y, this.heading); this.back.copy(this.r).invert();
    set.place('root', at, this.r);

    SPRUNG.forEach((k, i) => { this.before[i] = s[k].x; if (first) s[k].put(p[k]); else s[k].go(p[k], dt, TRUNK.has(k) ? p.haste : 1); }); this.hipsWas.copy(this.hips.x); const bobWas = this.bob.x;
    // His weight: when what he stands on drops, or comes up at him, his hips are late for it.
    const v = (at.y - this.was.y) / dt; if (first) { this.bob.set(0); this.rootV = 0; } else { this.bob.kick(clamp(this.rootV - v, -7, 7) * .3); this.rootV = v; }
    this.bob.x = clamp(this.bob.step(0, 2.8, .5, dt), -.4, .3);
    if (first) { this.hipsTo.copy(p.hips); this.hips.set(p.hips); } else { _a.copy(p.hips).sub(this.hipsTo); const most = .088 * Math.min(1.25, p.haste); if (_a.length() > most) _a.setLength(most); this.hipsTo.add(_a); this.hips.step(this.hipsTo, 4.2 * p.haste, .68, dt); }

    const { lookX, lookY } = this, lookedX = lookX.x, lookedY = lookY.x; this.feet(dt); const hips = _h.copy(this.hips.x); hips.y += this.bob.x; this.stands(hips, dt); this.trunk(hips); this.looks(dt);
    // However hard he is hit, his head does not go further in a step than can be seen: all of him that moves it is held back together.
    const went = first ? 0 : Math.max(...ROUND_HEAD.map((n, i) => _a.copy(set.at(n)).sub(at).applyQuaternion(this.back).distanceTo(this.head_[i])));
    if (went > HEAD) {
      const k = HEAD / went, less = (of: Spring, was: number): void => { of.x = was + (of.x - was) * k; of.v *= k; };
      SPRUNG.forEach((n, i) => { if (TRUNK.has(n) || n === 'neck' || n === 'skull') less(s[n], this.before[i]); }); less(this.bob, bobWas); less(lookX, lookedX); less(lookY, lookedY);
      this.hips.x.lerpVectors(this.hipsWas, this.hips.x, k); this.hips.v.multiplyScalar(k); hips.copy(this.hips.x); hips.y += this.bob.x; this.stands(hips); this.trunk(hips);
    }
    ROUND_HEAD.forEach((n, i) => this.head_[i].copy(set.at(n)).sub(at).applyQuaternion(this.back)); this.holds(dt, hips);
    this.gut(dt); this.legs(); this.pole(dt); this.arm('r', dt); this.arm('l', dt); this.face(dt); this.hangs(dt);
    set.commit(); this.struck = this.strike; this.stamped = this.stamp; this.fresh = this.strike = this.stamp = this.lands = this.walks = this.first = false;
  }

  // ---- the ground he stands on

  /** What is between the middle of his footing and a point of his own space, along the level's axes. */
  private out(p: THREE.Vector3, to: THREE.Vector3): THREE.Vector3 { return to.copy(p).applyQuaternion(this.r); }

  private feet(dt: number): void {
    const { pose, prints, first } = this; let next: Side | null = null, worst = 1;
    for (const S of SIDES) {
      const f = pose.foot[S], o = prints[S], to = this.out(f.at, _a), yaw = this.heading + f.yaw; o.since += dt;
      if (first) { o.state = f.on === 'air' ? 'air' : 'down'; o.at.copy(to); o.now.copy(to); o.yaw = yaw; o.pitch = f.pitch; o.toes = f.toes; o.knee.copy(f.knee); o.fly.forget(); o.since = 1; }
      const near = 1 - Math.exp(-dt * 16); o.pitch += clamp((f.pitch - o.pitch) * near, -.2, .2); o.toes += (f.toes - o.toes) * near; o.knee.lerp(f.knee, near);
      if (f.on === 'air') {
        // (his own space, so that it goes round with him)
        if (o.state !== 'air') { o.fly.forget(); o.fly.step(_b.copy(o.now).applyQuaternion(this.back), dt, 1, 1, false); }
        o.now.copy(o.fly.step(f.at, dt, 2.6, this.stamp ? 9 : .19, this.fresh || o.state !== 'air')).applyQuaternion(this.r); o.yaw += clamp(wrap(yaw - o.yaw) * near, -.25, .25); o.state = 'air'; continue;
      }
      // (he has come down on it: it is there)
      if (o.state === 'air') { if (this.stamp && o.now.distanceTo(to) < .5) { o.state = 'down'; o.at.copy(to); o.yaw = yaw; o.since = 0; } else this.lift(o, to, .1); }
      if (o.state === 'step') {
        // (it is on its way to one place: where he wants it may change, but it does not fly off after that)
        _b.subVectors(to, o.goal); if (_b.length() > .1) _b.setLength(.1); o.goal.add(_b);
        o.k = Math.min(1, o.k + dt / o.span); const e = o.k * o.k * (3 - 2 * o.k); o.now.lerpVectors(o.from, o.goal, e);
        o.now.y = THREE.MathUtils.lerp(o.from.y, this.rise(o.goal), e) + Math.min(.26, .1 + .3 * o.from.distanceTo(o.goal)) * Math.sin(PI * o.k) ** 2; o.yaw = o.fromYaw + wrap(yaw - o.fromYaw) * e;
        if (o.k >= 1 && o.there) { o.state = 'down'; o.at.copy(o.goal); o.since = 0; }
      }
      if (o.state === 'down') {
        if (this.walks) { o.at.x -= this.at.x - this.was.x; o.at.z -= this.at.z - this.was.z; }
        o.now.copy(o.at); o.now.y += this.rise(o.at);
        // How badly it stands: at 1 it has to be taken up; and one that has only been left a little askew, once there is time.
        const askew = Math.hypot(o.at.x - to.x, o.at.z - to.z) / .4 + Math.abs(wrap(o.yaw - yaw)) / .6, quiet = o.since > .35 && prints[S === 'l' ? 'r' : 'l'].since > .22 && !this.walks;
        if (askew > worst || (quiet && askew > .3 && worst <= 1 && !next)) { worst = Math.max(1, askew); next = S; }
      }
    }
    if (next) { const o = prints[next], other = prints[next === 'l' ? 'r' : 'l']; if (other.state !== 'step' || other.k > .7) this.lift(o, this.out(pose.foot[next].at, _a), .15); }
  }
  private lift(o: Print, to: THREE.Vector3, least: number): void { o.state = 'step'; o.k = 0; o.from.copy(o.now); o.goal.copy(to); o.fromYaw = o.yaw; o.span = clamp(o.now.distanceTo(to) / 6.5, least, .36); }
  /** How much higher what he stands on is there. */
  private rise(p: THREE.Vector3): number { return p.x * this.slope.x + p.z * this.slope.y; }
  /** The ankle over a foot, however it is rocked: over its ball, or on its heel. */
  private ankle(S: Side, out: THREE.Vector3): THREE.Vector3 {
    const o = this.prints[S], z = o.pitch > 0 ? M.ball : M.heel, c = Math.cos(o.pitch), n = Math.sin(o.pitch); out.set(0, M.ankle * c + z * n, z + M.ankle * n - z * c); return out.applyAxisAngle(_Y, o.yaw).add(o.now).add(this.at);
  }

  /** No higher than his legs let him: he goes down before a foot is dragged, and comes up again by and by when it is let go. */
  private stands(hips: THREE.Vector3, dt = 0): void {
    let low = 0; const { pitch, yaw, roll } = this.s; _q.setFromEuler(_e.set(pitch.x, yaw.x, roll.x, 'YXZ'));
    for (const S of SIDES) {
      if (this.prints[S].state === 'air') continue;
      const s = S === 'l' ? 1 : -1, ankle = this.ankle(S, _a).sub(this.at).applyQuaternion(this.back), joint = _b.set(.54 * s, -.1, .03).applyQuaternion(_q),
        flat = Math.min(M.leg * .96, Math.hypot(hips.x + joint.x - ankle.x, hips.z + joint.z - ankle.z)), top = ankle.y + Math.sqrt(M.leg ** 2 - flat ** 2) - joint.y;
      low = Math.max(low, EASY * Math.log(1 + Math.exp((hips.y - top) / EASY)) * (this.prints[S].state === 'step' ? this.prints[S].k ** 3 : 1)); // (one that is on its way down has a say in it as it gets there)
    }
    if (dt) this.sunk = this.first ? low : Math.min(this.sunk + .1, Math.max(low, this.sunk - Math.max(.012, this.sunk * .16))); hips.y -= dt ? this.sunk : low;
  }

  private trunk(hips: THREE.Vector3): void {
    const { set, s } = this, k = s.stretch.x, thin = 1 / Math.sqrt(Math.max(.4, k)), n = s.neck.x, h = Math.max(.35, s.skull.x), broad = 1 / Math.sqrt(h);
    set.place('pelvis', _a.copy(hips).applyQuaternion(this.r).add(this.at), _q.setFromEuler(_e.set(s.pitch.x, s.yaw.x, s.roll.x, 'YXZ')).multiply(_r.setFromAxisAngle(_Y, s.rock.x)).premultiply(this.r).multiply(set.plan.turned[set.id('pelvis')]));
    set.turn('spine_01', s.bend.x * .3, s.twist.x * .3, s.sway.x * .3); set.turn('spine_02', s.bend.x * .35, s.twist.x * .35, s.sway.x * .35, k); set.turn('spine_03', s.bend.x * .35, s.twist.x * .35, s.sway.x * .35, k);
    set.turn('neck_01', (s.nod.x + this.lookY.x) * .4, (s.face.x + this.lookX.x) * .42, s.tilt.x * .4, k * (.6 + .4 * n)); set.turn('head', (s.nod.x + this.lookY.x) * .6, (s.face.x + this.lookX.x) * .58, s.tilt.x * .6, n);
    set.swell('pelvis_vol', thin, k, thin); set.swell('chest_vol', thin, k, thin); set.swell('head_vol', broad, h, broad);
  }

  /** The head goes to what he looks at, as far as a neck does; the eyes do the rest. */
  private looks(dt: number): void {
    const { set, pose: p, s, first } = this, head = set.at('head'); let x = 0, y = 0;
    if (p.look > .01 || p.eyes > .01) { _q.copy(set.way('spine_03')).multiply(set.plan.undone[set.id('spine_03')]).invert(); const to = _a.copy(p.gaze).sub(head).setY(p.gaze.y - head.y - .5).applyQuaternion(_q); x = Math.atan2(to.x, to.z); y = -Math.atan2(to.y, Math.hypot(to.x, to.z)); }
    // (what is behind him he does not turn to and fro for)
    if (Math.abs(x) > 2.4) x = Math.sign(this.lookX.x || x) * 2.4;
    const tx = clamp(x, -1.1, 1.1) * p.look, ty = clamp(y, -.6, .75) * p.look * .45; // (it is his eyes that go down: a king keeps his chin up)
    if (first) { this.lookX.set(tx); this.lookY.set(ty); } else { this.lookX.step(tx, 2.5, .66, dt); this.lookY.step(ty, 2.5, .66, dt); }
    const ex = clamp(x - this.lookX.x - s.face.x, -.62, .62) * p.eyes, ey = clamp(y - this.lookY.x - s.nod.x, -.5, .5) * p.eyes; this.dizzy += dt * 9;
    const { eyeX, eyeY } = this; if (first) { eyeX.set(ex); eyeY.set(ey); } else { eyeX.step(eyeX.x + clamp(ex - eyeX.x, -.45, .45), 7, .95, dt); eyeY.step(eyeY.x + clamp(ey - eyeY.x, -.45, .45), 7, .95, dt); }
    set.turn('neck_01', (s.nod.x + this.lookY.x) * .4, (s.face.x + this.lookX.x) * .42, s.tilt.x * .4, s.stretch.x * (.6 + .4 * s.neck.x)); set.turn('head', (s.nod.x + this.lookY.x) * .6, (s.face.x + this.lookX.x) * .58, s.tilt.x * .6, s.neck.x);
  }

  /** Where the fight says a part of him is held, there it is: his hips are brought under it. He sways about it by a hand's breadth. */
  private holds(dt: number, hips: THREE.Vector3): void {
    const { hold, heldOff: off, first } = this; if (hold) { if (hold !== this.holding) this.heldFor = 0; this.holding = hold; } if (!this.holding) return; this.heldFor += dt;
    if (this.holding !== 'crown') this.paunch(0); const at = _a.copy(this.set.at(HELD[this.holding])), want = _d.set(0, 0, 0);
    if (hold) { want.subVectors(this.holdAt, at); const free = want.length(); want.multiplyScalar(free > 1e-6 ? 1 - SWAY * Math.tanh(free / SWAY) / free : 0); if (!first && this.heldFor < .22 && free > .7) want.setLength(.7 * this.heldFor / .22); }
    // (as he comes down he is not there yet, and the rest of the way is made up as fast as it can be seen)
    if (first) off.copy(want); else { _b.subVectors(want, off).multiplyScalar(1 - Math.exp(-dt * (hold ? this.heldFor > .35 ? 50 : 24 : 6))); if (_b.length() > .08) _b.setLength(.08); off.add(_b); if (!hold && off.lengthSq() < 1e-6) { off.set(0, 0, 0); this.holding = null; } }
    const y = hips.y; hips.add(_b.copy(off).applyQuaternion(this.back)); hips.y = Math.max(hips.y, Math.min(y, this.pose.low)); this.stands(hips); this.trunk(hips);
  }

  // ---- his belly

  /** As it lies now, on the trunk as it is. `loose`: 0, and it is where it would be if it hung still. */
  private paunch(loose = 1): void {
    const { set, s } = this, b = _d.copy(this.belly.x).multiplyScalar(loose), r = this.drum.x * loose, wide = s.wide.x + .5 * r - .12 * b.z, deep = s.deep.x - .22 * r + .3 * b.z, tall = s.tall.x - .42 * r + .16 * b.y,
      rest = set.plan.rest[set.id('belly_02')].p.y, vol = set.plan.rest[set.id('belly_vol')].p.y;
    set.turn('belly_01', -b.y * .42, b.x * .34, -b.x * .1); const from = set.at('belly_01'); _q.copy(set.way('spine_01')).multiply(set.plan.undone[set.id('spine_01')]); _r.copy(set.way('belly_01')); set.place('belly_01', _b.set(b.x * .55, b.y * .55, b.z * .3).applyQuaternion(_q).add(from), _r);
    set.swell('belly_vol', clamp(wide, .55, 1.6), clamp(deep, .45, 1.5), clamp(tall, .55, 1.5));
    set.turn('belly_02', 0, 0, 0, (vol + (rest - vol) * clamp(deep, .45, 1.5) - s.dent.x * loose) / rest);
  }
  private gut(dt: number): void {
    const { set, belly, anchor, anchorV, first } = this; set.point('spine_01', 0, .3, .8, _a);
    if (first) { belly.set(_b.set(0, 0, 0)); this.drum.set(0); anchorV.set(0, 0, 0); }
    else {
      // What the trunk does, it does a little later, and goes on doing.
      _b.subVectors(_a, anchor).divideScalar(dt); _c.subVectors(_b, anchorV); anchorV.copy(_b); _q.copy(set.way('spine_01')).multiply(set.plan.undone[set.id('spine_01')]).invert(); _c.applyQuaternion(_q); if (_c.length() > 5) _c.setLength(5);
      belly.v.addScaledVector(_c, -.62);
      // (upside down, or on its back, it lies another way)
      _d.set(0, -1, 0).applyQuaternion(_q); _d.set(_d.x, _d.y + 1, _d.z).multiplyScalar(.13); belly.step(_d, 2.3, .2, dt); const far = belly.x.length(), most = this.hold && this.hold !== 'crown' ? Math.max(.07, .42 - 2.4 * this.heldFor) : .42; // (what is held is brought to rest, and not stopped)
      if (far > most) { belly.x.multiplyScalar(most * (1 + .4 * Math.tanh((far - most) / most / .4)) / far); belly.v.multiplyScalar(.8); }
      this.drum.step(0, 3.1, .13, dt); this.drum.x = clamp(this.drum.x, -.32, .32);
    }
    anchor.copy(_a); this.paunch();
  }
  /** A place on the skin of it, `gap` off it: round to his left and up (radians); and which way that is out of it. */
  onBelly(round: number, up: number, gap: number, at: THREE.Vector3, out: THREE.Vector3): void {
    const { set } = this, [a, b, c] = M.belly, i = set.id('belly_vol'), k = set.s[i]; const x = -Math.sin(round) * Math.cos(up), y = Math.cos(round) * Math.cos(up), z = Math.sin(up);
    // (deep in where it is pushed in)
    const pit = Math.exp(-((round * a) ** 2 + (up * c + .1) ** 2) / .55) * this.s.dent.x * .8;
    set.point('belly_vol', x * a, y * b, z * c, at); out.set(x / (a * k.x), y / (b * k.y), z / (c * k.z)).normalize().applyQuaternion(set.way('belly_vol')); at.addScaledVector(out, gap - pit);
  }

  /** Out of his belly with it, by the nearest way, and rather before him than behind him. */
  private clears(p: THREE.Vector3, near = CLEAR): THREE.Vector3 {
    const { set } = this, [a, b, c] = M.belly, { x, y, z } = set.s[set.id('belly_vol')], way = set.way('belly_vol'), mid = set.at('belly_vol'), at = _d.copy(p).sub(mid).applyQuaternion(_q4.copy(way).invert());
    at.set(at.x / (a * x), at.y / (b * y), at.z / (c * z)); const f = at.length(), over = f - near + SOFT; if (over > 2 * SOFT) return p;
    at.y += .5 * Math.max(0, 1 - f); at.setLength(near + Math.max(0, over) ** 2 / (4 * SOFT)); return p.copy(at.set(at.x * a * x, at.y * b * y, at.z * c * z).applyQuaternion(way)).add(mid);
  }

  /** Which way the elbow points of an arm that is asked to have it at `elbow`: where the lower half of it would lie in his belly it goes over that, or round it. */
  private over(arm: Limb, wrist: THREE.Vector3, elbow: THREE.Vector3): THREE.Vector3 {
    const { set, back } = this, { rest } = set.plan, [a, b, c] = M.belly, { x, y, z } = set.s[set.id('belly_vol')], way = _q4.copy(set.way('belly_vol')).premultiply(back), undo = _q3.copy(way).invert(), mid = _o1.copy(set.at('belly_vol')).sub(this.at).applyQuaternion(back),
      from = _o2.copy(set.at(arm.upper)).sub(this.at).applyQuaternion(back), to = _o3.copy(wrist).sub(this.at).applyQuaternion(back), on = _o4.subVectors(to, from), long = on.length(), upper = rest[set.id(arm.lower)].p.y, lower = rest[set.id(arm.end)].p.y,
      near = clamp((upper ** 2 + long ** 2 - lower ** 2) / (2 * upper * Math.max(.1, long)), -upper, upper), wide = Math.sqrt(upper ** 2 - near ** 2), w = _o5.copy(elbow); on.normalize();
    for (let n = 0; n < 3; n++) {
      w.addScaledVector(on, -w.dot(on)); if (w.lengthSq() < 1e-6) return elbow; w.normalize();
      const at = _o6.copy(from).addScaledVector(on, near).addScaledVector(w, wide).add(to).multiplyScalar(.5).sub(mid).applyQuaternion(undo); at.set(at.x / (a * x), at.y / (b * y), at.z / (c * z)); const less = OVER - at.length(); if (less <= 0) break;
      w.addScaledVector(at.set(at.x / (a * x), at.y / (b * y), at.z / (c * z)).normalize().applyQuaternion(way), 2.4 * less);
    }
    return w;
  }

  // ---- limbs

  /** Which way an elbow or a knee points: where it is asked to, but never round there faster than it could be seen to go. (What is asked for may lie right along
   * the limb, and then the least thing would throw it to the other side.) */
  private points(limb: Limb, to: THREE.Vector3, want: THREE.Vector3, now: THREE.Vector3): THREE.Vector3 {
    const u = _c.copy(to).sub(this.set.at(limb.upper)).applyQuaternion(this.back).normalize(), w = _d.copy(want).addScaledVector(u, -want.dot(u)), clear = w.length() / Math.max(1e-6, want.length()); if (clear > 1e-4) w.normalize();
    if (this.first) now.copy(w); else about(now, u, w, .3 * Math.min(1, clear * 2.5), .09); return _b.copy(now).applyQuaternion(this.r);
  }
  /** The end of a limb goes no faster than the joints of it may turn; `now` is where it is from the upper one (his own space). What is over is made up later. */
  private eased(limb: Limb, to: THREE.Vector3, now: THREE.Vector3, free: boolean, quick: number): THREE.Vector3 {
    const { rest } = this.set.plan, root = this.set.at(limb.upper), want = _a.copy(to).sub(root).applyQuaternion(this.back), far = want.length(); if (this.first || free) { now.copy(want); return to; }
    const a = rest[this.set.id(limb.lower)].p.y, b = rest[this.set.id(limb.end)].p.y, was = Math.max(.05, now.length()), c = clamp((a * a + b * b - was * was) / (2 * a * b), -1, 1), room = quick * a * b * Math.max(.3, Math.sqrt(1 - c * c)) / Math.max(.4, was);
    const turn = now.angleTo(want), most = Math.min(quick, quick * 1.5 / Math.max(.6, was + .4));
    if (turn > most) { _b.crossVectors(now, want).normalize(); want.copy(now).applyAxisAngle(_b, most); } now.copy(want.setLength(clamp(far, was - room, was + room))); return to.copy(now).applyQuaternion(this.r).add(root);
  }

  private legs(): void {
    const { set } = this;
    for (const S of SIDES) {
      const o = this.prints[S], fly = o.state === 'air'; this.ankle(S, _d);
      // (a knee points half way between where he faces and where the foot does)
      const leg = legOf(S), ankle = _w1.copy(_d); if (o.state === 'down') o.leg.copy(ankle).sub(set.at(leg.upper)).applyQuaternion(this.back);
      else { this.eased(leg, ankle, o.leg, this.stamp, FAST_LEG); o.there = ankle.distanceTo(_d) < .02 && o.square; } set.limb(leg, ankle, this.points(leg, ankle, _w2.copy(o.knee).applyAxisAngle(_Y, fly ? 0 : .5 * wrap(o.yaw - this.heading)), o.bend), 1.16);
      _q.setFromEuler(_e.set(o.pitch, 0, 0)).premultiply(_r.setFromAxisAngle(_Y, o.yaw)); if (!fly) _q.premultiply(_r.setFromEuler(_e.set(-this.slope.y, 0, this.slope.x)));
      const calf = _r.copy(set.way(leg.lower)), on = _q.multiply(set.plan.turned[set.id(`foot_${S}`)]).premultiply(_q2.copy(calf).invert()); if (fly) loosely(on, set.plan.rest[set.id(`foot_${S}`)].q);
      const by = on.angleTo(o.bent), most = fly ? .15 : .24; o.square = by < most;
      if (this.first || o.state === 'down' || this.stamp || o.square) o.bent.copy(on); else o.bent.slerp(on, most / by); set.face(`foot_${S}`, _q.copy(calf).multiply(o.bent));
      o.curl += clamp(Math.max(0, o.pitch) * (fly ? .4 : 1) + o.toes - o.curl, -.2, .2); set.hinge(`ball_${S}`, o.curl); if (S === 'r') { const k = 1 + Math.max(0, this.s.sore.x); set.swell('toe_r', k, k, k); }
    }
  }

  /** His staff, wherever it is held or stuck: by the place on it that he has hold of, or that is fast. */
  private pole(dt: number): void {
    const { pose: { staff: f }, staff, r, strike, lands, shaft, shaftTurn } = this, c = Math.cos(f.pitch), yaw = f.yaw + (f.stuck ? 0 : this.heading), cut = this.fresh && !lands;
    const hand = this.arms.r, along = !f.stuck && this.pose.hand.r.on === 'staff' && hand.key === 4 ? hand.slide.x : f.along;
    // (what is in his hand goes and turns with him)
    if (!f.stuck && !this.first) { _r.setFromAxisAngle(_Y, wrap(this.heading - this.faced)); shaft.carry(this.was, this.at, _r); shaftTurn.carry(_r); } this.faced = this.heading;
    lay(_q2, _a.set(Math.sin(yaw) * c, Math.sin(f.pitch), Math.cos(yaw) * c), _b.set(-Math.cos(yaw), 0, Math.sin(yaw))); const at = _w1.copy(f.at); if (!f.stuck) at.applyQuaternion(r).add(this.at);
    at.addScaledVector(_c.copy(_a).normalize(), along - f.along); // (it turns about the hand that holds it)
    if (!this.first && Math.abs(along - this.along) > 1e-6) shaft.shift(_a.set(0, along - this.along, 0).applyQuaternion(shaftTurn.now), _b.set(0, along - this.along, 0).applyQuaternion(shaftTurn.led));
    // (one that comes back to him from far away was never seen to: it is simply in his hand)
    if (this.first || (cut && shaft.now.distanceTo(at) > 14)) { shaft.forget(); shaftTurn.forget(); } else if (lands) { shaft.lands(at); shaftTurn.lands(_q2); }
    const free = strike || f.flies; this.along = along; shaftTurn.step(_q2, dt, f.hz, free ? 9 : f.stuck ? .05 : .13, cut, strike ? 0 : 1, f.stuck && !f.flies ? .055 : .12); shaft.step(at, dt, f.hz, free ? 9 : .24, cut, strike ? 0 : 1, free ? Infinity : .17);
    staff.turn.copy(shaftTurn.now); const on = _a.set(0, 1, 0).applyQuaternion(staff.turn), held = _w1.copy(shaft.now);
    // (where he has hold of it, it goes round his belly)
    if (!f.stuck && !strike) { const grip = _w2.copy(held).addScaledVector(on, (hand.key === 4 ? hand.on : along) - along); held.sub(grip).add(this.clears(grip, CLEAR_SHAFT)); } staff.butt.copy(held).addScaledVector(on, -along);
    // It is stiff and long: swung, stopped or let go of, it bows, and hums until that is over. Its two ends stay where they are.
    const [bx, bz] = this.bow, mid = _c.copy(staff.butt).addScaledVector(on, STAFF_LONG / 2), k = _q.copy(staff.turn).invert();
    if (this.first) { bx.set(0); bz.set(0); this.midV.set(0, 0, 0); }
    else {
      _d.subVectors(mid, this.mid).divideScalar(dt); _b.subVectors(_d, this.midV); this.midV.copy(_d); if (_b.length() > 14) _b.setLength(14); _b.applyQuaternion(k);
      bx.kick(-_b.x * .3); bz.kick(-_b.z * .3); bx.step(f.bend, 5.2, .11, dt); bz.step(0, 5.2, .11, dt); bx.x = clamp(bx.x, -.3, .3); bz.x = clamp(bz.x, -.3, .3);
    }
    this.mid.copy(mid); staff.bow.set(bx.x, bz.x);
  }
  /** A place on his staff, so far from its butt. */
  onStaff(along: number, out: THREE.Vector3): THREE.Vector3 { const { butt, turn, bow } = this.staff, k = 4 * along * (STAFF_LONG - along) / STAFF_LONG ** 2; return out.set(bow.x * k, along, bow.y * k).applyQuaternion(turn).add(butt); }

  private arm(S: Side, dt: number): void {
    const { set, pose, staff, r, back } = this, s = S === 'l' ? 1 : -1, h = pose.hand[S], a = this.arms[S], W = _w1, Q = _q1, clavicle = `clavicle_${S}`, arm = armOf(S);
    // The shoulder goes with the arm: up when it is raised, forward when it reaches across him, and further the longer the way is.
    set.carry(clavicle); _q.copy(set.way('spine_03')).multiply(set.plan.undone[set.id('spine_03')]).invert(); const to = _a.copy(a.reach).applyQuaternion(r).applyQuaternion(_q), far = clamp((to.length() - 1.7) / .8, 0, 1); to.normalize();
    const y = -s * clamp((to.z * .5 - to.x * s * .28) * (.35 + .65 * far), -.3, .5), z = s * clamp((to.y * .5 + .16) * (.4 + .6 * far), -.12, .5); if (this.first) a.shrug.set(y, z);
    else a.shrug.set(a.shrug.x + clamp((y - a.shrug.x) * .3, -.05, .05), a.shrug.y + clamp((z - a.shrug.y) * .3, -.05, .05)); set.turn(clavicle, 0, a.shrug.x, a.shrug.y);
    if (h.on === 'staff') {
      // Each hand on its own side of the shaft, the thumb toward its head: so it never has to turn over in a swing.
      const on = _a.set(0, 1, 0).applyQuaternion(staff.turn).applyQuaternion(back), want = _d.copy(h.back).addScaledVector(on, -h.back.dot(on)), clear = want.length(); if (clear > 1e-4) want.normalize();
      if (this.first || a.key !== 4) { a.slide.set(h.along); a.out.copy(want); } else { a.slide.step(a.slide.x + clamp(h.along - a.slide.x, -.5, .5), 4, 1, dt); about(a.out, on, want, .2 * Math.min(1, clear * 2), .14); }
      // (it slides along it before it comes off it: only so much of it is within his reach)
      const along = _a.set(0, 1, 0).applyQuaternion(staff.turn), out = _b.copy(a.out).applyQuaternion(r); out.addScaledVector(along, -out.dot(along)).normalize(); _c.crossVectors(out, _d.copy(along).multiplyScalar(s)); Q.setFromRotationMatrix(_m.makeBasis(_d, _c, out));
      const hold = _w2.copy(set.plan.rest[set.id(`grip_${S}`)].p).applyQuaternion(Q), pole = _a.set(0, 1, 0).applyQuaternion(staff.turn), from = _b.copy(set.at(armOf(S).upper)).add(hold).sub(staff.butt), by = from.dot(pole),
        wide = Math.sqrt(Math.max(0, REACH ** 2 - from.addScaledVector(pole, -by).lengthSq()));
      const near = clamp(a.slide.x, Math.max(.12, by - wide), Math.max(.12, Math.min(STAFF_LONG - 1.9, by + wide))); a.on = this.first || this.strike || a.key !== 4 ? near : clamp(near, a.on - .12, a.on + .12); this.onStaff(a.on, W).sub(hold);
    } else if (h.on === 'free') { lay(Q, _a.copy(h.aim).applyQuaternion(r), _b.copy(h.back).applyQuaternion(r)); W.copy(h.at).applyQuaternion(r).add(this.at); }
    else {
      const P = _w2;
      if (h.on === 'belly') { this.onBelly(h.at.x, h.at.y, h.gap, P, _b); _a.copy(h.aim).applyQuaternion(r); lay(Q, _c.copy(_a).addScaledVector(_b, -_a.dot(_b)), _b); }
      else if (h.on === 'head') { set.point('head_vol', h.at.x, h.at.y, h.at.z, P); const q = set.way('head_vol'); lay(Q, _a.copy(h.aim).applyQuaternion(q), _b.copy(h.back).applyQuaternion(q)); }
      else { P.copy(h.at); lay(Q, _a.copy(h.aim).applyQuaternion(r), _b.copy(h.back).applyQuaternion(r)); }
      W.copy(P).sub(_a.copy(set.plan.rest[set.id(`palm_${S}`)].p).applyQuaternion(Q));
    }
    // In his own space, so that a hand goes round with him while it is on its way.
    W.sub(this.at).applyQuaternion(back); Q.premultiply(back); const key = ['free', 'belly', 'head', 'level', 'staff'].indexOf(h.on), other = key !== a.key || (this.fresh && h.on !== 'staff'); if (key !== a.key) a.fast = false; a.key = key;
    if (this.first) { a.wrist.forget(); a.turn.forget(); a.curl.forEach((c, i) => c.set(h.count > i ? 0 : h.fist)); }
    const most = this.strike || h.on === 'staff' ? 9 : .19; const lands = this.lands && h.on !== 'free'; if (lands) { a.wrist.lands(W); a.turn.lands(Q); }
    const cut = other && !lands; a.wrist.step(W, dt, h.hz, most, cut, .7, Infinity, this.strike ? .34 : .14); a.turn.step(Q, dt, h.hz, most > 1 ? 9 : .14, cut, .5);
    const wrist = _w1.copy(a.wrist.now).applyQuaternion(r).add(this.at); if (h.on !== 'staff') {
      // (on its way from one thing to another it goes round his own shoulder, not through it)
      const by = wrist.distanceTo(set.at(armOf(S).upper)); if (by < 1.1) wrist.addScaledVector(_a.set(.62 * s, -.1, .78).applyQuaternion(r), 1.1 * (1 - (by / 1.1) ** 2) ** 2 * Math.min(1, a.wrist.left / .4));
      this.clears(wrist);
    }
    // (once it has hold of his staff it does not let that get away from it)
    _w2.copy(wrist); this.eased(arm, wrist, a.reach, this.strike, a.fast ? .2 : FAST);
    // (nor does the hand itself, whatever the rest of him is about)
    const own = _a.copy(wrist).sub(this.at).applyQuaternion(back), went = own.distanceTo(a.own);
    if (!this.first && !this.strike && went > .213) { own.sub(a.own).multiplyScalar(.213 / went).add(a.own); wrist.copy(own).applyQuaternion(r).add(this.at); a.reach.copy(wrist).sub(set.at(arm.upper)).applyQuaternion(back); } a.own.copy(own);
    a.fast = h.on === 'staff' && a.wrist.left < .02 && (a.fast || (wrist.distanceTo(_w2) < .015 && a.turn.left < .04));
    const pole = _w2.copy(this.points(arm, wrist, this.over(arm, wrist, h.elbow), a.bend)); set.limb(arm, wrist, pole, 1.2);
    // (and whatever comes together in it, neither half of his arm turns faster than can be seen: what is over, the hand is short of)
    const from = _r.copy(set.way(clavicle)), root = set.at(arm.upper), under = (p: THREE.Quaternion, q: THREE.Quaternion): THREE.Quaternion => _q.copy(p).invert().multiply(q), turned = (): number => Math.max(under(from, set.way(arm.upper)).angleTo(a.up), under(set.way(arm.upper), set.way(arm.lower)).angleTo(a.low));
    // (a hand that goes by close to its shoulder takes the elbow round with it: half the way it would have gone is not always half the turn)
    if (!this.first && !this.strike) for (let n = 0, by = turned(); n < 3 && by > TURNS; n++, by = turned()) { wrist.lerp(_a.copy(a.arm).applyQuaternion(from).add(root), 1 - TURNS / by); pole.lerp(_a.copy(a.pole).applyQuaternion(from), 1 - TURNS / by); set.limb(arm, wrist, pole, 1.2); }
    a.low.copy(under(set.way(arm.upper), set.way(arm.lower))); a.up.copy(from).invert(); a.arm.copy(wrist).sub(root).applyQuaternion(a.up); a.pole.copy(pole).applyQuaternion(a.up); a.up.multiply(set.way(arm.upper));
    // (and a wrist bends no faster than the rest of it)
    const fore = _r.copy(set.way(arm.lower)), to_ = _q.copy(r).multiply(a.turn.now).premultiply(_q2.copy(fore).invert()); if (h.on === 'free') loosely(to_, set.plan.rest[set.id(arm.end)].q);
    const off = to_.angleTo(a.bent), loose = a.fast ? .27 : .2; if (this.first || this.strike || off < loose) a.bent.copy(to_); else a.bent.slerp(to_, loose / off);
    const face = _q2.copy(back).multiply(fore).multiply(a.bent), over = face.angleTo(a.face);
    if (!this.first && !this.strike && over > .22) { face.copy(_q1.copy(a.face).slerp(face, .22 / over)); a.bent.copy(fore).invert().multiply(_q1.copy(r).multiply(face)); } a.face.copy(face); set.face(arm.end, _q.copy(fore).multiply(a.bent));
    // (what he carries is where the hand is that has it, and not the other way about: the staff is late, and the hand never off it)
    if (S === 'r' && a.fast && !this.first && (!pose.staff.stuck || (this.shaft.left > .04 && !this.strike))) { const by = _a.copy(set.at('grip_r')).sub(this.onStaff(a.on, _b)); staff.butt.add(by); this.shaft.nudge(by); }
    // (and one that is stuck where he cannot keep hold of it he has let go of, and reaches for it again)
    else if (a.fast && set.at(`grip_${S}`).distanceTo(this.onStaff(a.on, _b)) > .05) a.fast = false;
    // Fingers, the little one last.
    FINGERS.forEach((n, i) => { const g = a.curl[i], c = g.step(g.x + clamp((h.count > i ? -.05 : h.fist) - g.x, -.45, .45), 6 - i * .8, .75, dt); set.hinge(`${n}_01_${S}`, -1.3 * c); set.hinge(`${n}_02_${S}`, -1.45 * c); });
    const c = a.curl[3].step(h.count > 3 ? -.05 : h.fist, 6, .7, dt); set.hinge(`thumb_01_${S}`, -.55 * c); set.hinge(`thumb_02_${S}`, -.8 * c);
  }

  // ---- face

  private roll(): number { this.seed = this.seed + 0x6d2b79f5 >>> 0; let t = Math.imul(this.seed ^ this.seed >>> 15, this.seed | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  private face(dt: number): void {
    const { set, s, dizzy } = this, giddy = s.dizzy.x; if ((this.blink -= dt) < 0) { this.blink = 1.6 + 3.4 * this.roll(); this.shut = .24; } this.shut = Math.max(0, this.shut - dt);
    const lids = Math.max(clamp(s.lids.x, 0, 1.05), this.shut > 0 && s.lids.x < .8 ? Math.sin(PI * this.shut / .24) : 0), brow = s.brow.x, worry = s.worry.x, lid = -.42 + 1.2 * lids - .3 * Math.max(0, brow); this.lid = this.first ? lid : this.lid + clamp(lid - this.lid, -.27, .27);
    set.hinge('jaw', -.62 * Math.max(-.12, s.jaw.x));
    for (const S of SIDES) {
      const m = S === 'l' ? 1 : -1; set.turn(`eye_${S}`, this.eyeY.x * (1 - giddy) + giddy * .42 * Math.sin(dizzy * m + (m > 0 ? 0 : 1.2)), this.eyeX.x * (1 - giddy) + giddy * .42 * Math.cos(dizzy * m), 0);
      set.turn(`lid_${S}`, this.lid, 0, 0); set.turn(`squint_${S}`, .3 - .62 * s.squint.x, 0, 0);
      set.turn(`brow_${S}`, 0, 0, m * (.42 * Math.max(0, -brow) - .5 * worry)); set.place(`brow_${S}`, _a.set(-m * .06 * Math.max(0, -brow), .17 * brow - .05 * Math.max(0, -brow) + .07 * worry, .02).applyQuaternion(set.way('head')).add(set.at(`brow_${S}`)), _q.copy(set.way(`brow_${S}`)));
      const c = 1 + .42 * Math.max(0, s.puff.x) + .1 * s.squint.x; set.swell(`cheek_${S}`, c, c * (1 + .1 * s.squint.x), c);
    }
  }

  // ---- what hangs on him

  /** How much faster something went in this step than in the last, as he feels it himself; no more than `most`. */
  private pull(at: THREE.Vector3, last: THREE.Vector3, v: THREE.Vector3, by: THREE.Quaternion, most: number, dt: number): THREE.Vector3 {
    if (this.first) { last.copy(at); v.set(0, 0, 0); return _c.set(0, 0, 0); }
    _b.subVectors(at, last).divideScalar(dt); last.copy(at); _c.subVectors(_b, v); v.copy(_b); if (_c.length() > most) _c.setLength(most); return _c.applyQuaternion(by);
  }
  /** Turned about a line of his own, as its parent carries it. */
  private swing(name: string, parent: string, axis: THREE.Vector3, angle: number): void { const { set } = this; set.face(name, _q1.copy(set.way(parent)).multiply(set.plan.undone[set.id(parent)]).multiply(_r.setFromAxisAngle(axis, angle)).multiply(set.plan.turned[set.id(name)])); }
  private hangs(dt: number): void {
    const { set, first } = this, up = (name: string): THREE.Quaternion => _q.copy(set.way(name)).multiply(set.plan.undone[set.id(name)]).invert();
    { // The floats lie on his chest, and swing out from it as he bends over.
      const by = up('spine_03'), g = _d.set(0, -1, 0).applyQuaternion(by), a = this.pull(set.at('spine_03'), this.chest, this.chestV, by, 4, dt), [out, side] = this.floats, lean = clamp(Math.atan2(g.z, -g.y), -.1, 1.5), over = clamp(Math.atan2(g.x, -g.y), -.7, .7);
      if (first) { out.set(Math.max(0, lean)); side.set(over); } else { out.kick(-a.z * .9 + a.y * .35); side.kick(-a.x * .8); out.step(Math.max(0, lean * .8), 2.3, .28, dt); side.step(over * .7, 1.9, .3, dt); if (out.x < -.06) { out.x = -.06; out.v *= -.3; } out.x = Math.min(1.6, out.x); }
      for (const n of ['l', 'c', 'r']) set.turn(`floats_${n}`, -out.x * .8, 0, side.x * .8);
    }
    { // The ears.
      const by = up('head'), a = this.pull(set.at('head'), this.headP, this.headV, by, 4, dt);
      this.ears.forEach((e, i) => { const m = i ? -1 : 1; if (first) e.set(0); else { e.kick(-a.y * .9 - a.x * m * .6); e.step(0, 4, .25, dt); e.x = clamp(e.x, -.7, .7); } set.turn(`ear_${i ? 'r' : 'l'}`, 0, 0, m * (e.x - .3 * Math.max(0, this.s.worry.x) + .15 * this.s.brow.x)); });
    }
    // The sail: each cloth hangs straight down, or lies on the leg that is under it.
    const by = up('pelvis').clone(), g = _d.set(0, -1, 0).applyQuaternion(by).clone(), a = this.pull(set.at('pelvis'), this.hipP, this.hipV, by, 4, dt).clone(); let i = 0;
    for (const [n, angle] of LAPPETS) for (const S of SIDES) {
      const m = S === 'l' ? 1 : -1, x = Math.sin(angle) * m, z = Math.cos(angle), leg = _a.set(0, 1, 0).applyQuaternion(set.way(`thigh_${S}`)).applyQuaternion(by),
        under = Math.atan2(Math.max(0, leg.x * x + leg.z * z), Math.max(.05, -leg.y)) * (n === 'b' ? .5 : .92) * clamp(.3 - g.y * .9, .2, 1), hang = Math.atan2(g.x * x + g.z * z, Math.max(.02, -g.y)), to = clamp(Math.max(hang, under - .12), -.12, 1.75), c = this.cloths[i++];
      if (first) c.set(to); else { c.kick(-(a.x * x + a.z * z) * 1.1 - a.y * .5); const was = c.x; c.step(to, 2.6, .34, dt); const least = Math.max(-.14, under - .2); if (c.x < least) { c.x = least; c.v = Math.max(0, c.v); } c.x = clamp(Math.min(2, c.x), was - .22, was + .22); }
      // (outward is about the line across it; and over the knee it hangs down again)
      this.swing(`sail_${n}_01_${S}`, 'pelvis', _b.set(z, 0, -x), -c.x); this.swing(`sail_${n}_02_${S}`, `sail_${n}_01_${S}`, _b, clamp(c.x * .45, -.1, .7));
    }
    const c = this.cloths[i]; if (first) c.set(0); else { c.kick(a.x * .8 - a.y * .4); c.step(clamp(Math.atan2(g.x, -g.y), -.2, 1), 2.4, .22, dt); c.x = clamp(c.x, -.3, 1.4); } set.turn('knot', 0, 0, c.x);
  }
}

/** His staff: how long it is, and how far along it the middle of its head is: that is what comes down on a stool, and all beyond it sticks in there (m). */
export const STAFF_LONG = 5.4, STAFF_HEAD = 5.02;

const _Y = v3(0, 1, 0), _a = v3(), _b = v3(), _c = v3(), _d = v3(), _h = v3(), _w1 = v3(), _w2 = v3(), _o1 = v3(), _o2 = v3(), _o3 = v3(), _o4 = v3(), _o5 = v3(), _o6 = v3();
const _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion(), _q5 = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4();
