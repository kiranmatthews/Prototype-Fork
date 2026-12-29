import type { CustomComponent } from '../level';
import { JOINT, clamp, mix, smooth, type Point3 } from '../downhill/course';
import { WIDER, blend, brushwork, dice, noise, onGrain, round, shade, tint, under, type Grain, type RoadKit, type Tint } from './low-road-kit';

/** What stands beside a Low Road and lies on it, made by hand from a few simple shapes: posts, a rail, signs, poles
 * and wire, stones, grass, brush, trees and old bones. Nothing here is a model and nothing changes with distance.
 *
 * Everything is gathered by the stretch of road it stands on, into one mesh for each way of taking the light, so
 * thousands of tufts cost a few dozen draws and a stretch behind him is left out whole.
 * Only the guardrail, the barrier and a fallen bone are solid. A body falling past the rest goes through it. */

type V3 = Point3;
const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const between = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** Where a thing stands and which way it faces. */
export interface Stand { at: V3; right: V3; up: V3; ahead: V3 }
/** A place in a stand's own measure: to its right, up, and ahead. */
export const inStand = (f: Stand, x: number, y: number, z: number): V3 => plus(plus(plus(f.at, f.right, x), f.up, y), f.ahead, z);

/** Points and faces of a ball cut from an icosahedron, `cuts` times halved. */
const balls: { points: V3[]; faces: [number, number, number][] }[] = [];
function ball(cuts: number): { points: V3[]; faces: [number, number, number][] } {
  if (balls[cuts]) return balls[cuts];
  if (!cuts) {
    const t = (1 + Math.sqrt(5)) / 2;
    const points = ([[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]] as V3[]).map(unit);
    const faces: [number, number, number][] = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    return balls[0] = { points, faces };
  }
  const from = ball(cuts - 1), points = [...from.points], faces: [number, number, number][] = [], seen = new Map<string, number>();
  const half = (a: number, b: number): number => {
    const key = a < b ? `${a}:${b}` : `${b}:${a}`, old = seen.get(key);
    if (old !== undefined) return old;
    points.push(unit(between(points[a], points[b], .5))); seen.set(key, points.length - 1);
    return points.length - 1;
  };
  for (const [a, b, c] of from.faces) {
    const d = half(a, b), e = half(b, c), f = half(c, a);
    faces.push([a, d, f], [b, e, d], [c, f, e], [d, e, f]);
  }
  return balls[cuts] = { points, faces };
}

interface Pile { origin: V3; vertices: number[]; normals: number[]; colors: number[]; uvs: number[]; indices: number[]; extra: Partial<CustomComponent>; grain?: Grain }

export interface SceneryOptions {
  /** Toward the sun: grass and leaves are lit as if it shone through them. */
  sun: V3;
  /** Which way the wind has bent everything, on the map. */
  wind?: [number, number];
  /** Metres of road gathered into one mesh. */
  stretch?: number;
  /** The editor's group these go into. */
  grp?: number;
  /** Editor label for the flat-shaded pieces in this group. */
  facetsName?: string;
  seed?: number;
  /** The road's own texture, so that what is laid on the road shows it too. */
  grain?: Grain;
}

const BARK = tint('#6b5645'), STEEL = tint('#9b9a94'), RUST = tint('#8a5230'), WHITE = tint('#e6dfcf'), BLACK = tint('#26231f'), AMBER = tint('#ffb02e'),
  YELLOW = tint('#f0b429'), SIGNAL = tint('#c8472c'), TIMBER = tint('#75604c'), BONE = tint('#f4e6c4');
const STONEWORK = brushwork(4);

export class RoadScenery {
  readonly sun: V3;
  readonly wind: V3;
  readonly random: () => number;
  private readonly piles = new Map<string, Pile>();
  private readonly stretch: number;
  private readonly grp: number;
  private readonly facetsName: string;
  private readonly grain?: Grain;

  constructor(readonly kit: RoadKit, options: SceneryOptions) {
    this.sun = unit(options.sun);
    this.wind = unit([options.wind?.[0] ?? 1, 0, options.wind?.[1] ?? 0]);
    this.stretch = options.stretch ?? 64;
    this.grp = options.grp ?? 5;
    this.facetsName = options.facetsName ?? 'Stones and road furniture';
    this.grain = options.grain;
    this.random = dice(options.seed ?? 4207);
  }

  // ---- the heap ---------------------------------------------------------------------------------------------------

  /** The pile a thing at metre `s` goes into, with room for so many more points and faces. What there is little of is
   * gathered over several `stretches`, to be fewer draws. */
  private pile(s: number, kind: string, points: number, faces: number, extra: Partial<CustomComponent>, grain?: Grain, stretches = 1): Pile {
    const long = this.stretch * stretches, key = `${kind}:${Math.floor(s / long)}`;
    let pile = this.piles.get(key);
    if (pile && (pile.vertices.length / 3 + points > 4090 || pile.indices.length / 3 + faces > 4090)) { this.put(pile); pile = undefined; }
    if (!pile) {
      const at = this.kit.land.course.place((Math.floor(s / long) + .5) * long);
      this.piles.set(key, pile = { origin: [round(at[0]), round(at[1]), round(at[2])], vertices: [], normals: [], colors: [], uvs: [], indices: [], extra, grain });
    }
    return pile;
  }
  private put(pile: Pile): void {
    if (pile.indices.length) this.kit.add({ t: 'mesh', p: pile.origin, vertices: pile.vertices, ...(pile.normals.length ? { normals: pile.normals } : {}), colors: pile.colors, ...(pile.grain ? { uvs: pile.uvs } : {}), indices: pile.indices, tex: pile.grain?.tex ?? 'solid', solid: false, grp: this.grp, ...pile.extra });
  }
  /** Lays everything gathered so far into the level. Call it once, last. */
  flush(): void { for (const pile of this.piles.values()) this.put(pile); this.piles.clear(); }

  /** Round things that throw a shadow: trunks, leaves in the lump, wire. */
  shading(s: number, points: number, faces: number): Pile { return this.pile(s, 'shading', points, faces, { nm: 'Trees and brush' }); }
  /** Hard things with crisp faces: stones, posts, boards. They share their corners and need no normals. */
  facets(s: number, points: number, faces: number): Pile { return this.pile(s, 'facets', points, faces, { nm: this.facetsName, flatShading: true }, undefined, 2); }
  /** Rock broken out of the hill: crisp faces with brushwork on them. */
  rocks(s: number, points: number, faces: number): Pile { return this.pile(s, 'rocks', points, faces, { nm: 'Broken rock', flatShading: true }, STONEWORK, 3); }
  /** Throws none: grass and small leaves. */
  plain(s: number, points: number, faces: number): Pile { return this.pile(s, 'plain', points, faces, { nm: 'Grass and leaves', castShadow: false, scenerySolid: false }); }
  /** Lies flat on the road, and shows the road's own texture. Paint goes on plain: nothing shines brighter than the texture does. */
  flat(s: number, points: number, faces: number, paint = false): Pile {
    return this.pile(s, paint ? 'paint' : 'flat', points, faces, { nm: paint ? 'Painted on the road' : 'Worn into the road', castShadow: false, scenerySolid: false, depthBias: -1 }, paint ? undefined : this.grain, 2);
  }
  /** Thin sheet, seen from both sides. */
  sheet(s: number, points: number, faces: number): Pile { return this.pile(s, 'sheet', points, faces, { nm: 'Sheet steel and wire', doubleSided: true }); }

  private point(to: Pile, p: V3, n: V3, c: Tint): number {
    const o = to.origin;
    to.vertices.push(round(p[0] - o[0]), round(p[1] - o[1]), round(p[2] - o[2]));
    if (!to.extra.flatShading) to.normals.push(round(clamp(n[0], -1, 1)), round(clamp(n[1], -1, 1)), round(clamp(n[2], -1, 1)));
    if (to.grain) {
      const [x, z] = onGrain(to.grain, p[0], p[2]);
      // (what lies flat shows the texture from above, what stands shows it from the side)
      c = under(to.grain, c); to.uvs.push(...(to.extra.flatShading ? [x, round(p[1] / to.grain.size * 1.6 + z * .4)] : [x, z]));
    }
    to.colors.push(round(clamp(c[0])), round(clamp(c[1])), round(clamp(c[2])));
    return to.vertices.length / 3 - 1;
  }

  // ---- shapes -----------------------------------------------------------------------------------------------------

  /** Standing on the ground at (s, u). `turn` degrees to its right of the way the road runs; `lean` leans it over that way. */
  stand(s: number, u: number, { turn = 0, lean = 0, lift = 0, tip = 0 }: { turn?: number; lean?: number; lift?: number; tip?: number } = {}): Stand {
    return this.facing(this.kit.point(s, u, lift), this.kit.land.course.at(s).heading + turn * Math.PI / 180, lean, tip);
  }
  /** Set into the ground beside the road and laid over with it, or its lower side would hang in the air on a slope. */
  private bedded(s: number, u: number, turn: number, size: number, lift: number, lean = 0): Stand {
    const rise = clamp(this.kit.height(s, u + .5) - this.kit.height(s, u - .5), -1.2, 1.2) * .75, way = turn * Math.PI / 180;
    return this.stand(s, u, { turn, lean: lean - rise * Math.cos(way), tip: -rise * Math.sin(way), lift: size * (lift - Math.abs(rise) * .22) });
  }
  /** Standing at a place, heading `heading` (0 is -Z, growing to the right), leaning to its right and tipped forward by so many metres per metre up. */
  facing(at: V3, heading: number, lean = 0, tip = 0): Stand {
    const ahead: V3 = [Math.sin(heading), 0, -Math.cos(heading)], right: V3 = [Math.cos(heading), 0, Math.sin(heading)];
    const up = unit(plus(plus([0, 1, 0], right, lean), ahead, tip)), r = unit(cross(ahead, up));
    return { at, right: r, up, ahead: unit(cross(up, r)) };
  }

  /** A flat shape in the plane facing `n`, given as a fan of corners in order. */
  face(to: Pile, corners: readonly V3[], c: Tint, n?: V3): void {
    const normal = n ?? unit(cross(minus(corners[1], corners[0]), minus(corners[2], corners[0]))), first = corners.map(p => this.point(to, p, normal, c))[0];
    for (let i = 1; i < corners.length - 1; i++) to.indices.push(first, first + i, first + i + 1);
  }

  /** A box in a stand's measure: its middle, and its sizes. The top is a little lighter than the foot. */
  box(to: Pile, f: Stand, mid: V3, size: V3, c: Tint, top = 1.12): void {
    const base = to.vertices.length / 3, up: V3 = [0, 1, 0];
    for (const y of [-1, 1]) for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
      this.point(to, inStand(f, mid[0] + x * size[0] / 2, mid[1] + y * size[1] / 2, mid[2] + z * size[2] / 2), up, y > 0 ? shade(c, top) : shade(c, .88));
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; to.indices.push(base + i, base + j, base + 4 + i, base + j, base + 4 + j, base + 4 + i); }
    to.indices.push(base + 4, base + 5, base + 7, base + 5, base + 6, base + 7);
  }

  /** A round limb along a line of places. `c` is asked how far along it is, 0..1, and how far up its side faces, -1..1.
   * With `across` it is an oval instead, `wide` times as thick that way. `lit` is how much light comes through it. */
  limb(to: Pile, line: readonly V3[], radius: (t: number) => number, sides: number, c: (t: number, up: number) => Tint, closed = true,
      { across, wide = 1, lit = 0 }: { across?: V3; wide?: number; lit?: number } = {}): void {
    let side: V3 = [0, 0, 1];
    const base = to.vertices.length / 3, last = line.length - 1;
    for (let i = 0; i <= last; i++) {
      const along = unit(minus(line[Math.min(last, i + 1)], line[Math.max(0, i - 1)])), t = i / last, r = radius(t);
      if (i === 0) side = across ?? (Math.abs(along[1]) > .9 ? [1, 0, 0] : [0, 1, 0]);
      const a = unit(cross(along, side)), b = cross(a, along); side = b;
      for (let j = 0; j < sides; j++) {
        const w = j / sides * Math.PI * 2, n = plus([a[0] * Math.cos(w), a[1] * Math.cos(w), a[2] * Math.cos(w)], b, Math.sin(w));
        this.point(to, plus(line[i], plus(n, b, Math.sin(w) * (wide - 1)), r), lit ? unit(plus(n, this.sun, lit)) : n, c(t, n[1]));
        if (i === last) continue;
        const k = base + i * sides + j, m = base + i * sides + (j + 1) % sides;
        to.indices.push(k, k + sides, m, m, k + sides, m + sides);
      }
    }
    if (closed) for (const end of [0, last]) {
      const k = base + end * sides, n = unit(minus(line[end], line[end ? end - 1 : 1]));
      const m = this.point(to, plus(line[end], n, radius(end / last) * .35), n, c(end / last, n[1]));
      for (let j = 0; j < sides; j++) to.indices.push(...(end ? [k + j, m, k + (j + 1) % sides] : [k + (j + 1) % sides, m, k + j]));
    }
  }

  /** A lump: a ball squeezed to `size` in a stand's measure and roughened. In the crisp heap it is a stone, in the round one leaves.
   * `c` is asked which way the surface looks (up -1..1) and how far out it bulges there (-1..1). */
  lump(to: Pile, f: Stand, mid: V3, size: V3, cuts: number, roughness: number, seed: number, c: (up: number, out: number) => Tint, lit = 0): void {
    const { points, faces } = ball(cuts);
    const shaped = points.map(p => {
      const k = 1.35, out = noise(p[0] * k + seed * 7.3 + p[2], p[1] * k + seed * 3.1 - p[2] * .7) * .65 + noise(p[0] * k * 2.3 - seed, p[2] * k * 2.3 + p[1] * 1.9 + seed) * .35;
      const r = 1 + out * roughness;
      return { p: inStand(f, mid[0] + p[0] * size[0] * r, mid[1] + p[1] * size[1] * r, mid[2] + p[2] * size[2] * r), out };
    });
    const base = to.vertices.length / 3;
    points.forEach((p, i) => {
      const n = unit(plus(plus(plus([0, 0, 0], f.right, p[0] / size[0]), f.up, p[1] / size[1]), f.ahead, p[2] / size[2]));
      this.point(to, shaped[i].p, lit ? unit(between(n, this.sun, lit * (.4 + .6 * clamp(.5 + n[1])))) : n, c(n[1], shaped[i].out));
    });
    // (right, up and ahead are a left-handed set, so the corners are taken the other way round)
    for (const [a, b, d] of faces) to.indices.push(base + a, base + d, base + b);
  }

  /** One pointed leaf from `root` to `tip`, seen from both sides and lit as if the sun shone through it. */
  leaf(to: Pile, root: V3, tip: V3, width: number, low: Tint, high: Tint, lit = .7): void {
    const along = minus(tip, root), w = unit(cross(along, Math.abs(along[1]) > Math.hypot(along[0], along[2]) * 4 ? this.sun : [0, 1, 0]));
    const n = unit(plus([0, 1 - lit * .5, 0], this.sun, lit)), a = plus(root, w, width / 2), b = plus(root, w, -width / 2);
    const k = this.point(to, a, n, low), m = this.point(to, b, n, low), t = this.point(to, tip, n, high);
    to.indices.push(k, m, t, m, k, t);
  }

  // ---- plants and stones ------------------------------------------------------------------------------------------

  /** A tuft of grass: a few blades out of one root, laid over by the wind. */
  tuft(s: number, u: number, height: number, low: Tint, high: Tint, blades = 8, spread = .5): void {
    const to = this.plain(s, blades * 3, blades * 2), at = this.kit.point(s, u, -.04), { random } = this;
    for (let i = 0; i < blades; i++) {
      const w = random() * Math.PI * 2, out = Math.sqrt(random()) * spread * height, h = height * (.62 + random() * .5), lean = .18 + random() * .34;
      const root: V3 = [at[0] + Math.cos(w) * out * .45, at[1], at[2] + Math.sin(w) * out * .45];
      const tip: V3 = [root[0] + Math.cos(w) * out * 1.3 + this.wind[0] * h * lean, root[1] + h, root[2] + Math.sin(w) * out * 1.3 + this.wind[2] * h * lean];
      this.leaf(to, root, tip, (.036 + random() * .03) * (.6 + height), shade(low, .8 + random() * .3), shade(high, .82 + random() * .36), .75);
    }
  }

  /** Low brush: a lump or two with leaves standing out of it. */
  bush(s: number, u: number, size: number, dark: Tint, light: Tint): void {
    const { random } = this, f = this.bedded(s, u, random() * 360, size, .18), lumps = size > .75 ? 2 : 1, leaves = Math.round(20 + size * 18);
    const to = this.shading(s, lumps * 42 + leaves * 3, lumps * 80 + leaves * 2);
    for (let i = 0; i < lumps; i++) {
      const k = i ? .72 : 1, mid: V3 = i ? [size * .62, -.06 * size, size * .3] : [0, 0, 0], sizes: V3 = [size * .72 * k, size * .5 * k, size * .66 * k];
      this.lump(to, f, mid, sizes, 1, .42, random() * 90, (up, out) => shade(blend(dark, light, smooth(-.5, .9, up + out * .5)), .9 + out * .22), .3);
    }
    for (let i = 0; i < leaves; i++) {
      const w = random() * Math.PI * 2, v = .15 + random() * .85, r = Math.sqrt(1 - (v - .1) ** 2 * .8);
      const root = inStand(f, Math.cos(w) * r * size * .62, v * size * .42, Math.sin(w) * r * size * .56), tip = inStand(f, Math.cos(w) * r * size * .98, v * size * .78 + size * .14, Math.sin(w) * r * size * .92);
      this.leaf(to, root, plus(tip, this.wind, size * .12), size * .1, shade(dark, 1.15), shade(light, .95 + random() * .25), .6);
    }
  }

  /** A stone sitting in the ground. The big ones are cut finer. */
  stone(s: number, u: number, size: number, c: Tint, flat = .7, seed = this.random() * 99): void {
    const { random } = this, cuts = size > .5 ? 1 : 0, faces = cuts ? 80 : 20;
    const f = this.bedded(s, u, random() * 360, size, flat * .16, (random() - .5) * .3);
    this.lump(cuts ? this.rocks(s, faces, faces) : this.facets(s, faces, faces), f, [0, 0, 0], [size * (.8 + random() * .4), size * flat, size * (.7 + random() * .5)], cuts, .5, seed,
      (up, out) => shade(blend(shade(c, .74), c, smooth(-.4, .7, up)), .94 + out * .16));
  }

  /** Where the road is cut into a hill: one broken face of rock along it, following the bank and standing a little out
   * of it. Hard beds stand out over soft ones, each in its own colour, and upright joints split them. `shows` is how much
   * of it is bare at a metre of road, 0..1: where there is less it sinks back into the ground. `low` and `high` are the
   * heights over the road it stands between. With `below` it is in the slope that goes down from the road, and they are
   * under it. */
  bluff(from: number, to: number, side: -1 | 1, shows: (s: number) => number, low: number, high: number, colours: readonly Tint[], { below = false, size = 1, step = .95 } = {}): void {
    const { kit } = this, { half, course } = kit.land, away = below ? 1 : -1, reach = below ? 32 : 18, roll = dice(Math.round(from * 7 + side * 31 + 400));
    const rows: { up: number; out: number; bed: number; c: Tint }[] = [];
    for (let y = low, bed = 0; y < high; bed++) {
      const hard = (.5 + roll() ** 1.4 * 1.5) * size, soft = (.06 + roll() * .16) * size, out = .1 + roll() * .5, c = shade(colours[bed % colours.length], .92 + roll() * .16);
      rows.push({ up: y, out, bed, c }, { up: y + hard * (.4 + roll() * .25), out: out + (roll() - .4) * .2, bed, c }, { up: y + hard, out: out - .03, bed, c }, { up: y + hard + soft * .4, out: -.26, bed, c: shade(c, .62) });
      y += hard + soft;
    }
    // (under the road each bed runs out at a place of its own; beside it the height of the bank sees to that)
    const ends = (bed: number, s: number): number => { const short = 9 * size * (1 + noise(bed * 5.3, from)), run = 5 * size; return smooth(from + short, from + short + run, s) * (1 - smooth(to - short - run, to - short, s)); };
    const columns = Math.ceil((to - from) / step), most = Math.max(4, Math.floor(2000 / rows.length));
    for (let first = 0; first < columns; first += most) {
      const last = Math.min(columns, first + most), origin = kit.point(mix(from, to, (first + last) / 2 / columns), side * (half + 4)), bares: number[] = [];
      const vertices: number[] = [], colors: number[] = [], uvs: number[] = [], indices: number[] = [];
      for (let i = first; i <= last; i++) {
        const s0 = mix(from, to, i / columns), y0 = course.at(s0).y, bank: number[] = [];
        for (let d = .5; d <= reach; d += .25) bank.push(kit.height(s0, side * (half + d)) - y0);
        // (how far out the bank is as high, or the slope as low, as this)
        const place = (up: number): number => { for (let k = 1; k < bank.length; k++) if ((bank[k] - up) * away < 0) return .5 + .25 * (k - 1 + clamp((up - bank[k - 1]) / (bank[k] - bank[k - 1] || 1))); return reach; };
        const dip = .42 * noise(s0 * .045, 1.7) + .5 * noise(s0 * .021 + 6, 2.2), bare = smooth(.25, .6, shows(s0) + .4 * noise(s0 * .06, side * 3 + 5)), top = high * (below ? 1 : .8 + .32 * noise(s0 * .05, 8));
        bares.push(bare);
        for (const [k, row] of rows.entries()) {
          // (each bed is split in places of its own, so no joint runs up the whole face)
          const s = s0 + .42 * step * noise(i * 1.73 + row.bed * 11.3, row.bed * 7.7), q = s / size;
          const joint = .42 * noise(q * .3 + row.bed * 5.3, row.bed * 2.1) + .15 * noise(q * 1.05, row.bed * 3.3 + row.up) - .5 * smooth(.8, .97, 1 - Math.abs(noise(q * .24 + row.bed * 3.7, 9)));
          const up = row.up + dip, here = bare * (below ? ends(row.bed, s0) : smooth(top + .5, top - .5, row.up)) * (k && k < rows.length - 1 ? 1 : 0), d = Math.max(.75, place(up) + away * size * mix(-.6, row.out + joint + .12, here));
          const p = course.place(s, side * (half + d)), y = Math.min(y0 + up + .1 * noise(s * .8, row.bed * 5), below ? Infinity : y0 + bank[bank.length - 1] - .6) - (k ? 0 : .4);
          vertices.push(round(p[0] - origin[0]), round(y - origin[1]), round(p[2] - origin[2])); uvs.push(round(s / 6.5 + row.bed * .37), round((y - away * d * .7) / 3.6));
          colors.push(...under(STONEWORK, shade(row.c, .94 + .12 * noise(s * .35, row.bed * 1.9))).map(round));
        }
        if (i === first || !(bares[i - first] > .03 || bares[i - first - 1] > .03)) continue;
        for (let k = 0; k < rows.length - 1; k++) {
          const a = (i - first - 1) * rows.length + k, b = a + rows.length;
          indices.push(...(side * away < 0 ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1]));
        }
      }
      if (indices.length) kit.add({ t: 'mesh', p: origin, vertices, colors, uvs, indices, tex: STONEWORK.tex, flatShading: true, solid: false, ...(below ? { castShadow: false } : {}), grp: this.grp, nm: below ? 'Rock under the road' : 'Rock beside the road' });
    }
  }

  /** Rock breaking out of the ground: a few flat slabs lying the way the hill's own beds lie. */
  outcrop(at: V3, heading: number, size: number, c: Tint, s: number, slabs = 3, dip = .12): void {
    const { random } = this;
    for (let i = 0; i < slabs; i++) {
      const k = 1 - i * .2, f = this.facing(plus(at, [0, 1, 0], size * (.18 + i * .3)), heading + (random() - .5) * .5, dip + (random() - .5) * .1, (random() - .5) * .14);
      const w = size * k * (.9 + random() * .3), seed = random() * 99, tone = .9 + random() * .18;
      this.slab(this.rocks(s, 24, 34), f, [w * (random() - .5) * .3, 0, -i * size * .16], [w, size * .24, size * .62 * k], shade(c, tone), seed);
    }
  }
  /** One squared slab, broken at its corners. */
  private slab(to: Pile, f: Stand, mid: V3, half: V3, c: Tint, seed: number): void {
    const ring = 7, round7 = (y: number, grow: number) => Array.from({ length: ring }, (_, i) => {
      const w = (i + .5) / ring * Math.PI * 2, box = 1 / Math.max(Math.abs(Math.cos(w)), Math.abs(Math.sin(w))), r = mix(1, box, .62) * grow * (1 + .2 * noise(seed + i * 1.7, y * .4 + seed));
      return inStand(f, mid[0] + Math.cos(w) * r * half[0], mid[1] + y * half[1], mid[2] + Math.sin(w) * r * half[2]);
    });
    const base = to.vertices.length / 3, up: V3 = [0, 1, 0];
    for (const [ringOf, light] of [[round7(-1.3, 1.04), .8], [round7(.86 + .1 * noise(seed, 3), 1), 1], [round7(1.08, .84), 1.12]] as [V3[], number][])
      for (const [i, p] of ringOf.entries()) this.point(to, p, up, shade(c, light + .1 * noise(seed + i, light * 9)));
    for (const row of [0, ring]) for (let i = 0; i < ring; i++) {
      const j = (i + 1) % ring, k = base + row;
      to.indices.push(k + i, k + j, k + ring + i, k + j, k + ring + j, k + ring + i);
    }
    for (let i = 1; i < ring - 1; i++) to.indices.push(base + ring * 2, base + ring * 2 + i, base + ring * 2 + i + 1);
  }

  // (a crown is lighter again underneath: that is the low sun coming through it)
  /** A tree the wind has bent: a crooked trunk and flat shelves of leaves, all blown one way. `over` leans the whole of
   * it so many metres further, on the map, so a grove can close over the road. */
  tree(s: number, u: number, height: number, dark: Tint, light: Tint, over: [number, number] = [0, 0], shelves = 6): void {
    const { random, wind } = this, foot = this.kit.point(s, u, -.3), seed = random() * 99, blown = .3 + random() * .16;
    const drift: V3 = [wind[0] * height * blown + over[0], 0, wind[2] * height * blown + over[1]], bark = shade(BARK, .85 + random() * .3);
    const trunk = Array.from({ length: 8 }, (_, i): V3 => {
      const t = i / 7, k = t ** 1.7;
      return [foot[0] + drift[0] * k + noise(seed, t * 3.1) * height * .05 * t * 2, foot[1] + height * .84 * t, foot[2] + drift[2] * k + noise(seed + 9, t * 3.1) * height * .05 * t * 2];
    });
    const thick = height * .034 + .05, woody = (t: number, up: number) => shade(bark, .86 + .2 * up + .16 * noise(seed + t * 9, up * 2));
    this.limb(this.shading(s, 58, 98), trunk, t => thick * (1.5 - 1.05 * Math.min(1, t * 1.02) + .5 * Math.exp(-t * 14)), 7, woody);
    const crown = trunk[7], reach = height * .36;
    for (let i = 0; i < shelves; i++) {
      // (the first shelf caps the trunk; the others step out and down, more of them downwind)
      const w = i * 2.4 + seed, out = i ? reach * (.55 + random() * .5) : reach * .1, down = i ? height * (.03 + random() * .19) : -height * .06;
      const mid: V3 = [crown[0] + Math.cos(w) * out * .8 + wind[0] * out * .55, crown[1] - down, crown[2] + Math.sin(w) * out * .8 + wind[2] * out * .55];
      const wide = reach * (i ? .62 + random() * .3 : .86), size: V3 = [wide, wide * (.32 + random() * .1), wide * (.74 + random() * .24)];
      if (i) this.limb(this.shading(s, 14, 20), [between(trunk[4], trunk[6], random()), plus(between(trunk[6], mid, .55), [0, 1, 0], -height * .03), mid], t => thick * (.62 - .42 * t), 4, woody, false);
      const f = this.facing(mid, Math.atan2(wind[0], -wind[2]) + (random() - .5) * .8, 0, -.1), leaves = 52;
      const to = this.shading(s, 42 + leaves * 3, 80 + leaves * 2), paint = (up: number, bulge: number) => shade(blend(blend(dark, light, .62 * smooth(-.35, -.95, up)), light, smooth(-.2, .95, up + bulge * .35)), .94 + bulge * .22);
      this.lump(to, f, [0, 0, 0], [size[0], size[1], size[2]], 1, .34, seed + i * 3.7, paint, .35);
      for (let j = 0; j < leaves; j++) {
        const a = random() * Math.PI * 2, v = random() * 1.5 - .5, r = Math.sqrt(Math.max(.05, 1 - v * v * .8));
        const root = inStand(f, Math.cos(a) * r * size[0] * .86, v * size[1] * .8, Math.sin(a) * r * size[2] * .86);
        const tip = inStand(f, Math.cos(a) * r * size[0] * (1.04 + random() * .14), v * size[1] * 1.12 + size[1] * .16, Math.sin(a) * r * size[2] * (1.04 + random() * .14));
        this.leaf(to, root, plus(tip, wind, wide * .1), wide * .13, blend(dark, light, .25 + .3 * v), shade(light, .8 + random() * .4), .55);
      }
    }
  }

  // ---- what a road crew left --------------------------------------------------------------------------------------

  /** Reflector posts along one side, `every` metres. */
  posts(from: number, to: number, u: number, every: number, skip: (s: number) => boolean = () => false): void {
    for (let s = from; s <= to; s += every) {
      if (skip(s)) continue;
      const f = this.stand(s, u, { lean: (this.random() - .5) * .16, tip: (this.random() - .5) * .12 }), pile = this.facets(s, 28, 32), h = .92;
      this.box(pile, f, [0, h / 2 - .08, 0], [.11, h + .16, .07], WHITE);
      this.box(pile, f, [0, h - .2, 0], [.116, .17, .076], BLACK, 1);
      this.face(pile, [inStand(f, .034, h - .26, -.041), inStand(f, -.034, h - .26, -.041), inStand(f, -.034, h - .14, -.041), inStand(f, .034, h - .14, -.041)], u < 0 ? AMBER : WHITE);
      this.box(pile, f, [0, h + .015, 0], [.13, .04, .09], shade(WHITE, 1.05));
    }
  }

  /** A steel rail on posts along one side. He can grind its top edge, and it keeps him on the road; at its far end it
   * comes down and turns in, so a grind ends on the asphalt. `u` is its face. */
  guardrail(from: number, to: number, u: number, { solid = true, turnIn = 1.3 }: { solid?: boolean; turnIn?: number } = {}): void {
    const { kit } = this, side = u < 0 ? -1 : 1, count = Math.max(2, Math.round((to - from) / 2)), top = .78;
    // where the beam is at each step: height, and how far it has turned toward the road
    const at = (i: number) => {
      const s = mix(from, to, i / count), start = smooth(0, 5, s - from), end = smooth(0, 7, to - s);
      return { s, up: mix(.16, 1, Math.min(start, mix(.3, 1, end))), u: u - side * turnIn * (1 - end) ** 1.4 + side * .5 * (1 - start), dent: noise(i * .7, side * 5) * .05 };
    };
    const lay = [[.0, .76], [-.075, .69], [-.01, .6], [-.075, .51], [0, .44]] as const;
    for (let i = 0; i < count; i++) {
      const a = at(i), b = at(i + 1), to = this.sheet(a.s, 20, 16);
      for (let j = 0; j < lay.length - 1; j++) {
        const spot = (q: typeof a, k: number): V3 => {
          const [out, y] = lay[k], p = kit.land.course.place(q.s, q.u + side * (q.dent - out));
          p[1] = kit.height(q.s, clamp(q.u, -kit.land.half, kit.land.half)) + (y - .6) * Math.min(1, q.up * 1.4) + .6 * q.up; return p;
        };
        const c = blend(shade(STEEL, .86 + .2 * noise(i * .9, j * 2.2)), RUST, clamp(noise(i * .33 + 7, j) * 1.4 - .25) * .8);
        const corners = [spot(a, j), spot(b, j), spot(b, j + 1), spot(a, j + 1)];
        this.face(to, side < 0 ? corners : [...corners].reverse(), c);
      }
    }
    for (let i = 1; i < count; i += 2) {
      const q = at(i), f = this.stand(q.s, q.u + side * .16, { lean: (this.random() - .5) * .08, lift: 0 });
      f.at[1] = kit.height(q.s, side * kit.land.half);
      this.box(this.facets(q.s, 8, 10), f, [0, q.up * .3 - .3, 0], [.12, q.up * .72 + .6, .16], shade(TIMBER, .8 + this.random() * .3));
    }
    const line = Array.from({ length: count + 1 }, (_, i) => { const q = at(i), p = kit.land.course.place(q.s, q.u); p[1] = kit.height(q.s, clamp(q.u, -kit.land.half, kit.land.half)) + top * q.up; return p; });
    const o = line[0].map(round) as V3;
    kit.add({ t: 'rail', p: o, pts: line.map(p => [round(p[0] - o[0]), round(p[2] - o[2]), 0, round(p[1] - o[1])] as [number, number, number, number]), invisible: true, grp: 7, nm: 'Guardrail' });
    if (!solid) return;
    const vertices: number[] = [], indices: number[] = [];
    for (let i = 0; i <= count; i++) {
      const s = mix(from, to, i / count), p = kit.land.course.place(s, u), y = kit.height(s, clamp(u, -kit.land.half, kit.land.half));
      vertices.push(round(p[0] - o[0]), round(y - .3 - o[1]), round(p[2] - o[2]), round(p[0] - o[0]), round(y + .74 - o[1]), round(p[2] - o[2]));
      if (i < count) { const k = i * 2; indices.push(...(side < 0 ? [k, k + 2, k + 1, k + 1, k + 2, k + 3] : [k, k + 1, k + 2, k + 1, k + 3, k + 2])); }
    }
    kit.add({ t: 'mesh', p: o, vertices, indices, solidSides: true, invisible: true, edgeGrinding: false, grp: 7, nm: 'Guardrail contact' });
  }

  /** A board on one or two legs, facing whoever comes down the road. `draw` paints it, in metres from its middle. */
  board(s: number, u: number, wide: number, tall: number, up: number, ground: Tint, draw?: (shape: (corners: readonly [number, number][], c: Tint) => void) => void, { turn = 0, lean = 0, diamond = false } = {}): void {
    const f = this.stand(s, u, { turn, lean }), pile = this.facets(s, 220, 200), mid = up + tall / 2, z = -.03;
    for (const x of wide > 1.2 ? [-wide * .36, wide * .36] : [0]) this.box(pile, f, [x, mid / 2 - .2, .03], [.08, mid + .4, .06], shade(STEEL, .75));
    const shape = (corners: readonly [number, number][], c: Tint, lift: number) => {
      const q = corners.map(([x, y]) => inStand(f, x, mid + y, z - lift));
      this.face(pile, q, c, [-f.ahead[0], -f.ahead[1], -f.ahead[2]]);
    };
    const a = wide / 2, b = tall / 2, outline: [number, number][] = diamond ? [[0, -b], [a, 0], [0, b], [-a, 0]] : [[-a, -b], [a, -b], [a, b], [-a, b]];
    shape(outline, ground, 0);
    this.face(pile, [...outline].reverse().map(([x, y]) => inStand(f, x, mid + y, 0)), shade(STEEL, .7), f.ahead);
    let lift = .006;
    draw?.((corners, c) => { shape(corners, c, lift); lift += .003; });
  }

  /** Shut: striped boards from edge to edge of the road, on trestles with stones on their feet. It stops whoever comes to it. */
  barrier(s: number): void {
    const { kit } = this, half = kit.land.half - .1, parts = Math.round(half / .62) * 2, f = this.stand(s, 0), pile = this.facets(s, 8 * (parts * 2 + 16), 10 * (parts * 2 + 16));
    for (const [row, up] of [.56, 1].entries()) for (let i = 0; i < parts; i++)
      this.box(pile, f, [mix(-half, half, (i + .5) / parts), up, -.06], [half * 2 / parts, .26, .04], shade((i + row) % 2 ? WHITE : SIGNAL, .92 + .1 * this.random()));
    for (const x of [-.8, -.27, .27, .8]) {
      this.box(pile, f, [x * half, .6, 0], [.1, 1.2, .07], TIMBER); this.box(pile, f, [x * half, .05, 0], [.1, .09, 1.2], shade(TIMBER, .85));
      for (const z of [-.42, .42]) this.box(pile, this.stand(s, x * half, { turn: this.random() * 40 - 20 }), [0, .17, z], [.3, .17, .22], shade(STEEL, .62 + .2 * this.random()));
    }
    const o = kit.point(s, 0), across = [-1, 1].map(k => kit.point(s, k * (half + .3))), vertices = across.flatMap(p => [-.3, 1.5].flatMap(y => [round(p[0] - o[0]), round(p[1] - o[1] + y), round(p[2] - o[2])]));
    kit.add({ t: 'mesh', p: o, vertices, indices: [0, 1, 2, 1, 3, 2, 0, 2, 1, 1, 2, 3], solidSides: true, invisible: true, edgeGrinding: false, grp: 7, nm: 'The barrier, what stops him' });
  }

  /** Chevron boards round the outside of a bend: they point the way it goes. */
  chevrons(from: number, to: number, u: number, count: number, right: boolean): void {
    for (let i = 0; i < count; i++) {
      const s = mix(from, to, count > 1 ? i / (count - 1) : 0), k = right ? 1 : -1, bend = this.kit.land.course.at(s).bend;
      this.board(s, u, .86, 1.0, .75, BLACK, shape => {
        const arm = (y: number): [number, number][] => [[-.26 * k, y * .4], [-.02 * k, y * .4], [.28 * k, 0], [.04 * k, 0]];
        for (const y of [1, -1]) { const q = arm(y); shape(y * k > 0 ? [...q].reverse() : q, YELLOW); }
      }, { turn: (right ? -1 : 1) * (12 + Math.abs(bend) * 300), lean: (this.random() - .5) * .1 });
    }
  }

  /** The yellow warning diamond: a bent arrow, or somebody's skull. */
  warning(s: number, u: number, what: 'left' | 'right' | 'skull'): void {
    this.board(s, u, 1.25, 1.25, 1.35, YELLOW, shape => {
      if (what === 'skull') {
        const ring = (x: number, y: number, a: number, b: number, n = 10): [number, number][] => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * Math.PI * 2) * a, y + Math.sin(i / n * Math.PI * 2) * b]);
        shape(ring(0, .07, .25, .22, 14), BLACK); shape([[-.13, -.22], [.13, -.22], [.15, -.06], [-.15, -.06]], BLACK);
        for (const x of [-.1, .1]) shape(ring(x, .05, .07, .075), YELLOW);
        shape([[0, -.02], [-.035, -.09], [.035, -.09]].map(q => [q[0], q[1]] as [number, number]), YELLOW);
        for (const x of [-.045, .045]) shape([[x - .008, -.22], [x + .008, -.22], [x + .008, -.14], [x - .008, -.14]], YELLOW);
        return;
      }
      const k = what === 'right' ? 1 : -1, q = (corners: [number, number][]) => shape(k < 0 ? corners.map(([x, y]) => [-x, y] as [number, number]).reverse() : corners, BLACK);
      q([[-.2, -.3], [-.09, -.3], [-.09, .02], [-.2, .06]]); q([[-.2, .06], [-.09, .02], [.1, .14], [.1, .26]]); q([[.08, .02], [.32, .2], [.08, .38]]);
    }, { lean: (this.random() - .5) * .16, turn: u > 0 ? -6 : 6, diamond: true });
  }

  /** Leaning poles with sagging wire between them. `u` may wander with the road. */
  poles(from: number, to: number, u: (s: number) => number, every: number, height = 7.4): void {
    let before: V3[] | null = null;
    for (let s = from; s <= to; s += every * (.92 + this.random() * .16)) {
      const f = this.stand(s, u(s), { lean: (this.random() - .42) * .2, tip: (this.random() - .5) * .12, lift: -.4 }), wood = shade(TIMBER, .8 + this.random() * .3);
      this.limb(this.shading(s, 32, 42), [0, .35, .7, 1].map(t => inStand(f, 0, height * t, 0)), t => .15 - .05 * t, 6, (t, up) => shade(wood, .9 + .14 * up - .2 * (1 - t) ** 6));
      const pile = this.facets(s, 32, 40), arm = height - .55;
      this.box(pile, f, [0, arm, -.12], [1.9, .13, .11], shade(wood, .92)); this.box(pile, f, [.35, arm - .32, -.1], [.06, .62, .05], shade(wood, .8));
      const ends = [-.82, .82].map(x => { this.box(pile, f, [x, arm + .13, -.12], [.07, .16, .07], WHITE); return inStand(f, x, arm + .2, -.12); });
      if (before) for (const k of [0, 1]) {
        const a = before[k], b = ends[k], sag = Math.hypot(b[0] - a[0], b[2] - a[2]) * .035;
        const wire = Array.from({ length: 9 }, (_, i): V3 => { const t = i / 8, p = between(a, b, t); p[1] -= sag * 4 * t * (1 - t); return p; });
        this.limb(this.shading(s, 29, 50), wire, () => .018, 3, () => BLACK, false);
      }
      before = ends;
    }
  }

  // ---- worn into the road -----------------------------------------------------------------------------------------

  /** A piece of the road's surface in another colour: old repairs, spilled dirt. Its long edges wander by `ragged` metres. */
  patch(from: number, to: number, left: number, right: number, c: Tint, ragged = .05, fade = 0): void {
    const rows = Math.max(1, Math.ceil((to - from) / 1.4)), across = Math.max(1, Math.ceil((right - left) / 1.2)), { grain } = this;
    const pile = this.flat(from, (rows + 1) * (across + 1), rows * across * 2, !!grain && c.some((v, i) => v > grain.mean[i])), base = pile.vertices.length / 3, seed = from * 1.37 + left;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= across; j++) {
      const t = i / rows, s = mix(from, to, t) + (i === 0 || i === rows ? ragged * noise(seed, j * 1.9) * 2 : 0);
      const u = mix(left, right, j / across) + (j === 0 || j === across ? ragged * noise(s * .9 + seed, j * 4.4) * 2 : 0), p = this.kit.land.course.place(s, u);
      p[1] = this.kit.height(s, u) + .007;
      this.point(pile, p, [0, 1, 0], shade(c, 1 + .1 * noise(s * 1.3, u * 2.1) + fade * (t - .5)));
      if (i < rows && j < across) { const k = base + i * (across + 1) + j; pile.indices.push(k, k + 1, k + across + 1, k + 1, k + across + 2, k + across + 1); }
    }
  }
  /** SLOW, on the asphalt in the lane he comes down, drawn out along the road as such words are to be read from low down.
   * It is all the teaching there is: whoever brakes for it finds out what a brake does here. */
  slow(s: number, u = this.kit.land.half / 2): void {
    const { kit } = this, tall = 3.4 * WIDER, wide = .6 * WIDER, gap = .22 * WIDER, v = .23, h = .11; // (stroke widths, as parts of a letter)
    type Stroke = readonly [left: number, right: number, farLeft: number, farRight: number, near: number, far: number];
    const bar = (a: number, b: number, near: number, far: number): Stroke => [a, b, a, b, near, far], slant = (a: number, b: number, near: number, far: number): Stroke => [a - v / 2, a + v / 2, b - v / 2, b + v / 2, near, far];
    const letters: readonly (readonly Stroke[])[] = [
      [bar(0, 1, 0, h), bar(1 - v, 1, h, .5 - h / 2), bar(0, 1, .5 - h / 2, .5 + h / 2), bar(0, v, .5 + h / 2, 1 - h), bar(0, 1, 1 - h, 1)],
      [bar(0, 1, 0, h), bar(0, v, h, 1)],
      [bar(0, 1, 0, h), bar(0, v, h, 1 - h), bar(1 - v, 1, h, 1 - h), bar(0, 1, 1 - h, 1)],
      [slant(.27, .02, 0, 1), slant(.27, .5, 0, .72), slant(.73, .5, 0, .72), slant(.73, .98, 0, 1)],
    ];
    const start = u - (letters.length * wide + (letters.length - 1) * gap) / 2;
    letters.forEach((strokes, n) => { for (const [left, right, farLeft, farRight, near, far] of strokes) {
      const rows = Math.max(1, Math.ceil((far - near) * tall / 1.2)), pile = this.flat(s, (rows + 1) * 2, rows * 2, true), base = pile.vertices.length / 3;
      for (let i = 0; i <= rows; i++) for (const [a, b] of [[left, farLeft], [right, farRight]]) {
        const t = i / rows, at = s + mix(near, far, t) * tall, across = start + n * (wide + gap) + mix(a, b, t) * wide, p = kit.land.course.place(at, across);
        p[1] = kit.height(at, across) + .011;
        this.point(pile, p, [0, 1, 0], blend(shade(WHITE, .93), kit.shown(at, across), .22 + .3 * Math.abs(noise(at * 1.9, across * 2.3))));
      }
      for (let i = 0; i < rows; i++) { const k = base + i * 2; pile.indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    } });
  }
  /** Two rows of squares right across the road: the finish. */
  chequers(s: number, dark: Tint, light: Tint): void {
    const edge = this.kit.land.half - .35, count = Math.round(edge / .68) * 2, wide = edge * 2 / count;
    for (const row of [0, 1]) for (let i = 0; i < count; i++) this.patch(s - 1.6 + row * .7, s - .9 + row * .7, i * wide - edge, (i + 1) * wide - edge, (i + row) % 2 ? dark : light, .015);
  }
  /** A crack, or the tar run along one: a thin line through places [s, u] on the road. */
  crack(line: readonly [number, number][], width: number, c: Tint): void {
    const pile = this.flat(line[0][0], line.length * 2, line.length * 2), base = pile.vertices.length / 3;
    line.forEach(([s, u], i) => {
      const [s0, u0] = line[Math.max(0, i - 1)], [s1, u1] = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(s1 - s0, u1 - u0) || 1, w = width * (.55 + .45 * Math.abs(noise(i * .8, s))) * Math.min(1, .25 + Math.min(i, line.length - 1 - i) * .3);
      for (const k of [-1, 1]) { const a = s - (u1 - u0) / l * w * k, b = u + (s1 - s0) / l * w * k, p = this.kit.land.course.place(a, b); p[1] = this.kit.height(a, b) + .009; this.point(pile, p, [0, 1, 0], c); }
      if (i) { const k = base + (i - 1) * 2; pile.indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    });
  }
  /** The joints the road was laid in: a fine line right across it every `JOINT` metres, never quite straight. */
  joints(from: number, to: number, c: Tint): void {
    const edge = this.kit.land.half - .1;
    for (let k = Math.ceil(from / JOINT); k * JOINT < to; k++) this.crack(Array.from({ length: 7 }, (_, i): [number, number] => [k * JOINT + .05 * noise(k * 3.7, i * 1.3), mix(-edge, edge, i / 6)]), .02, c);
  }
  /** Rubber left where a board was thrown across the road: a soft dark band through places [s, u] that comes in and goes out
   * again. Its edges are the road's own colour, and they take the light as the road does, so it wants bare road under it, not a patch. */
  skid(line: readonly [number, number][], width: number, c: Tint): void {
    const { course } = this.kit.land, pile = this.flat(line[0][0], line.length * 3, line.length * 4), base = pile.vertices.length / 3, last = line.length - 1;
    line.forEach(([s, u], i) => {
      const [s0, u0] = line[Math.max(0, i - 1)], [s1, u1] = line[Math.min(last, i + 1)], l = Math.hypot(s1 - s0, u1 - u0) || 1, dark = .85 * smooth(0, .3, i / last) * smooth(1, .5, i / last);
      for (const k of [-1, 0, 1]) {
        const a = s - (u1 - u0) / l * width * k, b = u + (s1 - s0) / l * width * k, p = course.place(a, b), own = this.kit.shown(a, b);
        p[1] = this.kit.height(a, b) + .008; this.point(pile, p, this.kit.normal(a, b), k ? own : blend(own, c, dark));
      }
      if (i) { const k = base + (i - 1) * 3; pile.indices.push(k, k + 1, k + 3, k + 1, k + 4, k + 3, k + 1, k + 2, k + 4, k + 2, k + 5, k + 4); }
    });
  }
  /** The line where the road's edge has broken away: dirt lies over it in tongues, `reach` metres in at the most. */
  crumble(from: number, to: number, side: -1 | 1, c: Tint, reach = .5): void {
    const { half } = this.kit.land, out = half + .36;
    for (let first = from; first < to; first += this.stretch / 2) {
      const last = Math.min(to, first + this.stretch / 2), rows = Math.ceil((last - first) / .55), pile = this.flat(first, (rows + 1) * 3, rows * 4), base = pile.vertices.length / 3;
      for (let i = 0; i <= rows; i++) {
        const s = mix(first, last, i / rows), bite = clamp(.5 + noise(s * .21, side * 9) * .7 + noise(s * .93, side * 5) * .5 + noise(s * 2.7, side) * .22), edge = half + .06 - reach * bite ** 1.6;
        for (const [j, u] of [edge, mix(edge, out, .45), out].entries()) {
          const p = this.kit.land.course.place(s, u * side); p[1] = this.kit.height(s, u * side) + .006;
          this.point(pile, p, [0, 1, 0], shade(c, (j ? 1 : .86) * (.94 + .14 * noise(s * 1.7, j * 3 + side))));
        }
        if (i < rows) for (const j of [0, 1]) { const k = base + i * 3 + j; pile.indices.push(...(side > 0 ? [k, k + 1, k + 3, k + 1, k + 4, k + 3] : [k + 1, k, k + 3, k + 1, k + 3, k + 4])); }
      }
    }
  }

  // ---- old bones --------------------------------------------------------------------------------------------------

  /** A long bone lying beside the road, through places [s, u, height over the road]. He can grind it from end to end. */
  bone(line: readonly [number, number, number][], thick: number): void {
    const { kit } = this, places = line.map(([s, u, up]) => { const p = kit.land.course.place(s, u); p[1] = kit.land.course.at(s).y + up; return p; }), seed = line[0][0];
    this.limb(this.shading(seed, places.length * 9 + 2, places.length * 18 + 18), places, t => thick * (.62 + .3 * Math.sin(t * Math.PI) + .42 * Math.exp(-(((t - .97) / .05) ** 2)) + .06 * noise(seed, t * 5)), 9,
      (t, up) => shade(blend(BONE, tint('#b9976c'), clamp(.15 + noise(seed + t * 9, up * 2) * .8)), .86 + .18 * up), true, { lit: .3 });
    const o = places[0].map(round) as V3, top = thick * .86;
    kit.add({ t: 'rail', p: [o[0], round(o[1] + top), o[2]], pts: places.map(p => [round(p[0] - o[0]), round(p[2] - o[2]), 0, round(p[1] - o[1])] as [number, number, number, number]), invisible: true, grp: 7, nm: 'Fallen rib' });
  }

  /** One great rib standing at the side of the road: up out of the ground at `u`, over, and down to a point `reach`
   * metres short of the middle, `height` metres up. `whole` under 1 is a stump, broken off. */
  rib(s: number, u: number, height: number, reach: number, thick: number, sweep = 0, whole = 1): void {
    const { kit } = this, { course } = kit.land, side = Math.sign(u), foot = kit.point(s, u, -1.2), y = course.at(s).y, line: V3[] = [], seed = s + u, count = 13;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1) * whole, a = -.1 + t * 1.62, out = mix(reach, Math.abs(u), Math.cos(a) ** .8) + .9 * Math.max(0, Math.sin(a * 2)), p = course.place(s + sweep * t * t, side * out);
      p[1] = mix(foot[1], y + height, clamp(Math.sin(a)) ** .9) - height * .1 * smooth(.7, 1, t) ** 1.5 + (a < 0 ? a * 4 : 0); line.push(p);
    }
    const h = course.at(s).heading, worn = tint('#b9976c'), earth = tint('#9a6f48');
    this.limb(this.shading(s, count * 9 + 2, count * 18), line, t => thick * (1.2 - .2 * t * whole - .86 * (t * whole) ** 5 + .08 * noise(seed, t * 6)), 9,
      (t, up) => shade(blend(blend(BONE, worn, clamp(.2 + noise(seed + t * 7, up * 2.4) * .8)), earth, smooth(.2, .02, t * whole)), .9 + .14 * up), true, { across: [Math.sin(h), 0, -Math.cos(h)], wide: 1.55, lit: .45 });
  }
}
