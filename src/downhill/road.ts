import { clamp, mix } from './course';
import { validMeetings, type RoadMeeting } from './traffic';

/** What a level file says about its road. Everything else is read from its ordered camera nodes. */
export interface DownhillData {
  /** Metres from the middle of the road to where the riding surface ends. Past it the wheels catch. */
  halfWidth: number;
  /** [until, gone] metres along the road: a rider who stays tucked through a bend is forgiven up to the first, less
   * and less after it, and from the second on he is carried off. Left out: never forgiven. */
  forgiving?: [number, number];
  /** Carts, fallen stones and coned-off stretches, each by the metre where he meets it. */
  traffic?: RoadMeeting[];
  /** The colour of the hill, `#rrggbb`: of the stones that come down it and the dust he raises from it. */
  earth?: string;
  /** Unpaved roads have no expansion joints. Only dirt throws gravel. */
  surface?: 'dirt' | 'cloud';
  /** [minX, minZ, maxX, maxZ] stretches that keep ordinary skating and their own camera, e.g. a vert park. */
  freeSkate?: [number, number, number, number][];
  /** Keep the complete rider in view as an uphill lip launches him above a descending road. */
  frameLaunches?: boolean;
  /** Keep quick up/down flicks for the board's manuals at downhill speeds. */
  manuals?: boolean;
  /** No recovery on the bank. Leaving a rideable edge costs an attempt. */
  fatalEdges?: boolean;
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function validDownhill(value: unknown): value is DownhillData {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const d = value as DownhillData;
  if (!Object.keys(d).every(key => ['halfWidth', 'forgiving', 'traffic', 'earth', 'surface', 'manuals', 'fatalEdges', 'freeSkate', 'frameLaunches'].includes(key))) return false;
  if (d.surface !== undefined && d.surface !== 'dirt' && d.surface !== 'cloud') return false;
  if (d.freeSkate !== undefined && (!Array.isArray(d.freeSkate) || d.freeSkate.length > 32 ||
      !d.freeSkate.every(r => Array.isArray(r) && r.length === 4 && r.every(finite) && r[0] < r[2] && r[1] < r[3]))) return false;
  if (d.manuals !== undefined && typeof d.manuals !== 'boolean') return false;
  if (d.frameLaunches !== undefined && typeof d.frameLaunches !== 'boolean') return false;
  if (d.fatalEdges !== undefined && typeof d.fatalEdges !== 'boolean') return false;
  if (d.earth !== undefined && !(typeof d.earth === 'string' && /^#[0-9a-f]{6}$/i.test(d.earth))) return false;
  if (d.traffic !== undefined && !validMeetings(d.traffic)) return false;
  if (!finite(d.halfWidth) || d.halfWidth < 1.5 || d.halfWidth > 20) return false;
  return d.forgiving === undefined || Array.isArray(d.forgiving) && d.forgiving.length === 2 &&
    d.forgiving.every(finite) && d.forgiving[0] >= 0 && d.forgiving[1] > d.forgiving[0] && d.forgiving[1] <= 100000;
}

/** Also used when building the gate, before the camera lane is ready. */
export function downhillAt(data: DownhillData | undefined, x: number, z: number): boolean {
  return !!data && !data.freeSkate?.some(([x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
}

/** Where something is on the road: metres along it, and metres to the right of its middle. */
export interface RoadSpot { s: number; u: number; }

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** The road as the ride, the camera and the crash shot read it: one smooth line through the level's
 * camera nodes, measured on the map. The nodes are the only source, so a course moved in the editor
 * is ridden where it now lies. */
export class DownhillRoad {
  readonly length: number;
  /** Metres to the finish line. */
  finish = Infinity;
  /** Metres along the road at each node. */
  private readonly arc: number[] = [0];
  private readonly headings: number[] = [];
  private readonly bends: number[] = [];
  private readonly falls: number[] = [];
  private readonly widths: number[];

  constructor(private readonly nodes: readonly { x: number; y: number; z: number; w?: number }[], readonly data: DownhillData) {
    this.widths = nodes.map(node => node.w === undefined ? data.halfWidth : node.w / 2);
    const last = nodes.length - 1, chord: number[] = [];
    for (let i = 0; i < last; i++) {
      const dx = nodes[i + 1].x - nodes[i].x, dz = nodes[i + 1].z - nodes[i].z;
      chord.push(Math.atan2(dx, -dz));
      this.arc.push(this.arc[i] + Math.max(1e-6, Math.hypot(dx, dz)));
    }
    this.length = this.arc[last] ?? 0;
    const span = (i: number) => this.arc[i + 1] - this.arc[i];
    // The line turns from one chord to the next at the node they share, half of it on either side.
    for (let i = 0; i <= last; i++) {
      const before = Math.max(0, i - 1), after = Math.min(last - 1, i);
      const turn = i > 0 && i < last ? wrap(chord[after] - chord[before]) : 0;
      const reach = i > 0 && i < last ? (span(before) + span(after)) / 2 : 1;
      this.bends.push(turn / reach);
      this.headings.push(i > 0 && i < last ? chord[before] + turn * span(before) / (span(before) + span(after)) : chord[after]);
      const lo = Math.max(0, i - 1), hi = Math.min(last, i + 1);
      this.falls.push((nodes[lo].y - nodes[hi].y) / Math.max(1e-6, this.arc[hi] - this.arc[lo]));
    }
    if (last > 1) {
      this.bends[0] = this.bends[1]; this.bends[last] = this.bends[last - 1];
      this.headings[0] = chord[0] - this.bends[0] * span(0) / 2;
      this.headings[last] = chord[last - 1] + this.bends[last] * span(last - 1) / 2;
    }
    for (let i = 1; i <= last; i++) this.headings[i] = this.headings[i - 1] + wrap(this.headings[i] - this.headings[i - 1]);
  }

  /** The player and the traffic keep their distance only on the same
   * physical route. A speed, edge or colour edit leaves distances intact. */
  samePath(other: DownhillRoad): boolean {
    return this.nodes.length === other.nodes.length && this.nodes.every((p,i) => {
      const q = other.nodes[i];
      return p.x===q.x && p.y===q.y && p.z===q.z;
    });
  }
  get stations(): readonly number[] { return this.arc; }
  get halfWidth(): number { return this.data.halfWidth; }
  get earth(): string { return this.data.earth ?? '#a07c5c'; }
  halfWidthAt(s: number): number { return this.read(this.widths, s); }

  /** A detour or a different kind of ride can share the same ordered camera lane. */
  ridesAt(x: number, z: number): boolean {
    return downhillAt(this.data, x, z);
  }

  private segment(s: number): number {
    let lo = 0, hi = this.arc.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (this.arc[mid] <= s) lo = mid; else hi = mid; }
    return lo;
  }
  private read(values: readonly number[], s: number): number {
    const i = this.segment(s), t = clamp((s - this.arc[i]) / (this.arc[i + 1] - this.arc[i]));
    return mix(values[i], values[i + 1], t);
  }

  /** How hard the road bends, 1/m, + to the right. */
  bend(s: number): number { return this.read(this.bends, s); }
  /** Which way it runs: 0 is -Z, growing to the right without wrapping round. */
  heading(s: number): number { return this.read(this.headings, s); }
  /** Metres it falls for every metre along. */
  fall(s: number): number { return this.read(this.falls, s); }

  /** The height of its middle. */
  height(s: number): number {
    const i = this.segment(s), span = this.arc[i + 1] - this.arc[i], t = clamp((s - this.arc[i]) / span);
    const a = this.nodes[i].y, b = this.nodes[i + 1].y, t2 = t * t, t3 = t2 * t;
    return a * (2 * t3 - 3 * t2 + 1) - this.falls[i] * span * (t3 - 2 * t2 + t) + b * (3 * t2 - 2 * t3) - this.falls[i + 1] * span * (t3 - t2);
  }

  /** How far the curved road lies to the left of the straight line between two nodes, part `t` of the way along. */
  private bow(i: number, t: number): number {
    const span = this.arc[i + 1] - this.arc[i];
    return mix(this.bends[i], this.bends[i + 1], t) * t * (1 - t) * span * span / 2;
  }

  /** The world place `u` metres to the right of the middle. */
  place(s: number, u: number, out: { x: number; y: number; z: number }): typeof out {
    const at = clamp(s, 0, this.length), i = this.segment(at), a = this.nodes[i], b = this.nodes[i + 1];
    const span = this.arc[i + 1] - this.arc[i], t = clamp((at - this.arc[i]) / span), bow = this.bow(i, t);
    const rx = -(b.z - a.z) / span, rz = (b.x - a.x) / span, h = this.heading(at);
    out.x = mix(a.x, b.x, t) - rx * bow + Math.cos(h) * u;
    out.z = mix(a.z, b.z, t) - rz * bow + Math.sin(h) * u;
    out.y = this.height(at);
    return out;
  }

  /** Where a point is on the road. `near` keeps it to the stretch it was last on, so a road that
   * comes back beside itself never swaps legs under the rider. On a fresh placement
   * use height to distinguish the tunnel from the road directly above it. */
  locate(x: number, z: number, near: number, out: RoadSpot, reach = 45, y?: number): RoadSpot {
    const known = near >= 0;
    const first = known ? this.segment(Math.max(0, near - reach)) : 0;
    const last = known ? this.segment(Math.min(this.length, near + reach)) : this.arc.length - 2;
    let best = Infinity;
    for (let i = first; i <= last; i++) {
      const a = this.nodes[i], b = this.nodes[i + 1], span = this.arc[i + 1] - this.arc[i];
      const ux = (b.x - a.x) / span, uz = (b.z - a.z) / span, dx = x - a.x, dz = z - a.z;
      // (the first and last pieces run on past their ends: a rider beyond the last node is still beside the road)
      const raw = dx * ux + dz * uz;
      const along = clamp(raw, i === 0 ? -Infinity : 0, i === this.arc.length - 2 ? Infinity : span);
      const ex = dx - ux * along, ez = dz - uz * along;
      // Ignore ordinary lifts (a spawn offset, rail or checkpoint) so
      // they don't bias the nearest station uphill on the same road.
      const ey = !known && y !== undefined ? Math.max(0, Math.abs(y - mix(a.y, b.y, clamp(along / span))) - 3) : 0;
      const d = ex * ex + ez * ez + ey * ey;
      if (d >= best) continue;
      best = d;
      out.s = this.arc[i] + along;
      out.u = -dx * uz + dz * ux + this.bow(i, clamp(along / span));
    }
    return out;
  }

  /** 0..1: how far a tuck held through a bend is forgiven here. */
  forgiven(s: number): number {
    const range = this.data.forgiving;
    if (!range) return 0;
    const t = clamp((s - range[0]) / (range[1] - range[0]));
    return 1 - t * t * (3 - 2 * t);
  }
}
