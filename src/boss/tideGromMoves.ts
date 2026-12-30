import * as THREE from 'three';
import { KING } from '../levels/king-tide';
import type { GromAct, GromKind, GromState, StoolState, TideEvent, TideEventKind } from './tideTypes';

// A GROM'S BODY: where it stands, and how it gets from there to somewhere else. What it does next, and what the rider
// does to it, is tideGroms.ts.
//
// The stools bob, lean, sink, jump and drift. So a grom that stands on one has its place in that stool's own frame, and
// is put there again every step; one that is on its way to a stool is on its way to a place in that stool's frame, and
// comes down where the stool has got to by then. Only a grom with nothing under it or before it goes by its own weight.

/** What the groms have to know of the fight. */
export interface GromWorld {
  readonly stools: readonly StoolState[];
  /** Top of the sand while it can be stood on, else null. */
  readonly sand: number | null;
  readonly sea: number;
  readonly rider: { readonly at: THREE.Vector3; readonly v: THREE.Vector3; readonly alive: boolean; readonly guarded: boolean };
  /** No new lunge may begin now: one of his blows is about to land, or he is open. */
  readonly hold: boolean;
  readonly events: TideEvent[];
  /** The stool he stands on himself: nobody hops into his legs. */
  readonly taken?: number | null;
  /** Where he stands, if that is among the stools: nobody comes up between his feet. */
  readonly king?: THREE.Vector3 | null;
}

/** The share of a hop that is the gather for it: its feet are still down. */
export const HOP_GATHER = .37;
/** The share of a climb that is up the outside of the log; the rest is over the rim, on its belly, and on to its feet. */
export const CLIMB_RIM = .62;
/** The new king: when it pushes the band back, when it slaps its belly, and how long all of it is (s). The band is over it at 0. */
export const HEIR = { push: .9, slap: 2, span: 2.7 } as const;

/** How a kind goes about things. `tall` is what a sole finds of it (m). Seconds for a hop to the next stool, a short one and a
 * climb; the crouch, of the first of them and of the last; how far and how fast it lunges (m, m/s); and how long it looks
 * about it between two hops (s). */
interface Ways { tall: number; hop: number; waddle: number; climb: number; crouch: readonly [number, number]; lunge: number; speed: number; wait: number; }
export const WAYS: Readonly<Record<GromKind, Ways>> = {
  grom: { tall: 1.15, hop: .95, waddle: .42, climb: .95, crouch: [.8, .65], lunge: 3.2, speed: 7, wait: .22 },
  urchin: { tall: 1.3, hop: 1.2, waddle: .54, climb: 1.15, crouch: [.95, .8], lunge: 2.4, speed: 5.5, wait: .4 },
};
/** Half its width, for a sole or a spin; and how long it is dizzy (s). */
export const GROM_HALF = .5, DIZZY = 1;
/** How long it lies there flat, how long a fin has it, and for how long one that has been flung away is meant to be seen (s). */
export const TAKES = { flat: .55, gulped: .9, flung: 1.4 } as const;
/** How far in from the rim it stands at the most, how far outside it climbs, and how far under the surface it is out of sight (m). */
export const RIM = .35, UNDER = 1.55;
const BARK = .42;
/** The pull on one that has been spun away, and on one that comes down again; the last of a lunge, in which it brakes (m). */
const PULL = 30, TOSS_PULL = 26, BRAKE = .5;
/** The speed that takes it this high (m). */
export const upTo = (height: number): number => Math.sqrt(2 * TOSS_PULL * height);

const _e = new THREE.Euler(), _p = new THREE.Vector3(), _q = new THREE.Vector3();
const { lerp: mix, clamp } = THREE.MathUtils;
const smooth = (u: number): number => { const k = clamp(u, 0, 1); return k * k * (3 - 2 * k); };
/** A bearing brought round toward another, by no more than `most`. */
export const turnTo = (from: number, to: number, most: number): number => from + clamp(Math.atan2(Math.sin(to - from), Math.cos(to - from)), -most, most);

/** The stools as something to stand on, and what they have done since the step before. */
export class Footing {
  world!: GromWorld;
  private readonly was: THREE.Vector3[] = [];
  private readonly turned: number[] = [];
  /** How fast each goes (m/s), how far it has turned in this step, and whether it has come round to the other end of its row. */
  readonly v: THREE.Vector3[] = []; readonly turn: number[] = []; readonly wrapped: boolean[] = [];

  take(dt: number, world: GromWorld): void {
    this.world = world;
    for (const [i, s] of world.stools.entries()) {
      const was = this.was[i] ??= s.at.clone(), v = this.v[i] ??= new THREE.Vector3();
      this.wrapped[i] = Math.hypot(s.at.x - was.x, s.at.z - was.z) > 3;
      if (this.wrapped[i]) v.set(0, 0, 0); else v.subVectors(s.at, was).divideScalar(dt);
      this.turn[i] = s.turn - (this.turned[i] ?? s.turn);
      this.turned[i] = s.turn; was.copy(s.at);
    }
  }
  forget(): void { this.was.length = this.turned.length = this.v.length = this.turn.length = this.wrapped.length = 0; }

  /** What lies between the stools: the sand, or the sea once that is over it. */
  get floor(): number { return Math.max(this.world.sea, this.world.sand ?? -Infinity); }
  /** What a grom stands on there: the sand, or, up to its chest in the sea, nothing. */
  get ground(): number { return Math.max(this.world.sea - .7, this.world.sand ?? -Infinity); }
  /** How far a stool stands out of that. */
  out(i: number): number { return this.world.stools[i].at.y - this.floor; }
  /** There is a stool there, it is not under water, and it has not just gone from under everybody to the far end of its row. */
  holds(i: number): boolean {
    const s = this.world.stools[i];
    return !!s && s.state === 'whole' && s.kind === 'log' && s.at.y > this.world.sea + .1 && !this.wrapped[i];
  }
  /** It is on its way down, and nearly there. */
  sinking(i: number): boolean { return this.world.sand === null && this.out(i) < .5 || this.v[i].y < -.2 && this.out(i) < 1.05; }
  /** One that nothing is about to come down on, and that is no trouble to be on. */
  safe(i: number): boolean { return this.holds(i) && this.world.stools[i].rim !== 'danger' && i !== this.world.taken && !this.sinking(i); }
  /** One to hop on to. */
  fit(i: number): boolean { return this.safe(i) && this.out(i) >= .55; }

  /** A place on a stool's top, given in its own frame, in level space. (A log is turned first, and leant about the level's axes after.) */
  top(i: number, x: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    const s = this.world.stools[i], c = Math.cos(s.turn), n = Math.sin(s.turn);
    return out.set(x * c + z * n, 0, z * c - x * n).applyEuler(_e.set(s.tiltX, 0, s.tiltZ)).add(s.at);
  }
  /** And back: (x, z) from its middle, in level space, as a place in its frame. */
  place(i: number, x: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    const { turn } = this.world.stools[i], c = Math.cos(turn), n = Math.sin(turn);
    return out.set(x * c - z * n, 0, x * n + z * c);
  }
  /** There is water at this spot, and not the sand of the bar. */
  wet(x: number, z: number): boolean { return this.world.sand === null || Math.abs(x) > KING.bar.x || Math.abs(z) > KING.bar.z; }
  tell(kind: TideEventKind, at: THREE.Vector3, power: number): void { this.world.events.push({ kind, at: at.clone(), power }); }
  /** Through the surface, up or down, since it was at this height. */
  splash(at: THREE.Vector3, wasY: number, power: number): void {
    const { sea } = this.world;
    if ((wasY < sea) !== (at.y < sea) && this.wet(at.x, at.z)) this.tell('splash', _p.copy(at).setY(sea), power);
  }
}

/** Where a hop ends: on a stool, on the sand, under (off a rim into the sea, or down into the sand), or on somebody's head. */
export type HopEnd = 'stool' | 'sand' | 'under' | 'head';
/** What it is there for. Only those of a wave are for the rider to beat. */
export type GromRole = 'wave' | 'perch' | 'bolt' | 'late' | 'pupil' | 'heir';

export class Grom implements GromState {
  kind: GromKind = 'grom'; act: GromAct = 'off'; role: GromRole = 'wave';
  t = 0; span = 0; serial = 0; yaw = 0; heat = 0;
  readonly at = new THREE.Vector3();
  /** The stool it is on, or -1; and its place there, in that stool's frame (with no stool: in level space). */
  stool = -1; readonly place = new THREE.Vector3();
  /** How far off its place it still is: it is there in a moment. With no stool, the height it stands at, if that is not the ground's. */
  readonly slack = new THREE.Vector3(); rest: number | null = null;
  /** It has been sent for and is not here yet: seconds still to go, or -1. */
  due = -1;
  /** The one stool it keeps to, and comes up on again when it has gone under with it; or -1. */
  home = -1;
  /** Seconds it still looks about it, and seconds it still cannot hurt anybody. */
  wait = 0; calm = 0;
  /** The hop it is about, or the lunge: where to (a stool, and a place there), and how high over the straight line. */
  end: HopEnd = 'stool'; goal = -1; readonly spot = new THREE.Vector3(); lift = 0;
  /** Lunging: which way, how far, and how far it has got; where on that way the rim is that it leaves by, and the one it comes in over (m). */
  dirX = 0; dirZ = 1; run = 0; gone = 0; leave = 0; enter = 0;
  /** The one it is to learn from, or the one that is to learn from it. */
  other: Grom | null = null;
  /** Hops it has made, and which way round it goes. */
  hops = 0; way = 1;
  /** Its body, now and a step ago, for a sole to come down on. */
  readonly box = new THREE.Box3(); readonly was = new THREE.Box3();
  /** Off the ground: in the second part of a hop, or knocked flat in the air. Where from. And how it goes by its own weight. */
  private flying = false; private readonly from = new THREE.Vector3(); private readonly v = new THREE.Vector3();
  /** The height it began a climb, or its end, at. */
  private low = 0;

  constructor(readonly id: number) {}

  get ways(): Ways { return WAYS[this.kind]; }
  /** On its feet somewhere. */
  get stands(): boolean { return this.act === 'idle' || this.act === 'crouch' || this.act === 'dizzy' || this.act === 'cheer'; }
  get airborne(): boolean { return this.act === 'hop' && this.flying; }
  /** There, and not done for. */
  get lives(): boolean { return this.stands || this.act === 'climb' || this.act === 'hop' || this.act === 'lunge' || this.act === 'tossed'; }

  set(act: GromAct, span = 0): void { this.act = act; this.t = 0; this.span = span; this.serial++; }
  off(): void {
    this.set('off');
    this.role = 'wave'; this.due = this.home = this.stool = this.goal = -1; this.other = this.rest = null;
    this.heat = this.hops = 0; this.flying = false; this.slack.set(0, 0, 0); this.box.makeEmpty(); this.was.makeEmpty();
  }

  /** Its body as it is now. `first`: it was nowhere before. */
  measure(first = false): void {
    const { at, act, box } = this, k = act === 'crouch' ? 1 - .25 * this.heat : act === 'lunge' ? .85 : act === 'flat' ? .2 : 1;
    this.was.copy(box);
    box.min.set(at.x - GROM_HALF, at.y, at.z - GROM_HALF);
    box.max.set(at.x + GROM_HALF, at.y + this.ways.tall * k, at.z + GROM_HALF);
    if (first || this.was.isEmpty()) this.was.copy(box);
  }

  // ---- beginnings ----------------------------------------------------------------------------

  /** Up out of what lies round a stool, on this side of it (a bearing in level space), and over its rim. `shown`: it stands at
   * the foot of it already. */
  climb(f: Footing, stool: number, bearing: number, shown = false): void {
    const s = f.world.stools[stool], r = s.r - .8;
    this.stool = stool; this.due = -1;
    f.place(stool, Math.sin(bearing) * r, Math.cos(bearing) * r, this.place);
    this.low = (shown ? this.at.y : f.floor - UNDER) - s.at.y;
    if (!shown) this.yaw = bearing + Math.PI;
    this.set('climb', this.ways.climb); this.rise(f); this.measure(!shown);
  }
  /** Off its feet and on to somewhere else. */
  hop(end: HopEnd, goal: number, x: number, z: number, lift: number, span: number): void {
    this.end = end; this.goal = goal; this.spot.set(x, 0, z); this.lift = lift;
    this.flying = false; this.hops++; this.set('hop', span);
  }
  /** Gather for a lunge, as aimed. */
  crouch(late: number): void { this.gone = 0; this.set('crouch', mix(...this.ways.crouch, late)); }
  /** Up in the air by no will of its own, and down again by its own weight: on its stool, if that is still there. */
  toss(up: number, x = 0, z = 0): void { this.v.set(x, up, z); this.heat = 0; this.flying = false; this.goal = -1; this.set('tossed', 2 * Math.max(0, up) / TOSS_PULL); }
  /** For good. */
  fling(act: 'spun' | 'yelp', x: number, y: number, z: number): void { this.v.set(x, y, z); this.stool = -1; this.heat = 0; this.set(act, TAKES.flung); }
  /** Stamped flat where it is; one that is caught in the air goes down first, on what is under it. */
  flatten(f: Footing): void {
    const { stools } = f.world, up = this.airborne || this.act === 'tossed' || this.act === 'lunge';
    if (up) this.settle(f, stools.findIndex((s, i) => f.holds(i) && Math.hypot(s.at.x - this.at.x, s.at.z - this.at.z) < s.r + .2));
    else if (this.act === 'climb') this.settle(f, this.stool);
    this.v.set(0, -7, 0); this.heat = 0; this.goal = -1; this.flying = up; this.set('flat', TAKES.flat);
  }
  gulp(): void { this.low = this.at.y; this.stool = -1; this.set('gulped', TAKES.gulped); }

  // ---- the step ------------------------------------------------------------------------------

  /** One fixed step of what it is about. */
  move(dt: number, f: Footing): void {
    const { act } = this;
    this.t += dt; this.calm = Math.max(0, this.calm - dt); this.slack.multiplyScalar(Math.exp(-16 * dt));
    if (act !== 'crouch' && act !== 'lunge') this.heat = Math.max(0, this.heat - 6 * dt);
    if (this.stool >= 0 && act !== 'lunge' && act !== 'hop') this.yaw += f.turn[this.stool] ?? 0;
    switch (act) {
      case 'climb': this.climbing(f); break;
      case 'hop': this.hopping(dt, f); break;
      case 'crouch':
        if (!this.stand(f)) break;
        this.heat = Math.min(1, this.t / this.span); this.yaw = turnTo(this.yaw, Math.atan2(this.dirX, this.dirZ), 8 * dt);
        if (this.t >= this.span) this.leap(f);
        break;
      case 'lunge': this.lunging(dt, f); break;
      case 'dizzy': if (this.stand(f) && this.t >= this.span) { this.set('idle'); this.wait = .25; } break;
      case 'tossed': this.falling(dt, f); break;
      case 'spun': case 'yelp': this.flung(dt, f); break;
      case 'flat': if (this.flying) this.falling(dt, f); else if (this.stand(f) && this.t >= this.span) this.off(); break;
      case 'gulped': this.gulped(dt, f); break;
      case 'perch': this.perching(dt, f); break;
      // (up and down on the spot, not all of them together)
      case 'cheer': if (this.stand(f)) this.at.y += .3 * Math.abs(Math.sin(Math.max(0, this.t - .11 * (this.id % 3)) * 7)); break;
      case 'heir':
        this.stand(f);
        if (this.t >= HEIR.slap && this.t - dt < HEIR.slap) f.tell('pip', _p.copy(this.at).setY(this.at.y + .5), 1);
        break;
      default: this.stand(f);
    }
    if (this.act !== 'off') this.measure();
  }

  /** Put it on its place again; false if there is no such place any more, and it falls. */
  private stand(f: Footing): boolean {
    const i = this.stool;
    if (i < 0) this.at.set(this.place.x, this.rest ?? f.ground, this.place.z).add(this.slack);
    else if (f.holds(i)) f.top(i, this.place.x, this.place.z, this.at).add(this.slack);
    else if (f.wrapped[i]) { this.sunk(); return false; }
    else if (this.act === 'flat') { this.off(); return false; }
    else {
      // Off its feet with a start, and out over the nearest rim.
      const { at } = f.world.stools[i], dx = this.at.x - at.x, dz = this.at.z - at.z, d = Math.hypot(dx, dz) || 1;
      this.toss(5, dx / d * 2.4, dz / d * 2.4); return false;
    }
    return true;
  }
  /** Gone under: for good, unless its own stool will bring it up again. */
  private sunk(): void {
    const { home } = this; this.off();
    if (home >= 0) { this.home = this.goal = home; this.due = 0; }
  }
  /** Let this stool (or, with -1, the ground) be what it is on, near where it is now. */
  settle(f: Footing, i: number): void {
    this.stool = i;
    if (i < 0) { this.place.copy(this.at); this.slack.set(0, Math.max(0, this.at.y - f.ground), 0); return; }
    const s = f.world.stools[i], { place } = this;
    f.place(i, this.at.x - s.at.x, this.at.z - s.at.z, place); place.clampLength(0, s.r - RIM);
    this.slack.subVectors(this.at, f.top(i, place.x, place.z, _q));
  }

  private rise(f: Footing): void {
    const s = f.world.stools[this.stool], u = Math.min(1, this.t / this.span), w = (u - CLIMB_RIM) / (1 - CLIMB_RIM), d = this.place.length();
    // Two pulls up the bark; then its belly is on the rim, and it is over.
    const up = w < 0 ? mix(this.low, -.35, .5 * smooth(u / CLIMB_RIM * 2) + .5 * smooth(u / CLIMB_RIM * 2 - 1)) : mix(-.35, 0, smooth(w * 1.6)) + .34 * Math.sin(Math.PI * w);
    const r = mix(s.r + BARK, d, smooth((w - .15) / .85));
    f.top(this.stool, this.place.x / d * r, this.place.z / d * r, this.at).y += up;
  }
  private climbing(f: Footing): void {
    if (!f.holds(this.stool)) { this.stand(f); return; }
    const y = this.at.y; this.rise(f); f.splash(this.at, y, .2);
    if (this.t >= this.span) { this.set('idle'); this.wait = this.ways.wait; this.calm = 1; }
  }

  /** Where the hop ends, as things are now. */
  private landing(f: Footing, out: THREE.Vector3): THREE.Vector3 {
    const { spot, goal, end, other } = this;
    if (end === 'stool') return f.top(goal, spot.x, spot.z, out);
    if (end === 'head') return out.copy(other!.at).setY(other!.box.max.y);
    if (end === 'sand') return out.set(spot.x, f.ground, spot.z);
    if (goal >= 0) f.top(goal, spot.x, spot.z, out); else out.copy(spot);
    return out.setY(f.floor - UNDER);
  }
  /** What it was hopping to is not there any more. */
  private astray(f: Footing): boolean {
    const { end, goal } = this;
    return end === 'stool' ? !f.holds(goal) : end === 'head' ? !this.other?.stands : end === 'under' && goal >= 0 && f.wrapped[goal];
  }
  private hopping(dt: number, f: Footing): void {
    const { at, from, end } = this, start = this.span * HOP_GATHER;
    if (!this.flying) {
      if (!this.stand(f)) return;
      const to = this.astray(f) ? null : this.landing(f, _q);
      if (to && Math.hypot(to.x - at.x, to.z - at.z) > .1) this.yaw = turnTo(this.yaw, Math.atan2(to.x - at.x, to.z - at.z), 14 * dt);
      if (this.t < start) return;
      // (things may have changed since it made up its mind)
      if (!to || end === 'stool' && this.goal !== this.stool && !f.fit(this.goal)) { this.goal = -1; this.set('idle'); this.wait = .12; return; }
      this.flying = true; this.rest = null; from.copy(at); if (end !== 'under') this.stool = -1;
    }
    const air = this.span - start, s = this.t - start, u = Math.min(1, s / air), y = at.y;
    if (this.astray(f)) { this.stool = -1; this.toss(4 * this.lift * (1 - 2 * u) / air, (at.x - from.x) / Math.max(dt, s), (at.z - from.z) / Math.max(dt, s)); return; }
    at.lerpVectors(from, this.landing(f, _q), u).y += 4 * this.lift * u * (1 - u);
    f.splash(at, y, .3);
    if (u < 1) return;
    this.flying = false;
    if (end === 'under') this.sunk();
    else if (end === 'head') this.pricked(f);
    else { this.stool = end === 'stool' ? this.goal : -1; this.place.copy(this.spot); this.goal = -1; this.set('idle'); this.wait = this.ways.wait; }
  }
  /** Down on an urchin's spines, and up again, a good deal faster. The urchin has only now noticed anything. */
  private pricked(f: Footing): void {
    const other = this.other!, a = Math.atan2(this.at.x, this.at.z || 1) + .5;
    f.tell('gromYelp', this.at, 1);
    other.other = this.other = null; other.wait = .55; other.calm = 1;
    this.fling('yelp', Math.sin(a) * 12, 17, Math.cos(a) * 12);
  }
  /** Where it will be `after` seconds from now in the hop it is about, or about to begin, if the stools stay as they are. */
  ahead(after: number, f: Footing, out: THREE.Vector3): THREE.Vector3 {
    const start = this.span * HOP_GATHER, t = (this.act === 'hop' ? this.t : 0) + after, u = clamp((t - start) / (this.span - start), 0, 1);
    if (this.astray(f)) return out.copy(this.at);
    out.lerpVectors(this.airborne ? this.from : this.at, this.landing(f, _q), u).y += 4 * this.lift * u * (1 - u);
    return out;
  }

  private leap(f: Footing): void {
    const { at, dirX, dirZ } = this, next = f.world.stools[this.goal];
    // (the way over to the next stool was open when it took aim; if it is not now, it stops at the rim)
    if (next && (!f.fit(this.goal) || Math.hypot(at.x + dirX * this.run - next.at.x, at.z + dirZ * this.run - next.at.z) > next.r - RIM + .05)) { this.goal = -1; this.run = this.leave; }
    this.from.subVectors(at, f.world.stools[this.stool].at); this.heat = 1;
    const brake = Math.min(this.run, BRAKE); this.set('lunge', (this.run - brake + 1.8 * brake) / this.ways.speed);
  }
  /** Along the top at one speed, and out of it over the last half metre; over a gap, from the one top to the other. */
  private lunging(dt: number, f: Footing): void {
    const { at, goal, from, dirX, dirZ } = this, i = this.stool;
    if (!f.holds(i) || goal >= 0 && !f.holds(goal)) { if (goal >= 0) this.stool = -1; this.toss(4, dirX * 3, dirZ * 3); return; }
    this.gone = Math.min(this.run, this.gone + this.ways.speed * Math.min(1, Math.sqrt(Math.max(.04, (this.run - this.gone) / BRAKE))) * dt);
    this.over(f, i, from.x + dirX * this.gone, from.z + dirZ * this.gone, at);
    if (goal >= 0) {
      const { at: to } = f.world.stools[goal], y = at.y; this.over(f, goal, at.x - to.x, at.z - to.z, at);
      at.y = mix(y, at.y, smooth((this.gone - this.leave) / Math.max(.1, this.enter - this.leave)));
    }
    at.y += (goal >= 0 ? .5 : .2) * Math.sin(Math.PI * this.gone / this.run);
    if (this.gone >= this.run) this.spent(f);
  }
  /** (x, z) from the middle of a stool, on its top. */
  private over(f: Footing, i: number, x: number, z: number, out: THREE.Vector3): void { f.place(i, x, z, _p); f.top(i, _p.x, _p.z, out); }
  /** Its lunge is over, wherever it has got to. */
  spent(f: Footing): void { this.settle(f, this.goal >= 0 && this.gone > this.enter ? this.goal : this.stool); this.goal = -1; this.set('dizzy', DIZZY); }

  /** By its own weight: up from its stool and down on it again; or past where that was, and into the sea. */
  private falling(dt: number, f: Footing): void {
    const { at, v, slack } = this, { sea, stools } = f.world, y = at.y, i = this.stool; let floor = -Infinity;
    v.y -= TOSS_PULL * dt; const up = y + v.y * dt;
    if (i >= 0 && f.holds(i)) {
      f.top(i, this.place.x, this.place.z, at); floor = at.y;
      at.set(at.x + slack.x, Math.max(up, floor), at.z + slack.z);
    } else {
      // (outward, so as not to come down through what is left of it)
      if (i >= 0 && !v.x && !v.z) { const s = stools[i].at, d = Math.hypot(at.x - s.x, at.z - s.z) || 1; v.x = (at.x - s.x) / d * 2; v.z = (at.z - s.z) / d * 2; }
      this.stool = -1; at.x += v.x * dt; at.z += v.z * dt;
      if (!f.wet(at.x, at.z)) floor = f.ground;
      at.y = Math.max(up, floor);
    }
    f.splash(at, y, .35);
    const landed = v.y < 0 && at.y <= floor;
    if (at.y < sea - UNDER) this.sunk();
    else if (this.act === 'flat') { if (landed) { this.flying = false; slack.set(0, 0, 0); if (this.stool < 0) this.settle(f, -1); this.span = Math.max(this.span, this.t + .35); } }
    else if (landed) { slack.y = 0; if (this.stool < 0) this.settle(f, -1); this.set('dizzy', DIZZY); }
    // (how long yet, so that whoever draws it can have it the right way up in time)
    else this.span = this.t + (v.y + Math.sqrt(v.y * v.y + 2 * TOSS_PULL * Math.max(0, at.y - Math.max(floor, sea)))) / TOSS_PULL;
  }
  private flung(dt: number, f: Footing): void {
    const { at, v } = this, { y } = at;
    v.y -= PULL * dt; at.addScaledVector(v, dt); f.splash(at, y, .35);
    if (at.y < f.world.sea - UNDER || this.t > 3) this.off();
  }
  /** Up in its teeth, and down with them. */
  private gulped(dt: number, f: Footing): void {
    const u = Math.min(1, this.t / this.span);
    if (this.t <= dt) f.tell('gulp', this.at, 1);
    this.at.y = this.low + .55 * Math.sin(Math.PI * Math.min(1, u * 2.2)) - 2.4 * smooth((u - .3) / .7);
    if (u >= 1) this.off();
  }
  /** On the king: it looks, and looks again; then up and down on him with both feet. */
  private perching(dt: number, f: Footing): void {
    const T = .64, t = this.t - 1.1, k = (t % T / T - .3) / .7;
    this.at.copy(this.place); if (t > 0 && k > 0) this.at.y += 4 * .8 * k * (1 - k);
    if (t >= T && Math.floor(t / T) !== Math.floor((t - dt) / T)) f.tell('pat', this.at, .4);
  }
}
