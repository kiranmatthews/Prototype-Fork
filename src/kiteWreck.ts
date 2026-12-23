import * as THREE from 'three';
import { kiteDramaElasticity } from './animation/elasticity';
import { SkaterRagdollRig } from './character/skaterRagdollRig';
import type { BreakApartStyle } from './character/breakApart';
import type { KiteFatal } from './kiteDrama';
import { KITE_JOINTS, KitePicture, KitePuppet, KiteSpring, deckDip, kiteStance, type KiteStance } from './kitePuppet';
import type { KiteStageFrame, KiteStageHost } from './kiteStage';
import type { KiteTowVisual } from './kiteTowVisual';

const UP = new THREE.Vector3(0, 1, 0);
const GRAVITY = 24;
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const smooth = (x: number): number => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
/** Where each limb begins among the joints, three to a limb: arms and then legs, right and left. */
const LIMB = (['shoulder-right', 'shoulder-left', 'hip-right', 'hip-left'] as const).map(name => KITE_JOINTS.indexOf(name));

// Whole figures, his front to +Z and his crown up. Outward is + on both sides (see kiteStance).
const POSES = {
  /** Arms flung at whatever is coming. */
  brace: kiteStance({ spine: [-.15, 0, 0], arms: [-2.1, 0, .45], elbows: [-.45, 0, 0], legs: [-.5, 0, .2], knees: [.75, 0, 0], head: [-.2, 0, 0] }),
  /** Flat to a wall: a star with its face in it. */
  splat: kiteStance({ spine: [-.06, 0, 0], arms: [-.12, 0, 2.18], elbows: [-.28, 0, .10], wrists: [-.35, 0, 0], legs: [-.08, .35, .66], knees: [.42, 0, 0], feet: [.55, 0, .1], neck: [-.1, .35, 0], head: [-.12, .85, 0] }),
  slide: kiteStance({ spine: [.02, 0, 0], arms: [-.1, 0, 2.72], elbows: [-.15, 0, 0], wrists: [-.3, 0, 0], legs: [-.95, .5, .80], knees: [1.75, 0, 0], feet: [.35, 0, 0], neck: [-.15, .3, 0], head: [-.2, .8, .1] }),
  frog: kiteStance({ spine: [.10, 0, 0], arms: [-.1, 0, 2.55], elbows: [-.55, 0, 0], legs: [-1.65, .5, .90], knees: [2.35, 0, 0], feet: [.1, 0, 0], neck: [-.2, .2, 0], head: [-.25, .6, .15] }),
  supine: kiteStance({ spine: [-.10, 0, 0], arms: [.1, 0, 1.45], elbows: [-.35, 0, 0], legs: [-.10, .2, .42], knees: [.30, 0, 0], feet: [.5, 0, 0], head: [-.15, .5, 0] }),
  /** Feet stopped, the rest of him not. */
  whip: kiteStance({ spine: [.30, 0, 0], chest: [.20, 0, 0], arms: [-2.35, 0, .16], elbows: [-.1, 0, 0], legs: [-.35, 0, .1], knees: [.15, 0, 0], neck: [-.35, 0, 0], head: [-.45, 0, 0] }),
  /** Towed flat out through the air. */
  super: kiteStance({ spine: [-.26, 0, 0], chest: [-.18, 0, 0], arms: [-2.85, 0, .10], elbows: [-.06, 0, 0], legs: [.30, 0, .22], knees: [.55, 0, 0], feet: [.7, 0, 0], neck: [-.35, 0, 0], head: [-.35, 0, 0] }),
  scorpion: kiteStance({ spine: [-.42, 0, 0], chest: [-.22, 0, 0], arms: [-2.5, 0, .50], elbows: [-.35, 0, 0], legs: [.95, 0, .30], knees: [1.35, 0, 0], feet: [.7, 0, 0], neck: [-.45, 0, 0], head: [-.3, .2, 0] }),
  prone: kiteStance({ spine: [-.04, 0, 0], arms: [-2.15, 0, .95], elbows: [-.75, 0, 0], legs: [.03, .1, .36], knees: [.12, 0, 0], feet: [.9, 0, 0], neck: [-.1, .3, 0], head: [-.05, .8, 0] }),
  /** Head down in the sand. */
  plough: kiteStance({ spine: [.10, 0, 0], arms: [-2.7, 0, .22], elbows: [-.1, 0, 0], legs: [.45, 0, .24], knees: [.75, 0, 0], feet: [.6, 0, 0], neck: [.2, 0, 0] }),
  buried: kiteStance({ spine: [.02, 0, 0], arms: [-1.9, 0, .95], elbows: [-1.1, 0, 0], legs: [-.12, 0, .30], knees: [.25, 0, 0], feet: [.3, 0, 0] }),
  /** Spun: everything as far out as it goes. */
  star: kiteStance({ spine: [-.15, 0, 0], arms: [.1, 0, 1.62], elbows: [-.12, 0, 0], legs: [-.1, 0, .72], knees: [.25, 0, 0], neck: [-.3, 0, 0], head: [-.3, 0, 0] }),
  /** On his back and still going round: legs up and open, chin in. */
  whirl: kiteStance({ spine: [.16, 0, 0], chest: [.14, 0, 0], arms: [.1, 0, 1.50], elbows: [-.35, 0, 0], legs: [-.72, 0, .62], knees: [.55, 0, 0], feet: [.4, 0, 0], neck: [.30, 0, 0], head: [.20, 0, 0] }),
  drag: kiteStance({ spine: [.12, 0, 0], arms: [-1.7, 0, .55], elbows: [-.55, 0, 0], legs: [.40, 0, .24], knees: [.55, 0, 0], feet: [.7, 0, 0], neck: [-.2, 0, 0], head: [-.25, 0, 0] }),
  /** Under it: arms over his head, then as flat as the road. */
  cower: kiteStance({ spine: [.45, 0, 0], chest: [.25, 0, 0], arms: [-2.6, 0, .55], elbows: [-1.25, 0, 0], legs: [-1.5, 0, .4], knees: [2.2, 0, 0], feet: [-.5, 0, 0], neck: [.35, 0, 0] }),
  flat: kiteStance({ arms: [0, 0, 2.05], elbows: [0, 0, -.35], wrists: [0, 0, .2], legs: [0, .7, .52], knees: [0, 0, -.12], feet: [1.0, 0, 0], head: [0, 1.2, 0] }),
  /** Hung by both hands, and by one. */
  hang: kiteStance({ spine: [-.12, 0, 0], arms: [-2.95, 0, .12], elbows: [-.05, 0, 0], legs: [-.25, 0, .12], knees: [.40, 0, 0], feet: [.6, 0, 0], neck: [-.3, 0, 0], head: [-.4, 0, 0] }),
  drop: kiteStance({ spine: [.32, 0, 0], chest: [.1, 0, 0], arms: [-2.25, 0, .80], elbows: [-.30, 0, 0], legs: [-1.05, 0, .40], knees: [.75, 0, 0], feet: [.4, 0, 0], neck: [.1, 0, 0] }),
  /** Off his balance: arms out for something that is not there. */
  tip: kiteStance({ spine: [-.1, 0, 0], arms: [-.5, 0, 1.5], elbows: [-.35, 0, 0], legs: [-.35, 0, .25], knees: [.6, 0, 0], head: [-.1, 0, 0] }),
  /** Folded round what hit him. */
  fold: kiteStance({ spine: [.75, 0, 0], chest: [.5, 0, 0], arms: [-1.45, 0, .22], elbows: [-.15, 0, 0], legs: [-1.25, 0, .18], knees: [.35, 0, 0], neck: [.3, 0, 0], head: [.2, 0, 0] }),
} satisfies Record<string, KiteStance>;

/**
 * THE END OF A RUN ON A KITE ROUTE, one performance for each way there is to go. A blow is played: what he sees
 * coming, the contact, and what it does to him. Where he is only falling or rolling after that he is given to the
 * game's own ragdoll, and where he comes to bits to its break-up. The deck goes its own way in every one of them.
 *
 * It starts from the last picture of him alive and ends before he is put back on the course. It is a picture only.
 */
export class KiteWreck {
  active = false;
  kind: KiteFatal = 'hit';
  private side = 1; private t = 0; private phase = 0; private since = 0; private seed = 1;
  /** Seconds a part of a performance has run that is not one of its phases. */
  private spent = 0;
  private readonly F = new THREE.Vector3(0, 0, -1); private readonly R = new THREE.Vector3(1, 0, 0);
  // His hips, the way he is turned, and how both are moving.
  private readonly at = new THREE.Vector3(); private readonly v = new THREE.Vector3(); private pace = 0;
  private readonly turn = new THREE.Quaternion(); private readonly spin = new THREE.Vector3();
  private floor = -Infinity; private readonly slope = new THREE.Vector3(0, 1, 0);
  /** How high the road was that he was last on. */
  private road = 0;
  /** Street or sea under the course, where the course itself has nothing. */
  private bottom: { y: number; wet: boolean } | null = null; private wet = false;
  // What he ran into: a point of its face, the way that faces, and how far across he still has to go to be on it.
  private readonly face = new THREE.Vector3(); private readonly n = new THREE.Vector3(); private aside = 0;
  private readonly blow = new THREE.Vector3(); private aloft = false;
  private press: THREE.Box3 | null = null;
  /** His feet when he trips: where they stopped and how they stood, how far along the way over, and how far loose. */
  private readonly feet = [new THREE.Vector3(), new THREE.Vector3()]; private readonly soles = [new THREE.Quaternion(), new THREE.Quaternion()];
  private readonly crept = [0, 0]; private readonly loose = [0, 0]; private readonly atWas = new THREE.Vector3();
  /** The top of what he tripped on, and how deep that is; how far the lines fetch him back up; where he hangs by one hand. */
  private top = 0; private deep = 0; private fetch = 0; private readonly grip = new THREE.Vector3();
  /** Spun like a top: which way he is facing and how fast that goes round. */
  private heading = 0; private whirl = 0;
  // Each joint is sprung to where the performance wants it, so a blow runs out along him and he comes to rest.
  private readonly turns = KITE_JOINTS.map(() => new THREE.Quaternion());
  private readonly rates = KITE_JOINTS.map(() => new THREE.Vector3());
  private readonly homes = KITE_JOINTS.map(() => new THREE.Vector3()); private readonly own = KITE_JOINTS.map(() => new THREE.Vector3());
  private goal: KiteStance = POSES.brace; private rate = 14; private damping = .6;
  private readonly torso = new KiteSpring(30, .34); private readonly arm = [new KiteSpring(26, .4), new KiteSpring(26, .4)];
  private readonly leg = [new KiteSpring(26, .4), new KiteSpring(26, .4)]; private readonly skull = new KiteSpring(34, .36);
  private long = { torso: 0, arms: [0, 0], legs: [0, 0], skull: 0 };
  // The bar and the hands still on it.
  private readonly held = [true, true]; private flown = false;
  /** Is each foot set on his deck? */
  private readonly stood = [false, false];
  /** How each limb was last drawn; whether it had hold of the bar, or stood on the deck, then; and, when that has just
   * changed, how it was drawn before and how much of that is still in it. */
  private readonly limbWas = LIMB.map(() => [0, 1, 2].map(() => new THREE.Quaternion())); private readonly on = [true, true, false, false];
  private readonly limbFrom = LIMB.map(() => [0, 1, 2].map(() => new THREE.Quaternion())); private readonly seam = [0, 0, 0, 0]; private readonly seamFor = [.1, .1, .1, .1];
  private readonly bar = new THREE.Vector3(); private readonly barTurn = new THREE.Quaternion(); private readonly kiteFrom = new THREE.Vector3();
  private readonly hipsFrom = new THREE.Vector3();
  private readonly palms = [new THREE.Vector3(), new THREE.Vector3()];
  // The deck, while it is still this picture's to move.
  private deckGone = false; private readonly deckAt = new THREE.Vector3(); private readonly deckTurn = new THREE.Quaternion();
  private readonly deckV = new THREE.Vector3(); private deckLow: { y: number; wet: boolean } | null = null; private sought = false; private deckIn = false;
  private rag: SkaterRagdollRig | null = null; private limp = false; private readonly root = new THREE.Vector3(); private down = false;
  private readonly rest = new THREE.Vector3(); private readonly restTurn = new THREE.Quaternion();
  private broken = false; private breaking: { style: BreakApartStyle; velocity: THREE.Vector3 } | null = null;
  private readonly scratch = new THREE.Vector3(); private readonly s2 = new THREE.Vector3(); private readonly s3 = new THREE.Vector3();
  private readonly q1 = new THREE.Quaternion(); private readonly q2 = new THREE.Quaternion();

  constructor(private readonly host: KiteStageHost, private readonly picture: KitePicture) {}

  get diagnostics() {
    return { active: this.active, kind: this.kind, phase: this.phase, age: this.t, limp: this.limp, hips: this.at.toArray(), held: [...this.held], broken: this.broken };
  }
  reset(): void {
    this.restore(); this.rag?.clear();
    this.active = this.limp = this.broken = false; this.press = null; this.breaking = null;
  }
  /** Before the rider himself is put back. */
  restore(): void { if (this.limp) this.rag?.restore(); }

  /** (called between two pictures: the rider is as the game has him) */
  begin(rider: KitePuppet, kind: KiteFatal, side: number, velocity: THREE.Vector3, origin: THREE.Vector3 | null): boolean {
    const p = this.picture, kite = this.host.kite();
    if (!p.ready || !kite) return false;
    const own = this.host.homes();
    rider.joints.forEach((node, i) => this.own[i].copy(own.get(node) ?? node.position));
    this.active = true; this.kind = kind; this.side = side || (this.seed & 1 ? 1 : -1);
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    this.t = this.phase = this.since = this.spent = this.heading = this.whirl = 0;
    this.limp = this.down = this.broken = this.flown = this.deckGone = this.aloft = this.wet = this.deckIn = false; this.bottom = this.deckLow = null; this.breaking = null;
    this.F.copy(p.forward); this.R.copy(p.right);
    this.at.copy(p.hipsAt); this.hipsFrom.copy(p.hipsAt); this.v.copy(velocity); this.pace = Math.hypot(velocity.x, velocity.z);
    this.turn.copy(p.bodyTurn); this.spin.set(0, 0, 0);
    p.turns.forEach((q, i) => { this.turns[i].copy(q); this.rates[i].set(0, 0, 0); this.homes[i].copy(p.places[i]); });
    for (const s of [this.torso, ...this.arm, ...this.leg, this.skull]) s.stop();
    this.long = { torso: 0, arms: [0, 0], legs: [0, 0], skull: 0 };
    this.deckAt.copy(p.boardAt); this.deckTurn.copy(p.boardTurn); this.road = p.boardAt.y;
    this.held[0] = this.held[1] = true;
    if (kite.hangingHand !== null) this.held[1 - kite.hangingHand] = false;
    this.stood[0] = this.stood[1] = kind === 'balance';
    for (let i = 0; i < 4; i++) {
      this.on[i] = i > 1 ? this.stood[i - 2] : this.held[i] && p.off[i] < .5; this.seam[i] = 0;
      // (one that is on the wall already is not put back on the bar to be torn off it)
      if (kind === 'scrape' && i < 2) this.held[i] = this.on[i];
      this.limbWas[i].forEach((q, k) => q.copy(p.turns[LIMB[i] + k]));
    }
    this.bar.copy(p.barAt); this.barTurn.copy(p.barTurn);
    this.kiteFrom.copy(kite.root.position);
    this.sought = kind === 'fall'; this.look(.6);
    // (a fall can end just under the surface of what he fell into)
    if (kind === 'fall' && this.at.y - this.floor > 4) { this.bottom = this.host.below(this.at.clone().addScaledVector(UP, 2.5)); this.look(.6); }
    this.press = null; this.blow.copy(this.F).multiplyScalar(-1);
    const from = this.scratch.copy(p.boardAt);
    if (kind === 'crush') {
      const box = this.host.press(from);
      // Run into the side of one that is already down, it is only another wall.
      if (box && box.min.y > from.y + .55) this.press = box; else this.kind = 'wall';
    }
    this.aside = 0;
    if ((this.kind === 'wall' || this.kind === 'trip') && !this.meet(from) && this.kind === 'wall') this.beside(from);
    if (this.kind === 'trip') this.measure();
    if (this.kind === 'scrape') {
      this.n.copy(this.R).multiplyScalar(this.side);
      const hit = this.host.wall(from.clone().addScaledVector(this.n, .6), from.clone().addScaledVector(this.n, -2.2), .8, 1.3);
      if (hit && hit.normal.dot(this.n) > .6) { this.face.copy(hit.point); this.n.copy(hit.normal).setY(0).normalize(); }
      else this.face.copy(from).addScaledVector(this.n, -.46);
    }
    if (origin) this.blow.copy(from).sub(origin).setY(0);
    if (this.kind === 'hit' && (!origin || this.blow.lengthSq() < .02)) this.blow.copy(this.R).multiplyScalar(this.side).addScaledVector(this.F, -.5);
    this.blow.normalize();
    return true;
  }

  /** The face ahead of him. He may only have caught the end of it: `aside` is how far across his chest has to go to be on it. */
  private meet(from: THREE.Vector3): boolean {
    const trip = this.kind === 'trip', point = new THREE.Vector3(), normal = new THREE.Vector3();
    const cast = (x: number, reach: number): boolean => {
      const at = from.clone().addScaledVector(this.R, x);
      const hit = this.host.wall(at.clone().addScaledVector(this.F, -.7), at.addScaledVector(this.F, reach), trip ? .12 : .5, trip ? .35 : 1.35);
      if (!hit || hit.normal.dot(this.F) > -.3) return false;
      point.copy(hit.point); normal.copy(hit.normal).setY(0).normalize();
      return true;
    };
    this.n.copy(this.F).multiplyScalar(-1); this.face.copy(from).addScaledVector(this.F, .8);
    const caught = [0, -.2, .2, -.4, .4, -.6, .6, -.8, .8].find(x => cast(x, 1.3)) ?? (cast(0, 3.2) ? 0 : null);
    if (caught === null) return false;
    this.face.copy(point); this.n.copy(normal);
    const on = (x: number): boolean => cast(x, 3.2) && normal.dot(this.n) > .8 && Math.abs(point.sub(this.face).dot(this.n)) < .3;
    let low = caught, high = caught;
    while (low > caught - 1.5 && on(low - .1)) low -= .1;
    while (high < caught + 1.5 && on(high + .1)) high += .1;
    const now = this.s2.copy(this.at).sub(from).dot(this.R);
    // (only as far as that takes: past the end of a wall is where he can still be seen)
    this.aside = (high - low > .5 ? clamp(now, low + .12, high - .12) : (low + high) / 2) - now;
    return true;
  }
  /** How high what he tripped on is, and how far it goes on: he has to go over all of it. */
  private measure(): void {
    const foot = this.face.clone().setY(this.road), lid = this.scratch.copy(foot).addScaledVector(this.n, -.25);
    const over = this.host.ground(lid.x, lid.z, this.road + 1.25), near = foot.clone().addScaledVector(this.n, .5), past = lid.clone();
    let high = 0;
    if (over && over.y > this.road + .08) high = over.y - this.road;
    // (the top of a wall is no ground of the course's: that is felt for)
    else for (let h = .1; h < 1.3 && this.host.wall(near, past, h, h + .02); h += .04) high = h + .04;
    this.top = this.road + (high || .3);
    const back = this.host.wall(foot.clone().addScaledVector(this.n, -7), past, Math.max(.05, high - .12), Math.max(.1, high - .06));
    this.deep = back && back.normal.dot(this.n) < -.5 ? this.s2.copy(back.point).sub(foot).dot(this.n) * -1 : high ? 7 : 0;
  }
  /** And until he is, that is what is under him. */
  private lookOver(above: number): void {
    this.look(above);
    const gone = -this.s2.copy(this.at).sub(this.face).dot(this.n);
    if (gone > 0 && gone < this.deep + .1 && this.at.y > this.top - .1) { this.floor = Math.max(this.floor, this.top); this.wet &&= this.floor < this.top; }
  }
  /** There is nothing ahead of him: it was the side of what he was already against, so he goes along that. */
  private beside(from: THREE.Vector3): void {
    let near = 1.3;
    for (const side of [1, -1]) {
      // (he is drawn hard up against it, so from well clear of it)
      const hit = this.host.wall(from.clone().addScaledVector(this.R, .6 * side), from.clone().addScaledVector(this.R, -1.3 * side), .5, 1);
      const off = hit && hit.normal.dot(this.R) * side > .6 ? Math.abs(this.s2.copy(hit.point).sub(from).dot(this.R)) : near;
      if (off < near) { near = off; this.side = side; this.kind = 'scrape'; }
    }
  }
  /** What is under him now. */
  private look(above = .5): void {
    const under = this.under(this.at.x, this.at.z, this.at.y + above);
    this.floor = under ? under.y : -Infinity;
    if (under) this.slope.copy(under.normal); else this.slope.copy(UP);
  }
  private under(x: number, z: number, from: number): { y: number; normal: THREE.Vector3; mesh?: THREE.Object3D } | null {
    const hit = this.host.ground(x, z, from);
    // (asked once, as soon as the course has nothing under him)
    if (!hit && !this.sought) { this.sought = true; this.bottom = this.host.below(new THREE.Vector3(x, from, z)); }
    const low = this.bottom;
    this.deckLow ??= low; this.wet = !hit && !!low?.wet;
    return hit ?? (low && low.y < from ? { y: low.y, normal: UP } : null);
  }
  /** Down on water instead of on the road. */
  private drowned(lie: number): boolean {
    if (!this.wet || this.at.y > this.floor + lie) return false;
    this.splash(this.at); this.floor = -Infinity;
    return true;
  }
  /** Into the sea, and that is the last of him. */
  private splash(at: THREE.Vector3): void {
    this.spray(at, this.bottom!.y, 1);
    this.bottom = null; this.v.multiplyScalar(.18);
  }
  private spray(at: THREE.Vector3, y: number, force: number): void {
    const on = this.s2.copy(at).setY(y + .05);
    this.host.puff('dustRing', on, 3, 1.7 * force, 'snow'); this.host.puff('dustLandHeavy', on, Math.round(14 * force), 1.9 * force, 'snow');
    this.host.sparks(Math.round(28 * force), 0xeaf6ff, 1.2, on);
    this.host.sound('plop', force, 1); this.host.sound('splash', .6 * force, .9);
  }
  private next(): void { this.phase++; this.since = 0; }
  private go(pose: KiteStance, rate: number, damping = .6): void { this.goal = pose; this.rate = rate; this.damping = damping; }

  present(f: KiteStageFrame, p: KitePuppet): void {
    this.t += f.dt; this.since += f.dt;
    p.save();
    if (this.limp) this.roll(f, p); else this[this.kind](f, p);
    this.handOver(p, f.dt); this.atWas.copy(this.at);
    for (let i = 0; i < 2; i++) if (this.held[i] && !this.flown) this.host.grip(i);
    p.body.updateMatrixWorld(true);
    this.host.gloves();
    // (a deck that was thrown makes a splash of its own)
    const loose = this.deckGone && !this.deckIn && this.deckLow?.wet ? this.host.looseDeck() : null;
    if (loose && loose.position.y < this.deckLow!.y) { this.deckIn = true; this.spray(loose.position, this.deckLow!.y, .35); }
    this.shove(p);
    const kite = this.host.kite();
    if (kite) kite.root.visible = !this.flown || kite.flyingAway;
    // (from where he is drawn, not from where the game has him)
    if (this.breaking) { this.host.shatter(this.breaking.style, this.breaking.velocity); this.breaking = null; }
  }

  // ------------------------------------------------------------------------------------------------ his body

  private readonly turning = new THREE.Vector3();
  /** Draw him where he has got to: joints a step nearer the pose, segments a step nearer their length. */
  private figure(f: KiteStageFrame, p: KitePuppet): void {
    const dt = f.dt, h = dt / 2, w = this.turning;
    for (let i = 0; i < this.turns.length; i++) {
      const cur = this.turns[i], rate = this.rates[i], far = i > 7 && (i - 8) % 3 > 0 ? .86 : 1, k = this.rate * far;
      for (let n = 0; n < 2; n++) {
        const e = this.q1.copy(this.goal[i]).multiply(this.q2.copy(cur).invert());
        if (e.w < 0) e.set(-e.x, -e.y, -e.z, -e.w);
        const sine = Math.hypot(e.x, e.y, e.z), angle = 2 * Math.atan2(sine, e.w);
        w.set(e.x, e.y, e.z).multiplyScalar(sine > 1e-6 ? angle / sine : 2);
        rate.addScaledVector(w, k * k * h).multiplyScalar(Math.max(0, 1 - 2 * this.damping * k * h)).clampLength(0, 34);
        const speed = rate.length();
        if (speed > 1e-5) cur.premultiply(this.q1.setFromAxisAngle(w.copy(rate).divideScalar(speed), speed * h)).normalize();
      }
    }
    // (what the ride had made of his proportions is let go of in the first moments)
    const l = this.long, ease = Math.exp(-14 * this.t);
    this.homes.forEach((home, i) => home.lerpVectors(this.own[i], this.picture.places[i], ease));
    this.torso.to(l.torso, dt); this.skull.to(l.skull, dt);
    for (let i = 0; i < 2; i++) { this.arm[i].to(l.arms[i], dt); this.leg[i].to(l.legs[i], dt); }
    p.pose(this.turns, this.homes, kiteDramaElasticity('kite-wreck', clamp(this.torso.x, -1.3, 1.3),
      [clamp(this.arm[0].x, -1.3, 1.5), clamp(this.arm[1].x, -1.3, 1.5)], [clamp(this.leg[0].x, -1.3, 1.4), clamp(this.leg[1].x, -1.3, 1.4)]));
    p.rider.position.lerpVectors(p.riderHome, this.picture.riderAt, ease);
    p.rider.quaternion.identity().slerp(this.picture.riderTurn, ease);
    const k = this.skull.x;
    if (k !== 0) p.squashHead(1 + .20 * k, 1 + .14 * k, 1 - .40 * k);
    p.setTurn(p.body, this.turn);
    p.standHips(this.at);
  }
  /** Bring his front and his crown round to these, a step nearer. */
  private bear(front: THREE.Vector3, crown: THREE.Vector3, rate: number, dt: number): void {
    this.turn.slerp(KitePuppet.facing(front, crown, this.q1), 1 - Math.exp(-rate * dt)).normalize();
  }
  private tumble(dt: number): void {
    const speed = this.spin.length();
    if (speed > 1e-4) this.turn.premultiply(this.q1.setFromAxisAngle(this.s3.copy(this.spin).divideScalar(speed), speed * dt)).normalize();
  }
  /** His trunk has been stopped (or thrown) by this much and his limbs have not: they carry on. */
  private jolt(dv: THREE.Vector3, p: KitePuppet, share = 1): void {
    const r = this.s2, w = this.s3;
    for (const [i, end] of [[4, 5], [8, 9], [9, 10], [11, 12], [12, 13], [14, 15], [15, 16], [17, 18], [18, 19]] as const) {
      r.setFromMatrixPosition(p.joints[end].matrixWorld).sub(this.scratch.setFromMatrixPosition(p.joints[i].matrixWorld));
      const reach = Math.max(.12, r.lengthSq());
      w.copy(r).cross(dv).multiplyScalar(-share * .5 / reach).clampLength(0, 20);
      this.rates[i].add(w.applyQuaternion(p.turnOf(p.joints[i].parent!, this.q2).invert()));
    }
  }
  /** Keep his hands and feet, and his head if he is lying on it, out of whatever is under each of them. */
  private clearFloor(p: KitePuppet, head = false): void {
    for (let i = 0; i < 2; i++) for (const limb of [p.arms[i], p.legs[i]]) if (limb !== p.arms[i] || !this.held[i] || this.flown) this.offFloor(p, limb);
    if (!head) return;
    const at = p.skull.getWorldPosition(new THREE.Vector3()), on = this.beneath(at);
    // (thrown down on his back it has been whipped a long way over)
    if (on) p.headOut(this.s3.copy(on.normal), at.setY(on.y), this.kind === 'scrape' ? 1.7 : 1);
  }
  private offFloor(p: KitePuppet, limb: KitePuppet['arms'][number], lay = true): void {
    const at = limb.tip.getWorldPosition(new THREE.Vector3()), on = this.beneath(at);
    if (on && at.y < on.y + .45) p.keepOut(limb, this.s3.copy(on.normal), at.setY(on.y), lay);
  }
  private beneath(at: THREE.Vector3): { y: number; normal: THREE.Vector3 } | null {
    const on = this.host.ground(at.x, at.z, at.y + .6);
    if (on) return on;
    // (a road can stop just short of the wall he is ground along: his toes do not go down that)
    if (this.kind === 'scrape' && Math.abs(at.y - this.road) < .6 && this.s2.copy(at).sub(this.face).dot(this.n) < .8) return { y: this.road, normal: UP };
    return this.bottom && !this.wet && this.floor === this.bottom.y ? { y: this.floor, normal: UP } : null;
  }
  /** And out of the wall he is against. */
  private clearWall(p: KitePuppet, arms = true, head = false): void {
    for (let i = 0; i < 2; i++) {
      p.keepOut(p.legs[i], this.n, this.face);
      if (arms && (!this.held[i] || this.flown)) p.keepOut(p.arms[i], this.n, this.face);
    }
    if (head) p.headOut(this.n, this.face, this.phase > 0 ? 1.3 : .8);
  }
  /** Out of both. (there is no road to be found inside a wall, so: out of that, up off the road, flat along the wall, and
   * up again if that has put his toes in the road) */
  private clearBoth(p: KitePuppet, arms = false, lying = false, head = false): void {
    this.clearWall(p, arms); this.clearFloor(p, lying); this.clearWall(p, arms, head);
    for (const leg of p.legs) this.offFloor(p, leg, false);
  }
  /** His feet stay where they were stopped and he is drawn out from them, straight, until his legs will give no more.
   * Then they are fetched along the road, up the side of what he tripped on and over its edge, and snap after him. */
  private stuck(p: KitePuppet, dt: number): void {
    const n = this.n, out = (at: THREE.Vector3): number => this.s2.copy(at).sub(this.face).dot(n);
    for (let i = 0; i < 2; i++) {
      const leg = p.legs[i], side = i === 0 ? 'right' : 'left', hip = leg.root.getWorldPosition(new THREE.Vector3());
      const own = leg.end.getWorldPosition(new THREE.Vector3()), ownTurn = p.turnOf(leg.end), foot = this.feet[i];
      if (this.t <= dt * 1.5) { foot.copy(own); this.soles[i].copy(ownTurn); this.crept[i] = this.loose[i] = 0; }
      // (as far along that way as he has them, 0 where they stopped, 1 over the edge)
      const near = Math.max(.14, out(foot)), base = foot.clone().addScaledVector(n, .14 - near), low = Math.min(foot.y, this.top + .04);
      const way = (u: number): THREE.Vector3 => {
        const at = base.clone().addScaledVector(n, (near - .14) * (1 - clamp(u / .3, 0, 1)) - .24 * clamp((u - .8) / .2, 0, 1));
        return at.setY(lerp(low, this.top + .05, clamp((u - .3) / .5, 0, 1)) + .11 * clamp((u - .8) / .2, 0, 1));
      };
      const most = (Math.abs(this.own[KITE_JOINTS.indexOf(`knee-${side}`)].y) + Math.abs(this.own[KITE_JOINTS.indexOf(`ankle-${side}`)].y)) * 1.5;
      const soon = hip.clone().addScaledVector(this.s3.copy(this.at).sub(this.atWas), this.t > dt * 1.5 ? 3 : 0);
      const fits = (at: THREE.Vector3): boolean => {
        const beyond = -out(soon), before = out(at);
        return at.distanceTo(soon) <= most && (beyond <= 0 || before <= 0 || lerp(soon.y, at.y, beyond / (beyond + before)) > this.top + .07);
      };
      // (a little before he has to, for it takes them a few steps)
      const now = this.crept[i];
      while (this.crept[i] < Math.min(1, now + .17) && !fits(way(this.crept[i]))) this.crept[i] = Math.min(1, this.crept[i] + .04);
      if (this.crept[i] >= 1) this.loose[i] = Math.min(1, this.loose[i] + dt / .09);
      const free = smooth(this.loose[i]);
      if (free >= 1) continue;
      const to = way(this.crept[i]).lerp(own, free), far = to.distanceTo(hip);
      if (far > most) to.sub(hip).multiplyScalar(most / far).add(hip);
      const k = to.distanceTo(hip) / p.length(leg);
      if (k > 1) p.stretch({ [`deform.leg.upper.${side}.length`]: k, [`deform.leg.lower.${side}.length`]: k });
      p.reach(leg, to, leg.mid.getWorldPosition(new THREE.Vector3()).addScaledVector(UP, .5).addScaledVector(n, .3));
      // (up on their toes as he goes, and the soles last)
      p.setTurn(leg.end, this.q1.setFromAxisAngle(this.R, -1.15 * smooth(this.crept[i])).multiply(this.soles[i]).slerp(ownTurn, free));
      leg.end.updateMatrixWorld(true);
      if (this.crept[i] < .8) p.keepOut(leg, UP, this.s3.copy(to).setY(this.road));
    }
  }

  // ------------------------------------------------------------------------------------------------- the bar

  /** Both ends of the pull: the bar goes where the kite takes it, no further than his arms will stretch. */
  private haul(p: KitePuppet, toward: THREE.Vector3, turn: THREE.Quaternion, dt: number, rate = 26): void {
    const kite = this.host.kite();
    if (!kite || this.flown) return;
    kite.root.position.copy(this.kiteFrom).add(this.s2.copy(this.at).sub(this.hipsFrom)); kite.root.updateMatrixWorld(true);
    const ease = 1 - Math.exp(-rate * dt);
    this.bar.lerp(toward, ease); this.barTurn.slerp(turn, ease);
    // (a wall stops the bar as well as him)
    if (this.kind === 'wall') this.bar.addScaledVector(this.n, Math.max(0, .12 - this.s2.copy(this.bar).sub(this.face).dot(this.n)));
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 2; i++) {
      if (!this.held[i]) continue;
      kite.placeBar(this.bar, this.barTurn);
      const from = this.s2.setFromMatrixPosition(p.arms[i].root.matrixWorld), to = kite.gripPoint(i, new THREE.Vector3()).sub(from);
      const far = to.length() - p.length(p.arms[i], p.arms[i].tip) * .99;
      if (far > 0) this.bar.addScaledVector(to.normalize(), -far);
    }
    const arms = p.arms.map(a => ({ root: a.root, mid: a.mid, end: a.end, grip: a.tip })) as unknown as Parameters<KiteTowVisual['hold']>[2];
    for (let i = 0; i < 2; i++) this.palms[i].setFromMatrixPosition(p.arms[i].tip.matrixWorld);
    kite.hold(this.bar, this.barTurn, arms, [this.held[0] ? 0 : 1, this.held[1] ? 0 : 1], this.palms as unknown as readonly [THREE.Vector3, THREE.Vector3]);
    for (let i = 0; i < 2; i++) if (!this.held[i]) p.openHand(i, .7);
  }
  /** A limb that takes hold or lets go does it from just how it was, in a tenth of a second or as long as so far takes it,
   * and not between two pictures. */
  private handOver(p: KitePuppet, dt: number): void {
    for (let i = 0; i < 4; i++) {
      const on = i > 1 ? this.stood[i - 2] : this.held[i] && !this.flown, was = this.limbWas[i], from = this.limbFrom[i], limb = i > 1 ? p.legs[i - 2] : p.arms[i];
      if (on !== this.on[i]) {
        this.on[i] = on; this.seam[i] = 1; from.forEach((q, k) => q.copy(was[k]));
        this.seamFor[i] = clamp(Math.max(...from.map((q, k) => q.angleTo(p.joints[LIMB[i] + k].quaternion))) / 11, .10, .26);
      }
      const much = smooth(this.seam[i]);
      this.seam[i] = Math.max(0, this.seam[i] - dt / this.seamFor[i]);
      if (much > 0) {
        from.forEach((q, k) => p.joints[LIMB[i] + k].quaternion.slerp(q, much)); limb.root.updateMatrixWorld(true);
        // (on its way it is kept out of the wall, like the rest of him)
        if (!on && (this.kind === 'wall' || this.kind === 'scrape') && this.s2.copy(this.at).sub(this.face).dot(this.n) < 1.9) p.keepOut(limb, this.n, this.face);
      }
      was.forEach((q, k) => q.copy(p.joints[LIMB[i] + k].quaternion));
    }
  }
  private lose(hand: number): void { this.held[hand] = false; this.long.arms[hand] = 0; }
  /** Torn out of his hands, or let slip: it is gone with the kite. */
  private letGo(volume = .55): void {
    if (this.flown) return;
    this.flown = true; this.held[0] = this.held[1] = false; this.long.arms = [0, 0];
    this.host.kite()?.beginFlyaway();
    this.host.sound('woosh', volume, 1.2);
  }

  // ------------------------------------------------------------------------------------------------ the deck

  /** Lying or sliding he is heavier than it is: what of him comes against his loose deck knocks it out of the way. */
  private shove(p: KitePuppet): void {
    const deck = this.deckGone && !this.broken ? this.host.looseDeck() : null;
    if (!deck) return;
    const along = this.s3.set(0, 0, 1).applyQuaternion(deck.quaternion);
    for (const part of [p.skull, p.chest, p.hips]) {
      const away = this.s2.copy(deck.position).sub(this.scratch.setFromMatrixPosition(part.matrixWorld));
      away.addScaledVector(along, clamp(-away.dot(along), -.33, .33));
      if (away.length() > .45) continue;
      if (Math.hypot(away.x, away.z) < .02) away.copy(this.R);
      away.setY(0).normalize();
      this.host.shoveDeck(away, Math.max(0, this.v.dot(away)) + 2.6);
    }
  }
  private throwDeck(p: KitePuppet, velocity: THREE.Vector3, spin: THREE.Vector3): void {
    if (this.deckGone) return;
    this.deck(p);
    this.deckGone = true;
    this.host.throwBoard(velocity, spin);
  }
  private deck(p: KitePuppet): void {
    if (this.deckGone || !p.board) return;
    p.board.visible = true;
    p.putBoard(this.deckAt, this.deckTurn);
  }
  private break(style: BreakApartStyle, velocity: THREE.Vector3): void {
    if (this.broken) return;
    this.broken = true;
    this.breaking = { style, velocity };
  }

  // -------------------------------------------------------------------------------------- nothing left to act

  /** Hand him to the game's ragdoll, moving as he is. */
  private collapse(p: KitePuppet, kind: 'air' | 'forward' | 'back' | 'side'): void {
    p.body.updateMatrixWorld(true);
    const rig = this.rag ??= new SkaterRagdollRig();
    this.look(.6);
    const height = this.at.y - this.floor;
    this.down = height < .75;
    this.root.copy(this.at); this.root.y = this.down ? this.floor : this.at.y - .92;
    if (Number.isFinite(this.floor)) this.root.y = Math.max(this.root.y, this.floor);
    this.rest.setFromMatrixPosition(p.body.matrixWorld); p.turnOf(p.body, this.restTurn);
    const homes = new Map(p.joints.map((node, i) => [node, this.homes[i]] as const));
    this.homes.forEach((home, i) => home.copy(this.own[i]));
    this.limp = rig.begin(this.host.joints(), p.rider, this.root, this.spin, kind, false, this.v, homes);
    rig.body.activity = .35;
  }
  private roll(f: KiteStageFrame, p: KitePuppet): void {
    const rig = this.rag!, dt = f.dt, root = this.root, was = this.scratch.copy(root);
    if (!this.down) this.v.y -= GRAVITY * dt;
    else { this.v.y = 0; this.v.multiplyScalar(Math.max(0, 1 - 11 * dt / Math.max(1.5, this.v.length()))); }
    root.addScaledVector(this.v, dt);
    const wall = this.s2.copy(root).sub(was).setY(0).lengthSq() > 1e-6 ? this.host.wall(was, root.clone().addScaledVector(this.s3.copy(this.v).setY(0).normalize(), .3), .3, .9) : null;
    if (wall && wall.normal.dot(this.v) < 0) {
      root.x = was.x; root.z = was.z;
      this.v.addScaledVector(wall.normal, -1.35 * this.v.dot(wall.normal));
    }
    const under = this.under(root.x, root.z, Math.max(was.y, root.y) + .9), floor = under?.y ?? -Infinity;
    if (this.wet && root.y <= floor) this.splash(root);
    else if (!this.down && root.y <= floor) {
      const hard = clamp(-this.v.y / 12, .3, 1.4);
      root.y = floor; this.down = true;
      this.host.puff(hard > .8 ? 'dustLandHeavy' : 'dustLand', root, 5, hard); this.host.sound('bodySlam', .35 + .25 * hard, 1.1);
      this.landed();
    } else if (this.down) { if (floor < root.y - .6) { this.down = false; this.v.y = -1; } else root.y = floor; }
    this.at.copy(root);
    rig.simulate(dt, root, this.down, this.down ? 0 : Number.isFinite(floor) ? Math.max(0, (root.y - floor) / Math.max(1, -this.v.y)) : 2,
      under ? { y: under.y, normal: under.normal, mesh: under.mesh } : null, null, this.host.solids() ?? undefined, GRAVITY);
    p.pose(this.turns, this.homes, rig.strain());
    p.setTurn(p.body, this.restTurn);
    p.body.updateWorldMatrix(true, false);
    p.lift(this.s2.copy(this.rest).sub(this.s3.setFromMatrixPosition(p.body.matrixWorld)));
    rig.poseRig(this.host.joints(), p.rider, -1, root, 0, dt, under ? { y: under.y, normal: under.normal } : null);
    if (this.down && Math.hypot(this.v.x, this.v.z) > 2 && Math.floor(this.t * 60) % 4 === 0) this.host.puff('dustSkid', root, 1, .8);
    if (!this.deckGone) this.deck(p);
  }
  private landed(): void {
    if (this.kind === 'hit' || this.kind === 'balance')
      this.break(this.kind === 'hit' ? 'loose-limbs' : 'head-pop', this.v.clone().setY(1.5));
  }

  // ------------------------------------------------------------------------------------------- how it happens

  /** WALL. Spread flat on it with the bar gone over the top, held there, down it, and over on his back. */
  private wall(f: KiteStageFrame, p: KitePuppet): void {
    const dt = f.dt, n = this.n, into = this.scratch.copy(this.at).sub(this.face).dot(n);
    const front = n.clone().multiplyScalar(-1), REST = .21;
    // (whatever part of him it caught, it stops all of him: across, until there is wall behind his chest)
    const across = this.aside * (1 - Math.exp(-24 * dt));
    this.at.addScaledVector(this.R, across); this.aside -= across;
    if (this.phase === 0) {
      // On it in two or three steps. He sees it.
      this.go(POSES.brace, 34, .7);
      this.bear(front, UP.clone().addScaledVector(n, -.35), 26, dt);
      const step = Math.max(7, this.pace) * dt;
      this.at.addScaledVector(n, -Math.min(step, Math.max(0, into - REST))); this.at.y += 1.6 * dt;
      this.deckAt.addScaledVector(n, -Math.min(step, Math.max(0, this.s2.copy(this.deckAt).sub(this.face).dot(n) - .70)));
      this.figure(f, p); this.clearWall(p, false); this.deck(p);
      this.haul(p, this.s2.copy(this.at).addScaledVector(UP, 1.15).addScaledVector(n, -.02).clone(), this.barTurn, dt, 30);
      if (into - step <= REST + .02 || this.since > .14) {
        this.next();
        this.jolt(n.clone().multiplyScalar(Math.min(14, this.pace)), p, .5);
        const face = this.scratch.copy(this.face).setY(this.at.y + .2).clone();
        this.host.puff('dustRing', face, 3, 1.3); this.host.puff('dustLandHeavy', face, 7, 1.2); this.host.sparks(14, 0xffe0b0, 1.2, face);
        this.host.sound('bodySlam', .9, .9); this.host.sound('crunch', .5, 1.1);
        this.throwDeck(p, n.clone().multiplyScalar(3.4).addScaledVector(UP, 5.2).addScaledVector(this.R, this.side * 1.3), this.R.clone().multiplyScalar(-15).addScaledVector(UP, 3 * this.side));
        this.torso.v = -26; this.skull.v = 40;
        for (const l of this.leg) l.v = 14;
      }
      return;
    }
    const high = Number.isFinite(this.floor) ? this.at.y - this.floor : 9;
    if (this.phase === 1) {
      // Held there while it sinks in, quivering.
      this.go(POSES.splat, 30, .42);
      this.long = { torso: -.15, arms: [this.flown ? .1 : .9, this.flown ? .1 : .9], legs: [.25, .25], skull: .75 };
      this.at.addScaledVector(n, REST - into);
      this.at.y -= .22 * dt;
      this.bear(front, UP.clone().addScaledVector(this.R, this.aside), 30, dt);
      const shiver = Math.exp(-9 * this.since) * .05;
      this.at.addScaledVector(this.R, Math.sin(this.since * 88) * shiver * .5); this.at.y += Math.cos(this.since * 88) * shiver * .3;
      this.figure(f, p); this.clearBoth(p);
      if (!this.flown) {
        this.haul(p, this.at.clone().addScaledVector(UP, 1.75).addScaledVector(n, -.02), this.barTurn, dt, 22);
        if (this.since > .13) { this.letGo(.7); this.arm[0].v = this.arm[1].v = -16; }
      }
      this.stick(p, 0);
      if (this.since > .34) { this.next(); this.wallPalm[0].copy(this.palms[0]); this.wallPalm[1].copy(this.palms[1]); this.v.set(0, 0, 0); }
      return;
    }
    if (this.phase === 2) {
      // Down it, squeaking, knees coming up round his ears.
      const deep = clamp(1 - (high - .55) / .9, 0, 1);
      this.go(deep > .55 ? POSES.frog : POSES.slide, 15, .7);
      this.long = { torso: .28, arms: [.55, .55], legs: [0, 0], skull: .55 };
      const catches = .55 + .45 * Math.sin(this.since * 41) * Math.sin(this.since * 23);
      this.v.y = -Math.min(3.4, .5 + this.since * 7.5) * catches;
      this.at.y += this.v.y * dt; this.at.addScaledVector(n, REST + .10 * deep - into);
      this.bear(front, UP.clone().addScaledVector(this.R, this.side * .16 * smooth(this.since / .4)), 9, dt);
      this.figure(f, p); this.clearBoth(p); this.stick(p, smooth(this.since / .5));
      if (Math.floor(this.since * 60) % 5 === 0) this.host.puff('dustSkid', this.scratch.copy(this.at).addScaledVector(n, -.15).addScaledVector(UP, .3), 1, .7);
      if (high < .52 || this.since > .55) { this.next(); this.hipsFrom.copy(this.at); this.spin.set(0, 0, 0); this.rest.copy(this.at); this.look(); }
      return;
    }
    // Off it and over backward.
    const falls = Number.isFinite(this.floor) && this.rest.y - this.floor < 1.1;
    if (this.phase === 3) {
      if (!falls) {
        // Too far up it to land: he comes away like a poster and drops.
        this.v.copy(n).multiplyScalar(1.6); this.spin.copy(this.R).multiplyScalar(3.4);
        this.go(POSES.drop, 9, .5); this.figure(f, p); this.collapse(p, 'back');
        return;
      }
      const u = clamp(Math.pow(this.since / .34, 2) * .92 + .08 * this.since / .34, 0, 1), a = u * Math.PI / 2;
      this.go(POSES.supine, 11 + 6 * u, .55); this.long = { torso: 0, arms: [.1, .1], legs: [.2, .2], skull: 0 };
      this.at.copy(this.rest).addScaledVector(n, .92 * u); this.at.y = lerp(this.rest.y, this.floor + .20, u * u) + .10 * Math.sin(u * Math.PI);
      this.bear(front.multiplyScalar(Math.cos(a)).addScaledVector(UP, Math.sin(a)), UP.clone().multiplyScalar(Math.cos(a)).addScaledVector(n, Math.sin(a)), 40, dt);
      this.figure(f, p); this.clearBoth(p, false, true);
      if (u >= 1) {
        this.next(); this.v.set(0, 1.9, 0);
        this.jolt(UP.clone().multiplyScalar(6), p, .7); this.torso.v = -14;
        this.host.puff('dustLandHeavy', this.scratch.copy(this.at).setY(this.floor + .05), 6, 1.1); this.host.sound('bodySlam', .7, 1.05);
        // (his skull goes the other way from what it is told: off his shoulders and back up the road)
        this.break('head-pop', n.clone().multiplyScalar(-19));
      }
      return;
    }
    this.settle(f, p, POSES.supine, front.copy(UP), n);
  }
  private readonly wallPalm = [new THREE.Vector3(), new THREE.Vector3()];
  /** His palms on the face of it; as he goes down they are the last of him to follow. */
  private stick(p: KitePuppet, slide: number): void {
    for (let i = 0; i < 2; i++) {
      if (this.held[i] && !this.flown) continue;
      const tip = p.arms[i].tip.getWorldPosition(this.palms[i]);
      if (slide > 0) tip.y = lerp(this.wallPalm[i].y, tip.y, .35 + .4 * slide);
      tip.addScaledVector(this.n, .06 - this.s2.copy(tip).sub(this.face).dot(this.n));
      p.reach(p.arms[i], tip, p.arms[i].mid.getWorldPosition(this.s2).addScaledVector(this.R, i === 0 ? .3 : -.3).addScaledVector(this.n, .1), p.arms[i].tip);
      // (the palm is the +Z of his wrist: square to it, however his arm has come round)
      p.arms[i].root.updateMatrixWorld(true);
      p.turn(p.arms[i].end, this.q1.setFromUnitVectors(this.s2.set(0, 0, 1).applyQuaternion(p.turnOf(p.arms[i].end)), this.s3.copy(this.n).negate()));
      p.arms[i].end.updateMatrixWorld(true);
      p.openHand(i, 1); p.keepOut(p.arms[i], this.n, this.face);
    }
  }
  /** Down, with one small bounce left in him. */
  private settle(f: KiteStageFrame, p: KitePuppet, pose: KiteStance, front: THREE.Vector3, crown: THREE.Vector3, lie = .18): void {
    const dt = f.dt;
    this.go(pose, 10, .62); this.long = { torso: 0, arms: [0, 0], legs: [0, 0], skull: 0 };
    this.v.y -= GRAVITY * dt; this.at.addScaledVector(this.v, dt);
    const flatV = Math.hypot(this.v.x, this.v.z), slow = flatV > 0 ? Math.max(0, 1 - 15 * dt / flatV) : 0;
    this.v.x *= slow; this.v.z *= slow;
    if (this.at.y < this.floor + lie) { this.at.y = this.floor + lie; if (this.v.y < -2.2) this.v.y *= -.28; else this.v.y = 0; }
    this.bear(front, crown, 14, dt);
    this.figure(f, p); this.clearFloor(p, true); this.deck(p);
  }

  /** TRIP. His feet stop. He is drawn out flat behind the bar, over it, down on his belly and along. */
  private trip(f: KiteStageFrame, p: KitePuppet): void {
    const dt = f.dt, F = this.F, R = this.R;
    if (this.phase === 0) {
      const u = clamp(this.since / .10, 0, 1), a = .15 + 1.0 * u * u;
      this.go(POSES.whip, 36, .7); this.long = { torso: .5, arms: [.8, .8], legs: [.7, .7], skull: 0 };
      const feet = this.scratch.copy(this.picture.boardAt).addScaledVector(F, Math.min(.2, this.pace * dt)).addScaledVector(UP, .25);
      const crown = F.clone().multiplyScalar(Math.sin(a)).addScaledVector(UP, Math.cos(a));
      this.at.lerp(this.s2.copy(feet).addScaledVector(crown, .92).setY(Math.max(feet.y + .92 * Math.cos(a), this.top + .34 * u)), .35 + .65 * u);
      this.bear(F.clone().multiplyScalar(Math.cos(a)).addScaledVector(UP, -Math.sin(a)), crown, 34, dt);
      // (the deck comes up on its front wheels)
      this.deckTurn.premultiply(this.q1.setFromAxisAngle(R, -2.6 * dt));
      this.deckAt.y = this.road + Math.max(0, deckDip(this.deckTurn) - deckDip(this.picture.boardTurn));
      this.figure(f, p); this.stuck(p, dt); this.deck(p);
      this.haul(p, this.at.clone().addScaledVector(crown, 1.35).addScaledVector(F, .4), this.barTurn, dt);
      if (this.since <= dt * 1.5) { this.host.sound('skateHalt', .8, .85); this.host.sound('crateBounce', .5, .7); this.host.sparks(12, 0xffc887, .6, this.deckAt); }
      if (u >= 1) {
        this.next(); this.v.copy(F).multiplyScalar(clamp(this.pace * .62, 7, 10.5)); this.v.y = 4.1; this.spin.copy(R).multiplyScalar(-4.6);
        this.throwDeck(p, F.clone().multiplyScalar(1.2).addScaledVector(UP, 4.4).addScaledVector(R, -this.side * 1.1), R.clone().multiplyScalar(-13).addScaledVector(UP, 2));
      }
      return;
    }
    if (this.phase === 1) {
      this.go(POSES.super, 17, .5); this.long = { torso: .8, arms: [1, 1], legs: [.35, .35], skull: 0 };
      this.v.y -= GRAVITY * .92 * dt; this.at.addScaledVector(this.v, dt);
      const lie = clamp(1.05 + this.since * 2.4, 0, 1.72);
      this.bear(F.clone().multiplyScalar(Math.cos(lie)).addScaledVector(UP, -Math.sin(lie)), F.clone().multiplyScalar(Math.sin(lie)).addScaledVector(UP, Math.cos(lie)), 16, dt);
      const kick = Math.sin(this.since * 26) * .35;
      this.turns[14].multiply(this.q1.setFromAxisAngle(this.s3.set(1, 0, 0), kick * dt * 9)); this.turns[17].multiply(this.q1.setFromAxisAngle(this.s3, -kick * dt * 9));
      this.figure(f, p); this.stuck(p, dt);
      this.haul(p, this.at.clone().addScaledVector(F, 1.7).addScaledVector(UP, .25 - .1 * lie), this.barTurn, dt);
      this.lookOver(.3);
      if (!this.drowned(.27) && this.at.y < this.floor + .27 && this.v.y < 0) {
        this.next();
        this.jolt(UP.clone().multiplyScalar(-this.v.y * 1.1).addScaledVector(F, -3.5), p, .9);
        this.v.y = 1.7; this.v.multiplyScalar(.86); this.torso.v = -22; this.skull.v = 12;
        this.host.puff('dustLandHeavy', this.scratch.copy(this.at).setY(this.floor + .05), 8, 1.4); this.host.sound('bodySlam', .85, .95);
      }
      return;
    }
    // Along on his front: the bar goes on without him, and his heels come over to see what happened.
    const over = smooth((this.since - .03) / .16) * (1 - smooth((this.since - .30) / .22));
    this.go(over > .35 ? POSES.scorpion : POSES.prone, over > .35 ? 16 : 11, .5);
    this.long = { torso: .3 * over, arms: [this.flown ? .1 : 1.2, this.flown ? .1 : 1.2], legs: [.4 * over, .4 * over], skull: 0 };
    this.v.y -= GRAVITY * dt; this.at.addScaledVector(this.v, dt);
    const flatV = Math.hypot(this.v.x, this.v.z), slow = flatV > 0 ? Math.max(0, 1 - 13.5 * dt / flatV) : 0;
    this.v.x *= slow; this.v.z *= slow;
    this.lookOver(.4);
    const lie = .19 + .05 * over;
    if (!this.drowned(lie) && this.at.y < this.floor + lie) { this.at.y = this.floor + lie; if (this.v.y < -2) { this.v.y *= -.25; this.host.puff('dustLand', this.scratch.copy(this.at).setY(this.floor + .05), 3, .7); } else this.v.y = 0; }
    const tip = Math.PI / 2 + .28 * over;
    this.bear(F.clone().multiplyScalar(Math.cos(tip)).addScaledVector(UP, -Math.sin(tip)), F.clone().multiplyScalar(Math.sin(tip)).addScaledVector(UP, Math.cos(tip)).addScaledVector(R, this.side * .22 * smooth(this.since / .5)), 15, dt);
    this.figure(f, p);
    if (!this.flown) {
      this.haul(p, this.at.clone().addScaledVector(F, 1.9).addScaledVector(UP, .35), this.barTurn, dt);
      if (this.since > .10) this.letGo(.7);
    }
    this.clearFloor(p);
    if (flatV > 1.5 && Math.floor(this.since * 60) % 3 === 0) this.host.puff('dustSkid', this.scratch.copy(this.at).addScaledVector(F, .5).setY(this.floor + .05), 1, 1.1);
    if (this.phase === 2 && this.since > .52) { this.phase = 3; this.host.puff('dustStep', this.scratch.copy(this.at).addScaledVector(F, -.8).setY(this.floor + .05), 3, .7); this.host.sound('crateBounce', .25, .6); }
  }

  /** SAND. The deck goes in by the nose and stands there; he goes in by the head, and is ploughed along by the lines
   * until they have had enough. */
  private sand(f: KiteStageFrame, p: KitePuppet): void {
    const dt = f.dt, F = this.F, R = this.R;
    // The deck stands on its nose from here on.
    const stand = smooth(this.t / .12), sway = Math.exp(-5.5 * Math.max(0, this.t - .1)) * Math.sin(this.t * 34) * .28;
    this.deckAt.copy(this.picture.boardAt).addScaledVector(F, .30 * stand).addScaledVector(UP, .30 * stand);
    this.deckTurn.copy(this.picture.boardTurn).premultiply(this.q1.setFromAxisAngle(R, -(1.12 * stand + sway))).premultiply(this.q1.setFromAxisAngle(F, this.side * .16 * stand));
    if (this.phase === 0) {
      const u = clamp(this.since / .12, 0, 1), a = .15 + 1.25 * u * u;
      this.go(POSES.whip, 34, .7); this.long = { torso: .4, arms: [.8, .8], legs: [.5, .5], skull: 0 };
      const crown = F.clone().multiplyScalar(Math.sin(a)).addScaledVector(UP, Math.cos(a));
      this.at.lerp(this.s2.copy(this.picture.boardAt).addScaledVector(UP, .3).addScaledVector(F, .2).addScaledVector(crown, .9), .3 + .6 * u);
      this.bear(F.clone().multiplyScalar(Math.cos(a)).addScaledVector(UP, -Math.sin(a)), crown, 30, dt);
      this.figure(f, p); this.deck(p);
      this.haul(p, this.at.clone().addScaledVector(crown, 1.3).addScaledVector(F, .5), this.barTurn, dt);
      if (this.since <= dt * 1.5) { this.host.sound('skateHalt', .7, .6); this.sprayed(this.deckAt, 8, 1.4); }
      if (u >= 1) { this.next(); this.v.copy(F).multiplyScalar(clamp(this.pace * .8, 7, 9.5)); this.v.y = 1.9; }
      return;
    }
    if (this.phase === 1) {
      this.go(POSES.super, 18, .55); this.long = { torso: .6, arms: [1, 1], legs: [.4, .4], skull: 0 };
      this.v.y -= GRAVITY * dt; this.at.addScaledVector(this.v, dt);
      const lie = clamp(1.4 + this.since * 4.2, 0, 2.25);
      this.bear(F.clone().multiplyScalar(Math.cos(lie)).addScaledVector(UP, -Math.sin(lie)), F.clone().multiplyScalar(Math.sin(lie)).addScaledVector(UP, Math.cos(lie)), 20, dt);
      this.figure(f, p); this.deck(p);
      this.haul(p, this.at.clone().addScaledVector(F, 1.6).addScaledVector(UP, -.1), this.barTurn, dt);
      this.look(.4);
      if (this.at.y < this.floor + .62 && this.v.y < 0) {
        this.next(); this.jolt(F.clone().multiplyScalar(-6).addScaledVector(UP, 4), p, .8); this.torso.v = -20;
        this.sprayed(this.at.clone().addScaledVector(F, .7).setY(this.floor), 12, 2); this.host.sound('bodySlam', .8, .75);
      }
      return;
    }
    if (this.phase === 2) {
      // The furrow.
      const flatV = Math.max(0, this.v.dot(F) - 17 * dt);
      this.v.copy(F).multiplyScalar(flatV); this.at.addScaledVector(this.v, dt); this.look(.6);
      const jump = Math.sin(this.since * 47) * .035 * clamp(flatV / 6, 0, 1), slow = 1 - clamp(flatV / 5, 0, 1);
      this.at.y = lerp(this.at.y, this.floor + .50 + jump + .12 * slow, 1 - Math.exp(-22 * dt));
      this.go(POSES.plough, 15, .45); this.long = { torso: -.1, arms: [1, 1], legs: [.3, .3], skull: 0 };
      const lie = 2.12 + .32 * slow + jump * 1.5;
      this.bear(F.clone().multiplyScalar(Math.cos(lie)).addScaledVector(UP, -Math.sin(lie)), F.clone().multiplyScalar(Math.sin(lie)).addScaledVector(UP, Math.cos(lie)), 18, dt);
      this.figure(f, p); this.deck(p);
      this.haul(p, this.at.clone().addScaledVector(F, 1.5).setY(this.floor + .22), this.barTurn, dt);
      const nose = this.at.clone().addScaledVector(F, .55).setY(this.floor + .05);
      if (Math.floor(this.since * 60) % 2 === 0) for (const s of [-1, 1]) this.sprayed(nose.clone().addScaledVector(R, s * .32), 1, .8 + flatV * .1);
      if (flatV <= .2) { this.next(); this.letGo(.7); this.arm[0].v = this.arm[1].v = -14; this.rest.copy(this.at); }
      return;
    }
    // Stuck. Legs in the air, going; then not.
    const run = smooth(this.since / .12) * (1 - smooth((this.since - .42) / .2)), limp = smooth((this.since - .5) / .35);
    this.go(POSES.buried, 13, .5); this.long = { torso: .2 * run, arms: [0, 0], legs: [.3 * run, .3 * run], skull: 0 };
    const phase = this.since * 34;
    for (const [i, s] of [[14, 1], [17, -1]] as const) {
      this.turns[i].multiply(this.q1.setFromAxisAngle(this.s3.set(1, 0, 0), Math.sin(phase) * s * run * dt * 11));
      this.turns[i + 1].multiply(this.q1.setFromAxisAngle(this.s3, Math.max(0, Math.cos(phase) * s) * run * dt * 12));
      if (limp > 0) this.turns[i].slerp(this.q1.setFromEuler(new THREE.Euler(s > 0 ? -1.15 : -.6, 0, (s > 0 ? -1 : 1) * .75)), 1 - Math.exp(-9 * limp * dt));
    }
    this.at.y = this.rest.y + .16 * smooth(this.since / .16) - .10 * limp;
    const lean = Math.PI - .16 - .12 * limp;
    this.bear(F.clone().multiplyScalar(Math.cos(lean)).addScaledVector(UP, -Math.sin(lean)), F.clone().multiplyScalar(Math.sin(lean)).addScaledVector(UP, Math.cos(lean)).addScaledVector(R, .22 * limp * this.side + .05 * Math.sin(phase * .5) * run), 13, dt);
    this.figure(f, p); this.deck(p);
    if (run > .5 && Math.floor(this.since * 60) % 5 === 0) this.sprayed(this.at.clone().setY(this.floor + .04), 1, .6);
  }
  private sprayed(at: THREE.Vector3, count: number, strength: number): void { this.host.puff('dustLandHeavy', at, count, strength, 'sand'); }

  /** SCRAPE. It has him: round and round along it in a shower of sparks, and off it like a top. */
  private scrape(f: KiteStageFrame, p: KitePuppet): void {
    const dt = f.dt, F = this.F, n = this.n, GRIND = .42;
    if (this.phase === 0) {
      if (this.since <= dt * 1.5) {
        this.throwDeck(p, F.clone().multiplyScalar(this.pace * .72).addScaledVector(n, .5).addScaledVector(UP, 1.6), F.clone().multiplyScalar(-this.side * 3).addScaledVector(UP, this.side * 1.5));
        this.torso.v = -14; this.host.sound('bodySlam', .7, 1.15);
      }
      // It goes where the wall goes, round a bend and down a hill, and where the wall ends it lets go of him.
      // (hard up against it there may be no road under him, only the gap it stops short by)
      this.look();
      if (Math.abs(this.floor - this.road) < .3) { this.at.y += this.floor - this.road; this.road = this.floor; }
      const foot = this.at.clone().setY(this.road);
      const hit = this.host.wall(foot.clone().addScaledVector(n, .5), foot.clone().addScaledVector(n, -1.1), .8, 1.3);
      // (one that turns into him takes him round with it; past a corner, or where it steps back, he goes straight on)
      const on = !!hit && hit.normal.dot(n) > .6 && hit.normal.dot(F) < .25 && this.s2.copy(this.face).sub(hit.point).dot(n) < .35;
      if (on) {
        this.face.copy(hit.point); n.copy(hit.normal).setY(0).normalize();
        F.addScaledVector(n, -F.dot(n)).normalize(); this.R.set(-F.z, 0, F.x);
      }
      const u = clamp(this.since / GRIND, 0, 1), speed = Math.max(4.5, lerp(this.pace, 4.5, smooth(u * 1.5)));
      this.at.addScaledVector(F, speed * dt); this.at.y += (this.since < .1 ? .8 : -.35) * dt;
      const off = .27 + .02 * Math.sin(this.since * 90);
      this.at.addScaledVector(n, (off - this.s2.copy(this.at).sub(this.face).dot(n)) * (1 - Math.exp(-24 * dt)));
      // The side against it is held back, so he rolls that way along it: face to it, then his back, then face again.
      const roll = -this.side * (.5 * u + .5 * u * u) * Math.PI * 1.9;
      const front = F.clone().applyAxisAngle(UP, -roll), tilt = UP.clone().addScaledVector(F, .42 - .2 * u).addScaledVector(n, .42);
      this.bear(front, tilt, 30, dt);
      this.go(POSES.drag, 18, .4); this.long = { torso: .25 + .25 * Math.sin(this.since * 70), arms: [this.flown ? .1 : .9, this.flown ? .1 : .9], legs: [.3, .3], skull: .2 };
      this.figure(f, p);
      if (!this.flown) {
        this.haul(p, this.at.clone().addScaledVector(F, 1.5).addScaledVector(UP, .75).addScaledVector(n, .1), this.barTurn, dt);
        const near = this.side > 0 ? 1 : 0;
        if (this.held[near] && this.since > .05) this.lose(near);
        if (this.since > .22) this.letGo(.7);
      }
      this.clearBoth(p, true, false, true);
      const mark = this.at.clone().addScaledVector(n, -off + .03);
      if (on) {
        this.host.sparks(3, 0xffc078, 2.4, mark.clone().addScaledVector(UP, .55)); this.host.sparks(2, 0xffe2b0, 1.8, mark.clone().addScaledVector(UP, -.1));
        if (Math.floor(this.since * 60) % 3 === 0) this.host.puff('dustSkid', mark, 1, 1.3);
      }
      if (u >= 1 || !on && this.since > .10) {
        this.letGo(.7);
        this.next(); this.v.copy(F).multiplyScalar(Math.max(4.6, .7 * speed)).addScaledVector(n, 3.1); this.v.y = 5.0;
        this.heading = -roll; this.whirl = this.side * 17;
        this.host.sound('woosh', .6, .9); this.host.puff('dustLand', mark, 5, 1.2);
      }
      return;
    }
    // Off it like a top, over backward as he goes, and round and round on his back till it has worn off.
    this.heading += this.whirl * dt;
    const down = this.phase > 1, back = down ? 1 : smooth(this.since / .36), a = back * Math.PI / 2 * (down ? 1 : .94);
    const face = F.clone().applyAxisAngle(UP, this.heading), fling = clamp(Math.abs(this.whirl) / 12, 0, 1);
    this.go(!down ? POSES.star : fling < .3 ? POSES.supine : POSES.whirl, down ? 13 : 20, .5);
    this.long = { torso: .3 * fling, arms: [.9 * fling, .9 * fling], legs: [.6 * fling, .6 * fling], skull: 0 };
    this.v.y -= GRAVITY * dt; this.at.addScaledVector(this.v, dt); this.look(.4);
    if (down) {
      this.whirl *= Math.exp(-2.1 * dt); this.whirl -= Math.sign(this.whirl) * Math.min(Math.abs(this.whirl), 5.5 * dt);
      const flatV = Math.hypot(this.v.x, this.v.z), slow = flatV > 0 ? Math.max(0, 1 - 8 * dt / flatV) : 0;
      this.v.x *= slow; this.v.z *= slow;
      if (Math.abs(this.whirl) > 4 && Math.floor(this.since * 60) % 4 === 0) this.host.puff('dustSkid', this.at.clone().addScaledVector(face, -.55).setY(this.floor + .05), 1, .5 + fling);
    }
    const gap = this.s2.copy(this.at).sub(this.face).dot(n);
    if (gap < .55) this.at.addScaledVector(n, .55 - gap);
    if (!this.drowned(.2) && this.at.y < this.floor + .20) {
      this.at.y = this.floor + .20;
      if (!down) {
        this.next(); this.jolt(UP.clone().multiplyScalar(6), p, .6); this.torso.v = -14; this.v.y = 1.5;
        this.host.puff('dustLandHeavy', this.at.clone().setY(this.floor + .05), 6, 1.2); this.host.sound('bodySlam', .75, 1);
      } else this.v.y = 0;
    }
    this.bear(face.clone().multiplyScalar(Math.cos(a)).addScaledVector(UP, Math.sin(a)), UP.clone().multiplyScalar(Math.cos(a)).addScaledVector(face, -Math.sin(a)), 60, dt);
    this.figure(f, p); if (gap < 1.9) this.clearBoth(p, true, true, true); else this.clearFloor(p, true);
  }

  /** CRUSH. Under it, then as flat as the road; what will not fit sticks out of the back. */
  private crush(f: KiteStageFrame, p: KitePuppet): void {
    const dt = f.dt, F = this.F, box = this.press;
    if (!box) { this.kind = 'wall'; this.wall(f, p); return; }
    const gap = box.isEmpty() ? 9 : box.min.y - this.floor;
    // The back edge of it, along the way he came.
    const half = Math.abs(F.x) * (box.max.x - box.min.x) / 2 + Math.abs(F.z) * (box.max.z - box.min.z) / 2;
    const middle = box.getCenter(this.scratch).clone(), edge = this.s2.copy(this.at).sub(middle).dot(F) + half;
    if (this.phase === 0) {
      // He has time to look up.
      this.go(POSES.cower, 30, .75); this.long = { torso: -.5, arms: [-.3, -.3], legs: [-.4, -.4], skull: 0 };
      this.at.addScaledVector(F, Math.min(this.pace, 8) * .35 * dt); this.at.y = lerp(this.at.y, Math.max(this.floor + .3, box.min.y - .85), 1 - Math.exp(-26 * dt));
      this.bear(F.clone().addScaledVector(UP, -.25), UP.clone().addScaledVector(F, .3), 14, dt);
      this.figure(f, p); p.headUnder(box.min.y - .03, 1, .38);
      this.haul(p, this.at.clone().addScaledVector(F, .9).addScaledVector(UP, .35), this.barTurn, dt);
      this.deckAt.addScaledVector(F, Math.min(this.pace, 8) * .35 * dt); this.deck(p);
      if (gap < .75 || this.since > .22) {
        this.next(); this.letGo(.8); this.torso.v = 30; this.arm[0].v = this.arm[1].v = 26; this.leg[0].v = this.leg[1].v = 30;
        const at = this.at.clone().addScaledVector(F, -edge).setY(this.floor + .05);
        this.host.puff('dustRing', at, 3, 1.6); this.host.puff('dustLandHeavy', at, 9, 1.6); this.host.sound('bodySlam', 1, .7); this.host.sound('crunch', .8, .8);
      }
      return;
    }
    if (!this.deckGone) {
      // (his deck is out of the back of it like a pip)
      const under = this.s3.copy(this.deckAt).sub(middle).dot(F) + half, on = this.since <= dt * 1.5 ? Math.min(under, .3) : under;
      this.deckAt.addScaledVector(F, on - under - 15 * dt).setY(this.floor);
      if (on - 15 * dt < -.7) this.throwDeck(p, F.clone().multiplyScalar(-4.6).addScaledVector(UP, 2.9).addScaledVector(this.R, this.side * 1.5), UP.clone().multiplyScalar(this.side * 11).addScaledVector(F, 2));
      else this.deck(p);
    }
    const lifted = gap > .22 && this.since > .3;
    // Laid out under it with his shins in the daylight.
    const inside = clamp(edge, .10, .34);
    this.at.addScaledVector(F, (inside - edge) * (1 - Math.exp(-34 * dt)));
    this.go(POSES.flat, 30, .5);
    const peel = lifted ? smooth(this.spent / .3) : 0;
    this.long = { torso: lerp(1.0, 0, peel), arms: [lerp(1, 0, peel), lerp(1, 0, peel)], legs: [lerp(1.0, 0, peel), lerp(1.0, 0, peel)], skull: lerp(1, 0, peel) };
    this.at.y = lerp(this.at.y, this.floor + .03 + .12 * peel, 1 - Math.exp(-40 * dt));
    // The feet take it in turns to complain.
    for (const [i, at] of [[16, .30], [19, .46], [16, .62], [19, .70]] as const) if (Math.abs(this.since - at) < dt / 2) this.rates[i].x -= 17;
    if (lifted) this.spent += dt; else this.spent = 0;
    this.bear(UP.clone().multiplyScalar(-1).addScaledVector(F, .02), F, 40, dt);
    if (lifted && this.spent > .16 && this.phase === 1) { this.phase = 2; this.torso.v = -20; this.jolt(UP.clone().multiplyScalar(5), p, .7); this.host.sound('bouncyBounce', .4, .8); }
    if (this.spent > .34) this.break('crush', new THREE.Vector3());
    this.figure(f, p); if (gap > .3 && !lifted) p.headUnder(box.min.y - .03, 1, .38);
  }

  /** FALL. The lines come tight and fetch him back up, all the length of him, to where he can see what he missed. One
   * hand goes, and that brings him round to face us; then the other does. */
  private fall(f: KiteStageFrame, p: KitePuppet): void {
    const dt = f.dt, F = this.F, R = this.R, s = this.side, first = s > 0 ? 0 : 1, last = 1 - first;
    this.deckGoes(dt);
    if (this.phase === 0) {
      const t = this.since;
      if (t <= dt * 1.5) {
        // (no higher than lets him be seen to come down again)
        const low = this.bottom;
        this.fetch = clamp(Math.min(f.road + .1, low ? low.y + 4.7 : Infinity) - this.at.y, .9, 5.4); this.v.y = Math.max(this.v.y, -15);
        this.host.sound('skateTransition', .5, .6);
        if (low && this.at.y - 1.1 < low.y) { if (low.wet) this.spray(this.at, low.y, .7); else this.host.puff('dustLandHeavy', this.scratch.copy(this.at).setY(low.y + .05), 6, 1.2); }
      }
      const goal = this.hipsFrom.y + this.fetch * smooth((t - .03) / .30), pull = goal - this.at.y;
      this.v.y += (pull * 260 - this.v.y * 19) * dt; this.v.x *= 1 - 6 * dt; this.v.z *= 1 - 6 * dt;
      this.at.addScaledVector(this.v, dt); this.keepOff(F);
      const long = clamp(.25 + pull * .9, .1, 1.25), legs = smooth((t - .20) / .13), swing = Math.sin(t * 8) * .20 * s * smooth(t / .2);
      this.go(POSES.hang, 14, .42); this.long = { torso: long, arms: [long, long], legs: [long * .8, long * .8], skull: 0 };
      this.pedal(legs, dt);
      const crown = UP.clone().addScaledVector(R, swing).addScaledVector(F, .10);
      this.bear(F, crown, 13, dt);
      this.figure(f, p); this.deck(p);
      // (the bar goes first, and he is what hangs off it)
      const above = this.at.clone().addScaledVector(crown.normalize(), 1.72).addScaledVector(F, .20 * legs);
      above.y += Math.max(0, pull) + .5 * (1 - legs);
      this.bar.addScaledVector(this.v, dt * (1 - smooth(t / .14)));
      this.haul(p, above, this.barFlat(), dt, lerp(7, 70, smooth(t / .16)));
      if (t > .38) { this.next(); this.lose(first); this.grip.copy(this.host.kite()!.gripPoint(last, this.s2)); this.host.sound('skateTransition', .4, 1.5); }
      return;
    }
    if (this.phase === 1) {
      const t = this.since;
      this.grip.y -= (.2 + 1.2 * t) * dt; this.grip.addScaledVector(F, .8 * dt);
      this.cling(f, p, first, this.grip, .46 * (last === 0 ? 1 : -1) * Math.cos(t * 8.5) * Math.exp(-1.6 * t), 2.75 * smooth(t / .30));
      this.deck(p);
      if (t > .35) this.slip(last);
      return;
    }
    this.plunge(f, p);
  }
  /** The deck has gone ahead of him. In the sea it comes back up, and floats. */
  private deckGoes(dt: number): void {
    const low = this.deckLow ??= this.bottom, v = this.deckV, at = this.deckAt;
    if (this.t <= dt * 1.5) v.set(this.F.x * 3 + this.R.x * this.side, Math.min(-6, this.v.y), this.F.z * 3 + this.R.z * this.side);
    const under = low ? low.y + .04 - at.y : -1;
    if (low?.wet && under > 0) {
      if (v.y < -3) this.spray(at, low.y, .35);
      v.y += (clamp(under * 60, 0, 46) - v.y * 5.5) * dt; v.x *= 1 - 2.5 * dt; v.z *= 1 - 2.5 * dt;
      this.deckTurn.slerp(this.q1.setFromUnitVectors(UP, this.s3.set(0, 1, 0).applyQuaternion(this.deckTurn).setY(0).multiplyScalar(.12).setY(1).normalize()).multiply(this.barFlat()), 1 - Math.exp(-7 * dt));
    } else {
      v.y -= GRAVITY * dt;
      this.deckTurn.premultiply(this.q1.setFromAxisAngle(this.R, -4 * dt)).premultiply(this.q1.setFromAxisAngle(this.F, 6.5 * this.side * dt));
    }
    at.addScaledVector(v, dt);
  }
  /** He goes no further along than the next wall. */
  private keepOff(way: THREE.Vector3): void {
    const wall = this.host.wall(this.s2.copy(this.at).addScaledVector(way, -.4), this.s3.copy(this.at).addScaledVector(way, .75), 0, .6);
    if (wall && wall.normal.dot(way) < -.3) this.at.addScaledVector(wall.normal, .62 - this.s2.copy(this.at).sub(wall.point).dot(wall.normal));
  }
  /** Legs going, on nothing. */
  private pedal(amount: number, dt: number, rate = 31): void {
    if (amount <= 0) return;
    const phase = this.t * rate;
    for (const [i, w] of [[14, 1], [17, -1]] as const) {
      this.turns[i].multiply(this.q1.setFromAxisAngle(this.s3.set(1, 0, 0), Math.sin(phase) * w * amount * dt * 12));
      this.turns[i + 1].multiply(this.q1.setFromAxisAngle(this.s3, Math.max(0, Math.cos(phase) * w) * amount * dt * 15));
    }
  }
  /** Hung by one hand from a point, his weight `swing` out from under it (+ to the left of the way he was going) and
   * brought `round` by the side of him that is free. That arm goes after the bar again, and again. */
  private cling(f: KiteStageFrame, p: KitePuppet, first: number, grip: THREE.Vector3, swing: number, round: number): void {
    const dt = f.dt, F = this.F, R = this.R, last = 1 - first, way = last === 0 ? 1 : -1, t = this.since;
    const crown = UP.clone().multiplyScalar(Math.cos(swing)).addScaledVector(R, Math.sin(swing));
    this.go(POSES.hang, 12, .36); this.long = { torso: .55, arms: last === 0 ? [1.2, .2] : [.2, 1.2], legs: [.35, .35], skull: 0 };
    this.at.lerp(this.s2.copy(grip).addScaledVector(crown, -1.60), 1 - Math.exp(-16 * dt)); this.keepOff(F);
    this.pedal(1, dt, 27);
    const claw = .5 - .5 * Math.cos(t * 24);
    this.turns[first === 0 ? 8 : 11].slerp(this.q1.setFromEuler(new THREE.Euler(-1.9 - .9 * claw, 0, (first === 0 ? -1 : 1) * (.75 - .3 * claw))), 1 - Math.exp(-17 * dt));
    this.bear(F.clone().applyAxisAngle(UP, way * round), crown, 13, dt);
    this.figure(f, p);
    // (the bar goes over by the end he has hold of, and some of the way round with him)
    const turn = this.q2.copy(this.barFlat()).premultiply(this.q1.setFromAxisAngle(F, way * .52)).premultiply(this.q1.setFromAxisAngle(UP, way * round * .3)).clone();
    const kite = this.host.kite()!;
    kite.placeBar(grip, turn);
    this.haul(p, this.scratch.copy(grip).multiplyScalar(2).sub(kite.gripPoint(last, this.s3)).clone(), turn, dt, 20);
  }
  private slip(last: number): void {
    this.next(); this.letGo(.8); this.arm[last].v = -18; this.v.copy(this.F).multiplyScalar(.6); this.v.y = 0;
  }
  /** Nothing to hold on to. A moment before he believes it, and then away on his back, still reaching. */
  private plunge(f: KiteStageFrame, p: KitePuppet): void {
    const dt = f.dt, F = this.F, t = this.since, back = 1.30 * smooth((t - .02) / .42);
    this.go(POSES.drop, 10, .4); this.long = { torso: .2 + .3 * back, arms: [.6, .6], legs: [.35, .35], skull: 0 };
    if (t > .06) this.v.y -= GRAVITY * dt;
    this.at.addScaledVector(this.v, dt); this.keepOff(F); this.look(.2);
    this.pedal(1, dt, 27);
    for (const [i, w] of [[8, 1], [11, -1]] as const) this.turns[i].multiply(this.q1.setFromAxisAngle(this.s3.set(1, 0, 0), Math.sin(this.t * 29) * w * dt * 9));
    this.bear(F.clone().multiplyScalar(-Math.cos(back)).addScaledVector(UP, Math.sin(back)), UP.clone().multiplyScalar(Math.cos(back)).addScaledVector(F, Math.sin(back)), 8, dt);
    this.figure(f, p); this.deck(p);
    if (this.at.y > this.floor + .35) return;
    if (this.wet) { this.splash(this.at); return; }
    this.v.y = -2; this.host.puff('dustLandHeavy', this.at, 8, 1.6); this.host.sound('bodySlam', .8, .9);
    this.break('yard-sale', new THREE.Vector3(0, 2, 0)); this.collapse(p, 'back');
  }
  private barFlat(): THREE.Quaternion { return this.host.kite()!.root.quaternion; }

  /** BALANCE. Off the side of the rail an arm and a leg at a time, the bar last; the deck goes on by itself. */
  private balance(f: KiteStageFrame, p: KitePuppet): void {
    const dt = f.dt, F = this.F, R = this.R, s = this.side, off = s > 0 ? 0 : 1, last = 1 - off, TIP = .34;
    if (this.phase === 0) {
      const u = clamp(this.since / TIP, 0, 1), a = -.22 * Math.sin(Math.min(1, u * 2.6) * Math.PI) * (u < .385 ? 1 : 0) + 1.15 * u * u * u;
      this.deckAt.addScaledVector(F, Math.max(5, this.pace * .8) * dt); this.deckTurn.premultiply(this.q1.setFromAxisAngle(F, s * .9 * u * dt));
      const crown = UP.clone().multiplyScalar(Math.cos(a)).addScaledVector(R, s * Math.sin(a)), feet = this.scratch.copy(this.deckAt).addScaledVector(UP, .22);
      this.at.lerp(this.s2.copy(feet).addScaledVector(crown, .84), 1 - Math.exp(-26 * dt));
      this.go(POSES.tip, 18, .4); this.long = { torso: .2, arms: [.4, .4], legs: [.1, .1], skull: 0 };
      // The free arm goes round and round.
      if (this.held[off] && this.since > .06) this.lose(off);
      const mill = this.since * 30;
      this.turns[off === 0 ? 8 : 11].slerp(this.q1.setFromEuler(new THREE.Euler(Math.sin(mill) * 1.2 - .8, 0, (off === 0 ? -1 : 1) * (1.5 + .8 * Math.cos(mill)))), 1 - Math.exp(-22 * dt));
      this.bear(F.clone().addScaledVector(R, -.25 * s * u), crown, 24, dt);
      this.figure(f, p); this.deck(p);
      for (let i = 0; i < 2; i++) {
        const lift = i === last ? smooth((u - .35) / .4) * .5 : 0, foot = this.scratch.copy(this.deckAt).addScaledVector(UP, .24 + lift * .6).addScaledVector(F, i === last ? .22 : -.22).addScaledVector(R, -s * lift);
        p.reach(p.legs[i], foot.clone(), p.legs[i].mid.getWorldPosition(this.s2).addScaledVector(F, .4));
      }
      this.haul(p, this.at.clone().addScaledVector(UP, .75).addScaledVector(F, .75).addScaledVector(R, -s * .12), this.q2.copy(this.barFlat()).premultiply(this.q1.setFromAxisAngle(F, -s * .5 * u)).clone(), dt);
      if (u >= 1) {
        this.stood[0] = this.stood[1] = false;
        this.next(); this.v.copy(F).multiplyScalar(this.pace * .55).addScaledVector(R, s * 2.6); this.v.y = .8; this.spin.copy(F).multiplyScalar(s * 2.4);
        this.throwDeck(p, F.clone().multiplyScalar(this.pace * .8).addScaledVector(R, -s * 1.2).addScaledVector(UP, 1.6), F.clone().multiplyScalar(-s * 6).addScaledVector(UP, s * 3));
        this.host.sound('skateTransition', .6, .7);
      }
      return;
    }
    // Hung out beside it by one hand.
    this.go(POSES.star, 12, .45); this.long = { torso: .7, arms: last === 0 ? [1.2, .3] : [.3, 1.2], legs: [.5, .5], skull: 0 };
    this.v.y -= GRAVITY * .55 * dt; this.at.addScaledVector(this.v, dt);
    const crown = UP.clone().multiplyScalar(.75).addScaledVector(F, .6).addScaledVector(R, -s * .35);
    this.bear(R.clone().multiplyScalar(-s * .5).addScaledVector(F, .5).addScaledVector(UP, -.3), crown, 10, dt);
    this.figure(f, p);
    this.haul(p, this.at.clone().addScaledVector(F, 1.15).addScaledVector(UP, 1.15).addScaledVector(R, -s * .55), this.q2.copy(this.barFlat()).premultiply(this.q1.setFromAxisAngle(F, -s * .8)).clone(), dt);
    this.look(.3);
    if (this.since > .26 || this.at.y < this.floor + .7) { this.letGo(.7); this.arm[last].v = -16; this.spin.copy(F).multiplyScalar(s * 5).addScaledVector(R, -3); this.collapse(p, 'side'); }
  }

  /** HIT. Bent round it and gone, the way it was going. In the air one hand is still on the bar: for a while. */
  private hit(f: KiteStageFrame, p: KitePuppet): void {
    const dt = f.dt, F = this.F, R = this.R, blow = this.blow, s = Math.sign(blow.dot(R)) || this.side;
    const first = s > 0 ? 1 : 0, last = 1 - first;
    if (this.phase === 0) {
      if (this.since <= dt * 1.5) {
        this.look(.6); this.aloft = !Number.isFinite(this.floor) || this.at.y - this.floor > 3;
        this.host.sound('bodySlam', .9, 1); this.host.sound('crunch', .4, 1.2); this.host.sparks(16, 0xfff0c0, .5, this.at); this.host.puff('dustRing', this.at, 2, 1.2);
        this.torso.v = -26; this.lose(first);
        this.throwDeck(p, F.clone().multiplyScalar(this.pace * .45).addScaledVector(blow, -2.4).addScaledVector(UP, 2.6), F.clone().multiplyScalar(s * 9).addScaledVector(R, -7));
      }
      this.go(POSES.fold, 32, .6); this.long = { torso: -.5, arms: [.5, .5], legs: [.4, .4], skull: .4 };
      this.at.addScaledVector(blow, 6.5 * dt).addScaledVector(F, this.pace * .4 * dt).addScaledVector(UP, 1.2 * dt);
      this.bear(blow.clone().multiplyScalar(-1).addScaledVector(F, .35), UP.clone().addScaledVector(blow, .25), 22, dt);
      this.figure(f, p);
      this.haul(p, this.at.clone().addScaledVector(UP, .85).addScaledVector(F, .75), this.barTurn, dt);
      if (this.since > .12) {
        this.next();
        if (this.aloft) { this.grip.copy(this.host.kite()!.gripPoint(last, this.s2)); this.hipsFrom.copy(this.at); this.kiteFrom.copy(this.host.kite()!.root.position); }
        else {
          this.letGo(.7); this.arm[last].v = -14;
          this.v.copy(blow).multiplyScalar(6.4).addScaledVector(F, this.pace * .28); this.v.y = 6.4;
          this.spin.copy(this.s2.copy(UP).cross(blow)).multiplyScalar(-7.5).addScaledVector(UP, s * 3);
        }
      }
      return;
    }
    if (!this.aloft) {
      this.go(POSES.star, 13, .4); this.long = { torso: .4, arms: [.7, .7], legs: [.5, .5], skull: 0 };
      this.v.y -= GRAVITY * dt; this.at.addScaledVector(this.v, dt); this.tumble(dt); this.look(.3);
      this.figure(f, p);
      if (this.v.y < -1 && this.at.y < this.floor + 1.1 || this.since > .8) this.collapse(p, 'back');
      return;
    }
    if (this.phase === 1) {
      // By one hand, out to the side and back again.
      const t = this.since;
      this.grip.addScaledVector(F, 3.2 * dt);
      this.cling(f, p, first, this.grip, -1.0 * s * Math.cos(t * 6.4 - 1.1) * Math.exp(-1.1 * t), 2.75 * smooth((t - .12) / .42));
      if (t > .66) this.slip(last);
      return;
    }
    this.plunge(f, p);
  }
}
