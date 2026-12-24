import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import { fill } from '../../parkKit/fill';
import type { Stand, Zone } from '../../parkKit/plan';
import { surface, type Surface } from '../../parkKit/surfaces';
import { TOWN } from './coast';
import { BATHS, WEST_ROAD, Y, table, type XZ } from './lines';
import { woods } from './props/green';
import { box, framed } from './props/town';
import type { Site } from './site';

// THE HILL behind the town: one green back, 40 metres high, with the lookout and the reservoir let into its northern shoulder and the
// channels and the high road cut into its flanks. Houses stand along its brow and look over the park to the sea. All that is ridden on
// it was cut into it: the ground stays under every line the site keeps clear, and rises again beside it.

/** The middle it is measured from: the reservoir. */
const MIDDLE: XZ = [-13, 91];
const RAD = Math.PI / 180, BASE = -5.4;
/** By bearing from there (0 north, 90 east): how far the foot runs out. */
const FOOT = table([[0, 50], [30, 62], [60, 74], [90, 80], [115, 82], [140, 78], [170, 74], [200, 75], [225, 82], [250, 88], [262, 89], [298, 89], [318, 76], [340, 58], [360, 50]]);
/** Its brow over the reservoir, from its western end round by the south to its eastern. */
const BROW: readonly (readonly [x: number, z: number, y: number])[] = [[-36, 91.4, 25], [-40.4, 96, 26.8], [-44, 102.6, 28.6], [-39.6, 107.4, 30], [-35.4, 111.4, 31], [-29.6, 114.4, 31.9], [-24.4, 116.6, 32.6], [-18.4, 117.6, 33.2], [-13, 118, 33.6], [-7.6, 117.6, 34], [-2, 116.8, 34.1], [3.6, 116.8, 34], [8.4, 116.8, 33.6], [12.6, 115, 32.8], [16.8, 111, 31.4], [21.4, 107.6, 29.4], [27.4, 105, 27.2], [33.6, 103.4, 25]];
/** Its top, a little behind the brow: its middle, how much it adds, and how far that reaches along and across. */
const TOP = { at: [-6, 130] as XZ, high: 8, along: 25, across: 15 };

/** THE PARK'S EDGE ON THE HILL: a stone wall with a hedge on it, close behind the high road, the reservoir's deck and the flume. The heights are those of its stone: it holds the hill
 * up behind the lookout. */
export const GARDEN_WALL = C.spline([[-76, 88.4, 14.6], [-68, 90.6, 16.4], [-60, 91.9, 17.6], [-52, 92.1, 18.6], [-45, 92.2, 19.9], [-40.8, 95.4, 22.6], [-37.6, 99.6, 26.4], [-35.4, 104.4, 29], [-31.4, 109.8, 29.8], [-25.8, 113.6, 30], [-19, 115.5, 30], [-12, 116, 30], [-5, 115.4, 29.8], [1.5, 113.6, 29.2], [7, 110.6, 28.3], [12.4, 107.8, 27.6], [17.8, 105, 27], [22, 101.2, 26], [26.6, 98.8, 24.6], [31.4, 98.6, 23.6], [35.6, 99.6, 22.8]], { step: 3 });
/** What lies beyond it is somebody's garden, and whoever gets there is taken back into the park; so is one who falls off the high road's outer side, or over the flume's. */
const GARDENS: Curve = { closed: true, points: [[-160, 0, 38], [-99.6, 0, 38], [-99.6, 0, 56], [-98.4, 0, 62], [-96.4, 0, 68], [-93, 0, 74.4], [-87.6, 0, 80], [-81, 0, 84.8], ...GARDEN_WALL.points, [42, 0, 101.2], [48, 0, 101.4], [54.8, 0, 99.8], [60.8, 0, 95], [64.6, 0, 88.6], [120, 0, 88.6], [120, 0, 260], [-160, 0, 260]] };
/** (and the bank between that road and the wall, from under the road's middle on) */
const BANK: Curve = { closed: true, points: [[-84, 0, 77], [-78, 0, 78.6], [-70, 0, 82.4], [-61, 0, 84.8], [-52, 0, 85.4], [-44.4, 0, 84.8], [-44.4, 0, 92.4], ...C.reverse(C.part(GARDEN_WALL, 0, 32)).points] };
export interface Rock { /** The height of its face at a place, or null where there is none. */ at(x: number, z: number): number | null }

export function hill(site: Site): void {
  const { plan } = site, z = plan.zone('Hill');
  site.keep({ closed: true, points: ([[-97, 10], [-94.6, 40], [-84, 34], [-76, 24], [-60, 24], [-40, 20], [-2, 40], [1.4, 34], [-22, 0], [-80, 0]] as const).map(([x, q]) => [x, -.6, q] as Point) }, { slope: 1.5, ledge: .5 });
  // (and under the bed in the corner between the terraces' wall and the spillway)
  site.keep(C.plot([1.9, .4, 47.2], [3.6, .4, 47.6], [2.9, .4, 50.6], [-1.2, .4, 51.4], [2.1, .4, 50]), { under: .3 });
  const rock = pile(z, site);
  gardenWall(z, rock);
  villas(site, plan.zone('Gardens on the hill'), rock);
}

const chance = (seed: number): (() => number) => () => { seed = seed + 0x6D2B79F5 >>> 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** A number from 0 to 1 that belongs to a place: how rough the hill is there does not change when it is cut or walled elsewhere. */
const rough = (x: number, q: number): number => { const v = Math.sin(x * 12.9898 + q * 78.233) * 43758.5453; return v - Math.floor(v); };
const bearing = (x: number, q: number): number => (Math.atan2(x - MIDDLE[0], MIDDLE[1] - q) / RAD + 360) % 360;
/** Hollows that had no way out for one on foot: [x, z, how far round, filled up to]. */
const HOLLOWS: readonly (readonly [number, number, number, number])[] = [[-45.4, 66.4, 3, 12.6], [42.5, 100.3, 1, 16.2], [40.1, 95.2, 1, 16.6], [45.2, 98.4, 2.6, 13.4], [48.8, 100.6, 1, 10], [-17.2, 113, 2, 26.9], [-21.6, 69, 3.4, 18.6], [-4.4, 59.6, 5, 14.6]];
function pile(z: Zone, site: Site): Rock {
  const rand = chance(11), turn = Array.from({ length: 6 }, () => rand() * Math.PI * 2);
  // (its foot ends short of the baths, wherever a ray from the middle meets their lip)
  const dry = (b: number): number => { const x = Math.sin(b * RAD), q = -Math.cos(b * RAD); if (q > .2) return 100; for (let r = 30; r < 100; r++) { const at: XZ = [MIDDLE[0] + x * r, MIDDLE[1] + q * r]; if (at[1] < 60 && (C.reach(BATHS, ...at).distance < 2.4 || at[0] > -84 && at[1] < 40)) return r - 1; } return 100; };
  const feet = Array.from({ length: 361 }, (_, b) => Math.min(FOOT(b), dry(b))), foot = (b: number): number => { const k = Math.min(359, Math.floor(b)); return C.lerp(feet[k], feet[k + 1], b - k); };
  const crown = [...BROW].reverse().map(([x, q, y]) => [bearing(x, q), Math.hypot(x - MIDDLE[0], q - MIDDLE[1]), y] as const), far0 = crown[0], far1 = crown[crown.length - 1];
  const wide = table([[0, 26], [far0[0] - 12, 26], ...crown.map(([b, r]) => [b, r] as const), [far1[0] + 12, 26], [360, 26]]), tall = table([[0, 30], [far0[0] - 12, 27], ...crown.map(([b, , y]) => [b, y] as const), [far1[0] + 12, 26], [360, 30]]);
  const cuts = site.clear.map(c => { const p = c.line.points, x = p.map(q => q[0]), q = p.map(q => q[2]); return { c, box: [Math.min(...x), Math.min(...q), Math.max(...x), Math.max(...q)] as const }; });
  // (soft folds that wander on their way down)
  const fold = (a: number, t: number): number => .7 * Math.sin(a * 6.5 + turn[2] + .9 * Math.sin(t * 4 + turn[0])) + .3 * Math.sin(a * 13 + turn[3] + t * 2);
  const height = (x: number, q: number): number => {
    const r = Math.hypot(x - MIDDLE[0], q - MIDDLE[1]), b = bearing(x, q), a = b * RAD, far = foot(b), edge = wide(b), top = tall(b), t = C.clamp((far - r) / (far - edge), 0, 1);
    // (hollow at its foot, round at its brow)
    let h = r < edge ? Math.max(top - (edge - r) * 1.5, Y.rim + 2.2) : BASE + (top - BASE) * (.55 * t ** 1.25 + .45 * (1 - (1 - t) ** 2)) + fold(a, t) * 1.7 * Math.sin(Math.PI * t ** .8);
    h += TOP.high * Math.exp(-(((x - TOP.at[0]) / TOP.along) ** 2) - ((q - TOP.at[1]) / TOP.across) ** 2) * C.ramp(r, edge - 4, edge + 10);
    // (behind the garden wall the ground lies as high as its stone, and goes on from there as it was)
    const wall = C.reach(GARDEN_WALL, x, q);
    if (wall.distance > .4 && wall.distance < 30 && C.inside(GARDENS, x, q)) return Math.max(BASE - .4, Math.min(h, wall.y + .1 + .75 * wall.distance));
    for (const { c, box } of cuts) {
      const { under = .5, slope = 1.7, ledge = 1 } = c, most = 60 / slope; if (x < box[0] - most || x > box[2] + most || q < box[1] - most || q > box[3] + most) continue;
      // (well inside a floor it lies so far under it that no board feels it, and so close that nobody fits between)
      const e = C.reach(c.line, x, q), within = C.inside(c.line, x, q); h = Math.min(h, within && e.distance > 1 ? e.y - Math.max(under, slope === 1.6 ? 1.4 : 1.75) : e.y - under + Math.max(0, (within ? 0 : e.distance) - ledge) * slope);
    }
    return Math.max(BASE - .4, h);
  };
  // corners as evenly as ground lies, closer where it was cut for riding; none quite where it should be
  const outline: Curve = { closed: true, points: Array.from({ length: 84 }, (_, k) => { const b = k / 84 * 360, r = foot(b); return [MIDDLE[0] + Math.sin(b * RAD) * r, 0, MIDDLE[1] - Math.cos(b * RAD) * r] as Point; }) }, ridge: Curve = { closed: false, points: BROW.filter(([x, q]) => C.inside(GARDENS, x, q) && C.reach(GARDEN_WALL, x, q).distance > 1.6).map(([x, q]) => [x, 0, q] as Point) };
  const made = fill(outline, [], { spacing: (x, q) => { const r = Math.hypot(x - MIDDLE[0], q - MIDDLE[1]); return q < 88 ? 3.3 : r < 34 ? 2.9 : C.lerp(3.2, 6.6, C.ramp(r, 34, 70)); }, finest: 2.9, lines: [ridge, C.lift(GARDEN_WALL, 0)] }), spot = (p: Point): string => `${p[0].toFixed(3)},${p[2].toFixed(3)}`, feetAt = new Set(outline.points.map(spot)), foots = made.points.map(p => feetAt.has(spot(p))), points: Point[] = made.points.map((p, i) => {
    if (foots[i]) return [p[0], BASE - .6, p[2]];
    const own = BROW.some(([x, q]) => Math.hypot(x - p[0], q - p[2]) < .05) || C.reach(GARDEN_WALL, p[0], p[2]).distance < .05, j = own ? 0 : 1.1, x = p[0] + (rough(p[0], p[2]) - .5) * j, q = p[2] + (rough(p[2], p[0]) - .5) * j; return [x, height(x, q), q];
  }), faces = Array.from({ length: made.triangles.length / 3 }, (_, i) => [made.triangles[i * 3], made.triangles[i * 3 + 1], made.triangles[i * 3 + 2]] as [number, number, number]);
  // where a face cuts through what is ridden, though its corners stand clear of it, it is lowered
  const roof = (x: number, q: number): number => { let y = Infinity; for (const { c, box } of cuts) if (x > box[0] && x < box[2] && q > box[1] && q < box[3] && C.inside(c.line, x, q)) { const e = C.reach(c.line, x, q); y = Math.min(y, e.y - (e.distance > 1.2 ? 1 : .15)); } return y; };
  const spots = [[.33, .33], [.6, .2], [.2, .6], [.2, .2], [.48, .04], [.04, .48], [.48, .48], [.8, .1], [.1, .8], [.1, .1]] as const, low = points.map(p => p[1]);
  // (how high each spot may be: the same in every pass)
  const under = faces.map(f => { const [a, b, c] = f.map(i => points[i]); return spots.map(([u, v]) => roof(a[0] * u + b[0] * v + c[0] * (1 - u - v), a[2] * u + b[2] * v + c[2] * (1 - u - v))); });
  for (let pass = 0; pass < 4; pass++) faces.forEach((f, n) => spots.forEach(([u, v], spot) => {
    const w = 1 - u - v, y = low[f[0]] * u + low[f[1]] * v + low[f[2]] * w, most = under[n][spot];
    // (the corner that is nearest gives way most, or a floor under the summit would pull the summit down)
    if (y > most) { const by = (y - most + .05) / (u * u + v * v + w * w); [u, v, w].forEach((share, k) => { low[f[k]] = Math.max(BASE - .4, low[f[k]] - by * share); }); }
  }));
  // (and no needles: a corner stands at most so steeply over the highest of its neighbours)
  const beside: Set<number>[] = points.map(() => new Set()); for (const f of faces) for (const i of f) for (const j of f) if (i !== j) beside[i].add(j);
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < points.length; i++) { if (foots[i]) continue; let most = -Infinity; for (const j of beside[i]) most = Math.max(most, low[j] + .95 * Math.hypot(points[i][0] - points[j][0], points[i][2] - points[j][2])); low[i] = Math.min(low[i], most); }
  points.forEach((p, i) => { for (const [x, q, r, y] of HOLLOWS) if (Math.hypot(p[0] - x, p[2] - q) < r) low[i] = Math.max(low[i], Math.min(y, roof(p[0], p[2]) - .3)); points[i] = [p[0], low[i], p[2]]; });
  // what lies wholly under floors is left out (a road on arches is no floor: one sees under it)
  // (every part of it, or a slot would stay open between two floors)
  const floors = cuts.filter(({ c }) => c.slope !== 1.6), hidden = (x: number, q: number): boolean => floors.some(({ c, box }) => x > box[0] && x < box[2] && q > box[1] && q < box[3] && C.inside(c.line, x, q) && C.reach(c.line, x, q).distance > .7);
  const parts = [[1, 0], [0, 1], [0, 0], [.5, .5], [.5, 0], [0, .5], [.75, .25], [.25, .75], [.75, 0], [.25, 0], [0, .75], [0, .25], ...spots] as const;
  const seen = faces.filter(f => { const [a, b, c] = f.map(i => points[i]); return !parts.every(([u, v]) => hidden(a[0] * u + b[0] * v + c[0] * (1 - u - v), a[2] * u + b[2] * v + c[2] * (1 - u - v))); });
  // (and an island of a few faces that is left somewhere under a floor)
  const root = points.map((_, i) => i), top = (i: number): number => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; }; for (const [a, b, c] of seen) { root[top(b)] = top(a); root[top(c)] = top(a); }
  const many = new Map<number, number>(); for (const f of seen) many.set(top(f[0]), (many.get(top(f[0])) ?? 0) + 1);
  // its paints: grass, stone where it was cut too steep for that, sand where it runs out under a beach (not where the street goes round it)
  // (out of bounds is whatever lies beyond the garden wall with all of its corners)
  const away = points.map(p => C.inside(GARDENS, p[0], p[2]) || C.inside(BANK, p[0], p[2]) || C.reach(GARDEN_WALL, p[0], p[2]).distance < .1);
  // (what lies out of bounds is kept to the decimetre, so its corners are set by that for the faces beside it too: the sky showed through a crack between them)
  away.forEach((out, i) => { if (out) points[i] = points[i].map(v => Math.round(v * 10) / 10) as unknown as Point; });
  const coats = new Map<string, { s: Surface; ids: Map<number, number> }>(), grid = new Map<string, [number, number, number][]>();
  for (const f of seen) {
    if (many.get(top(f[0]))! < 8) continue;
    const [a, b, c] = f.map(i => points[i]), m = [0, 1, 2].map(k => (a[k] + b[k] + c[k]) / 3), r = Math.hypot(m[0] - MIDDLE[0], m[2] - MIDDLE[1]);
    const u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => c[k] - a[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], level = Math.abs(n[1]) / (Math.hypot(...n) || 1);
    const paint = r > 60 && m[1] < -1.9 && m[2] < 88 ? 'sand' : level < .52 ? 'cliff' : 'hill';
    const key = `${paint}${f.every(i => away[i]) ? ' ward' : ''}`; let coat = coats.get(key); if (!coat) coats.set(key, coat = { s: surface(), ids: new Map() });
    for (const i of f) { let k = coat.ids.get(i); if (k === undefined) { coat.ids.set(i, k = coat.ids.size); coat.s.positions.push(...points[i]); coat.s.normals.push(0, 1, 0); coat.s.uvs.push(points[i][0], points[i][2]); } coat.s.indices.push(k); }
    for (let gx = Math.floor(Math.min(a[0], b[0], c[0]) / 6); gx <= Math.floor(Math.max(a[0], b[0], c[0]) / 6); gx++) for (let gz = Math.floor(Math.min(a[2], b[2], c[2]) / 6); gz <= Math.floor(Math.max(a[2], b[2], c[2]) / 6); gz++) { const key = `${gx},${gz}`, list = grid.get(key); if (list) list.push(f); else grid.set(key, [f]); }
  }
  for (const [key, { s }] of coats) { const [paint, ward] = key.split(' '); z.put('Hill', paint, s, ward ? { ward: true } : { rock: true }); }
  return { at(x, q) {
    let best: number | null = null;
    for (const f of grid.get(`${Math.floor(x / 6)},${Math.floor(q / 6)}`) ?? []) {
      const [a, b, c] = f.map(i => points[i]), d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]), u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (q - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (q - c[2])) / d;
      if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) { const y = a[1] * u + b[1] * v + c[1] * (1 - u - v); if (best === null || y > best) best = y; }
    }
    return best;
  } };
}
/** The wall along the park's edge, and the hedge that grows on it. */
function gardenWall(z: Zone, rock: Rock): void {
  const line = GARDEN_WALL, foot = [C.offset(line, 1, 'left'), line, C.offset(line, 1, 'right')].map(c => c.points.map(p => rock.at(p[0], p[2]) ?? TOWN.street)), low = line.points.map((p, i) => Math.min(p[1] - 1, ...foot.map(f => f[i]))) , rel = (y: number, i: number): number => y - line.points[i][1];
  z.loft('Garden wall', ['stone-pale', 'trim', 'trim', 'trim', 'trim', 'trim', 'stone-pale', 'stone-pale'], line, (_t, _p, i) => [[-.3, rel(low[i], i) - .8], [-.3, -.2], [-.38, -.2], [-.38, 0], [.4, 0], [.4, -.2], [.3, -.2], [.3, rel(low[i], i) - .8]], { crease: 20 });
  z.loft('Garden hedge', 'hedge', line, [[-.1, -.1], [-.24, .9], [-.1, 1.5], [.8, 1.6], [1.2, 1], [1.1, -.4]], { crease: 60 });
}
/** THE VILLAS ON THE HILL, along its brow and close behind the garden wall, each between two gardens, and one lower down on its western flank. [which, x, the height of its terrace, z, which way it looks, its size]. */
const VILLAS: readonly (readonly ['long villa' | 'crossed villa' | 'stepped villa' | 'tall villa', ...place: Stand])[] = [
  ['long villa', -8, 35, 128.4, 0], ['stepped villa', -53, 25, 111, 300], ['crossed villa', 29.5, 27.8, 119.5, 60],
  ['crossed villa', -74, 12.3, 109, 283, .9], ['tall villa', -35, 28, 131.5, 255, .85],
];
/** What carries each of them, seen from its front: from its left to its right how far the house reaches, from its back to its front, and where the posts of its terrace stand. */
const FEET = { 'long villa': [[-15.7, 15.7, -8.7, 3.1], [-6.2, .4, 7]], 'crossed villa': [[-14.7, 14.7, -8.7, 4.1], [-13.6, -2.6, 7.8]], 'stepped villa': [[-14.7, 14.7, -8.7, 4.5], [-11.8, -2.8, 6.2]], 'tall villa': [[-14.1, 14.1, -8.3, 5.1], [-1, 6.4, 13.8]] } as const;
function villas(site: Site, z: Zone, rock: Rock): void {
  const ground = (x: number, q: number): number => rock.at(x, q) ?? TOWN.street - .1, on = (x: number, q: number): Point => [x, ground(x, q) - .2, q];
  for (const [kind, ...place] of VILLAS) site.town.stand(kind, place);
  // (their own foundations go nine metres down, the posts twelve: where the hill falls away faster, stone goes on from there to the ground)
  const stone = surface();
  for (const [kind, x, y, q, faces, size = 1] of VILLAS) {
    const at = framed([x, y, q, faces]), down = ([r0, r1, o0, o1]: readonly number[], top: number): void => {
      const under = Array.from({ length: 45 }, (_, i) => { const p = at([(r0 + (r1 - r0) * (i % 9) / 8) * size, 0, (o0 + (o1 - o0) * Math.floor(i / 9) / 4) * size]); return ground(p[0], p[2]) - y; }), low = Math.min(...under);
      if (low < top * size) box(stone, at, [r0 * size, r1 * size], [low - 1, (top + .4) * size], [o0 * size, o1 * size], [0, 1, 2, 3, 4]);
    };
    const [house, posts] = FEET[kind]; down(house, -9); for (const r of posts) down([r - .7, r + .7, 7.2, 8.8], -12);
  }
  z.put('Villa foundations', 'stone', stone, { solid: false });
  // (whether a place lies under a villa, or so near to one)
  const built = (x: number, q: number, near = 0): boolean => VILLAS.some(([, px, , pz, faces = 0, size = 1]) => { const s = Math.sin(faces * RAD), c = -Math.cos(faces * RAD), dx = x - px, dz = q - pz; return Math.abs(dx * c - dz * s) < 15.4 * size + near && Math.abs(dx * s + dz * c) < 9.4 * size + near; });
  const area = (...p: readonly XZ[]): Curve => ({ closed: true, points: p.map(([x, q]) => [x, 0, q]) }), wall = C.lift(GARDEN_WALL, 0);
  woods(z, 'Shrubs', [area([-76, 88], [-60, 92], [-45, 92.4], [-41, 95], [-37, 99.4], [-35, 105], [-31, 110], [-25, 114], [-12, 116], [2, 113.6], [18, 105], [22.4, 101], [27, 98.8], [44, 101.4], [55.4, 101.6], [62.4, 96.6], [66.4, 90], [69, 93], [66, 102], [60, 109], [54, 118], [44, 127], [26, 128], [8, 124], [-30, 124], [-46, 118], [-62, 112], [-72, 102], [-82, 98])],
    (x, q) => ground(x, q) + .9, { every: 4.4, dense: 1, size: [.36, .56], seed: 5, clear: (x, q) => built(x, q, 1.8) || C.reach(wall, x, q).distance < 4.6 });
  // (low plants on the bank and at the wall's foot behind the reservoir, and in one more row along the hedge's garden side)
  const beds: readonly (readonly [from: number, to: number, off: number, side: 'left' | 'right', kind: 'broadleaf' | 'fern'])[] = [[1, 35, 1.4, 'left', 'broadleaf'], [3, 34, 3.4, 'left', 'fern'], [115, 126, 1.5, 'left', 'broadleaf'], [116, 125, 3.6, 'left', 'fern'], [1, 128, 2.5, 'right', 'broadleaf'], [20, 126, 4.6, 'right', 'broadleaf']];
  for (const [from, to, off, side, kind] of beds) { const line = C.offset(wall, off, side); for (let s = from; s < to; s += 2.6) {
    const [x, , q] = C.pointAt(line, s), free = C.reach(WEST_ROAD, x, q).distance - 4.1; if (free > .7 && !built(x, q, .4)) z.plant(kind, on(x, q), Math.min(1.15 + .4 * rough(x, q), .35 + free * .7), Math.round(rough(q, x) * 36) * 10);
  } }
  for (const [x, q, rise] of [[12, 117, 31], [16, 122.5, 27], [13.5, 127.5, 24], [-27.4, 121, 26]] as const) z.pine(on(x, q), rise, x * 7);
  for (const [x, q, rise] of [[-38, 111, 16], [-57, 135, 15], [48, 118, 14]] as const) z.tree(on(x, q), rise, x * 9);
  for (const [x, q, rise] of [[-66, 128, 9], [-48, 141, 9], [54, 108, 8], [50, 124, 9]] as const) z.round(on(x, q), rise, x * 13);
  for (const [x, q, rise] of [[-61, 97, 16], [-62.3, 100.4, 13], [-66.5, 122.5, 17], [-71, 127, 14], [-83, 96, 15], [-86.5, 101, 13], [36, 107, 14], [40, 110, 17], [46, 127, 15], [39, 137, 13]] as const) z.palm(on(x, q), rise, x * 11);
}
