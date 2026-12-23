import { clamp as within, inside, lerp, nearest, smooth, type Curve, type Point } from './curves';
import type { Zone } from './plan';
import { surface, type Surface } from './surfaces';
import { net } from './wave';

// PARK KIT: A VOLCANO. A mountain of cut rock with ribs and gullies round a crater, that keeps clear of whatever is ridden
// on it: it is laid UNDER those lines, and stands up beside them as the sides of a canyon.

const clamp = (v: number): number => within(v, 0, 1);
const seeded = (seed: number): (() => number) => { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

export interface Clearing {
  /** What is ridden there: a closed line round it, with its heights. */
  line: Curve;
  /** How far under it the rock stays, how steeply the rock climbs away from it (rise over run), and how wide it stays level first. */
  under?: number; slope?: number; ledge?: number;
}
export interface VolcanoOptions {
  at: readonly [number, number];
  /** How far its foot reaches (metres, by bearing in degrees), the height of its foot and of its rim. */
  foot: number | ((bearing: number) => number); base: number; rim: number;
  /** The crater's radius and depth. */
  crater?: number; depth?: number;
  /** How hollow its flanks are (1 straight, 1.6 drawn up to the top). */
  hollow?: number;
  ribs?: number; rough?: number; seed?: number;
  clear?: readonly Clearing[];
  /** Streams of lava from the rim: the bearing they start at, how wide they are, how far down they run (0 to 1). */
  streams?: readonly { bearing: number; width?: number; down?: number; bend?: number }[];
  paint?: { rock?: string; high?: string; crater?: string; lava?: string; hot?: string };
  /** Corners round it, and rows from its foot to its rim. */
  sides?: number; rows?: number;
}
export interface Volcano { /** The height of its rock at a place (its foot's height outside it). */ height(x: number, z: number): number; crater: Point }

export function volcano(z: Zone, name: string, o: VolcanoOptions): Volcano {
  const { at: [cx, cz], base, rim, crater = 11, depth = 6, hollow = 1.35, ribs = 11, rough = 1, seed = 4, clear = [], streams = [], sides = 84, rows = 15 } = o, { rock = 'cinder', high = 'cinder-red', crater: throat = 'cinder-dark', lava = 'lava-glow', hot = 'lava-hot' } = o.paint ?? {};
  const rand = seeded(seed), tall = rim - base, known = new Map<number, number>();
  // (its foot may be long to find: once for each bearing)
  const reach = (b: number): number => {
    if (typeof o.foot === 'number') return o.foot;
    const k = Math.round((b % 360 + 360) % 360 * 1e4); let r = known.get(k);
    if (r === undefined) known.set(k, r = o.foot(k / 1e4));
    return r;
  };
  const turn = Array.from({ length: 6 }, () => rand() * Math.PI * 2), cut = clear.map(c => ({ under: .35, slope: 1.5, ledge: 1.2, ...c, reachable: Math.max(...c.line.points.map(p => Math.hypot(p[0] - c.line.points[0][0], p[2] - c.line.points[0][2]))) }));
  const wild = (a: number, t: number): number => { // ribs that wander and split on their way down, -1 to 1
    const u = a + .22 * Math.sin(t * 5 + turn[0]) + .12 * Math.sin(3 * a + turn[1]), r = 1 - Math.abs(Math.sin(u * ribs / 2 + turn[2])) * 2, s = 1 - Math.abs(Math.sin(u * ribs + turn[3] + t * 2)) * 2;
    return r * .72 + s * .28 * (1 - t);
  };
  const height = (x: number, zz: number): number => {
    const dx = x - cx, dz = zz - cz, r = Math.hypot(dx, dz), a = Math.atan2(dx, -dz), far = reach((a * 180 / Math.PI + 360) % 360), t = clamp((far - r) / Math.max(1, far - crater));
    let h = base + tall * t ** hollow + rough * wild(a, t) * tall * .12 * Math.sin(Math.PI * clamp(t * .92 + .04)) + rough * .9 * Math.sin(3 * a + turn[4]) * t ** 4;
    if (r < crater) h = Math.min(h, rim) - depth * smooth((crater - r) / (crater * .6));
    for (const c of cut) {
      const p0 = c.line.points[0]; if (Math.hypot(x - p0[0], zz - p0[2]) > c.reachable + tall / c.slope + 8) continue;
      const k = nearest(c.line, x, zz), n = c.line.points.length; let best = Infinity, y = c.line.points[k][1];
      for (const i of [(k + n - 1) % n, k]) { const p = c.line.points[i], q = c.line.points[(i + 1) % n], ux = q[0] - p[0], uz = q[2] - p[2], w = clamp(((x - p[0]) * ux + (zz - p[2]) * uz) / (ux * ux + uz * uz || 1)), d = Math.hypot(p[0] + ux * w - x, p[2] + uz * w - zz); if (d < best) { best = d; y = lerp(p[1], q[1], w); } }
      const d = inside(c.line, x, zz) ? 0 : best; h = Math.min(h, y - c.under + Math.max(0, d - c.ledge) * c.slope);
    }
    return Math.max(base - .6, h);
  };
  // corners on rings that lie closer where it is steep; every second ring is turned by half a side, as cut rock is
  const ring = (r: number): { t: number } => ({ t: r / rows }), corner = (t: number, k: number, turned: boolean): Point => { const a = (k + (turned ? .5 : 0)) / sides * Math.PI * 2, far = reach(a * 180 / Math.PI), r = lerp(far + .5, crater, t), x = cx + Math.sin(a) * r, zz = cz - Math.cos(a) * r; return [x, t === 0 ? base - .6 : height(x, zz), zz]; };
  const lower = surface(), upper = surface(), put = (s: Surface, a: Point, b: Point, c: Point): void => { const first = s.positions.length / 3; for (const p of [a, b, c]) { s.positions.push(...p); s.normals.push(0, 1, 0); s.uvs.push(p[0], p[2]); } s.indices.push(first, first + 1, first + 2); };
  for (let r = 0; r < rows; r++) { const a = ring(r).t ** .86, b = ring(r + 1).t ** .86, s = r >= rows - 4 ? upper : lower;
    for (let k = 0; k < sides; k++) { const p = corner(a, k, r % 2 === 1), q = corner(a, k + 1, r % 2 === 1), u = corner(b, k, r % 2 === 0), v = corner(b, k + 1, r % 2 === 0);
      if (r % 2 === 0) { put(s, p, u, q); put(s, q, u, v); } else { put(s, p, u, v); put(s, p, v, q); } } }
  z.put(name, rock, weld(lower), { rock: true }); z.put(name, high, weld(upper), { rock: true });
  // the throat, and the lake of lava in it
  const pit = surface(), R = 4, floor = rim - depth;
  for (let r = 0; r < R; r++) for (let k = 0; k < sides; k += 2) { const p = (q: number, i: number): Point => { const t = q / R, a = i / sides * Math.PI * 2, d = crater * (1 - .55 * t), x = cx + Math.sin(a) * d, zz = cz - Math.cos(a) * d, top = height(cx + Math.sin(a) * crater * 1.0001, cz - Math.cos(a) * crater * 1.0001); return [x, q === 0 ? top : lerp(top, floor, t ** .7), zz]; }; const a = p(r, k), b = p(r, k + 2), c = p(r + 1, k), d = p(r + 1, k + 2), m = p(r, k + 1); if (r === 0) { put(pit, a, c, m); put(pit, m, c, d); put(pit, m, d, b); } else { put(pit, a, c, b); put(pit, b, c, d); } }
  z.put(`${name} throat`, throat, weld(pit), { rock: true });
  z.turned(`${name} lake`, lava, [cx, cz], [[crater * .62, 0], [0, .02]], { y: floor + depth * .14, sides: 20, solid: false });
  // streams: ribbons laid over the rock, down from the rim, with a lip of their own
  for (const [i, s] of streams.entries()) {
    const { bearing, width = 3, down = .75, bend = 14 } = s, N = 22, L: Point[] = [], M: Point[] = [], E: Point[] = [];
    for (let k = 0; k <= N; k++) {
      const t = 1 - down * k / N, a = (bearing + bend * Math.sin(k / N * 4.4 + i) * (k / N)) * Math.PI / 180, far = reach((a * 180 / Math.PI + 360) % 360), r = lerp(far + .5, crater, t) - (k === 0 ? 1.5 : 0), half = width / 2 * (k === N ? .25 : .75 + .35 * Math.sin(k * 1.9 + i)), px = Math.cos(a), pz = Math.sin(a), at = (u: number, lift: number): Point => { const x = cx + Math.sin(a) * r + px * u, zz = cz - Math.cos(a) * r + pz * u, e = 1.3; // (the rock's faces are flat between their corners, so it is measured a little way round)
        return [x, Math.max(height(x, zz), height(x + px * e, zz + pz * e) - .5, height(x - px * e, zz - pz * e) - .5) + lift, zz]; };
      L.push(at(-half, 0)); M.push(at(0, 1)); E.push(at(half, 0));
    }
    const columns = L.map((p, k) => [p, M[k], E[k]]), n = net(columns, 1, (c, r) => [c, r]), up = n.normals[4] ?? 1;
    z.put(`${name} stream`, lava, up >= 0 ? n : net(columns, -1, (c, r) => [c, r]), { solid: false });
    // its hot core, narrower and a hair higher
    const core = columns.map(([l, m, e]) => [l, e].map(p => [lerp(m[0], p[0], .42), lerp(m[1], p[1], .42) + .12, lerp(m[2], p[2], .42)] as Point));
    z.put(`${name} stream core`, hot, net(core, up >= 0 ? 1 : -1, (c, r) => [c, r]), { solid: false, shadow: false });
  }
  return { height, crater: [cx, floor, cz] };
}
/** Corners that lie together made one (the look cuts the faces apart again). */
function weld(s: Surface): Surface {
  const ids = new Map<string, number>(), out = surface(), map: number[] = [];
  for (let i = 0; i < s.positions.length; i += 3) { const p = s.positions.slice(i, i + 3), key = p.map(v => Math.round(v * 100)).join(); let id = ids.get(key); if (id === undefined) { ids.set(key, id = ids.size); out.positions.push(...p); out.normals.push(0, 1, 0); out.uvs.push(p[0], p[2]); } map.push(id); }
  for (let i = 0; i < s.indices.length; i += 3) { const [a, b, c] = [map[s.indices[i]], map[s.indices[i + 1]], map[s.indices[i + 2]]]; if (a !== b && b !== c && a !== c) out.indices.push(a, b, c); }
  return out;
}

/** Smoke that stands over a crater and leans with the wind: puffs that swell as they rise. */
export function plume(z: Zone, name: string, at: Point, o: { tall?: number; lean?: readonly [number, number]; size?: number; puffs?: number; seed?: number; paint?: string } = {}): void {
  const { tall = 26, lean = [10, -4], size = 3.2, puffs = 13, seed = 2, paint = 'smoke' } = o, rand = seeded(seed);
  for (let i = 0; i < puffs; i++) {
    const t = i / (puffs - 1), r = size * (.55 + 1.5 * t ** .8) * (.8 + .4 * rand()) * (i === puffs - 1 ? .7 : 1), w = size * (.4 + 1.1 * t), a = rand() * 6.28, u = rand() * w, x = at[0] + lean[0] * t ** 1.4 + Math.cos(a) * u, zz = at[2] + lean[1] * t ** 1.4 + Math.sin(a) * u, y = at[1] + tall * t;
    const ring = 7; z.turned(name, paint, [x, zz], Array.from({ length: ring + 1 }, (_, k) => { const q = (k / ring - .5) * Math.PI; return [Math.max(.001, Math.cos(q) * r), Math.sin(q) * r * .86] as const; }), { y, sides: 14, crease: 60, solid: false, shadow: false });
  }
}
