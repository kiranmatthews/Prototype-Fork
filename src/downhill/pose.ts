import * as THREE from 'three';
import { solveTwoBoneIk } from '../animation/ik';
import { downhillElasticity } from '../animation/elasticity';
import { boardGroundClearance } from '../skateReferenceLab/boardGrounding';
import { skateShoeLift } from '../skateAnimation';
import { skateboardSettings } from '../skateboard/settings';
import { relativeRotation } from '../skateReferenceLab/retarget';
import { clamp, mix, smooth } from './course';
import type { DownhillRun } from './run';
import type { FastSkate } from './fastSkate';

/** What the ride of a downhill road looks like on him: folded in the tuck, thrown sideways with a glove on the
 * road, and leaning between the two. It is the last thing written over the riding pose and reads the ride only:
 * nothing here steers, slows or scores anything.
 *
 * Directions are [along the way he is going, to one side, away from the road], places the same in metres from
 * where his wheels stand. `side` is the side his toes point to in the tuck and the inside of the bend in a
 * slide, so one set of numbers serves both ways round. */
type V = readonly [along: number, side: number, up: number];
/** How a part of the trunk lies: where its top points, and where its front does. */
interface Lie { up: V; face: V }
/** An arm held free: where the upper arm points, where the forearm does, and the wrist's own bend, swing and roll. */
interface Arm { upper: V; fore: V; wrist: V }
interface Shape {
  hip: V;
  pelvis: Lie; chest: Lie; head: Lie;
  /** Left out: half way from the chest to the head. */
  neck?: Lie;
  /** Where the knees point from the hips: the leading leg, the other one. */
  knees: readonly [V, V];
  /** How far each shoe is turned on the deck toward the nose, radians: leading, other. */
  toes: readonly [number, number];
}

export const POSE = {
  tuck: {
    hip: [-.34, -.03, .82],
    pelvis: { up: [.8, 0, .54], face: [.45, .45, -.75] },
    chest: { up: [1, 0, .07], face: [.20, .16, -.95] },
    neck: { up: [.62, 0, -.78], face: [-.75, .05, -.60] },
    head: { up: [.20, 0, .98], face: [.98, .02, -.18] },
    knees: [[.86, -.81, .14], [.80, 1.22, .19]],
    toes: [.45, .55],
  } as Shape,
  /** Wrist positions down the back from the shoulder line, either side of the spine, clear of the ribs. */
  back: { down: .31, apart: .35, off: .46 },
  heel: {
    hip: [-.42, .16, .645],
    pelvis: { up: [-.35, .30, .85], face: [.92, .10, .30] },
    chest: { up: [-.42, .78, .43], face: [.86, .06, .40] },
    head: { up: [-.10, .28, .95], face: [.97, .20, -.06] },
    knees: [[.65, .28, .70], [.65, -.28, .70]],
    toes: [0, 0],
  } as Shape,
  toe: {
    hip: [-.316, .065, .76],
    pelvis: { up: [-.36, .44, .80], face: [-.62, .70, -.34] },
    chest: { up: [-.66, .69, .31], face: [.36, .84, -.30] },
    head: { up: [-.10, .32, .94], face: [.96, .28, -.06] },
    knees: [[.4, 1, .65], [-.75, -.25, .55]],
    toes: [0, 0],
  } as Shape,
  /** Where the glove runs on the road. */
  glove: { heel: [-.86, .78, 0] as V, toe: [-.84, .68, 0] as V },
  free: {
    heel: { upper: [-.20, -.88, .44], fore: [-.34, -.52, .80], wrist: [-.25, 0, 0] } as Arm,
    toe: { upper: [.06, -.90, .42], fore: [-.20, -.68, .72], wrist: [-.25, 0, 0] } as Arm,
  },
  /** Where that arm passes on its way up: straight out from him. */
  past: { upper: [-.12, -.96, .10] as V, fore: [-.30, -.92, .28] as V },
  /** Arms out as the wheels begin to let go: how the arm on his left and his right lies (`side` is its own side). */
  out: { upper: [.10, .92, .22] as V, fore: [.22, .86, .42] as V },
  /** The same out of the tuck: where the hand goes from the shoulder, and which way the elbow bends. */
  wings: { hand: [-.30, .92, .14] as V, elbow: [-.10, .60, .80] as V },
  /** How far the board comes round, radians. */
  yaw: 1.33,
  /** Leaning into a bend that asks for 9 m/s², radians: up on the board, in the tuck, and the deck itself. */
  lean: [.40, .75, .07],
  /** Thirty degrees: any more and the hand behind his back is in the road. */
  leanMost: .52,
};

/** The way he goes, to the right of it, and away from the road or from the lean he is in. */
interface Frame { T: THREE.Vector3; R: THREE.Vector3; N: THREE.Vector3 }
const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);

/** One number following another with weight behind it: under 1 damping it swings past and settles. */
class Spring {
  x = 0;
  v = 0;
  follow(to: number, rate: number, damping: number, dt: number): number {
    for (let left = dt; left > 1e-9; left -= 1 / 60) {
      const h = Math.min(left, 1 / 60);
      this.v += (rate * rate * (to - this.x) - 2 * damping * rate * this.v) * h;
      this.x += this.v * h;
    }
    if (Math.abs(this.x - to) < 1e-4 && Math.abs(this.v) < 1e-3) { this.x = to; this.v = 0; }
    return this.x;
  }
  clear(): void { this.x = this.v = 0; }
}

const toward = (from: number, to: number, most: number): number => from + clamp(to - from, -most, most);
/** A knock that is over after `length` seconds. */
const pulse = (age: number, length: number): number => age <= 0 || age >= length ? 0 : Math.sin(Math.PI * age / length) ** 2;
/** A knock that rings and dies: the first swing is the largest. */
const ring = (age: number, rate: number, die: number): number => age <= 0 ? 0 : Math.sin(rate * age) * Math.exp(-die * age) * smooth(0, .07, age);

/** How far a part is in a slide on either side: gently through the middle, so that a slide thrown over into the other
 * goes round the top and does not bounce off it. */
const lay = (x: number): number => Math.min(1.2, (Math.hypot(x, .16) - .16) / (Math.hypot(1, .16) - .16));

/** What of the player it reads. */
export interface DownhillRider {
  readonly downhill: DownhillRun | null;
  readonly downhillMotion: DownhillRun | FastSkate | null;
  readonly pos: THREE.Vector3;
  readonly axisF: THREE.Vector3;
  readonly stance: number;
  readonly grounded: boolean;
  /** Up or down through the air, m/s. */
  readonly vVel: number;
  readonly groundHit: { normal: THREE.Vector3; mesh?: THREE.Object3D } | null;
}
/** Measures a glove against the road (CharacterInteractionBounds). */
export interface GloveMeasure { sampledPlaneDistance(root: THREE.Object3D, normal: THREE.Vector3, point: THREE.Vector3): number }

type Side = 'Left' | 'Right';
const SIDES = ['Left', 'Right'] as const;
/** Which way a knee or an elbow pointed in the last step drawn (along, right, up; nowhere after a break) and how fast
 * it was going round. */
interface Bend { at: THREE.Vector3; spin: number }
interface Elbow extends Bend { palm?: THREE.Quaternion }
interface Limb { root: THREE.Object3D; mid: THREE.Object3D; end: THREE.Object3D; socket: THREE.Object3D | null; shoe: THREE.Mesh[] }

export class DownhillPose {
  /** How far the tuck and the slide are drawn, 0..1 and a little past. */
  tucked = 0;
  slid = 0;
  /** How far the board is drawn from the way he is going, radians, + to the right. */
  boardYaw = 0;
  /** The glove on the road: 0 off it .. 1 down on it, which one, and where it touches. */
  readonly glove = { down: 0, side: 1 as 1 | -1, at: new THREE.Vector3() };
  /** Anything of it is drawn over the riding pose. */
  active = false;

  private presence = 0;
  private clock = 0;
  private foldAge = -1;
  private riseAge = -1;
  private biteAge = -1;
  private slideAge = -1;
  private side: 1 | -1 = 1;
  /** Seconds off the road. A jump opens him at once; the hop over a crest leaves him as he is. */
  private air = 0;
  private flown = false;
  /** Seconds since the last slide began, and how much of the small work of holding one is in him. */
  private worked = 0;
  private work = 0;
  /** The breath before a tuck and the arms catching the wind after it, 0..1. */
  private breath = 0;
  private catching = 0;
  /** How far his arms have opened to the shake of the wheels, 0..1: they take a sixth of a second over it. */
  private opened = 0;
  private readonly fold = { hips: new Spring(), trunk: new Spring(), head: new Spring(), arms: new Spring() };
  /** Each part of the slide, + to the right and - to the left, so that one thrown over into the other swings every part
   * through the middle in its own time. */
  private readonly slide = { hips: new Spring(), trunk: new Spring(), head: new Spring(), down: new Spring(), free: new Spring(), board: new Spring() };
  /** How flat each glove is on the road. */
  private readonly touch: Record<Side, number> = { Left: 0, Right: 0 };
  private readonly lean = new Spring();
  private readonly strain = new Spring();
  private readonly road: Frame = { T: new THREE.Vector3(0, 0, -1), R: new THREE.Vector3(1, 0, 0), N: new THREE.Vector3(0, 1, 0) };
  private readonly support = new THREE.Plane();
  private readonly ray = new THREE.Raycaster();
  private readonly hits: THREE.Intersection[] = [];
  private readonly pieces: THREE.Object3D[] = [];
  /** How far the road under his glove stood above the plane of his wheels when it was last measured. */
  private swell = 0;
  private readonly knees: Record<Side, Bend> = { Left: { at: new THREE.Vector3(), spin: 0 }, Right: { at: new THREE.Vector3(), spin: 0 } };
  private readonly elbows: Record<Side, Elbow> = { Left: { at: new THREE.Vector3(), spin: 0 }, Right: { at: new THREE.Vector3(), spin: 0 } };
  private dt = 1 / 60;
  private readonly trunk: { node: THREE.Object3D; pelvis: number; head: number }[];
  private readonly hips: THREE.Object3D;
  private readonly chest: THREE.Object3D;
  private readonly arms: Record<Side, Limb>;
  private readonly legs: Record<Side, Limb>;

  constructor(joints: ReadonlyMap<string, { node: THREE.Object3D }>, private readonly body: THREE.Object3D, private readonly board: THREE.Object3D) {
    const node = (id: string) => joints.get(id)!.node;
    this.hips = node('hips');
    this.chest = node('chest');
    // How much of each part is the hips' and how much the head's: the rest is the chest's.
    this.trunk = [['hips', 1, 0], ['torsoRoot', .72, 0], ['spine', .36, 0], ['chest', 0, 0], ['neck', 0, .5], ['head', 0, 1]]
      .map(([id, pelvis, head]) => ({ node: node(id as string), pelvis: pelvis as number, head: head as number }));
    const limb = (side: Side, arm: boolean): Limb => ({
      root: node((arm ? 'shoulder' : 'hip') + side), mid: node((arm ? 'elbow' : 'knee') + side), end: node((arm ? 'wrist' : 'ankle') + side),
      socket: body.getObjectByName(`socket-${arm ? 'grip' : 'foot'}-${side.toLowerCase()}`) ?? null,
      shoe: arm ? [] : ['sole', 'shoe', 'shoe-foxing'].map(part => body.getObjectByName(`${part}-${side.toLowerCase()}`)).filter((o): o is THREE.Mesh => o instanceof THREE.Mesh),
    });
    this.arms = { Left: limb('Left', true), Right: limb('Right', true) };
    this.legs = { Left: limb('Left', false), Right: limb('Right', false) };
  }

  reset(): void {
    this.presence = this.clock = this.tucked = this.slid = this.worked = this.work = this.breath = this.catching = this.opened = this.air = 0;
    this.flown = false;
    this.foldAge = this.riseAge = this.biteAge = this.slideAge = -1;
    for (const s of [...Object.values(this.fold), ...Object.values(this.slide), this.lean, this.strain]) s.clear();
    this.lift();
    this.pieces.length = 0; this.swell = 0;
    this.active = false;
  }
  /** Nothing of it is on him: the next one starts from wherever he is then. */
  private lift(): void {
    this.boardYaw = this.glove.down = this.touch.Left = this.touch.Right = 0;
    for (const s of SIDES) {
      for (const bend of [this.knees[s], this.elbows[s]]) { bend.at.set(0, 0, 0); bend.spin = 0; }
      this.elbows[s].palm = undefined;
    }
  }

  /** `riding`: the riding pose under this is the one to draw over (nobody else owns his body). `loose`: a foot is
   * off the deck, pushing. */
  step(dt: number, p: DownhillRider, riding: boolean, loose: boolean): boolean {
    const run = p.downhillMotion;
    // A spin, manual or rail takes the whole body. Rebuild the fold from
    // that pose instead of advancing a hidden elbow or glove through it.
    if (!run || !riding) {
      if (this.active || this.presence) this.reset();
      return false;
    }
    const { ride } = run, { fold, slide } = this;
    this.presence = Math.min(1, this.presence + dt / .16);
    this.clock += dt; this.dt = dt;
    this.air = p.grounded ? 0 : this.air + dt;
    const aloft = !p.grounded && (p.vVel > 0 || this.air > .1);
    // (off the road there is no slope to stand square to: he comes upright, he does not snap to it)
    const { N } = this.road;
    if (p.grounded && p.groundHit) N.copy(p.groundHit.normal); else N.lerp(UP, 1 - Math.exp(-dt / .11)).normalize();

    // THE TUCK. A breath up, then down past it and back; coming out, the head and the chest are first.
    const want = run.controls.tuck > .3 && !ride.sliding && run.weight > 0 && !loose && !aloft;
    if (want) { if (this.foldAge < 0) this.foldAge = ride.tuck > .5 ? 1 : 0; this.foldAge += dt; this.riseAge = -1; }
    else {
      if (this.foldAge >= 0) this.riseAge = fold.trunk.x > .3 && !ride.sliding ? 0 : 9;
      this.foldAge = -1;
      if (this.riseAge >= 0) this.riseAge += dt;
    }
    // (he is drawn by the stick itself: the wind and the wheels take a moment longer to feel it; thrown into a slide
    // he stays as low as he was)
    const down = smooth(0, .86, want ? run.controls.tuck : ride.sliding && !aloft ? ride.tuck : 0), held = want ? smooth(.02, .13, this.foldAge) : 1;
    // (jumping out of it he goes off like a spring: legs, back and head in one throw)
    fold.hips.follow(down * held, want ? 11 : aloft ? 15 : 7.5, .60, dt);
    fold.trunk.follow(down * held, want ? 10 : aloft ? 16 : 12, .60, dt);
    fold.head.follow(down * held, want ? 11 : aloft ? 17 : 14, .70, dt);
    fold.arms.follow(down * (want ? smooth(0, .06, this.foldAge) : 1), want ? 12.5 : aloft ? 13 : 9, .78, dt);

    // THE SLIDE. He looks, the inside shoulder dips and the glove goes down, and only then does the board come round.
    // Off the road it is over, and the rest of it is not taken up again where he lands.
    const on = ride.sliding;
    if (aloft) this.flown = true; else if (on || ride.depth < .01) this.flown = false;
    const d = this.flown ? 0 : ride.depth;
    if (on) {
      if (this.slideAge < 0) { this.slideAge = 0; if (!this.work) this.worked = 0; }
      this.slideAge += dt; this.side = ride.side;
    } else if (this.slideAge >= 0 && d < .25) { this.biteAge = aloft ? -1 : 0; this.slideAge = -1; }
    if (this.biteAge >= 0) this.biteAge += dt;
    this.worked += dt;
    this.work = clamp(this.work + (!on ? -dt / .2 : this.slideAge > .35 ? dt / .45 : 0));
    // (thrown over from the other side he has twice as far to go, and all of himself to take along)
    const { side } = this, haste = on ? mix(.62, 1, smooth(-.35, 0, slide.trunk.x * side)) : 1;
    slide.head.follow(side * (on ? 1 : smooth(0, .4, d)), (on ? 17 : 11) * haste, .74, dt);
    slide.trunk.follow(side * (on ? Math.max(.82, smooth(0, .7, d)) : smooth(.02, .62, d)), (on ? 12 : aloft ? 10 : 13) * haste, .66, dt);
    slide.hips.follow(side * (on ? Math.max(.35 * smooth(.04, .2, this.slideAge), smooth(0, .8, d)) : smooth(.10, .85, d)), (on ? 12 : 13) * haste, .60, dt);
    // (thrown over, the arm that was up comes down before the other goes and before its own glove does)
    const wait = on && slide.free.x * side < -.06;
    slide.free.follow(side * (!on ? d : wait ? 0 : Math.max(.25, d)), on ? 10 : 7.5, on ? .52 : .62, dt);
    slide.down.follow(side * (!on ? smooth(0, .3, d) : wait ? 0 : 1), on ? 14 : aloft ? 10 : 8.5, .80, dt);
    slide.board.follow(side * d, this.flown ? 13 : 24 * haste, .52, dt);
    // The glove is flat before the board is round, and is the last thing to leave.
    for (const s of SIDES) {
      const own = s === 'Right' ? 1 : -1, down = slide.down.x * own;
      const to = aloft ? 0 : on && own === side ? smooth(.62, .95, down) : smooth(.12, .5, down);
      this.touch[s] = toward(this.touch[s], to, (to > this.touch[s] ? 14 : 9) * dt);
    }
    this.breath = toward(this.breath, pulse(this.foldAge, .17), 13 * dt);
    this.catching = toward(this.catching, pulse(this.riseAge, .62), 6 * dt);
    this.lean.follow(clamp(ride.across / 9, -1.3, 1.3) * run.weight * (1 - clamp(Math.abs(slide.hips.x))), 8, .62, dt);
    this.strain.follow(ride.strain * (loose ? .4 : 1), ride.strain > this.strain.x ? 16 : 7, .62, dt);
    this.opened = toward(this.opened, smooth(.08, .38, this.strain.x), 6 * dt);

    this.tucked = fold.hips.x * this.presence; this.slid = lay(slide.hips.x) * this.presence;
    const most = Math.max(...[...Object.values(fold), ...Object.values(slide), this.strain, this.lean].map(s => Math.abs(s.x)));
    this.active = this.presence > 0 && most > .002;
    if (!this.active) this.lift();
    return this.active;
  }

  /** Multipliers for his segment lengths this moment. */
  lengths(): Record<string, number> {
    const w = this.presence, { fold, slide } = this, work = (own: number) => Math.max(slide.down.x * own, -slide.free.x * own, 0);
    return downhillElasticity({
      fold: clamp(fold.trunk.x, -.2, 1.2) * w, slide: lay(slide.trunk.x) * w, left: work(-1) * w, right: work(1) * w,
      knock: w * (.6 * this.breath + .9 * ring(this.biteAge, 13, 6) + .14 * Math.sin(this.worked * 5.9) * this.work),
    });
  }

  /** Write it over the pose his joints and his board hold now. */
  draw(p: DownhillRider, measure: GloveMeasure | null): void {
    const { road, fold, slide, presence: w } = this, { T, N, R } = road, run = p.downhillMotion!;
    if (p.grounded && p.groundHit) N.copy(p.groundHit.normal);
    T.copy(p.axisF).setY(0).normalize(); T.addScaledVector(N, -T.dot(N)).normalize();
    R.crossVectors(T, N);
    const toeSide = p.stance < 0 ? 1 : -1, lead: Side = p.stance < 0 ? 'Left' : 'Right', at = p.pos;
    // Which slide a part is in, and how far.
    const way = (x: number): 1 | -1 => x < 0 ? -1 : 1, shapeOf = (s: 1 | -1) => s === toeSide ? POSE.toe : POSE.heel;
    const side = way(slide.hips.x), laid = lay(slide.hips.x) * w, crossed = Math.abs(slide.board.x);
    const t = this.worked, clock = this.clock;
    const wave = (hz: number, phase = 0) => Math.sin(TAU * (hz * t + phase)) - Math.sin(TAU * phase) * Math.exp(-t * 5);
    const live = clamp(Math.abs(slide.hips.x)) * smooth(0, 1, this.work);
    const shiver = clamp(this.strain.x) * w, rough = (clamp(crossed) * .8 + shiver) * w;
    const rattle = (hz: number, phase: number) => Math.sin(TAU * hz * clock + phase) * .62 + Math.sin(TAU * hz * 1.37 * clock + phase * 2.1) * .38;

    // The ordinary carve rolls all of him about his wheels by the stick. Here the bend does it, and in a slide
    // the board lies flat: his root is stood up off the road again, and what lean there is comes after.
    const stood = new THREE.Vector3(0, 1, 0).applyQuaternion(relativeRotation(this.body));
    this.turn(this.body, T, -Math.atan2(stood.dot(R), stood.dot(N)) * w * Math.max(run.weight, clamp(crossed * 3)));
    this.body.updateWorldMatrix(true, true);
    const lean = this.lean.x * w, folded = clamp(fold.hips.x) * w, tilt = clamp(lean * mix(POSE.lean[0], POSE.lean[1], folded), -POSE.leanMost, POSE.leanMost);
    const leaning: Frame = { T, N: N.clone().applyAxisAngle(T, tilt), R: R.clone().applyAxisAngle(T, tilt) };

    // What is there now.
    const before = this.trunk.map(j => relativeRotation(j.node));
    const hip = this.hips.getWorldPosition(new THREE.Vector3());
    this.board.updateWorldMatrix(true, false);
    const inverse = this.board.matrixWorld.clone().invert(), boardQ = relativeRotation(this.board).invert();
    const feet = SIDES.map(s => {
      const { root, mid, end, shoe } = this.legs[s];
      return { s, root, mid, end, shoe, at: end.getWorldPosition(new THREE.Vector3()).applyMatrix4(inverse),
        q: boardQ.clone().multiply(relativeRotation(end)), knee: mid.getWorldPosition(new THREE.Vector3()).applyMatrix4(inverse) };
    });

    // THE BOARD turns under him about where it stands, and shakes when the wheels are near letting go.
    const swing = crossed + .05 * live * wave(1.27, .1) + .02 * live * wave(2.9, .4);
    this.boardYaw = w * (way(slide.board.x) * Math.min(1.5, POSE.yaw * swing) + .030 * shiver * rattle(9.3, .4) + .010 * rough * rattle(15.1, 1.9));
    const roll = w * (.045 * shiver * rattle(11.7, 1.1) + .016 * rough * rattle(17.3, .2)) + lean * POSE.lean[2];
    this.turnBoard(this.boardYaw, roll, p.grounded ? p.pos : null);

    // THE HIPS.
    const breath = this.breath * (1 - clamp(fold.hips.x)), bite = 1.3 * ring(this.biteAge, 13, 6);
    // Toward his toes he bends over them; toward his heels he sits out over the edge and keeps his chest over the board.
    const toes = lean * toeSide, sits = clamp(-toes, 0, 1.3), bends = clamp(toes, 0, 1.3);
    hip.sub(at).applyAxisAngle(T, tilt * (1 + .35 * sits / Math.max(.2, Math.abs(lean)) * Math.abs(lean) - .25 * bends)).add(at);
    hip.addScaledVector(leaning.N, -.10 * Math.abs(lean) + .07 * breath * w);
    hip.lerp(this.place(POSE.tuck.hip, toeSide, at, leaning), fold.hips.x * w);
    hip.lerp(this.place(shapeOf(side).hip, side, at, road), laid);
    // Unweight the trailing leg as the board comes across, keeping the
    // hems above the shoes while the knees exchange the load.
    hip.addScaledVector(N, (.46 * clamp(laid) + .24 * folded * (1 - folded)) * (1 - clamp(laid)));
    // As the knees fold over the leading shoe, lift the hem briefly. Settle
    // back onto the planted glove once the board has come all the way round.
    hip.addScaledVector(N, .035 * clamp(slide.hips.x * toeSide) * w * (1 - live));
    hip.addScaledVector(N, w * (live * (.026 * wave(.93) + .014 * wave(1.71, .3)) + .011 * rough * rattle(12.9, .7) + .10 * bite - .05 * shiver * (1 - .7 * clamp(fold.hips.x))))
      .addScaledVector(T, w * (live * .024 * wave(.61, .2) + .10 * bite))
      .addScaledVector(R, w * side * live * .030 * wave(.79, .55));
    this.put(this.hips, hip);

    // THE TRUNK, from the hips up: each part to its own lie, the chest between them, the head to where he is going.
    const lies = (shape: Shape, s: number, frame: Frame) => {
      const [pelvis, chest, head] = [shape.pelvis, shape.chest, shape.head].map(l => this.lie(l, s, frame));
      return { pelvis, chest, head, neck: shape.neck ? this.lie(shape.neck, s, frame) : null };
    };
    const tuck = fold.trunk.x || fold.head.x || fold.hips.x ? lies(POSE.tuck, toeSide, leaning) : null;
    const slid = slide.trunk.x || slide.head.x || slide.hips.x ? { left: lies(shapeOf(-1), -1, road), right: lies(shapeOf(1), 1, road) } : null;
    const share = (l: ReturnType<typeof lies>, j: { pelvis: number; head: number }) =>
      l.neck && j.head === .5 ? l.neck : l.chest.clone().slerp(l.pelvis, j.pelvis).slerp(l.head, j.head);
    const turned = new THREE.Quaternion(), about = new THREE.Quaternion();
    this.trunk.forEach((j, i) => {
      const q = turned.copy(before[i]), head = j.head;
      // Up on the board he leans into it from the ankles and keeps his eyes level.
      q.premultiply(about.setFromAxisAngle(T, tilt * mix(mix(.9, 1 + .35 * bends - .75 * sits, 1 - j.pelvis), .30, head)));
      q.premultiply(about.setFromAxisAngle(R, w * (.16 * breath * (1 - head * .6) - .10 * shiver * (1 - head))));
      if (tuck) q.slerp(share(tuck, j), clamp(mix(mix(fold.trunk.x, fold.hips.x, j.pelvis), fold.head.x, head), -.2, 1.2) * w);
      if (slid) {
        const part = mix(mix(slide.trunk.x, slide.hips.x, j.pelvis), slide.head.x, head);
        q.slerp(share(part < 0 ? slid.left : slid.right, j), lay(part) * w);
      }
      const chest = (1 - j.pelvis) * (1 - head);
      q.premultiply(about.setFromAxisAngle(N, w * live * side * (.085 * wave(.83, .15) * chest - .04 * wave(.57, .6) * head)));
      q.premultiply(about.setFromAxisAngle(R, w * (-.20 * bite * chest + live * .035 * wave(1.13, .7) * (1 - head) + .012 * rough * rattle(13.7, 2.3) * head)));
      j.node.quaternion.copy(relativeRotation(j.node.parent).invert().multiply(q)).normalize();
    });
    this.hips.updateWorldMatrix(false, true);

    // THE LEGS, to where the board has taken the shoes. If they are too short for it, he comes down to them.
    this.board.updateWorldMatrix(true, false);
    const deckQ = relativeRotation(this.board), turn = clamp(fold.hips.x) * w * (1 - clamp(laid));
    const pressed = clamp(Math.max(fold.hips.x * w, laid) * 1.6);
    const marks = feet.map(f => {
      const toe = (f.s === lead ? POSE.tuck.toes[0] : POSE.tuck.toes[1]) * turn * toeSide;
      const q = deckQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, toe)).multiply(f.q);
      return { ...f, q, at: f.at.applyMatrix4(this.board.matrixWorld), knee: f.knee.applyMatrix4(this.board.matrixWorld) };
    });
    for (let pass = 0; pass < 2; pass++) {
      const pull = new THREE.Vector3();
      for (const m of marks) {
        const from = m.root.getWorldPosition(new THREE.Vector3()), gap = m.at.clone().sub(from), reach = this.reach(m);
        if (gap.length() > reach) pull.addScaledVector(gap.normalize(), Math.max(0, m.at.distanceTo(from) - reach));
      }
      if (pull.lengthSq() < 1e-8) break;
      this.put(this.hips, hip.add(pull));
    }
    for (const m of marks) {
      const from = m.root.getWorldPosition(new THREE.Vector3()), i = m.s === lead ? 0 : 1;
      const pole = m.knee.clone().sub(from).normalize().multiplyScalar(.6);
      pole.lerp(this.dir(POSE.tuck.knees[i], toeSide, leaning).multiplyScalar(.6), clamp(fold.hips.x * w));
      // (the leading foot is at the nose, and the nose is inside)
      pole.lerp(this.dir(shapeOf(side).knees[i], side, road).multiplyScalar(.6), clamp(laid));
      pole.addScaledVector(R, .05 * rough * rattle(14.3, i * 1.7));
      this.swing(this.knees[m.s], pole, m.at.clone().sub(from).normalize());
      pole.multiplyScalar(.6).add(from);
      for (let n = 0; n < 2; n++) {
        solveTwoBoneIk({ root: m.root, mid: m.mid, end: m.end, target: m.at, pole, solveSpace: m.root.parent!, tolerance: .0004 });
        m.end.quaternion.copy(relativeRotation(m.end.parent).invert().multiply(m.q)).normalize();
        m.end.updateWorldMatrix(false, true);
        // Riding, a shoe may stand a finger's width off the dish of the deck. With his weight in it, it is seated.
        if (n || pressed < .001) continue;
        const reach = .03, up = new THREE.Vector3(0, 1, 0).applyQuaternion(deckQ), settings = this.board.userData.settings ?? skateboardSettings.value;
        const lift = Math.max(...m.shoe.map(mesh => skateShoeLift(mesh, this.board.matrixWorld, settings, .003 + reach))) - reach;
        m.at.addScaledVector(up, lift > 0 ? lift : lift * pressed);
      }
    }

    // THE ARMS.
    // (they come off his back or they stay on it: held half way, a hand rests on a hip and says nothing)
    const out = smooth(0, 1, this.opened) * w, catching = .8 * this.catching * w;
    this.glove.down = 0;
    for (const s of SIDES) {
      const arm = this.arms[s], own = s === 'Right' ? 1 : -1;
      const nodes = [arm.root, arm.mid, arm.end], start = nodes.map(n => n.quaternion.clone());
      const shape = (pose: THREE.Quaternion[], weight: number) => start.forEach((q, i) => q.slerp(pose[i], weight));
      const back = clamp(fold.arms.x) * w, spread = Math.max(out * .92, catching);
      const flap = spread > .001 ? .16 * rattle(2.7, own) + .05 * rattle(8.3, own * 2) : 0;
      if (back > .001) {
        this.handOnBack(arm, own, back, clamp(spread), flap, leaning);
        nodes.forEach((n, i) => start[i].copy(n.quaternion));
      }
      const reaching = clamp(slide.down.x * own) * w, thrown = clamp(-slide.free.x * own, 0, 1.15) * w;
      // Counterbalance on the outside of a carve. As the sliding glove
      // comes up, both hands still need room to clear the turning hips.
      const brace = .36 * smooth(.01, .65, Math.abs(lean)) + .25 * smooth(0, .38, Math.abs(slide.down.x));
      const wide = Math.max(Math.max(spread, brace * w) * (1 - clamp(back)), Math.max(0, bite) * .42 * w * (reaching > 0 ? .5 : 1));
      if (wide > .001) {
        this.armOut(arm, own, wide, flap);
        nodes.forEach((n, i) => start[i].copy(n.quaternion));
      }
      if (thrown > .001) {
        const { upper, fore, wrist } = own === toeSide ? POSE.free.heel : POSE.free.toe;
        const high = live * (.20 * wave(.87, .45) + .07 * wave(2.1, .1)), late = live * .26 * wave(.87, .36);
        const up = this.fling(arm, -own, start, { upper: [upper[0] - high * .3, upper[1], upper[2] + high], fore: [fore[0] - late, fore[1] + late * .4, fore[2]], wrist }, thrown);
        shape(up, smooth(0, .3, thrown));
      }
      nodes.forEach((n, i) => n.quaternion.copy(start[i]));
      arm.root.updateWorldMatrix(false, true);
      if (reaching > .001) this.gloveDown(arm, own, own === toeSide, reaching, this.touch[s], live * (.05 * wave(.71, .35)), p, measure);
      const elbow = this.elbows[s];
      this.swingElbow(arm, elbow);
      // With the arm nearly straight its hinge can reverse in a frame.
      // Roll the palm through the turn without displacing the wrist.
      const hand = relativeRotation(arm.end);
      if (elbow.palm) {
        elbow.palm.rotateTowards(hand, 27 * this.dt);
        arm.end.quaternion.copy(relativeRotation(arm.end.parent).invert().multiply(elbow.palm)).normalize();
      } else elbow.palm = hand;
    }
    this.body.updateMatrixWorld(true);
    // The contact solve precedes the arm sweep and palm roll. Only the
    // final, visible glove should leave a trail on the road.
    if (measure && this.glove.down > 0) {
      const arm = this.glove.side > 0 ? this.arms.Right : this.arms.Left;
      const gap = measure.sampledPlaneDistance(arm.end, N, this.glove.at);
      this.glove.down *= 1 - smooth(.02, .07, gap);
    }
  }

  private place(v: V, side: number, from: THREE.Vector3, { T, R, N }: Frame): THREE.Vector3 {
    return from.clone().addScaledVector(T, v[0]).addScaledVector(R, v[1] * side).addScaledVector(N, v[2]);
  }
  private dir(v: V, side: number, frame: Frame): THREE.Vector3 { return this.place(v, side, new THREE.Vector3(), frame).normalize(); }
  private lie(l: Lie, side: number, frame: Frame): THREE.Quaternion {
    const y = this.dir(l.up, side, frame), z = this.dir(l.face, side, frame).projectOnPlane(y).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
  }
  private turn(node: THREE.Object3D, axis: THREE.Vector3, radians: number): void {
    const own = axis.clone().applyQuaternion(relativeRotation(node.parent).invert());
    node.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(own, radians)).normalize();
  }
  private put(node: THREE.Object3D, world: THREE.Vector3): void {
    node.position.copy(node.parent!.worldToLocal(world.clone()));
    node.updateWorldMatrix(false, true);
  }

  /** About the point his wheels stand on. The lowest of them is put back on the road: a rolled deck lifts the others. */
  private turnBoard(yaw: number, roll: number, ground: THREE.Vector3 | null): void {
    const { board } = this, frame = board.parent!, { N } = this.road;
    this.turn(board, N, -yaw);
    board.rotateZ(roll);
    board.position.applyAxisAngle(UP, -yaw);
    frame.updateWorldMatrix(true, false); board.updateWorldMatrix(false, true);
    if (!ground) return;
    const clear = boardGroundClearance(board, this.support.setFromNormalAndCoplanarPoint(N, ground));
    if (Number.isFinite(clear)) this.put(board, board.getWorldPosition(new THREE.Vector3()).addScaledVector(N, .003 - clear));
  }

  /** The way a joint points, square to its limb. Thrown round to face up the hill a knee would snap across as the leg
   * comes in line with where it points, so it is swung round instead. */
  private swing(bend: Bend, pole: THREE.Vector3, limb: THREE.Vector3): void {
    const { T, R, N } = this.road, { at } = bend;
    pole.projectOnPlane(limb).normalize();
    const before = new THREE.Vector3().addScaledVector(T, at.x).addScaledVector(R, at.y).addScaledVector(N, at.z).projectOnPlane(limb);
    if (before.lengthSq() > .01) {
      before.normalize();
      const angle = before.angleTo(pole) * (before.clone().cross(pole).dot(limb) < 0 ? -1 : 1), rate = 26;
      bend.spin = clamp(bend.spin + (angle * rate * rate - 1.8 * rate * bend.spin) * this.dt, -14, 14);
      pole.copy(before).applyAxisAngle(limb, bend.spin * this.dt);
    }
    at.set(pole.dot(T), pole.dot(R), pole.dot(N));
  }

  /** As a hand comes off his back and up past its shoulder the elbow has to go from above it to below. The hand stays
   * where it is, and the arm turns about the line to it. */
  private swingElbow(arm: Limb, bend: Bend): void {
    const from = arm.root.getWorldPosition(new THREE.Vector3()), line = arm.end.getWorldPosition(new THREE.Vector3()).sub(from).normalize();
    const elbow = arm.mid.getWorldPosition(new THREE.Vector3()).sub(from).projectOnPlane(line);
    if (elbow.length() < .002) return;
    const now = elbow.normalize().clone();
    this.swing(bend, now, line);
    const round = elbow.angleTo(now) * (elbow.clone().cross(now).dot(line) < 0 ? -1 : 1);
    if (Math.abs(round) < 1e-4) return;
    const hand = relativeRotation(arm.end);
    this.turn(arm.root, line, round);
    arm.end.quaternion.copy(relativeRotation(arm.end.parent).invert().multiply(hand)).normalize();
    arm.root.updateWorldMatrix(false, true);
  }

  private reach(limb: { root: THREE.Object3D; mid: THREE.Object3D; end: THREE.Object3D }): number {
    // (his legs hang under a taller scale than they are wide: measured as they lie now)
    const a = limb.root.getWorldPosition(new THREE.Vector3()), b = limb.mid.getWorldPosition(new THREE.Vector3()), c = limb.end.getWorldPosition(new THREE.Vector3());
    return (a.distanceTo(b) + b.distanceTo(c)) * .97;
  }

  /** An arm held out to his side for balance. */
  private armOut(arm: Limb, side: number, part: number, flap: number): void {
    const { upper, fore } = POSE.out, { N } = this.road, shoulder = arm.root.getWorldPosition(new THREE.Vector3());
    const elbow = arm.mid.getWorldPosition(new THREE.Vector3()), long = elbow.distanceTo(arm.end.getWorldPosition(new THREE.Vector3()));
    const pole = shoulder.clone().addScaledVector(this.dir([upper[0], upper[1], upper[2] + flap], side, this.road), elbow.distanceTo(shoulder));
    const along = this.dir([fore[0], fore[1], fore[2] + flap * 1.4], side, this.road), fingers = along.clone().multiplyScalar(-1).addScaledVector(N, -.3).normalize();
    this.carry(arm, pole.clone().addScaledVector(along, long), pole, this.handTurn(arm, fingers.clone().cross(N).normalize(), fingers), part);
  }

  /** The three turns of an arm held free. The elbow only ever hinges, so the shoulder carries the roll. */
  private armTurns(arm: Limb, upper: THREE.Vector3, fore: THREE.Vector3, hinge: THREE.Vector3, wrist: V): THREE.Quaternion[] {
    // (nearly straight, an arm has no elbow to tell which way it is turned: `hinge` says)
    const y = upper.clone().negate(), x = fore.clone().cross(upper).addScaledVector(hinge, .12).projectOnPlane(upper).normalize();
    const root = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
    const own = fore.clone().applyQuaternion(root.clone().invert());
    return [relativeRotation(arm.root.parent).invert().multiply(root).normalize(),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), own.normalize()),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(wrist[0], wrist[1], wrist[2] * (arm === this.arms.Left ? 1 : -1)))];
  }
  /** An arm thrown from wherever it is to `shape`, out past his side on the way: straight through him is shorter, and
   * from the small of the back there are two ways round to it that swap in a step. */
  private fling(arm: Limb, side: number, from: THREE.Quaternion[], shape: Arm, part: number): THREE.Quaternion[] {
    const root = relativeRotation(arm.root.parent).multiply(from[0]), mid = root.clone().multiply(from[1]);
    const x = new THREE.Vector3(1, 0, 0).applyQuaternion(root), t = clamp(part, 0, 1.15);
    const between = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(a, b), k));
    const [upper, fore] = ([[root, shape.upper, POSE.past.upper], [mid, shape.fore, POSE.past.fore]] as const).map(([at, to, past]) => {
      const a = new THREE.Vector3(0, -1, 0).applyQuaternion(at), over = this.dir(past, side, this.road);
      return between(between(a, over, t), between(over, this.dir(to, side, this.road), t), t);
    });
    const end = this.dir(shape.fore, side, this.road).cross(this.dir(shape.upper, side, this.road)).normalize();
    return this.armTurns(arm, upper, fore, x.lerp(end, clamp(t)), shape.wrist);
  }

  private handTurn(arm: Limb, x: THREE.Vector3, y: THREE.Vector3): THREE.Quaternion {
    const grip = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
    return arm.socket ? grip.multiply(relativeRotation(arm.socket, arm.end).invert()) : grip;
  }
  private solveArm(arm: Limb, wrist: THREE.Vector3, pole: THREE.Vector3, hand: THREE.Quaternion): void {
    // (the last of its length goes slowly: an elbow snaps straight if the hand is pulled past where it ends)
    const from = arm.root.getWorldPosition(new THREE.Vector3()), long = this.reach(arm) / .97, near = .93 * long, away = from.distanceTo(wrist);
    const target = away > near ? from.lerp(wrist, (near + .062 * long * (1 - Math.exp((near - away) / (.062 * long)))) / away) : wrist;
    solveTwoBoneIk({ root: arm.root, mid: arm.mid, end: arm.end, target, pole, solveSpace: arm.root.parent!, tolerance: .001 });
    arm.end.quaternion.copy(relativeRotation(arm.end.parent).invert().multiply(hand)).normalize();
    arm.end.updateWorldMatrix(true, true);
  }

  /** A hand taken from where it is to a place, `part` of the way, and the elbow with it. Turning each joint by itself
   * will not do: between his side, his back and the road a shoulder has two ways round, and swaps them in a step. */
  private carry(arm: Limb, wrist: THREE.Vector3, pole: THREE.Vector3, hand: THREE.Quaternion, part: number, sweep = .38): void {
    const from = arm.end.getWorldPosition(new THREE.Vector3()), elbow = arm.mid.getWorldPosition(new THREE.Vector3());
    const out = new THREE.Vector3(arm === this.arms.Left ? 1 : -1, 0, 0).applyQuaternion(relativeRotation(this.chest));
    const arc = 4 * part * (1 - part);
    const target = from.lerp(wrist, part).addScaledVector(out, sweep * arc);
    this.solveArm(arm, target, elbow.lerp(pole, part).addScaledVector(out, .22 * arc), relativeRotation(arm.end).slerp(hand, part));
  }

  /** Follow the shoulders through the fold. The pelvis twists under him, so a mark taken from the hips
   * puts one forearm inside the ribs. Sweep the hands around his sides before bringing the thumbs together. */
  private handOnBack(arm: Limb, own: number, part: number, wide: number, flap: number, frame: Frame): void {
    const chest = relativeRotation(this.chest);
    const spine = new THREE.Vector3(0, 1, 0).applyQuaternion(chest);
    const off = new THREE.Vector3(0, 0, -1).applyQuaternion(chest);
    const out = new THREE.Vector3(-own, 0, 0).applyQuaternion(chest);
    const { down, apart, off: lift } = POSE.back;
    const shoulder = arm.root.getWorldPosition(new THREE.Vector3());
    const across = (own > 0 ? this.arms.Left : this.arms.Right).root.getWorldPosition(new THREE.Vector3());
    const wrist = across.lerp(shoulder, .5).addScaledVector(spine, -down).addScaledVector(off, lift).addScaledVector(out, apart);
    const pole = shoulder.clone().lerp(wrist, .5).addScaledVector(out, .7).addScaledVector(off, .15);
    // Fingers down the back and toward its middle, the palm up to the wind.
    const y = spine.clone().addScaledVector(out, .18).addScaledVector(off, .09).normalize();
    const x = y.clone().cross(off).normalize().multiplyScalar(-1);
    const hand = this.handTurn(arm, x, y);
    if (wide > 0) {
      const { hand: far, elbow } = POSE.wings, away = this.dir([far[0], far[1], far[2] + flap], own, frame);
      wrist.lerp(shoulder.clone().addScaledVector(away, this.reach(arm) * .95), wide)
        .addScaledVector(out, .56 * wide * (1 - wide));
      pole.lerp(shoulder.clone().add(this.dir(elbow, own, frame)), wide);
      const fingers = away.clone().negate();
      hand.slerp(this.handTurn(arm, fingers.clone().cross(frame.N).normalize(), fingers), wide);
    }
    // A partial tuck can be held indefinitely. Keep the thumb clear of the
    // waistband even as that hand turns palm down for a brake.
    const sweep = mix(.48, .38, smooth(.1, .6, Math.abs(this.slide.down.x)));
    this.carry(arm, wrist, pole, hand, part, sweep);
  }

  /** The road under a point of the plane his wheels stand on, as a height above that plane: a hill road is only flat
   * for as long as one of its pieces. */
  private bump(p: DownhillRider, at: THREE.Vector3): number {
    const { N } = this.road, { ray, hits } = this;
    // (jumping, he takes his hand up with him: it is not left on the road until he is out of its reach)
    if (!p.grounded) return this.swell;
    ray.set(at.clone().add(N), N.clone().negate()); hits.length = 0;
    // (his glove runs behind him: as he comes onto the next piece of road it is still on the last one)
    const under = p.groundHit?.mesh;
    if (under && under !== this.pieces[0]) this.pieces.unshift(under);
    this.pieces.length = Math.min(2, this.pieces.length);
    for (const piece of this.pieces) piece.raycast(ray, hits);
    const near = Math.min(...hits.map(h => h.distance));
    if (Math.abs(near - 1) < .25) return this.swell = 1 - near;
    // (past the edge of what he stands on: the line of the road)
    const run = p.downhill;
    if (!run) return this.swell = 0;
    const { s } = run.spot, ahead = at.clone().sub(p.pos), h = run.road.heading(s), along = ahead.x * Math.sin(h) - ahead.z * Math.cos(h);
    return this.swell = s > 0 ? (run.road.height(clamp(s + along, 0, run.road.length)) - run.road.height(s) - ahead.y) * N.y : 0;
  }

  /** The inside glove flat on the road, skimming. The wrist is measured in until the skin of the glove touches. */
  private gloveDown(arm: Limb, side: 1 | -1, toeside: boolean, weight: number, touch: number, work: number, p: DownhillRider, measure: GloveMeasure | null): void {
    const { N, T, R } = this.road, nodes = [arm.root, arm.mid, arm.end], start = nodes.map(n => n.quaternion.clone());
    const v = toeside ? POSE.glove.toe : POSE.glove.heel;
    const spot = this.place([v[0] - work, v[1] + work * .6, 0], side, p.pos, this.road);
    // No farther than his arm goes from where the shoulder is now.
    const shoulder = arm.root.getWorldPosition(new THREE.Vector3());
    const flat = spot.clone().sub(shoulder).projectOnPlane(N), high = Math.max(0, shoulder.clone().sub(p.pos).dot(N) - .13);
    const long = this.reach(arm) * .98, room = Math.sqrt(Math.max(.01, long * long - high * high));
    if (flat.length() > room) flat.setLength(room);
    spot.copy(shoulder).add(flat); spot.addScaledVector(N, p.pos.clone().sub(spot).dot(N));
    const floor = spot.clone().addScaledVector(N, this.bump(p, spot));
    const lift = .30 * (1 - touch), wrist = floor.clone().addScaledVector(N, .14 + lift);
    // The fingers trail up the hill and out, the heel of the hand toward the wheels.
    const y = T.clone().multiplyScalar(.80).addScaledVector(R, -side * .45).normalize().addScaledVector(N, .26 + .5 * (1 - touch)).normalize();
    const x = y.clone().cross(N).normalize(), hand = this.handTurn(arm, x, y);
    const pole = shoulder.clone().lerp(wrist, .5).addScaledVector(T, -.35).addScaledVector(R, side * .45).addScaledVector(N, .15);
    let gap = lift, moved = 0;
    for (let pass = 0; pass < 6; pass++) {
      this.solveArm(arm, wrist, pole, hand);
      if (!measure) break;
      // (a skinned glove takes its bones' new places when its matrices are brought up)
      arm.end.updateMatrixWorld(true);
      const was = gap; gap = measure.sampledPlaneDistance(arm.end, N, floor);
      const more = .003 + lift - gap;
      if (!Number.isFinite(gap) || Math.abs(more) < .001 || pass === 5) break;
      // (near the end of his arm the hand goes only part of the way it is sent)
      moved = more / (pass ? clamp((gap - was) / moved, .3, 1) : 1);
      wrist.addScaledVector(N, moved);
    }
    this.glove.down = touch * this.presence * (measure ? 1 : 1 - smooth(.02, .07, gap));
    this.glove.side = side;
    this.glove.at.copy(floor);
    // (thrown over into the other slide he has stopped reaching before the touch has run out: it goes with the reach)
    // Once he stands, let the elbow lead the glove around the hips. Trying
    // to keep the palm down past its reach drags it through the board.
    const reach = smooth(.14, .96, this.slide.trunk.x * side);
    const full = mix(smooth(0, 1, weight) * (.42 + .58 * reach), 1, touch * reach * smooth(0, .3, weight));
    if (full >= .999) return;
    // (from where the hand has got to, not from where it was sent: out of its reach, it was sent metres under the road)
    arm.end.getWorldPosition(wrist);
    nodes.forEach((n, i) => n.quaternion.copy(start[i])); arm.root.updateWorldMatrix(false, true);
    // Swing the tucked thumb clear of the ribs before the wrist accelerates
    // down to the toe side. Widening the whole sweep makes the glove snap.
    const around = toeside ? clamp(this.fold.arms.x) * (1 - smooth(.35, .52, weight)) : 0;
    this.carry(arm, wrist, pole, hand, full, .38 + .08 * around);
  }
}
