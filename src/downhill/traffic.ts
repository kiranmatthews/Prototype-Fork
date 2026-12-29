import { CRATE_SIZE } from '../crateDimensions';
import type { CustomComponent } from '../level';
import { clamp, mix, smooth } from './course';
import type { DownhillRoad } from './road';

/** What else is on a downhill road. The level lists it by the metre where he should meet it, and everything is
 * timed from the rider: a run started late or ridden slowly still meets it all there, and the same run meets it
 * the same way every time. Rules only, in metres along (s) and across (u, + right); trafficView.ts draws it. */
export type RoadMeeting =
  /** A golf cart: coming `up` the road in its own lane, or pottering `down` it ahead of him. */
  | { kind: 'cart'; at: number; way: 'up' | 'down'; speed: number; lane?: number }
  /** Stones off the bank on one side, 1 right or -1 left. They have stopped rolling when he gets there. */
  | { kind: 'stones'; at: number; from: 1 | -1 }
  /** One side of the road coned off for so many metres. */
  | { kind: 'cones'; at: number; side: 1 | -1; length: number };

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const sided = (v: unknown): boolean => v === 1 || v === -1;

export function validMeetings(value: unknown): value is RoadMeeting[] {
  return Array.isArray(value) && value.length <= 64 && value.every((m: RoadMeeting) => {
    if (!m || typeof m !== 'object' || !finite(m.at) || m.at < 0 || m.at > 100000) return false;
    if (m.kind === 'cart') return (m.way === 'up' || m.way === 'down') && finite(m.speed) && m.speed > 0 && m.speed <= 25 &&
      (m.lane === undefined || finite(m.lane) && Math.abs(m.lane) <= 20);
    if (m.kind === 'stones') return sided(m.from);
    return m.kind === 'cones' && sided(m.side) && finite(m.length) && m.length >= 10 && m.length <= 200;
  });
}

export const ROAD_TRAFFIC = Object.freeze({
  /** The game's golf cart, a size up: length, width and height of what can be hit. */
  cart: { scale: 1.18, long: 3.7, wide: 2.3, high: 2.45 } as const,
  /** How much of him counts, across and along: on his feet or his board, and lying. */
  rider: .3,
  body: .65,
  /** The middle of a lane, as a share of the road's half width. */
  lane: .52,
  /** A cart is out on the road this many seconds before he meets it. */
  ahead: 8,
  /** Closer than this to its side is a close shave: about as far as his arm reaches. On a wide road it has to be sought. */
  shave: 1.4,
  /** It keeps this far behind him before it is put away. */
  behind: 90,
  /** The driver leans on the horn this many seconds before they meet, and gives him what room there is. */
  horn: 1.5,
  room: .45,
  /** From this far off it brakes for somebody in its way, and stands about eight metres from him. The shot of him is
   * between the two. It follows him no closer. */
  apart: 9,
  /** Bumper to bumper, when one comes up behind another that waits. */
  queue: 2,
  /** It drives no closer than this to either end of the road. */
  stop: 7,
  /** It moves across the road at this many m/s at the most, and begins so many metres before what it goes round: a base, and
   * more for every metre it has to go across. */
  swerve: 2.6,
  early: [8, 6] as const,
  /** Where only one can get by, it waits this far before the place for the one that comes the other way, so that there is
   * room to get back into its lane: a base, and more for every metre of that. */
  narrow: [6, 6.5] as const,
  /** Seconds a stone rolls for, and how long it has been still when he gets there. */
  roll: 1.9,
  still: 1.3,
  /** Stones smaller than this only rattle the wheels. */
  trip: .3,
  /** Slower than this against a cart, m/s, and it is only something to steer round. */
  knock: 5,
  /** With less road than this beyond its side, whoever strikes that side is not spun off it, or he would be thrown off the
   * road: he goes back over its bonnet, toward the middle. */
  spun: 3,
});

/** The rider as the road sees him. */
export interface RoadRider {
  s: number;
  u: number;
  /** Along the road, m/s. */
  v: number;
  /** His feet above it, metres. */
  lift: number;
  /** On the board and able to be hit. */
  up: boolean;
  /** Thrown, sliding or lying. A cart brakes for him as hard as it can, and what does not stop in time stops at him. */
  down: boolean;
  /** On his own feet. */
  afoot: boolean;
  /** Mid-spin, or not to be stopped by anything: whatever he meets is what goes flying. */
  swinging: boolean;
}

export interface RoadCart {
  readonly meeting: Extract<RoadMeeting, { kind: 'cart' }>;
  /** Index into the drawn palettes and drivers. */
  readonly look: number;
  phase: 'waiting' | 'driving' | 'hit' | 'flung' | 'gone';
  s: number;
  u: number;
  /** Along the road, + downhill. */
  v: number;
  steer: number;
  /** How far it is turned out of the line of the road, radians, + to its driver's right. */
  turn: number;
  /** Metres driven, for the wheels. */
  driven: number;
  /** 1 the moment something struck it .. 0. */
  shaken: number;
  honked: boolean;
  passed: boolean;
  /** Metres down the road from him, a step ago. */
  gap: number;
  /** He was up against it a step ago. */
  touched: boolean;
}

export interface RoadStone {
  readonly r: number;
  readonly from: number;
  readonly to: number;
  readonly s0: number;
  readonly s1: number;
  readonly delay: number;
  /** 0 on the bank .. 1 where it stops. */
  rolled: number;
  s: number;
  u: number;
  /** Above the ground while it bounces. */
  hop: number;
  struck: boolean;
}

export interface RoadCone {
  readonly s0: number;
  readonly u0: number;
  /** Seconds since it was sent flying, or -1. */
  flung: number;
  /** Its way: along, across and up, m/s. */
  vs: number;
  vu: number;
  vy: number;
}

export type RoadEvent =
  | { kind: 'horn'; cart: RoadCart }
  /** He went by with `room` metres to spare. */
  | { kind: 'close'; cart: RoadCart; room: number }
  /** Struck it: `square` across its front, or only its side. `side` is the way he goes: 1 right, -1 left. */
  | { kind: 'hit'; cart: RoadCart; square: boolean; side: 1 | -1 }
  /** Up against it without a knock: it is in his way, and he has to go round. */
  | { kind: 'against'; cart: RoadCart }
  | { kind: 'swung'; cart: RoadCart }
  | { kind: 'stone'; stone: RoadStone }
  | { kind: 'cone'; cone: RoadCone };

/** Something of the level's own that stands on the road: where its middle is, and half its width as the road sees it, across
 * and, if that is another, along. */
export interface RoadObstacle { s: number; u: number; half: number; along?: number }

/** What a level has standing on this road: its crates and checkpoints, and any rail for as far as it comes in over the asphalt,
 * low enough for a cart to run into. */
export function obstaclesOn(road: Pick<DownhillRoad, 'locate' | 'heading' | 'height' | 'length' | 'halfWidth'>, components: readonly CustomComponent[]): RoadObstacle[] {
  const found: RoadObstacle[] = [], at = (x: number, y: number, z: number) => road.locate(x, z, -1, { s: 0, u: 0 }, 45, y);
  for (const c of components) {
    if (c.t === 'crate' || c.t === 'checkpoint') {
      const { s, u } = at(...c.p), turned = road.heading(s) + (c.yaw ?? 0) * Math.PI / 180;
      if (Math.abs(u) < road.halfWidth + 1) found.push({ s, u, half: CRATE_SIZE / 2 * (Math.abs(Math.cos(turned)) + Math.abs(Math.sin(turned))) });
    } else if (c.t === 'rail') {
      const turned = (c.yaw ?? 0) * Math.PI / 180, half = (c.len ?? 12) / 2, line: readonly (readonly number[])[] = c.pts ?? [-half, half].map(d => [Math.sin(turned) * d, Math.cos(turned) * d]);
      const along: number[] = [], across: number[] = [];
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i], steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1;
        for (let k = 0; k <= steps; k++) {
          const f = k / steps, y = c.p[1] + mix(a[3] ?? 0, b[3] ?? 0, f);
          const { s, u } = at(c.p[0] + mix(a[0], b[0], f), y, c.p[2] + mix(a[1], b[1], f)), up = y - road.height(s);
          if (s > 0 && s < road.length && Math.abs(u) < road.halfWidth && up > 0 && up < ROAD_TRAFFIC.cart.high) { along.push(s); across.push(u); }
        }
      }
      if (!along.length) continue;
      const from = Math.min(...along), to = Math.max(...along), low = Math.min(...across), high = Math.max(...across);
      found.push({ s: (from + to) / 2, u: (low + high) / 2, half: (high - low) / 2 + .1, along: (to - from) / 2 + .3 });
    }
  }
  return found;
}

/** The same handful of numbers for the same place on the same road. */
function dice(seed: number): () => number {
  let n = (Math.round(seed * 8) * 2654435761 ^ 0x5bd1e995) >>> 0;
  return () => { n = (n + 0x6d2b79f5) >>> 0; let t = Math.imul(n ^ n >>> 15, n | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

function stonesFor(at: number, from: 1 | -1, half: number): RoadStone[] {
  const r = dice(at + (from > 0 ? .5 : 0)), sizes = [.66, .54, .46, .38, .3, .25, .2, .16, .13, .1, .08];
  return sizes.map((size, i) => {
    // The big ones stop short of the far lane, which is the way through. Only gravel gets across.
    const reach = size >= ROAD_TRAFFIC.trip ? mix(-.15, .92, (i + r() * .7) / 5) : mix(-.9, .95, r());
    const s1 = at + (r() - .5) * 11, start = half + 4.8 + r() * 4.2;
    return { r: size, from: from * start, to: from * reach * half, s0: s1 - 2 - r() * 4, s1, delay: r() * .45,
      rolled: 0, s: 0, u: from * start, hop: 0, struck: false };
  });
}

/** How far from the middle of the road the long side of roadworks is. */
const CONES = { inner: .75 };

function conesFor(at: number, side: 1 | -1, length: number, half: number): RoadCone[] {
  const cones: RoadCone[] = [], put = (s: number, u: number) =>
    cones.push({ s0: at + s, u0: side * u, flung: -1, vs: 0, vu: 0, vy: 0 });
  // (a slant that turns him over in good time, close enough that he cannot slip through it, then the long straight side)
  const slant = Math.max(2, Math.round((half - .3 - CONES.inner) / .7) + 1);
  for (let i = 0; i < slant; i++) put(i * 3.4, mix(half - .3, CONES.inner, i / (slant - 1)));
  for (let s = slant * 3.4 + 2.2; s < length; s += 5.6) put(s, CONES.inner);
  return cones;
}

export class RoadTraffic {
  readonly carts: RoadCart[] = [];
  readonly stones: { at: number; rolling: number; stones: RoadStone[] }[] = [];
  readonly cones: RoadCone[] = [];
  /** What stands in the way of a cart, roadworks, crates, rails and stones once they have come down: where it begins and ends, its
   * side of the road (0 between the lanes), its middle, how far from there a cart has to stay, and the line past it. If that
   * takes the other lane as well, `stand` is how far before it the others wait, and otherwise 0. */
  private readonly blocks: { from: number; to: number; side: number; mid: number; clear: number; past: number; stand: number; fall?: { rolling: number } }[] = [];
  /** What happened this step. */
  readonly events: RoadEvent[] = [];

  constructor(readonly meetings: readonly RoadMeeting[], readonly length: number, readonly halfWidth: number, obstacles: readonly RoadObstacle[] = []) {
    const { cart } = ROAD_TRAFFIC, block = (from: number, to: number, low: number, high: number, side: number, fall?: { rolling: number }) => {
      const mid = (low + high) / 2, clear = (high - low + cart.wide) / 2 + .15, past = mid - side * clear, lane = side * halfWidth * ROAD_TRAFFIC.lane;
      const [base, more] = ROAD_TRAFFIC.narrow, stand = side && Math.abs(past + lane) < cart.wide + .05 ? base + more * Math.abs(past - lane) : 0;
      this.blocks.push({ from, to, side, mid, clear: clear - .01, past, stand, fall });
    };
    for (const { s, u, half, along = half } of obstacles) block(s - along, s + along, u - half, u + half, Math.abs(u) < .1 ? 0 : Math.sign(u));
    for (const meeting of meetings) {
      if (meeting.kind === 'cart') this.carts.push({ meeting, look: this.carts.length, phase: 'waiting', s: 0, u: 0, v: 0,
        steer: 0, turn: 0, driven: 0, shaken: 0, honked: false, passed: false, gap: 0, touched: false });
      else if (meeting.kind === 'stones') {
        const fall = { at: meeting.at, rolling: -1, stones: stonesFor(meeting.at, meeting.from, halfWidth) }, big = fall.stones.filter(stone => stone.r >= ROAD_TRAFFIC.trip);
        this.stones.push(fall);
        const inner = Math.min(...big.map(stone => stone.to * meeting.from - stone.r)), edges = [inner, halfWidth].map(u => u * meeting.from).sort((a, b) => a - b);
        block(Math.min(...big.map(stone => stone.s1 - stone.r)), Math.max(...big.map(stone => stone.s1 + stone.r)), edges[0], edges[1], meeting.from, fall);
      } else {
        const cones = conesFor(meeting.at, meeting.side, meeting.length, halfWidth), edges = [CONES.inner - .05, halfWidth].map(u => u * meeting.side).sort((a, b) => a - b);
        this.cones.push(...cones);
        block(meeting.at, Math.max(meeting.at + meeting.length, ...cones.map(cone => cone.s0 + .3)), edges[0], edges[1], meeting.side);
      }
    }
    this.blocks.sort((a, b) => a.from - b.from);
    this.reset(-1);
  }

  /** As it was before he came. What lies behind `s` has already been met. */
  reset(s: number): void {
    this.events.length = 0;
    for (const cart of this.carts) {
      cart.phase = cart.meeting.at > s + 20 ? 'waiting' : 'gone';
      cart.v = cart.steer = cart.turn = cart.driven = cart.shaken = cart.gap = 0; cart.honked = cart.passed = cart.touched = false;
    }
    for (const fall of this.stones) {
      // (stones that came down in front of an earlier attempt are still lying there for the next)
      if (fall.rolling >= 0 && fall.at > s) fall.rolling = 60;
      else if (fall.at > s || fall.rolling < 0) fall.rolling = -1;
      for (const stone of fall.stones) { stone.struck = false; this.roll(stone, fall.rolling); }
    }
    for (const cone of this.cones) { cone.flung = -1; cone.vs = cone.vu = cone.vy = 0; }
  }

  private roll(stone: RoadStone, seconds: number): void {
    const t = clamp((seconds - stone.delay) / (ROAD_TRAFFIC.roll - .45)), gone = 1 - (1 - t) ** 1.8;
    stone.rolled = gone;
    stone.s = mix(stone.s0, stone.s1, gone);
    stone.u = mix(stone.from, stone.to, gone);
    stone.hop = t > 0 && t < 1 ? Math.abs(Math.sin(t * Math.PI * 3.4)) * (1 - t) * (.25 + stone.r * 1.3) : 0;
  }

  step(dt: number, rider: RoadRider): readonly RoadEvent[] {
    this.events.length = 0;
    for (const cart of this.carts) this.drive(cart, dt, rider);
    for (const fall of this.stones) {
      if (fall.rolling < 0) {
        const soon = ROAD_TRAFFIC.roll + ROAD_TRAFFIC.still;
        const eta = (fall.at - rider.s) / Math.max(rider.v, 10);
        // (never onto a cart, and rather not at all than under his wheels)
        if (eta < ROAD_TRAFFIC.roll || eta > soon || this.carts.some(cart => (cart.phase === 'driving' || cart.phase === 'hit') && Math.abs(cart.s - fall.at) < 50 &&
          (fall.at - cart.s) * (cart.meeting.way === 'up' ? -1 : 1) > -11)) continue;
        fall.rolling = 0;
      }
      if (fall.rolling < ROAD_TRAFFIC.roll + .1) fall.rolling += dt;
      for (const stone of fall.stones) {
        if (stone.rolled < 1) this.roll(stone, fall.rolling);
        const reach = stone.r * .9 + ROAD_TRAFFIC.rider;
        if (!stone.struck && rider.up && rider.lift < stone.hop + stone.r * 1.5 &&
            Math.hypot(stone.s - rider.s, stone.u - rider.u) < reach) {
          stone.struck = true;
          this.events.push({ kind: 'stone', stone });
        }
      }
    }
    for (const cone of this.cones) {
      if (cone.flung >= 0) { cone.flung += dt; continue; }
      if (!rider.up || rider.lift > .7 || Math.abs(cone.s0 - rider.s) > .5 || Math.abs(cone.u0 - rider.u) > .42) continue;
      cone.flung = 0;
      cone.vs = rider.v * .8 + 2; cone.vu = Math.sign(cone.u0 - rider.u || 1) * (1.4 + rider.v * .07); cone.vy = 3.2 + rider.v * .06;
      this.events.push({ kind: 'cone', cone });
    }
    return this.events;
  }

  /** Where across the road a cart drives at `s`: in its lane, or where else it would like to, and past what stands there. One
   * that waits before a narrow place does not begin to cross over for it. */
  private lineAt(s: number, lane: number, way: number, waits = false, wish = lane): number {
    const { blocks } = this, [base, more] = ROAD_TRAFFIC.early;
    let u = wish;
    // (the nearest has the last word)
    for (let i = blocks.length - 1; i >= 0; i--) {
      const { from, to, side, mid, clear, past, stand, fall } = blocks[way > 0 ? i : blocks.length - 1 - i], off = way > 0 ? from - s : s - to, by = side ? past : mid + way * clear;
      if (waits && stand && side === way) continue;
      if (off < base + more * Math.abs(by - lane) && off > from - to - ROAD_TRAFFIC.cart.long && Math.abs(u - mid) < clear && !(fall && fall.rolling < 0)) u = by;
    }
    return u;
  }

  /** How far a cart at `s` may go before it has to wait. Where only one can get by, one whose own lane is closed waits for
   * those who come the other way, and one whose lane is free for whoever is coming round already. */
  private freeFrom(cart: RoadCart, s: number, lane: number, way: number): number {
    const { cart: size } = ROAD_TRAFFIC;
    let free = Infinity;
    for (const { from, to, side, mid, clear, stand, fall } of this.blocks) {
      const off = way > 0 ? from - s : s - to, closed = Math.sign(lane) === side;
      // (on a wide road it may get past in its own lane)
      if (closed && Math.abs(lane - mid) >= clear) continue;
      // (once it has begun to cross over it goes on)
      if (!stand || off > stand + 25 || off < from - to - size.long || fall && fall.rolling < 0 || cart.phase !== 'waiting' && (closed ? Math.abs(cart.u - lane) > .5 : off < 0)) continue;
      for (const other of this.carts) {
        if (other.phase !== 'driving' && other.phase !== 'hit' || other.meeting.way === cart.meeting.way) continue;
        const comes = way > 0 ? other.s - to : from - other.s;
        if (closed ? comes < 60 && (other.s - s) * way > -size.long - 1 :
          comes < stand + 8 && comes > from - to - stand && Math.abs(other.u - lane) < size.wide) free = Math.min(free, Math.max(0, off - stand));
      }
    }
    return free;
  }

  /** The fastest it can go and still be over on the line past what comes next. */
  private paceFor({ s, u }: RoadCart, way: number): number {
    let most = Infinity;
    for (const { from, to, side, mid, clear, past, fall } of this.blocks) {
      const off = way > 0 ? from - s : s - to, over = Math.abs((side ? past : mid + way * clear) - u);
      if (off > 0 && off < 50 && Math.abs(u - mid) < clear - .1 && !(fall && fall.rolling < 0))
        most = Math.min(most, Math.max(2, (off - ROAD_TRAFFIC.cart.long / 2 - 1) / (over / ROAD_TRAFFIC.swerve + .6)));
    }
    return most;
  }

  private drive(cart: RoadCart, dt: number, rider: RoadRider): void {
    const { cart: size } = ROAD_TRAFFIC, body = rider.down ? ROAD_TRAFFIC.body : ROAD_TRAFFIC.rider;
    const { meeting } = cart, up = meeting.way === 'up', way = up ? -1 : 1;
    if (cart.phase === 'gone' || cart.phase === 'flung') return;
    const lane = meeting.lane ?? way * this.halfWidth * ROAD_TRAFFIC.lane;
    if (cart.phase === 'waiting') {
      const eta = (meeting.at - rider.s) / Math.max(rider.v, 12);
      if (eta <= 0) { cart.phase = 'gone'; return; }
      if (eta > ROAD_TRAFFIC.ahead) return;
      const s = clamp(meeting.at - way * meeting.speed * eta, up ? 0 : rider.s + 70, this.length - ROAD_TRAFFIC.stop);
      const u = this.lineAt(s, lane, way);
      // (where another one is driving at that moment, it comes out a little later)
      if (this.freeFrom(cart, s, lane, way) < Infinity || this.carts.some(other => (other.phase === 'driving' || other.phase === 'hit') &&
        Math.abs(other.s - s) < size.long + ROAD_TRAFFIC.queue && Math.abs(other.u - u) < size.wide)) return;
      cart.phase = 'driving';
      cart.v = way * meeting.speed;
      cart.s = s;
      cart.u = u;
      cart.gap = cart.s - rider.s;
    }
    const before = cart.s - rider.s, closing = rider.v - cart.v, wide = size.wide / 2 + body, room = Math.abs(rider.u - cart.u);
    cart.shaken = Math.max(0, cart.shaken - dt * .8);
    // (whoever has hit somebody sits there until he is on his feet again, and then drives on)
    if (cart.phase === 'hit' && !cart.shaken && (rider.up || rider.afoot)) cart.phase = 'driving';

    const inFront = -before * way, his = rider.v * way;
    const free = this.freeFrom(cart, cart.s, lane, way), waits = free < Infinity, line = this.lineAt(cart.s, lane, way, waits);
    // (where the road ends, so does the drive)
    const left = (up ? cart.s : this.length - cart.s) - ROAD_TRAFFIC.stop;
    let pace = way * Math.min(meeting.speed, free * 1.2, this.paceFor(cart, way), Math.max(0, left) * .8), aim = line, brakes = 11, clear = Infinity;
    if (cart.phase === 'hit') { pace = 0; brakes = 22; }
    // How far he is from where it drives, now and when it comes to him.
    const there = this.lineAt(rider.s, lane, way), aside = Math.max(0, Math.min(cart.u, line, there) - rider.u, rider.u - Math.max(cart.u, line, there));
    const slow = !rider.up || Math.abs(rider.v) < 3, beside = Math.abs(before) < size.long / 2 + body + .2 + Math.abs(closing) * dt;
    if ((inFront > 0 || beside && slow && !rider.down) && (aside < wide + .6 || !rider.up && !rider.afoot)) {
      // Somebody lying in the road or beside it, walking on it or standing about is waited for until he is past it, and
      // nobody is run into from behind.
      if (inFront < 30 && slow) {
        if (rider.down && aside < wide + .6) { pace = 0; brakes = 22; }
        pace *= inFront < ROAD_TRAFFIC.apart ? 0 : .35;
        if (!cart.honked) { cart.honked = true; this.events.push({ kind: 'horn', cart }); }
      } else if (inFront < 14 && his > 0) pace = way * Math.min(Math.abs(pace), Math.max(0, his - (inFront < ROAD_TRAFFIC.apart ? 2.5 : .5)));
    }
    if (cart.phase === 'driving' && rider.up && before * closing > 0 && Math.abs(closing) > 2 && before / closing < ROAD_TRAFFIC.horn && room < wide + .7) {
      if (!cart.honked) { cart.honked = true; this.events.push({ kind: 'horn', cart }); }
      const most = this.halfWidth - size.wide / 2 + .1, wish = clamp(lane + Math.sign(cart.u - rider.u || lane) * ROAD_TRAFFIC.room, -most, most);
      // (only where nothing stands in the way of that)
      if (line === lane && this.lineAt(cart.s, lane, way, waits, wish) === wish) aim = wish;
    }
    // (and it does not swing back over somebody who is still beside it)
    if (beside && room >= wide)
      aim = rider.u < cart.u ? Math.max(aim, Math.min(cart.u, rider.u + wide + .04)) : Math.min(aim, Math.max(cart.u, rider.u - wide - .04));
    for (const other of this.carts) {
      const off = (other.s - cart.s) * way;
      if (other.phase !== 'driving' && other.phase !== 'hit' || other.meeting.way !== meeting.way || off <= 0 || off > 25 ||
        Math.min(Math.abs(other.u - cart.u), Math.abs(other.u - aim)) > size.wide) continue;
      const most = Math.max(0, other.v * way + (off - size.long - ROAD_TRAFFIC.queue) * 1.2);
      if (most < Math.abs(pace)) { pace = way * most; brakes = 22; }
      clear = Math.min(clear, Math.max(0, off - size.long - .2));
    }
    cart.v += clamp(pace - cart.v, -brakes * dt, brakes * dt);
    // (none of them goes sideways standing)
    const swing = Math.min(ROAD_TRAFFIC.swerve, Math.abs(cart.v) * .5), sideways = clamp((aim - cart.u) * 4, -swing, swing);
    cart.steer += (clamp(sideways * (up ? -.5 : .5), -1, 1) - cart.steer) * (1 - Math.exp(-7 * dt));
    cart.turn += (Math.atan2(sideways * way, Math.max(2, Math.abs(cart.v))) - cart.turn) * (1 - Math.exp(-9 * dt));
    cart.u += sideways * dt;
    const on = way * Math.min(Math.abs(cart.v) * dt, clear);
    cart.s += on;
    cart.driven += Math.abs(on);

    const after = cart.s - rider.s, off = rider.u - cart.u;
    // (one that has just thrown him has him still over its bonnet)
    if ((rider.up || rider.afoot || rider.down && !(cart.phase === 'hit' && cart.shaken > .5)) && rider.lift < size.high && Math.abs(after) < size.long / 2 + body && Math.abs(off) < wide) {
      if (rider.swinging) {
        cart.passed = true; cart.shaken = 1; cart.phase = 'flung';
        this.events.push({ kind: 'swung', cart });
        return;
      }
      // (its side does nothing to somebody who stands there, and whoever leans on it already is not struck by it)
      if (rider.up && cart.phase === 'driving' && !cart.touched && Math.abs(rider.v - cart.v) > ROAD_TRAFFIC.knock && (Math.abs(rider.v) > 3 || Math.abs(after) > size.long / 2)) {
        cart.passed = true; cart.shaken = 1; cart.phase = 'hit';
        // (it stops for him as a wall would, only a wall with springs)
        cart.v *= .35;
        const side = off < 0 ? -1 : 1, narrow = this.halfWidth - side * cart.u - size.wide / 2 < ROAD_TRAFFIC.spun;
        this.events.push({ kind: 'hit', cart, square: narrow || Math.abs(off) < size.wide / 2 - .3, side: narrow ? side < 0 ? 1 : -1 : side });
        return;
      }
      if (rider.down && cart.phase === 'driving') {
        if (Math.abs(rider.v - cart.v) > ROAD_TRAFFIC.knock) cart.shaken = 1;
        if (inFront > 0) cart.v = 0;
      }
      cart.touched = true;
      this.events.push({ kind: 'against', cart });
    } else cart.touched = false;
    const was = cart.gap;
    cart.gap = after;
    if (!cart.passed && was > 0 && after <= 0) {
      cart.passed = true;
      const spare = Math.abs(off) - wide;
      if (rider.up && spare < ROAD_TRAFFIC.shave) this.events.push({ kind: 'close', cart, room: Math.max(0, spare) });
    }
    if (cart.passed && after < -ROAD_TRAFFIC.behind || cart.s < 1 || cart.s > this.length - 1) cart.phase = 'gone';
  }
}

/** What a close shave is worth, by the room there was and how fast he went by. */
export function shaveWorth(room: number, speed: number): number {
  const close = 1 - clamp(room / ROAD_TRAFFIC.shave);
  return Math.round(mix(100, 250, close * close) * mix(.7, 1.2, smooth(14, 34, speed)) / 10) * 10;
}
