import { Box3, MathUtils, Mesh, Vector3, Vector4 } from 'three';
import type { Crate } from './level';

type Channel = [number, number, number, number];
export interface PoolChannels {
  // Two feeder lips, [offset X, offset Z, height above low, width,
  // horizontal throw to low water]. The spray must clear the banks.
  falls: [[...Channel, number], [...Channel, number]];
  // Centre of the notch relative to the mesh, then its outward normal
  // scaled to half the opening. Like crate stops, offsets use world axes.
  outlet: Channel;
  // Signed shares of the authored current. The sign selects the feeder.
  waves: number[];
}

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
  channels?: PoolChannels;
  wake: number; // start on approach to the pool
  start?: 'crest' | 'drain';
}

/** The crate's own placement is the first stop. All later stops are
 * horizontal displacements from that placement, never from one another. */
export interface CrateDrift {
  pool: number;
  stops: [number, number][];
}

const tideKeys = new Set(['id', 'rise', 'low', 'travel', 'high', 'current', 'spill', 'channels', 'wake', 'start']);
const id = (n: number) => Number.isSafeInteger(n) && n > 0 && n <= 1e6;
const pair = (p: number[]) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const duration = (n: number) => Number.isFinite(n) && n >= .5 && n <= 120;
function validChannels(c: PoolChannels, spec: PoolTideSpec): boolean {
  const channel = (v: number[], size: number) => Array.isArray(v) && v.length === size &&
    v.every(n => Number.isFinite(n) && Math.abs(n) <= 500);
  return !!c && Object.keys(c).every(k => k === 'falls' || k === 'outlet' || k === 'waves') &&
    Array.isArray(c.falls) && c.falls.length === 2 &&
    c.falls.every(v => channel(v, 5) && v[2] > spec.rise && v[3] >= .25 && v[3] <= 40 &&
      v[4] > 0 && v[4] <= 60) &&
    channel(c.outlet, 4) && Math.hypot(c.outlet[2], c.outlet[3]) >= .5 &&
    spec.spill !== undefined && spec.spill < spec.rise && Math.hypot(...spec.current) > 0 &&
    Array.isArray(c.waves) && c.waves.length >= 2 && c.waves.length <= 8 &&
    c.waves.every(v => Number.isFinite(v) && Math.abs(v) > 0 && Math.abs(v) <= 1);
}
export function validPoolTide(t: PoolTideSpec): boolean {
  return !!t && Object.keys(t).every(k => tideKeys.has(k)) && id(t.id) &&
    Number.isFinite(t.rise) && t.rise > 0 && t.rise <= 20 &&
    duration(t.low) && duration(t.high) && duration(t.travel) &&
    pair(t.current) && Math.hypot(...t.current) <= 6 &&
    (t.spill === undefined || (Number.isFinite(t.spill) && t.spill >= 0 && t.spill <= 20)) &&
    (t.channels === undefined || validChannels(t.channels, t)) &&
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
export const SPILLWAY = { reach: 5.8, flank: 2.1, speed: 7.8 } as const;

/** Keep the painted foam, falling sheets and swimmer pull on the same
 * opening. The outlet always drains outwards, whichever feeder is running. */
export class PoolFlow {
  readonly outlet: Vector4;
  readonly power = new Vector4(0, 0, 0, 0); // two falls, outlet, lift
  readonly phase = new Vector3(); // seconds since rise and drain, signed feed strength
  readonly falls: Vector4[];
  readonly jets: Vector4;
  readonly normal: Vector3;
  private readonly width: number;
  private readonly velocity = new Vector3();

  constructor(channels: PoolChannels, origin: readonly number[], current: readonly number[]) {
    const world = ([x, z, a, b]: readonly number[]) => new Vector4(x + origin[0], z + origin[2], a, b);
    this.falls = channels.falls.map(world);
    const length = Math.hypot(...current);
    const speed = (i: number) => channels.falls[i][4] / Math.sqrt(2 * this.falls[i].z / 9.81);
    this.jets = new Vector4(current[0] / length, current[1] / length, speed(0), -speed(1));
    this.outlet = world(channels.outlet);
    this.normal = new Vector3(this.outlet.z, 0, this.outlet.w);
    this.width = this.normal.length();
    this.normal.normalize();
  }

  currentAt(x: number, z: number, stream: Vector3): Vector3 {
    if (!this.power.z) return stream;
    const dx = this.outlet.x - x, dz = this.outlet.y - z;
    const { x: nx, z: nz } = this.normal;
    const along = dx * nx + dz * nz, across = dz * nx - dx * nz;
    // A broad, avoidable draw narrows to a fast tongue in the last
    // metres. Aim beyond the brink so the pull never pins a swimmer
    // at the centre or tugs them back after they clear the lip.
    const reach = 1 - MathUtils.smoothstep(along, 1, SPILLWAY.reach);
    const cone = 1 - MathUtils.smoothstep(Math.abs(across), this.width * .7, this.width + SPILLWAY.flank);
    const pull = reach * cone * this.power.z;
    if (!pull) return stream;
    return this.velocity.set(dx + nx * 2, 0, dz + nz * 2).setLength(SPILLWAY.speed)
      .multiplyScalar(pull).addScaledVector(stream, 1 - pull);
  }
}

// Short pickup and braking, with most of the crossing at stream speed.
function carry(t: number): number {
  const f = MathUtils.clamp(t, 0, 1), ramp = .12;
  const end = Math.min(f, 1 - f);
  const d = end < ramp ? end * end / (2 * ramp) : end - ramp / 2;
  return f < .5 ? d / (1 - ramp) : 1 - d / (1 - ramp);
}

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
    private foam: Vector4, private overflow?: Vector4, readonly flow?: PoolFlow) {
    this.base = mesh.position.y;
    this.lowY = bounds.max.y;
    const [x, z] = spec.current;
    this.speed = Math.hypot(x, z);
    foam.set(x / (this.speed || 1), z / (this.speed || 1), 0, 0);
  }

  currentAt(x: number, z: number): Vector3 {
    return this.flow?.currentAt(x, z, this.current) ?? this.current;
  }

  bind(crates: readonly Crate[]): void {
    for (const c of crates) if (c.drift?.pool === this.spec.id) {
      this.crates.push(c);
      c.lastDelta = new Vector3();
    }
    this.reset();
  }

  inheritClock(previous: PoolTide): void {
    this.elapsed = previous.elapsed;
    this.awake = previous.awake;
    this.place(0);
    for (const c of this.crates) c.lastDelta!.setScalar(0);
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
    const { low, high, travel, rise, current, channels } = this.spec;
    const cycle = low + travel * 2 + high;
    const round = Math.floor(this.elapsed / cycle);
    const t = this.elapsed - round * cycle;
    const height = smooth((t - low) / travel) * smooth((cycle - t) / travel);
    const crossing = (t - low - travel) / high;
    const across = channels ? carry(crossing) : smooth(crossing);
    const waves = channels?.waves;
    const wave = waves ? waves[(round + waves.length) % waves.length] : 1;
    const lift = height * rise;
    const surface = this.lowY + lift;
    this.mesh.position.y = this.base + lift;
    this.mesh.updateMatrixWorld(true);
    this.bounds.min.y = this.bounds.max.y = surface;
    // The first foam runs ahead of the flood. Full force comes only
    // once the low shelves are deep enough to catch a swimmer.
    const force = smooth((height - .08) / .92) * Math.abs(wave);
    const sign = Math.sign(wave);
    this.current.set(current[0] * force * sign, 0, current[1] * force * sign);
    this.foam.x = sign * current[0] / (this.speed || 1);
    this.foam.y = sign * current[1] / (this.speed || 1);
    const warning = t < low ? smooth(1 + t - low) : 1 - smooth((t - low) / travel);
    this.foam.z = Math.max(force, warning * .68);
    this.foam.w += dt * (this.speed * force + warning * 1.2);
    // The surface foam can warn of a rising wave earlier. The curtain
    // below the rim only runs once water actually clears the bank.
    if (this.overflow && this.spec.spill !== undefined) {
      const amount = smooth((lift - this.spec.spill) / .25);
      const normal = this.flow?.normal;
      this.overflow.set(normal?.x ?? this.foam.x, normal?.z ?? this.foam.y, amount, this.elapsed);
      if (this.flow) {
        // A surge starts a second before the rise. The feed closes
        // before the level falls, while the outlet still runs.
        this.flow.phase.set(t - low, t - low - travel - high, wave);
        const pour = smooth(1 + t - low) * (1 - smooth(2 * (t - low - travel - high) + 1)) * Math.abs(wave);
        this.flow.power.set(sign > 0 ? pour : 0, sign < 0 ? pour : 0,
          amount * smooth((lift - this.spec.spill) / 1.25), lift);
      }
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
