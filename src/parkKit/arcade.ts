import { clamp, distances, lengthOf, lerp, offset, part, pointAt, raise, reach, straight, type Curve, type Point } from './curves';
import type { Zone } from './plan';
import type { Rib } from './surfaces';

// PARK KIT: A ROAD ON ARCHES. A viaduct along a line that climbs and bends: its deck, a low wall on each side to grind,
// and under it one arch after another on piers that go down to whatever ground is there.

export interface ArcadeOptions {
  /** Over all, its two low walls with it. */
  width: number;
  /** The ground it stands on. */
  ground: (x: number, z: number) => number;
  /** From pier to pier (about: it is divided evenly). */
  span?: number;
  /** How thick a pier is along the road, and how much masonry lies between an arch's crown and the road. */
  pier?: number; thick?: number;
  /** Its low walls: how high (0: none) and how wide. The inner edge of each is ground on. */
  parapet?: number; kerb?: number; walls?: 'both' | 'left' | 'right';
  /** Over so many metres each low wall climbs out of the road at its first and its last end (0: it ends upright, as where it meets another wall). */
  nose?: readonly [number, number];
  /** The grind lines stop this far short of its first and its last end. */
  inset?: readonly [number, number];
  /** Where something else lies over a low wall, from one place [x, z] to another: there is nothing to grind there. */
  covered?: Partial<Record<'left' | 'right', readonly [readonly [number, number], readonly [number, number]]>>;
  /** Where the crown of an arch would stand lower than this over the ground, it is a wall instead. */
  least?: number;
  paint?: { deck?: string; stone?: string; ring?: string; trim?: string };
}
/** `line` is the middle of its road, with its heights. */
export function arcade(z: Zone, name: string, line: Curve, o: ArcadeOptions): void {
  const { width, ground, span = 11, pier = 1.8, thick = 1.5, parapet = .5, kerb = .7, walls = 'both', inset = [1.5, 1.5], nose = [0, 0], covered = {}, least = 3.2 } = o;
  const { deck = 'promenade', stone = 'stone-pale', ring = 'trim', trim = 'trim' } = o.paint ?? {}, w = width / 2, long = lengthOf(line), at = distances(line), under = .75;
  const wall = { left: walls !== 'right' && parapet > 0, right: walls !== 'left' && parapet > 0 };
  // The road: its deck, its walls and a moulding under each of its edges, in one section.
  const tall = (i: number): number => parapet * Math.min(nose[0] ? clamp(at[i] / nose[0], .04, 1) : 1, nose[1] ? clamp((long - at[i]) / nose[1], .04, 1) : 1);
  const edge = (up: boolean, high = parapet): Rib[] => up ? [[w - .3, -under], [w, -.3], [w, high], [w - kerb, high], [w - kerb, 0]] : [[w - .3, -under], [w, -.3], [w, -.02], [w - .02, 0], [w - kerb, 0]];
  const section = (i: number): Rib[] => [...edge(wall.right, tall(i)), ...edge(wall.left, tall(i)).map(([x, y]) => [-x, y] as Rib).reverse()];
  z.loft(name, [stone, stone, trim, stone, deck, stone, trim, stone, stone, stone], line, nose[0] || nose[1] ? (_t, _p, i) => section(i) : section(0), { crease: 20, capPaint: stone });
  for (const side of ['left', 'right'] as const) if (wall[side]) {
    const own = offset(line, w - kerb, side), end = lengthOf(own) - inset[1], [from, to] = covered[side]?.map(([x, q]) => reach(own, x, q).s) ?? [end, end];
    for (const [a, b] of [[inset[0], from], [to, end]]) if (b - a > 2) z.rail(raise(part(own, a, b), parapet), { bare: true, name: 'Parapet' });
  }

  // Its bays, each straight from pier to pier under the bend of the road.
  const bays = Math.max(1, Math.round(long / span)), joint = Array.from({ length: bays + 1 }, (_, i) => pointAt(line, long * i / bays, at)), half = w - .75;
  const across = (x: number, zz: number, ux: number, uz: number, y: number, wide: number): Curve => straight([x - uz * wide, y, zz + ux * wide], [x + uz * wide, y, zz - ux * wide], 1e3);
  const low = (a: Point, b: Point): number => Math.min(...Array.from({ length: 5 }, (_, k) => ground(lerp(a[0], b[0], k / 4), lerp(a[2], b[2], k / 4)))), high = (a: Point, b: Point): number => Math.max(...Array.from({ length: 5 }, (_, k) => ground(lerp(a[0], b[0], k / 4), lerp(a[2], b[2], k / 4))));
  const springs: (number | null)[] = Array(bays).fill(null);
  for (let i = 0; i < bays; i++) {
    const a = joint[i], b = joint[i + 1], d = Math.hypot(b[0] - a[0], b[2] - a[2]), ux = (b[0] - a[0]) / d, uz = (b[2] - a[2]) / d, x = (a[0] + b[0]) / 2, zz = (a[2] + b[2]) / 2, y = (a[1] + b[1]) / 2, tilt = (b[1] - a[1]) / 2;
    const clear = (d - pier) / 2 - .04, crown = Math.min(a[1], b[1]) - thick - under * .4 - y, floor = high(a, b) - y, body = across(x, zz, ux, uz, y, half);
    // (a section's right is the way the road runs: its line is laid across the road from the right to the left)
    if (crown - floor < least) { const g = low(a, b) - y - .6; if (g < -under - Math.abs(tilt)) z.loft(`${name} arches`, stone, body, [[-d / 2, g], [d / 2, g], [d / 2, tilt - under + .05], [-d / 2, -tilt - under + .05]], { capPaint: stone }); continue; }
    const rise = Math.min(clear, Math.max(1.4, crown - floor - 1.2)), spring = crown - rise, n = 10, bow = (r: number, k: number, up = 1): Rib => { const e = Math.PI * k / n; return [-r * Math.cos(e), spring + (rise + (r - clear)) * Math.sin(e) * up]; };
    springs[i] = y + spring;
    z.loft(`${name} arches`, stone, body, [[-d / 2, -tilt - under + .05], [-d / 2, spring - .3], [-clear, spring - .3], ...Array.from({ length: n + 1 }, (_, k) => bow(clear, k)), [clear, spring - .3], [d / 2, spring - .3], [d / 2, tilt - under + .05]], { crease: 30, capPaint: stone });
    z.loft(`${name} rings`, ring, across(x, zz, ux, uz, y, half + .1), [...Array.from({ length: n + 1 }, (_, k) => bow(clear + .55, k)), ...Array.from({ length: n + 1 }, (_, k) => bow(clear - .12, n - k))], { crease: 30, capPaint: ring, solid: false });
  }
  for (let i = 0; i <= bays; i++) {
    const s = Math.min(springs[i - 1] ?? Infinity, springs[i] ?? Infinity); if (!Number.isFinite(s)) continue;
    const p = joint[i], q = joint[Math.min(bays, i + 1)], r = joint[Math.max(0, i - 1)], d = Math.hypot(q[0] - r[0], q[2] - r[2]), ux = (q[0] - r[0]) / d, uz = (q[2] - r[2]) / d, g = ground(p[0], p[2]) - p[1], y = s - p[1], h = pier / 2, top = -under + .02;
    // (a tall pier leans in from its plinth to a moulding where its arches spring; a low one has only the plinth. Between the arches it is
    // slimmer than they are: in a bend one of them would else let it through)
    const side: Rib[] = y - g > 2.6 ? [[h + .5, g - 1.2], [h + .5, g + .8], [h + .28, g + 1.05], [h, y - .75], [h + .26, y - .55], [h + .26, y - .1], [h - .3, y + .05], [h - .3, top]]
      : [[h + .4, g - 1.2], [h + .4, Math.max(g + .15, Math.min(g + .7, y - .3))], [h, Math.max(g + .3, Math.min(g + .95, y - .1))], [h, Math.max(g + .31, y - .26)], [h - .3, Math.max(g + .33, y - .2)], [h - .3, top]];
    z.loft(`${name} piers`, stone, across(p[0], p[2], ux, uz, p[1], half + .22), [...side, ...side.map(([x, v]) => [-x, v] as Rib).reverse()], { crease: 12, capPaint: stone });
  }
}
