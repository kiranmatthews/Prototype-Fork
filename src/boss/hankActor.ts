import * as THREE from 'three';
import { backOut, clamp, Dice, lerp, smooth } from './gorgonKit';
import { AIMED, FEET, REAP, reaping, THROWN, whirling, type Act, type HankFight, type Note, type Side } from './hankFight';
import { HankFace } from './hankFace';
import { Frame, HankBody, HANDS, placeOf, sideOf, SpringTurn, turned, v3, Want, type From, type Hand, type Held } from './hankPoses';
import { cap, hat, plank, reel, scythe, tyre } from './hankProps';
import { HankRig, type LitRig, type Stuffing } from './hankRig';
import type { Part, Stage } from './hankStage';
import type { SkinRig } from './skinRig';
import { Spring, Spring3 } from './utuKoala';

// HANK, ACTED. The rules say what he is about, for how long, and where his belt is; this says what that looks like. He is a coat on two
// sticks and vain with it: so he poses, and then something heavy that he has hold of goes off and takes him along.
//
// Every act is a few places for a few parts of him, and hankPoses gets him there. No act knows what came before it. What he holds is
// put where it ought to be first, and his hands go to it: so nothing is ever held in the air beside a hand.
//
// The one thing here that is a matter of life and death is that he stops. A little over half a second before he comes, or lets go, his
// head stops, and his blade stops, and not a hair of him moves: until then all of him has been moving all of the time, so that it can
// be seen. Nothing else about him may ever stop dead.

const PI = Math.PI, TURN = PI * 2;
/** Up between a and b, there until c, and gone by d. */
const pulse = (t: number, a: number, b: number, c: number, d: number): number => smooth((t - a) / Math.max(1e-4, b - a)) * (1 - smooth((t - c) / Math.max(1e-4, d - c)));
/** What an angle is nearest to `to`, going round no more than it must. */
const nearest = (angle: number, to: number): number => angle + TURN * Math.round((to - angle) / TURN);
/** How often he is seen to go round as he is wound up. (The wire goes round him six times. That many of him could not be told from none.) */
const SPUN = 2.25;
/** How high the ears of the wheat are that his plank goes over (m), and how far out he keeps, to be over them; how high he is on it, on two feet, on one, and sat on it; and how much clear of them it is by then, for him to be seen. */
const EARS = .92, OUT = 8.2, STOOD = 1.04, KNEELT = .98, SAT = .27, OVER = .5;
/** At which handful each part of him goes, and what is left in it. */
const STRAW: readonly (readonly [part: Stuffing, at: number, left: number])[] = [['leg_l', 1, 0], ['leg_r', 2, 0], ['head', 3, .42], ['arm_l', 4, 0], ['arm_r', 5, 0], ['belly', 7, 0], ['chest', 8, 0], ['head', 9, .12]];
const PARTS: readonly Stuffing[] = [...new Set(STRAW.map(([part]) => part))];
/** How much there is in a part of him by so many handfuls. */
const strawIn = (part: Stuffing, lost: number): number => { let is = 1; for (const [one, at, left] of STRAW) if (one === part && lost >= at) is = left; return is; };
/** At which handful his hat goes: the green one comes down over his head, and there is no room for both. */
const HATLESS = 6;
/** Where the scythe hangs when he has no use for it: across his back, with the blade over his hat. From the middle of his shoulders: its upper grip, and which way it goes from there. */
const SLUNG = { at: v3(-.35, -.98, -.31), shaft: v3(.36, .93, .02), blade: v3(-.93, .36, 0) };
/** ...and wider of it, when it is his back that is to the lens and his face as well. */
const ASIDE = { at: v3(-.16, -1.02, -.31), shaft: v3(.56, .83, .02), blade: v3(-.83, .56, 0) };
const X = v3(1), Y = v3(0, 1), Z = v3(0, 0, 1), _a = v3(), _b = v3(), _c = v3(), _d = v3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _f = new Frame(), _g = new Frame();

/** Something that is nobody's any more: it falls, and the wind has it. */
class Loose {
  on = false; t = 0; readonly p = v3(); readonly v = v3(); readonly q = new THREE.Quaternion(); readonly w = v3();
  /** How soon the air carries it off (1/s), how heavy it is (m/s²), and how it flutters. */
  constructor(readonly thing: SkinRig, private readonly air: number, private readonly heavy: number, private readonly leaf: number) {}
  go(x: number, y: number, z: number, wx: number, wy: number, wz: number): void { this.on = true; this.t = 0; this.v.set(x, y, z); this.w.set(wx, wy, wz); }
  step(dt: number, pace: number): void {
    this.t += dt; const k = Math.min(1, this.air * dt), v = this.v; v.x -= v.x * k; v.y -= v.y * k * .6 + this.heavy * dt; v.z += (pace - v.z) * k; if (this.leaf) { v.x += Math.sin(this.t * 7) * this.leaf * dt; v.y += Math.max(0, Math.sin(this.t * 9)) * this.leaf * dt; }
    this.p.addScaledVector(v, dt); const a = this.w.length() * dt; if (a > 1e-6) this.q.premultiply(_q.setFromAxisAngle(_d.copy(this.w).normalize(), a)); this.thing.root.position.copy(this.p); this.thing.root.quaternion.copy(this.q);
    if (this.p.y < -1.5 || this.p.z > 24 || this.t > 5) { this.on = false; this.thing.root.visible = false; }
  }
}

export class HankActor implements Part {
  readonly rig = new HankRig();
  /** What is his. The scythe, the plank and the tyre stand on the carriage; the hat, the cap and the reel hang on him. */
  readonly hat = hat(); readonly scythe = scythe(); readonly plank = plank(); readonly tyre = tyre(); readonly reel = reel(); readonly cap = cap();
  readonly body = new HankBody(this.rig);
  private readonly face = new HankFace(this.rig); private readonly want = new Want(); private readonly dice = new Dice(0x5c3);
  private readonly things: readonly LitRig[] = [this.hat, this.scythe, this.plank, this.tyre, this.reel, this.cap];
  /** How much of a storm there is behind him (0..1). */
  private gloom = 0;
  private time = 0; private fight!: HankFight; private side: Side = 1; private t = 0; private act: Act = 'ride';
  /** How much of each part of him is still there. */
  private readonly full = new Map<Stuffing, number>(); private emptied: Hand | 'none' = 'none'; private pour = 0;
  private readonly eye = v3(); private yaw0 = 0; private woundAt = 0; private folds = 1;
  // The scythe, as it is held: from his belt.
  private readonly grip = new Spring3(); private readonly blade = new SpringTurn(); private readonly held: Held = { a: v3(), b: v3(), axis: v3(0, 1, 0) }; /** The lower of its two grips, from the upper. */ private readonly lower = v3(); private readonly toss = new Loose(this.scythe, .5, 13, 0); private whirled = 0;
  private readonly hatFly = new Loose(this.hat, 1.2, 7, 26); private readonly hatUp = new Spring(); private readonly hatTip = new Spring(); private readonly hatRoll = new Spring(); private readonly capFly = new Loose(this.cap, .3, 20, 0); private readonly capUp = new Spring(); private capped = false;
  /** How far ahead he rides, as the rules have it: his plank waits for him there. */
  private rideZ = -7; private deckZ = -7;
  private readonly deck = new Frame(); private readonly deckY = new Spring(-1.4); private readonly deckYaw = new Spring(); private readonly deckRoll = new Spring(); private readonly deckPitch = new Spring(); private deckX = 6;
  private readonly tyreAt = new Spring3(); private readonly tyreTilt = new Spring(); private readonly tyreDrop = new Loose(this.tyre, .12, 17, 0); private seated = false; private tyreYaw = 0; private readonly rung = v3(); private spun = 0; private readonly star: THREE.Mesh; private glint = 9;
  private knot: THREE.Object3D | null | undefined; private gesture = 0; private gestureT = 0; private rest = 2;
  /** What the tyre hangs by is only wound round and hooked: it slips when that is kicked. How often it has, and how long ago (s); how high he was before it, and whether it has been this time. */
  readonly rope = { slips: 0, t: 9 }; private hungAt = 0; private slipped = false;
  /** Blown up by himself: how much of a chest that makes. */
  private puff = 0;
  private readonly throwFrom = v3(); private perched = 99; private sighed = 99; private readonly spread = new Spring(); private alarm = 0; private wasFree = false;

  constructor(readonly stage: Stage) {
    const { carriage } = stage; this.lower.copy(placeOf(this.scythe.socketNode('grip_b'), this.scythe.root, _f).p); carriage.add(this.rig.root, this.scythe.root, this.plank.root, this.tyre.root);
    this.rig.socketNode('crown').add(this.hat.root, this.cap.root); this.rig.socketNode('reel').add(this.reel.root);
    // (the light that runs along the edge of the scythe as he stops)
    const g = new THREE.BufferGeometry(), at: number[] = []; for (let i = 0; i < 8; i++) { const p = (k: number): number[] => { const a = k * PI / 4, r = k % 2 ? .07 : k % 4 ? .62 : 1; return [Math.sin(a) * r, Math.cos(a) * r, 0]; }; at.push(0, 0, 0, ...p(i + 1), ...p(i)); } g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    this.star = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xfffbe6, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); this.star.name = 'Glint'; this.star.frustumCulled = false; this.star.renderOrder = 7; this.star.userData.noShadow = true; this.star.visible = false; carriage.add(this.star);
  }

  // -------------------------------------------------------------------- lifecycle --

  reset(fight: HankFight): void {
    const f = this.fight = fight; this.light(f.stop >= 2 ? 1 : 0); this.time = f.stop * 7; this.dice.reset(0x5c3 + f.stop * 77); this.side = f.side; this.act = f.act; this.t = 0; this.glint = 9; this.alarm = 0; this.rest = 1.6; this.gesture = 0; this.emptied = 'none'; this.pour = 0; this.perched = this.sighed = 99; this.whirled = 0; this.spun = 0; this.wasFree = this.among = this.fresh = false; this.gust = 9;
    for (const l of [this.toss, this.hatFly, this.capFly, this.tyreDrop]) l.on = false; for (const s of [this.hatUp, this.hatTip, this.hatRoll, this.capUp, this.deckRoll, this.tyreTilt, this.spread]) s.set(0);
    this.rig.socketNode('crown').add(this.hat.root, this.cap.root); this.hat.root.visible = f.lost < HATLESS; this.cap.root.visible = this.capped = false; this.tyre.root.visible = false; this.star.visible = false; this.scythe.root.visible = !f.cut; this.reel.root.visible = !f.cut;
    for (const part of PARTS) this.full.set(part, strawIn(part, f.lost)); this.puff = 0; this.rope.slips = 0; this.rope.t = 9; this.slipped = false; if (!f.cut) this.rideZ = f.hank.z;
    this.deckX = f.hank.x; this.deckZ = this.rideZ; this.deckYaw.set(0); this.deckY.set(f.cut ? -1.6 : this.ears(this.wide(f.hank.x))); this.deckPitch.set(.1); this.seated = false; this.spread.set(f.cut ? 1 : 0);
    this.rig.cut(); this.rig.toRest(); this.body.cut(); this.face.cut(); for (const thing of this.things) thing.cut();
    // (the curtain goes up before the first step, and it is to go up on what comes first)
    if (f.stop === 0 && !f.met) this.act = 'post';
    this.begin(true); for (let i = 0; i < 4; i++) { this.body.cut(); this.pose(0, []); } for (let i = 0; i < 45; i++) this.pose(1 / 60, []);
    this.t = 0; this.time = f.stop * 7; this.keep();
  }

  step(dt: number, fight: HankFight, notes: readonly Note[]): void {
    this.fight = fight; this.rig.recall(); if (fight.clock > 0 || fight.stop || !fight.rider.alive) { if (fight.act !== this.act || fight.actT < this.t) { this.act = fight.act; this.side = fight.side; this.t = fight.actT; this.begin(false); } this.t = fight.actT; }
    this.pose(dt, notes); this.keep(); const storm = fight.stop >= 2 ? 1 : 0; if (this.gloom !== storm) this.light(clamp(storm, this.gloom - dt / 3, this.gloom + dt / 3));
  }
  private light(gloom: number): void { this.gloom = this.rig.gloom = gloom; for (const thing of this.things) thing.gloom = gloom; }
  private keep(): void { this.rig.keep(); for (const thing of this.things) thing.keep(); }

  present(alpha: number): void {
    this.rig.present(alpha); for (const thing of this.things) thing.present(alpha);
    // (it lies on the blade as that is drawn, and is turned to the lens)
    const k = this.glint, on = k < .5; this.star.visible = on; if (on) { placeOf(this.scythe.socketNode('tip'), this.stage.carriage, _f); placeOf(this.scythe.socketNode('heel'), this.stage.carriage, _g); this.star.position.copy(_g.p).lerp(_f.p, .3 + k * 1.1); this.star.position.z += .12; this.star.scale.setScalar(2.2 * smooth(k / .07) * (1 - smooth((k - .1) / .4)) + .01); this.star.rotation.z = k * 2.2; }
  }
  dispose(): void { this.rig.dispose(); for (const thing of this.things) thing.dispose(); this.star.geometry.dispose(); (this.star.material as THREE.Material).dispose(); this.star.removeFromParent(); }

  // ------------------------------------------------------------ how to say it --

  /** A hand, minded: so many metres from the middle of his shoulders (or wherever), so quick. */
  private hand(h: Hand, x: number, y: number, z: number, hz = 4, damping = .6, from: From = 'chest'): Want['hand']['l'] { const a = this.want.hand[h]; a.at.set(x, y, z); a.from = from; a.hz = hz; a.damping = damping; a.slack = this.gone(h, true) ? .2 : 0; return a; }
  /** Both of them, the same on either side. */
  private hands(x: number, y: number, z: number, hz = 4, damping = .6, bend: readonly [number, number, number] = [.6, -.4, -1], fist = .4): void { for (const h of HANDS) { const s = sideOf(h), a = this.hand(h, s * x, y, z, hz, damping); a.bend.set(s * bend[0], bend[1], bend[2]); a.fist = fist; } }
  private foot(h: Hand, x: number, y: number, z: number, hz = 3, damping = .45, from: From = 'belt'): Want['foot']['l'] { const a = this.want.foot[h]; a.at.set(x, y, z); a.from = from; a.hz = hz; a.damping = damping; a.slack = this.gone(h, false) ? .7 : 0; return a; }
  private feet(x: number, y: number, z: number, hz = 3, damping = .45): void { for (const h of HANDS) this.foot(h, sideOf(h) * x, y, z, hz, damping); }
  /** Whether an arm or a leg of his is an empty one. */
  private gone(h: Hand, arm: boolean): boolean { return this.fight.lost >= (arm ? h === 'l' ? 4 : 5 : h === 'l' ? 1 : 2); }
  /** The scythe in his hands (or in the right one of them), its upper grip there, its shaft that way and its blade that. */
  private wield(x: number, y: number, z: number, shaft: readonly [number, number, number], blade: readonly [number, number, number], from: From = 'chest', hz = 4, damping = .6, both = true): void {
    const c = this.want.scythe; c.on = 'hands'; c.at.set(x, y, z); c.shaft.set(...shaft); c.blade.set(...blade); c.from = from; c.hz = hz; c.damping = damping; this.want.hand.r.hold = 1; this.want.hand.r.bend.set(-.7, -.7, -.5); if (both) { this.want.hand.l.hold = 2; this.want.hand.l.bend.set(.7, -.7, -.5); }
  }
  /** Where the rider is, or his boots; and drawn a little to the lens, so that a face that is turned to him can be seen. */
  private him(up = 1.6, toLens = 3): THREE.Vector3 { return this.eye.set(this.stage.rider.x, this.stage.rider.y + up, toLens); }
  /** The player, who is a good way behind the rider: so far toward him from the one to the other. It is he who has to be able to see it. */
  private you(k: number): THREE.Vector3 { const r = this.stage.rider; return this.eye.set(lerp(r.x, r.x * .2, k), lerp(r.y + 1.5, Math.max(this.body.head.p.y, 5), k), lerp(0, 15, k)); }

  // ------------------------------------------------------------------ the acting --

  /** An act begins. */
  private begin(first: boolean): void {
    const f = this.fight, b = this.body, { act } = this; b.righted(); this.yaw0 = b.yaw.x; this.gestureT = this.went = this.aloft = 0;
    // (sat in something, or in among the rider's lines, he was not where the rules have him: he goes there from where he is)
    if (!first && (this.seated && act !== 'tyre' && act !== 'boing' || this.among && act !== 'cut')) { b.jolt(b.belt.p.x - f.hank.x, b.belt.p.y - f.hank.y, b.belt.p.z - f.hank.z); this.seated = this.among = false; }
    if (act === 'ride') { this.gesture = 0; this.rest = first ? 1.2 : .9; }
    if (act === 'wound') this.woundAt = b.yaw.x; if (act === 'whirl') this.whirled = Math.max(.6, f.actOf);
    if (act === 'kite') this.wasFree = !f.laps && this.spread.x < .5;
    if (act === 'tyre' && (!this.tyre.root.visible || this.tyreDrop.on)) { this.tyre.root.visible = this.tyreDrop.on = this.hung = false; this.coming = this.fresh = true; this.seated = false; this.tyreTilt.set(0); this.tyreYaw = -this.side * SAT_ROUND; this.rope.slips = 0; }
    if (act === 'boing') { this.hungAt = f.hank.y; this.slipped = false; }
    if (act === 'capped') { this.capped = true; this.capFly.on = false; this.rig.socketNode('crown').add(this.cap.root); this.cap.root.visible = true; this.cap.root.quaternion.identity(); this.cap.cut(); this.capUp.set(1.1); this.capUp.v = -9; b.knock(-7, 4); b.shove(0, -6, 0); }
    if (act === 'thrown') this.throwFrom.copy(b.belt.p).setZ(b.belt.p.z + this.stage.z);
    if (act === 'pole') b.knock(-9, 7); if (act === 'free') b.knock(4, -3);
  }

  private pose(dt: number, notes: readonly Note[]): void {
    const f = this.fight, h = f.hank, w = this.want, b = this.body, n = this.time += dt, pace = this.stage.pace, face = this.face.want; w.rest(); face.set(.2, 0, .28);
    w.belt.set(h.x, h.y, h.z); w.lean = h.lean; this.perched += dt; this.sighed += dt; this.glint += dt; this.pour = Math.max(0, this.pour - dt);
    w.wind.set(-b.speed.x * .5, 0, 3 + pace * .28); w.flap = 5 + pace * .25; w.look = this.him();
    // (never quite still)
    w.sway = .05 * Math.sin(n * 1.31); w.twist = .06 * Math.sin(n * .93 + 1); w.nod = .05 * Math.sin(n * 1.7); w.tilt = .06 * Math.sin(n * 1.13 + 2); w.long = 1 + .012 * Math.sin(n * 2.3); w.yaw = nearest(0, b.yaw.x); this.brim = this.low = 0;
    for (const note of notes) this.hear(note);
    switch (this.act) {
      case 'ride': this.ride(dt); break; case 'post': this.post(); break; case 'notice': this.notice(); break; case 'gloat': this.gloat(); break; case 'cheer': this.cheer(); break;
      case 'draw': this.draw(); break; case 'reap': this.reap(); break; case 'wind': this.wind(); break; case 'wound': this.wound(); break; case 'free': this.free(); break;
      case 'whirl': this.whirl(); break; case 'sling': this.sling(); break; case 'serve': this.bat(this.t - .3); break; case 'return': this.bat(this.t - .5); break; case 'swipe': this.swipe(); break; case 'capped': this.blind(this.t); break;
      case 'conduct': this.conduct(); break; case 'tyre': case 'boing': this.lounge(dt); break; case 'struck': this.struck(); break;
      case 'cut': this.sweep(); break; case 'kite': case 'lash': this.fly(); break; case 'thrown': this.thrown(); break; case 'pole': this.home(); break;
    }
    if (!w.still) face.jaw = Math.max(face.jaw, this.stage.mouth);
    // (he hangs by the one wire, and wherever his kite has got to that is the way it has him)
    if (!f.cut && h.y > 3.4 && !w.still && LEANS.has(this.act)) { this.kiteAt(_f.p); w.more += clamp(-Math.atan2(_f.p.x - b.belt.p.x, Math.max(.5, _f.p.y - b.belt.p.y)) - h.lean, -1, 1) * .22; }
    this.rope.t += dt; if (this.act !== 'struck') this.puff = 0;
    // What is empty of him is a flag; but a glove is still a glove, and does as it is told if it is told anything.
    for (const k of HANDS) { const a = w.hand[k], b = w.foot[k]; if (a.slack < 0) a.slack = this.gone(k, true) ? a.hold ? .5 : .85 : 0; if (b.slack < 0) b.slack = this.gone(k, false) ? .92 : 0; }
    b.trunk(dt, w); this.mow(dt, w); b.limbs(dt, w, w.scythe.on === 'hands' ? this.held : null);
    this.dress(dt); this.face.step(dt, w.look, b.head, f.lost, w.still); this.wear(dt); this.board(dt); this.swing(dt);
  }

  /** What has just been said that he has to do with. */
  private hear(n: Note): void {
    const b = this.body, f = this.fight, s = n.side;
    if (n.say === 'aimed' && this.act === 'draw') this.glint = 0;
    else if (n.say === 'tock' && this.act === 'struck') this.hit(n);
    else if (n.say === 'tock') this.lose(f.lost);
    else if (n.say === 'boing') { this.tyreAt.v.x += s * 7; this.tyreAt.v.y += 3; this.tyreTilt.v -= s * 5; b.shove(s * 2, 5, 0); b.knock(5, -3); }
    else if (n.say === 'over') { b.knock(6, -6, 0, s * 4); b.shove(0, -3, 0, -s * 3, 0, -s * 9); }
    else if (n.say === 'whump') { this.spread.v += 16; b.knock(5, -8); }
    else if (n.say === 'near' && this.act === 'wound') b.shove(s * 1.6, .5, 0);
    else if (n.say === 'twang') this.letFly();
    else if (n.say === 'perch') this.perched = 0; else if (n.say === 'sigh') this.sighed = 0;
    else if (n.say === 'ping') b.knock(-1.2, 0, 0, 1.2);
    else if (n.say === 'gust') { this.spread.v += 14; this.gust = 0; b.shove(0, 3, 0, -s * 2); b.knock(3, -4); }
    else if (n.say === 'bat') { b.shove(s * 1.5, 1, 1.5); b.knock(-1.5); }
  }

  /** A pair of boots. He is where they are, folded round them, before anybody has seen it coming; and then he is not. (He folds whichever way he happens to be facing.) */
  private hit(n: Note): void {
    const b = this.body, s = n.side, at = b.yaw.x, front = Math.sin(at) * s < 0 ? 1 : -1; this.folds = front; placeOf(this.rig.socketNode('belly'), this.stage.carriage, _f); _a.set(n.x + s * .3, n.y + .15, -.3).sub(_f.p); _a.z *= .5; _a.clampLength(0, .6); b.jolt(_a.x, _a.y, _a.z);
    b.yaw.x = lerp(at, nearest(-s * front * PI * .5, at), .55); b.yaw.v = 0; this.yaw0 = nearest(-s * front * PI * .5, at); b.fold(.34 * front); b.knock(-6, 7 * front); b.shove(s * 13, 2.5, -3, 0, -3 * front);
    for (const h of HANDS) { const k = sideOf(h); b.flick('arm', h, k * 2, 5, 18 * front); b.flick('leg', h, k * 1.5, 9, 16 * front); } this.lose(this.fight.lost);
    if (this.tyre.root.visible && !this.tyreDrop.on) { this.tyreDrop.p.copy(this.tyreAt.x); this.tyreDrop.q.copy(this.tyre.root.quaternion); this.tyreDrop.go(s * 3.5, 1.5, -1.5, .6, .4, -s * 2.4); this.seated = false; }
  }
  /** Another handful is out of him. */
  private lose(lost: number): void {
    this.pour = this.act === 'struck' ? .5 : 1; this.emptied = lost === 1 ? 'l' : lost === 2 ? 'r' : 'none';
    if (!this.hat.root.visible || this.hatFly.on) return;
    // (his hat goes up, and comes down on him again: until there is something else that comes down on him)
    if (lost < HATLESS) { this.hatUp.v = 21; this.hatTip.v += 7; this.hatRoll.v -= this.side * 9; }
    else {
      placeOf(this.hat.root, this.stage.carriage, _f); this.stage.carriage.add(this.hat.root); this.hatFly.p.copy(_f.p); this.hatFly.q.copy(_f.q); this.hat.root.position.copy(_f.p); this.hat.root.quaternion.copy(_f.q); this.hat.cut(); this.hatFly.go(-this.side * 2.5, 8.5, 3, 2, 9, this.side * 4);
    }
  }

  // ---- on the road ----

  /** So high are the ears, so far out; and over the road he is in the air. */
  private ears(x: number): number { return EARS + (this.fight.lost >= 2 ? OVER : 0) + 1.5 * (1 - smooth((Math.abs(x) - 1.5) / 5.4)); }
  /** Out over the wheat, whatever side of the road he is on. */
  private wide(x: number): number { const k = smooth((Math.abs(x) - .8) / 3.6); return Math.sign(x) * lerp(Math.abs(x), Math.max(Math.abs(x), OUT), k); }
  /** His belt, so high over his plank. */
  private stand(high: number): number {
    const h = this.fight.hank, w = this.want, low = 1 - smooth((h.y - 2.4) / 2.2), x = this.wide(h.x); w.shift.set((x - h.x) * low, (this.deckY.x + high - h.y) * low, 0); w.shiftHz = 4.5; w.shiftDamping = .6; return low;
  }
  private planted(h: Hand, x: number, z: number, flat = 1): void { this.deck.out(_a.set(x, .125, z)); const a = this.foot(h, _a.x, _a.y, _a.z, 9, .9, 'air'); a.fist = flat; }

  private ride(dt: number): void {
    const f = this.fight, w = this.want, b = this.body, n = this.time, { lost } = f, t = this.t, k = clamp(b.belt.p.x / 5, -1, 1), sits = lost >= 2, one = lost === 1, low = this.stand((sits ? SAT : one ? KNEELT : STOOD) + .05 * Math.sin(n * 5.2)), face = this.face.want, vx = clamp(b.speed.x, -9, 9), c = Math.cos(b.yaw.x - this.deckYaw.x), s = Math.sin(b.yaw.x - this.deckYaw.x);
    // Side on to his plank, his front to the road, and leant back on the wire the other way: all heel. (Without legs he sits on it, as on a bench.)
    w.yaw = nearest(-k * (sits ? .55 : .92), b.yaw.x); w.yawHz = 2.4; w.more = -k * (sits ? .12 : .3) * low - vx * .035; w.bend = sits ? -.1 : .3; w.pitch = sits ? -.22 : -.08; w.twist += k * .3; w.hz = 2.8; w.long += .02 * Math.sin(n * 5.2 + 1); w.look = this.him(1.6, 1); w.tilt += k * .14;
    if (sits) for (const h of HANDS) { const q = sideOf(h) * .2, l = b.yaw.x, a = this.foot(h, this.deck.p.x + .98 * Math.sin(l) + q * Math.cos(l), this.deck.p.y - .2 + .06 * Math.sin(n * 6 + q * 9), this.deck.p.z + .98 * Math.cos(l) - q * Math.sin(l), 6, .7, 'air'); a.bend.set(q, 1, .5); a.slack = .4; } else if (low > .3) { this.planted('l', clamp(.34 * c, -.18, .18), -.36 * s); this.planted('r', clamp(-.34 * c, -.18, .18), .36 * s); for (const h of HANDS) w.foot[h].bend.set(sideOf(h) * .5, 0, 1); }
    if (one) { w.sway += .12 * Math.sin(n * 3.1); w.more += .06 * Math.sin(n * 3.1 + 1); }
    face.set(.45, .1, .32, .1 + .06 * Math.sin(n * 2.1)); face.lift.r = .75; face.slant.r = .1;
    // The scythe over the one shoulder, and the other hand up on the wire.
    const swing = .1 * Math.sin(n * 1.9); this.wield(-.27, -.34, .36, [.1, .8, -.6 + swing * .3], [k >= 0 ? .75 : -.9, -.1, k >= 0 ? -.75 : -.45], 'chest', 3.4, .45, false);
    this.onWire('l');
    // Now and then he remembers who is watching.
    if (!this.capped) { if (!this.gesture) { if ((this.rest -= dt) < 0 && low > .95) { this.gesture = this.dice.pick(lost < 1 ? [1, 2, 3] : lost < 4 ? [1, 2, 3, 4] : [3, 4]); this.gestureT = 0; } } else { this.gestureT += dt; if (this.airs(this.gesture, this.gestureT)) { this.gesture = 0; this.rest = this.dice.range(1.1, 2.4); } } }
    else this.uncap(t);
  }
  /** Where the wire goes to: the knot of his kite, if it is there to be asked. */
  private kiteAt(out: THREE.Vector3): THREE.Vector3 {
    const { carriage } = this.stage, h = this.fight.hank; if (this.knot === undefined) this.knot = carriage.getObjectByName('hank kite')?.getObjectByName('socket:knot') ?? null;
    return this.knot ? out.copy(placeOf(this.knot, carriage, _g).p) : out.set(h.x - h.wire * Math.sin(h.lean), h.y + h.wire * Math.cos(h.lean), h.z);
  }
  /** A hand on the wire he hangs from, over his head. */
  private onWire(h: Hand): void {
    const { carriage } = this.stage; this.kiteAt(_f.p); placeOf(this.rig.socketNode('wire'), carriage, _g); const up = .82; _a.copy(_f.p).sub(_g.p).normalize().multiplyScalar(up).add(_g.p); _b.copy(Z).applyQuaternion(_g.q); _a.addScaledVector(_b, .26);
    const a = this.hand(h, _a.x, _a.y, _a.z, 7, .75, 'air'); a.bend.set(sideOf(h), -.2, .1); a.fist = 1;
  }
  /** His airs and graces. True when it is over. */
  private airs(which: number, t: number): boolean {
    const w = this.want, face = this.face.want, b = this.body, c = this.want.scythe;
    if (which === 1) { // His hat, tipped.
      const k = pulse(t, 0, .3, .85, 1.15), up = pulse(t, .28, .5, .7, .92); _a.set(.33, .3 + .16 * up, .16).applyQuaternion(b.head.q).add(b.head.p); const a = this.hand('l', _a.x, _a.y, _a.z, 6, .7, 'air'); a.bend.set(1, .1, .3); a.fist = .8; if (k < .5) this.onWire('l'); w.nod += .3 * up; w.bend += .12 * up; this.hatUp.x = Math.max(this.hatUp.x, .2 * up); this.hatTip.x += (.35 * up - this.hatTip.x) * .3; face.lift.l = face.lift.r = .9; face.shut.l = .3 + .6 * up; face.jaw = .3 * up; return t > 1.2;
    }
    if (which === 2) { // An edge, put on it: across his knees, and the blade stood up beside him.
      const k = pulse(t, .1, .35, 1.75, 2.0), stroke = Math.sin((t - .3) * 15); if (k > .02) { c.at.set(-.86, -.52, .4); c.shaft.set(.98, .12, .14); c.blade.set(-.12, .92, .34); c.hz = 3.4; const a = this.want.hand.l; if (t > .35 && t < 1.75) { placeOf(this.scythe.socketNode('heel'), this.stage.carriage, _f); placeOf(this.scythe.socketNode('tip'), this.stage.carriage, _g); _a.copy(_f.p).lerp(_g.p, .42 + .3 * stroke); this.hand('l', _a.x, _a.y, _a.z + .05, 9, .7, 'air'); a.bend.set(1, -.6, -.3); w.look = this.eye.copy(_f.p).lerp(_g.p, .5 + .15 * stroke); if (stroke > .8 && this.dice.next() < .4) this.spark(_a); } w.nod += .1; face.set(.5, 0, .45, .05); face.lift.r = .5; } return t > 2.05;
    }
    if (which === 3) { // A fist.
      const k = pulse(t, 0, .2, 1.1, 1.4), a = this.hand('l', .52, .42 + .13 * Math.sin(t * 30), .5, 8, .55); if (k < .4) this.onWire('l'); else { a.bend.set(.8, -1, -.1); a.fist = 1; } w.bend += .22 * k; w.nod -= .1 * k; face.set(lerp(.45, 1, k), 0, .1, .35 * k); face.ha = .35 * k; face.haHz = 4; return t > 1.45;
    }
    // Nothing: only he has just thought of something, and it was funny.
    const k = pulse(t, 0, .2, .9, 1.2); w.nod -= .28 * k; w.bend -= .2 * k; w.long += .03 * k * Math.sin(t * 34); face.set(.3, .6 * k, .3 + .5 * k, .25 * k); face.ha = .5 * k; return t > 1.25;
  }
  private spark(at: THREE.Vector3): void { this.stage.straw.burst(at.x, at.y, this.stage.z + at.z, { count: 3, speed: 4, up: 1.5, size: .07, life: .3, gravity: 9, spread: .03, along: this.stage.pace, color: 0xffffff, to: 0xffd98a }); }

  /** From habit. Not a twitch. (Hung up in the air he does it as well, only there he cannot help going round.) */
  private post(): void {
    const w = this.want, face = this.face.want, air = this.fight.hank.y > 3.2, t = this.t; w.sway = w.twist = w.nod = w.tilt = 0; w.long = 1; w.flap = 3; w.damping = .8; w.hz = 5;
    for (const h of HANDS) { const s = sideOf(h), a = this.hand(h, s * 1.24, .0, -.03, 5, .7); a.bend.set(0, -1, -.4); a.fist = .1; a.slack = this.gone(h, true) ? .25 : 0; }
    if (!air) { this.stand(1.3); for (const h of HANDS) this.planted(h, sideOf(h) * .17, .05); w.look = null; w.nod = .03; face.set(0, 0, .22); face.own = 1; return; }
    // (he looks him over: there is nothing wrong with his neck)
    w.yaw = nearest(-.25 * Math.sin(t * 1.4) - .1, this.body.yaw.x); this.feet(.1, -1.19, .01, 3, .5); w.look = this.him(1.8, 1); w.headHz = 1.7; w.tilt = .3 * smooth((t - .6) / .5); w.turn = 0; face.set(.35, 0, .5); face.lift.r = .9; face.slant.r = -.1; face.shut.r = .2;
  }

  /** His eyes; and then his head, all the way round, for he does not believe it; and then the rest of him. */
  private notice(): void {
    const w = this.want, face = this.face.want, t = this.t, k = smooth((t - .72) / .3); this.post(); w.look = null;
    face.own = 1 - smooth((t - .55) / .1); _a.copy(this.him(1.6, 0)).sub(this.body.head.p); face.aside.set(clamp(Math.atan2(_a.x, _a.z), -1.1, 1.1) * smooth(t / .1), .15 * smooth(t / .1)); face.shut.l = face.shut.r = t < .3 ? .15 : 0; face.lift.l = face.lift.r = smooth((t - .15) / .15); face.pop = pulse(t, .62, .7, .9, 1.1);
    // (round the long way: a whole turn, and as much again as it takes)
    const to = Math.atan2(_a.x, _a.z); w.headHz = 9; w.headDamping = .8; w.turn = t < .34 ? .12 * pulse(t, .22, .34, .34, .4) : lerp(0, TURN * -Math.sign(to || 1) + to, smooth((t - .34) / .36)); if (t > .7) { this.body.turn.x += this.body.turn.x > PI ? -TURN : this.body.turn.x < -PI ? TURN : 0; w.turn = to; w.headHz = 5; } w.nod = .1 * k; face.jaw = .45 * smooth((t - .66) / .1);
    if (t > .66 && t < .69) { this.hatUp.v += 5.5; this.hatTip.v += 4; }
    if (k > 0) { this.stand(lerp(1.3, STOOD, k) + .3 * pulse(t, .72, .84, .86, 1)); this.hands(lerp(1.24, .7, k), lerp(0, .25, k), lerp(-.03, .3, k), 5, .5); w.yaw = nearest(-this.side * .5 * k, this.body.yaw.x); }
  }

  /** On somebody else's account. A jig, on nothing. */
  private cheer(): void {
    const w = this.want, face = this.face.want, t = this.t, beat = t * 2.5, a = Math.sin(beat * PI), u = Math.abs(Math.sin(beat * PI)), air = this.fight.hank.y > 3.2, one = a > 0 ? 1 : 0, k = smooth(t / .25); if (!air) this.stand(1.2 + .28 * u); else { w.shift.y = .3 * u; w.shiftHz = 5; }
    w.more = -this.fight.hank.lean * .85 + .1 * a; w.yaw = nearest(.35 * Math.sin(beat * PI * .5) + (t % 3.2 > 2.6 ? TURN * smooth((t % 3.2 - 2.6) / .55) : 0), this.body.yaw.x); w.yawHz = 6; w.sway = .22 * a; w.long = .96 + .1 * u; w.look = this.him(1.2, 4); w.tilt = -.25 * a; w.nod = -.12;
    this.hand('l', .5, lerp(-.2, .85, one), .4, 5, .45).bend.set(1, -.3, 0); this.hand('r', -.5, lerp(.85, -.2, one), .4, 5, .45).bend.set(-1, -.3, 0); this.foot('l', .24, lerp(-1.15, -.6, one), lerp(.02, .35, one), 5, .45); this.foot('r', -.24, lerp(-.6, -1.15, one), lerp(.35, .02, one), 5, .45);
    if (this.hat.root.visible && !this.hatFly.on) this.hatUp.x = Math.max(this.hatUp.x, .16 * u * k); face.set(-.1, .8, .55 - .3 * u, .45); face.ha = .55; face.haHz = 5;
  }
  private gloat(): void {
    const w = this.want, face = this.face.want, t = this.t, ha = Math.sin(t * 34), k = pulse(t, 0, .15, .7, .95); w.nod = -.35 * k; w.bend = -.25 * k + .05 * ha; w.long = 1 + .05 * ha * k; w.shift.y = .15 * Math.abs(ha) * k; this.hand('l', .16, -.45, .3, 6, .6).bend.set(1, -.3, -.2); this.hand('r', -.5 + .05 * ha, .1, .85, 6, .5).fist = .3; this.feet(.2, -.95, .25 + .1 * ha, 4, .5); w.look = this.him(1.6, 3); face.set(-.1, .7, .7, .5); face.ha = .5; face.haHz = 5.4;
  }

  // ---- round one ----

  /** Which way he is going to come through, on the stage, from where he hangs. */
  private onward(out: THREE.Vector3): THREE.Vector3 { const a = this.fight.hank.lean; return out.set(-this.side * Math.cos(a), -this.side * Math.sin(a), 0); }

  private draw(): void {
    const f = this.fight, w = this.want, face = this.face.want, s = this.side, { due } = f, t = this.t, k = smooth(t / .55), left = Math.max(0, due - AIMED), n = this.time;
    // Gone round to the side of him that he comes from, and drawn up like a spring: all of it is behind him, and what is before him is his chin.
    w.yaw = nearest(-s * lerp(.2, 1.02, k), this.body.yaw.x); w.yawHz = 4; w.pitch = -.2 * k; w.bend = .46 * k; w.tuck = -.35 * k; w.twist = s * .62 * k; w.sway = -s * .1 * k; w.long = lerp(1, .9, k); w.backHz = 4.6; w.hz = 4; w.damping = .6; w.headHz = 5; w.headDamping = .7;
    this.onward(w.shift).multiplyScalar(-.55 * k); w.shiftHz = 3.4; w.shiftDamping = .8; w.hurry = .7;
    this.foot('l', .2, -.8 + .06 * s, .3 + .16 * s, 4.5, .6).bend.set(.6, .2, 1); this.foot('r', -.2, -.8 - .06 * s, .3 - .16 * s, 4.5, .6).bend.set(-.6, .2, 1);
    // (his blade is never at rest until it is: round and round goes the end of it, and his head with it)
    const wag = smooth(left / .12) * k, a = n * 15, up = .62 + .24 * Math.sin(a) * wag, l = this.fight.hank.lean, on = this.onward(_c), x = -Math.sin(l), y = Math.cos(l), c = Math.cos(up), q = Math.sin(up); this.body.place(_a.set(s * .16, .98, -.3), 'wire', _b);
    // (and it is flat to the lens, all of the length of it)
    this.wield(_b.x, _b.y, _b.z, [x * c - on.x * q, y * c - on.y * q, .2 * Math.cos(a) * wag], [-x * q - on.x * c, -y * q - on.y * c, 0], 'air', 6, .7);
    w.look = this.you(.62); w.tilt = -s * .16 + .2 * Math.sin(a * .5) * wag; w.nod = .1 + .12 * Math.sin(a) * wag; w.turn = 0;
    face.set(.75, 0, .3, .12 + .1 * Math.sin(n * 11) * wag); face.slant.r = .15; face.lift.r = 1; face.shut.r = .1; if (due <= AIMED) { w.still = true; face.jaw = .05; face.shut.l = .4; }
  }

  private reap(): void {
    const w = this.want, face = this.face.want, s = this.side, u = clamp(this.t / REAP.seconds, 0, 1), go = smooth(this.t / .16), end = smooth((u - .78) / .22), low = Math.max(0, REAP.far * Math.cos(reaping(u) * PI / 180) - REAP.high - .35);
    // Laid out flat behind it, from the blade to his boots. (The end of it is as far out as the rules have it, and as far round.)
    w.yaw = nearest(-s * lerp(1.02, 1.5, go), this.body.yaw.x); w.yawHz = 9; w.pitch = lerp(-.2, 1.12, go) - .5 * end; w.hz = 5.5; w.damping = .7; w.bend = lerp(.46, -.22, go) + .3 * end; w.tuck = .15 * go; w.long = 1 + .16 * go * (1 - end); w.twist = 0; w.backHz = 6; this.onward(w.shift).multiplyScalar(lerp(-.55, -1.12, go) + .5 * end); w.shiftHz = 7; w.shiftDamping = .8;
    const back = .3 * (1 - .5 * end); this.wield(0, -.64 + low, .32, [0, -Math.cos(back), -Math.sin(back)], [0, -Math.sin(back), Math.cos(back)], 'wire', lerp(3.2, 9, go), .85);
    for (const h of HANDS) { const k = sideOf(h); w.hand[h].bend.set(k, -.2, -.3); this.foot(h, k * .3, -1.12 + k * s * .1, -.22 - k * s * .3, 4, .5).wrist = -1; }
    w.look = this.him(1.2, 3); w.headHz = 6; w.nod = -.15; face.set(1, 0, .05, .95 * go * (1 - .4 * end)); face.ha = .12; face.haHz = 9; if (end > .3) { face.lift.l = face.lift.r = 1; face.slant.l = face.slant.r = -.3; }
    if (low > 0) { placeOf(this.scythe.socketNode('tip'), this.stage.carriage, _f); this.stage.straw.burst(_f.p.x, .7, this.stage.z + _f.p.z, { count: 5, speed: 5, up: 6, size: .17, life: .8, gravity: 13, spread: .5, along: this.stage.pace * .5, x: -s * 7, color: 0xf0cf5a, to: 0xa87f34 }); }
  }

  /** It has not finished, though he has: round it goes, and round he goes after it, until there is no more wire. */
  private wind(): void {
    const w = this.want, face = this.face.want, s = this.side, u = clamp(this.t / .85, 0, 1), out = 1 - smooth((u - .3) / .38), whole = SPUN * TURN + s * (nearest(0, this.yaw0) - this.yaw0);
    w.yaw = this.yaw0 + s * whole * (u * u * (3 - 2 * u) * .75 + u * .25); w.yawHz = 16; w.yawDamping = 1; w.pitch = .5 * out * (1 - u); w.hz = 4; w.damping = .6; w.more = .1 * Math.sin(this.t * 30) * out; w.bend = .3 * out; w.long = 1 + .14 * u; w.backHz = 5; w.sway = 0; w.look = null; w.nod = -.25 * out + .3 * u; w.tilt = -s * .5 * out; w.turn = -s * .5 * out;
    if (out > .25) { this.wield(s * .15, -.12, .82, [s * .5, -.16, .85], [s * .86, 0, -.5], 'chest', 6, .7); this.feet(.2 + .42 * out, -1.0, .1, 5, .6); } else { this.bundle(); this.feet(.1, -1.2, .02, 5, .6); }
    face.set(-.6, 1, 0, .8); face.pop = 1; face.spin = 2.2 * u;
  }
  /** Arms to his sides, and the scythe where it happens to be. */
  private bundle(): void { this.wield(-.31, -.94, .1, [-.05, -1, .02], [-.6, 0, .8], 'chest', 4.4, .55, false); this.want.hand.r.bend.set(-.4, 0, -1); const a = this.hand('l', .285, -.97, .05, 7, .7); a.bend.set(.4, 0, -1); a.fist = .9; }

  private wound(): void {
    const f = this.fight, w = this.want, face = this.face.want, s = this.side, n = this.time, left = f.green ? f.green.left : 0, daze = smooth((left - .75) / .45), wake = 1 - daze, round = (6 - f.hank.wound) * TURN;
    // Round the other way, a turn at a time and sooner and sooner. He hangs a little askew in it, like anything that is badly tied up.
    w.yaw = this.woundAt - s * round; w.yawHz = 9; w.yawDamping = 1; w.more = .09 * Math.sin(n * 1.9) + .05; w.pitch = .06 * Math.sin(n * 1.5); w.roll = .07; w.hz = 3; w.bend = .16 + .06 * Math.sin(n * 2.2); w.sway = .1; w.long = 1.05; w.flap = 4; this.bundle(); this.feet(.085, -1.2, .02 + .05 * Math.sin(n * 2.3), 2.6, .35); w.foot.l.wrist = w.foot.r.wrist = -1.1;
    // His head goes round by itself.
    const a = n * 3.6; w.look = null; w.nod = .5 * daze + .3 * Math.sin(a) * daze; w.tilt = .52 * Math.cos(a) * daze; w.turn = .35 * Math.sin(a * .5) * daze; w.headHz = 2.4; w.headDamping = .35; face.set(-.5, .3, .42, .34 + .1 * Math.sin(a)); face.shut.r = .15; face.spin = 1.3 * daze;
    if (wake > .02) { w.look = this.him(1.4, 4); w.headHz = 5; w.nod = -.05; w.tilt = 0; w.twist = .3 * Math.sin(n * 38) * wake; w.shift.y = .05 * Math.sin(n * 31) * wake; face.set(-.8, 1, 0, .5); face.pop = .7; }
    // (and the nearer a pair of boots is, the more there is in the way of them)
    const r = f.rider, dx = FEET * Math.sin(r.angle) - this.body.belt.p.x, dy = this.stage.rider.y - .02 - this.body.belt.p.y - .2, d = Math.hypot(dx, dy), k = r.flying && r.spin * s > .3 ? smooth((5.4 - d) / 3.4) : 0; if (k > 0) { w.shift.x += dx / d * .8 * k; w.shift.y += dy / d * .8 * k; w.shiftHz = 6; w.shiftDamping = .9; }
  }

  /** Out of it with a wriggle, and he shakes himself like a dog: his head first, and the last of it goes off at his boots. */
  private free(): void {
    const w = this.want, face = this.face.want, t = this.t, a = t * TURN * 6.2, k = pulse(t, .05, .18, .42, .75), out = pulse(t, 0, .1, .3, .6); w.yaw = nearest(0, this.body.yaw.x); w.yawHz = 3.4; w.twist = .75 * k * Math.sin(a - 1); w.sway = .2 * k * Math.cos(a - 1); w.turn = .9 * k * Math.sin(a); w.tilt = .35 * k * Math.cos(a); w.headHz = 9; w.backHz = 8; w.long = 1 + .1 * out; w.look = this.him(1.5, 4); w.nod = .3 * k;
    if (t < .5) this.hands(.95, .15 + .2 * Math.sin(a), .35, 8, .45); else this.wield(-.2, -.3, .5, [.6, .7, .2], [-.6, .6, -.4], 'chest', 5, .6); if (t < .5) { w.hand.r.hold = 1; const c = w.scythe; c.on = 'hands'; c.at.set(-.85, .1, .4); c.shaft.set(-.5, .8, .2); c.blade.set(.6, .5, .4); c.from = 'chest'; c.hz = 5; } this.feet(.3, -1.05, .1 + .2 * k * Math.sin(a - 2), 5, .5); face.set(t < .4 ? -.2 : 1, 0, k > .4 ? .9 : .2, .4 * k);
  }

  /** What a pair of boots does. It sends him out past the rider's kite to where the lens is all but in his face, and there he is for a second, against the sky, before he is let go back. */
  private struck(): void {
    const f = this.fight, w = this.want, face = this.face.want, s = this.side, t = this.t, n = this.time, b = this.body, fold = 1 - smooth((t - .1) / .14), fly = pulse(t, .1, .2, .48, .7), { lost } = f;
    // (in a narrow picture there is less of a side for him to be at)
    const narrow = clamp((1.5 - this.stage.aspect) / 1.04, 0, 1); if (lost < 9 && t < 1.86) w.shift.x = -s * 3.2 * narrow * smooth((t - .15) / .5);
    // Round them, like a wet towel. And away, heels over head, once; and there he hangs, the right way up, with his face to whoever is watching, and it is all in that.
    const q = this.folds, over = t < .1 ? 0 : -q * TURN * smooth((t - .1) / .56); w.pitch = over; w.hz = t < .1 ? 6 : 14; w.damping = 1; if (t > .7) { b.righted(); w.pitch = -.06; w.hz = 3; w.damping = .5; }
    if (t < .5) this.slapped = false; this.yaw1 = nearest(-s * TO_LENS * (1 - .7 * narrow), this.yaw0 + s * q * PI * .5) + s * q * TURN; w.yaw = lerp(this.yaw0, this.yaw1, smooth((t - .14) / .58)); w.yawHz = 9; w.yawDamping = .9; w.bend = q * (1.55 * fold - .5 * fly); w.tuck = -.75 * fold * q; w.long = 1 - .2 * fold + .14 * fly; w.backHz = 7; w.look = null; w.nod = q * (.75 * fold - .5 * fly); w.headHz = 6; w.headDamping = .5; w.more = -f.hank.lean * .85 * (1 - fly);
    if (fold > .3) { this.feet(.2, -.5, .95 * q, 9, .7); this.hands(.26, -.42, .95 * q, 9, .7, [.4, -.6, -.4 * q], .1); if (q < 0) for (const h of HANDS) w.foot[h].bend.set(sideOf(h) * .3, -1, -.2); }
    else if (t < .56) { const a = n * 17; this.feet(.62, -.95 + .25 * Math.sin(a), .25 * Math.cos(a), 5, .45); this.hand('l', .95, .45 + .35 * Math.sin(a), .35 * Math.cos(a), 6, .45); this.hand('r', -.95, .45 - .35 * Math.sin(a), -.35 * Math.cos(a), 6, .45); w.foot.r.at.y = -.95 - .25 * Math.sin(a); }
    else { this.hands(1.0, .42, .2, 7, .5, [.3, -1, -.2], 0); this.feet(.4, -1.05, .12, 5, .45); }
    if (!f.cut) w.scythe.on = 'back'; face.set(-.8, 1, 0, 1); face.pop = 1; face.hz = 11; face.spin = t < .6 ? 1.6 : 0;
    if (t > .6) { w.look = this.lens(); w.headHz = 7; this.brim = .3; }
    if (t > .84 && lost < 9) this.count(lost, clamp(t - .84, 0, 1), t - 1.86);
  }
  /** Where he is looked at from: by the lens where it is in the swing; and at the end of the first round it comes up to him. */
  private lens(): THREE.Vector3 { const h = this.fight.hank, p = this.body.belt.p; return this.fight.lost === 3 ? this.eye.set(p.x - 1.4 * this.side, p.y + .6, p.z + 5.4) : this.eye.set(h.x * .23, 6.6, this.stage.aspect < 1.2 ? 24 : 14); }

  /** Nobody is after anybody for a second or so, and he looks to see what there is left of him. Every handful is found to be gone in a way of its own: one big thing that he does, to the lens, with what is empty.
   * `u`: how long he has been at it (s), and it is all over in one; `late`: how long he has been on his way back to his place. */
  private count(lost: number, u: number, late: number): void {
    const w = this.want, face = this.face.want, b = this.body, s = this.side;
    if (late > 0) { this.brim = .1; this.sulk(smooth(late / .2), lost !== 5); if (lost === 8) this.flown(late); return; }
    if (lost === 1) {
      // A trouser leg with nothing in it but a boot. He has it by the ankle, straight out and up beside him, and shakes it: there must be something in there.
      const up = backOut(clamp(u / .2, 0, 1)), shake = Math.sin(u * 40) * .13 * pulse(u, .34, .4, .72, .8), x = lerp(.3, 1.1, up), y = lerp(-1.1, .2, up) + shake;
      const h = this.hand('l', x - .04, y - .1, .4, 9, .7); h.slack = 0; h.fist = 1; h.bend.set(.3, 1, -.4); const a = this.foot('l', x, y, .3, 10, .8, 'chest'); a.slack = 1 - smooth(up / .3); a.bend.set(1, -.3, .3); a.wrist = lerp(-.7, .3, up); this.hand('r', -.72, -.3, .3, 5, .5).fist = 0; this.foot('r', -.3, -1.12, .1, 4, .4);
      w.sway = -.3 * up; w.more -= .14 * up; const at = u > .16 && u < .6; w.look = at ? this.eye.copy(b.head.p).add(_a.set(x + .3, .1, .6).applyQuaternion(b.chest.q)) : this.lens(); w.tilt = -.16 * up; face.set(-.9, 1, 0, at ? .5 : .85); face.pop = 1;
      if (shake < -.1 && !this.shook) { placeOf(this.rig.socketNode('trouser_l'), this.stage.carriage, _f); this.stage.straw.burst(_f.p.x, _f.p.y, this.stage.z + _f.p.z, { count: 2, speed: 1, up: .4, size: .12, life: .8, gravity: 9, spread: .05, along: this.stage.pace * .95, color: 0xf0cf5a, to: 0xb98f3a }); } this.shook = shake < -.1;
    } else if (lost === 2) {
      // Both of them now: out to the sides, as wide as he can, like a skirt; and down he goes in a curtsey, for whoever cares to clap.
      const up = backOut(clamp(u / .22, 0, 1)), dip = pulse(u, .3, .48, .68, .86); for (const h of HANDS) { const k = sideOf(h), x = k * lerp(.3, 1.08, up), y = lerp(-1.1, -.3, up) + .16 * dip, a = this.hand(h, x, y, .4, 9, .7), g = this.foot(h, x, y - .1, .34, 10, .8, 'chest'); a.slack = 0; a.fist = 1; a.bend.set(k, .5, -.4); g.slack = 1 - smooth(up / .3); g.bend.set(k * .3, -1, .4); }
      w.shift.y = -.75 * dip; w.shiftHz = 6; w.long = 1.04 - .14 * dip; w.bend = .3 * dip; w.tilt = s * .34 * dip; w.nod = .22 * dip; this.brim = .3 - .1 * dip; if (u < .24) { face.set(-.8, 1, 0, .8); face.pop = 1; } else face.set(-.35, .9, lerp(.15, .8, dip), .12);
    } else if (lost === 3) {
      // Half of what was in his head: and down comes his hat over his eyes. He feels for it where it always was, and there is nothing there; and then he has it by the brim, and up it goes, and there he is.
      const off = pulse(u, .1, .16, .74, .8), pat = pulse(u, .2, .3, .5, .56), has = smooth((u - .5) / .1), up = smooth((u - .74) / .07); if (u > .12 && !this.slapped) { this.slapped = true; b.knock(-7, 5); } this.low = off;
      for (const h of HANDS) { const k = sideOf(h), a = this.hand(h, 0, 0, 0, 10, .7, 'air'); if (u < .2) a.at.set(k * .85, .1, .45).applyQuaternion(b.chest.q).add(b.chest.p); else a.at.set(k * lerp(.24, .5, has), lerp(1.0 + .09 * Math.sin(u * 44 + k * 1.3) * pat, .2 + .26 * up, has), lerp(.1, .24, has)).applyQuaternion(b.head.q).add(b.head.p); a.slack = 0; a.bend.set(k, .1, .1); a.fist = u < .2 ? 0 : lerp(.05, .8, has); }
      this.feet(.16, -1.16, .06, 3, .4); w.nod = .04 - .12 * up; w.tilt = .14 * Math.sin(u * 9) * off; w.long = 1 + .06 * pat; this.brim = .3 * up; face.set(-.8, 1, 0, off > .5 ? .25 : 1); face.pop = 1; if (up > .3) { face.set(-.4, 1, .05, .5); face.pop = 1; }
    } else if (lost === 4) {
      // He has the empty one by the wrist, over his head, and has it wave, as if there were nothing the matter.
      const up = backOut(clamp(u / .2, 0, 1)), wave = Math.sin((u - .2) * 21) * smooth((u - .16) / .1), x = lerp(.4, .92, up) + .32 * wave * up, y = lerp(-.9, .82, up) - .12 * wave * wave; const l = this.hand('l', x, y, .3, 11, .75); l.slack = .05; l.fist = 0; l.bend.set(1, -.2, -.1); l.wrist = .9 * Math.cos((u - .2) * 21); const r = this.hand('r', x - .13, y - .2, .38, 11, .75); r.fist = 1; r.bend.set(-.5, -1, .5);
      this.feet(.22, -1.12, .08, 3, .4); w.sway = .14 * up + .1 * wave; w.twist = .3 * up; w.long = 1.06; w.tilt = -.3 * up; w.nod = -.04; if (u < .18) { face.set(-.8, 1, 0, .9); face.pop = 1; } else { face.set(-.25, .9, .28, .7); face.ha = .2; }
    } else if (lost === 5) {
      // And now neither of them will stay up. He flaps them, both together, with all that he has: it does nothing for him, but there is no overlooking it.
      const a = u * TURN * 3.1 - .6, y = Math.sin(a), go = smooth(u / .12); for (const h of HANDS) { const k = sideOf(h), arm = this.hand(h, k * (1.12 - .22 * y * y), lerp(-.9, .06 + 1.02 * y, go), .1 + .12 * Math.cos(a), 11, .7); arm.slack = .12; arm.fist = 0; arm.bend.set(0, y > 0 ? -1 : 1, -.2); arm.wrist = -.9 * Math.cos(a); }
      this.feet(.2, -1.12, .05 - .12 * Math.cos(a), 3, .4); w.shift.y = -.26 * Math.sin(a - .7) * go; w.shiftHz = 7; w.shiftDamping = .8; w.long = 1 - .09 * y; w.nod = -.06; face.set(u < .2 ? -.8 : .5, 1, 0, .55 + .35 * y); face.pop = 1; this.brim = .3 + .12 * y;
    } else if (lost === 7) {
      // With nothing in his middle there is nothing to keep the top of him up, and over it goes. He takes himself by the hair and stands himself up again; and as long as he holds on he is seen to be quite all right.
      const down = smooth((u - .1) / .12), pull = backOut(clamp((u - .42) / .2, 0, 1)), flop = down * (1 - pull), far: Hand = s > 0 ? 'r' : 'l', near: Hand = s > 0 ? 'l' : 'r'; w.yaw = this.yaw1 - s * .75 * down * (1 - .45 * pull); w.yawHz = 5; w.bend = 2.3 * flop - .1 * pull * down; w.backHz = 6; w.backDamping = .45; w.long = 1 - .06 * flop + .1 * clamp(pull, 0, 1); w.nod = .4 * flop; w.neck = .16 * clamp(pull, 0, 1); if (flop > .4) w.look = null; w.tilt = -.14 * pull * Math.sin(u * 13);
      if (u > .3) { _a.set(.02, .5, .02).applyQuaternion(b.head.q).add(b.head.p); const a = this.hand(far, _a.x, _a.y, _a.z, 11, .75, 'air'); a.slack = 0; a.fist = 1; a.bend.set(sideOf(far), .2, .1); } else { this.hand(far, sideOf(far) * .8, lerp(.3, -.7, down), .3, 6, .5).slack = .2; } this.hand(near, sideOf(near) * lerp(.8, .55, down), lerp(.3, -.8, down), .3, 5, .5).slack = .5;
      for (const g of HANDS) this.foot(g, sideOf(g) * .18, -1.17, .05, 3, .4); if (u < .6) { face.set(-.8, 1, 0, .8); face.pop = 1; } else { face.set(-.2, .9, .3, .62); face.ha = .2; }
    } else if (lost === 8) {
      // All of his front has gone in on itself. A thumb in his mouth, and he blows himself up again, bigger than he ever was; and all of it is still in there when he is let go.
      const p1 = smooth((u - .2) / .1), p2 = smooth((u - .46) / .1), p3 = smooth((u - .72) / .1), blown = (p1 + p2 + p3) / 3, puff = pulse(u, .16, .2, .24, .32) + pulse(u, .42, .46, .5, .58) + pulse(u, .68, .72, .76, .84); this.puff = blown * 2.2; w.backHz = 6; w.backDamping = .35; w.long = lerp(.72, 1.3, blown); w.bend = lerp(.3, -.22, blown);
      _a.set(-.03, -.12, .36).applyQuaternion(b.head.q).add(b.head.p); const a = this.hand('r', _a.x, _a.y, _a.z, 11, .75, 'air'); a.slack = 0; a.fist = 1; a.wrist = .5; a.bend.set(-1, .1, .1); this.hand('l', .45 + .6 * blown, lerp(-.8, .15, blown), .15, 6, .5).slack = .2; this.feet(.16 + .25 * blown, -1.14, .06, 4, .4); w.nod = .1 - .16 * blown + .12 * puff; w.tilt = 0; face.set(lerp(-.4, .8, blown), 1, 0, .02); face.pop = .3 + blown; this.brim = .3;
    }
  }
  /** What was blown into him comes out of him again at once, and takes him along: round and about, all the way back to where he is to be. */
  private flown(v: number): void {
    const w = this.want, face = this.face.want, k = clamp(v / .5, 0, 1), e = Math.sin(PI * k); if (k >= 1) return; if (!this.slapped) { this.slapped = true; this.pour = .5; this.emptied = 'none'; } this.puff = 2.2 * Math.max(0, 1 - k * 1.6); w.long = lerp(1.2, .7, smooth(k * 2));
    w.shift.set(1.1 * Math.sin(k * 15) * e, .9 * Math.sin(k * 11 + .4) * e, 0); w.shiftHz = 9; w.shiftDamping = .8; w.more += 1.0 * Math.sin(k * 14) * e; w.hz = 7; w.look = null; w.nod = -.3 * e; for (const h of HANDS) { this.hand(h, sideOf(h) * .9, lerp(-.5, .7, e), 0, 8, .5).slack = .4; this.foot(h, sideOf(h) * .35, -1.0, -.3 * e, 6, .4); } face.set(-.8, 1, 0, 1); face.pop = 1;
  }
  /** It cannot be helped. Somebody will be made to pay for it, though. (`arms`: with a shrug.) */
  private sulk(k: number, arms = true): void { const w = this.want, face = this.face.want; w.yaw = nearest(0, this.body.yaw.x); w.yawHz = 3; w.look = this.him(1.4, 4); w.headHz = 6; w.nod = .12; w.turn = 0; if (arms) for (const h of HANDS) { const a = this.hand(h, sideOf(h) * .66, lerp(-.8, -.38, k), .38, 5, .5); a.bend.set(sideOf(h) * .4, -1, -.3); a.fist = .05; a.wrist = .7; } w.long = 1 - .05 * k; face.set(lerp(-.3, 1, k), 0, .2, .1); face.lift.r = .6; }
  private slapped = false; private shook = false; private yaw1 = 0;
  /** How far the brim of his hat is tipped up, off his eyes (rad); and how far down over them the whole of it has sunk (0..1). */
  private brim = 0; private low = 0;

  // ---- round two ----

  private whirl(): void {
    const f = this.fight, w = this.want, face = this.face.want, b = this.body, s = this.side, due = Math.min(9, Math.max(0, f.due)); let run = 0; for (let q = due; q > 0; q -= 1 / 60) run += whirling(q, this.whirled) / 60;
    // Round as the string of them goes, which is out of his fist: only that is a little ahead of what hangs from it, and all the rest of him is on the other side.
    const a = -.45 - run + .5, x = s * Math.cos(a), z = Math.sin(a), up = smooth(this.t / .25), mad = smooth(1 - (due - AIMED) / Math.max(.2, this.whirled - AIMED)), r = lerp(.3, .46, mad), stop = due <= AIMED, ease = (.45 + .55 * mad) * up;
    w.shift.set(-x * .5 * ease, .12 * mad, -z * .4 * ease); w.shiftHz = 6; w.shiftDamping = 1; w.more = x * .24 * ease; w.pitch = -z * .2 * ease; w.hz = 6; w.damping = .9; w.long = 1 + .08 * up; w.bend = -.08; w.twist = -x * .25 * ease; w.yaw = nearest(0, b.yaw.x);
    _a.copy(b.belt.p).add(_b.set(-.1 + x * r, 1.72, z * r)); const hand = this.hand('r', _a.x, lerp(b.belt.p.y + .9, _a.y, up), _a.z, 11, .9, 'air'); hand.bend.set(-1, -.3, -.2); hand.fist = 1; hand.live = true;
    const l = this.hand('l', .85 - x * .22, -.12 + .1 * mad, .2 - z * .3, 5, .6); l.bend.set(.4, -1, -.2); l.fist = .1; this.foot('l', .26 - x * .42 * ease, -1.08, -z * .4 * ease, 5, .6); this.foot('r', -.26 - x * .42 * ease, -1.08, -z * .4 * ease, 5, .6);
    w.look = this.him(1.6, 4); w.headHz = 6; w.headDamping = .7; w.tilt = -x * .28 * ease; w.nod = .08 + .1 * z * ease; face.set(.7, 0, .15, .25 + .1 * Math.sin(this.time * 14)); face.lift.r = .8 * mad; face.slant.r = .2;
    // (he has aimed: his head, his back, his other hand. Only what is in his fist goes on.)
    if (stop) { w.still = true; face.jaw = .1; face.shut.l = .45; face.shut.r = .05; }
  }
  private sling(): void {
    const w = this.want, face = this.face.want, s = this.side, t = this.t, k = smooth(t / .09) * (1 - smooth((t - .26) / .24)); this.hand('r', s > 0 ? .5 : -.72, lerp(.3, -.22, smooth(t / .14)), .95, 10, .6).bend.set(-1, -.2, -.2); this.hand('l', .75, -.15, -.62, 6, .5); w.bend = .85 * k; w.twist = s * .75 * k; w.more = -s * .22 * k; w.pitch = .3 * k; w.shift.set(s * .5 * k, -.35 * k, 1.1 * k); w.shiftHz = 7; w.shiftDamping = .6; w.hz = 7; w.backHz = 7; w.long = 1 + .12 * k; this.foot('l', .2, -1.0, -.5 * k, 5, .5); this.foot('r', -.25, -.92, -.75 * k, 5, .5); w.look = this.him(1.4, 3); w.nod = -.35 * k; face.set(1, 0, .05, .85 * k); face.lift.r = .5;
  }

  /** It comes off the shaft just at `u` = 0, up on the side of him that it is to go to. */
  private bat(u: number): void {
    const f = this.fight, w = this.want, face = this.face.want, s = this.side, n = this.time, set = smooth((u + .5) / .2) * (1 - smooth((u + .16) / .05)), hit = smooth((u + .15) / .14), past = smooth(u / .14), rest = smooth((u - .3) / .35);
    const mix = (a: number, b: number, c: number, d: number): number => lerp(lerp(lerp(a, b, hit), c, past), d, rest), bob = .06 * Math.sin(n * 6), x = s * mix(-.8, .77, .5, .5), y = mix(.52, .64, -.62, .85 + bob), z = mix(-.3, .02, .6, -.1);
    // (right across him, from over the one shoulder to over the other, where it can be seen; the blade comes after the shaft)
    this.wield(mix(-s * .12, s * .24, s * .3, 0), mix(.95, .98, .3, .3 + bob), mix(.05, .3, .62, .5), [x, y, z], [-y * s, x * s, 0], 'wire', 11, .8);
    w.shift.set(s * .5 * hit * (1 - rest), (.5 * hit - .4 * past) * (1 - rest), (.35 * past - .3 * set) * (1 - rest)); w.shiftHz = 6; w.shiftDamping = .7; w.pitch = (-.28 * (1 - hit) + .32 * past) * (1 - rest); w.bend = (-.35 * (1 - hit) + .6 * past) * (1 - rest) + .12 * rest; w.twist = s * mix(-.7, .1, .6, 0); w.sway = s * mix(-.25, .15, .1, 0); w.hz = 6; w.backHz = 7; w.long = 1 + .12 * hit * (1 - past) - .06 * past; w.more = -s * .14 * hit * (1 - rest);
    this.foot('l', .3, -1.0 - .1 * bob, -.25 * hit + .15, 4, .5); this.foot('r', -.3, -1.05, .2 - .5 * past * (1 - rest), 4, .5); const r = f.rally; if (r) { const k = r.way > 0 ? r.t : 1 - r.t; w.look = r.way > 0 ? this.eye.set(lerp(f.hank.x + s * 1.5, r.x, k), lerp(f.hank.y + 1.7, r.y, k) + 3 * Math.sin(PI * k), lerp(f.hank.z + 1, 0, k)) : this.eye.set(lerp(r.x, f.hank.x + s * 1.5, k), lerp(r.y, f.hank.y + 2, k), lerp(0, f.hank.z + 1.5, k)); } w.headHz = 7;
    face.set(lerp(.4, 1, hit), .2, .1, lerp(.2, .9, hit) * (1 - .7 * rest)); if (rest > .5) { face.lift.r = .7; face.jaw = .15; }
  }
  /** Too soon, with everything he has; and there is nothing there to stop it. */
  private swipe(): void {
    const w = this.want, face = this.face.want, s = this.side, t = this.t; this.bat(t - .3); if (t > .22) { w.yaw = this.yaw0 + s * TURN * 1.0 * smooth((t - .22) / .4); w.yawHz = 14; w.yawDamping = 1; } if (t > .34) { this.wield(0, .1, .85, [s * .35, .1, .93], [0, .97, -.1], 'chest', 8, .7); w.look = this.eye.set(this.fight.hank.x, this.fight.hank.y + 4, this.fight.hank.z + .6); face.set(-.8, 1, 0, .7); face.pop = 1; }
  }
  /** With a pumpkin on, to his collar. (He is looked at from close by for as long as it lasts, and from a little to his right: that way he has his face, or the hole there is for it.) */
  private blind(t: number): void {
    const w = this.want, face = this.face.want, n = this.time, tug = pulse(t, .82, .95, 9, 10), a = n * 4.2; w.look = null; w.yaw = nearest(.62 * Math.sin(t * 4.2 + .4) - .34, this.body.yaw.x); w.yawHz = 4; w.more = .22 * Math.sin(t * 4.1 + 1); w.shift.set(.5 * Math.sin(t * 3.6), -.35 * (1 - smooth(t / .3)) + .12 * Math.sin(t * 7), .3 * Math.sin(t * 2.7)); w.nod = .2; w.tilt = .3 * Math.sin(t * 5); w.headHz = 5; w.bend = .1; w.long = lerp(.74, 1, smooth(t / .22));
    this.wield(-.33, -.9, .1, [-.1, -.98, .1], [-.5, 0, .85], 'chest', 4, .5, false); w.scythe.on = 'back'; w.hand.r.hold = 0;
    if (t < .16) this.hands(.7, .7, .2, 8, .5); else if (tug < .5) { this.hand('l', .42, .05 + .3 * Math.sin(a), .92, 4, .45).fist = 0; this.hand('r', -.42, .05 - .3 * Math.sin(a + .6), .92, 4, .45).fist = 0; } else { const q = Math.sin(t * 25); for (const h of HANDS) { const s = sideOf(h); _a.set(s * .4, .1 + .05 * q, .1).applyQuaternion(this.body.head.q).add(this.body.head.p); this.hand(h, _a.x, _a.y, _a.z, 9, .7, 'air').bend.set(s, .1, .2); w.hand[h].fist = .5; } w.long = 1.06 + .1 * q; w.nod = -.1 - .1 * q; this.capUp.x = Math.max(this.capUp.x, .05 + .05 * q); }
    this.foot('l', .22, -1.0 + .2 * Math.sin(a * 2), .3 * Math.cos(a * 2), 5, .5); this.foot('r', -.22, -1.0 - .2 * Math.sin(a * 2), -.3 * Math.cos(a * 2), 5, .5); face.set(-.6, 1, 0, .4);
  }
  /** And off with it, as he gets down to where he can stand. */
  private uncap(t: number): void {
    const w = this.want, face = this.face.want, OFF = .75; if (t < OFF) { const q = Math.sin(t * 28), k = smooth((t - .4) / .3); for (const h of HANDS) { const s = sideOf(h); _a.set(s * .4, .12 + .3 * k, .1).applyQuaternion(this.body.head.q).add(this.body.head.p); this.hand(h, _a.x, _a.y, _a.z, 9, .7, 'air').bend.set(s, .1, .2); w.hand[h].fist = .5; w.hand[h].hold = 0; } w.scythe.on = 'back'; w.look = null; w.bend = lerp(.5, -.2, k); w.nod = .3 - .5 * k; w.long = 1 + .16 * k + .05 * q; this.capUp.x = Math.max(this.capUp.x, .3 * k + .03 * q); face.set(-.4, 1, 0, .3); return; }
    if (this.cap.root.visible && !this.capFly.on) { placeOf(this.cap.root, this.stage.carriage, _f); this.stage.carriage.add(this.cap.root); this.cap.root.position.copy(_f.p); this.cap.root.quaternion.copy(_f.q); this.capFly.p.copy(_f.p); this.capFly.q.copy(_f.q); this.cap.cut(); this.capFly.go(this.side * 4, 6, 1, 3, 1, -this.side * 5); this.body.knock(4, -6); }
    if (t < 1.3) { this.hands(.8, .6, .2, 5, .4); w.hand.r.hold = 0; w.scythe.on = 'back'; face.set(1, 0, .1, .7); w.turn = .5 * Math.sin(t * 30) * (1 - smooth((t - .8) / .4)); } else this.capped = false;
  }

  // ---- round three ----

  /** With his back to the rider and his face to him: it is his crows he conducts, but it is not for them. */
  private conduct(): void {
    const w = this.want, face = this.face.want, f = this.fight, b = this.body, t = this.t, due = f.due, tap = pulse(t, .1, .18, .2, .27) + pulse(t, .32, .4, .42, .5), up = smooth((t - .5) / Math.max(.4, f.actOf - 1.55)), down = 1 - smooth((due - .34) / .2), hold = up * (1 - down), n = this.time, q = Math.sin(n * 26) * .02 * hold;
    w.yaw = nearest(PI, b.yaw.x); w.yawHz = 2.6; w.look = this.him(1.6, 4); w.headHz = 3.4; w.bend = -.22 * hold + .55 * down; w.long = 1 + .12 * hold - .1 * down; w.shift.y = .35 * hold - .45 * down; w.shiftHz = down > 0 ? 7 : 2.5; w.sway = .12 * Math.sin(n * 1.6) * (1 - hold); w.tilt = .22 * Math.sin(n * 1.6 + 1) * (1 - down);
    for (const h of HANDS) { const s = sideOf(h), a = this.hand(h, s * lerp(lerp(.55, 1.0, up), .5, down), lerp(lerp(-.38 - .2 * tap, .82 + q, up), -.62, down), lerp(lerp(.62, .3, up), .7, down), down > 0 ? 10 : 4, down > 0 ? .6 : .7); a.bend.set(s, -.6, -.2); a.fist = h === 'r' ? .8 : .1; a.wrist = lerp(-.6, .5, up) - .9 * down; } this.feet(.14, -1.17, -.05 * hold, 3, .5); if (down > .2) this.feet(.3, -.98, -.35, 6, .5);
    face.set(-.15, .7, lerp(.55, .2, hold), .18 + .2 * hold); face.shut.r = lerp(.6, .2, hold); if (down > .1) face.set(1, 0, .1, .9);
    // (and with that he is wanted elsewhere: his kite has him up and out of the picture, before anybody but the wire is to be looked at. A cold one he stays and watches)
    if (f.wire?.live && (this.went || due < .42)) { this.went += 1 / 60; const k = clamp(this.went / .46, 0, 1); this.aloft = SKY * k * (.35 + .65 * k); w.shift.y = this.aloft; w.shiftHz = 12; w.shiftDamping = 1; w.hurry = .9; w.long = 1 + .25 * k; w.bend = 0; this.hands(.3, 1.05, .1, 9, .7, [1, .2, -.2], 1); this.feet(.12, -1.25, -.2, 4, .4); face.set(-.2, 1, .1, .8); }
  }
  /** How long ago his kite was called for him (s); and how far over where the rules have him he is by now: it goes there before him. */
  private went = 0; aloft = 0;

  /** Let down out of the sky on its rope, straight down on the side that it is to hang on, and he has been sitting in it all the while. */
  private lounge(dt: number): void {
    const f = this.fight, h = f.hank, w = this.want, face = this.face.want, s = this.side, t = this.t, n = this.time, b = this.body, T = this.tyreAt, boing = this.act === 'boing';
    // (where it is to hang can be told from how far he has got of the half second that the rules take to put him there. It is over that from the first, and all he had to do up there was to sit down)
    if (this.coming && t < .5) {
      const k = smooth(t / .5), o = this.outset, u = clamp(t / FALLS, 0, 1); if (k < 1e-4) o.set(h.x, h.y, h.z);
      else {
        this.rung.set(o.x + (h.x - o.x) / k, o.y + (h.y - o.y) / k - 1.4, o.z + (h.z - o.z) / k); if (!this.hung) { this.hung = true; this.tyre.root.visible = true; this.tyre.cut(); this.rig.cut(); this.scythe.cut(); b.cut(); }
        if (u < 1) { T.x.copy(this.rung); T.x.y += SKY * (1 - u * (.5 + .5 * u)); T.v.set(0, -7, 0); this.tyre.root.position.copy(T.x); }
      }
    } else { this.coming = false; this.rung.set(h.x, h.y - 1.4, h.z); }
    const lands = pulse(t, FALLS, FALLS + .05, FALLS + .1, FALLS + .35) * (this.fresh ? 1 : 0); if (t > .9) this.fresh = false;
    // Kicked, it swings; and then the knot that it all hangs by lets a turn of the wire through, and down it comes with a jerk. (The rules bring it down there in their own time: what it comes to can be told as soon as it has set out.)
    if (boing) { const far = smooth(t / .6), to = this.hungAt + (h.y - this.hungAt) / Math.max(.1, far); if (t < SLIPS) this.rung.y = this.hungAt - 1.4; else { this.rung.y = to - 1.4; if (!this.slipped && to < this.hungAt - .1) { this.slipped = true; this.rope.slips++; this.rope.t = 0; T.v.y -= 5; this.tyreTilt.v += s * 2.4; b.knock(8, -6); this.hatUp.v += 7; this.stage.dust.burst(T.x.x, T.x.y + 2.6, this.stage.z + T.x.z, { count: 9, speed: 3, up: 1, size: .13, life: .5, gravity: 9, spread: .15, along: this.stage.pace, color: 0xffffff, to: 0xb08d57 }); } } }
    const fright = pulse(this.rope.t, 0, .06, .5, .75), wary = pulse(this.rope.t, .5, .7, 1.3, 1.6);
    const r = f.rider; this.seated = true;
    // He likes it there, and he can see everything. And then, over the side of it, he can see a pair of boots.
    const bx = FEET * Math.sin(r.angle) * s, by = this.stage.rider.y, near = !boing && r.flying && r.spin * s > .4 ? smooth((bx - (h.x * s - 6.2)) / 2.6) * smooth((by - (this.rung.y - .9)) / 1.2) : 0; this.alarm += (near - this.alarm) * Math.min(1, dt * 14); const k = this.alarm, rock = Math.sin(n * 1.9), jig = boing ? Math.sin(t * 30) : 0;
    // (in the sack, which is slung across the back of the hole; and up out of it and over the side, to see)
    placeOf(this.tyre.socketNode('seat'), this.stage.carriage, _g); _a.set(0, lerp(.17, .42, k), lerp(.02, .95, k)).applyQuaternion(_q.setFromAxisAngle(Y, this.tyreYaw)).add(_g.p); w.belt.copy(_a); w.hurry = .9; w.yaw = nearest(lerp(this.tyreYaw, -s * 1.3, k), b.yaw.x); w.pitch = lerp(-.62 + .05 * rock, .42, k); w.more = this.tyreTilt.x + .04 * rock; w.tuck = .1; w.bend = lerp(.35, .1, k); w.hz = 4; w.damping = .6; w.twist = s * .2; w.look = this.him(1.5, 4 - 3 * k); w.tilt = s * .15 * (1 - k); w.long = 1 + .05 * jig - .16 * lands;
    for (const q of HANDS) { const e = sideOf(q); if (boing) this.hand(q, e * lerp(.12, .5, .5 + .5 * jig), .1, .55, 9, .6).fist = 0; else { const a = this.hand(q, e * lerp(.2, .55, k), lerp(.44, .05, k), lerp(-.2, .75, k), lerp(4, 8, k), .6); a.bend.set(e, lerp(.5, -.4, k), lerp(.1, -.4, k)); a.fist = 0; } this.foot(q, e * .22, lerp(-.42, -.3, k), .98 + .12 * Math.sin(n * 2.2 + e), 4, .5).bend.set(e * .2, 1, .4); w.foot[q].wrist = .2; w.foot[q].slack = .15; }
    // (whatever happens to other people, that rope is not to do that)
    if (fright > .02 || wary > .4) { const at = this.tyre.root; for (const q of HANDS) { if (fright <= .02 && q === (s > 0 ? 'l' : 'r')) continue; const e = sideOf(q), a = this.hand(q, 0, 0, 0, 11, .8, 'air'); a.at.set(e * .6, 1.28, .35).applyQuaternion(at.quaternion).add(at.position); a.fist = 1; a.slack = 0; a.bend.set(e, -.6, -.2); } w.look = this.eye.copy(this.kiteAt(_d)); w.headHz = 9; w.nod = -.15; w.long = 1 - .12 * fright; w.pitch *= 1 - .7 * fright; }
    face.set(.1, .35, .55, .14); face.lift.r = .8; if (fright > .3) { face.set(-1, 1, 0, .7); face.pop = 1; } else if (wary > .4) { face.set(-.6, .5, .15, .1); face.lift.l = 1; } else if (boing) { face.set(-.2, .9, .6, .5); face.ha = .5; } else if (k > .3) { face.set(-1, 1, 0, .75); face.pop = 1; }
  }
  /** Where he set out from to it, and whether they are still on their way; and whether it has been hung up yet. */
  private readonly outset = v3(); private coming = false; private hung = false; private fresh = false;

  // ---- two sticks and a rag ----

  /** He has nothing left in him but this. Down he comes in among the rider's four lines; it is drawn back over the one shoulder, and stops; and then it goes under him from the one side to the other, low, where it is all to be seen from below, and through the four of
   * them, one after the other; and on up, and through the only thing that he hangs from himself. (`HankKite` has them cut where the blade is, as the rules say that they are.) */
  private sweep(): void {
    const f = this.fight, h = f.hank, w = this.want, face = this.face.want, t = this.t, n = this.time, b = this.body, down = smooth(t / .62), after = t - CUT; this.among = true;
    // (between the two in the middle, and just behind them: `x` is where the rider's bar is, and they run from there to the middle of the road)
    const reachX = 7.8 * Math.sin(f.rider.angle) * .7 - .15, fall = after > 0 ? -7 * after * after - .6 * smooth(after / .2) : 0; w.belt.set(lerp(h.x, reachX, down), lerp(h.y, AMONG.y, down) + fall, lerp(h.z, AMONG.z, down)); w.lean *= 1 - down; w.hurry = .8;
    if (after < 0) {
      // How far round it is (deg, from straight down, + being to his left): off with it, held there, and through. The four of them are as far apart as the rules' four notes are, and that is as fast as it goes.
      const back = lerp(-60, -128, smooth((t - .1) / .5)) - 9 * smooth((t - .72) / .2), go = t - 1.1, at = go < 0 ? lerp(back, -64, clamp((t - .97) / .13, 0, 1) ** 2.2) : go < .39 ? lerp(-64, 27, go / .39 * (1.06 - .06 * go / .39)) : lerp(27, 104, clamp((go - .39) / .13, 0, 1)), a = at * PI / 180, sx = Math.sin(a), cx = Math.cos(a), hold = pulse(t, .62, .74, .95, 1.0); this.swept = clamp((at + 128) / 232, 0, 1);
      if (t > .78 && this.glint > .5 && t < .9) this.glint = 0;
      _a.copy(b.chest.p); this.wield(_a.x + .34 * sx, _a.y - .1 - .3 * cx, _a.z + .6, [sx, -cx, .05], [cx, sx, .03], 'air', at > -100 ? 14 : 7, .85); w.hand.r.bend.set(-1, -.3, -.3); w.hand.l.bend.set(1, -.3, -.3);
      w.yaw = nearest(.3 * sx, b.yaw.x); w.yawHz = 6; w.more = -.2 * sx; w.sway = .26 * sx; w.twist = .5 * sx; w.pitch = .1 * cx; w.bend = .1 + .22 * Math.max(0, cx); w.hz = 5; w.backHz = 6; w.long = 1.02 + .08 * smooth((t - 1) / .15); w.headHz = 7;
      this.foot('l', .3 - .4 * sx, -1.0, .1 + .1 * Math.sin(n * 7), 4, .5); this.foot('r', -.3 - .4 * sx, -1.0, .1 - .1 * Math.sin(n * 7), 4, .5);
      w.look = t < 1 ? this.him(2.6, 4) : this.eye.copy(b.chest.p).add(_a.set(2.4 * sx, -2.2 * cx, 2.2)); w.tilt = .12 * sx; w.nod = -.05; face.set(1, 0, .05, .35 + .5 * smooth((t - 1) / .1)); face.lift.r = .6; if (hold > .5) { face.jaw = .1; face.shut.l = .45; }
    } else {
      // It was all of them. It was, now he comes to look at it, all of them. There is nothing else there to catch hold of.
      const grab = smooth((after - .08) / .14); w.scythe.on = 'away'; w.yaw = nearest(0, b.yaw.x); w.yawHz = 6; w.pitch = .22; w.bend = .2; w.hz = 5; w.long = 1.12; for (const k of HANDS) { const e = sideOf(k), a = this.hand(k, e * lerp(.9, .3, grab), lerp(.5, -.42, grab), lerp(.2, .72, grab), 12, .7); a.fist = grab; a.slack = 0; a.bend.set(e, -.2, -.4); } this.feet(.3, -.95, -.2 + .15 * Math.sin(n * 22), 6, .5);
      w.look = this.eye.copy(b.chest.p).add(_a.set(0, -2, 2.4)); w.headHz = 8; w.nod = -.1; face.set(-1, 1, 0, 1); face.pop = 1; face.hz = 12;
    }
  }
  /** How far the blade has got (0..1); and that he is down there. */
  swept = 0; private among = false;
  /** And that was that. It goes on by itself. */
  private letFly(): void { if (this.toss.on || !this.scythe.root.visible) return; this.toss.p.copy(this.scythe.root.position); this.toss.q.copy(this.scythe.root.quaternion); this.toss.go(9, 12, -2, 1, 2, 10); this.star.visible = false; }

  /** The wind is under his coat. It is the end of him; and then he looks along one arm, and along the other. */
  private fly(): void {
    const f = this.fight, w = this.want, face = this.face.want, b = this.body, t = this.t, n = this.time, r = f.rider, lash = this.act === 'lash', bound = f.bound, a = r.angle, sx = Math.sin(a), cy = Math.cos(a), pull = clamp(r.spin * r.spin * .05, 0, 1), first = this.wasFree && !f.laps && !lash;
    // What hangs from him swings, and he goes with it, a little: over, and round, and down toward it.
    w.more = .42 * sx * (1 - .4 * bound); w.yaw = nearest(.55 * sx, b.yaw.x); w.yawHz = 3; w.pitch = -.16 - .12 * cy; w.roll = 0; w.hz = 2.6; w.damping = .5; w.shift.set(sx * (.45 + .4 * pull), -cy * (.3 + .4 * pull) + .16 * Math.sin(n * 2.2), 0); w.shiftHz = 3; w.shiftDamping = .5; w.wind.set(0, 0, 13); w.flap = 13; w.scythe.on = 'away'; w.sway += .05 * Math.sin(n * 3.3); w.bend = -.12;
    const free = 1 - smooth((bound - .06) / .32), snap = smooth(t / .1) || 1, k = first ? snap : 1, wave = .07 * Math.sin(n * 7.5), blown = pulse(this.gust, 0, .08, .3, .9); this.gust += 1 / 60; this.spreadTo = (free * .92 + .08 * (1 - bound) + .4 * blown * free) * k; w.long += .14 * blown; w.shift.y += .9 * blown;
    for (const h of HANDS) { const s = sideOf(h), lift = s * sx * .12; const q = this.hand(h, s * lerp(.29, 1.23, free), lerp(-.92, -.02 + lift + wave * s, free) - .12 * Math.sin(PI * free), lerp(.08, -.08, free), first && t < .4 ? 11 : 6, first ? .4 : .55); q.bend.set(s * .3, -1 * free, -.6); q.fist = lerp(.8, .15, free); q.slack = .22 * free; }
    this.feet(.16, -1.16, -.1 - .08 * Math.sin(n * 5), 2.4, .35);
    if (lash) { const z = pulse(t, 0, .05, .16, .6); w.long = 1 + .2 * z; w.twist = .5 * z * Math.sin(t * 40); w.nod = -.35 * z; w.look = null; face.set(-.9, 1, 0, 1 - .6 * smooth((t - .2) / .3)); face.pop = z; face.hz = 11; w.headHz = 6; return; }
    if (first && t < 1.15) { const shake = Math.sin(n * 47) * .05; w.look = null; w.nod = -.22 + shake; w.turn = shake; w.long = 1.08; face.set(-1, 1, 0, .95); face.pop = 1; face.ha = .1; face.haHz = 14; w.headHz = 7; return; }
    const at = first ? t - 1.15 : bound ? 9 : t - .2, left = pulse(at, 0, .16, .55, .75), right = pulse(at, .7, .9, 1.3, 1.5), joy = smooth((at - .5) / .9); w.look = this.him(1.2, 5); w.headHz = 4;
    if (left > .02 || right > .02) { w.look = null; w.turn = 1.25 * left - 1.25 * right; w.nod = -.02; } w.tilt = .22 * Math.sin(n * 2.6) * joy; w.nod -= .12 * joy; w.long += .03 * Math.sin(n * 5) * joy;
    if (bound < .3) { face.set(lerp(-.7, -.05, joy), 1, lerp(.02, .5, joy * (.5 + .5 * Math.sin(n * 1.7))), lerp(.3, .62, joy)); face.ha = .3 * joy; face.haHz = 3.2; face.pop = 1 - joy; } else { face.set(.8, .1, .2, .3); face.slant.r = -.2; w.twist += .3 * Math.sin(n * 13) * pulse(t % 1.7, .5, .7, 1.1, 1.4); w.nod += .12; }
  }
  private spreadTo = 0; /** Since the wind last got under it (s). */ private gust = 9;

  /** Off the end of it like a top. What was round him comes off him as he goes, and his arms come out. */
  private thrown(): void {
    const f = this.fight, w = this.want, face = this.face.want, u = clamp(f.thrown / THROWN, 0, 1), t = f.thrown, P = this.stage.pole, open = smooth((u - .3) / .3), end = smooth((u - .82) / .18);
    // From where he was let go of to the top of his pole, over the world: that stands still, and the rider is running after it.
    const wx = lerp(this.throwFrom.x, P.x, u), wy = lerp(this.throwFrom.y, POLE_TOP + 1.3 - 1.16, u) + 5.2 * 4 * u * (1 - u) * .5, wz = lerp(this.throwFrom.z, P.z + POST, u); w.belt.set(wx, wy, wz - this.stage.z); w.lean = 0; w.shift.set(0, 0, 0); w.shiftHz = 12;
    const lean = (1 - end) * smooth(t / .2) * .55, a = t * 7.5; w.more = -Math.sin(a) * lean - .25 * (1 - end); w.pitch = Math.cos(a) * lean; w.hz = 7; w.damping = .8; w.yaw = lerp(this.yaw0, nearest(-.4, this.yaw0) - TURN * 3, u < .5 ? lerp(u * .9, u, u * 2) : 1 - (1 - u) ** 1.7 * 1.624); w.yawHz = 14; w.yawDamping = 1; w.scythe.on = 'away'; w.wind.set(0, 0, 6); w.flap = 14;
    this.hands(lerp(.3, 1.15, open), lerp(-.92, .12, open), lerp(.08, 0, open), 7, .6, [.3, -1, -.4], .1); this.feet(lerp(.1, .5, open), -1.1, 0, 5, .5); this.spreadTo = .35 * open; w.long = 1.1 - .04 * open; w.look = null; w.nod = -.2; face.set(-1, 1, 0, 1); face.pop = 1; face.spin = 1.5 * (1 - end);
  }

  /** Home. It goes up the back of his coat, as it always did. */
  private home(): void {
    const w = this.want, face = this.face.want, t = this.t, n = this.time, P = this.stage.pole, p = this.perched, sigh = this.sighed, down = smooth(t / .22), ring = Math.exp(-t * 2.6) * smooth(t / .05), hum = Math.sin(t * TURN * 6.4) * ring;
    const socket = lerp(POLE_TOP, POLE_TOP - .98, backOut(down)); w.belt.set(P.x, socket + .14, P.z - this.stage.z + POST); w.lean = 0; w.yaw = nearest(-.38, this.body.yaw.x); w.yawHz = 6; w.shiftHz = 12; w.scythe.on = 'away'; w.wind.set(.6, 0, 1.5); w.flap = 2.4; w.more = .3 * hum; w.sway = -.45 * hum; w.hz = 14; w.damping = .8; w.backHz = 12; w.long = 1 - .3 * pulse(t, 0, .04, .06, .3) + .16 * pulse(t, .12, .26, .3, .6); this.spreadTo = 0;
    // The one arm takes a crow, and then the other; and his head the third.
    const right = p > .1 && p < 90 ? Math.exp(-(p - .1) * 3.5) * Math.cos((p - .1) * 15) * .22 + .05 : 0, left = p > .5 && p < 90 ? Math.exp(-(p - .5) * 3.5) * Math.cos((p - .5) * 15) * .2 + .05 : 0, limp = smooth((t - .5) / .6);
    for (const h of HANDS) { const s = sideOf(h), dip = h === 'l' ? left : right, a = this.hand(h, s * 1.2, -.02 - .1 * limp - dip - s * .25 * hum, -.06, 9, .6); a.bend.set(0, -1, -.3); a.fist = .1; a.slack = .12; a.wrist = -.4 * limp; } this.feet(.13, -1.17, .02, 2, .3);
    // He tries his face on them. It does not take. And then there is nothing for it.
    const out = smooth((sigh > 90 ? -1 : sigh - .55) / .9), up = pulse(sigh > 90 ? -1 : sigh, 0, .5, .6, 1.1), glare = pulse(p > 90 ? -1 : p, .22, .42, .95, 1.35), hat = p > .95 && p < 90 ? Math.exp(-(p - .95) * 4) * Math.cos((p - .95) * 17) * .2 : 0; w.look = null; w.headHz = 5; w.headDamping = .5;
    w.nod = .62 * limp * (1 - glare) - .7 * hum * .4 + .28 * out - .55 * up + .1 * Math.sin(n * 1.1) * limp + hat; w.turn = -.72 * glare + .12 * Math.sin(n * .6) * limp + (sigh < 90 ? .42 * pulse(sigh, .6, .75, 1.15, 1.6) : 0); w.tilt = .3 * hum + .16 * limp * (1 - glare); w.long += .09 * up - .1 * out; w.bend = -.12 * up + .2 * out;
    face.set(-.55, .5, .4, .2); if (t < .6) { face.set(-.8, 1, 0, .5 + .5 * Math.sin(t * 60)); face.pop = 1 - smooth((t - .3) / .3); face.spin = 2; } else if (glare > .3) { face.set(1, 0, .15, .3); face.ha = .15; face.haHz = 9; } if (sigh < 90) { face.set(lerp(-.5, -.95, out), lerp(.9, .3, out), lerp(.5, .72, out), .5 * up + .1); face.hz = 3; }
  }

  // ------------------------------------------------------------------ his things --

  /** Where the scythe is: on his back, or where he wants it. It is heavier than he is: it is late, and it goes past. */
  private mow(dt: number, w: Want): void {
    const c = w.scythe, b = this.body, root = this.scythe.root; if (this.toss.on) { this.toss.step(dt, this.stage.pace); return; } if (c.on === 'away') return;
    const back = c.on === 'back', slung = this.act === 'conduct' || this.act === 'struck' && this.fight.lost === 7 ? ASIDE : SLUNG; b.place(back ? slung.at : c.at, back ? 'chest' : c.from, _a); b.way(back ? slung.shaft : c.shaft, back ? 'chest' : c.from, _b).negate(); b.way(back ? slung.blade : c.blade, back ? 'chest' : c.from, _c); turned(_b, _c.cross(_b), _r);
    b.belt.in(_a); _r.premultiply(_q.copy(b.belt.q).conjugate()); const snap = b.fresh; if (snap) { this.grip.set(_a); this.blade.set(_r); }
    else if (!w.still) { if (!back && c.hz < 8) b.late(dt, .7, this.grip.v); _d.copy(this.grip.x); this.grip.step(_a, back ? 7 : c.hz, back ? .8 : c.damping, dt); const l = _d.sub(this.grip.x).length(); if (l > .5) this.grip.x.addScaledVector(_d, 1 - .5 / l); this.blade.step(_r, back ? 6 : c.hz * .85, back ? .8 : c.damping, dt); }
    const place = (): void => { root.position.copy(this.grip.x); b.belt.out(root.position); root.quaternion.copy(b.belt.q).multiply(this.blade.x); this.held.a.copy(root.position); this.held.b.copy(this.lower).applyQuaternion(root.quaternion).add(root.position); this.held.axis.copy(Y).applyQuaternion(root.quaternion); }; place();
    // (it is never further off than his arms are long)
    if (!back) { let moved = false; for (const h of HANDS) { const by = w.hand[h].hold; if (!by) continue; _a.copy(by === 2 ? this.held.b : this.held.a); _b.set(sideOf(h) * .22, .02, 0); b.chest.out(_b); _a.sub(_b); const l = _a.length(); if (l > ARM) { _a.multiplyScalar((ARM - l) / l).applyQuaternion(_q.copy(b.belt.q).conjugate()); this.grip.x.add(_a); moved = true; } } if (moved) place(); }
  }

  /** So much straw as there is in him; and what goes out of him, goes. */
  private dress(dt: number): void {
    const { rig, body: b, fight: f } = this;
    for (const part of PARTS) { const own = strawIn(part, f.lost), to = part === 'chest' || part === 'belly' ? Math.max(this.puff, own) : own, is = this.full.get(part) ?? 1, k = is + clamp(to - is, -dt / .14, dt / .2); this.full.set(part, k); rig.stuff(part, k); if (k > 1) for (const bone of part === 'chest' ? ['chest_vol'] : ['belly_vol', 'pelvis_vol']) { const b = rig.bone(bone).scale, big = 1 + (k - 1) * (bone[0] === 'b' ? .95 : .6); b.x *= big; b.z *= big; } } b.fill();
    // (with a pumpkin over it his hair lies flat)
    if (this.cap.root.visible && !this.capFly.on) rig.bone('head_vol').scale.x *= .86;
    this.spread.step(this.spreadTo, 4.2, .34, dt); if (this.act !== 'kite' && this.act !== 'lash' && this.act !== 'thrown') this.spreadTo = 0; const k = clamp(this.spread.x, 0, 1.3); if (k > .01) rig.spread(k); b.sides(k);
    if (this.pour > 0 && dt > 0) { const at = this.emptied === 'none' ? f.lost === 3 || f.lost === 6 || f.lost === 9 ? 'collar' : f.lost === 4 ? 'cuff_l' : f.lost === 5 ? 'cuff_r' : 'belly' : `trouser_${this.emptied as Hand}`; placeOf(rig.socketNode(at), this.stage.carriage, _f); this.stage.straw.burst(_f.p.x, _f.p.y, this.stage.z + _f.p.z, { count: this.act === 'capped' || this.act === 'cut' ? 1 : this.pour > .6 ? 4 : 2, speed: 2.4, up: .6, size: this.act === 'capped' || this.act === 'cut' ? .08 : .16, life: 1.1, gravity: 7, spread: .12, along: this.stage.pace * .75, color: 0xf0cf5a, to: 0xb98f3a }); }
  }

  /** On his head, and on his belt. */
  private wear(dt: number): void {
    const { hat: H, cap: C, body: b, fight: f } = this, up = clamp(-b.nod.v * .02 - b.speed.y * .003, -.03, .14);
    if (this.hatFly.on) this.hatFly.step(dt, this.stage.pace); else if (H.root.visible) { const y = this.hatUp.step(up, 3.2, .34, dt), tip = this.hatTip.step(-.04 + this.brim - b.nod.v * .012, this.brim ? 5 : 3.6, .3, dt), roll = this.hatRoll.step(-.06 + b.tilt.v * .012, 3.6, .3, dt); if (y < 0) { this.hatUp.x = 0; this.hatUp.v = Math.max(0, -this.hatUp.v * .3); } H.root.position.set(0, Math.max(0, y) - SUNK * this.low, SUNK * this.low); H.root.quaternion.setFromAxisAngle(X, -clamp(tip, -.5, .5) + .62 * this.low).multiply(_q.setFromAxisAngle(Z, clamp(roll, -.5, .5))); if (f.lost >= HATLESS) this.lose(f.lost); }
    if (this.capFly.on) this.capFly.step(dt, this.stage.pace); else if (C.root.visible) { const y = this.capUp.step(0, 5, .32, dt); C.root.position.set(0, Math.max(-.06, y), 0); C.root.quaternion.setFromAxisAngle(Z, .1 * Math.sin(this.time * 9) * clamp(Math.abs(this.capUp.v) * .3, 0, 1)); }
    // (it turns as the wire is let out, or taken in)
    this.spun += (this.act === 'wind' || this.act === 'wound' ? 14 : this.act === 'draw' ? -16 * (1 - smooth(this.t / .7)) : clamp(b.speed.y * 2, -14, 14)) * dt; this.reel.root.position.set(0, 0, 0); this.reel.root.quaternion.setFromAxisAngle(Y, this.spun);
  }

  /** His plank. When he is off it, it follows him about under the wheat; it knows that he will be back. */
  private board(dt: number): void {
    const f = this.fight, b = this.body, P = this.plank.root, n = this.time, on = (this.act === 'ride' || this.act === 'post' || this.act === 'notice' || this.act === 'cheer') && f.hank.y < 4.2 && !f.cut, x = on ? b.belt.p.x : this.wide(this.deckX || 6); this.deckX += (x - this.deckX) * Math.min(1, dt * (on ? 40 : 3)); const load = on ? smooth((3.2 - f.hank.y) / 1.2) : 0;
    this.deckY.step(on ? this.ears(this.deckX) + .05 * Math.sin(n * 4.7) + .03 * Math.sin(n * 11.3) - .05 * load : -1.6, on ? 3.4 : 1.4, .45, dt); const vx = clamp(b.speed.x, -12, 12), roll = this.deckRoll.step(on ? -vx * .05 - Math.sin(n * 1.7) * .05 : 0, 3, .45, dt), pitch = this.deckPitch.step(.13 + .05 * Math.sin(n * 4.7 + 1), 3, .4, dt);
    // (never where he is not going to be: it comes up out of the wheat there, and he comes down on it)
    this.deckZ += ((this.act === 'cheer' ? f.hank.z : Math.min(f.hank.z, this.rideZ)) - this.deckZ) * Math.min(1, dt * 9); this.deck.p.set(this.deckX, this.deckY.x, this.deckZ); this.deck.q.setFromAxisAngle(Y, this.deckYaw.step((this.act === 'ride' ? clamp(this.deckX / 5, -1, 1) * (f.lost >= 2 ? .95 : .5) : 0) - vx * .035, 2.4, .6, dt)).multiply(_q.setFromAxisAngle(X, pitch)).multiply(_q.setFromAxisAngle(Z, roll)); P.position.copy(this.deck.p); P.quaternion.copy(this.deck.q); const seen = this.deckY.x > -1 && !f.cut; if (seen && !P.visible) this.plank.cut(); P.visible = seen;
    if (on && dt > 0 && load > .5) { this.pathed -= dt; if (this.pathed < 0) { this.pathed = .05; this.stage.straw.burst(this.deckX, EARS - .1, this.stage.z + this.deck.p.z + 1.1, { count: 2, speed: 2.2, up: 2.6, size: this.act === 'post' || this.act === 'notice' ? .08 : .15, life: .6, gravity: 10, spread: .3, along: this.stage.pace * .5, x: -vx * .3, color: f.stop === 1 ? 0xa58a4a : 0xf0cf5a, to: f.stop === 1 ? 0x6a4a34 : 0xb98f3a }); } }
  }
  private pathed = 0;

  /** The tyre: it hangs from what he hung from, and swings; and when he is out of it, it is let go. */
  private swing(dt: number): void {
    const root = this.tyre.root, T = this.tyreAt; if (this.tyreDrop.on) { this.tyreDrop.step(dt, this.stage.pace); return; } if (!root.visible) return;
    if (this.act === 'tyre' || this.act === 'boing') { if (this.hung && !(this.coming && this.t < FALLS)) T.step(this.rung, 1.7, .34, dt); this.tyreTilt.step(0, 1.1, .22, dt); root.position.copy(T.x); root.quaternion.setFromAxisAngle(Z, this.tyreTilt.x + .03 * Math.sin(this.time * 1.9)).multiply(_q.setFromAxisAngle(X, .05 * Math.sin(this.time * 1.3))).multiply(_q.setFromAxisAngle(Y, this.tyreYaw + .1 * Math.sin(this.time * .7))); }
    else { this.tyreDrop.p.copy(T.x); this.tyreDrop.q.copy(root.quaternion); this.tyreDrop.go(this.side * 1.5, 0, -1, .5, .3, -this.side * 1.4); }
  }
}
/** How far round the tyre is turned, for him to have the rider before him as he sits in it (rad); and how long after a kick the rope of it slips (s). */
const SAT_ROUND = 1.15, SLIPS = .26;
/** What he does hung on his wire with nothing else to say how he hangs. */
const LEANS: ReadonlySet<Act> = new Set<Act>(['post', 'whirl', 'sling', 'serve', 'return', 'swipe', 'capped', 'conduct', 'gloat', 'cheer']);
/** How far round he is turned for his face to be to the lens, out where he is sent by a pair of boots (rad); and how far down and forward his hat goes when there is not the head to hold it up (m). */
const TO_LENS = .58, SUNK = .13;
/** How far up he is when he is out of the picture (m), and how long the tyre is on its way down from there (s). */
const SKY = 14, FALLS = .4;
/** When the last of the lines is through, and his own with it (s into the act: the rules' 'twang'); and where he hangs to do that, in among them (m). */
const CUT = 1.62, AMONG = { y: 8.2, z: -2.2 } as const;
/** How far his shoulder may be from what he holds (m); how high his pole is, and how far before the middle of it he hangs: it is stout, and both his sticks are let into the front of it. */
const ARM = 1.42, POLE_TOP = 3.1, POST = .33;
