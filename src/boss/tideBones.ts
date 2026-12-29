import * as THREE from 'three';
import { RIG_SCHEMA, RIG_SCHEMA_VERSION, type HumanoidJointRole, type HumanoidSemanticMap, type RigDefinition } from '../animation/types';

// KING TIDE'S BONES. A rig is a table of joints in the bind pose, and everything else about it follows from the table:
// the bones, their inverse binds, the proxy that is lofted round them (tideProxy.ts) and the skin that may replace it
// (tideSkin.ts). The king, his groms, their hats, his staff and every piece of his crown are made with this.
//
// Metres, +Y up, facing +Z, his left is +X, soles at y = 0. A bone's own +Y runs to its child and its own +Z is the
// front of him there (on a hand and its fingers, the back of the hand). Names are Unreal's, and only letters, digits and
// `_`: anything else is lost from a node's name when a file is loaded.
//
// A pose is solved in level space, flat, once a fixed step, with no scene graph read or written; `commit` turns it into
// bones, and `present` draws them between the last two steps. A bone is turned and moved, never scaled. Only a `vol` is
// scaled, and nothing but sockets hangs from one, so squash and stretch never shear what is further down.

export type V3 = readonly [number, number, number];
export type Side = 'l' | 'r';
export type JointKind = 'root' | 'bone' | 'vol' | 'socket';
export interface JointSpec {
  readonly id: string;
  readonly parent: string | null;
  /** Where it is, and where its +Y points to (m, model space). */
  readonly head: V3; readonly tail: V3;
  /** What its +Z is turned to, as nearly as its +Y allows. */
  readonly front: V3;
  readonly kind: JointKind;
}

/** Raise it when a joint is moved, renamed or hung from another: skins made on the old table no longer fit. One added at the end of a table does not count. */
export const TIDE_CONTRACT = 1;

const FRONT: V3 = [0, 0, 1], UP: V3 = [0, 1, 0];
export const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const unit = (v: V3): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/** An arm or a leg. The leaves are there if the table has them: `twist` carries the skin of a segment (its volume, and half the roll between what is above it
 * and what is below); `half` sits in the hinge and turns half as far as it does, which is what keeps an elbow thick when it is shut. */
export interface Limb { readonly upper: string; readonly lower: string; readonly end: string; readonly twist: readonly [string, string]; readonly half: string; /** 1 folds back (a knee), -1 folds forward (an elbow). */ readonly fold: 1 | -1 }
export const armOf = (s: Side): Limb => ({ upper: `upperarm_${s}`, lower: `lowerarm_${s}`, end: `hand_${s}`, twist: [`upperarm_twist_01_${s}`, `lowerarm_twist_01_${s}`], half: `elbow_${s}`, fold: -1 });
export const legOf = (s: Side): Limb => ({ upper: `thigh_${s}`, lower: `calf_${s}`, end: `foot_${s}`, twist: [`thigh_twist_01_${s}`, `calf_twist_01_${s}`], half: `knee_${s}`, fold: 1 });

/** Writes a table. The order they are written in is the order of the skeleton, parents first. */
export class Joints {
  readonly table: JointSpec[] = [];
  private add(id: string, parent: string | null, head: V3, tail: V3, front: V3, kind: JointKind): this { this.table.push({ id, parent, head, tail, front, kind }); return this; }
  root(id = 'root', length = .5): this { return this.add(id, null, [0, 0, 0], [0, length, 0], FRONT, 'root'); }
  bone(id: string, parent: string, head: V3, tail: V3, front: V3 = FRONT): this { return this.add(id, parent, head, tail, front, 'bone'); }
  /** A leaf that carries skin and may be scaled. */
  vol(id: string, parent: string, at: V3, length = .4, along: V3 = UP, front: V3 = FRONT): this { return this.add(id, parent, at, plus(at, unit(along), length), front, 'vol'); }
  /** A place on him that the fight or a prop asks for. */
  socket(id: string, parent: string, at: V3, along: V3 = UP, front: V3 = FRONT, length = .2): this { return this.add(id, parent, at, plus(at, unit(along), length), front, 'socket'); }
  /** Two segments and their leaves, from the shoulder or hip to the wrist or ankle. The end joint is the caller's to add. */
  limb(l: Limb, parent: string, from: V3, middle: V3, to: V3): this {
    const mid = (a: V3, b: V3): V3 => plus(a, plus(b, a, -1), .5);
    this.bone(l.upper, parent, from, middle).add(l.twist[0], l.upper, mid(from, middle), middle, FRONT, 'vol');
    this.bone(l.lower, l.upper, middle, to).add(l.half, l.lower, middle, mid(middle, to), FRONT, 'vol');
    return this.add(l.twist[1], l.lower, mid(middle, to), to, FRONT, 'vol');
  }
  /** Both sides of him: `m` puts a point of his left on the side in hand. */
  pair(make: (side: Side, s: 1 | -1, m: (v: V3) => V3) => void): this { make('l', 1, v => v); make('r', -1, v => [-v[0], v[1], v[2]]); return this; }
}

/** What every instance of a rig has in common. Never written to. */
export interface RigPlan {
  readonly table: readonly JointSpec[];
  readonly size: number;
  readonly index: ReadonlyMap<string, number>;
  readonly parent: Int16Array;
  /** All that hangs from each joint, however far down. */
  readonly below: readonly (readonly number[])[];
  /** Bind pose, model space. */
  readonly bind: ReadonlyMap<string, THREE.Matrix4>;
  readonly inverses: THREE.Matrix4[];
  /** Each joint under its parent. */
  readonly rest: readonly { readonly p: THREE.Vector3; readonly q: THREE.Quaternion }[];
  /** Each joint's turn in the bind pose, and that undone. */
  readonly turned: readonly THREE.Quaternion[]; readonly undone: readonly THREE.Quaternion[];
  /** Its arms and legs, as `armOf` and `legOf` name them. */
  readonly limbs: readonly Limb[];
}

const plans = new WeakMap<readonly JointSpec[], Map<number, RigPlan>>();
/** The plan of a table built `size` times as big as it is written. The same one each time. */
export function planRig(table: readonly JointSpec[], size = 1): RigPlan {
  let sizes = plans.get(table); if (!sizes) plans.set(table, sizes = new Map());
  let plan = sizes.get(size); if (!plan) sizes.set(size, plan = makePlan(table, size));
  return plan;
}

function makePlan(table: readonly JointSpec[], size: number): RigPlan {
  const index = new Map<string, number>(), parent = new Int16Array(table.length), below: number[][] = table.map(() => []);
  const bind = new Map<string, THREE.Matrix4>(), inverses: THREE.Matrix4[] = [], rest: { p: THREE.Vector3; q: THREE.Quaternion }[] = [], turned: THREE.Quaternion[] = [], undone: THREE.Quaternion[] = [];
  table.forEach((s, i) => {
    const up = s.parent === null ? -1 : index.get(s.parent) ?? -2, kin = up >= 0 ? table[up].kind : null;
    if (index.has(s.id)) throw new Error(`Rig: ${s.id} is in the table twice`);
    if (/\W/.test(s.id)) throw new Error(`Rig: ${s.id} would not keep its name in a file`);
    if (up === -2) throw new Error(`Rig: ${s.id} comes before its parent ${s.parent}`);
    if ((up < 0) !== (s.kind === 'root') || (up < 0 && i > 0)) throw new Error(`Rig: ${s.id}: the root comes first, and is the only one`);
    if (kin === 'socket' || (kin === 'vol' && s.kind !== 'socket')) throw new Error(`Rig: ${s.id} cannot hang from the ${kin} ${s.parent}`);
    index.set(s.id, i); parent[i] = up;
    for (let k = up; k >= 0; k = parent[k]) below[k].push(i);
    const m = frameOf(s), q = new THREE.Quaternion().setFromRotationMatrix(m); m.setPosition(s.head[0] * size, s.head[1] * size, s.head[2] * size);
    bind.set(s.id, m); inverses.push(m.clone().invert()); turned.push(q); undone.push(q.clone().invert());
    rest.push(up < 0 ? { p: new THREE.Vector3().setFromMatrixPosition(m), q: q.clone() }
      : { p: new THREE.Vector3().setFromMatrixPosition(m).applyMatrix4(inverses[up]), q: undone[up].clone().multiply(q) });
  });
  const limbs = (['l', 'r'] as const).flatMap(side => [armOf(side), legOf(side)]).filter(l => index.has(l.upper) && index.has(l.lower) && index.has(l.end));
  return { table, size, index, parent, below, bind, inverses, rest, turned, undone, limbs };
}

/** The axes a joint is written with, its place left out. */
function frameOf(s: JointSpec): THREE.Matrix4 {
  const y = new THREE.Vector3(...s.tail).sub(_a.set(...s.head)); if (y.length() < 1e-5) throw new Error(`Rig: ${s.id} has no length`); y.normalize();
  const z = new THREE.Vector3(...s.front); z.addScaledVector(y, -z.dot(y)); if (z.length() < 1e-4) throw new Error(`Rig: ${s.id} points where its front does`); z.normalize();
  return new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z);
}

export interface LimbFit { /** Its length, 1 at rest. */ stretch: number; /** How far short of the mark it stopped (m). */ miss: number }

const clamp = THREE.MathUtils.clamp;
/** The last share of a limb's length over which it is let out rather than straightened: without it a knee snaps shut and open as the leg passes its full length. */
const SOFT = .045;

/** One rig, posed. Between `begin` and `commit`, set the joints that act; the rest are carried by their parents as the bind pose has them. Setting a joint again
 * forgets whatever was solved below it, so a trunk can be tried, measured and tried again. */
export class BoneSet {
  /** Holds the bones and what is worn. Leave it where it is: a pose is in the space of whatever this is put into. */
  readonly object = new THREE.Group();
  readonly bones: readonly THREE.Bone[];
  readonly skeleton: THREE.Skeleton;
  /** The solve, by the joint's number: level space. Whole only after `commit`; before it, ask `at` and `way`. */
  readonly p: readonly THREE.Vector3[]; readonly q: readonly THREE.Quaternion[]; readonly s: readonly THREE.Vector3[];
  private readonly solved: Uint8Array;
  private readonly limbs: Limb[];
  private readonly fit: LimbFit = { stretch: 1, miss: 0 };
  // Bones as they are written, the step before and now; and where each joint was in level space.
  private readonly lpWas: THREE.Vector3[]; private readonly lp: THREE.Vector3[];
  private readonly lqWas: THREE.Quaternion[]; private readonly lq: THREE.Quaternion[];
  private readonly lsWas: THREE.Vector3[]; private readonly ls: THREE.Vector3[];
  private readonly was: THREE.Vector3[]; private readonly last: THREE.Vector3[];
  private readonly mounts: { object: THREE.Object3D; chain: number[] }[] = [];

  constructor(readonly plan: RigPlan) {
    const n = plan.table.length, vectors = (): THREE.Vector3[] => Array.from({ length: n }, () => new THREE.Vector3()), ones = (): THREE.Vector3[] => Array.from({ length: n }, () => new THREE.Vector3(1, 1, 1)), turns = (): THREE.Quaternion[] => Array.from({ length: n }, () => new THREE.Quaternion());
    this.p = vectors(); this.q = turns(); this.s = ones(); this.solved = new Uint8Array(n); this.limbs = [...plan.limbs];
    this.lpWas = vectors(); this.lp = vectors(); this.lqWas = turns(); this.lq = turns(); this.lsWas = ones(); this.ls = ones(); this.was = vectors(); this.last = vectors();
    this.bones = plan.table.map((spec, i) => {
      const bone = new THREE.Bone(); bone.name = spec.id;
      bone.position.copy(plan.rest[i].p); bone.quaternion.copy(plan.rest[i].q);
      return bone;
    });
    this.bones.forEach((bone, i) => { const up = plan.parent[i]; (up < 0 ? this.object : this.bones[up]).add(bone); });
    this.skeleton = new THREE.Skeleton(this.bones as THREE.Bone[], plan.inverses);
    this.begin(); this.commit(); this.snap();
  }

  /** The joint's number. A name the table has not is a mistake, and says so. */
  id(name: string): number { const i = this.plan.index.get(name); if (i === undefined) throw new Error(`Rig: there is no ${name}`); return i; }
  has(name: string): boolean { return this.plan.index.has(name); }

  // ---- the solve

  /** A new step: nothing is posed yet. */
  begin(): void { this.solved.fill(0); for (const s of this.s) s.set(1, 1, 1); }

  /** Where a joint is, as far as the solve has got. (The solve's own vector: copy it to keep it.) */
  at(name: string): THREE.Vector3 { return this.p[this.settle(this.id(name))]; }
  /** How it is turned. */
  way(name: string): THREE.Quaternion { return this.q[this.settle(this.id(name))]; }
  /** A point of a joint's own space, out in the level. */
  point(name: string, x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 { const i = this.settle(this.id(name)); return out.set(x, y, z).multiply(this.s[i]).applyQuaternion(this.q[i]).add(this.p[i]); }

  /** Exactly here, turned exactly so. Without a turn it keeps its parent's. */
  place(name: string, at: THREE.Vector3, turn?: THREE.Quaternion): void { const i = this.id(name); this.hang(i, 1); this.p[i].copy(at); if (turn) this.q[i].copy(turn); this.mark(i); }
  /** As its parent carries it, `k` times as far out from it as in the bind pose. */
  carry(name: string, k = 1): void { const i = this.id(name); this.hang(i, k); this.mark(i); }
  /** The same, and turned about HIS axes as the parent carries them: pitch (forward), yaw (to his left), roll (his head to his right). However the bone itself lies. */
  turn(name: string, pitch: number, yaw = 0, roll = 0, k = 1): void {
    const i = this.id(name), up = this.plan.parent[i]; this.hang(i, k);
    _q.setFromEuler(_e.set(pitch, yaw, roll, 'YXZ'));
    if (up < 0) this.q[i].copy(_q).multiply(this.plan.turned[i]); else this.q[i].copy(this.q[up]).multiply(this.plan.undone[up]).multiply(_q).multiply(this.plan.turned[i]);
    this.mark(i);
  }
  /** Turned about its own X: a finger (closes -), a jaw, an elbow (+), a knee (-), a toe. */
  hinge(name: string, angle: number, k = 1): void { const i = this.id(name); this.hang(i, k); this.q[i].multiply(_q.setFromAxisAngle(_X, angle)); this.mark(i); }
  /** Turned exactly so in the level, wherever its parent holds it. */
  face(name: string, turn: THREE.Quaternion, k = 1): void { const i = this.id(name); this.hang(i, k); this.q[i].copy(turn); this.mark(i); }
  /** Its +Y along `along`, its +Z as near to `front` as that leaves. */
  aim(name: string, along: THREE.Vector3, front: THREE.Vector3, k = 1): void { const i = this.id(name); this.hang(i, k); lay(this.q[i], along, front); this.mark(i); }
  /** How big a leaf is, across, along and through. */
  swell(name: string, x: number, y: number, z: number): void {
    const i = this.id(name); if (this.plan.table[i].kind !== 'vol') throw new Error(`Rig: ${name} is not a leaf, and is never scaled`);
    this.settle(i); this.s[i].set(x, y, z); this.mark(i);
  }

  /** Two bones to a point: the wrist or the ankle is ON `to`, unless that is further than `give` times the limb. `pole`: which way the elbow or knee points (level space).
   * Turn the hand or the foot afterwards; `commit` sees to the leaves. The answer is good until the next one. */
  limb(limb: Limb, to: THREE.Vector3, pole: THREE.Vector3, give = 1.15): LimbFit {
    const { plan, p, q, fit } = this, up = this.settle(this.id(limb.upper)), lo = this.id(limb.lower), end = this.id(limb.end), from = p[up];
    let a = plan.rest[lo].p.y, b = plan.rest[end].p.y;
    _u.copy(to).sub(from); let d = _u.length();
    if (d < 1e-5) { _u.set(0, -1, 0); d = 1e-5; } else _u.divideScalar(d);
    // Near its full length the limb is let out a little before it is straight, and all of what is missing beyond it.
    const whole = a + b, soft = whole * SOFT, near = whole - soft; let bent = d, k = 1;
    if (d > near) { bent = near + soft * (1 - Math.exp(-(d - near) / soft)); k = Math.min(give, d / bent); a *= k; b *= k; bent *= k; }
    bent = Math.max(bent, Math.abs(a - b) + .015 * whole);
    fit.stretch = k; fit.miss = Math.abs(d - bent);
    _w.copy(pole).addScaledVector(_u, -pole.dot(_u));
    if (_w.lengthSq() < 1e-8) { _w.set(0, 0, 1).addScaledVector(_u, -_u.z); if (_w.lengthSq() < 1e-8) _w.set(1, 0, 0); }
    _w.normalize();
    const ca = clamp((a * a + bent * bent - b * b) / (2 * a * bent), -1, 1), sa = Math.sqrt(1 - ca * ca), cb = clamp((b * b + bent * bent - a * a) / (2 * b * bent), -1, 1), sb = Math.sqrt(1 - cb * cb), f = limb.fold;
    // (each segment's front lies in the plane of the limb: on the outside of a knee, on the inside of an elbow)
    turnTo(q[up], _a.copy(_u).multiplyScalar(ca).addScaledVector(_w, sa), _b.copy(_u).multiplyScalar(-sa * f).addScaledVector(_w, ca * f));
    this.mark(up); p[lo].copy(from).addScaledVector(_a, a);
    turnTo(q[lo], _a.copy(_u).multiplyScalar(cb).addScaledVector(_w, -sb), _b.copy(_u).multiplyScalar(sb * f).addScaledVector(_w, cb * f));
    this.mark(lo); p[end].copy(p[lo]).addScaledVector(_a, b); q[end].copy(q[lo]).multiply(plan.rest[end].q); this.mark(end);
    if (!this.limbs.some(l => l.upper === limb.upper)) this.limbs.push(limb);
    return fit;
  }

  /** How far a joint is rolled about its own length, or about its parent's, against the bind pose (radians). */
  roll(name: string, about: 'own' | 'parent' = 'own'): number {
    const i = this.settle(this.id(name)), up = this.plan.parent[i]; _r.copy(this.plan.rest[i].q).invert();
    _q.copy(this.q[up]).invert().multiply(this.q[i]); if (about === 'own') _q.premultiply(_r); else _q.multiply(_r);
    // (swung nearly right round, nobody can say how far it is rolled: let go of it before that)
    const size = Math.hypot(_q.y, _q.w); if (size < .15) return 0;
    const t = 2 * Math.atan2(_q.y, _q.w); return (t > Math.PI ? t - Math.PI * 2 : t < -Math.PI ? t + Math.PI * 2 : t) * Math.min(1, (size - .15) / .2);
  }

  /** What a limb does to the skin on it, however it was posed: thinner as it is drawn out, and rolled and bent by halves. */
  private flesh(limb: Limb): void {
    const { plan, p, q, s } = this, up = this.settle(this.id(limb.upper)), lo = this.settle(this.id(limb.lower)), end = this.settle(this.id(limb.end));
    const leaf = (name: string, seg: number, far: number, roll: number): void => {
      const i = plan.index.get(name); if (i === undefined) return;
      const k = p[far].distanceTo(p[seg]) / plan.rest[far].p.length(), thin = 1 / Math.sqrt(k);
      p[i].copy(plan.rest[i].p).multiplyScalar(k).applyQuaternion(q[seg]).add(p[seg]); q[i].copy(q[seg]).multiply(_r.setFromAxisAngle(_Y, roll)).multiply(plan.rest[i].q); s[i].set(thin, k, thin); this.mark(i);
    };
    // The arm's own roll is taken up between the shoulder and the elbow, the hand's between the elbow and the wrist: half of it by the leaf.
    leaf(limb.twist[0], up, lo, -.5 * this.roll(limb.upper)); leaf(limb.twist[1], lo, end, .5 * this.roll(limb.end, 'parent')); leaf(limb.half, lo, end, 0);
    // In the hinge: half way between the forearm as it is and as it would lie if the elbow were as in the bind pose.
    const h = plan.index.get(limb.half); if (h !== undefined) q[h].copy(q[up]).multiply(plan.rest[lo].q).slerp(q[lo], .5).multiply(plan.rest[h].q);
  }

  /** Carried by its parent, which is solved first if it is not. */
  private hang(i: number, k: number): void {
    const up = this.plan.parent[i], rest = this.plan.rest[i], p = this.p[i];
    if (up < 0) { p.copy(rest.p); this.q[i].copy(rest.q); return; }
    this.settle(up); p.copy(rest.p).multiplyScalar(k).multiply(this.s[up]).applyQuaternion(this.q[up]).add(this.p[up]); this.q[i].copy(this.q[up]).multiply(rest.q);
  }
  private settle(i: number): number { if (!this.solved[i]) { this.hang(i, 1); this.solved[i] = 1; } return i; }
  private mark(i: number): void { this.solved[i] = 1; for (const k of this.plan.below[i]) this.solved[k] = 0; }

  // ---- out of the solve

  /** The pose is done: into the bones' own terms, the step before kept. */
  commit(): void {
    for (const limb of this.limbs) this.flesh(limb);
    const { plan, p, q, s, lp, lq, ls } = this;
    for (let i = 0; i < this.bones.length; i++) {
      this.settle(i); this.lpWas[i].copy(lp[i]); this.lqWas[i].copy(lq[i]); this.lsWas[i].copy(ls[i]); this.was[i].copy(this.last[i]); this.last[i].copy(p[i]);
      const up = plan.parent[i]; ls[i].copy(s[i]);
      if (up < 0) { lp[i].copy(p[i]); lq[i].copy(q[i]); }
      else { _q.copy(q[up]).invert(); lp[i].copy(p[i]).sub(p[up]).applyQuaternion(_q).divide(s[up]); lq[i].copy(_q).multiply(q[i]).normalize(); }
      // (the same turn has two names; the one nearer the last step's is the short way round)
      const o = lq[i]; if (o.dot(this.lqWas[i]) < 0) o.set(-o.x, -o.y, -o.z, -o.w);
    }
  }

  /** As it stands, with no motion behind it: after a cut. */
  snap(): void {
    for (let i = 0; i < this.bones.length; i++) { this.lpWas[i].copy(this.lp[i]); this.lqWas[i].copy(this.lq[i]); this.lsWas[i].copy(this.ls[i]); this.last[i].copy(this.p[i]); this.was[i].copy(this.p[i]); }
    this.present(1);
  }

  /** Draw it `alpha` of the way from the step before to the last one. */
  present(alpha: number): void {
    const a = clamp(alpha, 0, 1);
    for (let i = 0; i < this.bones.length; i++) {
      const bone = this.bones[i];
      bone.position.lerpVectors(this.lpWas[i], this.lp[i], a); bone.quaternion.slerpQuaternions(this.lqWas[i], this.lq[i], a); bone.scale.lerpVectors(this.lsWas[i], this.ls[i], a);
    }
    for (const m of this.mounts) {
      const { position, quaternion } = m.object; position.set(0, 0, 0); quaternion.identity();
      for (const i of m.chain) { const b = this.bones[i]; position.multiply(b.scale).applyQuaternion(b.quaternion).add(b.position); quaternion.premultiply(b.quaternion); }
    }
  }

  /** Where a socket is at the end of the fixed step (not of the frame being drawn): what the fight may ask. */
  socket(name: string, out: THREE.Vector3): THREE.Vector3 { return out.copy(this.last[this.id(name)]); }
  /** How fast a joint went in the last step (m/s). */
  speed(name: string, dt: number, out: THREE.Vector3): THREE.Vector3 { const i = this.id(name); return out.subVectors(this.last[i], this.was[i]).divideScalar(Math.max(dt, 1e-6)); }

  /** Stand something in a socket, drawn with the bones but not squashed with the leaf it is on. It stays a child of `object`, so taken off it is where it was. */
  mount(object: THREE.Object3D, socket: string): void {
    this.unmount(object); const chain: number[] = []; for (let i = this.id(socket); i >= 0; i = this.plan.parent[i]) chain.push(i);
    this.mounts.push({ object, chain }); this.object.add(object);
  }
  unmount(object: THREE.Object3D): void { const i = this.mounts.findIndex(m => m.object === object); if (i >= 0) this.mounts.splice(i, 1); }

  dispose(): void { this.object.removeFromParent(); this.skeleton.dispose(); }
}

/** A turn whose +Y runs along `along` and whose +Z is as near to `front` as that leaves. */
export function lay(out: THREE.Quaternion, along: THREE.Vector3, front: THREE.Vector3): THREE.Quaternion {
  _a.copy(along).normalize(); _b.copy(front).addScaledVector(_a, -front.dot(_a));
  if (_b.lengthSq() < 1e-8) { _b.set(0, 0, 1).addScaledVector(_a, -_a.z); if (_b.lengthSq() < 1e-8) _b.set(1, 0, 0); }
  return turnTo(out, _a, _b.normalize());
}
/** The same of two directions that are square to each other already. */
function turnTo(out: THREE.Quaternion, y: THREE.Vector3, z: THREE.Vector3): THREE.Quaternion { return out.setFromRotationMatrix(_m.makeBasis(_c.crossVectors(y, z), y, z)); }

// ---- springs: `hz` how fast it answers, `damping` 1 for no overshoot; steady at any step. All of them come to rest: a body that is asked for nothing stands still.

const NEAR = 1e-4, SLOW = 1e-3;
/** The implicit step shared by them all: what is left of the way, of the speed, and what the pull adds. */
function answer(hz: number, damping: number, dt: number): { keep: number; det: number; pull: number } {
  const w = Math.PI * 2 * hz, pull = w * w * dt; _step.keep = 1 + 2 * dt * damping * w; _step.pull = pull; _step.det = 1 / (_step.keep + dt * pull); return _step;
}
const _step = { keep: 1, det: 1, pull: 0 };

export class Spring {
  v = 0;
  constructor(public x = 0) {}
  step(to: number, hz: number, damping: number, dt: number): number {
    if (dt <= 0) return this.x;
    const { keep, det, pull } = answer(hz, damping, dt), x = this.x;
    this.x = (keep * x + dt * this.v + dt * pull * to) * det; this.v = (this.v + pull * (to - x)) * det;
    if (Math.abs(this.x - to) < NEAR && Math.abs(this.v) < SLOW) { this.x = to; this.v = 0; }
    return this.x;
  }
  /** A knock: so much faster, from here. */
  kick(v: number): void { this.v += v; }
  set(x: number): void { this.x = x; this.v = 0; }
}

export class Spring3 {
  readonly x = new THREE.Vector3();
  readonly v = new THREE.Vector3();
  step(to: THREE.Vector3, hz: number, damping: number, dt: number): THREE.Vector3 {
    if (dt <= 0) return this.x;
    const { keep, det, pull } = answer(hz, damping, dt), { x, v } = this;
    const nx = (keep * x.x + dt * v.x + dt * pull * to.x) * det, ny = (keep * x.y + dt * v.y + dt * pull * to.y) * det, nz = (keep * x.z + dt * v.z + dt * pull * to.z) * det;
    v.set((v.x + pull * (to.x - x.x)) * det, (v.y + pull * (to.y - x.y)) * det, (v.z + pull * (to.z - x.z)) * det); x.set(nx, ny, nz);
    if (x.distanceToSquared(to) < NEAR * NEAR && v.lengthSq() < SLOW * SLOW) { x.copy(to); v.set(0, 0, 0); }
    return x;
  }
  kick(v: THREE.Vector3): void { this.v.add(v); }
  set(to: THREE.Vector3): void { this.x.copy(to); this.v.set(0, 0, 0); }
}

/** A turn that follows a turn, the short way round. `v` is its rate, a vector (rad/s). */
export class SpringTurn {
  readonly x = new THREE.Quaternion();
  readonly v = new THREE.Vector3();
  step(to: THREE.Quaternion, hz: number, damping: number, dt: number): THREE.Quaternion {
    if (dt <= 0) return this.x;
    const { det, pull } = answer(hz, damping, dt), { x, v } = this;
    // What is left to turn, as an axis times an angle; then the ordinary spring, from nothing to that.
    _q.copy(x).invert().premultiply(to); if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
    const sin = Math.hypot(_q.x, _q.y, _q.z), left = 2 * Math.atan2(sin, _q.w); _a.set(_q.x, _q.y, _q.z).multiplyScalar(sin > 1e-9 ? left / sin : 2);
    _b.copy(v).addScaledVector(_a, pull).multiplyScalar(dt * det); v.addScaledVector(_a, pull).multiplyScalar(det);
    const by = _b.length(); if (by > 1e-12) x.premultiply(_q.setFromAxisAngle(_b.divideScalar(by), by)).normalize();
    if (left < NEAR && v.lengthSq() < SLOW * SLOW) { x.copy(to); v.set(0, 0, 0); }
    return x;
  }
  set(to: THREE.Quaternion): void { this.x.copy(to); this.v.set(0, 0, 0); }
}

// ---- for the animation system

const ROLES: Readonly<Record<string, HumanoidJointRole>> = { root: 'root', pelvis: 'hips', spine_01: 'spine', spine_03: 'chest', neck_01: 'neck', head: 'head',
  clavicle_l: 'clavicleLeft', upperarm_l: 'upperArmLeft', lowerarm_l: 'lowerArmLeft', hand_l: 'handLeft', thigh_l: 'upperLegLeft', calf_l: 'lowerLegLeft', foot_l: 'footLeft', ball_l: 'toesLeft',
  clavicle_r: 'clavicleRight', upperarm_r: 'upperArmRight', lowerarm_r: 'lowerArmRight', hand_r: 'handRight', thigh_r: 'upperLegRight', calf_r: 'lowerLegRight', foot_r: 'footRight', ball_r: 'toesRight' };

/** The same joints as the project's animation tools know a rig. */
export function rigDefinition(id: string, name: string, plan: RigPlan): RigDefinition {
  const other = (n: string): string | undefined => { const m = /_[lr](?=_|$)/.exec(n); if (!m) return undefined; const to = n.slice(0, m.index) + (m[0] === '_l' ? '_r' : '_l') + n.slice(m.index + 2); return plan.index.has(to) ? to : undefined; };
  const joints = plan.table.filter(s => s.kind !== 'socket'), long = new Set(plan.limbs.flatMap(l => [l.upper, l.lower]));
  const humanoid: Partial<Record<HumanoidJointRole, string>> = {}; for (const s of joints) if (ROLES[s.id]) humanoid[ROLES[s.id]] = s.id;
  return {
    schema: RIG_SCHEMA, version: RIG_SCHEMA_VERSION, id, name, rootJointId: plan.table[0].id,
    coordinateSystem: { handedness: 'right', up: 'Y', localForward: '+Z', units: 'm', worldUnitApproximation: 'metres' },
    joints: joints.map(s => {
      const rest = plan.rest[plan.index.get(s.id)!];
      return { id: s.id, nodeName: s.id, parentId: s.parent, type: s.kind === 'vol' ? 'deform' : 'bone', role: ROLES[s.id], mirrorId: other(s.id),
        rest: { position: rest.p.toArray(), quaternion: rest.q.toArray() as [number, number, number, number], scale: [1, 1, 1] },
        ...(long.has(s.id) ? { stretch: { mode: 'translate-children' as const, controlId: `deform.${s.id}.length`, lengthAxis: [0, 1, 0] as [number, number, number], min: .7, max: 1.35, preserveVolume: true, childIds: joints.filter(c => c.parent === s.id).map(c => c.id) } } : {}) };
    }),
    sockets: plan.table.filter(s => s.kind === 'socket').map(s => ({ id: s.id, nodeName: s.id, parentJointId: s.parent!, mirrorId: other(s.id) })),
    controls: [...long].map(n => { const m = other(n); return { id: `deform.${n}.length`, defaultValue: 1, min: .7, max: 1.35, mirrorId: m && `deform.${m}.length` }; }),
    ...(Object.keys(humanoid).length === Object.keys(ROLES).length ? { humanoid: humanoid as HumanoidSemanticMap } : {}),
    mirror: { axis: 'x', jointPairs: joints.filter(s => /_l(_|$)/.test(s.id) && other(s.id)).map(s => [s.id, other(s.id)!]) },
    metadata: { contract: TIDE_CONTRACT, size: plan.size },
  };
}

const _X = new THREE.Vector3(1, 0, 0), _Y = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3();
const _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4();
