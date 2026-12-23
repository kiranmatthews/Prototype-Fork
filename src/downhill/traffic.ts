import { clamp, mix, smooth } from './course';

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
    if (m.kind === 'cart') return (m.way === 'up' || m.way === 'down') && finite(m.speed) && m.speed > 0 && m.speed <= 40 &&
      (m.lane === undefined || finite(m.lane) && Math.abs(m.lane) <= 20);
    if (m.kind === 'stones') return sided(m.from);
    return m.kind === 'cones' && sided(m.side) && finite(m.length) && m.length >= 10 && m.length <= 200;
  });
}

export const ROAD_TRAFFIC = Object.freeze({
  /** The game's golf cart, a size up: length, width and height of what can be hit. */
  cart: { scale: 1.18, long: 3.7, wide: 2.3, high: 2.45 } as const,
  /** How much of him counts, across and along. */
  rider: .3,
  /** A cart is out on the road this many seconds before he meets it. */
  ahead: 8,
  /** Closer than this to its side is a close shave. */
  shave: 1.15,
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
  /** Seconds a stone rolls for, and how long it has been still when he gets there. */
  roll: 1.9,
  still: 1.3,
  /** Stones smaller than this only rattle the wheels. */
  trip: .3,
  /** Slower than this against a cart, m/s, and it is only something to steer round. */
  knock: 5,
});

/** The rider as the road sees him. */
export interface RoadRider {
  s: number;
  u: number;
  /** Along the road, m/s. */
  v: number;
  /** His feet above it, metres. */
  lift: number;
  /** On the board and able to be hit. A body on the ground is driven round, not over. */
  up: boolean;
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
  /** Metres driven, for the wheels. */
  driven: number;
  /** 1 the moment something struck it .. 0. */
  shaken: number;
  honked: boolean;
  passed: boolean;
  /** Metres down the road from him, a step ago. */
  gap: number;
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

function conesFor(at: number, side: 1 | -1, length: number, half: number): RoadCone[] {
  const cones: RoadCone[] = [], put = (s: number, u: number) =>
    cones.push({ s0: at + s, u0: side * u, flung: -1, vs: 0, vu: 0, vy: 0 });
  // (a slant of five that turns him over in good time, then the long straight side of it)
  for (let i = 0; i < 5; i++) put(i * 3.4, mix(half - .3, .75, i / 4));
  for (let s = 5 * 3.4 + 2.2; s < length; s += 5.6) put(s, .75);
  return cones;
}

export class RoadTraffic {
  readonly carts: RoadCart[] = [];
  readonly stones: { at: number; rolling: number; stones: RoadStone[] }[] = [];
  readonly cones: RoadCone[] = [];
  /** What happened this step. */
  readonly events: RoadEvent[] = [];

  constructor(readonly meetings: readonly RoadMeeting[], readonly length: number, readonly halfWidth: number) {
    for (const meeting of meetings) {
      if (meeting.kind === 'cart') this.carts.push({ meeting, look: this.carts.length, phase: 'waiting', s: 0, u: 0, v: 0,
        steer: 0, driven: 0, shaken: 0, honked: false, passed: false, gap: 0 });
      else if (meeting.kind === 'stones') this.stones.push({ at: meeting.at, rolling: -1, stones: stonesFor(meeting.at, meeting.from, halfWidth) });
      else this.cones.push(...conesFor(meeting.at, meeting.side, meeting.length, halfWidth));
    }
    this.reset(-1);
  }

  /** As it was before he came. What lies behind `s` has already been met. */
  reset(s: number): void {
    this.events.length = 0;
    for (const cart of this.carts) {
      cart.phase = cart.meeting.at > s + 20 ? 'waiting' : 'gone';
      cart.v = cart.steer = cart.driven = cart.shaken = cart.gap = 0; cart.honked = cart.passed = false;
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
        if (rider.s < fall.at && (fall.at - rider.s) / Math.max(rider.v, 10) < soon) fall.rolling = 0;
        else continue;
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

  private drive(cart: RoadCart, dt: number, rider: RoadRider): void {
    const { cart: size, rider: body } = ROAD_TRAFFIC, { meeting } = cart, up = meeting.way === 'up';
    if (cart.phase === 'gone' || cart.phase === 'flung') return;
    const lane = meeting.lane ?? (up ? -1 : 1) * this.halfWidth * .52;
    if (cart.phase === 'waiting') {
      const eta = (meeting.at - rider.s) / Math.max(rider.v, 12);
      if (eta <= 0) { cart.phase = 'gone'; return; }
      if (eta > ROAD_TRAFFIC.ahead) return;
      cart.phase = 'driving';
      cart.v = up ? -meeting.speed : meeting.speed;
      cart.s = clamp(meeting.at - cart.v * eta, up ? 0 : rider.s + 70, this.length - 2);
      cart.u = lane;
      cart.gap = cart.s - rider.s;
    }
    const before = cart.s - rider.s, closing = rider.v - cart.v, wide = size.wide / 2 + body, room = Math.abs(rider.u - cart.u);
    cart.shaken = Math.max(0, cart.shaken - dt * .8);
    // (whoever has hit somebody sits there until he is on his feet again, and then drives on)
    if (cart.phase === 'hit' && !cart.shaken && (rider.up || rider.afoot)) cart.phase = 'driving';

    const way = up ? -1 : 1, inFront = -before * way, his = rider.v * way;
    let pace = cart.phase === 'hit' ? 0 : way * meeting.speed, aim = lane;
    if (inFront > 0 && (room < wide + .6 || !rider.up && !rider.afoot)) {
      // Somebody lying in the road or beside it, walking on it or standing about is waited for, and nobody is run into
      // from behind.
      if (inFront < 30 && (!rider.up || Math.abs(rider.v) < 3)) {
        pace *= inFront < ROAD_TRAFFIC.apart ? 0 : .35;
        if (!cart.honked) { cart.honked = true; this.events.push({ kind: 'horn', cart }); }
      } else if (inFront < 14 && his > 0) pace = way * Math.min(Math.abs(pace), Math.max(0, his - (inFront < ROAD_TRAFFIC.apart ? 2.5 : .5)));
    }
    if (cart.phase === 'driving' && rider.up && before * closing > 0 && Math.abs(closing) > 2 && before / closing < ROAD_TRAFFIC.horn && room < wide + .7) {
      if (!cart.honked) { cart.honked = true; this.events.push({ kind: 'horn', cart }); }
      const most = this.halfWidth - size.wide / 2 + .1;
      aim = clamp(lane + Math.sign(cart.u - rider.u || lane) * ROAD_TRAFFIC.room, -most, most);
    }
    for (const other of this.carts) {
      const off = (other.s - cart.s) * way;
      if (other === cart || other.phase !== 'driving' && other.phase !== 'hit' || off <= 0 || off > 20 || Math.abs(other.u - cart.u) > size.wide) continue;
      pace = way * Math.min(Math.abs(pace), Math.max(0, other.v * way + (off - size.long - ROAD_TRAFFIC.queue) * 1.2));
    }
    // (roadworks on its own side: it goes by on the open one)
    for (const cone of this.cones) {
      const off = (cone.s0 - cart.s) * way, open = -Math.sign(cone.u0), least = size.wide / 2 + .2 - Math.abs(cone.u0);
      if (cone.flung < 0 && off > -size.long && off < 30 && aim * open < least) aim = open * least;
    }
    cart.v += clamp(pace - cart.v, -(cart.phase === 'hit' ? 22 : 11) * dt, (cart.phase === 'hit' ? 22 : 11) * dt);
    const sideways = clamp((aim - cart.u) * 3.2, -1.5, 1.5);
    cart.steer += (clamp(sideways * (up ? -.5 : .5), -1, 1) - cart.steer) * (1 - Math.exp(-7 * dt));
    cart.u += sideways * dt;
    cart.s += cart.v * dt;
    cart.driven += Math.abs(cart.v) * dt;

    const after = cart.s - rider.s, off = rider.u - cart.u;
    if ((rider.up || rider.afoot) && rider.lift < size.high && Math.abs(after) < size.long / 2 + body && Math.abs(off) < wide) {
      if (rider.swinging) {
        cart.passed = true; cart.shaken = 1; cart.phase = 'flung';
        this.events.push({ kind: 'swung', cart });
        return;
      }
      if (rider.up && cart.phase === 'driving' && Math.abs(rider.v - cart.v) > ROAD_TRAFFIC.knock) {
        cart.passed = true; cart.shaken = 1; cart.phase = 'hit';
        // (it stops for him as a wall would, only a wall with springs)
        cart.v *= .35;
        // Between its outer side and the end of the road there is no room for him: there he goes back over its bonnet too.
        const side = off < 0 ? -1 : 1, narrow = this.halfWidth - side * cart.u - size.wide / 2 < 1.4;
        this.events.push({ kind: 'hit', cart, square: narrow || Math.abs(off) < size.wide / 2 - .3, side: narrow ? side < 0 ? 1 : -1 : side });
        return;
      }
      this.events.push({ kind: 'against', cart });
    }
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
