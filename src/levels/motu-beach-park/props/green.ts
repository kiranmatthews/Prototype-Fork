import * as C from '../../../parkKit/curves';
import type { Curve, Point } from '../../../parkKit/curves';
import type { Stand, Zone } from '../../../parkKit/plan';
import { surface, turned, type Surface } from '../../../parkKit/surfaces';
import { framed } from './town';

// MOTU BEACH: the green that stands in masses. Single trees are plants the game draws (`Zone.tree`, `round`, `pine`, `palm`); woods on
// a hillside are seen from two hundred metres, where a crown is three domes.

/** The same row of numbers from 0 to 1 for the same seed. */
const seeded = (seed: number) => (): number => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; };

/** A dome of leaves about a middle: `r` its reach, `tall` how high it is for that. (Its faces share their corners: the look keeps the edges between them.) */
function dome(s: Surface, at: (p: readonly [number, number, number]) => Point, [x, y, z]: Point, r: number, tall: number, turn: number, sides = 7, rings: readonly (readonly [number, number])[] = CAP): void {
  const first = s.positions.length / 3, corner = (down: number, a: number): void => { const d = down * Math.PI / 180, out = Math.sin(d); s.positions.push(...at([x + Math.cos(a) * out * r, y + Math.cos(d) * r * tall, z + Math.sin(a) * out * r])); s.normals.push(Math.cos(a) * out, Math.cos(d), Math.sin(a) * out); s.uvs.push(0, 0); };
  corner(0, 0); for (const [down, ragged] of rings) for (let i = 0; i < sides; i++) corner(down + (i % 2 ? ragged : 0), turn + i / sides * Math.PI * 2);
  for (let i = 0; i < sides; i++) { const k = (i + 1) % sides; s.indices.push(first, first + 1 + k, first + 1 + i); rings.slice(1).forEach((_, j) => { const [a, b, c, d] = [[j, i], [j, k], [j + 1, i], [j + 1, k]].map(([ring, n]) => first + 1 + ring * sides + n); s.indices.push(a, b, d, a, d, c); }); }
}
/** How far round from its top the rings of a dome lie, and by how much every other corner hangs lower: a cap that ends where it is widest, and a crown that goes on in under itself. */
const CAP = [[48, 0], [94, 14]] as const, CROWN = [[48, 0], [94, 14], [146, 0]] as const;
/** Three groups of crowns, each about 16 m wide and 7 high, no two alike: [right, up, out, reach, height for its reach, dark]. */
const GROUPS: readonly (readonly (readonly [number, number, number, number, number, 0 | 1])[])[] = [
  [[0, 1.2, 0, 6, .95, 0], [5.6, .4, 1.6, 4.4, .95, 1], [-4.6, .2, 3, 4.6, .85, 1]],
  [[-1.6, .8, .6, 5.4, 1.1, 1], [4.4, .6, -1.4, 5.2, .9, 0], [1.4, 0, 5, 4, .9, 1]],
  [[0, .6, 0, 6.6, .8, 0], [-6, 0, -1, 4.2, 1.05, 1], [3.4, .2, 4.8, 4.4, .95, 0]],
];

/** BUSHES, as they grow in gardens and on a windy slope: three rounds of leaves, 14 m wide together and 6 high; the dark ones the other way about. 42 triangles. */
export function bushes(z: Zone, name: string, [x, y, q]: Stand, dark = false): void {
  const k = dark ? -1 : 1, round = (a: number, b: number, r: number, high: number): Surface => turned(a, b, [[r, y], [r * .76, y + high * .68], [0, y + high]], { sides: 7 });
  z.put(name, dark ? 'leaf-dark' : 'leaf', [round(x, q, 5.6, 6.6), round(x + 5.4 * k, q + 2.2, 4.2, 4.6), round(x - 2.6 * k, q + 4.8, 3.8, 3.8)], { solid: false });
}
/** Where they stand on these grounds, each on the lowest ground under it: light ones and dark ones, about `every` metres apart in thickets, with open grass between those (`dense`: how much is overgrown), clear of the houses built there and of what else `clear` names. */
export function scattered(grounds: readonly Curve[], ground: (x: number, z: number) => number, houses: readonly Stand[], o: { every?: number; size?: readonly [number, number]; dense?: number; clear?: (x: number, z: number) => boolean } = {}): { light: Stand[]; dark: Stand[] } {
  const { every = 9, size = [.6, 1.4], dense = .5, clear = () => false } = o, light: Stand[] = [], dark: Stand[] = [], hash = (n: number): number => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); }, wave = 4.4 / every; let n = 0;
  // (how deep in a thicket a place lies, under 0 outside: waves some seven bushes long, across one another)
  const thick = (x: number, z: number): number => dense - .5 + .3 * Math.sin(x * .16 * wave + 1.3) * Math.cos(z * .14 * wave - .6) + .2 * Math.sin((x + z) * .093 * wave) * Math.cos((x - z) * .11 * wave + 2);
  const built = (x: number, z: number, by: number): boolean => houses.some(([a, , b, faces = 180]) => { const s = Math.sin(faces * Math.PI / 180), c = -Math.cos(faces * Math.PI / 180); return Math.abs((x - a) * c - (z - b) * s) < 16 + by && Math.abs((x - a) * s + (z - b) * c) < 10 + by; });
  for (const area of grounds) { const xs = area.points.map(p => p[0]), zs = area.points.map(p => p[2]); for (let q = Math.min(...zs); q < Math.max(...zs); q += every) for (let x = Math.min(...xs); x < Math.max(...xs); x += every) {
    const px = Math.round(x + hash(n) * every * .8), pz = Math.round(q + hash(n + .3) * every * .8), lit = hash(n + .6), deep = thick(px, pz) + (hash(n + .8) - .5) * .16, big = Math.round(C.lerp(size[0], size[1], C.clamp(deep * 4, 0, 1)) * 10) / 10, r = 5 * big; n++; if (deep < 0 || !C.inside(area, px, pz) || clear(px, pz) || built(px, pz, 1.5 + r)) continue;
    (lit < .5 ? dark : light).push([px, Math.round((Math.min(...[-r, 0, r].flatMap(d => [ground(px + d, pz), ground(px, pz + d)])) - .4) * 10) / 10, pz, Math.round(lit * 36) * 10, big]);
  } }
  return { light, dark };
}

/** WOODS within a closed outline (or several at once, which costs less): groups of round crowns about `every` metres apart on `ground(x, z)`, with clearings between them (`dense` 1: none, .6 as it is).
 * 63 triangles a group (three kinds in two parts each), some 50 characters for each group. Nothing of them is solid. `clear` says where none may stand. */
export function woods(z: Zone, name: string, outline: Curve | readonly Curve[], ground: (x: number, z: number) => number, o: { every?: number; seed?: number; dense?: number; size?: readonly [number, number]; clear?: (x: number, z: number) => boolean; steep?: boolean } = {}): void {
  const { every = 13, seed = 1, dense = .6, size = [.75, 1.3], clear = () => false, steep = false } = o, rand = seeded(seed * 7919 + 13), areas = 'points' in outline ? [outline] : outline, corners = areas.flatMap(a => a.points), xs = corners.map(p => p[0]), zs = corners.map(p => p[2]), kinds: Stand[][] = GROUPS.map(() => []), row = every * .87;
  // (how thick the wood is at a place, 0 to 1: slow waves over the map)
  const thick = (x: number, q: number): number => .5 + .24 * Math.sin(x * .043 + seed) * Math.cos(q * .037 - seed * 1.7) + .26 * Math.sin((x + q) * .021 + seed * 2.3) * Math.cos((x - q) * .029);
  for (let q = Math.min(...zs), j = 0; q <= Math.max(...zs); q += row, j++) for (let x = Math.min(...xs) + (j % 2) * every / 2; x <= Math.max(...xs); x += every) {
    const [a, b, turn, k, kind, there] = [rand(), rand(), rand(), rand(), rand(), rand()], px = Math.round(x + (a - .5) * every * .8), pz = Math.round(q + (b - .5) * every * .8);
    if (!areas.some(a => C.inside(a, px, pz)) || clear(px, pz) || thick(px, pz) + (there - .5) * (steep ? .08 : .3) < 1 - dense) continue;
    // (on a slope it stands on the lowest ground under it, or one would look in under its crowns)
    const big = Math.round(C.lerp(size[0], size[1], k) * 10) / 10, r = 6 * big, y = Math.min(...[[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map(([e, f]) => ground(px + e, pz + f)));
    kinds[Math.floor(kind * 2.999)].push([px, Math.round(((steep ? C.lerp(ground(px, pz), y, .35) : Math.max(y, ground(px, pz) - 5 * big)) - .6) * 10) / 10, pz, Math.round(turn * 36) * 10, big]);
  }
  kinds.forEach((places, i) => { if (places.length) z.repeat(places, (own, [x, y, q, faces]) => {
    const at = framed([x, y, q, faces]);
    for (const dark of [0, 1] as const) { const s = surface(); GROUPS[i].filter(g => g[5] === dark).forEach(([r, u, f, reach, tall], n) => dome(s, at, [r, u, f], reach, tall, n * 1.3 + i, 7, steep ? CROWN : CAP)); own.put(`${name} ${dark ? 'shade' : 'crown'}`, dark ? 'leaf-dark' : 'leaf', s, { solid: false }); }
  }); });
}
