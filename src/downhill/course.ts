/** Laying out a downhill road from a short list of bends.
 *
 * A road is written the way a road engineer sets one out: how long each piece
 * is, how tightly it is bending by its end, and how steeply it is falling by
 * its end. Bend and fall ease from one piece into the next, so the rider never
 * meets a kink. Pure arithmetic: level sources, tests and tools share it. */

export type Point3 = [number, number, number];

/** Metres from one joint in the asphalt to the next. They are drawn across the road, and the wheels knock over them. */
export const JOINT = 12;

/** [length m, bend at the end 1/m (+ turns right), fall at the end (metres down per metre along)]. */
export type RoadPiece = readonly [length: number, bend: number, fall: number];

export interface RoadStation {
  /** The middle of the road. World axes: +X right of the start heading, +Y up, -Z ahead. */
  x: number; y: number; z: number;
  /** Which way it runs: 0 is -Z, growing to the right. */
  heading: number;
  /** How hard it bends here, 1/m, + to the right. */
  bend: number;
  /** How steeply it falls here, metres down per metre along. */
  fall: number;
}

export const clamp = (v: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, v));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (from: number, to: number, x: number): number => {
  const t = clamp((x - from) / (to - from || 1e-9));
  return t * t * (3 - 2 * t);
};

/** A table of [distance, value] read with soft steps between its rows. */
export type SoftTable = readonly (readonly [number, number])[];
export function readTable(table: SoftTable, s: number): number {
  let i = 0;
  while (i < table.length - 2 && s > table[i + 1][0]) i++;
  const [from, a] = table[i], [to, b] = table[i + 1] ?? table[i];
  return mix(a, b, smooth(from, to, s));
}

export interface CourseStart { at?: Point3; heading?: number }

/** The finished line: every station can be read back at any distance along it. */
export class DownhillCourse {
  readonly length: number;
  private readonly stations: RoadStation[] = [];

  constructor(pieces: readonly RoadPiece[], start: CourseStart = {}, private readonly step = .5) {
    let [x, y, z] = start.at ?? [0, 0, 0], heading = start.heading ?? 0;
    let bend = 0, fall = pieces[0]?.[2] ?? 0;
    for (const [length, bendTo, fallTo] of pieces) {
      const count = Math.max(1, Math.round(length / step));
      for (let i = 0; i < count; i++) {
        const eased = smooth(0, 1, (i + .5) / count);
        const k = mix(bend, bendTo, eased), g = mix(fall, fallTo, eased);
        this.stations.push({ x, y, z, heading, bend: k, fall: g });
        heading += k * step;
        x += Math.sin(heading) * step;
        z -= Math.cos(heading) * step;
        y -= g * step;
      }
      bend = bendTo; fall = fallTo;
    }
    this.stations.push({ x, y, z, heading, bend, fall });
    this.length = (this.stations.length - 1) * step;
  }

  at(s: number): RoadStation {
    const f = clamp(s / this.step, 0, this.stations.length - 1), i = Math.min(Math.floor(f), this.stations.length - 2), t = f - i;
    const a = this.stations[i], b = this.stations[i + 1];
    return {
      x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t),
      heading: mix(a.heading, b.heading, t), bend: mix(a.bend, b.bend, t), fall: mix(a.fall, b.fall, t),
    };
  }

  /** A place beside the middle line: `u` metres to the right of it and `lift` metres above it. */
  place(s: number, u = 0, lift = 0): Point3 {
    const p = this.at(s);
    return [p.x + Math.cos(p.heading) * u, p.y + lift, p.z + Math.sin(p.heading) * u];
  }

  /** The yaw, in degrees, that turns a level component to face down the road. */
  yaw(s: number): number { return -this.at(s).heading * 180 / Math.PI; }

  /** Nearest place on the road to a point, and how far to its right that is. Walks out from `near` when given. */
  locate(x: number, z: number, near?: number, reach = 60): { s: number; u: number; distance: number } {
    const last = this.stations.length - 1;
    const from = near === undefined ? 0 : Math.max(0, Math.floor((near - reach) / this.step));
    const to = near === undefined ? last : Math.min(last, Math.ceil((near + reach) / this.step));
    let best = Infinity, index = from;
    for (let i = from; i <= to; i++) {
      const p = this.stations[i], d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < best) { best = d; index = i; }
    }
    const p = this.stations[index], dx = x - p.x, dz = z - p.z;
    const along = dx * Math.sin(p.heading) - dz * Math.cos(p.heading);
    const s = clamp(index * this.step + clamp(along, -this.step, this.step), 0, this.length);
    const q = this.at(s), qx = x - q.x, qz = z - q.z;
    return { s, u: qx * Math.cos(q.heading) + qz * Math.sin(q.heading), distance: Math.hypot(qx, qz) };
  }
}
