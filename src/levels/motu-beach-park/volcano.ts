import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import { fill } from '../../parkKit/fill';
import type { Zone } from '../../parkKit/plan';
import { faced, lattice, surface, type Surface } from '../../parkKit/surfaces';
import { RIVER, SEA, Y, table, type XZ } from './lines';
import type { Site } from './site';

// THE MOUNTAIN: one great cone of cut rock whose crater is broken open to the north. That opening is the rim he starts on (fire.ts),
// and the ring that is ridden round the lake of lava (rim.ts) lies in it. Its summit stands in the south-east and its rim is low in the
// south-west, so that the low sun comes over it onto the start. All that is ridden on it was cut into it: the rock stays under every line
// the site keeps clear, and stands up beside it.

/** The middle of the fire. */
export const FIRE: XZ = [-13, 91];
const RAD = Math.PI / 180, BASE = -5.4;
/** By bearing from the fire (0 north, 90 east): how far the foot runs out. */
const FOOT = table([[0, 50], [30, 62], [60, 74], [90, 80], [115, 82], [140, 78], [170, 74], [200, 75], [225, 82], [250, 88], [262, 89], [298, 89], [318, 76], [340, 58], [360, 50]]);
/** The crater's rim as it stands against the sky, from its western end round by the south to its eastern: a broken crown, low where the
 * afternoon's sun comes over it, its summit in the south-east. */
const CROWN: readonly (readonly [x: number, z: number, y: number])[] = [[-36, 91.4, 25.6], [-40.4, 96, 33], [-44, 102.6, 41], [-39.6, 107.4, 36.4], [-35.4, 111.4, 38], [-29.6, 114.4, 37.4], [-24.4, 116.6, 38.8], [-18.4, 117.6, 35.6], [-13, 118, 32.6], [-7.6, 117.6, 34.8], [-2, 116.8, 36.8], [3.6, 116.8, 37.4], [8.4, 116.8, 43.6], [12.6, 115, 51.5], [16.8, 111, 40.6], [21.4, 107.6, 32.6], [27.4, 105, 28], [33.6, 103.4, 25]];
/** Its highest point, where the fire comes through. */
const PEAK = [12.6, 115, 51.5] as const;
/** The little brother on the west flank: its middle, its height, the radius of its mouth. */
const VENT = { at: [-60, 113] as XZ, top: 27.4, mouth: 3.2 };
/** What of the rim lies in the sun all afternoon. */
const SUNLIT: Curve = { closed: true, points: [[-27, 0, 82.6], [6, 0, 82.6], [6, 0, 73], [-27, 0, 73]] };
const WAY = .4878, CLIMB = .4953; // (the sun's way over the plan and up, for each metre south: daylight.ts)

export interface Rock { /** The height of its face at a place, or null where there is none. */ at(x: number, z: number): number | null }

export function mountain(site: Site): void {
  const { plan } = site, z = plan.zone('Volcano');
  site.keep({ closed: true, points: ([[-97, 10], [-94.6, 40], [-84, 34], [-76, 24], [-60, 24], [-40, 20], [-2, 40], [1.4, 34], [-22, 0], [-80, 0]] as const).map(([x, q]) => [x, -.6, q] as Point) }, { slope: 1.5, ledge: .5 });
  const rock = pile(z, site);
  // lava over the crater's back wall into the gutter behind the ring, down the west flank past the little brother, and down the south to the sea
  const flow = (wide: number, ...way: [number, number][]): void => run(z, rock, C.spline(way, { step: 2.6 }), wide);
  flow(4, [-13, 119.4], [-12.9, 116.4], [-12.8, 112.9]);
  flow(3.4, [-30.4, 113.6], [-32, 118], [-35, 125], [-39, 133], [-43, 142], [-49, 151], [-54, 160]); flow(2.8, [12.8, 115.6], [14.4, 118], [16, 122], [22, 129], [24, 138], [32, 147]);
  flow(2.2, [-62.6, 112], [-67, 113], [-71, 117], [-76, 119], [-82, 124], [-87, 126.4], [-91.6, 128.6], [-95, 130.4]);
  watcher(z, rock);
  // smoke from the chimney behind the crown, and a little from the little brother
  puffs(plan.zone('Smoke'), [-9, 35, 122], [[1.6, 0, 0], [2.2, 3, -.6], [2.9, 6.8, .4], [3.6, 11.6, -1.2], [4.4, 17.2, -2.4], [5.2, 23.6, -3.6], [5.8, 30.2, -6.8]]);
  puffs(plan.zone('Smoke'), [VENT.at[0], VENT.top - 1.4, VENT.at[1]], [[1.1, 0, 0], [1.6, 2.2, -.4], [2, 5.2, -.6]]);
}

/** THE WATCHER: two eyes cut through the crater's back wall to the fire in it, under brows of burnt rock. The ring's band is its grin. */
function watcher(z: Zone, rock: Rock): void {
  // (where the wall stands at a height)
  const depth = (x: number, y: number): number => { for (let q = 104; q < 126; q += .1) if ((rock.at(x, q) ?? -9) >= y) return q; return 126; };
  for (const k of [-1, 1]) {
    const at = (u: number, v: number, out: number): Point => { const x = FIRE[0] + k * (10.2 + u * 1.25), y = 31.8 + v * 1.2; return [x, y, Math.min(depth(x, y), depth(x - .6, y), depth(x + .6, y)) - out]; };
    const eye = [[-3.3, -1.5], [-1.2, -1.9], [1.1, -1.2], [2.9, .3], [3.7, 2.2], [1.5, 1.5], [-.8, .5], [-2.5, -.4]] as const, lay = (paint: string, size: number, out: number, back: number): void => {
      // (its edge goes back to what lies behind it)
      const s = surface(), n = eye.length, put = ([u, v]: readonly [number, number], o: number): void => { s.positions.push(...at(.1 + (u - .1) * size, -.1 + (v + .1) * size, o)); s.normals.push(0, .3, -1); s.uvs.push(u, v); };
      put([.1, -.1], out); for (const o of [out, back]) for (const spot of eye) put(spot, o);
      for (let i = 1; i <= n; i++) { const j = i % n + 1, [a, b] = k < 0 ? [i, j] : [j, i]; s.indices.push(0, a, b, a, a + n, b + n, a, b + n, b); } z.put('Eye', paint, faced(s), { solid: false, shadow: false });
    };
    lay('lava-glow', 1, .5, -.6); lay('lava-hot', .52, .72, .48);
    const brow = C.curve([[-4.6, -1.3], [-2.6, .4], [-.6, 1.4], [1.7, 2.3], [3.9, 3.1]].map(([u, v]) => at(u, v, .3)));
    z.tube('Brow', 'cinder-red', brow, t => 1.4 * Math.sin(Math.PI * (.12 + .8 * t)) ** .6 + .12, { sides: 5, solid: false });
  }
}
/** Smoke: heaps of round puffs, each [its radius, how high over the first, how far to the west]. */
function puffs(z: Zone, [x, y, q]: Point, list: readonly (readonly [number, number, number])[]): void {
  list.forEach(([r, up, west], i) => { const swing = (i % 2 ? .42 : -.42) * r; z.turned('Smoke', 'smoke', [x + west + swing, q + swing * .4], [-90, -52, -16, 20, 54, 90].map(a => [Math.max(.001, Math.cos(a * RAD) * r), Math.sin(a * RAD) * r * .9] as const), { y: y + up, sides: 9, crease: 80, solid: false, shadow: false }); });
}

/** The highest the rock may stand without taking the start's sun. */
function sun(x: number, z: number): number {
  for (let s = 0; s < 50; s += 1.5) if (C.inside(SUNLIT, x + WAY * s, z - s)) return Y.rim + CLIMB * s - .2;
  return Infinity;
}
const chance = (seed: number): (() => number) => () => { seed = seed + 0x6D2B79F5 >>> 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const bearing = (x: number, q: number): number => (Math.atan2(x - FIRE[0], FIRE[1] - q) / RAD + 360) % 360;
/** Hollows in the rock that had no way out for one on foot: [x, z, how far round, filled up to]. */
const HOLLOWS: readonly (readonly [number, number, number, number])[] = [[-45.4, 66.4, 3, 12.6], [42.5, 100.3, 1, 16.2], [40.1, 95.2, 1, 16.6], [45.2, 98.4, 2.6, 13.4], [-17.2, 113, 2, 26.9]];
function pile(z: Zone, site: Site): Rock {
  const rand = chance(11), turn = Array.from({ length: 6 }, () => rand() * Math.PI * 2);
  // (its foot ends short of the lagoon, wherever a ray from the fire meets the river's lip)
  const dry = (b: number): number => { const x = Math.sin(b * RAD), q = -Math.cos(b * RAD); if (q > .2) return 100; for (let r = 30; r < 100; r++) { const at: XZ = [FIRE[0] + x * r, FIRE[1] + q * r]; if (at[1] < 60 && (C.reach(RIVER, ...at).distance < 2.4 || at[0] > -84 && at[1] < 40)) return r - 1; } return 100; };
  const feet = Array.from({ length: 361 }, (_, b) => Math.min(FOOT(b), dry(b))), foot = (b: number): number => { const k = Math.min(359, Math.floor(b)); return C.lerp(feet[k], feet[k + 1], b - k); };
  const crown = [...CROWN].reverse().map(([x, q, y]) => [bearing(x, q), Math.hypot(x - FIRE[0], q - FIRE[1]), y] as const), far0 = crown[0], far1 = crown[crown.length - 1];
  const wide = table([[0, 26], [far0[0] - 12, 26], ...crown.map(([b, r]) => [b, r] as const), [far1[0] + 12, 26], [360, 26]]), tall = table([[0, 44], [far0[0] - 12, 36], ...crown.map(([b, , y]) => [b, y] as const), [far1[0] + 12, 32], [360, 44]]);
  const cuts = site.clear.map(c => { const p = c.line.points, x = p.map(q => q[0]), q = p.map(q => q[2]); return { c, box: [Math.min(...x), Math.min(...q), Math.max(...x), Math.max(...q)] as const }; });
  // ribs that wander and split on their way down
  const rib = (a: number, t: number): number => { const u = a + .2 * Math.sin(t * 5 + turn[0]) + .1 * Math.sin(3 * a + turn[1]), r = 1 - Math.abs(Math.sin(u * 6.5 + turn[2])) * 2, s = 1 - Math.abs(Math.sin(u * 13 + turn[3] + t * 2)) * 2; return r * .7 + s * .3; };
  const height = (x: number, q: number): number => {
    const r = Math.hypot(x - FIRE[0], q - FIRE[1]), b = bearing(x, q), a = b * RAD, far = foot(b), edge = wide(b), top = tall(b), t = C.clamp((far - r) / (far - edge), 0, 1);
    let h = r < edge ? Math.max(top - (edge - r) * 2.1, Y.rim + 2.2) : BASE + (top - BASE) * t ** 1.25 + rib(a, t) * 4.2 * Math.sin(Math.PI * t ** .8);
    const v = Math.hypot(x - VENT.at[0], q - VENT.at[1]); h = v < VENT.mouth ? VENT.top - 2.2 : Math.max(h, VENT.top - 1.12 * (v - VENT.mouth) + rib(a * 3 + v * .1, .5) * .5);
    if (q > 84) h = Math.min(h, sun(x, q));
    for (const { c, box } of cuts) {
      const { under = .5, slope = 1.7, ledge = 1 } = c, most = 60 / slope; if (x < box[0] - most || x > box[2] + most || q < box[1] - most || q > box[3] + most) continue;
      // (well inside a floor it lies so far under it that no board feels it, and so close that nobody fits between)
      const e = C.reach(c.line, x, q), within = C.inside(c.line, x, q); h = Math.min(h, within && e.distance > 1 ? e.y - Math.max(under, slope === 1.6 ? 1.4 : 1.75) : e.y - under + Math.max(0, (within ? 0 : e.distance) - ledge) * slope);
    }
    return Math.max(BASE - .4, h);
  };
  // corners as evenly as rock breaks, closer where it was cut for riding; none quite where it should be
  const outline: Curve = { closed: true, points: Array.from({ length: 84 }, (_, k) => { const b = k / 84 * 360, r = foot(b); return [FIRE[0] + Math.sin(b * RAD) * r, 0, FIRE[1] - Math.cos(b * RAD) * r] as Point; }) }, ridge: Curve = { closed: false, points: CROWN.map(([x, q]) => [x, 0, q] as Point) };
  const made = fill(outline, [], { spacing: (x, q) => { const r = Math.hypot(x - FIRE[0], q - FIRE[1]); return q < 88 ? 3.3 : r < 34 ? 2.9 : C.lerp(3.2, 6.6, C.ramp(r, 34, 70)); }, finest: 2.9, lines: [ridge] }), spot = (p: Point): string => `${p[0].toFixed(3)},${p[2].toFixed(3)}`, feetAt = new Set(outline.points.map(spot)), foots = made.points.map(p => feetAt.has(spot(p))), points: Point[] = made.points.map((p, i) => {
    if (foots[i]) return [p[0], BASE - .6, p[2]];
    const own = CROWN.some(([x, q]) => Math.hypot(x - p[0], q - p[2]) < .05), j = own ? 0 : 1.1, x = p[0] + (rand() - .5) * j, q = p[2] + (rand() - .5) * j; return [x, height(x, q), q];
  }), faces = Array.from({ length: made.triangles.length / 3 }, (_, i) => [made.triangles[i * 3], made.triangles[i * 3 + 1], made.triangles[i * 3 + 2]] as [number, number, number]);
  // where a face cuts through what is ridden, though its corners stand clear of it, it is lowered
  const roof = (x: number, q: number): number => { let y = Infinity; for (const { c, box } of cuts) if (x > box[0] && x < box[2] && q > box[1] && q < box[3] && C.inside(c.line, x, q)) { const e = C.reach(c.line, x, q); y = Math.min(y, e.y - (e.distance > 1.2 ? 1 : .15)); } return y; };
  const spots = [[.33, .33], [.6, .2], [.2, .6], [.2, .2], [.48, .04], [.04, .48], [.48, .48], [.8, .1], [.1, .8], [.1, .1]] as const, low = points.map(p => p[1]);
  for (let pass = 0; pass < 4; pass++) for (const f of faces) for (const [u, v] of spots) {
    const [a, b, c] = f.map(i => points[i]), w = 1 - u - v, x = a[0] * u + b[0] * v + c[0] * w, q = a[2] * u + b[2] * v + c[2] * w, y = low[f[0]] * u + low[f[1]] * v + low[f[2]] * w, most = roof(x, q);
    // (the corner that is nearest gives way most, or a floor under the summit would pull the summit down)
    if (y > most) { const by = (y - most + .05) / (u * u + v * v + w * w); [u, v, w].forEach((share, k) => { low[f[k]] = Math.max(BASE - .4, low[f[k]] - by * share); }); }
  }
  // (and no needles: a corner stands at most so steeply over the highest of its neighbours)
  const beside: Set<number>[] = points.map(() => new Set()); for (const f of faces) for (const i of f) for (const j of f) if (i !== j) beside[i].add(j);
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < points.length; i++) { if (foots[i]) continue; let most = -Infinity; for (const j of beside[i]) most = Math.max(most, low[j] + .95 * Math.hypot(points[i][0] - points[j][0], points[i][2] - points[j][2])); low[i] = Math.min(low[i], most); }
  points.forEach((p, i) => { for (const [x, q, r, y] of HOLLOWS) if (Math.hypot(p[0] - x, p[2] - q) < r) low[i] = Math.max(low[i], Math.min(y, roof(p[0], p[2]) - .3)); points[i] = [p[0], low[i], p[2]]; });
  // what lies wholly under floors is left out (a road on arches is no floor: one sees under it)
  // (every part of it, or a slot would stay open between two floors)
  const floors = cuts.filter(({ c }) => c.slope !== 1.6), hidden = (x: number, q: number): boolean => floors.some(({ c, box }) => x > box[0] && x < box[2] && q > box[1] && q < box[3] && C.inside(c.line, x, q) && C.reach(c.line, x, q).distance > .7);
  const parts = [[1, 0], [0, 1], [0, 0], [.5, .5], [.5, 0], [0, .5], [.75, .25], [.25, .75], [.75, 0], [.25, 0], [0, .75], [0, .25], ...spots] as const;
  const seen = faces.filter(f => { const [a, b, c] = f.map(i => points[i]); return !parts.every(([u, v]) => hidden(a[0] * u + b[0] * v + c[0] * (1 - u - v), a[2] * u + b[2] * v + c[2] * (1 - u - v))); });
  // (green grows round its foot)
  const green = (m: readonly number[]): boolean => Math.hypot(m[0] - FIRE[0], m[2] - FIRE[1]) > 44 && m[1] < 4.6 + 3.4 * Math.sin(m[0] * .21 + 1.3 * Math.sin(m[2] * .13)) + 2.6 * Math.sin(m[2] * .33 + m[0] * .1);
  // its paints: the crater's throat dark, its crown burnt red, the flanks brown
  const coats = new Map<string, { s: Surface; ids: Map<number, number> }>(), grid = new Map<string, [number, number, number][]>();
  for (const f of seen) {
    const [a, b, c] = f.map(i => points[i]), m = [0, 1, 2].map(k => (a[k] + b[k] + c[k]) / 3), r = Math.hypot(m[0] - FIRE[0], m[2] - FIRE[1]), v = Math.hypot(m[0] - VENT.at[0], m[2] - VENT.at[1]), b0 = bearing(m[0], m[2]), tip = Math.max(a[1], b[1], c[1]) > PEAK[2] - 5 && [a, b, c].some(p => Math.hypot(p[0] - PEAK[0], p[2] - PEAK[1]) < .1);
    const wave = 3 * Math.sin(b0 * RAD * 7 + 1) + 1.6 * Math.sin(b0 * RAD * 17), paint = tip ? 'lava-glow' : m[2] > 90 && r < wide(b0) && m[1] > Y.rim && m[1] < tall(b0) - 3.4 - wave * .3 ? 'cinder-dark' : m[1] > 31 + wave || v < 8 && m[1] > 18.6 + wave * .6 ? 'cinder-red' : r > 60 && m[1] < -1.9 ? 'sand' : green(m) ? 'grass' : 'cinder';
    let coat = coats.get(paint); if (!coat) coats.set(paint, coat = { s: surface(), ids: new Map() });
    for (const i of f) { let k = coat.ids.get(i); if (k === undefined) { coat.ids.set(i, k = coat.ids.size); coat.s.positions.push(...points[i]); coat.s.normals.push(0, 1, 0); coat.s.uvs.push(points[i][0], points[i][2]); } coat.s.indices.push(k); }
    for (let gx = Math.floor(Math.min(a[0], b[0], c[0]) / 6); gx <= Math.floor(Math.max(a[0], b[0], c[0]) / 6); gx++) for (let gz = Math.floor(Math.min(a[2], b[2], c[2]) / 6); gz <= Math.floor(Math.max(a[2], b[2], c[2]) / 6); gz++) { const key = `${gx},${gz}`, list = grid.get(key); if (list) list.push(f); else grid.set(key, [f]); }
  }
  for (const [paint, { s }] of coats) z.put('Volcano', paint, s, { rock: true });
  return { at(x, q) {
    let best: number | null = null;
    for (const f of grid.get(`${Math.floor(x / 6)},${Math.floor(q / 6)}`) ?? []) {
      const [a, b, c] = f.map(i => points[i]), d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]), u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (q - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (q - c[2])) / d;
      if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) { const y = a[1] * u + b[1] * v + c[1] * (1 - u - v); if (best === null || y > best) best = y; }
    }
    return best;
  } };
}
/** Lava over the rock, down a way on the plan and just into the sea: a swelling back with a hot core. */
function run(z: Zone, rock: Rock, way: Curve, wide: number): void {
  const n = way.points.length, sides = C.sideways(way, 'right'), at = (x: number, q: number): number => Math.max(SEA - .8, ...[[0, 0], [.7, 0], [-.7, 0], [0, .7], [0, -.7]].map(([u, v], i) => (rock.at(x + u, q + v) ?? -99) - (i ? .35 : 0)));
  for (const [paint, share, up] of [['lava-glow', 1, 0], ['lava-fall', .72, .36]] as const) {
    const s = surface(); const met: Point[] = []; let down = 0; // (metres down it, by which the paint runs)
    way.points.forEach((p, i) => { const t = i / (n - 1), w = wide / 2 * share * (.8 + .3 * Math.sin(i * 1.3 + wide) + .25 * t) * (i === n - 1 ? .3 : 1), here: Point = [p[0], at(p[0], p[2]), p[2]], last = met[i - 1]; if (last) down += Math.hypot(here[0] - last[0], here[1] - last[1], here[2] - last[2]); met.push(here);
      for (const k of [-1, 0, 1]) { const x = p[0] + sides[i][0] * w * k, q = p[2] + sides[i][1] * w * k; s.positions.push(x, at(x, q) + (k ? .04 + up : .4 + up * .8), q); s.normals.push(0, 1, 0); s.uvs.push(k * w, -down); } });
    lattice(s, n, 3); z.put('Lava run', paint, s, { solid: false, shadow: false });
  }
}
