import * as THREE from 'three';
import { UTU_SLAB } from '../levels/utu-boys';
import type { UtuBike } from './utuBikes';
import type { ChainEnd, UtuChain } from './utuChain';
import type { Hand, KoalaPose, UtuKoala } from './utuKoala';

// HOW THE UTU BOYS ACT. The encounter says what each of them is doing and for how long; this file says what that looks
// like: where the hands go, how the back bends, what the bike does under him. Springs in the bodies do the in-betweens,
// so an act is a few targets, and one act overlaps the next.

const S = UTU_SLAB;
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const ease = (t: number): number => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };

/** What the acting reads of the fight. */
export interface Scene {
  time: number;
  /** The road's speed (m/s). */
  speed: number;
  readonly rider: THREE.Vector3;
  readonly chain: UtuChain;
  /** The skipping rope's turn (0 on the floor, π overhead); and, when there are two of them, that of the one that goes
   * first. */
  rope: number; first: number;
}

export type ActKind = 'ride' | 'cock' | 'snap' | 'heave' | 'hurl' | 'over' | 'dipcock' | 'dipsnap' | 'caught' | 'hurt' | 'laugh'
  | 'taut' | 'wobble' | 'dizzy' | 'yank' | 'turn' | 'dutch' | 'fly' | 'gone';
/** Acts that end by themselves, and what they go back to. */
const SPAN: Partial<Record<ActKind, readonly [number, ActKind]>> = {
  snap: [.42, 'ride'], hurl: [.62, 'ride'], dipsnap: [.4, 'over'], hurt: [1.7, 'ride'], laugh: [1.3, 'ride'],
};

/** What each act does to a face: how angry, how dazed, how hard the eyes are screwed up. No anger at all is fright. */
const MOOD: Partial<Record<ActKind | BruteAct, readonly [number, number, number]>> = {
  ride: [.5, 0, 0], cock: [1, 0, 0], snap: [1.1, 0, .3], heave: [.8, 0, .6], hurl: [1.1, 0, .1], over: [.6, 0, 0], dipcock: [1, 0, 0], dipsnap: [1.1, 0, .3],
  caught: [0, 0, 0], hurt: [0, .5, 1], laugh: [.55, 0, .75], taut: [1, 0, .3], wobble: [0, .7, 0], dizzy: [0, 1, 0], yank: [0, 0, 0], turn: [.85, 0, .1], dutch: [1.1, 0, 0], fly: [0, .8, 0],
  cruise: [.6, 0, 0], show: [.95, 0, .15], thump: [1.3, 0, .35], lift: [.8, 0, .2], lob: [1.1, 0, 0], hook: [1, 0, 0], pluck: [1, 0, .1], stuck: [0, 0, 0], ouch: [0, .2, 1], roar: [1.2, 0, 0], charge: [1.2, 0, 0],
  swing: [1.1, 0, 0], cast: [1.1, 0, 0], tow: [.7, 0, 0], tug: [.5, 0, .7], bonk: [0, .6, 1], slump: [.1, 1, 0], stomped: [0, .3, 1], haul: [1, 0, .25], grab: [1.2, 0, 0],
};
function feel(k: UtuKoala, act: ActKind | BruteAct, dt: number): void {
  const m = MOOD[act] ?? MOOD.ride!, f = k.face, q = 1 - Math.exp(-dt * 16);
  f.rage += (m[0] - f.rage) * q; f.dizzy += (m[1] - f.dizzy) * q; f.wince += (m[2] - f.wince) * q; f.glow = Math.max(0, f.glow - dt * 5);
}

/** One of the two at the chain's ends, on his bike. */
export class Actor {
  act: ActKind = 'ride';
  /** Seconds into the act, and how long it is meant to take. */
  t = 0; span = 1;
  /** Where the bike has been knocked to, from its place. */
  readonly shove = { x: 0, vx: 0, tilt: 0, vt: 0, roll: 0, vr: 0 };
  /** The hand that holds the chain (the one nearer the lens) and the other. */
  readonly near: Hand; readonly far: Hand;
  /** Thrown off (`fly`): the bike and the man, each on his own way. */
  readonly loose = { bike: new THREE.Vector3(), vBike: new THREE.Vector3(), wBike: 0, tBike: 0, man: new THREE.Vector3(), vMan: new THREE.Vector3(), wMan: 0, tMan: 0, apart: false };

  /** On his way in: how far he still is from his place (x along the road, z across it, y a wheel in the air), and how far
   * round he has turned to face the slab (1: all the way). */
  readonly entry = { x: 0, z: 0, wheelie: 0, turned: 1 };

  /** On the string: his end of it is about to go up (1) or come down (-1), and he is getting ready for that. */
  brace = 0; private braced = 0;

  constructor(readonly end: ChainEnd, readonly koala: UtuKoala, readonly bike: UtuBike) {
    this.near = end === 'l' ? 'r' : 'l'; this.far = end === 'l' ? 'l' : 'r';
  }
  /** Which end of the slab is his: -1 west, +1 east. */
  get s(): number { return this.end === 'l' ? -1 : 1; }

  play(act: ActKind, span = 1): void { this.act = act; this.t = 0; this.span = span; }

  settle(): void { Object.assign(this.shove, { x: 0, vx: 0, tilt: 0, vt: 0, roll: 0, vr: 0 }); Object.assign(this.entry, { x: 0, z: 0, wheelie: 0, turned: 1 }); this.loose.apart = false; this.brace = this.braced = 0; this.play('ride'); this.show(true); }
  show(on: boolean): void { this.koala.root.visible = on; this.bike.root.visible = on; }

  step(dt: number): void {
    this.t += dt;
    const span = SPAN[this.act];
    if (span && this.t > span[0]) this.play(span[1]);
    const k = this.shove;
    k.vx += (-k.x * 26 - k.vx * 5) * dt; k.x += k.vx * dt;
    // (the slab's end stops the bike)
    const room = this.s < 0 ? 1.15 : 1.7;
    if (-this.s * k.x > room) { k.x = -this.s * room; k.vx *= -.25; }
    k.vt += (-k.tilt * 60 - k.vt * 7) * dt; k.tilt += k.vt * dt;
    k.vr += (-k.roll * 46 - k.vr * 5) * dt; k.roll += k.vr * dt;
  }

  pose(scene: Scene, dt: number): void {
    if (this.act === 'gone') return;
    if (this.act === 'fly') { this.flying(scene, dt); return; }
    const { koala, bike, s } = this, p = koala.pose, near = p.hand[this.near], far = p.hand[this.far], T = scene.time, west = s < 0;
    const fast = clamp(scene.speed / 22, 0, 1.3);
    // The road under him.
    const rough = (Math.sin(T * 17 + s) * .02 + Math.sin(T * 11.3 + s * 2) * .025) * fast;
    const e = this.entry, was = _v.copy(bike.at);
    bike.at.set(s * (west ? 17.9 : 17.5) + this.shove.x + e.x + Math.sin(T * .7 + s) * .22 * fast, S.road + Math.abs(rough) + e.wheelie * 1.1, -.3 + e.z);
    // (nose where it is going)
    const vx = dt > 0 ? (bike.at.x - was.x) / dt : 0, vz = dt > 0 ? (bike.at.z - was.z) / dt : 0;
    bike.heading = Math.abs(e.z) > .02 && vx > 3 ? clamp(Math.atan2(-vz, vx), -.6, .6) : bike.heading * .85;
    bike.pitch = rough * .3 + this.shove.tilt * .3 + e.wheelie * .42; bike.roll = Math.sin(T * 1.3 + s) * .02 + this.shove.roll * .3;
    bike.update(dt, scene.speed + (Math.abs(e.x) > .05 ? vx : 0));
    bike.point(bike.plan.seat, p.hips);
    p.hips.y += koala.build.belly * .5 + rough * .6;
    const lean = west ? .4 : .12, facing = west ? 1.12 : lerp(1.2 - Math.PI * 2, -1.1, ease(e.turned)); // (he turns round by way of his back: that is where the patch is)
    rest(p);
    p.yaw = facing; p.pitch = bike.pitch * -s; p.bend = lean; p.tilt = Math.sin(T * 1.1 + s) * .05;
    p.look = _look.copy(scene.rider).setY(scene.rider.y + 1.4);
    near.at.set(s * 15.2, 2.2 + Math.sin(T * 2.1 + s) * .1, .6);
    if (west) { bike.point(bike.plan.bars, far.at, -1); bike.point(bike.plan.peg, p.foot.l, -1); bike.point(bike.plan.peg, p.foot.r); }
    else {
      far.at.set(p.hips.x + .7, p.hips.y + 1.5, -1.1);
      bike.point([-2.05, .95, .95], p.foot.l); bike.point([-2.05, .95, .95], p.foot.r, -1);
    }
    const k = this.t / this.span;
    switch (this.act) {
      case 'cock': { const q = ease(k); near.at.set(s * lerp(15.2, 16.6, q), lerp(2.2, 5.9, q), lerp(.6, 1.2, q)); near.hz = 6; p.bend = lean - .5 * q; p.twist = -s * .35 * q; p.jaw = .35 * q; p.nod = .1; break; }
      case 'snap': { near.at.set(s * 14.2, .75, .5); near.hz = 9; near.damping = .8; p.bend = lean + .55; p.haste = 2; p.jaw = .7; break; }
      case 'heave': { const q = ease(k / .7); near.at.set(s * lerp(15.2, 15.7, q), lerp(2.2, .2, q), .7); far.at.set(s * lerp(15.6, 16.2, q), lerp(2.2, .3, q), .1); near.hz = far.hz = 6; p.bend = lean + .75 * q; p.stretch = 1 - .12 * q; p.nod = -.45 * q; p.jaw = .2; break; }
      case 'hurl': { near.at.set(s * 14.3, 5.7, .5); far.at.set(s * 14.9, 5.5, .1); near.hz = far.hz = 8; near.damping = far.damping = .75; p.bend = lean - .45; p.stretch = 1.12; p.haste = 1.9; p.jaw = 1; break; }
      case 'over': { near.at.set(s * 15, 5.5 + Math.sin(T * 2.6 + s) * .12, .5); far.at.set(s * 15.5, 5.7, -.1); near.hz = far.hz = 5; p.bend = lean - .28; break; }
      case 'dipcock': { const q = ease(k); near.at.set(s * 15.2, lerp(5.5, 6.9, q), .5); far.at.set(s * 15.6, lerp(5.7, 7, q), -.1); near.hz = far.hz = 6; p.bend = lean - .28 - .25 * q; p.stretch = 1 + .08 * q; p.jaw = .35 * q; break; }
      case 'dipsnap': { near.at.set(s * 14.4, 3.6, .5); far.at.set(s * 14.9, 3.8, -.1); near.hz = far.hz = 9; near.damping = .8; p.bend = lean + .4; p.haste = 2; p.jaw = .7; break; }
      case 'caught': { near.at.set(s * 16, 4.9, .6); far.at.set(s * 16.2, 4.4, .1); near.hz = far.hz = 9; p.bend = lean - .5; p.haste = 2; p.nod = -.3; break; }
      case 'hurt': {
        const q = this.t, wild = Math.exp(-q * 1.6);
        near.at.set(s * (15.2 + 1.6 * wild), 2.2 + 3.6 * wild, .6 + wild); near.hz = q < .3 ? 9 : 3;
        far.at.set(s * (17 + 1.4 * wild), 3 + 3 * wild, -1.4); far.hz = 6;
        p.look = q < 1.1 ? null : p.look; p.bend = lean - 1.0 * wild; p.nod = -.7 * wild + Math.sin(q * 9) * .12 * wild; p.tilt = Math.sin(q * 7) * .5 * wild; p.haste = 2.2; p.jaw = q < .5 ? 1 : .3; break;
      }
      case 'laugh': { const h = Math.sin(this.t * 24); p.bend = lean - .22 + h * .05; p.nod = -.28 + h * .06; p.jaw = .55 + h * .4; p.stretch = 1 + h * .03; p.haste = 2; break; }
      case 'taut': {
        // Both hands on it and his whole weight behind them. Down low he folds over his own lap to hold it there.
        const y = scene.chain.level + scene.chain.tilt * s, low = clamp((3.3 - y) / 1.7, 0, 1), high = clamp((y - 3.3) / 1.2, 0, 1), shake = Math.sin(T * 41 + s) * .035;
        near.at.set(s * 15, y + shake, .35); far.at.set(s * 16.1, y + .08 - shake, -.1); near.hz = far.hz = 9; near.damping = far.damping = .9;
        near.elbow.set(near === p.hand.l ? 1 : -1, -.3, -.4); far.elbow.set(far === p.hand.l ? 1 : -1, -.2, -.5);
        p.bend = lean + lerp(-.55, .5, low) - high * .1; p.stretch = 1 + high * .12 - low * .1; p.jaw = .25; p.nod = lerp(.1, -.35, low); p.haste = 1.6; p.tilt = shake;
        const b = this.braced += (this.brace - this.braced) * Math.min(1, dt * 12);
        if (Math.abs(b) > .01) { near.at.y += .28 * b; far.at.y += .4 * b; p.bend -= b * (b > 0 ? .3 : .55); p.stretch += .1 * b; p.nod += -.3 * b; p.jaw += .4 * Math.abs(b); p.haste = 2.2; }
        break;
      }
      case 'wobble': {
        const q = this.t, wild = Math.exp(-q * 1.3), a = Math.sin(q * 15) * wild;
        near.at.set(s * 15.1, 1.9 + .5 * a, .4); far.at.set(s * 17.4, 4.4 + a * .8, -1.6); far.hz = 7; far.grip = 0;
        p.bend = lean - .35 * wild; p.tilt = a * .6; p.sway = a * .35; p.look = null; p.nod = -.2; p.jaw = .8; p.haste = 2.4; break;
      }
      case 'dizzy': {
        const a = T * 3.1 + s, y = scene.chain.level;
        near.at.set(s * 14.9, y + .1 * Math.sin(a), .35); far.at.set(s * 16.2, y - .3 + .2 * Math.cos(a), -.3); near.hz = far.hz = 3;
        p.look = null; p.bend = lean + .22 + .14 * Math.sin(a); p.sway = .22 * Math.cos(a); p.nod = .25 + .3 * Math.sin(a + .7); p.tilt = .45 * Math.cos(a + .7); p.jaw = .5; break;
      }
      case 'yank': {
        // The string takes him with it: arms, then back, then bike.
        const q = clamp(this.t / .16, 0, 1);
        near.at.set(s * lerp(14.9, 12.7, q), lerp(scene.chain.level, .9, q), .3); far.at.set(s * lerp(16, 13.4, q), lerp(scene.chain.level, 1.1, q), -.1); near.hz = far.hz = 11; near.damping = far.damping = .9;
        p.bend = lean + 1.15 * q; p.nod = -.6 * q; p.look = null; p.stretch = 1 + .2 * q; p.haste = 3; p.jaw = 1; break;
      }
      case 'turn': {
        const c = Math.cos(scene.rope), n = Math.sin(scene.rope);
        near.at.set(s * 15, 2.9 - 1.25 * c, .3 - 1.1 * n); far.at.set(s * 15.7, 2.9 - 1.1 * c, -.1 - .9 * n); near.hz = far.hz = 10; near.damping = far.damping = .9;
        p.bend = lean - .08 + .22 * c; p.sway = -s * .1 * n; p.stretch = 1 - .06 * c; p.nod = -.1 * c; p.jaw = .3; p.haste = 2.4; break;
      }
      case 'dutch': {
        // A rope in each hand: the one that goes first in the near one, the other held up high until its turn comes.
        const hold = (hand: typeof near, phi: number, x: number, z: number, top: number): void => { hand.at.set(s * x, lerp(1.65, top, (1 - Math.cos(phi)) / 2), z - Math.sin(phi)); hand.hz = 10; hand.damping = .9; };
        hold(near, scene.first, 15, .5, 5.1); hold(far, scene.rope, 15.7, -.3, 7);
        const c = (Math.cos(scene.first) + Math.cos(scene.rope)) / 2;
        p.bend = lean - .12 + .24 * c; p.sway = -s * .06 * (Math.sin(scene.first) + Math.sin(scene.rope)); p.stretch = 1.02 - .06 * c; p.jaw = .6; p.haste = 2.4; break;
      }
      case 'ride': break;
    }
    feel(koala, this.act, dt); koala.update(dt);
  }

  /** Cut loose: the bike and the man tumble on their own ways; until they part he is still in the saddle. */
  private flying(scene: Scene, dt: number): void {
    const o = this.loose, { koala, bike } = this, p = koala.pose, T = scene.time;
    o.bike.addScaledVector(o.vBike, dt); o.tBike += o.wBike * dt;
    bike.at.copy(o.bike); bike.heading = 0; bike.pitch = o.tBike; bike.roll = o.apart ? o.tBike * .3 : 0;
    bike.update(dt, 10);
    rest(p);
    p.haste = 3; p.look = null; p.jaw = 1;
    if (!o.apart) { bike.point(bike.plan.seat, o.man); o.man.y += koala.build.belly * .5; }
    else { o.man.addScaledVector(o.vMan, dt); o.tMan += o.wMan * dt; }
    p.hips.copy(o.man); p.yaw = this.s < 0 ? 1.2 : -1.2; p.roll = o.apart ? o.tMan * -this.s : 0; p.pitch = 0; p.bend = o.apart ? -.3 + Math.sin(T * 9) * .3 : .8;
    _q.setFromEuler(_e.set(p.pitch, p.yaw, -p.roll, 'YXZ'));
    const reach = koala.build.arm[0] + koala.build.arm[1], stride = koala.build.leg[0] + koala.build.leg[1];
    for (const h of ['l', 'r'] as const) {
      const side = h === 'l' ? 1 : -1, a = T * 13 + side * 1.4;
      p.hand[h].at.set(side * reach * .75, koala.build.waist + koala.build.chest + reach * (.35 + .35 * Math.sin(a)), reach * .45 * Math.cos(a)).applyQuaternion(_q).add(o.man);
      p.hand[h].hz = 9; p.hand[h].grip = o.apart ? 0 : 1;
      p.foot[h].set(side * stride * .35, -stride * (.6 + .2 * Math.cos(a)), stride * .5 * Math.sin(a)).applyQuaternion(_q).add(o.man);
    }
    feel(koala, this.act, dt); koala.update(dt);
  }
}

/** Everything an act may leave turned, put straight. */
function rest(p: KoalaPose): void {
  p.pitch = 0; p.roll = 0; p.haste = 1; p.stretch = 1; p.toe = 0; p.breath = 1; p.sway = 0; p.twist = 0; p.nod = 0; p.tilt = 0; p.jaw = 0; p.bend = 0;
  for (const h of ['l', 'r'] as const) { const hand = p.hand[h], s = h === 'l' ? 1 : -1; hand.hz = 3.6; hand.damping = .6; hand.grip = 1; hand.wrist = 0; hand.elbow.set(s * .7, -.6, -.5); }
}

/** Where the big one is: on the Hog's saddle; sat on its tail, facing the slab; on his boot heels behind the slab,
 * towed by the chain; or in the air. */
export type BruteMode = 'saddle' | 'tail' | 'ski' | 'air' | 'gone';
export type BruteAct = 'cruise' | 'show' | 'thump' | 'peek' | 'lift' | 'lob' | 'hook' | 'pluck' | 'stuck' | 'ouch' | 'roar' | 'laugh' | 'charge'
  | 'cock' | 'snap' | 'heave' | 'hurl' | 'swing' | 'cast' | 'tow' | 'tug' | 'bonk' | 'slump' | 'stomped' | 'hurt' | 'haul' | 'grab';
/** How long he shows them his back (s). */
export const SHOW = 1.75;
const BRUTE_SPAN: Partial<Record<BruteAct, readonly [number, BruteAct]>> = {
  show: [SHOW, 'roar'], thump: [1.35, 'cruise'], lob: [.7, 'cruise'], pluck: [.5, 'cruise'], ouch: [1.6, 'cruise'], roar: [1.9, 'cruise'], laugh: [1.5, 'cruise'],
  snap: [.45, 'cruise'], hurl: [.65, 'cruise'], bonk: [.4, 'slump'], hurt: [.75, 'cruise'],
};

/** The least he keeps to the right of the middle, level with the rider (m): their plate is up on the left, and his face and
 * his hands are to be seen. */
const CLEAR = 5;

/** The big one, and the Hog. */
export class BruteActor {
  mode: BruteMode = 'saddle';
  act: BruteAct = 'cruise';
  t = 0; span = 1;
  /** Where the Hog is wanted, and how quickly it goes there; or, on a track, exactly where it is. */
  readonly lane = new THREE.Vector3(0, 0, -13);
  /** He keeps level with the rider, who is then seen through the gap between the Hog's wheels and not lost against one. */
  abreast = true;
  /** How far along from him he keeps, abreast (m): with both hands over his head he is taller than the picture has room for
   * next to the meter. */
  aside = 0;
  pull = 1.1;
  readonly track = { on: false, x: 0, y: 0, z: 0, pitch: 0 };
  /** What his claw is on, level space. */
  readonly claw = new THREE.Vector3();
  /** Off the Hog: his hips, and how he is turned (`air`: heading, pitch and roll of the whole body). */
  readonly self = { at: new THREE.Vector3(), yaw: 0, pitch: 0, roll: 0 };
  /** In the air: the point both his fists reach for (the chain's), or none. */
  readonly tether = new THREE.Vector3(); tethered = false;
  /** What his hands do when they have nothing else to do: rest on the bars; follow the string (up, down, or tipped the
   * way it tips); or clap the rope's beat. It is his gang, and he runs it. */
  lead: 'bars' | 'string' | 'clap' = 'bars';
  /** What he claps when it is not the rope's own beat: something counted in (radians, with a clap at every whole turn). */
  count: number | null = null;
  /** An arm out to one of his two: up while that one winds up, and down at him on the whip. */
  private readonly calls = { l: { t: 9, windup: .5, high: 0 }, r: { t: 9, windup: .5, high: 0 } };
  /** How far he has come down off the tail, on to the slab's end (0..1). */
  private slide = 0;
  get down(): number { return this.mode === 'tail' ? this.slide : 0; }
  /** How far he has let his head sink with the lump on it: nobody has found the way up there yet (0..1). */
  droop = 0;
  private readonly v = new THREE.Vector3();
  constructor(readonly koala: UtuKoala, readonly hog: UtuBike) {}

  /** The fist that holds the chain: the one nearer the lens. */
  get near(): Hand { return this.mode === 'ski' ? 'r' : 'l'; }

  play(act: BruteAct, span = 1): void {
    this.act = act; this.t = 0; this.span = span;
    // (one hand for the whole of a pluck, whichever way the Hog is sliding under him)
    if (act === 'hook') this.picks = Math.abs(this.claw.x) > 1 ? this.claw.x > 0 ? 'l' : 'r' : this.hog.at.x < this.claw.x ? 'l' : 'r';
  }
  /** The hand he plays the string with. */
  private picks: 'l' | 'r' = 'l';
  /** Send one of them: -1 the one in the west, +1 the one in the east. `high`: with the chain that is overhead. */
  call(s: number, high: boolean, windup: number): void { const c = s < 0 ? this.calls.r : this.calls.l; c.t = 0; c.windup = windup; c.high = high ? 1 : 0; }
  settle(): void {
    this.mode = 'saddle'; this.play('cruise'); this.lead = 'bars'; this.count = null; this.calls.l.t = this.calls.r.t = 9; this.lane.set(0, 0, -13); this.abreast = true; this.aside = 0; this.pull = 1.1; this.track.on = false; this.v.set(0, 0, 0); this.slide = 0; this.self.yaw = this.self.pitch = this.self.roll = 0; this.tethered = false;
    this.hog.at.set(this.lane.x, S.road, this.lane.z); this.hog.heading = this.hog.pitch = this.hog.roll = 0; this.hog.ghost = this.hog.lame = 0;
    this.koala.root.visible = this.hog.root.visible = true;
  }
  /** Put the Hog on its lane at once. */
  jump(x: number, z: number): void { this.lane.set(x, 0, z); this.abreast = false; this.hog.at.set(x, S.road, z); this.v.set(0, 0, 0); }
  step(dt: number): void { this.t += dt; this.calls.l.t += dt; this.calls.r.t += dt; const span = BRUTE_SPAN[this.act]; if (span && this.t > span[0]) this.play(span[1]); }

  pose(scene: Scene, dt: number): void {
    const { koala: k, hog } = this, p = k.pose, T = scene.time, fast = clamp(scene.speed / 22, 0, 1.3), tr = this.track;
    if (tr.on) {
      this.v.set(dt > 0 ? (tr.x - hog.at.x) / dt : 0, 0, 0);
      hog.at.set(tr.x, S.road + tr.y + Math.abs(Math.sin(T * 9)) * .05 * fast, tr.z); hog.pitch = tr.pitch + Math.sin(T * 5.1) * .008; hog.roll = Math.sin(T * 3.3) * .01; hog.heading = 0;
    } else {
      // The Hog holds its lane like something heavy on soft springs.
      // (level with the rider as the lens has them, which stands some 53 m off)
      const w = this.pull * 2.4, level = this.abreast && this.mode === 'saddle', drift = Math.sin(T * .31) * 1.1 * fast;
      const tx = level ? Math.max(CLEAR, clamp(scene.rider.x, -9, 9) * (1 - this.lane.z / 53) + this.aside) + drift * .2 : this.lane.x + drift * (this.mode === 'saddle' ? 1 : .2);
      this.v.x += ((tx - hog.at.x) * w * w - this.v.x * 2 * w) * dt; this.v.z += ((this.lane.z - hog.at.z) * w * w - this.v.z * 2 * w) * dt;
      hog.at.x += this.v.x * dt; hog.at.z += this.v.z * dt; hog.at.y = S.road + Math.abs(Math.sin(T * 7)) * .05 * fast;
      hog.pitch = Math.sin(T * 3.1) * .008 * fast + clamp(this.v.x * .012, -.05, .05); hog.roll = Math.sin(T * 2.3) * .01 * fast + clamp(this.v.z * .02, -.06, .06); hog.heading = clamp(-this.v.z * .03, -.2, .2);
    }
    hog.update(dt, scene.speed + this.v.x);
    if (this.mode === 'gone') return;
    rest(p);
    if (this.mode === 'saddle') this.saddle(scene);
    else if (this.mode === 'air') this.air(scene);
    else this.standing(scene, dt);
    feel(k, this.mode === 'air' ? 'fly' : this.act, dt); k.update(dt);
  }

  private saddle(scene: Scene): void {
    const { koala: k, hog } = this, p = k.pose, T = scene.time, l = p.hand.l, r = p.hand.r;
    hog.point(hog.plan.seat, p.hips); p.hips.y += k.build.belly * .5;
    p.yaw = .6; p.bend = .3; p.look = _look.copy(scene.rider).setY(scene.rider.y + 1); p.tilt = Math.sin(T * .8) * .05; p.pitch = -hog.pitch * .6;
    // (he rides turned to the lens: his right side is the near one, and that arm goes round the front of his belly)
    r.elbow.set(-.7, -.35, .6); hog.point(hog.plan.bars, r.at); hog.point(hog.plan.bars, l.at, -1);
    hog.point(hog.plan.peg, p.foot.r); hog.point(hog.plan.peg, p.foot.l, -1);
    const q = this.t / this.span;
    switch (this.act) {
      case 'lift': { const e = ease(q); p.yaw = .15; r.at.set(p.hips.x - 1.3, p.hips.y + lerp(2.5, 8.6, e), p.hips.z + 1.6); l.at.set(p.hips.x + 1.3, p.hips.y + lerp(2.5, 8.6, e), p.hips.z + 1.6); r.hz = l.hz = 5; p.bend = lerp(.5, -.25, e); p.stretch = 1 + .06 * e; break; }
      case 'lob': { const s = Math.sign(this.claw.x) || 1; p.yaw = s * .5; r.at.set(p.hips.x + s * 3 - 1.3, p.hips.y + 5, p.hips.z + 5); l.at.set(p.hips.x + s * 3 + 1.3, p.hips.y + 5, p.hips.z + 5); r.hz = l.hz = 8; r.grip = l.grip = 0; p.bend = .75; p.haste = 2; p.jaw = .8; break; }
      case 'hook': case 'stuck': {
        // One claw over the side, on the string; the other holds the bars.
        const shake = this.act === 'stuck' ? Math.sin(this.t * 30) * .16 * Math.exp(-this.t * .5) : 0, arm = p.hand[this.picks];
        arm.at.copy(this.claw); arm.at.x += shake; arm.hz = 9; arm.damping = .9; arm.grip = .75; arm.elbow.set(arm === l ? .8 : -.8, .7, -.2);
        p.yaw = clamp((this.claw.x - hog.at.x) * .06, -.4, .4); p.bend = .85; p.look = _look.copy(this.claw); p.nod = this.act === 'stuck' ? -.35 : 0; p.jaw = this.act === 'stuck' ? .8 : .15; p.sway = shake; p.haste = 1.5; break;
      }
      case 'pluck': { const arm = p.hand[this.picks]; arm.at.set(this.claw.x, this.claw.y + 3.4, this.claw.z - 2.2); arm.hz = 7; arm.grip = 0; p.bend = .45; p.nod = -.2; p.jaw = .7; p.haste = 2; break; }
      case 'ouch': { const w2 = Math.exp(-this.t * 1.4), a = Math.sin(this.t * 26) * w2, arm = p.hand[this.picks]; arm.at.set(hog.at.x + (arm === l ? 2.6 : -2.6), p.hips.y + 6.2 + a * .7, hog.at.z + 3.4); arm.hz = 8; arm.grip = 0; p.bend = -.1; p.nod = -.5 * w2; p.tilt = a * .3; p.look = null; p.jaw = 1; p.haste = 2; break; }
      case 'roar': { const e = ease(this.t / .35) * (1 - ease((this.t - 1.4) / .5)), a = Math.sin(this.t * 34) * .05 * e; r.at.lerp(_v.set(p.hips.x - 5.4, p.hips.y + 6.4 + a, p.hips.z + 1), e); l.at.lerp(_v.set(p.hips.x + 5.4, p.hips.y + 6.4 - a, p.hips.z + 1), e); r.hz = l.hz = 5; p.bend = lerp(.3, -.3, e); p.nod = -.35 * e + a; p.jaw = 1.1 * e; p.stretch = 1 + .1 * e; p.haste = 1.6; break; }
      case 'show': {
        // His back to all of us, a thumb over each shoulder: read that. And he looks round to see that it is read.
        const e = ease(this.t / .42) * (1 - ease((this.t - SHOW + .3) / .3)), jab = Math.max(0, Math.sin((this.t - .5) * 9.5)) * (this.t > .5 && this.t < 1.35 ? 1 : 0);
        p.yaw = lerp(.6, 2.72, e); p.twist = .5 * e; p.bend = lerp(.3, -.02, e); p.stretch = 1 + .05 * e + .03 * jab; p.nod = -.12 * e - .1 * jab; p.jaw = .15 + .35 * jab; p.haste = 2.1; p.hips.y += .5 * e; p.tilt = .1 * e;
        r.at.lerp(_v.set(p.hips.x + 1.75, p.hips.y + 5.35 - .55 * jab, p.hips.z + 1.5), e); l.at.lerp(_v.set(p.hips.x - 1.75, p.hips.y + 5.35 - .55 * jab, p.hips.z + 1.5), e); r.hz = l.hz = 6; r.damping = l.damping = .75;
        r.elbow.set(lerp(-.7, -1.2, e), lerp(-.35, .9, e), lerp(.6, .3, e)); l.elbow.set(lerp(.7, 1.2, e), lerp(-.6, .9, e), lerp(-.5, .3, e)); break;
      }
      case 'laugh': { const h = Math.sin(this.t * 19); p.bend = .08 + h * .05; p.nod = -.3 + h * .07; p.jaw = .6 + h * .4; p.stretch = 1 + h * .035; p.haste = 2; break; }
      case 'charge': { p.yaw = .75; p.bend = .62; p.jaw = .6 + .2 * Math.sin(T * 23); p.nod = -.2; p.look = _look.set(hog.at.x + 14, 1, 0); p.haste = 1.4; break; }
      case 'hurt': { const w2 = Math.exp(-this.t * 1.5), a = Math.sin(this.t * 21) * w2; p.bend = .3 - 1.1 * w2; p.nod = -.6 * w2; p.sway = a * .3; p.jaw = 1; p.look = null; l.at.y += 4 * w2; r.at.y += 4.6 * w2; l.hz = r.hz = 7; p.haste = 2.2; break; }
      case 'thump': {
        // Both fists on the engine, for what they have just let happen.
        const e = ease(this.t / .16) * (1 - ease((this.t - 1.05) / .3)), beat = Math.abs(Math.cos(this.t * 7.2)), y = lerp(1.9, 6.6, beat * beat);
        r.at.lerp(_v.set(p.hips.x + .9, p.hips.y + y, p.hips.z + 1.9), e); l.at.lerp(_v.set(p.hips.x + 3.2, p.hips.y + y, p.hips.z + 1.2), e); r.hz = l.hz = 8; r.damping = l.damping = .85;
        p.bend = lerp(.3, lerp(.72, .05, beat), e); p.nod = -.15 * beat * e; p.jaw = .9 * e; p.stretch = 1 + .06 * (beat - .5) * e; p.haste = 2; p.look = null; break;
      }
      case 'peek': {
        // Over the side of it, one way and then the other: where has he got to?
        const e = ease(this.t / .45), look = Math.sin(this.t * 2.6 - .5), side = clamp(look * 1.6, -1, 1);
        p.yaw = .1 + side * .22 * e; p.bend = lerp(.3, 1.12, e); p.sway = -side * .3 * e; p.tilt = side * .42 * e; p.nod = .28 * e; p.jaw = .18 + .1 * Math.sin(this.t * 5); p.haste = 1.3; p.hips.z += .9 * e;
        r.at.lerp(_v.set(p.hips.x - 3.1, p.hips.y - .1, p.hips.z + 2.7), e); l.at.lerp(_v.set(p.hips.x + 3.1, p.hips.y - .1, p.hips.z + 2.7), e); r.hz = l.hz = 4.5; r.grip = l.grip = .45; break;
      }
      case 'cruise': this.conduct(scene); break;
      default: break;
    }
  }

  /** The boss of it: his hands tell his two what to do (and him what is coming). */
  private conduct(scene: Scene): void {
    const p = this.koala.pose, l = p.hand.l, r = p.hand.r, H = p.hips, T = scene.time;
    // The engine shakes him; now and then he looks where they are going.
    p.nod = .05 * Math.sin(T * 5.2) * clamp(scene.speed / 22, 0, 1); p.sway = .03 * Math.sin(T * 1.7);
    if (this.lead === 'string') {
      const c = scene.chain, up = (y: number): number => H.y + lerp(1.2, 7.4, clamp((y - 1.3) / 3.2, 0, 1));
      const a = c.level + c.tilt, b = c.level - c.tilt, low = clamp((2.6 - c.level) / 1, 0, 1);
      l.at.set(H.x + 4.5, up(a) + .1 * Math.sin(T * 9), H.z + 2.6); r.at.set(H.x - 4.5, up(b) + .1 * Math.sin(T * 9 + 1), H.z + 2.6);
      l.hz = r.hz = 5; l.damping = r.damping = .8; l.grip = r.grip = 0; l.wrist = r.wrist = -.6;
      p.bend = .12 + .42 * low; p.sway += clamp(c.tilt * -.1, -.2, .2); p.tilt = clamp(c.tilt * -.14, -.25, .25); p.jaw = .25 + .2 * low; p.haste = 1.5;
    } else if (this.lead === 'clap') {
      // Over his head, where nobody can miss it: together as the rope comes to the floor.
      const apart = Math.abs(Math.sin((this.count ?? scene.rope) / 2)), y = H.y + lerp(8.9, 7.2, apart);
      l.at.set(H.x + .3 + 3.9 * apart, y, H.z + 1.5); r.at.set(H.x - .3 - 3.9 * apart, y, H.z + 1.5); l.hz = r.hz = 11; l.damping = r.damping = .95; l.grip = r.grip = 0;
      l.elbow.set(1, .05, .35); r.elbow.set(-1, .05, .35);
      p.bend = .02 + .1 * (1 - apart); p.nod = .2 * (1 - apart); p.jaw = .2 + .5 * (1 - apart); p.stretch = 1 + .07 * (apart - .5); p.haste = 2.2;
    }
    for (const [hand, call, s] of [[l, this.calls.l, 1], [r, this.calls.r, -1]] as const) {
      const t = call.t - call.windup, out = 1 - ease((t - .42) / .3);
      if (out <= 0) continue;
      const e = ease(call.t / Math.max(.12, call.windup * .8)) * out;
      if (t < 0) hand.at.lerp(_v.set(H.x + s * 3.3, H.y + 8.6, H.z + 1.4), e); // up...
      else hand.at.lerp(_v.set(H.x + s * 6.1, H.y + lerp(3.1, 6.7, call.high), H.z + 2.4), e); // ...and at him: go!
      hand.hz = t < 0 ? 5 : 9; hand.damping = .8; hand.grip = t < 0 ? 1 : .35; hand.elbow.set(s * .9, -.4, -.1);
      p.yaw += s * .3 * e; p.sway -= s * (t < 0 ? -.06 : .14) * e; p.bend += (t < 0 ? -.12 : .1) * e; p.jaw = Math.max(p.jaw, t < 0 ? .15 : .75 * e); p.haste = 1.9;
      if (t < .2) p.look = _look.set(s * 16, 3, 0);
    }
  }

  /** Facing the slab with the chain in his fists: sat on the Hog's tail ahead of it, or skiing on his heels behind it. */
  private standing(scene: Scene, dt: number): void {
    const { koala: k, hog } = this, p = k.pose, T = scene.time, ski = this.mode === 'ski', s = ski ? -1 : 1;
    const near = p.hand[this.near], far = p.hand[this.near === 'l' ? 'r' : 'l'], fast = clamp(scene.speed / 22, 0, 1.3);
    this.slide += ((this.act === 'bonk' || this.act === 'slump' || this.act === 'stomped' ? 1 : 0) - this.slide) * (1 - Math.exp(-dt * 9));
    if (ski) {
      p.hips.set(this.self.at.x, this.self.at.y + Math.sin(T * 15) * .05 * fast, this.self.at.z);
      p.foot.l.set(p.hips.x + 2.3, S.road + .55, p.hips.z - 1.25); p.foot.r.set(p.hips.x + 1.9, S.road + .55, p.hips.z + 1.25); p.toe = -.5;
      p.pitch = -.38; p.bend = .34;
    } else {
      // (struck, he comes down off the tail: on his knees in the road behind the Hog, and his chin on the concrete)
      hog.point([-4.6 - 3.4 * this.slide, hog.plan.belly + 2.3 - 3.25 * this.slide, 0], p.hips); p.hips.z -= 1.2 * this.slide;
      p.foot.r.set(p.hips.x - 2.4 + this.slide * 1.6, Math.max(S.road + .5, p.hips.y - 3.5), p.hips.z - 1.4); p.foot.l.set(p.hips.x - 2.2 + this.slide * 1.8, Math.max(S.road + .5, p.hips.y - 3.6), p.hips.z + 1.4);
      p.bend = .22;
    }
    const X = (d: number): number => p.hips.x - s * d, H = p.hips.y, lean = p.bend, q = this.t / this.span;
    p.yaw = -s * 1.28; p.look = _look.copy(scene.rider).setY(scene.rider.y + 1.2); p.tilt = Math.sin(T * .9) * .05;
    near.at.set(X(3.1), 2.5 + Math.sin(T * 2.3) * .12, .6); far.at.set(ski ? X(2.3) : X(-.6), ski ? 2.2 : H + 1.4, ski ? -.2 : -2.4);
    switch (this.act) {
      case 'cock': { const e = ease(q); near.at.set(X(lerp(3.1, .8, e)), lerp(2.5, H + 6, e), lerp(.6, 1.8, e)); near.hz = 5; p.bend = lean - .42 * e; p.twist = -s * .35 * e; p.jaw = .4 * e; break; }
      case 'snap': { near.at.set(X(3.7), 1, .5); near.hz = 8; near.damping = .8; p.bend = lean + .7; p.haste = 2; p.jaw = .8; break; }
      case 'heave': { const e = ease(q / .7); near.at.set(X(lerp(3.1, 2.4, e)), lerp(2.5, .3, e), .8); far.at.set(X(1.9), lerp(2.5, .3, e), .1); near.hz = far.hz = 5; p.bend = lean + .8 * e; p.stretch = 1 - .1 * e; p.nod = -.45 * e; break; }
      case 'hurl': { near.at.set(X(3.4), H + 5.4, .6); far.at.set(X(2.8), H + 5.2, 0); near.hz = far.hz = 7; near.damping = far.damping = .75; p.bend = lean - .4; p.stretch = 1.1; p.haste = 1.9; p.jaw = 1; break; }
      case 'swing': {
        // The arm goes round with the weight on the chain, a little ahead of it.
        // (over his head, clear of his face)
        const a = Math.atan2(this.claw.y - (H + 8.1), this.claw.x - X(.7)) + .5;
        near.at.set(X(.7) + 1.1 * Math.cos(a), H + 8.1 + .8 * Math.sin(a), 1.5); near.elbow.set(near === p.hand.l ? 1 : -1, .1, -.2); near.hz = 9; near.damping = .9; far.at.set(X(-1.6), H + 3, -3); p.bend = lean - .22 - .08 * Math.sin(a); p.sway = -s * .1 * Math.cos(a); p.jaw = .4; p.haste = 1.6; p.look = this.claw; break;
      }
      case 'cast': { near.at.set(X(4.6), clamp(this.claw.y + 1.6, 1.4, H + 7), .5); near.hz = 8; near.damping = .85; p.bend = lean + .55; p.twist = s * .3; p.haste = 2; p.jaw = .8; break; }
      case 'tow': { near.at.set(X(3.6 + .5 * Math.sin(T * 8)), 3.2 + .12 * Math.sin(T * 11), .5); far.at.set(X(2.6), 3.4, -.2); near.hz = far.hz = 7; p.bend = lean + .1; p.jaw = .25; p.look = this.claw; break; }
      case 'tug': { const a = Math.sin(this.t * 13), y = Math.max(0, a); near.at.set(X(2.6 - 1.3 * y), 3.1 + .9 * y, .5); far.at.set(X(1.8 - 1.3 * y), 3.3 + .9 * y, -.1); near.hz = far.hz = 9; p.bend = lean + .3 - .55 * y; p.stretch = 1 + .07 * y; p.nod = -.2 * y; p.jaw = .4 + .4 * y; p.haste = 2.4; p.look = this.claw; break; }
      case 'bonk': { near.at.set(X(4.2), H + 1.5, 2.6); far.at.set(X(4), H + 1.8, -3); near.hz = far.hz = 7; near.grip = far.grip = 0; p.pitch = .3; p.bend = 1.9; p.nod = -1; p.look = null; p.jaw = 1; p.haste = 3.2; p.stretch = .9; break; }
      case 'slump': { near.at.set(X(2.4), -1.4, 2.6); far.at.set(X(2.6), -1.4, -3.4); near.hz = far.hz = 2.4; near.grip = far.grip = .2; p.yaw = -s * 1.36; p.pitch = .3; p.bend = 1.75 + Math.sin(T * 2.4) * .022; p.nod = -1.5 + .75 * this.droop + Math.sin(T * 2.4 + 1) * .035; p.tilt = Math.sin(T * 1.7) * .1; p.look = null; p.jaw = .5; break; }
      case 'stomped': { const e = Math.exp(-this.t * 5); near.at.set(X(2 + 2 * e), -1 + 5 * e, 2.6 + e); far.at.set(X(2 + 2 * e), -1 + 5 * e, -3.4 - e); near.hz = far.hz = 7; near.grip = far.grip = 0; p.yaw = -s * 1.36; p.pitch = .3; p.bend = 1.75 + .25 * e; p.nod = -1.4 + .7 * e; p.look = null; p.jaw = 1; p.haste = 3; p.stretch = 1 - .3 * e; break; }
      case 'hurt': { const w2 = Math.exp(-this.t * 1.9), a = Math.sin(this.t * 22) * w2; near.at.set(X(2.4 - w2), 2.5 + 5 * w2, .7 + w2); far.at.set(X(1.5 - w2), 2.2 + 5 * w2, -1.4); near.hz = far.hz = 7; p.bend = lean - .8 * w2; p.nod = -.6 * w2; p.tilt = a * .4; p.sway = a * .3; p.jaw = 1; p.haste = 2.4; break; }
      case 'haul': { const a = this.t * 4.2, h = .5 + .5 * Math.sin(a), g = .5 + .5 * Math.sin(a + Math.PI); near.at.set(X(lerp(2.2, 4.6, h)), lerp(4.1, 4.5, h), .6); far.at.set(X(lerp(2.2, 4.6, g)), lerp(4.1, 4.5, g), -.2); near.hz = far.hz = 7; p.bend = lean + .12 * Math.sin(a * 2); p.sway = .12 * Math.sin(a); p.jaw = .35; p.nod = -.1; break; }
      case 'grab': { const e = ease(this.t / .25); near.at.set(X(lerp(2.5, 6.4, e)), lerp(6.5, .6, e), .9); far.at.set(X(lerp(2.5, 6, e)), lerp(6.5, .6, e), -1); near.hz = far.hz = 9; near.grip = far.grip = 0; p.bend = lean + .9 * e; p.jaw = 1; p.haste = 2.4; break; }
      case 'laugh': { const h = Math.sin(this.t * 19); p.bend = lean - .2 + h * .05; p.nod = -.3 + h * .07; p.jaw = .6 + h * .4; p.stretch = 1 + h * .035; p.haste = 2; break; }
      case 'roar': { const e = ease(this.t / .3) * (1 - ease((this.t - 1.4) / .5)), a = Math.sin(this.t * 34) * .05 * e; near.at.set(X(1 + 1.6 * e), H + 5 + a, 2 + 2 * e); far.at.set(X(1 + 1.6 * e), H + 5 - a, -2 - 2 * e); near.hz = far.hz = 5; p.bend = lean - .5 * e; p.nod = -.3 * e + a; p.jaw = 1.1 * e; p.stretch = 1 + .1 * e; p.haste = 1.6; break; }
      default: break;
    }
  }

  private air(scene: Scene): void {
    const k = this.koala, p = k.pose, o = this.self, T = scene.time, b = k.build;
    p.hips.copy(o.at); p.yaw = o.yaw; p.pitch = o.pitch; p.roll = o.roll; p.haste = 4; p.look = null; p.jaw = 1; p.bend = this.tethered ? -.1 : Math.sin(T * 7) * .25; p.nod = this.tethered ? -.5 : 0;
    _q.setFromEuler(_e.set(o.pitch, o.yaw, -o.roll, 'YXZ'));
    const reach = b.arm[0] + b.arm[1], stride = b.leg[0] + b.leg[1];
    for (const h of ['l', 'r'] as const) {
      const side = h === 'l' ? 1 : -1, a = T * 11 + side * 1.4, hand = p.hand[h];
      if (this.tethered) hand.at.copy(this.tether); else hand.at.set(side * reach * .75, b.waist + b.chest + reach * (.35 + .35 * Math.sin(a)), reach * .45 * Math.cos(a)).applyQuaternion(_q).add(o.at);
      hand.hz = 11; hand.damping = .9; hand.grip = this.tethered ? 1 : 0;
      p.foot[h].set(side * stride * (.3 + .1 * Math.sin(a)), -stride * (.75 + .12 * Math.cos(a)), stride * .3 * Math.sin(a)).applyQuaternion(_q).add(o.at);
    }
  }
}

const _look = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
