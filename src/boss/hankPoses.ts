import * as THREE from 'three';
import { clamp } from './gorgonKit';
import type { HankRig } from './hankRig';
import { Spring, Spring3 } from './utuKoala';

// HOW HANK IS HELD TOGETHER, which is not very well. Two sticks, and everything else on him is rag: so every joint of him is a
// spring that is told where to be and gets there in its own time, a hand is a weight on the end of a sleeve, and what has no straw
// left in it is a flag. The acting (hankActor) says where things ought to be, once a step, in a `Want`; this carries it out and puts
// it on the bones. It knows nothing of any fight.
//
// Places can be given in four ways, whichever is the least trouble: in the `air` (the stage's own space); from his `belt`, as he is
// turned; from the `wire` he hangs on (turned the way he faces, but not bent or tipped with him); or from his `chest` (the middle of
// his shoulders). All of them end up measured from his belt, and that is where the springs are: he may be flung about as he likes,
// and his hands go along with him, only a little late.

export type Hand = 'l' | 'r';
export const HANDS = ['l', 'r'] as const;
/** His left is +X. */
export const sideOf = (hand: Hand): 1 | -1 => hand === 'l' ? 1 : -1;
export type From = 'air' | 'wire' | 'belt' | 'chest';

type V3 = THREE.Vector3; type Quat = THREE.Quaternion;
export const v3 = (x = 0, y = 0, z = 0): V3 => new THREE.Vector3(x, y, z);
const quat = (): Quat => new THREE.Quaternion();
const X = v3(1), Y = v3(0, 1), Z = v3(0, 0, 1), NONE = quat();

/** How high his belt is, standing; and how far over that the middle of his shoulders. */
export const BELT = 1.3, SHOULDERS = .69;
/** No joint of him goes further than this in one step from where he goes himself (m), whatever it is told; and he is turned no further round (rad). */
const FASTEST = .5, ROUND = .6;
/** ...nor he himself further than this, on the stage (m): the rules may be in a hurry, but he is seen to go. */
const HURRY = .62;

// ------------------------------------------------------------------ places --

const _fq = quat();
/** A place and a turn. */
export class Frame {
  readonly p = v3(); readonly q = quat();
  copy(o: Frame): this { this.p.copy(o.p); this.q.copy(o.q); return this; }
  /** A place in here, as it is outside; and the other way about. */
  out(v: V3): V3 { return v.applyQuaternion(this.q).add(this.p); }
  in(v: V3): V3 { return v.sub(this.p).applyQuaternion(_fq.copy(this.q).conjugate()); }
  /** Something hung in here. */
  child(o: { readonly position: V3; readonly quaternion: Quat }, out: Frame): Frame { out.p.copy(o.position).applyQuaternion(this.q).add(this.p); out.q.copy(this.q).multiply(o.quaternion); return out; }
}
/** Where a bone or a socket is on the stage: up through all it hangs from, to whatever the rig's root was put in. */
export function placeOf(node: THREE.Object3D, top: THREE.Object3D, out: Frame): Frame {
  out.p.copy(node.position); out.q.copy(node.quaternion);
  for (let n = node.parent; n && n !== top; n = n.parent) { out.p.applyQuaternion(n.quaternion).add(n.position); out.q.premultiply(n.quaternion); }
  return out;
}

const _tx = v3(), _ty = v3(), _tz = v3(), _tm = new THREE.Matrix4();
/** At right angles to `y`, and as near what it was as that lets it be. */
const square = (v: V3, y: V3): V3 => { v.addScaledVector(y, -v.dot(y)); if (v.lengthSq() < 1e-8) v.set(y.y, y.z, y.x).addScaledVector(y, -(y.y * y.x + y.z * y.y + y.x * y.z)); return v.normalize(); };
/** Turned so that its +Y runs along `y`, and its +Z is as near `z` as that lets it be. */
export function turned(y: V3, z: V3, out: Quat): Quat {
  _ty.copy(y).normalize(); square(_tz.copy(z), _ty); _tx.crossVectors(_ty, _tz); return out.setFromRotationMatrix(_tm.makeBasis(_tx, _ty, _tz));
}

// ------------------------------------------------------------ what gives --

const _sq = quat(), _sv = v3();
/** A spring on a turn. It goes the short way round. */
export class SpringTurn {
  readonly x = quat(); /** (rad/s) */ readonly v = v3();
  step(to: Quat, hz: number, damping: number, dt: number): Quat {
    _sq.copy(this.x).conjugate().premultiply(to); if (_sq.w < 0) _sq.set(-_sq.x, -_sq.y, -_sq.z, -_sq.w);
    const s = Math.hypot(_sq.x, _sq.y, _sq.z), k = s > 1e-6 ? 2 * Math.atan2(s, _sq.w) / s : 2, w = Math.PI * 2 * hz, h = dt * w * w, det = 1 / (1 + 2 * dt * damping * w + dt * h);
    this.v.addScaledVector(_sv.set(_sq.x * k, _sq.y * k, _sq.z * k), h).multiplyScalar(det).clampLength(0, 38); return this.go(dt);
  }
  /** On, as it goes. */
  go(dt: number): Quat { const a = this.v.length() * dt; if (a > 1e-7) this.x.premultiply(_sq.setFromAxisAngle(_sv.copy(this.v).normalize(), a)).normalize(); return this.x; }
  set(to: Quat): void { this.x.copy(to); this.v.set(0, 0, 0); }
}

const _ra = v3();
/** A rag: some lengths of it, hung by one end from a place that moves. */
export class Strand {
  readonly at: V3[]; private readonly was: V3[];
  constructor(readonly lengths: number[]) { this.at = lengths.map(() => v3()); this.was = lengths.map(() => v3()); }
  lay(from: V3, way: V3): void { let far = 0; this.at.forEach((p, i) => { far += this.lengths[i]; this.was[i].copy(p.copy(from).addScaledVector(way, far)); }); }
  /** `pull`: what draws it (m/s²); `drag`: how soon the air stops it (1/s); `flap`: how much of a flag it is (m/s²), the more the further down it. */
  fall(dt: number, pull: V3, drag: number, flap: number, time: number, seed: number): void {
    const keep = Math.max(0, 1 - drag * dt), dd = dt * dt;
    this.at.forEach((p, i) => {
      _ra.copy(p).sub(this.was[i]).multiplyScalar(keep).clampLength(0, .6); this.was[i].copy(p); p.add(_ra).addScaledVector(pull, dd);
      const beat = time * (8 + (seed * 1.7) % 3) - i * 1.6 + seed * 2.1, f = flap * (i + 1) / this.at.length * dd; p.x += Math.sin(beat) * f; p.y += Math.sin(beat * .73 + 1) * f * .6; p.z += Math.cos(beat * .9) * f * .5;
    });
  }
  /** So much of the way to where it is held; and put there. */
  hold(i: number, to: V3, k: number): void { this.at[i].lerp(to, k); }
  put(i: number, to: V3): void { this.was[i].copy(this.at[i]); this.at[i].copy(to); }
  /** As long as it is, and no longer. */
  tie(from: V3, stretch = 1): void {
    let p = from; this.at.forEach((q, i) => { _ra.copy(q).sub(p); const l = _ra.length(); if (l < 1e-5) _ra.set(0, -1, 0); else _ra.divideScalar(l); q.copy(p).addScaledVector(_ra, this.lengths[i] * stretch); p = q; });
  }
}

const _ka = v3(), _kb = v3();
/** Two lengths from one place to another, by way of a joint that leans to `pole`. He is made of rag: before an arm is quite straight it has begun to give, and
 * it gives until it is `most` times as long as it was; and then it does not get there (`to` is where it does). Returns how long it is, to how long it was. */
export function reach(from: V3, to: V3, a: number, b: number, pole: V3, most: number, joint: V3): number {
  const l = a + b; _ka.copy(to).sub(from); let d = _ka.length(); if (d < 1e-4) { _ka.set(0, -1, 0); d = 1e-4; } else _ka.divideScalar(d);
  if (d > l * most * .985) { d = l * most * .985; to.copy(from).addScaledVector(_ka, d); }
  const x = d / l, k = x <= .85 ? 1 : x / (.99 - .14 * Math.exp(-(x - .85) / .14)), p = a * k, q = b * k, cos = clamp((p * p + d * d - q * q) / (2 * p * d), -1, 1);
  joint.copy(from).addScaledVector(_ka, p * cos).addScaledVector(square(_kb.copy(pole), _ka), p * Math.sqrt(1 - cos * cos)); return k;
}

// ------------------------------------------------------- what is asked of him --

/** Where a hand is wanted, or a foot (which is to say a wrist, or an ankle). */
export interface Limb {
  readonly at: V3; from: From; hz: number; damping: number;
  /** Which way the elbow or the knee points, from his belt. */
  readonly bend: V3;
  /** 0: it is where it is wanted. 1: nobody is minding it, and it hangs, and blows about. (Less than nothing: it has not been said.) */
  slack: number;
  /** On the scythe: at the upper of its two grips, or the lower. */
  hold: 0 | 1 | 2;
  /** 0 an open hand, 1 a fist. (A foot: how flat it is on what is under it.) */
  fist: number;
  /** The wrist, bent back (rad); or the toes, up. */
  wrist: number;
  /** It goes on when all the rest of him has stopped. */
  live: boolean;
}
const limb = (): Limb => ({ at: v3(), from: 'chest', hz: 4, damping: .6, bend: v3(), slack: 0, hold: 0, fist: .5, wrist: 0, live: false });

/** What is asked of him, for one step. */
export class Want {
  /** His belt, on the stage, and how far over he leans with the wire (rad about Z): just where the rules have them. */
  readonly belt = v3(); lean = 0;
  /** ...and so far from there (m, on the stage), and so much further over: these come in their own time. */
  readonly shift = v3(); more = 0; shiftHz = 3; shiftDamping = .55;
  /** He is carried no further than this in one step (m). */
  hurry = HURRY;
  /** Which way he faces (0: the lens; a quarter: to the right; it may be any number of times round); tipped forward; tipped to his left. */
  yaw = 0; pitch = 0; roll = 0; hz = 3; damping = .5; yawHz = 3.2; yawDamping = .75;
  /** His back: bent forward, leaned to his left, turned to his left, all told; how long it is (1: as it was made); and his hips tipped under him. */
  bend = 0; sway = 0; twist = 0; long = 1; tuck = 0; backHz = 3.6; backDamping = .5;
  /** What he looks at (the stage), or nothing; and besides that: down, round to his left, over to his left. How far his neck is out (m). */
  look: V3 | null = null; nod = 0; turn = 0; tilt = 0; neck = 0; headHz = 3.4; headDamping = .5;
  readonly hand: Record<Hand, Limb> = { l: limb(), r: limb() }; readonly foot: Record<Hand, Limb> = { l: limb(), r: limb() };
  /** The scythe: where its upper grip is, which way the shaft goes from there, and which way the blade goes off the end of that. */
  readonly scythe = { on: 'back' as 'back' | 'hands' | 'away', at: v3(), from: 'chest' as From, shaft: v3(0, 1, 0), blade: v3(1, 0, 0), hz: 4, damping: .6 };
  /** Not a hair of him moves. */
  still = false;
  /** The weather: the wind (m/s²), and how much it flaps what is loose. */
  readonly wind = v3(); flap = 6;

  /** Hanging there, doing nothing. */
  rest(): void {
    this.shift.set(0, 0, 0); this.more = this.pitch = this.roll = this.bend = this.sway = this.twist = this.tuck = this.nod = this.turn = this.tilt = this.neck = 0; this.long = 1; this.shiftHz = 3; this.shiftDamping = .55; this.hurry = HURRY;
    this.hz = 2.2; this.damping = .4; this.yawHz = 3.2; this.yawDamping = .75; this.backHz = 3.6; this.backDamping = .5; this.headHz = 3.4; this.headDamping = .5; this.still = false; this.look = null;
    for (const h of HANDS) {
      const s = sideOf(h), a = this.hand[h], f = this.foot[h];
      a.at.set(s * .42, -.98, .1); a.bend.set(s * .5, -.2, -1); a.from = 'chest'; a.hz = 2.6; a.damping = .42; a.slack = -1; a.hold = 0; a.fist = .45; a.wrist = 0; a.live = false;
      f.at.set(s * .17, -1.17, .03); f.bend.set(s * .2, 0, 1); f.from = 'belt'; f.hz = 2.1; f.damping = .34; f.slack = -1; f.hold = 0; f.fist = 0; f.wrist = -.7; f.live = false;
    }
    const c = this.scythe; c.on = 'back'; c.from = 'chest'; c.hz = 5; c.damping = .6;
  }
}

/** The scythe, as it is by now: its two grips and the way it runs. */
export interface Held { readonly a: V3; readonly b: V3; readonly axis: V3 }

// ------------------------------------------------------------------ a limb --

/** How long he takes to turn his hand over on what he holds (s); and how fast his sleeve goes round after it (rad/s). */
const OVER = .2, ROLLS = 18, TURN = Math.PI * 2;
const _hinge = v3(), _gf = v3(), _ge = v3(), _gj = v3(), _la = v3(), _lb = v3(), _lc = v3(), _ld = v3(), _le = v3(), _pole = v3(), _front = v3(), _lq = quat(), _lr = quat(), _lm = new THREE.Matrix4();

/** The lower half of a limb, hinged on the upper one across the front of it. (Its front is not to be looked for on the side where the upper one has it: folded past a square corner that is behind it, and the whole of it would be rolled right over.) */
const hinged = (upper: Quat, low: V3, out: Quat): Quat => turned(low, _hinge.copy(X).applyQuaternion(upper).cross(low), out);
/** A sleeve with a glove on the end of it, or a trouser leg with a boot. */
class Rag {
  /** Shoulder, elbow, wrist, and the middle of the fist (or hip, knee, ankle, toes), on the stage. */
  readonly root = v3(); readonly joint = v3(); readonly end = v3(); readonly tip = v3();
  /** Where the hand has got to on its way to where it is wanted, from his belt. */
  readonly spot = new Spring3();
  /** How far it has hold of the scythe (0..1), and by which grip. */
  grip = 0; by: 1 | 2 = 1;
  /** How much longer it is than it was made. */
  long = 1;
  private readonly strand: Strand; private readonly flop = v3(0, -1, 0); private readonly flopV = v3(); private readonly along = v3(0, -1, 0); private readonly held = v3(); private readonly axis = v3(0, 1, 0);
  /** Which end of what it holds its thumb is to, and how far it is through changing that (0..1); and how far it is rolled over from its sleeve (rad). */
  private up: 1 | -1 = 1; private turning = 1; private roll = 0;
  /** Which way the front of its upper half is, from his belt. */
  private readonly front = v3(0, 0, 1);
  /** ...and which way his fingers go off what they are round. */
  private readonly across = v3(0, 0, 1);
  /** Which way he has his elbow, or his knee, from there. */
  private readonly bend = v3(0, 0, 1);
  private readonly upper: THREE.Bone; private readonly lower: THREE.Bone; private readonly last: THREE.Bone; private readonly mids: THREE.Bone[]; private readonly vols: THREE.Bone[]; private readonly fingers: THREE.Bone[];
  private readonly a: number; private readonly b: number; private readonly c: number;
  private readonly qUpper = quat(); private readonly qLower = quat(); private readonly qEnd = quat(); private readonly qHold = quat(); private readonly qOther = quat();
  private readonly palm: V3; private readonly palmTurn: Quat; private readonly rests = new Map<THREE.Bone, { p: V3; q: Quat }>();

  constructor(rig: HankRig, readonly side: Hand, readonly arm: boolean) {
    const bone = (id: string): THREE.Bone => { const b = rig.bone(`${id}_${side}`); this.rests.set(b, rig.rest[rig.at(`${id}_${side}`)]); return b; }, len = (id: string): number => rig.length[rig.at(`${id}_${side}`)];
    this.upper = bone(arm ? 'upperarm' : 'thigh'); this.lower = bone(arm ? 'lowerarm' : 'calf'); this.last = bone(arm ? 'hand' : 'foot');
    this.vols = arm ? [bone('upperarm_vol'), bone('lowerarm_vol')] : [bone('thigh_vol'), bone('calf_vol')]; this.mids = arm ? [bone('upperarm_twist'), bone('lowerarm_twist')] : this.vols;
    this.fingers = arm ? [bone('fingers_01'), bone('fingers_02'), bone('thumb')] : [];
    this.a = len(arm ? 'upperarm' : 'thigh'); this.b = len(arm ? 'lowerarm' : 'calf'); this.c = len(arm ? 'hand' : 'foot'); this.strand = new Strand([this.a, this.b, this.c]);
    const grip = rig.socketNode(`${arm ? 'grip' : 'sole'}_${side}`); this.palm = grip.position; this.palmTurn = grip.quaternion;
  }
  private rest(bone: THREE.Bone): { p: V3; q: Quat } { return this.rests.get(bone)!; }

  /** A step of the way to where it is wanted. */
  go(dt: number, to: V3, want: Limb, was: Frame, belt: Frame, push: V3, snap: boolean): void {
    const spot = this.spot; if (snap) { spot.set(to); return; }
    // (it comes along a little late: from somewhere on the stage it does not come along at all, but goes there)
    if (want.from === 'air') belt.in(was.out(spot.x)); else { spot.v.add(push); spot.x.applyQuaternion(_lq.copy(belt.q).conjugate().multiply(was.q).slerp(NONE, .7)); }
    _la.copy(spot.x); spot.step(to, want.hz, want.damping, dt); _lb.copy(spot.x).sub(_la); const l = _lb.length();
    if (l > FASTEST) { spot.x.copy(_la).addScaledVector(_lb, FASTEST / l); spot.v.clampLength(0, FASTEST * 60); }
  }

  /** Laid on the bones. `from`: what it hangs on. */
  solve(dt: number, from: Frame, belt: Frame, want: Limb, w: Want, held: Held | null, time: number, snap: boolean): void {
    const { root, joint, end, strand } = this, s = sideOf(this.side), most = this.arm ? 1.34 : 1.18; from.out(root.copy(this.rest(this.upper).p)); belt.out(end.copy(this.spot.x));
    // (told to bend it another way, he swings his elbow round: it is not there at once)
    _pole.copy(want.bend).normalize(); if (snap) this.bend.copy(_pole); else if (!w.still || want.live) this.bend.lerp(_pole, 1 - Math.exp(-dt * 18)); _pole.copy(this.bend).normalize().applyQuaternion(belt.q);
    // (put somewhere, he remembers nothing of how he had it before)
    if (snap) { this.up = this.turning = 1; this.roll = 0; this.along.copy(end).sub(root).normalize(); }
    // (a hand on something is where that is)
    if (this.arm && (!w.still || snap)) this.grip = snap ? (want.hold ? 1 : 0) : clamp(this.grip + (want.hold ? dt / .14 : -dt / .1), 0, 1); if (want.hold) this.by = want.hold;
    const on = this.arm && held ? this.grip * this.grip * (3 - 2 * this.grip) : 0;
    if (on > 0) { this.held.copy(this.by === 2 ? held!.b : held!.a); this.axis.copy(held!.axis).normalize(); this.grasp(dt, root, belt, s, on, most, snap, w.still); }
    let k = reach(root, end, this.a, this.b, _pole, most, joint); const slack = clamp(want.slack, 0, 1);
    if (snap) { strand.lay(root, _la.set(0, -1, 0)); strand.put(0, joint); strand.put(1, end); strand.put(0, joint); strand.put(1, end); }
    else if (slack > .01) {
      // What nobody minds falls, and blows; what is minded is drawn to where it ought to be, the harder the more it is minded.
      const mind = 1 - slack, hard = mind * mind * mind; strand.fall(dt, _ld.set(0, -20, 0).add(w.wind), 2.4, w.flap * 2.4 * slack, time, (this.arm ? 1 : 3) + s * .7);
      strand.hold(0, joint, hard); strand.hold(1, end, Math.max(hard, on)); strand.tie(root, 1.03);
      if (on > 0) { _ld.copy(strand.at[0]).sub(_le.copy(root).lerp(end, .5)); if (_ld.lengthSq() > 1e-5) k = reach(root, end, this.a, this.b, _ld, most, joint); strand.at[0].copy(joint); strand.at[1].copy(end); }
      else { joint.copy(strand.at[0]); end.copy(strand.at[1]); k = 1.03; }
    } else { strand.put(0, joint); strand.put(1, end); }
    this.long = k;
    const { up, low } = this.folded(root, joint, end, slack);
    // (a sleeve comes round after the arm that is in it in its own time: one that is all but straight may have its elbow on this side of it now and on that side in a moment)
    _hinge.copy(up).normalize(); const was = square(_gf.copy(this.front).applyQuaternion(belt.q), _hinge), round = Math.atan2(_ge.crossVectors(was, _front).dot(_hinge), was.dot(_front)), far = w.still && !want.live ? 0 : ROLLS * dt; if (!snap && Math.abs(round) > far) _front.copy(was).applyAxisAngle(_hinge, Math.sign(round) * far);
    this.front.copy(_front).normalize().applyQuaternion(_lq.copy(belt.q).conjugate()); turned(up, _front, this.qUpper); hinged(this.qUpper, low, this.qLower);
    this.upper.quaternion.copy(_lq.copy(from.q).conjugate()).multiply(this.qUpper); this.lower.quaternion.copy(_lq.copy(this.qUpper).conjugate()).multiply(this.qLower);
    this.lower.position.copy(this.rest(this.lower).p).multiplyScalar(k); this.last.position.copy(this.rest(this.last).p).multiplyScalar(k); for (const mid of this.mids) mid.position.copy(this.rest(mid).p).multiplyScalar(k);
    low.normalize(); this.along.copy(low); this.finish(dt, want, on, low, belt, slack, snap, w.still && !want.live);
    this.tip.copy(this.arm ? this.palm : _la.set(0, this.c, 0)).applyQuaternion(this.qEnd).add(end);
    // (let go of, a hand starts from where it is)
    if (this.arm && this.grip >= 1) { belt.in(_la.copy(end)); if (!snap) this.spot.v.copy(_la).sub(this.spot.x).divideScalar(Math.max(1e-4, dt)).clampLength(0, 14); this.spot.x.copy(_la); }
  }

  /** An arm folds forward and a leg back: the front of either is on the side away from its elbow, or toward its knee (`_front`). */
  private folded(root: V3, joint: V3, end: V3, slack: number): { up: V3; low: V3 } {
    const up = _ld.copy(joint).sub(root), low = _le.copy(end).sub(joint), way = this.arm ? -1 : 1; _front.crossVectors(up, low);
    if (_front.lengthSq() < 1e-6) _front.copy(_pole).multiplyScalar(way); else { _front.normalize().multiplyScalar(-way).cross(up); if (slack < .5 && _front.dot(_pole) * way < 0) _front.negate(); } this.fold.up = up; this.fold.low = low; return this.fold;
  }
  private readonly fold = { up: _ld, low: _le };

  /** Where the wrist has to be, and how the hand is turned, for the middle of the fist to be on what is held and that to run through it. */
  private grasp(dt: number, root: V3, belt: Frame, s: number, on: number, most: number, snap: boolean, still: boolean): void {
    // (his fingers go round it from his side of it. Where it runs straight away from him it has no side of his: they are left as they were)
    const fingers = _gf.copy(this.held).sub(root).normalize().lerp(this.along, .4); fingers.addScaledVector(this.axis, -fingers.dot(this.axis)); if (!snap && this.grip >= .3) fingers.addScaledVector(square(_ge.copy(this.across).applyQuaternion(belt.q), this.axis), .6); square(fingers, this.axis); this.across.copy(fingers).applyQuaternion(_lq.copy(belt.q).conjugate());
    // Thumb to the one end or to the other, whichever strains the wrist the less. (Both are tried on the arm itself, and neither goes by how he has it now: that would turn his arm, which would turn his mind, at every step.)
    // It is not changed for a trifle; and when it is, he turns his hand over, and does not find it turned.
    const now = this.strain(this.round(this.up, fingers, s, this.qHold), root, most), other = this.strain(this.round(-this.up as 1 | -1, fingers, s, this.qOther), root, most);
    const loose = snap || this.grip < .3; if (loose) this.turning = 1; else if (!still) this.turning = Math.min(1, this.turning + dt / OVER);
    if (this.turning >= 1 && (snap || !still) && other < now - (loose ? 0 : .7)) { this.up = -this.up as 1 | -1; this.qHold.copy(this.qOther); if (!loose) this.turning = dt / OVER; }
    if (this.turning < 1) { const k = this.turning; this.qHold.premultiply(_lq.setFromAxisAngle(fingers, Math.PI * (1 - k * k * (3 - 2 * k)) * this.up)); }
    this.end.lerp(_lb.copy(this.palm).applyQuaternion(this.qHold).negate().add(this.held), on);
  }
  /** The hand round what it holds, thumb to that end of it. */
  private round(up: 1 | -1, fingers: V3, s: number, out: Quat): Quat {
    const x = _lb.copy(this.axis).multiplyScalar(up * s); out.setFromRotationMatrix(_lm.makeBasis(x, fingers, _lc.crossVectors(x, fingers)));
    // (the fist's own axis is all but the hand's X: the little that is left over is taken out)
    _lb.copy(Y).applyQuaternion(this.palmTurn).applyQuaternion(out); _lc.copy(this.axis); if (_lb.dot(_lc) < 0) _lc.negate(); return out.premultiply(_lq.setFromUnitVectors(_lb, _lc));
  }
  /** How far that is from how a hand hangs on the arm that would have to go there (rad). */
  private strain(hold: Quat, root: V3, most: number): number {
    const end = _ge.copy(this.palm).applyQuaternion(hold).negate().add(this.held); reach(root, end, this.a, this.b, _pole, most, _gj); const { up, low } = this.folded(root, _gj, end, 0); return hinged(turned(up, _front, _lr), low, _lq).multiply(this.rest(this.last).q).angleTo(hold);
  }

  /** The glove, or the boot. It is only sewn on: it hangs back a little from wherever the rest of it goes. */
  private finish(dt: number, want: Limb, on: number, way: V3, belt: Frame, slack: number, snap: boolean, still: boolean): void {
    const { flop, flopV, strand } = this;
    if (snap || still) { flop.copy(way); flopV.set(0, 0, 0); } else { flopV.addScaledVector(_la.copy(way).sub(flop), dt * 420).multiplyScalar(Math.max(0, 1 - 15 * dt)); flop.addScaledVector(flopV, dt).normalize(); }
    if (slack > .01) flop.lerp(_la.copy(strand.at[2]).sub(strand.at[1]).normalize(), slack * .6).normalize();
    const q = this.qEnd.copy(this.qLower).multiply(this.rest(this.last).q).multiply(_lq.setFromAxisAngle(X, want.wrist * (this.arm ? 1 : 1 - want.fist))).premultiply(_lq.setFromUnitVectors(way, flop));
    if (!this.arm && want.fist > 0) q.slerp(turned(_la.copy(Z).applyQuaternion(belt.q).setY(0).normalize().setY(-.42), Y, _lr), want.fist);
    if (on > 0) q.slerp(this.qHold, on);
    this.last.quaternion.copy(_lq.copy(this.qLower).conjugate()).multiply(q); const curl = Math.max(on * (1 - .8 * Math.sin(Math.PI * this.turning)), want.fist);
    // (a sleeve goes half of the way round with the hand at the end of it)
    if (this.arm) {
      _lq.copy(this.rest(this.last).q).conjugate().premultiply(this.last.quaternion); let to = 2 * Math.atan2(_lq.y, _lq.w); to -= TURN * Math.round(to / TURN); if (Math.abs(this.roll - to) > Math.PI) to = this.roll;
      const far = snap ? 9 : still ? 0 : ROLLS * dt; this.roll += clamp(to - this.roll, -far, far); const mid = this.mids[1]; mid.quaternion.copy(this.rest(mid).q).multiply(_lq.setFromAxisAngle(Y, this.roll / 2));
    }
    this.fingers.forEach((f, i) => { f.quaternion.copy(this.rest(f).q).multiply(_lq.setFromAxisAngle(X, i === 2 ? -.5 * curl : -(.12 + 1.35 * curl))); });
  }

  /** Thinner as it is longer. */
  fill(): void { const t = 1 / Math.sqrt(this.long); for (const v of this.vols) { v.scale.y *= this.long; v.scale.x *= t; v.scale.z *= t; } }
}

// ------------------------------------------------------------------ all of him --

const _ba = v3(), _bb = v3(), _bq = quat(), _push = v3(), _to = v3(), _pull = v3(), _hang = v3(), _down = v3(), _back = v3(), _fore = v3(), _br = quat();
/** His head goes no further round than this from the way his chest faces. */
const OWL = Math.PI * 1.12;

export class HankBody {
  /** His belt, and how he is turned; the same without what he does with himself; the middle of his shoulders; and his head. On the stage. */
  readonly belt = new Frame(); readonly wire = new Frame(); readonly chest = new Frame(); readonly head = new Frame();
  /** Which way he faces, and how long his back is. */
  readonly yaw = new Spring(); readonly long = new Spring(1);
  /** Which way his head is turned from the way his chest is: round to his left, down, over to his left. */
  readonly turn = new Spring(); readonly nod = new Spring(); readonly tilt = new Spring();
  readonly arm: Record<Hand, Rag>; readonly leg: Record<Hand, Rag>;
  /** How fast he goes (m/s, on the stage), and how fast that changes. */
  readonly speed = v3(); private readonly push = v3();
  private readonly shift = new Spring3(); private readonly more = new Spring(); private readonly pitch = new Spring(); private readonly roll = new Spring();
  private readonly bend = new Spring(); private readonly sway = new Spring(); private readonly twist = new Spring(); private readonly tuck = new Spring(); private readonly neck = new Spring();
  private readonly pelvis = new Frame(); private readonly was = new Frame(); private readonly up = Array.from({ length: 6 }, () => new Frame()); private readonly chain = Array.from({ length: 6 }, quat);
  private readonly tails: { bones: THREE.Bone[]; strand: Strand; side: number }[]; private readonly rope: { bones: THREE.Bone[]; strand: Strand };
  private readonly coat: { bones: THREE.Bone[]; out: Spring; fore: Spring; side: number; swing: Quat[] }[];
  /** He has been put somewhere, and has not gone there. */
  fresh = true; private time = 0;

  constructor(readonly rig: HankRig) {
    const bones = (ids: string[]): THREE.Bone[] => ids.map(id => rig.bone(id)), rag = (ids: string[]): { bones: THREE.Bone[]; strand: Strand } => ({ bones: bones(ids), strand: new Strand(ids.map(id => rig.length[rig.at(id)])) });
    this.arm = { l: new Rag(rig, 'l', true), r: new Rag(rig, 'r', true) }; this.leg = { l: new Rag(rig, 'l', false), r: new Rag(rig, 'r', false) };
    this.tails = HANDS.map(h => ({ ...rag([`tail_01_${h}`, `tail_02_${h}`, `tail_03_${h}`]), side: sideOf(h) })); this.rope = rag(Array.from({ length: 6 }, (_, i) => `rope_0${i + 1}`));
    this.coat = HANDS.map(h => ({ bones: bones([`coat_01_${h}`, `coat_02_${h}`]), out: new Spring(), fore: new Spring(), side: sideOf(h), swing: [quat(), quat()] }));
  }

  /** The next step finds him just as he is wanted, and at rest. */
  cut(): void { this.fresh = true; this.time = 0; }
  /** A shove: to all of him (m/s, on the stage), and round (rad/s: over about Z, forward, about). */
  shove(x: number, y: number, z: number, over = 0, forward = 0, about = 0): void { this.shift.v.add(_ba.set(x, y, z)); this.more.v += over; this.pitch.v += forward; this.yaw.v += about; }
  /** Put so far off at once (m, on the stage). He is let back from there. */
  jolt(x: number, y: number, z: number): void { this.shift.x.add(_ba.set(x, y, z)); }
  /** A knock along his back (1/s), and to his head (rad/s). */
  knock(long: number, nod = 0, turn = 0, tilt = 0): void { this.long.v += long; this.nod.v += nod; this.turn.v += turn; this.tilt.v += tilt; }
  /** Once he is the right way up again, by whichever way, nobody is to unwind him. */
  righted(): void { this.pitch.x -= Math.PI * 2 * Math.round(this.pitch.x / (Math.PI * 2)); }
  /** What his going faster or slower does to something that he holds (m/s, from his belt): it would sooner stay where it was. */
  late(dt: number, k: number, v: V3): void { v.addScaledVector(_ba.copy(this.push).applyQuaternion(_bq.copy(this.belt.q).conjugate()), -dt * k); }
  /** His back is bent so much at once. */
  fold(bend: number): void { this.bend.x += bend; }
  /** A hand or a foot, flicked (m/s, from his belt). */
  flick(limb: 'arm' | 'leg', side: Hand, x: number, y: number, z: number): void { this[limb][side].spot.v.add(_ba.set(x, y, z)); }
  /** Any place he can be given, on the stage. */
  place(at: V3, from: From, out: V3): V3 { out.copy(at); return from === 'air' ? out : (from === 'belt' ? this.belt : from === 'chest' ? this.chest : this.wire).out(out); }
  /** ...and which way something points. */
  way(v: V3, from: From, out: V3): V3 { out.copy(v); return from === 'air' ? out : out.applyQuaternion((from === 'belt' ? this.belt : from === 'chest' ? this.chest : this.wire).q); }

  /** First his back and his head. */
  trunk(dt: number, w: Want): void {
    const snap = this.fresh, { belt, wire, rig, up } = this, h = Math.max(1e-4, dt);
    const go = (s: Spring, to: number, hz: number, damping: number): number => { if (snap) s.set(to); else if (w.still) s.v = 0; else s.step(to, hz, damping, dt); return s.x; };
    this.time += dt; this.was.copy(belt);
    if (snap) this.shift.set(w.shift); else if (w.still) this.shift.v.set(0, 0, 0); else this.shift.step(w.shift, w.shiftHz, w.shiftDamping, dt);
    _ba.copy(w.belt).add(this.shift.x); if (snap) belt.p.copy(_ba); else { _ba.sub(belt.p); const d = _ba.length(); belt.p.addScaledVector(_ba, d > w.hurry ? w.hurry / d : 1); }
    // What a start or a stop does to him: he hangs by the shoulders, and the rest of him comes after.
    if (snap) { this.speed.set(0, 0, 0); this.push.set(0, 0, 0); this.was.p.copy(belt.p); }
    else {
      _ba.copy(belt.p).sub(this.was.p).divideScalar(h); this.push.copy(_ba).sub(this.speed).divideScalar(h).clampLength(0, 90); this.speed.copy(_ba);
      if (!w.still) { const a = _bb.copy(this.push).applyQuaternion(_bq.setFromAxisAngle(Y, -this.yaw.x)), k = dt * .34; this.more.v -= this.push.x * k; this.pitch.v += a.z * k; this.nod.v += (this.push.y * .35 - a.z * .5) * dt; this.tilt.v -= a.x * dt * .5; this.long.v += clamp(this.push.y, -60, 60) * dt * .05; }
    }
    const before = this.yaw.x; go(this.yaw, w.yaw, w.yawHz, w.yawDamping); if (!snap) { this.yaw.x = before + clamp(this.yaw.x - before, -ROUND, ROUND); this.yaw.v = clamp(this.yaw.v, -ROUND * 60, ROUND * 60); }
    wire.p.copy(belt.p); wire.q.setFromAxisAngle(Z, w.lean + go(this.more, w.more, w.hz, w.damping)).multiply(_bq.setFromAxisAngle(Y, this.yaw.x));
    belt.q.copy(wire.q).multiply(_bq.setFromAxisAngle(X, go(this.pitch, w.pitch, w.hz, w.damping))).multiply(_bq.setFromAxisAngle(Z, -go(this.roll, w.roll, w.hz, w.damping))); if (snap) this.was.q.copy(belt.q);
    rig.root.quaternion.copy(belt.q); rig.root.position.set(0, -BELT, 0).applyQuaternion(belt.q).add(belt.p); up[0].p.copy(rig.root.position); up[0].q.copy(belt.q);

    const bend = go(this.bend, w.bend, w.backHz, w.backDamping), sway = go(this.sway, w.sway, w.backHz, w.backDamping), twist = go(this.twist, w.twist, w.backHz, w.backDamping), tuck = go(this.tuck, w.tuck, w.backHz, w.backDamping); go(this.long, w.long, w.backHz * 1.15, w.backDamping * .8); const long = this.long.x = clamp(this.long.x, .55, 1.5);
    const set = (id: string, x: number, y: number, z: number, stretch: number): THREE.Bone => { const bone = rig.bone(id), r = rig.rest[rig.at(id)]; bone.quaternion.copy(r.q).multiply(_bq.setFromAxisAngle(Y, y)).multiply(_bq.setFromAxisAngle(X, x)).multiply(_bq.setFromAxisAngle(Z, -z)); bone.position.copy(r.p); bone.position.y *= stretch; return bone; };
    up[0].child(set('pelvis', tuck, 0, 0, 1), this.pelvis); this.pelvis.child(set('spine_01', bend * .38 - tuck, twist * .3, sway * .34, long), up[1]); up[1].child(set('spine_02', bend * .34, twist * .35, sway * .34, long), up[2]); up[2].child(set('spine_03', bend * .28, twist * .35, sway * .32, long), up[3]);
    this.chest.q.copy(up[3].q); this.chest.p.set(0, .15 * long, 0).applyQuaternion(up[3].q).add(up[3].p);

    // His head goes where he looks, and there is nothing in his neck to stop it: right round, if that is where it is. It goes the short way from where it is.
    let turn = w.turn, nod = w.nod; const neck = go(this.neck, w.neck, w.headHz * 1.2, w.headDamping * .8), T = Math.PI * 2;
    if (w.look) { const d = _ba.copy(w.look).sub(this.head.p.lengthSq() ? this.head.p : this.chest.p).applyQuaternion(_bq.copy(this.chest.q).conjugate()); nod -= Math.atan2(d.y, Math.hypot(d.x, d.z)); let at = Math.atan2(d.x, d.z); if (!snap) at += T * Math.round((this.turn.x - turn - at) / T); if (at > OWL) at -= T; else if (at < -OWL) at += T; turn += at; }
    const y = go(this.turn, turn, w.headHz, w.headDamping), x = go(this.nod, clamp(nod, -1.35, 1.35), w.headHz, w.headDamping), z = go(this.tilt, w.tilt, w.headHz, w.headDamping);
    up[3].child(set('neck_01', bend * -.06, y * .36, 0, long), up[4]); const head = set('head', x, y * .64, z, 1); head.position.y += neck; up[4].child(head, this.head);
  }

  /** Then his arms and his legs; `held` is where the scythe is, by now. */
  limbs(dt: number, w: Want, held: Held | null): void {
    const snap = this.fresh, { belt, rig, up } = this; _push.copy(this.push).applyQuaternion(_bq.copy(belt.q).conjugate()).multiplyScalar(-dt * .55);
    for (const h of HANDS) {
      const s = sideOf(h);
      for (const rag of [this.arm[h], this.leg[h]]) {
        const want = rag.arm ? w.hand[h] : w.foot[h], on = rag.arm && held && want.hold ? (want.hold === 2 ? held.b : held.a) : null;
        belt.in(on ? _to.copy(on) : this.place(want.at, want.from, _to)); if (!w.still || snap || want.live) rag.go(dt, _to, want, this.was, belt, _push, snap);
        let from = this.pelvis;
        if (rag.arm) {
          // (the shoulder goes along with the hand: up with it, and forward)
          const c = rig.bone(`clavicle_${h}`), r = rig.rest[rig.at(`clavicle_${h}`)], at = rag.spot.x; c.position.copy(r.p); c.position.y *= this.long.x; c.quaternion.copy(r.q).multiply(_bq.setFromAxisAngle(Z, s * clamp((at.y - SHOULDERS + .25) * .5, -.12, .5))).multiply(_bq.setFromAxisAngle(X, clamp(at.z * .28, -.25, .35))); from = up[3].child(c, up[5]);
        }
        rag.solve(dt, from, belt, want, w, held, this.time, snap);
      }
    }
    this.rags(dt, w, snap); this.fresh = false;
  }

  /** And all that only hangs from him: the tails of his coat and the sides of it, and the end of his rope. */
  private rags(dt: number, w: Want, snap: boolean): void {
    const { pelvis, belt, rig, chain } = this; _pull.set(0, -20, 0).add(w.wind); _fore.copy(Z).applyQuaternion(pelvis.q); _back.copy(_fore).negate(); _down.copy(Y).negate().applyQuaternion(belt.q);
    const hang = (bones: THREE.Bone[], strand: Strand, front: V3, seed: number, keep: number): void => {
      pelvis.out(_hang.copy(rig.rest[rig.at(bones[0].name)].p)); if (snap) strand.lay(_hang, _down);
      for (let n = snap ? 50 : 1; n > 0; n--) {
        strand.fall(snap ? 1 / 60 : dt, _pull, 2.2, w.flap, this.time, seed); let far = 0; strand.at.forEach((_, i) => { far += strand.lengths[i]; strand.hold(i, _ba.copy(_hang).addScaledVector(_down, far), keep / (1 + i)); });
        // (cloth lies on what is under it: it does not go through him)
        for (const p of strand.at) { const off = _ba.copy(p).sub(pelvis.p).dot(front); if (off < .13) p.addScaledVector(front, .13 - off); } strand.tie(_hang);
      }
      let q = pelvis.q, from = _hang; bones.forEach((bone, i) => { turned(_ba.copy(strand.at[i]).sub(from), front, chain[i]); bone.quaternion.copy(_bq.copy(q).conjugate()).multiply(chain[i]); bone.position.copy(rig.rest[rig.at(bone.name)].p); q = chain[i]; from = strand.at[i]; });
    };
    for (const t of this.tails) hang(t.bones, t.strand, _back, 2 + t.side * .6, .05); hang(this.rope.bones, this.rope.strand, _fore, 5, .02);
    // The sides of it swing out as he turns, and stream as he goes.
    const v = _bb.copy(this.speed).applyQuaternion(_bq.copy(belt.q).conjugate()), spin = Math.abs(this.yaw.v), t = this.time;
    for (const c of this.coat) {
      const out = clamp(spin * .05 - v.x * c.side * .035 - v.y * .02 + Math.sin(t * 5 + c.side) * w.flap * .003, -.25, 1.15), fore = clamp(-v.z * .035 + Math.sin(t * 6.1 + c.side * 2) * w.flap * .004, -.9, .5);
      if (snap) { c.out.set(0); c.fore.set(0); } else { c.out.step(out, 2.6, .38, dt); c.fore.step(fore, 2.4, .38, dt); }
      c.bones.forEach((bone, i) => { const r = rig.rest[rig.at(bone.name)], k = i ? 1.25 : .8; bone.position.copy(r.p); bone.quaternion.copy(r.q); c.swing[i].setFromAxisAngle(Z, c.side * c.out.x * k).multiply(_bq.setFromAxisAngle(X, c.fore.x * k)); });
    }
  }
  /** That, laid on top of however far the sides of it are spread. */
  sides(spread: number): void { const k = 1 - clamp(spread, 0, 1); for (const c of this.coat) c.bones.forEach((bone, i) => { bone.quaternion.multiply(_br.copy(NONE).slerp(c.swing[i], k)); }); }
  /** Thinner as he is longer, and fuller as he is shorter: what he is stuffed with has to be somewhere. */
  fill(): void {
    const k = this.long.x, t = 1 / Math.sqrt(k); for (const id of ['pelvis_vol', 'belly_vol', 'chest_vol'] as const) { const b = this.rig.bone(id); b.scale.x *= t; b.scale.z *= t; b.scale.y *= k; }
    for (const h of HANDS) { this.arm[h].fill(); this.leg[h].fill(); }
  }
}
