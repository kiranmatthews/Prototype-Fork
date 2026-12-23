import * as THREE from 'three';

/**
 * KITE ROUTE. Level data that lets a kite-tow course turn, climb, fly and end on foot.
 *
 * A course with only `kiteTow` runs straight down -Z, as Beach Street does. With a `kiteRoute` the kite
 * pulls along `path` instead, and everything here is authored against DISTANCE ALONG THAT PATH in metres:
 *
 * - `flights`: stretches where the kite lifts the rider off the board's wheels and he swings under it.
 *   The path's height is the bottom of the swing.
 * - `shots`: camera framings, blended in and out, for reveals and set pieces.
 * - `setPieces`: one-shot moving scenery (see kiteSetPieces.ts).
 * - `release`: where the kite is let go; past it the course is played on foot.
 *
 * Only presentation and the tow read this. Ground, walls, crates and enemies stay ordinary components.
 */
type P3 = [number, number, number];
export interface KiteFlightSpan {
  at: [number, number];
  /** Metres of line between the rider and the point he swings from (default 9). */
  rope?: number;
  /** Greatest swing to either side, in degrees (default 56). */
  swing?: number;
}
export interface KiteShot {
  at: [number, number];
  /** Metres over which the framing eases in before, and out after, the span (default 24). */
  ease?: number;
  camDist?: number; camHeight?: number; camPitch?: number; camFov?: number;
  /** Degrees the lens looks to the right (+) or left (-) of the route. */
  look?: number;
  /** 0..1: how closely the camera's height follows an airborne rider. */
  follow?: number;
}
export interface KiteSetPieceKey {
  /** Seconds after the trigger. */
  t: number;
  /** Offset in metres and turn in degrees (XYZ) from the resting pose. */
  p?: P3; r?: P3;
  ease?: 'linear' | 'in' | 'out' | 'smooth';
  /** Dust, sound and a camera knock as this key is reached. */
  hit?: number;
}
export interface KiteSetPiece {
  id: string;
  /** Every component in this editor group moves with the piece. */
  grp: number;
  pivot: P3;
  /** Route distance at which it starts. */
  trigger: number;
  keys: KiteSetPieceKey[];
  /** Optional finished model: its origin sits on the pivot. It replaces the group's greybox meshes. */
  asset?: string;
}
export interface KiteRouteData {
  path: P3[];
  release: number;
  /** Cruise speed in m/s by distance; linear between entries. */
  speeds?: [number, number][];
  /** 0..1 share of the ordinary kite's sideways gusts (default .5). */
  wind?: number;
  /** Metres below the path at which a fall counts as lost (default 7). */
  fall?: number;
  flights?: KiteFlightSpan[];
  shots?: KiteShot[];
  setPieces?: KiteSetPiece[];
}

const num = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const p3 = (v: unknown, max = 20_000): v is P3 => Array.isArray(v) && v.length === 3 && v.every(n => num(n, -max, max));
const only = (o: object, keys: string[]): boolean => Object.keys(o).every(k => keys.includes(k));
const span = (v: unknown, length: number): v is [number, number] =>
  Array.isArray(v) && v.length === 2 && num(v[0], 0, length) && num(v[1], 0, length + 1) && v[0] < v[1];
const list = (v: unknown, max: number, ok: (item: never) => boolean): boolean =>
  v === undefined || Array.isArray(v) && v.length <= max && v.every(item => !!item && typeof item === 'object' && ok(item as never));

/** Level files are shared: check every field before anything is built from it. */
export function validKiteRoute(value: unknown): value is KiteRouteData {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const d = value as KiteRouteData;
  if (!only(d, ['path', 'release', 'speeds', 'wind', 'fall', 'flights', 'shots', 'setPieces'])) return false;
  if (!Array.isArray(d.path) || d.path.length < 2 || d.path.length > 4096 || !d.path.every(p => p3(p))) return false;
  let length = 0;
  for (let i = 1; i < d.path.length; i++) {
    const run = Math.hypot(d.path[i][0] - d.path[i - 1][0], d.path[i][2] - d.path[i - 1][2]);
    if (run < .01) return false;
    length += run;
  }
  if (length > 20_000 || !num(d.release, 0, length)) return false;
  if (d.wind !== undefined && !num(d.wind, 0, 1) || d.fall !== undefined && !num(d.fall, 2, 60)) return false;
  if (d.speeds !== undefined && (!Array.isArray(d.speeds) || !d.speeds.length || d.speeds.length > 64 ||
      !d.speeds.every((s, i) => Array.isArray(s) && s.length === 2 && num(s[0], 0, 20_000) && num(s[1], 6, 30) &&
        (i === 0 || s[0] > d.speeds![i - 1][0])))) return false;
  return list(d.flights, 16, (f: KiteFlightSpan) => only(f, ['at', 'rope', 'swing']) && span(f.at, length) &&
      (f.rope === undefined || num(f.rope, 3, 20)) && (f.swing === undefined || num(f.swing, 10, 75))) &&
    list(d.shots, 64, (s: KiteShot) => only(s, ['at', 'ease', 'camDist', 'camHeight', 'camPitch', 'camFov', 'look', 'follow']) &&
      span(s.at, length) && (s.ease === undefined || num(s.ease, 1, 200)) && (s.camDist === undefined || num(s.camDist, 2, 30)) &&
      (s.camHeight === undefined || num(s.camHeight, -4, 24)) && (s.camPitch === undefined || num(s.camPitch, -20, 60)) &&
      (s.camFov === undefined || num(s.camFov, 30, 80)) && (s.look === undefined || num(s.look, -60, 60)) &&
      (s.follow === undefined || num(s.follow, 0, 1))) &&
    list(d.setPieces, 64, (s: KiteSetPiece) => only(s, ['id', 'grp', 'pivot', 'trigger', 'keys', 'asset']) &&
      typeof s.id === 'string' && s.id.length > 0 && s.id.length <= 80 && Number.isInteger(s.grp) && p3(s.pivot) && num(s.trigger, 0, length) &&
      (s.asset === undefined || typeof s.asset === 'string' && /^[\w./-]+\.glb$/.test(s.asset) && !s.asset.includes('..')) &&
      Array.isArray(s.keys) && s.keys.length > 0 && s.keys.length <= 32 &&
      s.keys.every((k, i) => !!k && only(k, ['t', 'p', 'r', 'ease', 'hit']) && num(k.t, 0, 60) && (i === 0 || k.t > s.keys[i - 1].t) &&
        (k.p === undefined || p3(k.p, 1000)) && (k.r === undefined || p3(k.r, 3600)) && (k.hit === undefined || num(k.hit, 0, 2)) &&
        (k.ease === undefined || ['linear', 'in', 'out', 'smooth'].includes(k.ease))));
}

const smooth = (x: number): number => { const t = THREE.MathUtils.clamp(x, 0, 1); return t * t * (3 - 2 * t); };
export interface KiteRig { camDist: number; camHeight: number; camPitch: number; camFov: number }
export interface KiteRouteFrame { d: number; lateral: number; x: number; y: number; z: number; fx: number; fz: number }

export class KiteRoute {
  readonly length: number;
  private readonly arc: number[] = [0];
  constructor(readonly data: KiteRouteData) {
    for (let i = 1; i < data.path.length; i++) {
      const a = data.path[i - 1], b = data.path[i];
      this.arc.push(this.arc[i - 1] + Math.hypot(b[0] - a[0], b[2] - a[2]));
    }
    this.length = this.arc[this.arc.length - 1];
  }

  private index(d: number): number {
    let lo = 0, hi = this.arc.length - 2;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (this.arc[mid] <= d) lo = mid; else hi = mid - 1; }
    return lo;
  }

  /** The centreline at a distance. Headings blend across the joints, so a bend steers without steps. */
  sample(d: number, out: KiteRouteFrame = { d: 0, lateral: 0, x: 0, y: 0, z: 0, fx: 0, fz: -1 }): KiteRouteFrame {
    const path = this.data.path, i = this.index(d);
    const a = path[i], b = path[i + 1], run = this.arc[i + 1] - this.arc[i];
    const t = (d - this.arc[i]) / run;
    out.d = d; out.lateral = 0;
    const u = THREE.MathUtils.clamp(t, 0, 1);
    out.x = a[0] + (b[0] - a[0]) * t; out.y = a[1] + (b[1] - a[1]) * u; out.z = a[2] + (b[2] - a[2]) * t;
    let fx = (b[0] - a[0]) / run, fz = (b[2] - a[2]) / run;
    const j = u < .5 ? i - 1 : i + 1;
    if (j >= 0 && j < path.length - 1) {
      const c = path[j], e = path[j + 1], r = this.arc[j + 1] - this.arc[j], w = Math.abs(u - .5);
      fx += ((e[0] - c[0]) / r - fx) * w; fz += ((e[2] - c[2]) / r - fz) * w;
    }
    const l = Math.hypot(fx, fz) || 1;
    out.fx = fx / l; out.fz = fz / l;
    return out;
  }

  /** Distance along the route for a world position. A known `near` keeps a course that passes itself on the right leg. */
  project(x: number, z: number, near = -1, out?: KiteRouteFrame): KiteRouteFrame {
    const path = this.data.path;
    let best = Infinity, d = 0;
    const from = near < 0 ? 0 : Math.max(0, this.index(Math.max(0, near - 40)));
    const to = near < 0 ? path.length - 2 : this.index(Math.min(this.length, near + 60));
    for (let i = from; i <= to; i++) {
      const a = path[i], b = path[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], len2 = dx * dx + dz * dz;
      const t = THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[2]) * dz) / len2, i === 0 ? -50 : 0, i === path.length - 2 ? 50 : 1);
      const gap = (x - a[0] - dx * t) ** 2 + (z - a[2] - dz * t) ** 2;
      if (gap < best) { best = gap; d = this.arc[i] + t * Math.sqrt(len2); }
    }
    const f = this.sample(d, out);
    f.lateral = (x - f.x) * -f.fz + (z - f.z) * f.fx;
    return f;
  }

  cruise(d: number): number {
    const s = this.data.speeds;
    if (!s) return 16;
    if (d <= s[0][0]) return s[0][1];
    for (let i = 1; i < s.length; i++) if (d < s[i][0])
      return THREE.MathUtils.lerp(s[i - 1][1], s[i][1], (d - s[i - 1][0]) / (s[i][0] - s[i - 1][0]));
    return s[s.length - 1][1];
  }

  flightAt(d: number): KiteFlightSpan | null { return this.data.flights?.find(f => d >= f.at[0] && d < f.at[1]) ?? null; }

  /** The course camera with any authored framing laid over it. */
  framing(d: number, rig: KiteRig, airLift: number): KiteRig & { look: number; follow: number } {
    const out = { camDist: rig.camDist, camHeight: rig.camHeight, camPitch: rig.camPitch, camFov: rig.camFov, look: 0, follow: airLift };
    for (const s of this.data.shots ?? []) {
      const e = s.ease ?? 24;
      const w = smooth((d - s.at[0] + e) / e) * smooth((s.at[1] + e - d) / e);
      if (w <= 0) continue;
      for (const k of ['camDist', 'camHeight', 'camPitch', 'camFov', 'look', 'follow'] as const)
        if (s[k] !== undefined) out[k] = THREE.MathUtils.lerp(out[k], s[k]!, w);
    }
    return out;
  }
}

/** Swinging under the lifted kite. Steering leans the pendulum; let go and it swings back through the middle. */
export const KITE_SWING = Object.freeze({
  rope: 9, swing: 56, rate: 2.35, damping: .26, liftHeight: 3.4, liftRate: 3.4,
  catchRate: 3.1, exitSettle: 34, kick: .62,
});
export class KiteSwing {
  active = false; angle = 0; spin = 0; lift = 0; age = 0;
  /** A knock off a wall, 1 falling to 0. */
  knock = 0; knockSide = 0;
  private ex = 0; private ey = 0; private evx = 0; private evy = 0;
  x = 0; rise = 0; vx = 0; vy = 0;
  reset(): void { this.active = false; this.angle = this.spin = this.lift = this.age = this.knock = this.knockSide = 0; this.x = this.rise = this.vx = this.vy = 0; }
  /** Takes over a rider at (lateral, height above the path) without a step in position or speed. */
  begin(lateral: number, height: number, lateralSpeed: number, climb: number): void {
    this.reset(); this.active = true;
    this.angle = THREE.MathUtils.clamp(lateral / KITE_SWING.rope, -.4, .4);
    const x = KITE_SWING.rope * Math.sin(this.angle), y = KITE_SWING.rope * (1 - Math.cos(this.angle));
    this.ex = lateral - x; this.ey = height - y; this.evx = lateralSpeed; this.evy = climb;
    this.x = lateral; this.rise = height; this.vx = lateralSpeed; this.vy = climb;
  }
  step(dt: number, steer: number, lift: boolean, span: KiteFlightSpan, remaining: number, wind: number): void {
    this.age += dt; this.knock = Math.max(0, this.knock - dt * 1.6);
    const rope = span.rope ?? KITE_SWING.rope, limit = THREE.MathUtils.degToRad(span.swing ?? KITE_SWING.swing);
    const settle = smooth(remaining / KITE_SWING.exitSettle);
    const target = limit * (THREE.MathUtils.clamp(steer, -1, 1) * .86 + wind * .06) * settle * (1 - this.knock * .7);
    const w = KITE_SWING.rate, damping = KITE_SWING.damping + (1 - settle) * .7;
    this.spin += (w * w * (target - this.angle) - 2 * damping * w * this.spin) * dt;
    this.angle += this.spin * dt;
    if (Math.abs(this.angle) > limit) { this.angle = Math.sign(this.angle) * limit; this.spin *= .5; }
    this.lift += ((lift ? settle : 0) - this.lift) * (1 - Math.exp(-KITE_SWING.liftRate * dt));
    const c = KITE_SWING.catchRate;
    this.evx += (-c * c * this.ex - 2 * c * this.evx) * dt; this.ex += this.evx * dt;
    this.evy += (-c * c * this.ey - 2 * c * this.evy) * dt; this.ey += this.evy * dt;
    const x = rope * Math.sin(this.angle) + this.ex;
    const y = rope * (1 - Math.cos(this.angle)) + this.lift * KITE_SWING.liftHeight + this.ey;
    if (dt > 0) { this.vx = (x - this.x) / dt; this.vy = (y - this.rise) / dt; }
    this.x = x; this.rise = y;
  }
  /** Pushed off a wall: he kicks away from it and the pendulum carries him back out. */
  bump(side: number, x: number): void {
    this.ex += x - this.x; this.x = x;
    this.spin = side * Math.max(1.1, Math.abs(this.spin) * KITE_SWING.kick);
    this.knock = 1; this.knockSide = side;
  }
}
