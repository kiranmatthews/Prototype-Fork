import * as THREE from 'three';
import { BoneSet, Joints, Spring, armOf, legOf, plus, type Limb, type Side, type V3 } from './tideBones';
import { ease, rigPlan, type RigSpec, type SkinBuilder, type Weights } from './tideProxy';
import { SkinSlot } from './tideSkin';

// A GROM'S BONES: a small round sea creature with its eyes on top of its head, flippers for hands and feet, and one of two hats
// that say all there is to know of it from up here. The bucket is soft and round, and may be jumped on. The urchin is all spines.
//
// What it is doing is tideGromView.ts's business. That asks for a pose in forty numbers; each of them goes there on a spring of its
// own, which is where the stretch, the squash and the settling come from, and why one act runs into the next without a seam. Only
// two things are exact: where it is, and a foot that is down.

/** The middle of all of it, about which it turns over in the air; how high its hips are; and an ankle over a sole. */
const MIDDLE = .5, HIP = .3, ANKLE = .07;
const EYE: V3 = [.2, .94, .25], EYE_R = .155, MOUTH: V3 = [0, .73, .385];
const F: V3 = [0, 0, 1], U: V3 = [0, 1, 0];

// ---- the tables

function gromJoints() {
  const j = new Joints();
  j.root('root', .1).bone('pelvis', 'root', [0, HIP, 0], [0, .42, 0]).vol('pelvis_vol', 'pelvis', [0, HIP, 0], .12)
    .bone('spine_01', 'pelvis', [0, .42, 0], [0, .56, 0]).vol('chest_vol', 'spine_01', [0, .47, 0], .12)
    .bone('head', 'spine_01', [0, .56, 0], [0, 1.12, 0]).vol('head_vol', 'head', [0, .62, 0], .12).vol('mouth_vol', 'head', MOUTH, .1, U, F)
    .bone('tail_01', 'pelvis', [0, .27, -.27], [0, .23, -.48], U).bone('tail_02', 'tail_01', [0, .23, -.48], [0, .28, -.7], U);
  j.pair((S, _s, m) => {
    j.bone(`eye_${S}`, 'head', m(EYE), m(plus(EYE, F, .1)), U).bone(`lid_${S}`, 'head', m(EYE), m(plus(EYE, F, .11)), U);
    j.bone(`upperarm_${S}`, 'spine_01', m([.29, .5, 0]), m([.42, .42, .01])).bone(`lowerarm_${S}`, `upperarm_${S}`, m([.42, .42, .01]), m([.54, .34, .02])).bone(`hand_${S}`, `lowerarm_${S}`, m([.54, .34, .02]), m([.72, .23, .03]), U)
      .socket(`grip_${S}`, `hand_${S}`, m([.64, .25, .03]), F, U, .08);
    j.bone(`thigh_${S}`, 'pelvis', m([.16, .27, 0]), m([.167, .17, .008])).bone(`calf_${S}`, `thigh_${S}`, m([.167, .17, .008]), m([.175, ANKLE, -.01])).bone(`foot_${S}`, `calf_${S}`, m([.175, ANKLE, -.01]), m([.2, .035, .22]), U)
      .socket(`socket_sole_${S}`, `foot_${S}`, m([.18, 0, .06]), U, F, .08);
  });
  // (the hat is worn pushed back, or nobody would ever see its eyes from above)
  return j.socket('socket_headgear', 'head_vol', [0, 1, -.1], [0, .95, -.3], F, .08).socket('socket_crown', 'head_vol', [0, 1.13, 0], U, F, .08).table;
}
const bucketJoints = () => new Joints().root('hat_root', .1).vol('crown_vol', 'hat_root', [0, .02, 0], .2)
  .bone('brim_f', 'hat_root', [0, .02, .37], [0, 0, .56], U).bone('brim_b', 'hat_root', [0, .02, -.37], [0, 0, -.56], U).bone('brim_l', 'hat_root', [.37, .02, 0], [.56, 0, 0], U).bone('brim_r', 'hat_root', [-.37, .02, 0], [-.56, 0, 0], U).table;
const urchinJoints = () => new Joints().root('hat_root', .1).vol('dome_vol', 'hat_root', [0, 0, 0], .2).vol('spines_vol', 'hat_root', [0, .04, 0], .2).vol('spines_b_vol', 'hat_root', [0, .04, 0], .2).socket('socket_front', 'hat_root', [0, 0, .3], F, U).table;

// ---- the grey bodies

const SKIN = new THREE.Color('#86b39a'), BACK = new THREE.Color('#6c9a83'), BELLY = new THREE.Color('#e6ecd8'), FLIPPER = '#547a68', WHITE = '#f6f7f0', INK = '#161c22', MOUTHY = '#4a2f3c';
const CLOTH = new THREE.Color('#ece6d6'), CLOTH_IN = new THREE.Color('#c9c2b0'), BAND = '#4c5c86', DOME = '#2b2140', SPINE = new THREE.Color('#43356b'), TIP = new THREE.Color('#e9e2ff');

const trunk = (p: { y: number }): Weights => { const a = ease(.31, .47, p.y), b = ease(.52, .66, p.y); return { pelvis_vol: 1 - a, chest_vol: a * (1 - b), head_vol: a * b }; };
/** Pale underneath, as far up as its nose; and a little darker over its back. */
function hide(p: THREE.Vector3, out: THREE.Color): void {
  const front = ease(.02, .2, p.z), pale = front * (1 - ease(.8, 1.05, Math.hypot(p.x / (p.y > .56 ? .34 : .29), (p.y - .5) / .36)));
  out.copy(SKIN).lerp(BACK, ease(.05, -.25, p.z)).lerp(BELLY, pale);
}

function gromProxy(b: SkinBuilder): void {
  b.sleeve('body', [[.135, 0, .09, .08], [.155, .005, .2, .18], [.2, .01, .29, .265], [.27, .015, .345, .32], [.35, .02, .365, .345], [.43, .015, .35, .325], [.5, .005, .325, .3], [.56, 0, .325, .295], [.62, 0, .37, .335],
    [.7, 0, .43, .385], [.79, 0, .462, .415], [.88, 0, .452, .405], [.96, -.005, .4, .36], [1.03, -.01, .31, .28], [1.085, -.01, .19, .17], [1.11, -.01, .06, .055]], 24, hide, trunk);
  const lip = (x: number, up: number): V3 => [x, MOUTH[1] + up, MOUTH[2] + .012 - 1.05 * x * x];
  b.tube('mouth', [lip(-.17, .045), lip(-.09, .002), lip(0, -.014), lip(.09, .002), lip(.17, .045)], [[0, .012], [.28, .046], [.5, .056], [.72, .046], [1, .012]], MOUTHY, 'mouth_vol', { segs: 8, steps: 9 });
  b.slab('tooth', [MOUTH[0] + .035, MOUTH[1] + .03, MOUTH[2] + .04], [.066, .06, .03], WHITE, 'head_vol', { cut: .012 });
  b.tube('tail', [[0, .3, -.14], [0, .27, -.27], [0, .23, -.48], [0, .27, -.62]], [[0, .15], [.35, .12], [1, .05]], hide, p => { const t = ease(-.2, -.3, p.z), u = ease(-.4, -.55, p.z); return { pelvis_vol: 1 - t, tail_01: t * (1 - u), tail_02: t * u }; }, { segs: 8, steps: 5 });
  for (const s of [1, -1]) b.plank('fluke', { at: [0, .255, -.56], along: [s * .75, .1, -.66], face: U, length: .3, thick: .045, half: [[0, .05], [.45, .1], [.85, .07], [1, .015]], steps: 5 }, FLIPPER, 'tail_02');
  b.plank('fin', { at: [0, .5, -.24], along: [0, .42, -.9], face: [1, 0, 0], length: .24, thick: .05, half: [[0, .13], [.5, .1], [1, .02]], steps: 4 }, FLIPPER, 'chest_vol');
  for (const S of ['l', 'r'] as const) {
    const s = S === 'l' ? 1 : -1, eye: V3 = [s * EYE[0], EYE[1], EYE[2]];
    b.ball('eye', eye, EYE_R, WHITE, `eye_${S}`, 13, 8);
    b.blob('pupil', plus(eye, [0, .012, EYE_R - .042]), [.095, .105, .055], INK, `eye_${S}`, { segs: 11, rows: 5 });
    // (it lies on the pupil, on both eyes as far out, and stays under the lid when that comes down, and under the orange)
    b.ball('glint', new THREE.Vector3(s * -.022 + .012, .055, EYE_R).setLength(EYE_R - .0025).add(new THREE.Vector3(...eye)).toArray(), .022, WHITE, `eye_${S}`, 6, 4);
    // Half a shell over the eye: it rolls forward over it to shut.
    b.solid('lid', new THREE.SphereGeometry(EYE_R + .028, 13, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(...eye), BACK, `lid_${S}`);
    const under = new THREE.SphereGeometry(EYE_R + .022, 13, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(-1, 1, 1).translate(...eye), n = under.getAttribute('normal'); for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    b.solid('lid', under, BACK, `lid_${S}`);
    b.limb('arm', armOf(S), { r: [[-.09, .085], [0, .098], [.15, .082], [.3, .068], [.35, .06]], root: { chest_vol: 1 }, blend: [.07, .06, .04], segs: 9 }, hide);
    const h = b.at(`hand_${S}`), out = b.at(`hand_${S}`).sub(b.at(`lowerarm_${S}`)).normalize();
    b.blob('flipper', [h.x + out.x * .09, h.y + out.y * .09, h.z], [.05, .155, .118], FLIPPER, p => { const k = ease(-.04, .05, (p.x - h.x) * out.x + (p.y - h.y) * out.y); return { [`lowerarm_${S}`]: 1 - k, [`hand_${S}`]: k }; }, { k: 2.3, turn: [0, 0, Math.atan2(-out.x, out.y)], segs: 10, rows: 7 });
    b.limb('leg', legOf(S), { r: [[-.1, .13], [0, .135], [.1, .112], [.19, .092], [.21, .085]], root: { pelvis_vol: 1 }, blend: [.06, .05, .03], segs: 9 }, hide);
    b.loft('foot', ([[-.13, .055, .035], [-.09, .1, .055], [0, .12, .06], [.12, .15, .045], [.22, .165, .034], [.29, .14, .026], [.32, .07, .014]] as const).map(([z, rx, h]) => ({ c: new THREE.Vector3(s * (.18 + z * .1), h, z), x: new THREE.Vector3(1, 0, 0), z: new THREE.Vector3(0, 1, 0), rx, rz: h, k: 2.4 })), 12, FLIPPER, `foot_${S}`);
  }
}

const ringed = (y: number, r: number): { c: THREE.Vector3; x: THREE.Vector3; z: THREE.Vector3; rx: number; rz: number } => ({ c: new THREE.Vector3(0, y, 0), x: new THREE.Vector3(1, 0, 0), z: new THREE.Vector3(0, 0, 1), rx: r, rz: r });
/** How the brim lies: down all round. (On its head the front of it is turned up, so that it can see where it is going.) */
const BRIM: readonly (readonly [number, number])[] = [[.045, .35], [.03, .4], [-.015, .46], [-.075, .53], [-.105, .565], [-.122, .562], [-.118, .54], [-.055, .47], [-.008, .4], [.0, .35]];
function bucketProxy(b: SkinBuilder): void {
  b.loft('crown', [[-.05, .372], [.02, .39], [.1, .378], [.17, .356], [.225, .322], [.262, .265], [.275, .19], [.266, .1], [.258, .03]].map(([y, r]) => ringed(y, r)), 22, (p, out) => { out.copy(CLOTH).lerp(CLOTH_IN, ease(.13, .02, p.y) * .45); }, 'crown_vol', ['flat', 'round']);
  b.loft('seam', [[.205, .32], [.218, .345], [.236, .336], [.24, .3]].map(([y, r]) => ringed(y, r)), 22, BAND, 'crown_vol', 'none');
  b.loft('brim', BRIM.map(([y, r]) => ringed(y, r)), 32, (p, out) => { const r = Math.hypot(p.x, p.z); out.copy(CLOTH).lerp(CLOTH_IN, r > .535 ? .7 : .12); },
    (p): Weights => { const r = Math.hypot(p.x, p.z), t = ease(.37, .5, r), x = p.x / r, z = p.z / r; return { crown_vol: 1 - t, brim_f: t * Math.max(0, z) ** 2, brim_b: t * Math.max(0, -z) ** 2, brim_l: t * Math.max(0, x) ** 2, brim_r: t * Math.max(0, -x) ** 2 }; }, 'none');
}
/** How many, how far they stick out of it (m), and how thick they are at the root. */
const SPINES = 38, LONG = .4, THICK = .04;
function urchinProxy(b: SkinBuilder): void {
  b.loft('dome', [[-.08, .36], [-.04, .42], [.04, .435], [.13, .41], [.21, .345], [.27, .25], [.305, .14], [.315, .04]].map(([y, r]) => ringed(y, r)), 20, DOME, 'dome_vol', ['flat', 'round']);
  // Evenly over the whole of it, each straight out: from any side, and from above, it is a star.
  for (let i = 0; i < SPINES; i++) {
    const up = .06 + .94 * (i + .5) / SPINES, a = i * 2.39996, r = Math.sqrt(1 - up * up), d = new THREE.Vector3(Math.sin(a) * r, up, Math.cos(a) * r), from = d.clone().multiply(_v.set(.4, .28, .4)), to = from.clone().addScaledVector(d, LONG + .02);
    b.tube('spine', [from.toArray() as unknown as V3, to.toArray() as unknown as V3], [[0, THICK], [.55, THICK * .62], [1, .004]], (p, out) => { out.copy(SPINE).lerp(TIP, ease(.35, .8, p.distanceTo(from) / LONG)); }, i % 2 ? 'spines_b_vol' : 'spines_vol', { segs: 5, steps: 2 });
  }
}

export const GROM_RIG: RigSpec = { id: 'grom', name: 'Grom', joints: gromJoints(), proxy: gromProxy };
export const BUCKET_RIG: RigSpec = { id: 'hat_bucket', name: 'Bucket hat', joints: bucketJoints(), proxy: bucketProxy };
export const URCHIN_RIG: RigSpec = { id: 'hat_urchin', name: 'Urchin', joints: urchinJoints(), proxy: urchinProxy };

// ---- the pose

/** Every number of a pose: where it rests, how fast it answers (Hz), and how much it swings before it is still. Metres and radians; an arm
 * or a foot is given from its shoulder or hip, x outward. `long` and `skull` are how much longer the trunk and the head are than they were made. */
const CHANNELS = {
  drop: [.02, 6.5, .42], sway: [0, 6, .6], push: [0, 6, .6], pitch: [.03, 6, .55], roll: [0, 5.5, .5], turn: [0, 6, .55], long: [0, 6.5, .3], bend: [.04, 6, .5], twist: [0, 6, .5], lean: [0, 5, .45],
  nod: [0, 5.5, .5], look: [0, 5, .62], tilt: [0, 5, .48], skull: [0, 7, .28],
  lx: [.17, 7, .42], ly: [-.19, 7, .42], lz: [.04, 7, .42], rx: [.17, 7.4, .42], ry: [-.19, 7.4, .42], rz: [.04, 7.4, .42],
  flx: [.03, 8, .6], fly: [-.2, 8, .6], flz: [.02, 8, .6], frx: [.03, 8, .6], fry: [-.2, 8, .6], frz: [.02, 8, .6], toes: [.35, 8, .6],
  lidl: [.1, 13, .9], lidr: [.1, 13, .9], slant: [0, 9, .8], wide: [.85, 11, .55], open: [.55, 11, .5], gx: [0, 11, .8], gy: [0, 11, .8],
  hat: [0, 5, .32], cock: [0, 4, .3], crown: [0, 8, .28], brim: [0, 4.6, .24], bristle: [0, 8.5, .3], tailp: [0, 3.4, .25], taily: [0, 3.1, .22],
} as const satisfies Record<string, readonly [number, number, number]>;
/** The fastest that some of them may go (rad/s): what is turned by several of them at once is turned by all of it. */
const SWINGS: Partial<Record<keyof typeof CHANNELS, number>> = { pitch: 11, roll: 8, turn: 7, bend: 5, twist: 5, lean: 4, nod: 7, look: 7, tilt: 7, tailp: 7, taily: 7 };
export type Channel = keyof typeof CHANNELS;
const NAMES = Object.keys(CHANNELS) as Channel[];
export type GromPose = Record<Channel, number>;

/** What is under it: the way up, there; and the stool, if it is one, for its feet to stay on. */
export interface Ground { readonly stool: number; /** The frame of what it stands on: a footprint is kept in it. */ readonly at: THREE.Vector3; readonly turn: THREE.Quaternion; /** The same without its turning: the lie of the top. */ readonly lie: THREE.Quaternion }

/** A foot: down on its print (in the ground's frame), or on its way to the next one, or hanging. */
interface Foot { readonly print: THREE.Vector3; yaw: number; readonly from: THREE.Vector3; fromYaw: number; /** 1 down; below, on its way; and how long that takes it (s). */ step: number; takes: number; down: boolean; /** How far off its print it still is, having just come down. */ readonly slip: THREE.Vector3; readonly turned: THREE.Quaternion; readonly ankle: THREE.Vector3; readonly thigh: THREE.Quaternion; readonly calf: THREE.Quaternion }
/** The front of its brim (rad). */
const TURNED_UP = 1.05;
/** The most that any part of it turns (rad/s). */
const TURNS = 15;
/** Half its stance (m); how long a step takes (s); and how far off its place, or turned from it, a foot is before it takes one. */
const STANCE = .175, STEP = .13, STRIDE = .11, SWIVEL = .42;

const SIDES = ['l', 'r'] as const, LIMBS: Record<Side, { arm: Limb; leg: Limb }> = { l: { arm: armOf('l'), leg: legOf('l') }, r: { arm: armOf('r'), leg: legOf('r') } };

export class GromBody {
  readonly root = new THREE.Group();
  readonly want = {} as GromPose;
  readonly set: BoneSet; readonly slot: SkinSlot;
  private readonly springs = {} as Record<Channel, Spring>;
  private readonly hats: { grom: { set: BoneSet; slot: SkinSlot }; urchin: { set: BoneSet; slot: SkinSlot } };
  /** Carried along with its eyes, as they are drawn. */
  readonly eyes = [new THREE.Object3D(), new THREE.Object3D()] as const;
  private readonly feet: Record<Side, Foot>; private readonly arms: Record<Side, THREE.Vector3> = { l: new THREE.Vector3(), r: new THREE.Vector3() };
  private readonly halves: Record<Side, readonly [THREE.Quaternion, THREE.Quaternion]> = { l: [new THREE.Quaternion(), new THREE.Quaternion()], r: [new THREE.Quaternion(), new THREE.Quaternion()] };
  private readonly tail = [new THREE.Quaternion(), new THREE.Quaternion()] as const;
  /** How an arm points as it was made. */
  private readonly hangs: Record<Side, THREE.Vector3>;
  /** Turned over in the air: exactly so, on top of the pose. */
  readonly tumble = new THREE.Quaternion();
  private kind: 'grom' | 'urchin' = 'grom'; private ground = -2; private wasDown = false;

  constructor() {
    const rig = (spec: RigSpec): { set: BoneSet; slot: SkinSlot } => { const set = new BoneSet(rigPlan(spec)); return { set, slot: new SkinSlot(spec, set) }; };
    ({ set: this.set, slot: this.slot } = rig(GROM_RIG)); this.hats = { grom: rig(BUCKET_RIG), urchin: rig(URCHIN_RIG) };
    const hangs = (S: Side): THREE.Vector3 => { const at = (id: string): THREE.Vector3 => new THREE.Vector3().setFromMatrixPosition(this.set.plan.bind.get(id)!); return at(`hand_${S}`).sub(at(`upperarm_${S}`)).normalize(); }; this.hangs = { l: hangs('l'), r: hangs('r') };
    for (const n of NAMES) this.springs[n] = new Spring(CHANNELS[n][0]);
    const foot = (): Foot => ({ print: new THREE.Vector3(), yaw: 0, from: new THREE.Vector3(), fromYaw: 0, step: 1, takes: STEP, down: false, slip: new THREE.Vector3(), turned: new THREE.Quaternion(), ankle: new THREE.Vector3(), thigh: new THREE.Quaternion(), calf: new THREE.Quaternion() }); this.feet = { l: foot(), r: foot() };
    this.root.add(this.set.object); this.set.mount(this.hats.grom.set.object, 'socket_headgear'); this.set.mount(this.hats.urchin.set.object, 'socket_headgear');
    this.set.mount(this.eyes[0], 'eye_l'); this.set.mount(this.eyes[1], 'eye_r'); this.wear('grom'); this.relax();
  }
  get ready(): Promise<unknown> { return Promise.all([this.slot.ready, this.hats.grom.slot.ready, this.hats.urchin.slot.ready]); }

  wear(kind: 'grom' | 'urchin'): void { this.kind = kind; this.hats.grom.set.object.visible = kind === 'grom'; this.hats.urchin.set.object.visible = kind === 'urchin'; }
  /** Ask for nothing: at rest. */
  relax(): void { for (const n of NAMES) this.want[n] = CHANNELS[n][0]; }
  kick(n: Channel, v: number): void { this.springs[n].kick(v); }

  /** A step of all of it. `quick`: how much faster than usual it answers. */
  solve(dt: number, at: THREE.Vector3, yaw: number, down: boolean, ground: Ground, quick = 1): void {
    const { set, want, springs } = this, v = pose; for (const n of NAMES) {
      const [, hz, damping] = CHANNELS[n], spring = springs[n], from = spring.x, most = SWINGS[n]; spring.step(want[n], hz * quick, damping, dt);
      if (most) { spring.x = from + THREE.MathUtils.clamp(spring.x - from, -most * dt, most * dt); spring.v = THREE.MathUtils.clamp(spring.v, -most, most); } v[n] = spring.x;
    }
    // (its bottom is on the ground before its hips are)
    if (v.drop > .15) v.drop = .15 + .09 * Math.tanh((v.drop - .15) / .09);
    if (v.hat < 0) { springs.hat.x = v.hat = 0; springs.hat.v = Math.abs(springs.hat.v) * .3; }
    const s = Math.max(.15, 1 + v.long), w = Math.min(1.7, 1 / Math.sqrt(s)), k = Math.max(.2, 1 + v.skull), wide = Math.min(1.6, 1 / Math.sqrt(k));
    // Its hips, about the middle of it.
    set.begin(); _up.copy(UP).applyQuaternion(ground.lie).lerp(UP, .6).normalize(); _lean.setFromUnitVectors(UP, _up);
    _yaw.setFromAxisAngle(UP, yaw); _q.copy(_lean).multiply(_yaw); set.place('root', at, _q);
    _body.copy(_q).multiply(_r.setFromEuler(_e.set(v.pitch, v.turn, v.roll, 'YXZ'))).multiply(this.tumble);
    _c.set(v.sway, 0, v.push).applyQuaternion(_q).addScaledVector(_up, MIDDLE - v.drop).add(at);
    set.place('pelvis', _p.set(0, HIP - MIDDLE, 0).applyQuaternion(_body).add(_c), _body); set.swell('pelvis_vol', w, s, w);
    set.turn('spine_01', v.bend, v.twist, v.lean, s); set.swell('chest_vol', w, s, w);
    set.turn('head', v.nod, v.look, v.tilt, s); set.swell('head_vol', wide, k, wide);
    this.face(v);
    set.turn('tail_01', v.tailp, v.taily * .6); follow(this.tail[0], set.way('tail_01'), 60, dt); set.face('tail_01', this.tail[0]);
    set.turn('tail_02', v.tailp * .8, v.taily); follow(this.tail[1], set.way('tail_02'), 60, dt); set.face('tail_02', this.tail[1]);
    const chest = set.way('spine_01');
    for (const S of SIDES) {
      const side = S === 'l' ? 1 : -1, l = S === 'l', { arm, leg } = LIMBS[S];
      this.rooted(arm.upper, 'chest_vol'); this.reach(this.arms[S], l ? v.lx : v.rx, l ? v.ly : v.ry, l ? v.lz : v.rz, dt); _p.copy(this.arms[S]).setX(this.arms[S].x * side).applyQuaternion(chest).add(set.at(arm.upper));
      const from = _hip.copy(set.at(arm.upper)), elbow = _knee.copy(from).lerp(_p, .5).addScaledVector(this.elbow(from, _p, chest, side), .02), turns = this.halves[S];
      this.half(arm.upper, from, elbow, chest, turns[0], dt, this.hangs[S]); this.half(arm.lower, elbow, _p, chest, turns[1], dt, this.hangs[S]);
      set.place(arm.end, _p, _r.copy(set.way(arm.lower)).multiply(set.plan.rest[set.id(arm.end)].q));
      this.rooted(leg.upper, 'pelvis_vol'); this.foot(S, side, dt, at, yaw, down, ground, v);
    }
    set.commit(); this.hat(v); this.ground = ground.stool; this.wasDown = down;
  }

  /** An arm swings about its shoulder: from behind it to before it by way of the side, and no faster than can be followed. */
  private reach(arm: THREE.Vector3, x: number, y: number, z: number, dt: number): void {
    const flat = y * y + z * z; _a.set(Math.sign(x || 1) * Math.sqrt(x * x + Math.max(0, .02 - flat)), y, z); const long = _a.length(), was = arm.length();
    if (dt <= 0 || was < 1e-4) { arm.copy(_a); return; }
    _dir.copy(arm).divideScalar(was); _a.divideScalar(long); _q.setFromUnitVectors(_dir, _a); const left = 2 * Math.acos(Math.min(1, Math.abs(_q.w)));
    if (left > TURNS * dt) _dir.applyQuaternion(_look.identity().slerp(_q, TURNS * dt / left)); else _dir.copy(_a); arm.copy(_dir).multiplyScalar(long);
  }
  /** Which way an elbow points, for a hand on its way to `to`: as at rest, swung the shortest way to where the arm goes. So it never has to make
   * up its mind, as it would if it always pointed the same way. */
  private elbow(from: THREE.Vector3, to: THREE.Vector3, frame: THREE.Quaternion, side: number): THREE.Vector3 {
    _dir.subVectors(to, from).applyQuaternion(_look.copy(frame).invert()).normalize(); return _b.set(side * .2, .24, -.95).applyQuaternion(_look.setFromUnitVectors(side > 0 ? this.hangs.l : this.hangs.r, _dir)).applyQuaternion(frame);
  }
  /** A limb is hung on the skin it grows out of, wherever that has been squeezed to. */
  private rooted(id: string, leaf: string): void { const { set } = this, r = set.plan.rest[set.id(id)].p, o = set.plan.rest[set.id(leaf)].p; set.place(id, set.point(leaf, r.x - o.x, r.y - o.y, r.z - o.z, _p)); }

  private foot(S: Side, side: number, dt: number, at: THREE.Vector3, yaw: number, down: boolean, g: Ground, v: GromPose): void {
    const { set } = this, f = this.feet[S], { leg } = LIMBS[S], other = this.feet[S === 'l' ? 'r' : 'l'], l = S === 'l';
    // Where it would hang; and where it ought to stand.
    _want.set((l ? v.flx : v.frx) * side, l ? v.fly : v.fry, l ? v.flz : v.frz).applyQuaternion(_body).add(set.at(leg.upper));
    _hang.copy(_body).multiply(_r.setFromAxisAngle(AXIS_X, v.toes));
    if (down) {
      _undo.copy(g.turn).invert(); _to.set(STANCE * side, 0, .02).applyQuaternion(_yaw).applyQuaternion(g.lie).add(at).sub(g.at).applyQuaternion(_undo);
      const own = yaw - this.heading(g);
      // (just come down, on to something else, or left far behind: it is there in a moment, from where it was)
      if (!f.down || !this.wasDown || this.ground !== g.stool || Math.hypot(_to.x - f.print.x, _to.z - f.print.z) > .5) { f.print.copy(_to); f.yaw = own; f.step = 1; f.down = true; f.slip.copy(f.ankle).sub(this.stand(f, g, _a)); }
      f.print.y = _to.y;
      const off = Math.hypot(_to.x - f.print.x, _to.z - f.print.z), round = Math.abs(wrap(own - f.yaw));
      if (f.step >= 1 && other.step >= 1 && (off > STRIDE || round > SWIVEL) && dt > 0) { f.from.copy(f.print); f.fromYaw = f.yaw; f.step = 0; f.takes = Math.max(STEP, round / 7); }
      const way = f.step < 1; if (way) { f.takes = Math.max(f.takes, Math.abs(wrap(own - f.fromYaw)) / 7); f.step = Math.min(1, f.step + dt / f.takes); const u = f.step * f.step * (3 - 2 * f.step); f.print.lerpVectors(f.from, _to, u).y = _to.y + .09 * Math.sin(Math.PI * f.step); f.yaw = f.fromYaw + wrap(own - f.fromYaw) * u; }
      f.slip.multiplyScalar(Math.exp(-30 * dt)); if (f.slip.lengthSq() < 1e-7) f.slip.set(0, 0, 0);
      this.stand(f, g, _want).add(f.slip); _hang.copy(g.turn).multiply(_r.setFromAxisAngle(UP, f.yaw));
      follow(f.turned, _hang, 150, dt); if (f.step >= 1 && way && f.turned.angleTo(_hang) > .01) f.step = .999; // (not down before it lies flat)
    } else { if (f.down) f.slip.copy(f.ankle).sub(_want); f.down = false; f.step = 1; f.slip.multiplyScalar(Math.exp(-24 * dt)); _want.add(f.slip); follow(f.turned, _hang, 28, dt); }
    // A leg is a stub, and so is an arm: from the hip to a knee that sticks out a little, and on to the ankle, wherever that is. Squeezed to
    // nothing it has no way to point; so where its two halves are is exact, and how they are turned comes after.
    const hip = _hip.copy(set.at(leg.upper)), long = hip.distanceTo(_want), knee = _knee.copy(hip).lerp(_want, .5).addScaledVector(_a.set(side * .3, 0, 1).applyQuaternion(_body), .012 + .05 * (1 - ease(.1, .3, long)));
    this.half(leg.upper, hip, knee, _body, f.thigh, dt, DOWN); this.half(leg.lower, knee, _want, _body, f.calf, dt, DOWN);
    f.ankle.copy(_want); set.place(leg.end, _want, _r.copy(f.turned).multiply(set.plan.turned[set.id(leg.end)]));
  }
  /** Half an arm or a leg, from here to there: `was` is how it was turned; `rest`, how it points in the bind pose, in the frame of what it hangs from. */
  private half(id: string, from: THREE.Vector3, to: THREE.Vector3, frame: THREE.Quaternion, was: THREE.Quaternion, dt: number, rest: THREE.Vector3): void {
    _dir.subVectors(to, from).applyQuaternion(_undo.copy(frame).invert()); const d = _dir.length();
    if (d > .02) follow(was, _q.setFromUnitVectors(rest, _dir.divideScalar(d)).premultiply(frame), 60, dt);
    const { set } = this; set.place(id, from, _q.copy(was).multiply(set.plan.turned[set.id(id)]));
  }
  /** Where the ankle of a foot is that stands on its print. */
  private stand(f: Foot, g: Ground, out: THREE.Vector3): THREE.Vector3 { return out.set(0, ANKLE, -.04).applyAxisAngle(UP, f.yaw).add(f.print).applyQuaternion(g.turn).add(g.at); }
  private heading(g: Ground): number { _r.copy(g.lie).invert().multiply(g.turn); return 2 * Math.atan2(_r.y, _r.w); }

  /** Eyes, lids and mouth sit on the head as it is squeezed, and are not squeezed with it. */
  private face(v: GromPose): void {
    const { set } = this, way = set.way('head'), rest = set.plan.rest, leaf = rest[set.id('head_vol')].p;
    const place = (id: string, turn: THREE.Quaternion): void => { const r = rest[set.id(id)].p; set.place(id, set.point('head_vol', r.x - leaf.x, r.y - leaf.y, r.z - leaf.z, _p), _r.copy(turn).multiply(set.plan.turned[set.id(id)])); };
    place('mouth_vol', way); set.swell('mouth_vol', Math.max(.2, v.wide), Math.max(.15, v.open), 1);
    for (const S of SIDES) {
      const side = S === 'l' ? 1 : -1, shut = S === 'l' ? v.lidl : v.lidr;
      place(`eye_${S}`, _look.copy(way).multiply(_q.setFromEuler(_e.set(-v.gy, v.gx, 0, 'YXZ'))));
      place(`lid_${S}`, _look.copy(way).multiply(_q.setFromEuler(_e.set(-1.15 + 2.6 * shut, side * .12, side * v.slant, 'ZYX'))));
    }
  }

  private hat(v: GromPose): void {
    const { set } = this.hats[this.kind], squash = Math.max(.2, 1 + v.crown), out = 1 / Math.sqrt(squash);
    set.begin(); set.place('hat_root', _p.set(0, v.hat, 0), _q.setFromEuler(_e.set(-v.hat * .5, 0, v.cock)));
    if (this.kind === 'grom') { set.swell('crown_vol', Math.min(1.25, out), squash, Math.min(1.25, out)); set.hinge('brim_f', v.brim * .7 + TURNED_UP); set.hinge('brim_b', v.brim); set.hinge('brim_l', v.brim * 1.15 + v.cock * .5); set.hinge('brim_r', v.brim * 1.15 - v.cock * .5); }
    else { const b = v.bristle, k = .86 + .32 * b; set.swell('dome_vol', out, squash, out); set.swell('spines_vol', k * out, k * squash, k * out); const o = .86 + .32 * b * (.7 + .3 * b); set.swell('spines_b_vol', o * out, o * squash, o * out); }
    set.commit();
  }

  /** As it is asked for, at once, with no motion behind it. */
  snap(at: THREE.Vector3, yaw: number, down: boolean, ground: Ground): void {
    for (const n of NAMES) this.springs[n].set(this.want[n]);
    for (const S of SIDES) { this.feet[S].down = false; this.feet[S].slip.set(0, 0, 0); }
    this.wasDown = false; this.solve(0, at, yaw, down, ground); for (const S of SIDES) this.feet[S].slip.set(0, 0, 0); this.solve(0, at, yaw, down, ground);
    this.set.snap(); for (const h of Object.values(this.hats)) h.set.snap();
  }
  present(alpha: number): void { this.hats[this.kind].set.present(alpha); this.set.present(alpha); }
  dispose(): void { for (const r of [this, this.hats.grom, this.hats.urchin]) { r.slot.dispose(); r.set.dispose(); } this.root.removeFromParent(); }
}

/** Turned toward another turn: soon, but never faster than an eye can follow. */
function follow(q: THREE.Quaternion, to: THREE.Quaternion, rate: number, dt: number): void { const left = q.angleTo(to), by = Math.min(left * (1 - Math.exp(-rate * dt)), TURNS * dt); if (dt <= 0 || left < .01) q.copy(to); else q.slerp(to, by / left); }
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0), AXIS_X = new THREE.Vector3(1, 0, 0), pose = {} as GromPose;
const _v = new THREE.Vector3(), _p = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _dir = new THREE.Vector3(), _hip = new THREE.Vector3(), _knee = new THREE.Vector3(), _c = new THREE.Vector3(), _up = new THREE.Vector3(), _want = new THREE.Vector3(), _to = new THREE.Vector3();
const _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _lean = new THREE.Quaternion(), _yaw = new THREE.Quaternion(), _body = new THREE.Quaternion(), _hang = new THREE.Quaternion(), _undo = new THREE.Quaternion(), _look = new THREE.Quaternion(), _e = new THREE.Euler();
