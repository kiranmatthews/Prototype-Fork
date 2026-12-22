import * as THREE from 'three';

// THE UTU BOYS' BODIES. One skeleton, three builds. The encounter says where a koala sits, which way his back bends,
// what he looks at and where each fist is; springs carry every one of those over time, so a blow, a heave and a laugh
// overlap and settle by themselves, and the limbs are solved to the fists and the boots. All of it is worked out in
// level space at the fixed step with no renderer, and drawn between steps.
//
// A skin hangs on these bones and nothing else: utuSkins.ts dresses them, and a modelled character with the same bone
// names can take its place. The trunk and the head keep their volume on leaf bones (`…Vol`), which are squashed and
// stretched freely because nothing hangs from them; a limb stretches by moving the joint below it.

export interface KoalaBuild {
  name: 'Torch' | 'Lash' | 'Brute';
  /** Trunk: hips to waist, waist to chest, chest to neck, neck to the head's middle (m). */
  waist: number; chest: number; neck: number; head: number;
  /** The head's radius. */
  skull: number;
  /** Half the shoulders' width, how far below the neck they sit; half the hips' width. */
  shoulders: number; drop: number; hips: number;
  /** Upper arm, forearm, fist; thigh, shin, foot. */
  arm: readonly [number, number, number];
  leg: readonly [number, number, number];
  /** How big a man he is in the trunk (radius at the belly and at the chest). */
  belly: number; barrel: number;
  /** How quickly his weight follows him (Hz): the big one is slower. */
  pace: number;
}

export const TORCH: KoalaBuild = { name: 'Torch', waist: .8, chest: .95, neck: .72, head: .92, skull: 1.02, shoulders: 1.12, drop: .3, hips: .62,
  arm: [1.32, 1.28, .5], leg: [1.25, 1.2, .8], belly: 1.32, barrel: 1.12, pace: 1 };
export const LASH: KoalaBuild = { name: 'Lash', waist: .95, chest: 1.12, neck: .85, head: 1.02, skull: .94, shoulders: 1.05, drop: .28, hips: .5,
  arm: [1.68, 1.66, .5], leg: [1.6, 1.6, .85], belly: .78, barrel: .92, pace: 1.18 };
export const BRUTE: KoalaBuild = { name: 'Brute', waist: 1.5, chest: 1.75, neck: 1.25, head: 1.55, skull: 1.78, shoulders: 2.15, drop: .6, hips: 1.15,
  arm: [2.7, 2.6, 1], leg: [2.3, 2.1, 1.4], belly: 2.15, barrel: 2.1, pace: .72 };

export type Hand = 'l' | 'r';
export const KOALA_BONES = ['hips', 'hipsVol', 'spine', 'spineVol', 'chest', 'chestVol', 'neck', 'head', 'headVol', 'jaw', 'earL', 'earR', 'hair', 'hair2',
  'armL', 'foreL', 'handL', 'gripL', 'armR', 'foreR', 'handR', 'gripR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'] as const;
export type KoalaBone = typeof KOALA_BONES[number];
const PARENT: Record<KoalaBone, KoalaBone | null> = {
  hips: null, hipsVol: 'hips', spine: 'hips', spineVol: 'spine', chest: 'spine', chestVol: 'chest', neck: 'chest', head: 'neck', headVol: 'head', jaw: 'head',
  earL: 'head', earR: 'head', hair: 'head', hair2: 'hair',
  armL: 'chest', foreL: 'armL', handL: 'foreL', gripL: 'handL', armR: 'chest', foreR: 'armR', handR: 'foreR', gripR: 'handR',
  legL: 'hips', shinL: 'legL', footL: 'shinL', legR: 'hips', shinR: 'legR', footR: 'shinR',
};

/** Each bone's place under its parent in the bind pose: standing, arms straight out to the sides, facing +Z. A limb
 * runs down its own -Y; its elbow or knee turns about its own X. His left is +X. */
export function koalaRest(b: KoalaBuild): Record<KoalaBone, { p: THREE.Vector3; q: THREE.Quaternion }> {
  const at = (x: number, y: number, z: number, rz = 0): { p: THREE.Vector3; q: THREE.Quaternion } =>
    ({ p: new THREE.Vector3(x, y, z), q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rz) });
  const R = b.skull, out = Math.PI / 2;
  return {
    hips: at(0, 0, 0), hipsVol: at(0, 0, 0), spine: at(0, b.waist, -.04 * R), spineVol: at(0, 0, 0), chest: at(0, b.chest, .02 * R), chestVol: at(0, 0, 0),
    neck: at(0, b.neck, .1 * R), head: at(0, b.head, .22 * R), headVol: at(0, 0, 0), jaw: at(0, -.36 * R, .3 * R),
    earL: at(.78 * R, .56 * R, -.06 * R), earR: at(-.78 * R, .56 * R, -.06 * R),
    hair: b.name === 'Brute' ? at(0, -.62 * R, .5 * R) : at(0, .86 * R, .05 * R), hair2: b.name === 'Brute' ? at(0, -.62 * R, .02 * R) : at(0, .42 * R, -.1 * R),
    armL: at(b.shoulders, b.neck - b.drop, 0, out), foreL: at(0, -b.arm[0], 0), handL: at(0, -b.arm[1], 0), gripL: at(0, -b.arm[2] * .55, 0),
    armR: at(-b.shoulders, b.neck - b.drop, 0, -out), foreR: at(0, -b.arm[0], 0), handR: at(0, -b.arm[1], 0), gripR: at(0, -b.arm[2] * .55, 0),
    legL: at(b.hips, -.1, 0), shinL: at(0, -b.leg[0], 0), footL: at(0, -b.leg[1], 0),
    legR: at(-b.hips, -.1, 0), shinR: at(0, -b.leg[0], 0), footR: at(0, -b.leg[1], 0),
  };
}

const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;

/** A damped spring on a number: `hz` how fast it answers, `damping` 1 for no overshoot. Stable at any step. */
export class Spring {
  v = 0;
  constructor(public x = 0) {}
  step(to: number, hz: number, damping: number, dt: number): number {
    const w = Math.PI * 2 * hz, f = 1 + 2 * dt * damping * w, oo = w * w, hoo = dt * oo, det = 1 / (f + dt * hoo);
    const x = (f * this.x + dt * this.v + dt * hoo * to) * det;
    this.v = (this.v + hoo * (to - this.x)) * det;
    return this.x = x;
  }
  set(x: number): void { this.x = x; this.v = 0; }
}
export class Spring3 {
  readonly v = new THREE.Vector3();
  readonly x = new THREE.Vector3();
  step(to: THREE.Vector3, hz: number, damping: number, dt: number): THREE.Vector3 {
    const w = Math.PI * 2 * hz, f = 1 + 2 * dt * damping * w, oo = w * w, hoo = dt * oo, det = 1 / (f + dt * hoo);
    const x = this.x, v = this.v;
    const nx = (f * x.x + dt * v.x + dt * hoo * to.x) * det, ny = (f * x.y + dt * v.y + dt * hoo * to.y) * det, nz = (f * x.z + dt * v.z + dt * hoo * to.z) * det;
    v.set((v.x + hoo * (to.x - x.x)) * det, (v.y + hoo * (to.y - x.y)) * det, (v.z + hoo * (to.z - x.z)) * det);
    return x.set(nx, ny, nz);
  }
  set(to: THREE.Vector3): void { this.x.copy(to); this.v.set(0, 0, 0); }
}

/** Where a fist is wanted. */
export interface HandPose {
  /** Level space. */
  readonly at: THREE.Vector3;
  /** Which way the elbow points, in his own frame (right-handed: left, up, forward). */
  readonly elbow: THREE.Vector3;
  /** How fast the fist follows (Hz) and how it settles; a pinned fist is exactly where it is put. */
  hz: number; damping: number; pin: boolean;
  /** 0 an open paw, 1 a fist. */
  grip: number;
  /** Bend of the wrist (radians). */
  wrist: number;
}

/** What the encounter asks of a body each step; the springs do the rest. */
export interface KoalaPose {
  /** The middle of the hips, level space, and how the hips are turned: heading (0 faces the lens, +90° east), pitch
   * (forward), roll (to his left). */
  readonly hips: THREE.Vector3;
  yaw: number; pitch: number; roll: number;
  /** The back: bent forward, swayed to his left, twisted to his left (radians, over the whole trunk). */
  bend: number; sway: number; twist: number;
  /** What he looks at (level space), or straight ahead; a nod (+ down) and a tilt on top. */
  look: THREE.Vector3 | null;
  nod: number; tilt: number;
  readonly hand: Record<Hand, HandPose>;
  /** Boots, level space, and their toes' pitch. */
  readonly foot: Record<Hand, THREE.Vector3>;
  toe: number;
  jaw: number;
  /** Breath: how deep and how quick. */
  breath: number;
  /** How quickly the trunk follows (1 is his own pace). */
  haste: number;
  /** The trunk's own length, 1 at rest: squashed or drawn out. */
  stretch: number;
}

const handPose = (s: number): HandPose => ({ at: new THREE.Vector3(), elbow: new THREE.Vector3(s * .7, -.6, -.5), hz: 3.4, damping: .62, pin: false, grip: 1, wrist: 0 });

export class UtuKoala {
  readonly root = new THREE.Group();
  readonly bones = {} as Record<KoalaBone, THREE.Bone>;
  readonly pose: KoalaPose;
  /** Measured after the solve, level space: each fist's middle, the head's middle, the top of the skull, and the way he
   * faces. */
  readonly fist: Record<Hand, THREE.Vector3> = { l: new THREE.Vector3(), r: new THREE.Vector3() };
  readonly headAt = new THREE.Vector3();
  readonly crown = new THREE.Vector3();
  readonly facing = new THREE.Vector3(0, 0, 1);
  /** Face: 0..1 each. The skin reads these. */
  readonly face = { rage: 0, dizzy: 0, wince: 0, glow: 0, bruise: 0 };

  private readonly rest: ReturnType<typeof koalaRest>;
  private readonly order: THREE.Bone[] = [];
  private readonly pp: Float32Array; private readonly pc: Float32Array;
  private readonly qp: THREE.Quaternion[] = []; private readonly qc: THREE.Quaternion[] = [];
  private readonly sp: THREE.Vector3[] = []; private readonly sc: THREE.Vector3[] = [];
  private readonly world = {} as Record<KoalaBone, { p: THREE.Vector3; q: THREE.Quaternion }>;
  private readonly hipsS = new Spring3();
  private readonly turn = { yaw: new Spring(), pitch: new Spring(), roll: new Spring(), bend: new Spring(), sway: new Spring(), twist: new Spring(),
    nod: new Spring(), tilt: new Spring(), jaw: new Spring(), stretch: new Spring(1), gulp: new Spring(), earL: new Spring(), earR: new Spring(),
    earFlap: new Spring(), hairX: new Spring(), hairZ: new Spring(), hair2X: new Spring(), hair2Z: new Spring(), gripL: new Spring(1), gripR: new Spring(1),
    chestLag: new Spring(), headYaw: new Spring(), headPitch: new Spring() };
  private readonly hands: Record<Hand, Spring3> = { l: new Spring3(), r: new Spring3() };
  private readonly feet: Record<Hand, Spring3> = { l: new Spring3(), r: new Spring3() };
  private readonly headPrev = new THREE.Vector3();
  private readonly headVel = new THREE.Vector3();
  private breathT = 0;
  private squashV = 0;
  private fresh = true;

  constructor(readonly build: KoalaBuild) {
    this.root.name = build.name;
    this.rest = koalaRest(build);
    for (const name of KOALA_BONES) {
      const bone = new THREE.Bone();
      bone.name = name;
      this.bones[name] = bone;
      const parent = PARENT[name];
      (parent ? this.bones[parent] : this.root).add(bone);
      bone.position.copy(this.rest[name].p); bone.quaternion.copy(this.rest[name].q);
      this.order.push(bone);
      this.qp.push(new THREE.Quaternion()); this.qc.push(new THREE.Quaternion());
      this.sp.push(new THREE.Vector3(1, 1, 1)); this.sc.push(new THREE.Vector3(1, 1, 1));
      this.world[name] = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
    }
    this.pp = new Float32Array(this.order.length * 3); this.pc = new Float32Array(this.order.length * 3);
    this.pose = { hips: new THREE.Vector3(), yaw: 0, pitch: 0, roll: 0, bend: 0, sway: 0, twist: 0, look: null, nod: 0, tilt: 0,
      hand: { l: handPose(1), r: handPose(-1) }, foot: { l: new THREE.Vector3(), r: new THREE.Vector3() }, toe: 0, jaw: 0, breath: 1, haste: 1, stretch: 1 };
  }

  /** The bones' order, for a skin's skeleton. */
  get skeletonBones(): THREE.Bone[] { return this.order; }

  /** Every bone's inverse matrix in the bind pose, for a skin made in it. */
  bindInverses(): THREE.Matrix4[] {
    const world = {} as Record<KoalaBone, THREE.Matrix4>;
    return KOALA_BONES.map(name => {
      const m = new THREE.Matrix4().compose(this.rest[name].p, this.rest[name].q, _one), parent = PARENT[name];
      world[name] = parent ? world[parent].clone().multiply(m) : m;
      return world[name].clone().invert();
    });
  }

  /** A blow to the whole body: squashed (+) or drawn out (-), springing back. */
  jolt(amount: number): void { this.squashV -= amount * 9; }

  /** A point of his own frame (his left, up, forward; metres from the middle of the chest) in level space. */
  local(x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    const c = Math.cos(this.pose.yaw), s = Math.sin(this.pose.yaw), h = this.pose.hips;
    return out.set(h.x + c * x + s * z, h.y + this.build.waist + this.build.chest + y, h.z - s * x + c * z);
  }

  /** Go to the pose at once, with no motion behind it. */
  snap(): void {
    const p = this.pose, t = this.turn;
    this.hipsS.set(p.hips);
    t.yaw.set(p.yaw); t.pitch.set(p.pitch); t.roll.set(p.roll); t.bend.set(p.bend); t.sway.set(p.sway); t.twist.set(p.twist);
    t.nod.set(p.nod); t.tilt.set(p.tilt); t.jaw.set(p.jaw); t.stretch.set(p.stretch); t.headYaw.set(0); t.headPitch.set(0);
    for (const s of [t.earL, t.earR, t.earFlap, t.hairX, t.hairZ, t.hair2X, t.hair2Z, t.chestLag, t.gulp]) s.set(0);
    for (const h of ['l', 'r'] as const) { this.hands[h].set(p.hand[h].at); this.feet[h].set(p.foot[h]); }
    this.squashV = 0; this.fresh = true;
    this.update(0);
    this.pp.set(this.pc);
    for (let i = 0; i < this.order.length; i++) { this.qp[i].copy(this.qc[i]); this.sp[i].copy(this.sc[i]); }
    this.present(1);
  }

  update(dt: number): void {
    const p = this.pose, b = this.build, t = this.turn, w = this.world, r = this.rest, pace = b.pace * p.haste;
    this.pp.set(this.pc);
    for (let i = 0; i < this.order.length; i++) { this.qp[i].copy(this.qc[i]); this.sp[i].copy(this.sc[i]); }
    if (dt > 0) {
      this.hipsS.step(p.hips, 5 * pace, .7, dt);
      t.yaw.step(p.yaw, 2.2 * pace, .78, dt); t.pitch.step(p.pitch, 3 * pace, .6, dt); t.roll.step(p.roll, 3 * pace, .6, dt);
      t.bend.step(p.bend, 2.9 * pace, .52, dt); t.sway.step(p.sway, 2.7 * pace, .52, dt); t.twist.step(p.twist, 2.7 * pace, .55, dt);
      t.nod.step(p.nod, 3.4 * pace, .5, dt); t.tilt.step(p.tilt, 3 * pace, .5, dt); t.jaw.step(p.jaw, 6, .55, dt);
      t.stretch.v += this.squashV; this.squashV = 0;
      t.stretch.step(p.stretch, 3.4 * pace, .34, dt);
      this.breathT += dt * (1.1 + p.breath * .9);
    }
    const breath = Math.sin(this.breathT * 2.1) * .018 * p.breath, stretch = clamp(t.stretch.x, .62, 1.4);
    // The trunk.
    const hips = w.hips;
    hips.p.copy(this.hipsS.x);
    hips.q.setFromEuler(_e.set(t.pitch.x, t.yaw.x, -t.roll.x, 'YXZ'));
    this.hang('spine', 'hips', _v.copy(r.spine.p).multiplyScalar(stretch), _e.set(t.bend.x * .36, t.twist.x * .4, -t.sway.x * .4, 'YXZ'));
    this.hang('chest', 'spine', _v.copy(r.chest.p).multiplyScalar(stretch), _e.set(t.bend.x * .4, t.twist.x * .6, -t.sway.x * .4, 'YXZ'));
    // (a second bend, later than the first: the shoulders trail the hips)
    if (dt > 0) t.chestLag.step(t.bend.v * .05, 2.4 * pace, .4, dt);
    w.chest.q.multiply(_q.setFromAxisAngle(_X, clamp(-t.chestLag.x, -.3, .3)));
    this.hang('neck', 'chest', _v.copy(r.neck.p).multiplyScalar(lerp(1, stretch, .6)), _e.set(t.bend.x * .12, 0, -t.sway.x * .1, 'YXZ'));
    // The head turns to what he looks at, as far as a neck turns.
    let yaw = 0, pitch = 0;
    if (p.look) {
      _v.copy(p.look).sub(w.neck.p); _v.y -= b.head * .6;
      _v.applyQuaternion(_q.copy(w.neck.q).invert());
      yaw = clamp(Math.atan2(_v.x, _v.z), -1.15, 1.15); pitch = clamp(-Math.atan2(_v.y, Math.hypot(_v.x, _v.z)), -.6, .75);
    }
    if (dt > 0) { t.headYaw.step(yaw, 2.6 * pace, .62, dt); t.headPitch.step(pitch, 2.6 * pace, .62, dt); }
    else { t.headYaw.set(yaw); t.headPitch.set(pitch); }
    this.hang('head', 'neck', _v.copy(r.head.p).multiplyScalar(lerp(1, stretch, .35)), _e.set(t.headPitch.x + t.nod.x, t.headYaw.x, -t.tilt.x, 'YXZ'));
    this.hang('jaw', 'head', r.jaw.p, _e.set(clamp(t.jaw.x, -.1, 1.15) * .62, 0, 0, 'YXZ'));
    // What the head's own motion does to his ears and his hair.
    const head = w.head;
    if (this.fresh || dt <= 0) { this.headPrev.copy(head.p); this.headVel.set(0, 0, 0); this.fresh = false; }
    else {
      _v.copy(head.p).sub(this.headPrev).divideScalar(dt); this.headPrev.copy(head.p);
      _u.copy(_v).sub(this.headVel).divideScalar(dt); this.headVel.copy(_v);
      _u.applyQuaternion(_q.copy(head.q).invert());
      const ax = clamp(_u.x * .012, -1.6, 1.6), ay = clamp(_u.y * .012, -1.6, 1.6), az = clamp(_u.z * .012, -1.6, 1.6);
      t.earFlap.step(clamp(ay, -.7, .7), 4.2, .24, dt);
      t.earL.step(clamp(ax, -.5, .5), 4.6, .25, dt); t.earR.step(clamp(ax, -.5, .5), 4.2, .25, dt);
      t.hairX.step(clamp(-az, -.8, .8), 2.6, .3, dt); t.hairZ.step(clamp(ax, -.8, .8), 2.6, .3, dt);
      t.hair2X.step(t.hairX.x * 1.3, 2.1, .28, dt); t.hair2Z.step(t.hairZ.x * 1.3, 2.1, .28, dt);
      t.gulp.step(clamp(-ay, -.5, .5), 3, .3, dt);
    }
    this.hang('earL', 'head', r.earL.p, _e.set(t.earFlap.x * .25, 0, t.earL.x * .6 - t.earFlap.x * .55, 'YXZ'));
    this.hang('earR', 'head', r.earR.p, _e.set(t.earFlap.x * .25, 0, t.earR.x * .6 + t.earFlap.x * .55, 'YXZ'));
    this.hang('hair', 'head', r.hair.p, _e.set(t.hairX.x * .6, 0, t.hairZ.x * .6, 'YXZ'));
    this.hang('hair2', 'hair', r.hair2.p, _e.set(t.hair2X.x * .7, 0, t.hair2Z.x * .7, 'YXZ'));
    this.crown.set(0, b.skull * .98, -.04 * b.skull).applyQuaternion(head.q).add(head.p);
    this.headAt.copy(head.p);
    this.facing.set(0, 0, 1).applyQuaternion(head.q);
    // The limbs.
    for (const h of ['l', 'r'] as const) {
      const S = h === 'l' ? 'L' : 'R', want = p.hand[h], hand = this.hands[h];
      if (dt > 0 && !want.pin) hand.step(want.at, want.hz, want.damping, dt); else { if (dt > 0) hand.v.copy(want.at).sub(hand.x).divideScalar(dt); hand.x.copy(want.at); }
      this.hang(`arm${S}`, 'chest', _v.copy(r[`arm${S}`].p).multiplyScalar(1), null);
      _pole.copy(want.elbow).applyQuaternion(w.chest.q);
      this.limb(`arm${S}`, `fore${S}`, `hand${S}`, hand.x, _pole, b.arm[0], b.arm[1], -1, 1.22);
      const hw = w[`hand${S}`];
      hw.q.copy(w[`fore${S}`].q).multiply(_q.setFromAxisAngle(_X, -want.wrist));
      const grip = t[`grip${S}`].step(want.grip, 7, .7, Math.max(dt, 1e-4));
      this.hang(`grip${S}`, `hand${S}`, r[`grip${S}`].p, _e.set(-lerp(-.2, 2.3, grip), 0, 0, 'YXZ'));
      this.fist[h].set(0, -b.arm[2] * .5, 0).applyQuaternion(hw.q).add(hw.p);
      const foot = this.feet[h];
      if (dt > 0) foot.step(p.foot[h], 7, .8, dt);
      this.hang(`leg${S}`, 'hips', r[`leg${S}`].p, null);
      _pole.set(h === 'l' ? .45 : -.45, .25, 1).applyQuaternion(w.hips.q);
      this.limb(`leg${S}`, `shin${S}`, `foot${S}`, foot.x, _pole, b.leg[0], b.leg[1], 1, 1.12);
      w[`foot${S}`].q.setFromEuler(_e.set(p.toe, t.yaw.x + (h === 'l' ? .3 : -.3), 0, 'YXZ'));
    }
    // Volume: a trunk squashed is a trunk widened.
    const wide = 1 / Math.sqrt(stretch), gulp = t.gulp.x;
    const vol = (name: 'hipsVol' | 'spineVol' | 'chestVol' | 'headVol', sx: number, sy: number, sz: number): void => {
      w[name].p.copy(w[PARENT[name]!].p); w[name].q.copy(w[PARENT[name]!].q);
      this.sc[KOALA_BONES.indexOf(name)].set(sx, sy, sz);
    };
    vol('hipsVol', wide, stretch, wide);
    vol('spineVol', wide * (1 + breath * .6 + gulp * .1), stretch * (1 - gulp * .16), wide * (1 + breath + gulp * .16));
    w.spineVol.p.y -= gulp * .16 * b.belly;
    vol('chestVol', wide * (1 + breath), stretch, wide * (1 + breath * 1.4));
    const hs = lerp(1, stretch, .55), hw = 1 / Math.sqrt(hs);
    vol('headVol', hw, hs, hw);
    this.writeBones();
  }

  /** Hang a bone from its parent: its place there, and a turn (none: the bind pose's own). */
  private hang(name: KoalaBone, parent: KoalaBone, p: THREE.Vector3, e: THREE.Euler | null): void {
    const w = this.world[name], up = this.world[parent];
    w.p.copy(p).applyQuaternion(up.q).add(up.p);
    w.q.copy(up.q);
    if (e) w.q.multiply(_q.setFromEuler(e)); else w.q.multiply(this.rest[name].q);
  }

  /** Two bones to a point: `bend` -1 folds forward of the limb (an elbow), +1 behind it (a knee). A point out of reach
   * draws the limb out, up to `give` times its length. */
  private limb(upper: KoalaBone, lower: KoalaBone, end: KoalaBone, to: THREE.Vector3, pole: THREE.Vector3, a: number, b: number, bend: number, give: number): void {
    const S = this.world[upper].p;
    _u.copy(to).sub(S);
    let d = _u.length();
    if (d < 1e-4) { _u.set(0, -1, 0); d = 1e-4; } else _u.divideScalar(d);
    let la = a, lb = b;
    const reach = (a + b) * .998;
    if (d > reach) { const s = Math.min(give, d / reach); la *= s; lb *= s; d = Math.min(d, (la + lb) * .998); }
    d = Math.max(d, Math.abs(la - lb) + .02);
    _w.copy(pole).addScaledVector(_u, -pole.dot(_u));
    if (_w.lengthSq() < 1e-6) _w.set(0, 0, 1).addScaledVector(_u, -_u.z);
    _w.normalize();
    const cosA = clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
    const cosB = clamp((lb * lb + d * d - la * la) / (2 * lb * d), -1, 1), sinB = Math.sqrt(1 - cosB * cosB);
    // Upper: down its own -Y to the joint; Z square to it in the plane of the limb.
    _d1.copy(_u).multiplyScalar(cosA).addScaledVector(_w, sinA);
    _d2.copy(_u).multiplyScalar(cosB).addScaledVector(_w, -sinB);
    if (bend < 0) { _z1.copy(_u).multiplyScalar(sinA).addScaledVector(_w, -cosA); _z2.copy(_u).multiplyScalar(-sinB).addScaledVector(_w, -cosB); }
    else { _z1.copy(_u).multiplyScalar(-sinA).addScaledVector(_w, cosA); _z2.copy(_u).multiplyScalar(sinB).addScaledVector(_w, cosB); }
    basis(this.world[upper].q, _d1, _z1);
    basis(this.world[lower].q, _d2, _z2);
    this.world[lower].p.copy(S).addScaledVector(_d1, la);
    this.world[end].p.copy(this.world[lower].p).addScaledVector(_d2, lb);
    this.world[end].q.copy(this.world[lower].q);
  }

  private writeBones(): void {
    for (let i = 0; i < KOALA_BONES.length; i++) {
      const name = KOALA_BONES[i], w = this.world[name], parent = PARENT[name];
      if (parent) {
        const up = this.world[parent];
        _iq.copy(up.q).invert();
        _v.copy(w.p).sub(up.p).applyQuaternion(_iq);
        this.qc[i].copy(_iq).multiply(w.q);
      } else { _v.copy(w.p); this.qc[i].copy(w.q); }
      this.pc[i * 3] = _v.x; this.pc[i * 3 + 1] = _v.y; this.pc[i * 3 + 2] = _v.z;
      if (this.qc[i].dot(this.qp[i]) < 0) this.qc[i].set(-this.qc[i].x, -this.qc[i].y, -this.qc[i].z, -this.qc[i].w);
    }
  }

  present(alpha: number): void {
    const a = clamp(alpha, 0, 1);
    for (let i = 0; i < this.order.length; i++) {
      const bone = this.order[i], k = i * 3;
      bone.position.set(lerp(this.pp[k], this.pc[k], a), lerp(this.pp[k + 1], this.pc[k + 1], a), lerp(this.pp[k + 2], this.pc[k + 2], a));
      bone.quaternion.slerpQuaternions(this.qp[i], this.qc[i], a);
      bone.scale.lerpVectors(this.sp[i], this.sc[i], a);
    }
  }

  dispose(): void { this.root.removeFromParent(); }
}

/** The turn that lays -Y along `down` and Z along `front` (both unit, square to each other). */
function basis(out: THREE.Quaternion, down: THREE.Vector3, front: THREE.Vector3): void {
  _by.copy(down).negate(); _bx.crossVectors(_by, front).normalize();
  out.setFromRotationMatrix(_bm.makeBasis(_bx, _by, front));
}

const _one = new THREE.Vector3(1, 1, 1), _X = new THREE.Vector3(1, 0, 0);
const _v = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3(), _pole = new THREE.Vector3();
const _d1 = new THREE.Vector3(), _d2 = new THREE.Vector3(), _z1 = new THREE.Vector3(), _z2 = new THREE.Vector3();
const _bx = new THREE.Vector3(), _by = new THREE.Vector3(), _bm = new THREE.Matrix4();
const _q = new THREE.Quaternion(), _iq = new THREE.Quaternion(), _e = new THREE.Euler();
