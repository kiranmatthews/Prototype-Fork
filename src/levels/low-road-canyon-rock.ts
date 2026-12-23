import type { CustomComponent } from '../level';
import { clamp, mix, smooth, type Point3 } from '../downhill/course';
import { blend, dice, noise, round, shade, tint, under, type Grain, type Tint } from './low-road-kit';

/** Standing rock for the canyon road: walls, fins and buttes. All of it is cut out of the same beds, so a ledge on one
 * side of the gorge is found again at the same height on the other, and a road falling past them crosses one after
 * another. Hand-made meshes, one for each piece of rock. */

export type Place = readonly [x: number, z: number];

/** The beds from the lowest up: hard ones stand out, soft ones are worn back under them. They come in turns, a run of
 * great thick ones with only a dark line between, then a run of thin ones. */
const BEDS = (() => {
  const roll = dice(90517), beds: { from: number; out: number }[] = [];
  for (let y = -190, left = 0, thick = true; y < 460;) {
    if (left <= 0) { thick = !thick; left = thick ? 14 + roll() * 16 : 7 + roll() * 9; }
    const hard = thick ? 4.6 + roll() * 6 : 1.3 + roll() * 1.9, soft = thick ? .7 + roll() * .5 : .6 + roll() * .8;
    beds.push({ from: y, out: .1 + roll() * .75 }, { from: y + hard, out: -.35 - roll() * .55 });
    y += hard + soft; left -= hard + soft;
  }
  return beds;
})();
/** The beds are not quite level: they rise and dip a little over a hundred metres. */
export const dip = (x: number, z: number): number => 2.4 * noise(x * .006, z * .006);

export interface RockShape {
  /** Two lines of as many places: the face, and the back of it. The rock stands between them. */
  face: readonly Place[];
  back: readonly Place[];
  /** Height of the ground at a place, and of the rock's top there, `t` of the way along it. */
  foot(x: number, z: number): number;
  top(x: number, z: number, t: number): number;
  /** How far it leans back for every metre up. */
  lean?: number;
  /** Metres its upper beds hang out over the foot of the face. */
  over?: number;
  /** How far the beds and the joints between its columns are cut in: 1 beside the road, more on big rock far off. */
  depth?: number;
  /** Metres its foot spreads out over its own rubble, on `skirt` of its height. */
  flare?: number;
  skirt?: number;
  /** Colour laid over the painted rock: a little lighter or darker than its neighbour. */
  tone?: string;
  /** 1 shows every bed; more leaves out all but every so many: rock that is only seen from afar. */
  coarse?: number;
  name: string;
}

export function rock(shape: RockShape): CustomComponent {
  const { face, back, foot, top, lean = .08, over = 0, depth = 1, coarse = 1, flare = 0, skirt = .4 } = shape, n = face.length;
  // Once round it: along the face, round the far end, along the back, round the near end.
  const ring: Place[] = [...face];
  const end = (a: Place, b: Place, away: Place): Place[] => [.25, .75].map(t => {
    const x = mix(a[0], b[0], t), z = mix(a[1], b[1], t), dx = a[0] - away[0], dz = a[1] - away[1], l = Math.hypot(dx, dz) || 1, bulge = Math.min(2.2, Math.hypot(b[0] - a[0], b[1] - a[1]) * .22);
    return [x + dx / l * bulge, z + dz / l * bulge] as const;
  });
  ring.push(...end(face[n - 1], back[n - 1], face[n - 2]), ...[...back].reverse(), ...end(back[0], face[0], back[1]));
  const along = ring.map((_, i) => i < n ? i / (n - 1) : i < n + 2 ? 1 : i < n * 2 + 2 ? (n * 2 + 1 - i) / (n - 1) : 0);
  const count = ring.length, area = ring.reduce((sum, p, i) => { const q = ring[(i + 1) % count]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0), way = area > 0 ? 1 : -1;
  const out = ring.map((_, i) => {
    const a = ring[(i + count - 1) % count], b = ring[(i + 1) % count], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [dz / l * way, -dx / l * way] as const;
  });
  const low = ring.map(p => foot(p[0], p[1])), high = ring.map((p, i) => top(p[0], p[1], along[i])), waves = ring.map(p => dip(p[0], p[1]));
  const root = coarse > 1 ? 9 * coarse : 1.2, bottom = Math.min(...low.map((y, i) => y - waves[i])) - root - .3, summit = Math.max(...high.map((y, i) => y - waves[i])) + .1;
  // The lowest row goes well into the ground, for where that falls away in front of the rock.
  // A row of points on either side of every ledge, and some between where a bed is thick. Rock too big for one mesh
  // shows only every second pair of its beds, or every third.
  let rows: { y: number; out: number }[] = [];
  for (let every = coarse; every < 20 && (!rows.length || rows.length * count > 1950); every++) {
    const beds = BEDS.filter((_, i) => (i >> 1) % every === 0);
    rows = [];
    for (let i = 0; i < beds.length; i++) {
      const from = beds[i].from, to = beds[i + 1]?.from ?? from + 5, parts = Math.max(1, Math.ceil((to - from) / (2.6 * every)));
      if (to < bottom || from > summit) continue;
      for (let k = 0; k <= parts; k++) rows.push({ y: mix(from + .1, to - .1, k / parts), out: beds[i].out * (1 - .35 * Math.sin(k / parts * Math.PI)) });
    }
  }
  const origin: Point3 = [round(ring[0][0]), round(mix(bottom, summit, .5)), round(ring[0][1])];
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [], height: number[] = [], crown: number[] = [];
  for (const row of rows) for (let i = 0; i < count; i++) {
    const [x, z] = ring[i], wall = i < n, y = row === rows[0] ? low[i] - root - 3 : clamp(row.y + waves[i], low[i] - root, high[i]), up = y - low[i], bed = row.y + waves[i] <= low[i] - root ? 0 : row.out;
    const joint = noise(x * .15 + 3, z * .15) * 1.25 + noise(x * .43, z * .43 + y * .05) * .5 - 1.5 * smooth(.72, 1, 1 - Math.abs(noise(x * .085 + 9, z * .085)));
    const rubble = flare ? smooth(skirt, 0, up / Math.max(1, high[i] - low[i])) : 0;
    let push = (bed + joint) * depth * (1 - .8 * smooth(0, .35, rubble)) - lean * Math.max(0, up) + flare * rubble ** 1.5;
    if (wall && over) push += over * smooth(5.5, 13, up) * (1 - .7 * smooth(16, 30, up));
    if (wall) push = Math.min(push, mix(.5, 9, smooth(4.5, 9, up)));
    // (the last bit under the top is worn round)
    push -= 1.1 * depth * smooth(1.3, 0, high[i] - y) ** 2;
    // (and once it is up there it stays put: the beds above are gone, and would only pull the top away from the face)
    if (row.y + waves[i] >= high[i]) push = crown[i] ??= push;
    vertices.push(round(x + out[i][0] * push - origin[0]), round(y - origin[1]), round(z + out[i][1] * push - origin[2]));
    height.push(y);
    const tone = clamp(.5 + row.out * .22 + noise(x * .2, y * .5 + z * .2) * .12 - .3 * smooth(2.5, 0, up), .08, .85);
    colors.push(round(tone), round(tone), round(tone));
  }
  const quad = (a: number, b: number, c: number, d: number) => { if (way > 0) indices.push(a, c, b, b, c, d); else indices.push(a, b, c, b, d, c); };
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < count; i++) {
    const j = (i + 1) % count, a = r * count + i, b = r * count + j, c = a + count, d = b + count;
    if (height[c] - height[a] < 1e-3 && height[d] - height[b] < 1e-3) continue;
    quad(a, b, c, d);
  }
  // The top: a strip from the face to the back, a little higher along its middle.
  const last = (rows.length - 1) * count, across = (i: number) => last + (n + 2 + (n - 1 - i));
  const crest: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (last + i) * 3, b = across(i) * 3;
    crest.push(vertices.length / 3);
    vertices.push(round((vertices[a] + vertices[b]) / 2), round(Math.max(vertices[a + 1], vertices[b + 1]) + .5 + .4 * noise(i * .7, 4)), round((vertices[a + 2] + vertices[b + 2]) / 2));
    colors.push(.62, .62, .62);
  }
  for (let i = 0; i < n - 1; i++) { quad(last + i, last + i + 1, crest[i], crest[i + 1]); quad(crest[i], crest[i + 1], across(i), across(i + 1)); }
  if (way > 0) { indices.push(last + n - 1, crest[n - 1], last + n, last + n, crest[n - 1], last + n + 1, last + n + 1, crest[n - 1], across(n - 1)); indices.push(across(0), crest[0], last + count - 2, last + count - 2, crest[0], last + count - 1, last + count - 1, crest[0], last); }
  else { indices.push(last + n - 1, last + n, crest[n - 1], last + n, last + n + 1, crest[n - 1], last + n + 1, across(n - 1), crest[n - 1]); indices.push(across(0), last + count - 2, crest[0], last + count - 2, last + count - 1, crest[0], last + count - 1, last, crest[0]); }
  return { t: 'mesh', p: origin, vertices, indices, colors, normals: facings(vertices, indices), tex: 'desert-sandstone', ...(shape.tone ? { color: shape.tone } : {}), solid: false, grp: 6, nm: shape.name };
}

/** The same beds close to: the great ones are split by seams a hand high into courses as tall as a man, and each course
 * has a colour of its own. */
interface Course { from: number; to: number; out: number; kind: 'hard' | 'soft' | 'seam'; colour: number; bed: number }
const GREAT: readonly Course[] = BEDS.map((bed, i) => ({ from: bed.from, to: BEDS[i + 1]?.from ?? bed.from + 5, out: bed.out, kind: i % 2 ? 'soft' : 'hard', colour: .5 + .5 * noise(i * 1.7, 5), bed: i }));
const COURSES: readonly Course[] = (() => {
  const roll = dice(4417), courses: Course[] = [];
  for (const great of GREAT) for (let y = great.from; y < great.to;) {
    if (great.kind === 'soft') { courses.push(great); break; }
    const tall = 1.15 + roll() * 1.5, seam = .1 + roll() * .16, last = great.to - y - tall < 1.1, end = last ? great.to : y + tall;
    courses.push({ ...great, from: y, to: last ? end : end - seam, out: great.out + (roll() - .5) * .34, colour: clamp(great.colour + (roll() - .5) * .6) });
    if (!last) courses.push({ ...great, from: end - seam, to: end, out: great.out - .26 - roll() * .22, kind: 'seam' });
    y = end;
  }
  return courses;
})();

/** The rows of points the courses between two heights are cut into: one on either side of every ledge, more where a
 * course is thick, and one along every seam. Above `fine` only the great beds are cut: nobody comes near that part. */
interface Row { y: number; part: number; c: Course }
function rowsOf(bottom: number, summit: number, fine = Infinity): Row[] {
  const great = GREAT.find(c => c.from > fine)?.from ?? Infinity;
  return [...COURSES.filter(c => c.from < great), ...GREAT.filter(c => c.from >= great)].filter(c => c.to > bottom && c.from < summit).flatMap(c => {
    // (a seam is one line of points: a groove, with no upright face of its own that would only be a hair wide)
    if (c.kind === 'seam') return [{ y: (c.from + c.to) / 2, part: .5, c }];
    const e = Math.min(.1, (c.to - c.from) * .22), parts = Math.max(1, Math.ceil((c.to - c.from) / 3.4));
    return Array.from({ length: parts + 1 }, (_, k) => ({ y: mix(c.from + e, c.to - e, k / parts), part: k / parts, c }));
  });
}

const HUES = ['#b9582f', '#cb6a3b', '#d9824d', '#cf6f3d', '#e09a60', '#bd5c34'].map(c => tint(c)), DARK = tint('#6d3524'), DUSTY = tint('#d99a68');
const hue = (t: number): Tint => { const at = clamp(t) * (HUES.length - 1), i = Math.min(HUES.length - 2, Math.floor(at)); return blend(HUES[i], HUES[i + 1], at - i); };
/** Each course has its own colour, lighter along its upper edge, and under it is a dark line. Dust lies against the foot
 * of the rock, `up` metres off the ground, and where water has come down over the top, `down` metres above, there are
 * long dark streaks. */
function coat({ part, c }: Row, up: number, down: number, run: number, y: number): Tint {
  const streak = .34 * smooth(.12, .6, noise(run * .31, 3)) * smooth(13, 1.5, down), light = (c.kind === 'hard' ? mix(.9, 1.1, part) : .84) * (.96 + .12 * noise(run * .17, y * .21)) * (1 - streak);
  return shade(blend(blend(hue(c.colour), DARK, c.kind === 'hard' ? 0 : c.kind === 'seam' ? .62 : .5), DUSTY, .5 * smooth(1.5, .1, up)), light);
}

/** A mesh of rock in the making. */
class Heap {
  readonly vertices: number[] = [];
  private readonly colors: number[] = [];
  private readonly uvs: number[] = [];
  private readonly indices: number[] = [];
  /** Faces that belong to the next mesh along. They only say how the light falls on the points this one shares with it. */
  private readonly beyond: number[] = [];
  readonly origin: Point3;
  constructor(origin: Point3, readonly grain: Grain) { this.origin = origin.map(round) as Point3; }
  /** A point at a place, and where on the painted stone it lies, in metres. */
  put(x: number, y: number, z: number, u: number, v: number, c: Tint): number {
    this.vertices.push(round(x - this.origin[0]), round(y - this.origin[1]), round(z - this.origin[2])); this.colors.push(...under(this.grain, c).map(round)); this.uvs.push(round(u / this.grain.size), round(v / this.grain.size));
    return this.vertices.length / 3 - 1;
  }
  /** The same point once more, for a face that lies another way: with a light of its own, and where it is given, another
   * place on the painted stone. */
  again(i: number, u?: number, v?: number): number {
    this.vertices.push(...this.vertices.slice(i * 3, i * 3 + 3)); this.colors.push(...this.colors.slice(i * 3, i * 3 + 3));
    if (u === undefined || v === undefined) this.uvs.push(...this.uvs.slice(i * 2, i * 2 + 2)); else this.uvs.push(round(u / this.grain.size), round(v / this.grain.size));
    return this.vertices.length / 3 - 1;
  }
  at(i: number): Point3 { return [0, 1, 2].map(k => this.vertices[i * 3 + k] + this.origin[k]) as Point3; }
  /** Two points and the two above them make two faces. Which way round they go comes from how the lines stand to each
   * other, never from the face itself: a ledge lies level, and has no side that is plainly the outer one. */
  four(a: number, b: number, c: number, d: number, turned: boolean, own = true): void {
    const to = own ? this.indices : this.beyond;
    for (const [i, j, k] of [[a, b, c], [b, d, c]]) {
      const [p, q, r] = [i, j, k].map(n => this.at(n)), u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], w = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
      if (Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) > 1e-6) to.push(...(turned ? [i, k, j] : [i, j, k]));
    }
  }
  /** Null when it is more than one mesh holds. Points no face uses are left out: most of a cliff's back is under the hill. */
  done(name: string, sun: Point3): CustomComponent | null {
    const normals = facings(this.vertices, [...this.indices, ...this.beyond], sun), used = [...new Set(this.indices)], place = new Map(used.map((i, k) => [i, k])), keep = (of: readonly number[], each: number) => used.flatMap(i => of.slice(i * each, i * each + each));
    if (used.length > 4090 || this.indices.length / 3 > 4090) return null;
    return { t: 'mesh', p: this.origin, vertices: keep(this.vertices, 3), normals: keep(normals, 3), colors: keep(this.colors, 3), uvs: keep(this.uvs, 2), indices: this.indices.map(i => place.get(i)!), tex: this.grain.tex, solid: false, grp: 6, nm: name };
  }
}

export interface CliffShape {
  /** The face and the back of it, line by line: how far along it each is, which upright block of it that belongs to,
   * and how high it stands there. */
  face: readonly Place[];
  back: readonly Place[];
  along: readonly number[];
  block: readonly number[];
  tops: readonly number[];
  foot(x: number, z: number): number;
  /** Up to this height every course is cut. */
  close: number;
  sun: Point3;
  grain: Grain;
  lean?: number;
  /** Metres its upper beds hang out over the foot of the face. */
  over?: number;
  seed?: number;
  /** A little lighter or darker than its neighbour. */
  tone?: number;
  name: string;
}
/** One upright line of points on a cliff: where it stands, which way is out, where the ground and its top are. `run` is
 * how far round the rock it is, for the paint, and `at` how far along the wall. The back and the corners it shares with
 * the ends have only the great beds. */
interface Line { x: number; z: number; out: Place; low: number; high: number; wave: number; run: number; at: number; block: number; front: boolean; plain: boolean; edge: boolean; over: number }

/** Rock right beside the road: a cliff cut into courses and upright blocks, as long as it needs to be. It comes in pieces
 * that share a line of points where one ends and the next begins, so there is no gap and no step between them. */
export function cliff(shape: CliffShape): CustomComponent[] {
  const { face, back, along, block, tops, foot, close, sun, grain, lean = .05, over = 0, seed = 0, tone = 1, name } = shape, n = face.length, root = 1.2;
  /** At right angles to a line of places there, and away from the rock. */
  const outward = (places: readonly Place[], behind: readonly Place[], i: number): Place => {
    const a = places[Math.max(0, i - 1)], b = places[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, side = dz * (places[i][0] - behind[i][0]) - dx * (places[i][1] - behind[i][1]) < 0 ? -1 : 1;
    return [dz / l * side, -dx / l * side];
  };
  const line = ([x, z]: Place, out: Place, i: number, run: number, front = false, plain = false): Line => ({ x, z, out, low: foot(x, z), high: tops[i], wave: dip(x, z), run, at: along[i], block: block[i], front, plain,
    edge: front && (i > 0 && block[i - 1] !== block[i] || i < n - 1 && block[i + 1] !== block[i]), over: front ? over * smooth(0, 6, Math.min(along[i] - along[0], along[n - 1] - along[i])) : 0 });
  // (the first of its lines stands inside the back, so that nothing shines through where the two skins meet)
  const end = (i: number, inner: number): Line[] => [1.2, 1, .7, .3].map(t => {
    const a = face[i], b = back[i], dx = a[0] - face[inner][0], dz = a[1] - face[inner][1], l = Math.hypot(dx, dz) || 1, wide = Math.hypot(b[0] - a[0], b[1] - a[1]), out: Place = t < 1 ? [dx / l, dz / l] : outward(back, face, i), bulge = t < 1 ? Math.min(1.8, wide * .2) : t > 1 ? -1.6 : 0;
    return line([mix(a[0], b[0], Math.min(1, t)) + dx / l * bulge - (t > 1 ? out[0] * 1.7 : 0), mix(a[1], b[1], Math.min(1, t)) + dz / l * bulge - (t > 1 ? out[1] * 1.7 : 0)], out, i, along[i] + (i ? t : -t) * wide, false, t >= 1);
  });
  // The near end, the face and the far end are one skin. The back is another, cut only into the great beds.
  const front = [...end(0, 1), ...face.map((p, i) => line(p, outward(face, back, i), i, along[i], true)), ...end(n - 1, n - 2).reverse()], rear = back.map((p, i) => line(p, outward(back, face, i), i, along[i], false, true));

  // (a skin goes round the rock one way, so what holds for two lines of its face holds for all of it)
  const turned = ([a, b]: readonly Line[]): boolean => (b.x - a.x) * a.out[1] < (b.z - a.z) * a.out[0], E = 4, way = turned(front.slice(E)), wayBehind = turned(rear);

  /** The piece between two lines of the face. */
  const piece = (from: number, to: number): CustomComponent | null => {
    const heap = new Heap([face[from][0], foot(...face[from]), face[from][1]], grain);
    const skin = (lines: readonly Line[], fine: number, way: boolean, own: (i: number) => boolean): number[] => {
      const rows = rowsOf(Math.min(...lines.map(q => q.low - q.wave)) - root - .3, Math.max(...lines.map(q => q.high - q.wave)) + .1, fine), grid: number[] = [], heights: number[] = [], outs: number[] = [], crown: number[] = [], wide = lines.length;
      // (the light must not run on from a face in the sun to the underside of its ledge: the edge of the shadow there would
      // be a line of sparks. So close to the road an underside has points of its own.)
      const under = new Map<number, number>(), apart = (k: number, side: number) => { const key = k * 2 + side; let at = under.get(key); if (at === undefined) under.set(key, at = heap.again(grid[k])); return at; };
      rows.forEach((row, r) => lines.forEach((q, i) => {
        const level = row.y + q.wave, y = r ? clamp(level, q.low - root, q.high) : q.low - root - 3, up = y - q.low, { bed } = row.c, ledge = q.plain ? GREAT[bed].out : row.c.out;
        const joint = (q.front ? .62 * noise(q.block * 3.71 + seed, Math.floor(bed / 4) * 1.9) : .3 * noise(q.at * .4, bed)) + .8 * noise(q.x * .09 + 3, q.z * .09) + .3 * noise(q.x * .5, q.z * .5 + bed * 2.3);
        // (round its ends the ledges are shorter: a long one there is a blade against the sky)
        let push = ((level > q.low - root ? ledge : 0) + joint) * (q.front ? 1 : .5) - lean * Math.max(0, up) + q.over * smooth(5.5, 13, up) * (1 - .7 * smooth(16, 30, up));
        if (q.front) push = Math.min(push, mix(.5, 9, smooth(4.5, 9, up)));
        push -= .9 * smooth(1.1, 0, q.high - y) ** 2;
        // (once it is up there it stays put: the courses above are gone)
        if (level >= q.high) push = crown[i] ??= push;
        grid.push(heap.put(q.x + q.out[0] * push, y, q.z + q.out[1] * push, q.run, y - row.c.out, shade(coat(row, up, q.high - y, q.run + seed, y), tone * (1 - .24 * smooth(-.3, -.9, joint)) * (q.edge ? .87 : 1))));
        heights.push(y); outs.push(push);
        const k = r * wide + i, d = k - wide;
        if (!r || !i || heights[k] - heights[d] <= 1e-3 && heights[k - 1] - heights[d - 1] <= 1e-3) return;
        if (close > 0 && up < 15 && Math.max(outs[k] - outs[d], outs[k - 1] - outs[d - 1]) > .1) heap.four(apart(d - 1, 0), apart(d, 0), apart(k - 1, 1), apart(k, 1), way, own(i));
        else heap.four(grid[d - 1], grid[d], grid[k - 1], grid[k], way, own(i));
      }));
      return grid.slice(-wide);
    };
    const a = from ? from + E - 1 : 0, z = to < n - 1 ? to + E + 1 : n + E * 2 - 1, b = Math.max(0, from - 1), mine = (i: number) => b + i > from && b + i <= to;
    const head = skin(front.slice(a, z + 1), close, way, i => a + i > (from ? from + E : 0) && a + i <= (to < n - 1 ? to + E : z)), tail = skin(rear.slice(b, Math.min(n, to + 2)), -Infinity, wayBehind, mine), edge = (i: number) => head[b + i + E - a];
    // The top, from the face to the back, a little higher along its middle.
    const crest = tail.map((t, i) => { const p = heap.at(edge(i)), q = heap.at(t); return heap.put((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + .3 + .3 * noise((b + i) * .7, 4), (p[2] + q[2]) / 2, along[b + i], tops[b + i] + Math.hypot(p[0] - q[0], p[2] - q[2]) / 2, shade(DUSTY, .9 * tone)); });
    const through = (i: number) => Math.hypot(face[i][0] - back[i][0], face[i][1] - back[i][1]);
    for (let i = 1; i < tail.length; i++) {
      let six = [edge(i - 1), edge(i), crest[i - 1], crest[i], tail[i - 1], tail[i]];
      // (where a block is higher than the next its side shows: upright rock, painted as such)
      if (Math.abs(tops[b + i] - tops[b + i - 1]) > .4) six = six.map((k, j) => heap.again(k, along[b + i] + (j >> 1) * through(b + i) / 2, heap.at(k)[1]));
      heap.four(six[0], six[1], six[2], six[3], way, mine(i)); heap.four(six[2], six[3], six[4], six[5], way, mine(i));
    }
    // (and out over its two ends)
    const cap = (i: number, k: number) => heap.again(crest[k], along[i] + (i ? .5 : -.5) * through(i), tops[i] + 2);
    if (!from) for (let k = 0, top = cap(0, 0); k < E; k++) heap.four(head[k], head[k + 1], top, top, way);
    if (to === n - 1) for (let k = n + E - 1, top = cap(n - 1, crest.length - 1); k < n + E * 2 - 1; k++) heap.four(head[k - a], head[k + 1 - a], top, top, way);
    return heap.done(name, sun);
  };
  const made: CustomComponent[] = [];
  for (let from = 0, to; from < n - 1; from = to) {
    let part = piece(from, to = n - 1 - from < 30 ? n - 1 : from + 26);
    while (!part) part = piece(from, --to);
    if (part.indices!.length) made.push(part);
  }
  return made;
}

export interface ArchShape {
  /** The middle of it on the road, and the way the road runs there. */
  at: Point3;
  ahead: Place;
  /** At a height above the road: from where to where the way through it is open, and from where to where it stands, in
   * metres right of the middle. Where it is closed both sides of the way are the same. */
  open(up: number): readonly [number, number];
  stands(up: number): readonly [number, number];
  /** How far it is through there, along the road. */
  thick(up: number): number;
  tall: number;
  sun: Point3;
  grain: Grain;
  name: string;
}
/** A rock arch right across the road, cut out of the same courses: each is a slice of its two feet, or of the bridge
 * between them. */
export function arch({ at, ahead, open, stands, thick, tall, sun, grain, name }: ArchShape): CustomComponent {
  const heap = new Heap(at, grain), wave = dip(at[0], at[2]), rows = rowsOf(at[1] - 9 - wave, at[1] + tall - wave).filter(r => r.y + wave < at[1] + tall), F = 6, S = 3, count = 2 * (F + S);
  // Once round a foot: along the face he comes to, from the way through to the outside, round that, back along the far
  // face, and through the way.
  const ring = Array.from({ length: count }, (_, k): [number, number, number, number] => {
    if (k <= F) return [k / F, -1, k === 0 ? -.7 : k === F ? .7 : 0, -1];
    if (k < F + S) return [1, (k - F) / S * 2 - 1, 1, 0];
    if (k <= 2 * F + S) return [1 - (k - F - S) / F, 1, k === F + S ? .7 : k === 2 * F + S ? -.7 : 0, 1];
    return [0, 1 - (k - 2 * F - S) / S * 2, -1, 0];
  });
  let before: number[][] = [], shut = false;
  rows.forEach((row, r) => {
    const y = row.y + wave, up = y - at[1], level = mix(row.y, (row.c.from + row.c.to) / 2, .65) + wave - at[1], way = open(level), body = stands(level), deep = thick(level) / 2, closed = way[1] - way[0] < .01;
    const feet = ([-1, 1] as const).map((side, f) => ring.map(([t, v, su, sv], k) => {
      const inner = way[f], outer = body[f], u = mix(inner, outer, t), x = at[0] - ahead[1] * u + ahead[0] * v * deep, z = at[2] + ahead[0] * u + ahead[1] * v * deep;
      const push = row.c.out * .8 + .55 * noise(x * .16 + 3, z * .16 + row.c.bed) + .3 * noise(u * .6 + side, row.c.bed * 1.7 + v), across = closed && !t ? 0 : su * push * side, out = sv * push;
      return heap.put(x - ahead[1] * across + ahead[0] * out, y, z + ahead[0] * across + ahead[1] * out, k <= F || k >= F + S && k <= 2 * F + S ? u : u + v * deep, y - row.c.out * .8, coat(row, up + 6 * smooth(-1, -4, up), tall - up, u + v * 9, y));
    }));
    if (closed) for (const k of [0, 2 * F + S]) feet[1][k] = feet[0][k];
    if (r) for (const f of [0, 1]) for (let k = 0; k < count; k++) {
      // (above the way through the two halves are one: nothing between them)
      if (!shut || !closed || k < 2 * F + S) heap.four(before[f][k], before[f][(k + 1) % count], feet[f][k], feet[f][(k + 1) % count], f === 0);
    }
    before = feet; shut = closed;
  });
  before.forEach((foot, f) => { for (let k = 0; k < F; k++) heap.four(foot[k], foot[k + 1], foot[2 * F + S - k], foot[2 * F + S - k - 1], f === 0); });
  return heap.done(name, sun)!;
}

/** Which way each point of a mesh faces: the mean of the faces round it, the big ones saying most. With a sun given, a
 * point on a face the sun does not reach takes no light from it either: where a bend in the rock is only a few faces
 * long, the light would run on over the edge and the shadow would lie across it in stripes. */
export function facings(vertices: readonly number[], indices: readonly number[], sun?: Point3): number[] {
  const n = new Float64Array(vertices.length), large = sun && new Float64Array(vertices.length / 3), least = sun && new Float64Array(vertices.length / 3).fill(1);
  for (const pass of sun ? [0, 1] : [0]) for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
    const ux = vertices[b] - vertices[a], uy = vertices[b + 1] - vertices[a + 1], uz = vertices[b + 2] - vertices[a + 2], vx = vertices[c] - vertices[a], vy = vertices[c + 1] - vertices[a + 1], vz = vertices[c + 2] - vertices[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, size = Math.hypot(x, y, z);
    for (const k of [a, b, c]) {
      if (!pass) { n[k] += x; n[k + 1] += y; n[k + 2] += z; if (large) large[k / 3] = Math.max(large[k / 3], size); }
      else if (size > large![k / 3] * .4) least![k / 3] = Math.min(least![k / 3], (x * sun![0] + y * sun![1] + z * sun![2]) / size);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < n.length; i += 3) {
    let l = Math.hypot(n[i], n[i + 1], n[i + 2]);
    if (!l) { out.push(0, 1, 0); continue; }
    let [x, y, z] = [n[i] / l, n[i + 1] / l, n[i + 2] / l];
    if (sun && least![i / 3] < .16) {
      const over = x * sun[0] + y * sun[1] + z * sun[2] - Math.max(-.3, least![i / 3] - .1);
      if (over > 0) { x -= sun[0] * over; y -= sun[1] * over; z -= sun[2] * over; l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; }
    }
    out.push(round(x), round(y), round(z));
  }
  return out;
}

/** What stops a body at the foot of a rock: an upright sheet along a line of places. It is not drawn. */
export function guard(line: readonly Place[], foot: (x: number, z: number) => number, name: string, tall = 7): CustomComponent {
  const vertices: number[] = [], indices: number[] = [], [x0, z0] = line[0], y0 = foot(x0, z0);
  line.forEach(([x, z], i) => {
    const y = foot(x, z);
    vertices.push(round(x - x0), round(y - y0 - 1.5), round(z - z0), round(x - x0), round(y - y0 + tall), round(z - z0));
    if (i) { const k = i * 2; indices.push(k - 2, k, k - 1, k - 1, k, k + 1, k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  return { t: 'mesh', p: [round(x0), round(y0), round(z0)], vertices, indices, tex: 'solid', solidSides: true, invisible: true, edgeGrinding: false, grp: 7, nm: name };
}

export interface Block { at: Point3; size: number; turn: number; flat: number }
/** Broken pieces of the same rock lying where they fell: squared blocks with crisp edges, many to a mesh. */
export function rubble(blocks: readonly Block[], grain: Grain, name: string): CustomComponent {
  const origin = blocks[0].at.map(round) as Point3, vertices: number[] = [], normals: number[] = [], colors: number[] = [], uvs: number[] = [], indices: number[] = [];
  const cuts = [-1, 0, 1];
  blocks.forEach(({ at, size, turn, flat }, k) => {
    const roll = dice(Math.round(at[0] * 97 + at[2] * 31) + k), c = Math.cos(turn), s = Math.sin(turn), tipX = (roll() - .5) * .5, tipZ = (roll() - .5) * .5;
    const long = .8 + roll() * .5, deep = .65 + roll() * .4, own = shade(hue(roll()), .86 + roll() * .22), lie = [roll(), roll()];
    // The corners are knocked about, and each edge is broken a little inward.
    const nick = Array.from({ length: 27 }, () => [(roll() - .5) * .3, (roll() - .5) * .26, (roll() - .5) * .3]);
    for (let face = 0; face < 6; face++) {
      const axis = face >> 1, sign = face & 1 ? 1 : -1, base = vertices.length / 3, points: number[] = [], faces: number[] = [];
      for (const b of cuts) for (const a of cuts) {
        const p = [0, 0, 0]; p[axis] = sign; p[(axis + 1) % 3] = a; p[(axis + 2) % 3] = b;
        const j = nick[(p[0] + 1) * 9 + (p[1] + 1) * 3 + p[2] + 1], worn = 1 - .1 * (Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2]) - 1);
        const x = (p[0] * worn + j[0]) * long * size * .5, y = (p[1] * worn + j[1]) * flat * size * .5, z = (p[2] * worn + j[2]) * deep * size * .5;
        const up = y + x * tipX + z * tipZ + flat * size * .28;
        points.push(round(at[0] - origin[0] + x * c - z * s), round(at[1] - origin[1] + up), round(at[2] - origin[2] + x * s + z * c));
        colors.push(...under(grain, shade(own, 1 + .12 * p[1])).map(round)); uvs.push(round(lie[0] + face * .37 + a * size * .5 / grain.size), round(lie[1] + b * size * .5 / grain.size));
      }
      for (const j of [0, 1]) for (const i of [0, 1]) { const q = j * 3 + i; faces.push(...(sign > 0 ? [q, q + 1, q + 3, q + 1, q + 4, q + 3] : [q, q + 3, q + 1, q + 1, q + 3, q + 4])); }
      vertices.push(...points); normals.push(...facings(points, faces)); indices.push(...faces.map(i => i + base));
    }
  });
  return { t: 'mesh', p: origin, vertices, normals, colors, uvs, indices, tex: grain.tex, solid: false, grp: 6, nm: name };
}
