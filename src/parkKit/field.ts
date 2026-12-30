import { areaOf, flow, inside, thinned, type Curve, type Knot, type Point } from './curves';

// PARK KIT: A LIP DRAWN BY A FIELD. A pool of several arms, a cove with fingers, two bowls run together: a shape that grows
// together, the way a body does. Each part of it says how far a place lies outside it (less than nothing inside); where parts
// meet, their edges are rounded into one another. The line at nought is one closed lip, that can be hung with a wall like any other.

/** How far a place on the plan lies outside a shape: metres, less than nothing inside it. */
export type Field = (x: number, z: number) => number;

/** A round, or a round drawn out along a line: every place within `half` of a line, `half` changing along it (`t` runs 0..1). */
export function limb(knots: readonly (readonly [number, number])[], half: number | ((t: number) => number)): Field {
  const line = knots.length > 1 ? flow(knots as readonly Knot[], { most: 1.5, turn: 6 }).points : [[knots[0][0], 0, knots[0][1]] as const], at = [0];
  for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][2] - line[i - 1][2]));
  const long = at[at.length - 1] || 1, wide = typeof half === 'number' ? () => half : half;
  return (x, z) => {
    if (line.length < 2) return Math.hypot(x - line[0][0], z - line[0][2]) - wide(0);
    let best = Infinity;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], dx = b[0] - a[0], dz = b[2] - a[2], l2 = dx * dx + dz * dz, t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[2]) * dz) / l2));
      const d = Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t) - wide((at[i - 1] + (at[i] - at[i - 1]) * t) / long); if (d < best) best = d;
    }
    return best;
  };
}
/** Shapes grown together: within `soft` metres of where two of them meet, the edge is rounded from one into the other. */
export const grown = (parts: readonly Field[], soft: number): Field => (x, z) => parts.reduce((v, part) => { const d = part(x, z), h = Math.max(0, soft - Math.abs(v - d)) / soft; return Math.min(v, d) - h * h * soft / 4; }, Infinity);
/** One shape with another taken away from it. */
export const without = (whole: Field, gone: Field): Field => (x, z) => Math.max(whole(x, z), -gone(x, z));

type Box = readonly [x0: number, z0: number, x1: number, z1: number];
/** Every line at which a field is nought in a box, looked for on a grid. */
function edges(field: Field, [x0, z0, x1, z1]: Box, grid: number): (readonly [number, number])[][] {
  const n = Math.ceil((x1 - x0) / grid), m = Math.ceil((z1 - z0) / grid), value = Array.from({ length: (n + 1) * (m + 1) }, (_, k) => field(x0 + (k % (n + 1)) * grid, z0 + Math.floor(k / (n + 1)) * grid)), V = (i: number, j: number): number => value[j * (n + 1) + i];
  // each side of the grid that the edge crosses has one place on it; each square joins two (or twice two) of them
  const spots = new Map<string, readonly [number, number]>(), next = new Map<string, string[]>(), join = (a: string, b: string): void => { for (const [p, q] of [[a, b], [b, a]]) { const list = next.get(p); if (list) list.push(q); else next.set(p, [q]); } };
  const side = (i: number, j: number, i2: number, j2: number): string | null => { const a = V(i, j), b = V(i2, j2); if (a < 0 === b < 0) return null; const key = `${i},${j},${i2},${j2}`; if (!spots.has(key)) { const t = a / (a - b); spots.set(key, [x0 + (i + (i2 - i) * t) * grid, z0 + (j + (j2 - j) * t) * grid]); } return key; };
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const cut = [side(i, j, i + 1, j), side(i + 1, j, i + 1, j + 1), side(i, j + 1, i + 1, j + 1), side(i, j, i, j + 1)], hit = cut.filter((s): s is string => s !== null);
    if (hit.length === 2) join(hit[0], hit[1]); else if (hit.length === 4) { const inside = field(x0 + (i + .5) * grid, z0 + (j + .5) * grid) < 0 === V(i, j) < 0; for (const [a, b] of inside ? [[0, 1], [2, 3]] : [[0, 3], [1, 2]]) join(cut[a]!, cut[b]!); }
  }
  const loops: (readonly [number, number])[][] = [], seen = new Set<string>();
  for (const start of spots.keys()) {
    if (seen.has(start)) continue;
    const loop: (readonly [number, number])[] = []; let at: string | undefined = start, from = '';
    while (at && !seen.has(at)) { seen.add(at); loop.push(spots.get(at)!); const to: string | undefined = next.get(at)?.find(q => q !== from && !seen.has(q)); from = at; at = to; }
    loops.push(loop);
  }
  return loops;
}

/** The edge of a field as one closed lip (the longest, if it has several), its corners where it bends. `box`: where to look for it (x0, z0, x1, z1). */
export function edgeOf(field: Field, box: Box, options: { y?: (x: number, z: number) => number; grid?: number; knot?: number; most?: number; turn?: number } = {}): Curve {
  const { y = () => 0, grid = .75, knot = 1.6, most = 2.2, turn = 7.5 } = options, loops = edges(field, box, grid);
  const longest = loops.reduce((a, b) => b.length > a.length ? b : a, []); if (longest.length < 8) throw new Error('park kit: a field has no edge in its box');
  // a knot every so many metres, moved onto the edge itself, and one smooth line through them
  const knots: Knot[] = []; let run = Infinity;
  longest.forEach((p, i) => { const q = longest[(i + longest.length - 1) % longest.length]; run += Math.hypot(p[0] - q[0], p[1] - q[1]); if (run < knot) return; run = 0; let [x, z] = p; for (let k = 0; k < 3; k++) { const e = .05, d = field(x, z), gx = (field(x + e, z) - field(x - e, z)) / (2 * e), gz = (field(x, z + e) - field(x, z - e)) / (2 * e), g = gx * gx + gz * gz || 1; x -= d * gx / g; z -= d * gz / g; } knots.push([x, z, y(x, z)]); });
  const [a, b] = [knots[0], knots[knots.length - 1]]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < knot * .6) knots.pop();
  return flow(knots, { closed: true, most, turn });
}

/** Every piece of ground that a field encloses, each with the holes in it: a deck of which a fire left islands. Its edges keep their teeth (points closer to a straight line than `thin`
 * are left out); pieces and holes of less than `least` square metres are forgotten. */
export function piecesOf(field: Field, box: Box, options: { grid?: number; thin?: number; least?: number; y?: number } = {}): { outer: Curve; holes: Curve[] }[] {
  const { grid = .6, thin = .12, least = 4, y = 0 } = options, out: { outer: Curve; holes: Curve[] }[] = [];
  const loops = edges(field, box, grid).filter(l => l.length > 5).map(l => thinned({ closed: true, points: l.map(([x, z]): Point => [x, y, z]) }, thin)).filter(c => areaOf(c) > least).sort((a, b) => areaOf(b) - areaOf(a));
  // (the largest first: whatever lies inside a piece already found, and in none of its holes, is a hole of it; an island in a hole is a piece again)
  for (const c of loops) { const [x, , z] = c.points[0], own = [...out].reverse().find(o => inside(o.outer, x, z)); if (own && !own.holes.some(h => inside(h, x, z))) own.holes.push(c); else out.push({ outer: c, holes: [] }); }
  return out;
}
