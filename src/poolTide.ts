import { Box3, MathUtils, Mesh, Vector3, Vector4 } from 'three';
import type { Crate } from './level';

/** The authored surface is low water. A cycle holds low, rises, carries
 * the boxes at the crest, then drains. Both legs take travel seconds. */
export interface PoolTideSpec {
  id: number;
  rise: number;
  low: number;
  travel: number;
  high: number;
  current: [number, number]; // metres per second in world XZ at high water
  spill?: number; // height of an open bank above low water, in metres
  wake: number; // start on approach to the pool
  start?: 'crest' | 'drain';
}

/** The crate's own placement is the first stop. All later stops are
 * horizontal displacements from that placement, never from one another. */
export interface CrateDrift {
  pool: number;
  stops: [number, number][];
}

const tideKeys = new Set(['id', 'rise', 'low', 'travel', 'high', 'current', 'spill', 'wake', 'start']);
const id = (n: number) => Number.isSafeInteger(n) && n > 0 && n <= 1e6;
const pair = (p: number[]) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const duration = (n: number) => Number.isFinite(n) && n >= .5 && n <= 120;
export function validPoolTide(t: PoolTideSpec): boolean {
  return !!t && Object.keys(t).every(k => tideKeys.has(k)) && id(t.id) &&
    Number.isFinite(t.rise) && t.rise > 0 && t.rise <= 20 &&
    duration(t.low) && duration(t.high) && duration(t.travel) &&
    pair(t.current) && Math.hypot(...t.current) <= 6 &&
    (t.spill === undefined || (Number.isFinite(t.spill) && t.spill >= 0 && t.spill <= 20)) &&
    Number.isFinite(t.wake) && t.wake >= 0 && t.wake <= 200 &&
    (t.start === undefined || t.start === 'crest' || t.start === 'drain');
}
export function validCrateDrift(d: CrateDrift): boolean {
  return !!d && Object.keys(d).every(k => k === 'pool' || k === 'stops') && id(d.pool) &&
    Array.isArray(d.stops) && d.stops.length > 0 && d.stops.length <= 7 &&
    d.stops.every(stop => pair(stop) && Math.hypot(...stop) <= 96);
}

const rest = [0, 0];
const smooth = (t: number) => MathUtils.smoothstep(t, 0, 1);

/** A single fixed-step clock drives the raycast mesh, the shader's foam,
 * the current and the actual crate colliders. No duplicate crate states. */
export class PoolTide {
  readonly current = new Vector3();
  private readonly crates: Crate[] = [];
  private readonly base: number;
  private readonly lowY: number;
  private readonly speed: number;
  private elapsed = 0;
  private awake = false;

  constructor(readonly spec: PoolTideSpec, private mesh: Mesh, private bounds: Box3,
    private foam: Vector4, private overflow?: Vector4) {
    this.base = mesh.position.y;
    this.lowY = bounds.max.y;
    const [x, z] = spec.current;
    this.speed = Math.hypot(x, z);
    foam.set(x / (this.speed || 1), z / (this.speed || 1), 0, 0);
  }

  bind(crates: readonly Crate[]): void {
    for (const c of crates) if (c.drift?.pool === this.spec.id) {
      this.crates.push(c);
      c.lastDelta = new Vector3();
    }
    this.reset();
  }

  reset(): void {
    const { start, low, travel } = this.spec;
    // Approach a full pool either as the boxes set out or just as the
    // water recedes. In both cases layout zero is the first dry layout.
    this.elapsed = start === 'drain' ? -travel : start === 'crest' ? low + travel : 0;
    this.awake = false;
    this.foam.w = 0;
    this.place(0);
    for (const c of this.crates) c.lastDelta!.setScalar(0);
  }

  step(dt: number, player: Vector3): boolean {
    if (!this.awake) {
      if (this.bounds.distanceToPoint(player) > this.spec.wake) return false;
      this.awake = true;
    }
    this.elapsed += dt;
    return this.place(dt);
  }

  private place(dt: number): boolean {
    const { low, high, travel, rise, current } = this.spec;
    const cycle = low + travel * 2 + high;
    const round = Math.floor(this.elapsed / cycle);
    const t = this.elapsed - round * cycle;
    const height = smooth((t - low) / travel) * smooth((cycle - t) / travel);
    const across = smooth((t - low - travel) / high);
    const lift = height * rise;
    const surface = this.lowY + lift;
    this.mesh.position.y = this.base + lift;
    this.mesh.updateMatrixWorld(true);
    this.bounds.min.y = this.bounds.max.y = surface;
    // The first foam runs ahead of the flood. Full force comes only
    // once the low shelves are deep enough to catch a swimmer.
    const force = smooth((height - .08) / .92);
    this.current.set(current[0] * force, 0, current[1] * force);
    const warning = t < low ? smooth(1 + t - low) : 1 - smooth((t - low) / travel);
    this.foam.z = Math.max(force, warning * .68);
    this.foam.w += dt * (this.speed * force + warning * 1.2);
    // The surface foam can warn of a rising wave earlier. The curtain
    // below the rim only runs once water actually clears the bank.
    if (this.overflow && this.spec.spill !== undefined) {
      const amount = smooth((lift - this.spec.spill) / .25);
      this.overflow.set(this.foam.x, this.foam.y, amount, this.elapsed);
    }

    let ledgesChanged = false;
    for (const c of this.crates) {
      const delta = c.lastDelta!;
      delta.setScalar(0);
      if (!c.alive || c.pending) continue;
      const stops = c.drift!.stops;
      const count = stops.length + 1;
      const from = (round + count) % count;
      const a = stops[from - 1] ?? rest, b = stops[(from + 1) % count - 1] ?? rest;
      const x = c.homeX! + MathUtils.lerp(a[0], b[0], across);
      const z = c.homeZ! + MathUtils.lerp(a[1], b[1], across);
      const half = (c.box.max.y - c.box.min.y) / 2;
      const y = Math.max(c.homeY!, surface + half - .29);
      // A beached row can be ground. Separate drifting boxes cannot
      // leave a stationary grind line in the air after they lift off.
      const afloat = y > c.homeY! || across > 0 && across < 1;
      if (afloat !== !!c.afloat) ledgesChanged = true;
      c.afloat = afloat;
      delta.set(x, y, z).sub(c.mesh.position);
      c.box.translate(delta);
      c.mesh.position.set(x, y, z);
      c.mesh.userData.baseY = y;
    }
    return ledgesChanged;
  }
}
