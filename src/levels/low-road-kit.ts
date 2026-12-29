import type { CustomComponent } from '../level';
import { clamp, mix, smooth, type DownhillCourse, type Point3 } from '../downhill/course';

/** What every Low Road level is built from: the road, the ground beside it, the land behind that, and the
 * stations a rider needs. A level says how its ground lies and what colour it is; this lays the meshes.
 *
 * The road and the first metres beside it are swept along the bends, so the edge the wheels catch on is one
 * smooth line and the bank below it is exactly the shape the level asked for. Everything farther out is one
 * even grid of land that follows the whole road at once. */

export type Tint = [number, number, number];

/** A tint as a level writes one, in the linear light the vertex colours are read in. */
export function tint(hex: string, bright = 1): Tint {
  const channel = (at: number) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4) * bright;
  };
  return [channel(1), channel(3), channel(5)];
}
export const blend = (a: Tint, b: Tint, t: number): Tint => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const shade = (a: Tint, by: number): Tint => [a[0] * by, a[1] * by, a[2] * by];
export const round = (n: number): number => Math.round(n * 1000) / 1000;
const roundPoint = (p: Point3): Point3 => [round(p[0]), round(p[1]), round(p[2])];

const hash = (i: number, j: number): number => {
  let x = (Math.imul(i, 1597334677) ^ Math.imul(j, 3812015801)) | 0;
  x = Math.imul(x ^ (x >>> 15), 2246822519);
  x = Math.imul(x ^ (x >>> 13), 3266489917);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};
/** Smooth noise, -1..1. */
export function noise(x: number, y: number): number {
  const i = Math.floor(x), j = Math.floor(y), a = smooth(0, 1, x - i), b = smooth(0, 1, y - j);
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b) * 2 - 1;
}
/** Noise on noise: broad shapes with finer ones on them. */
export function rough(x: number, y: number, octaves = 4): number {
  let sum = 0, size = .5;
  for (let k = 0; k < octaves; k++) { sum += noise(x, y) * size; [x, y] = [x * 1.94 - y * .38 + 41.3, x * .38 + y * 1.94 + 5.9]; size *= .5; }
  return sum;
}
/** The same numbers every build. */
export function dice(seed: number): () => number {
  let at = seed >>> 0;
  return () => { at = (Math.imul(at, 1664525) + 1013904223) >>> 0; return at / 4294967296; };
}

/** A painted texture laid over the ground from straight above. `size` is how many metres one of it covers, `mean` how
 * much light it lets through: colours are written the brighter for it, and come out as the level wrote them. */
export interface Grain { tex: string; size: number; mean: Tint }
/** Cloudy brushwork, nearly grey: rock when it is small, dry ground when it is large. */
export const brushwork = (size: number): Grain => ({ tex: 'treehouse-stone', size, mean: [.525, .417, .288] });
/** Fine and even, with small stones in it: an old road. */
export const grit = (size: number): Grain => ({ tex: 'treehouse-beach', size, mean: [.8, .455, .177] });
/** Where a place on the map falls on a texture. It lies askew, so its repeats never run along with anything. */
export const onGrain = (g: Grain, x: number, z: number): [number, number] => [round((x * .891 + z * .454) / g.size), round((z * .891 - x * .454) / g.size)];
/** A colour as it has to be written to come out right under a texture. One too bright for that keeps its hue. */
export function under(g: Grain, c: Tint): Tint {
  const t: Tint = [c[0] / g.mean[0], c[1] / g.mean[1], c[2] / g.mean[2]], most = Math.max(1, ...t);
  return [t[0] / most, t[1] / most, t[2] / most];
}

export interface RoadLand {
  course: DownhillCourse;
  /** Metres from the middle of the road to the end of the riding surface. */
  half: number;
  /** Height of the ground above the middle of the road, `u` metres to its right. Asked only beyond the road.
   * `fine` is 1 close to the road, where a bump half a metre across can be shown, and 0 out on the wide grid,
   * where anything smaller than a house would only come out as spikes. */
  beside(s: number, u: number, fine?: number): number;
  /** Colour of the ground there. `steep` is 0 flat .. 1 a wall. `x` and `z` are where it lies on the map, for patches
   * that must not follow the road. */
  colour(s: number, u: number, y: number, steep: number, x: number, z: number): Tint;
  /** The last word on the height of the land out on the grid: capes, a far ridge, the end of the road. */
  far?(x: number, z: number, y: number, near: { s: number; u: number; distance: number }): number;
  /** Colour of the riding surface. */
  surface?(s: number, u: number): Tint;
  /** How far the swept ground reaches to the left and to the right. */
  reach?: [number, number];
  texture?: string;
  /** Textures for the riding surface and for the ground. Left out, each is plain colour. */
  grain?: { road?: Grain; ground?: Grain };
}

/** From the middle of these roads to where the asphalt ends, in metres. The roads they are borrowed from are 7.5 m wide for a
 * rider of 1.8 m. Ours is 2.6 m tall with his spikes on, so his are as much wider, and he is as small on them.
 *
 * Whatever lies across the road follows this one number: it is placed so far from the edge, or as many metres from the middle as
 * on the old road, times `WIDER`. Only what he has to fit between keeps its own distance: two carts side by side, and the long
 * side of roadworks. */
export const ROAD_HALF = 5.25;
export const WIDER = ROAD_HALF / 3.75;

/** Past the end of the riding surface a hand's width of it is broken away, and the ground begins. */
const BROKEN = .35;
/** Where the lines of the road's net run along it, in halves of its width. */
const NET = [-1, -.8, -.56, -.3, 0, .3, .56, .8, 1];

interface Station { x: number; y: number; z: number; sin: number; cos: number; s: number; fall: number }

export class RoadKit {
  readonly components: CustomComponent[] = [];
  private readonly stations: Station[] = [];
  /** The strips of ground beside the road, kept until the wide grid is laid and their outer edges are sewn to it. */
  private readonly strips: CustomComponent[] = [];
  private readonly roads: [number, number][] = [];
  private net: { x0: number; z0: number; cell: number; nx: number; nz: number; wide: number; ys: Float32Array; near: { s: number; u: number; distance: number }[] } | null = null;

  constructor(readonly land: RoadLand) {
    const { course } = land, count = Math.ceil(course.length / 6);
    for (let i = 0; i <= count; i++) {
      const s = i / count * course.length, p = course.at(s);
      this.stations.push({ x: p.x, y: p.y, z: p.z, sin: Math.sin(p.heading), cos: Math.cos(p.heading), s, fall: p.fall });
    }
  }

  add(component: CustomComponent): CustomComponent { this.components.push(component); return component; }

  /** The middle is a little higher than the sides, and the broken edge drops away. */
  private crown(u: number): number {
    const { half } = this.land, a = Math.abs(u);
    return .035 * (1 - Math.min(1, (u / half) ** 2)) - .07 * smooth(half - .02, half + BROKEN, a);
  }

  /** The height of the road or of the ground beside it. */
  height(s: number, u: number): number {
    const y = this.land.course.at(s).y, edge = this.land.half + BROKEN;
    return Math.abs(u) <= edge ? y + this.crown(u) : y + this.land.beside(s, u);
  }
  /** A place on the road or the ground beside it. */
  point(s: number, u = 0, lift = 0): Point3 {
    const p = this.land.course.place(s, u);
    p[1] = this.height(s, u) + lift;
    return roundPoint(p);
  }
  yaw(s: number): number { return round(this.land.course.yaw(s)); }

  /** Which way the ground faces there: what lies flat on it has to take the light the same way. */
  normal(s: number, u: number): Point3 {
    const { course } = this.land, e = .12;
    const at = (a: number, b: number): Point3 => { const p = course.place(a, b); p[1] = this.height(clamp(a, 0, course.length), b); return p; };
    const a = at(s, u + e), b = at(s, u - e), c = at(s + e, u), d = at(s - e, u);
    const ax = a[0] - b[0], ay = a[1] - b[1], az = a[2] - b[2], cx = c[0] - d[0], cy = c[1] - d[1], cz = c[2] - d[2];
    const x = ay * cz - az * cy, y = az * cx - ax * cz, z = ax * cy - ay * cx, l = Math.hypot(x, y, z) || 1;
    return [round(x / l), round(y / l), round(z / l)];
  }

  /** A strip along the road between the given distances from its middle, in pieces short enough to be left out of
   * the picture when they are behind him. */
  private sweep(from: number, to: number, spacing: number, columns: (s: number) => readonly number[],
      colour: (s: number, u: number, y: number, ny: number, x: number, z: number) => Tint, extra: Partial<CustomComponent>, tail = 0): CustomComponent[] {
    const rows = Math.max(1, Math.round((to - from) / spacing)), across = columns(from).length;
    const chunk = Math.max(8, Math.min(56, Math.floor(3900 / across) - 1)), laid: CustomComponent[] = [];
    for (let first = 0; first < rows; first += chunk) {
      const last = Math.min(rows, first + chunk), origin = roundPoint(this.land.course.place(mix(from, to, first / rows)));
      const vertices: number[] = [], normals: number[] = [], colors: number[] = [], uvs: number[] = [], indices: number[] = [];
      for (let i = first; i <= last; i++) {
        const s = mix(from, to, i / rows), us = columns(s);
        for (let j = 0; j < across; j++) {
          const u = us[j], p = this.land.course.place(s, u), hem = tail && (j === (us[0] < us[across - 1] === us[across - 1] > 0 ? across - 1 : 0));
          const y = this.height(s, u) - (hem ? tail : 0), n = this.normal(s, u);
          vertices.push(round(p[0] - origin[0]), round(y - origin[1]), round(p[2] - origin[2]));
          normals.push(...n); uvs.push(round(u), round(s));
          colors.push(...colour(s, u, y, n[1], p[0], p[2]).map(round));
          if (i < last && j < across - 1) {
            const k = (i - first) * across + j;
            indices.push(k, k + 1, k + across, k + 1, k + across + 1, k + across);
          }
        }
      }
      laid.push(this.add({ t: 'mesh', p: origin, vertices, normals, colors, uvs, indices, tex: 'solid', ...extra }));
    }
    return laid;
  }

  /** Laid from straight above, a texture is drawn out down every slope. So each place on the ground takes its own from
   * farther out, by as much as it lies above or below the road: on a wall it then runs down the wall. */
  drape(x: number, y: number, z: number): [number, number] {
    const near = this.nearest(x, z), p = this.land.course.at(near.s), more = .6 * Math.abs(y - p.y) * smooth(130, 70, near.distance) / Math.max(1, near.distance);
    return [x + (x - p.x) * more, z + (z - p.z) * more];
  }

  /** Lays a painted texture over a finished piece of road or ground. */
  private paper(c: CustomComponent, grain?: Grain, draped = false): void {
    if (!grain) return;
    const uvs: number[] = [], colors: number[] = [], v = c.vertices!, own = c.colors!;
    for (let i = 0; i < v.length; i += 3) {
      const x = c.p[0] + v[i], z = c.p[2] + v[i + 2];
      uvs.push(...onGrain(grain, ...(draped ? this.drape(x, c.p[1] + v[i + 1], z) : [x, z] as const)));
      colors.push(...under(grain, [own[i], own[i + 1], own[i + 2]]).map(round));
    }
    c.uvs = uvs; c.colors = colors; c.tex = grain.tex;
  }

  /** The riding surface, and the broken edge past it, which he can grind. (Where a guardrail stands over that edge, the
   * level leaves it to the rail.) */
  road(from = 0, to = this.land.course.length): void {
    const { half } = this.land, edge = half + BROKEN;
    const us = [-edge, ...NET.map(k => k * half), edge];
    this.roads.push([from, to]);
    for (const c of this.sweep(from, to, 1.5, () => us, (s, u) => this.land.surface?.(s, u) ?? asphalt(s, u, half),
      { smoothCollision: true, gravityTrack: true, vert: false, grp: 1, nm: 'Road' })) this.paper(c, this.land.grain?.road);
  }

  /** The colour the road shows at (s, u). It is painted at the corners of its net and runs evenly between them, so this is
   * what a thing lying on it has to match. */
  shown(s: number, u: number): Tint {
    const { half, surface } = this.land, [from, to] = this.roads.find(r => s < r[1]) ?? [0, this.land.course.length], rows = Math.max(1, Math.round((to - from) / 1.5));
    const along = clamp((s - from) / (to - from)) * rows, row = Math.min(rows - 1, Math.floor(along)), j = clamp(NET.filter(k => k * half <= u).length, 1, NET.length - 1), left = NET[j - 1] * half, right = NET[j] * half;
    const across = (i: number): Tint => { const at = mix(from, to, i / rows), [a, b] = [left, right].map(v => surface?.(at, v) ?? asphalt(at, v, half)); return blend(a, b, clamp((u - left) / (right - left))); };
    return blend(across(row), across(row + 1), along - row);
  }

  /** Paint on the road: strips `width` wide at each `u`. `dash` is [painted, whole pattern] metres. `wear` is how much
   * of it has gone, 0..1: it thins toward the road's own colour, and here and there a piece is missing. */
  paint(us: readonly number[], width: number, colour: Tint, dash?: readonly [number, number], from = 0, to = this.land.course.length, wear = 0): void {
    const { course } = this.land;
    let vertices: number[] = [], indices: number[] = [], colors: number[] = [];
    const flush = () => {
      if (indices.length) this.add({ t: 'mesh', p: [0, 0, 0], vertices, indices, colors, tex: 'solid', solid: false, castShadow: false, scenerySolid: false, depthBias: -2, grp: 2, nm: 'Road paint' });
      vertices = []; indices = []; colors = [];
    };
    const step = dash?.[1] ?? 2;
    for (let s = from; s < to - .1; s += step) {
      const end = Math.min(to, s + (dash?.[0] ?? step)), parts = Math.max(1, Math.round((end - s) / 1.5));
      for (const u of us) {
        const base = vertices.length / 3;
        for (let i = 0; i <= parts; i++) for (const side of [-1, 1]) {
          const a = mix(s, end, i / parts), at = u + side * width / 2, p = course.place(a, at);
          vertices.push(round(p[0]), round(this.height(a, at) + .012), round(p[2]));
          const worn = clamp(wear * (.75 + .9 * noise(a * .23, u * 5) + .5 * noise(a * 1.3, u * 9)));
          colors.push(...blend(shade(colour, .86 + .14 * noise(a * .7, u * 3)), this.land.surface?.(a, at) ?? asphalt(a, at, this.land.half), worn).map(round));
          if (i < parts && side < 0 && !(wear && noise(a * .61 + 40, u * 7) > 1.12 - wear * .9)) { const k = base + i * 2; indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
        }
      }
      if (vertices.length > 9000) flush();
    }
    flush();
  }

  private reach(s: number, side: -1 | 1): number {
    const wide = this.land.reach?.[side < 0 ? 0 : 1] ?? 26, { course } = this.land;
    // (on the inside of a bend the strip stops short of the middle of the turn, so it never folds over itself)
    let tightest = 0;
    for (let a = s - 24; a <= s + 24; a += 6) tightest = Math.max(tightest, course.at(clamp(a, 0, course.length)).bend * side);
    return Math.min(wide, .74 / Math.max(1e-6, tightest));
  }

  // A tight inside bend can leave only a few metres for the bank. Fit
  // the columns and their blend into that width together, keeping the
  // inner quarter against the dirt instead of pulling it down to the grid.
  private verge(s: number, side: -1 | 1) {
    const far = this.reach(s, side);
    const scale = clamp((far - this.land.half - BROKEN) / 12);
    return { far, scale, start: far - 9 * scale, end: far - 1.5 * scale };
  }

  /** The ground right beside the road, both sides. */
  verges(from = 0, to = this.land.course.length): void {
    const edge = this.land.half + BROKEN;
    for (const side of [-1, 1] as const) {
      const columns = (s: number): number[] => {
        const { far, scale } = this.verge(s, side);
        const us = [0, .35, .8, 1.4, 2.2, 3.3, 4.8, 6.8].map(d => edge + d * scale);
        for (let i = 1; i <= 5; i++) us.push(mix(edge + 6.8 * scale, far, (i / 5) ** 1.25));
        us.push(far + .5);
        const signed = us.map(u => u * side);
        return side < 0 ? signed.reverse() : signed;
      };
      this.strips.push(...this.sweep(from, to, 2, columns, (s, u, y, ny, x, z) => this.land.colour(s, u, y, clamp((1 - ny) * 2.2), x, z),
        { smoothCollision: true, edgeGrinding: false, vert: false, grp: 3, nm: side < 0 ? 'Ground left of the road' : 'Ground right of the road' }, 4));
    }
  }

  /** The nearest part of the road to a place, and how far off that is. */
  nearest(x: number, z: number): { s: number; u: number; distance: number } {
    let best = Infinity, at = this.stations[0];
    for (const p of this.stations) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; at = p; } }
    const { s, u, distance } = this.land.course.locate(x, z, at.s, 7);
    return { s, u, distance };
  }

  /** The height of the land anywhere: what each stretch of the road says it is, the nearest saying the most. */
  landHeight(x: number, z: number): { y: number; s: number; u: number; distance: number } {
    const near = this.nearest(x, z), least = near.distance ** 2 + 16, { course, beside, half } = this.land;
    let sum = 0, weight = 0;
    for (const p of this.stations) {
      const dx = x - p.x, dz = z - p.z, d = dx * dx + dz * dz;
      if (d > least * 3.2 + 900) continue;
      const w = (least / (d + 16)) ** 4;
      const along = clamp(dx * p.sin - dz * p.cos, -80, 80), u = dx * p.cos + dz * p.sin;
      sum += w * (p.y - p.fall * along + (Math.abs(u) > half ? beside(clamp(p.s + along, 0, course.length), u, 0) : 0));
      weight += w;
    }
    let y = weight ? sum / weight : course.at(near.s).y;
    if (Math.abs(near.u) > half && near.distance < 40 && Math.abs(near.distance - Math.abs(near.u)) < 1)
      y = mix(course.at(near.s).y + beside(near.s, near.u, 0), y, smooth(18, 40, near.distance));
    return { y: this.land.far?.(x, z, y, near) ?? y, ...near };
  }

  /** All the land farther out, on one even grid: `box` is [least x, least z, most x, most z]. Cells lower than
   * `floor` or farther than `most` from the road are left out. */
  country(box: readonly [number, number, number, number], cell: number, options: { floor?: number; most?: number; texture?: string } = {}): void {
    const { floor = -Infinity, most = Infinity } = options, [x0, z0, x1, z1] = box;
    const nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / cell), wide = nx + 3;
    const ys = new Float32Array(wide * (nz + 3)), near: { s: number; u: number; distance: number }[] = [];
    for (let k = -1; k <= nz + 1; k++) for (let j = -1; j <= nx + 1; j++) {
      const at = this.landHeight(x0 + j * cell, z0 + k * cell);
      ys[(k + 1) * wide + j + 1] = at.y; near.push(at);
    }
    const index = (j: number, k: number) => (k + 1) * wide + j + 1;
    // Under the swept ground the grid is lowered out of sight, and where that covers a cell whole there is none.
    const cover = (n: { s: number; u: number; distance: number }) => {
      const far = this.reach(n.s, n.u < 0 ? -1 : 1);
      return n.s <= .5 || n.s >= this.land.course.length - .5 || Math.abs(n.distance - Math.abs(n.u)) > 1 ? -Infinity : far - n.distance;
    };
    const tints: Tint[] = [], normals3: Point3[] = [];
    for (let k = -1; k <= nz + 1; k++) for (let j = -1; j <= nx + 1; j++) {
      const i = index(j, k), n = near[i], inside = j >= 0 && k >= 0 && j <= nx && k <= nz;
      const gx = inside ? (ys[i + 1] - ys[i - 1]) / (2 * cell) : 0, gz = inside ? (ys[i + wide] - ys[i - wide]) / (2 * cell) : 0, l = Math.hypot(gx, 1, gz);
      normals3.push([-gx / l, 1 / l, -gz / l]);
      tints.push(this.land.colour(n.s, n.u, ys[i], clamp((1 - 1 / l) * 2.2), x0 + j * cell, z0 + k * cell));
    }
    for (let i = 0; i < ys.length; i++) ys[i] -= smooth(1, 8, cover(near[i])) * 2.4;
    this.net = { x0, z0, cell, nx, nz, wide, ys, near };
    const strips = [...this.strips], ground = this.land.grain?.ground;
    this.sew(tints, normals3);
    for (const strip of strips) this.paper(strip, ground, true);
    const tile = 24;
    for (let tz = 0; tz < nz; tz += tile) for (let tx = 0; tx < nx; tx += tile) {
      const w = Math.min(tile, nx - tx), h = Math.min(tile, nz - tz), origin: Point3 = [round(x0 + tx * cell), 0, round(z0 + tz * cell)];
      const vertices: number[] = [], normals: number[] = [], colors: number[] = [], uvs: number[] = [], indices: number[] = [];
      for (let k = 0; k <= h; k++) for (let j = 0; j <= w; j++) {
        const i = index(tx + j, tz + k);
        vertices.push(j * cell, round(ys[i]), k * cell);
        normals.push(...normals3[i].map(round));
        colors.push(...tints[i].map(round));
        uvs.push(round((x0 + (tx + j) * cell) * .1), round((z0 + (tz + k) * cell) * .1));
        if (j === w || k === h) continue;
        const corners = [i, i + 1, i + wide, i + wide + 1];
        if (corners.every(c => ys[c] < floor) || corners.every(c => near[c].distance > most) || corners.every(c => cover(near[c]) > 1.5)) continue;
        const a = k * (w + 1) + j;
        indices.push(a, a + w + 1, a + 1, a + 1, a + w + 1, a + w + 2);
      }
      if (indices.length) this.paper(this.add({ t: 'mesh', p: origin, vertices, normals, colors, uvs, indices, tex: options.texture ?? 'solid', smoothCollision: true, edgeGrinding: false, vert: false, grp: 4, nm: 'The land' }), ground, true);
    }
  }

  /** What lies at a place on the wide grid: which three corners it is between, and how much of each. */
  private corners(x: number, z: number): [number, number][] | null {
    const net = this.net;
    if (!net) return null;
    const fx = (x - net.x0) / net.cell, fz = (z - net.z0) / net.cell, j = Math.floor(fx), k = Math.floor(fz), a = fx - j, b = fz - k;
    if (j < 0 || k < 0 || j >= net.nx || k >= net.nz) return null;
    const i = (k + 1) * net.wide + j + 1;
    return a + b <= 1 ? [[i, 1 - a - b], [i + 1, a], [i + net.wide, b]] : [[i + net.wide + 1, a + b - 1], [i + net.wide, 1 - a], [i + 1, 1 - b]];
  }
  /** The outer edge of the swept ground comes down onto the grid, and takes its colour and its light, so no line is
   * left where the two meet. */
  private sew(tints: readonly Tint[], normals: readonly Point3[]): void {
    const net = this.net!;
    for (const strip of this.strips) for (let i = 0; i < strip.vertices!.length / 3; i++) {
      const u = strip.uvs![i * 2], s = strip.uvs![i * 2 + 1];
      const { far, start, end } = this.verge(s, u < 0 ? -1 : 1), t = smooth(start, end, Math.abs(u));
      const at = t > 0 && this.corners(strip.p[0] + strip.vertices![i * 3], strip.p[2] + strip.vertices![i * 3 + 2]);
      if (!at) continue;
      const read = (of: (i: number) => number) => at.reduce((sum, [c, w]) => sum + of(c) * w, 0);
      const y = read(c => net.ys[c]) - strip.p[1], hem = Math.abs(u) > far + .1;
      strip.vertices![i * 3 + 1] = round(hem ? y - 1.4 : mix(strip.vertices![i * 3 + 1], y + .03, t));
      for (const q of [0, 1, 2]) {
        strip.colors![i * 3 + q] = round(mix(strip.colors![i * 3 + q], read(c => tints[c][q]), t));
        strip.normals![i * 3 + q] = round(mix(strip.normals![i * 3 + q], read(c => normals[c][q]), t));
      }
    }
    this.strips.length = 0;
  }
  /** Place scenery on the finished bank. Use the same blend as sew, and
   * keep the supplied stretch of road even where another passes below. */
  bankHeight(s: number, u: number): number {
    const { start, end, far } = this.verge(s, u < 0 ? -1 : 1);
    const y = this.height(s, u), t = smooth(start, end, Math.abs(u));
    if (!t) return y;
    const [x, , z] = this.land.course.place(s, u), at = this.corners(x, z);
    if (!at) return y;
    const grid = at.reduce((sum, [c, w]) => sum + this.net!.ys[c] * w, 0);
    return Math.abs(u) > far ? grid : mix(y, grid + .03, t);
  }
  /** The height of the ground anywhere, as it is drawn: the swept strip near the road, the grid beyond it. */
  groundAt(x: number, z: number): number {
    const near = this.nearest(x, z);
    if (Math.abs(near.distance - Math.abs(near.u)) < 1 && near.distance < this.verge(near.s, near.u < 0 ? -1 : 1).start) return this.height(near.s, near.u);
    const at = this.corners(x, z);
    return at ? at.reduce((sum, [c, w]) => sum + this.net!.ys[c] * w, 0) : this.landHeight(x, z).y;
  }
  /** Where the grid passes through a height: short pieces of a shore, the land on the right of each. */
  shore(level: number): [Point3, Point3][] {
    const net = this.net, out: [Point3, Point3][] = [];
    if (!net) return out;
    for (let k = 0; k < net.nz; k++) for (let j = 0; j < net.nx; j++) {
      const i = (k + 1) * net.wide + j + 1;
      for (const tri of [[i, i + net.wide, i + 1], [i + 1, i + net.wide, i + net.wide + 1]]) {
        const above = tri.map(c => net.ys[c] > level), count = above.filter(Boolean).length;
        if (count === 0 || count === 3) continue;
        const odd = above.findIndex(a => a === (count === 1)), cut = (a: number, b: number): Point3 => {
          const t = (level - net.ys[a]) / (net.ys[b] - net.ys[a]), at = (c: number) => [net.x0 + ((c % net.wide) - 1) * net.cell, net.z0 + (Math.floor(c / net.wide) - 1) * net.cell];
          const [ax, az] = at(a), [bx, bz] = at(b); return [mix(ax, bx, t), level, mix(az, bz, t)];
        };
        const p = cut(tri[odd], tri[(odd + 1) % 3]), q = cut(tri[odd], tri[(odd + 2) % 3]);
        out.push(count === 1 ? [p, q] : [q, p]);
      }
    }
    return out;
  }

  /** The line the camera, the controls and the road's own rules follow: the middle of the road, every six metres. */
  spine(): void {
    const { course } = this.land, count = Math.round(course.length / 6);
    for (let i = 0; i <= count; i++) this.add({ t: 'camnode', p: roundPoint(course.place(i / count * course.length)), grp: 9, nm: 'The road' });
  }
  finish(s: number): void {
    this.add({ t: 'gate', p: this.point(s), yaw: this.yaw(s), w: this.land.half * 2 + 6, invisible: true, grp: 8, nm: 'Finish line' });
  }
  checkpoint(s: number, u: number, name: string): void { this.add({ t: 'checkpoint', p: this.point(s, u), yaw: this.yaw(s), grp: 8, nm: name }); }
  /** Fruit along a line across the road: `line` says how far right it lies at each metre. */
  fruit(from: number, to: number, every: number, line: (s: number) => number, lift = .9): void {
    for (let s = from; s <= to; s += every) this.add({ t: 'wumpa', p: this.point(s, line(s), lift), grp: 8 });
  }
}

/** Old asphalt: pale where the wheels run, dark down the middle of each lane, and grey with dust at its edges. */
export function asphalt(s: number, u: number, half: number): Tint {
  const lane = Math.abs(Math.abs(u) - half * .5) / (half * .5), track = Math.exp(-(((lane - .42) / .2) ** 2));
  const patch = rough(s * .06, u * .35, 3), dust = smooth(.8, 1.05, Math.abs(u) / half);
  const base = blend(tint('#4b4a4c'), tint('#5c5855'), clamp(.35 + .35 * track + patch * .7));
  return shade(blend(base, tint('#8a755c'), dust * .55), .95 + .1 * noise(s * .9, u * 2.3));
}
