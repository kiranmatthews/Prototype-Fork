import { curve, type Curve, type Point } from './curves';
import { fill } from './fill';
import { faced, surface, type Surface } from './surfaces';

// PARK KIT: small solids.
//
// What a prop is put together from: blocks, balls, rings, flat cut-outs, and a way to turn and shift any surface of the kit. Each is a loose surface about
// the origin; `z.put(name, paint, moved(shape, …), options)` puts it down. Bars and bodies of revolution are `tube` and `turned` (surfaces.ts), single
// boards `plank` (boards.ts).

type Three = readonly [number, number, number];
const RAD = Math.PI / 180;

export interface Move {
  /** How many times its size, or along each axis. */
  size?: number | Three;
  /** Degrees about X, then Y, then Z, by the right hand (about +X what looks up comes to look south, about +Y south goes east, about +Z east goes up). */
  turn?: Three;
  at?: Three;
}
/** The same surface, sized, then turned, then shifted. (A size below nothing along one axis mirrors it.) */
export function moved(s: Surface, { size = 1, turn = [0, 0, 0], at = [0, 0, 0] }: Move): Surface {
  const [sx, sy, sz] = typeof size === 'number' ? [size, size, size] : size, [cx, cy, cz] = turn.map(a => Math.cos(a * RAD)), [kx, ky, kz] = turn.map(a => Math.sin(a * RAD));
  const spin = (x: number, y: number, z: number): [number, number, number] => { [y, z] = [y * cx - z * kx, y * kx + z * cx]; [x, z] = [x * cy + z * ky, -x * ky + z * cy]; [x, y] = [x * cz - y * kz, x * kz + y * cz]; return [x, y, z]; };
  const out = surface(), p = s.positions, n = s.normals; out.uvs = [...s.uvs];
  for (let i = 0; i < p.length; i += 3) { const q = spin(p[i] * sx, p[i + 1] * sy, p[i + 2] * sz), m = spin((n[i] ?? 0) / sx, (n[i + 1] ?? 0) / sy, (n[i + 2] ?? 0) / sz), l = Math.hypot(...m) || 1; out.positions.push(q[0] + at[0], q[1] + at[1], q[2] + at[2]); out.normals.push(m[0] / l, m[1] / l, m[2] / l); }
  if (sx * sy * sz < 0) for (let t = 0; t < s.indices.length; t += 3) out.indices.push(s.indices[t], s.indices[t + 2], s.indices[t + 1]); else out.indices = [...s.indices];
  return out;
}
/** A line, moved the same way. */
export const movedLine = (c: Curve, m: Move): Curve => { const s = surface(); s.positions = c.points.flat(); s.normals = s.positions.map(() => 0); const p = moved(s, m).positions; return { closed: c.closed, points: c.points.map((_, i): Point => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]) }; };

/** A block on the origin: so wide (X), high (Y) and deep (Z), standing on y 0. `taper` makes its top so many times as wide and deep as its foot. Its underside is left open unless it is `closed`. */
export function block([w, h, d]: Three, { taper = 1, closed = false }: { taper?: number | readonly [number, number]; closed?: boolean } = {}): Surface {
  const s = surface(), [tx, tz] = typeof taper === 'number' ? [taper, taper] : taper, c = (x: number, y: number, z: number): Three => [x * w / 2 * (y ? tx : 1), y * h, z * d / 2 * (y ? tz : 1)];
  const quad = (a: Three, b: Three, q: Three, e: Three, u: number, v: number): void => { const first = s.positions.length / 3, x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = e[0] - a[0], y2 = e[1] - a[1], z2 = e[2] - a[2], m = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2], l = Math.hypot(...m) || 1; for (const r of [a, b, q, e]) { s.positions.push(...r); s.normals.push(m[0] / l, m[1] / l, m[2] / l); } s.uvs.push(0, 0, u, 0, u, v, 0, v); s.indices.push(first, first + 1, first + 2, first, first + 2, first + 3); };
  quad(c(-1, 0, 1), c(1, 0, 1), c(1, 1, 1), c(-1, 1, 1), w, h); quad(c(1, 0, -1), c(-1, 0, -1), c(-1, 1, -1), c(1, 1, -1), w, h); quad(c(1, 0, 1), c(1, 0, -1), c(1, 1, -1), c(1, 1, 1), d, h); quad(c(-1, 0, -1), c(-1, 0, 1), c(-1, 1, 1), c(-1, 1, -1), d, h); quad(c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1), c(-1, 1, -1), w, d);
  if (closed) quad(c(-1, 0, -1), c(1, 0, -1), c(1, 0, 1), c(-1, 0, 1), w, d);
  return s;
}

/** A ball about the origin, or an egg with a radius along each axis. `from` and `to` cut it off below and above (−1 is its lowest point, 1 its highest). */
export function ball(radius: number | Three, { sides = 10, rings = 6, from = -1, to = 1 }: { sides?: number; rings?: number; from?: number; to?: number } = {}): Surface {
  const s = surface(), [rx, ry, rz] = typeof radius === 'number' ? [radius, radius, radius] : radius, low = Math.asin(from), high = Math.asin(to);
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= sides; i++) { const a = low + (high - low) * j / rings, b = i / sides * Math.PI * 2, x = Math.cos(a) * Math.cos(b), y = Math.sin(a), z = Math.cos(a) * Math.sin(b), l = Math.hypot(x / rx, y / ry, z / rz) || 1; s.positions.push(x * rx, y * ry, z * rz); s.normals.push(x / rx / l, y / ry / l, z / rz / l); s.uvs.push(b * rx, a * ry); }
  const w = sides + 1; for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; if (j || from > -1) s.indices.push(a, c, b); if (j < rings - 1 || to < 1) s.indices.push(b, c, d); }
  return faced(s);
}

/** A ring about the Y axis: `radius` to the middle of its bar, `bar` the bar's own radius. (A round window's frame, a wheel's rim, a life belt: turn it by 90 about X to stand it up.) */
export function ring(radius: number, bar: number, { sides = 20, round = 6 }: { sides?: number; round?: number } = {}): Surface {
  const s = surface(); for (let i = 0; i <= sides; i++) for (let j = 0; j <= round; j++) { const a = i / sides * Math.PI * 2, b = j / round * Math.PI * 2, c = Math.cos(b), out = radius + bar * c; s.positions.push(Math.cos(a) * out, bar * Math.sin(b), Math.sin(a) * out); s.normals.push(Math.cos(a) * c, Math.sin(b), Math.sin(a) * c); s.uvs.push(a * radius, b * bar); }
  const w = round + 1; for (let i = 0; i < sides; i++) for (let j = 0; j < round; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; s.indices.push(a, b, c, b, d, c); }
  return faced(s);
}

/** Something cut out of a sheet: `outline` is its shape as one looks at it from the south ([across, up], in either direction round), `thick` the sheet. Its front looks south and lies
 * at z 0. Holes are cut the same way. It comes as its front, its cut edge and its back, to be painted apart (a flat of a stage set shows bare timber behind). */
export function cutout(outline: readonly (readonly [number, number])[], thick: number, holes: readonly (readonly (readonly [number, number])[])[] = []): { front: Surface; edge: Surface; back: Surface } {
  // (it is filled as a floor is, on a plan whose south is its down)
  const flat = (list: readonly (readonly [number, number])[]): Curve => curve(list.map(([x, y]): Point => [x, 0, -y]), true), { points, triangles } = fill(flat(outline), holes.map(flat), { spacing: 1e3 }), front = surface(), back = surface(), edge = surface();
  for (const [x, , z] of points) { front.positions.push(x, -z, 0); front.normals.push(0, 0, 1); front.uvs.push(x, -z); back.positions.push(x, -z, -thick); back.normals.push(0, 0, -1); back.uvs.push(x, -z); }
  for (let t = 0; t < triangles.length; t += 3) { const [a, b, c] = [triangles[t], triangles[t + 1], triangles[t + 2]], p = front.positions, turn = (p[b * 3] - p[a * 3]) * (p[c * 3 + 1] - p[a * 3 + 1]) - (p[b * 3 + 1] - p[a * 3 + 1]) * (p[c * 3] - p[a * 3]); if (turn > 0) { front.indices.push(a, b, c); back.indices.push(a, c, b); } else { front.indices.push(a, c, b); back.indices.push(a, b, c); } }
  for (const [k, list] of [outline, ...holes].entries()) {
    const n = list.length, way = Math.sign(list.reduce((v, [x, y], i) => { const [u, w] = list[(i + 1) % n]; return v + x * w - u * y; }, 0)) * (k ? -1 : 1); let run = 0;
    for (let i = 0; i < n; i++) {
      const [x0, y0] = list[i], [x1, y1] = list[(i + 1) % n], l = Math.hypot(x1 - x0, y1 - y0); if (l < 1e-6) continue; const nx = (y1 - y0) / l * way, ny = -(x1 - x0) / l * way, first = edge.positions.length / 3;
      edge.positions.push(x0, y0, 0, x1, y1, 0, x1, y1, -thick, x0, y0, -thick); for (let q = 0; q < 4; q++) edge.normals.push(nx, ny, 0); edge.uvs.push(run, 0, run + l, 0, run + l, thick, run, thick); run += l;
      if (way > 0) edge.indices.push(first, first + 2, first + 1, first, first + 3, first + 2); else edge.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  return { front, edge, back };
}

/** A line that hangs between two places, `sag` metres lower in its middle than straight across. */
export const sagging = (a: Three, b: Three, sag: number, steps = 8): Curve => curve(Array.from({ length: steps + 1 }, (_, i): Point => { const t = i / steps; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; }));

// ---- in space -------------------------------------------------------------------------------------------------------

const between3 = (a: Three, b: Three, t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], far = (a: Three, b: Three): number => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
/** A smooth line through places in space, its points about `step` metres apart as one goes along it: it may stand on end, or loop. (`spline` and `flow` go by the plan alone.) */
export function space(places: readonly Three[], step = 1.2): Curve {
  const p = places, n = p.length, fine: Three[] = [], get = (i: number): Three => i < 0 ? between3(p[0], p[1], -1) : i >= n ? between3(p[n - 1], p[n - 2], -1) : p[i];
  for (let s = 0; s + 1 < n; s++) { // (knots spaced by the root of their distance: no loops and no cusps, however unevenly they lie)
    const a = get(s - 1), b = get(s), c = get(s + 1), d = get(s + 2), t1 = Math.sqrt(Math.max(1e-6, far(a, b))), t2 = t1 + Math.sqrt(Math.max(1e-6, far(b, c))), t3 = t2 + Math.sqrt(Math.max(1e-6, far(c, d))), pieces = Math.max(6, Math.ceil(far(b, c) / step * 4));
    for (let k = 0; k < pieces; k++) { const t = t1 + (t2 - t1) * k / pieces, a1 = between3(a, b, t / t1), a2 = between3(b, c, (t - t1) / (t2 - t1)), a3 = between3(c, d, (t - t2) / (t3 - t2)); fine.push(between3(between3(a1, a2, t / t2), between3(a2, a3, (t - t1) / (t3 - t1)), (t - t1) / (t2 - t1))); }
  }
  fine.push(p[n - 1]); const at = [0]; for (let i = 1; i < fine.length; i++) at.push(at[i - 1] + far(fine[i - 1], fine[i]));
  const total = at[at.length - 1], count = Math.max(1, Math.round(total / step)), out: Point[] = []; let k = 1;
  for (let i = 0; i <= count; i++) { const s = total * i / count; while (k < at.length - 1 && at[k] < s) k++; out.push(between3(fine[k - 1], fine[k], Math.min(1, Math.max(0, (s - at[k - 1]) / (at[k] - at[k - 1] || 1))))); }
  return { points: out, closed: false };
}

/** A beam from place to place, four-sided, `wide` across and `high`; its ends are closed unless told. */
export function beam(from: Three, to: Three, wide: number, high = wide, ends = true): Surface {
  const s = surface(), l = far(from, to) || 1, d = between3([0, 0, 0], [to[0] - from[0], to[1] - from[1], to[2] - from[2]], 1 / l), upright = Math.abs(d[1]) > .985, side0 = upright ? [1, 0, 0] as const : [-d[2], 0, d[0]] as const, q = Math.hypot(...side0), u = side0.map(v => v / q) as [number, number, number], v = [u[1] * d[2] - u[2] * d[1], u[2] * d[0] - u[0] * d[2], u[0] * d[1] - u[1] * d[0]];
  const c = (end: Three, a: number, b: number): Three => [0, 1, 2].map(i => end[i] + u[i] * a * wide / 2 + v[i] * b * high / 2) as [number, number, number];
  const quad = (a: Three, b: Three, e: Three, f: Three, m: readonly number[], x: number, y: number): void => { const first = s.positions.length / 3; for (const r of [a, b, e, f]) { s.positions.push(...r); s.normals.push(...m); } s.uvs.push(0, 0, x, 0, x, y, 0, y); s.indices.push(first, first + 1, first + 2, first, first + 2, first + 3); }, back = (m: readonly number[]): number[] => m.map(w => -w);
  quad(c(from, 1, -1), c(to, 1, -1), c(to, 1, 1), c(from, 1, 1), u, l, high); quad(c(to, -1, -1), c(from, -1, -1), c(from, -1, 1), c(to, -1, 1), back(u), l, high); quad(c(from, 1, 1), c(to, 1, 1), c(to, -1, 1), c(from, -1, 1), v, l, wide); quad(c(to, 1, -1), c(from, 1, -1), c(from, -1, -1), c(to, -1, -1), back(v), l, wide);
  if (ends) { quad(c(to, 1, -1), c(to, -1, -1), c(to, -1, 1), c(to, 1, 1), d, wide, high); quad(c(from, -1, -1), c(from, 1, -1), c(from, 1, 1), c(from, -1, 1), back(d), wide, high); }
  return faced(s);
}

/** A round that lies on something and stands a little off it (a sucker, an eye, a lamp): its middle, the way it looks, how large and how thick it is. Without its `skirt` it is
 * only its face, at a quarter of the cost: enough where nobody looks at it from the side. */
export function disc(at: Three, way: Three, radius: number, thick = .1, sides = 10, skirt = true): Surface {
  const s = surface(), l = Math.hypot(...way) || 1, w = way.map(v => v / l) as [number, number, number], o: Three = Math.abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0], c = [w[1] * o[2] - w[2] * o[1], w[2] * o[0] - w[0] * o[2], w[0] * o[1] - w[1] * o[0]], q = Math.hypot(...c), u = c.map(v => v / q), v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
  if (!skirt) { for (let i = 0; i < sides; i++) { const a = i / sides * Math.PI * 2; s.positions.push(...at.map((p, k) => p + (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * radius + w[k] * thick)); s.normals.push(...w); s.uvs.push(Math.cos(a), Math.sin(a)); } for (let i = 1; i + 1 < sides; i++) s.indices.push(0, i, i + 1); return faced(s); }
  s.positions.push(...at.map((p, i) => p + w[i] * thick)); s.normals.push(...w); s.uvs.push(0, 0);
  for (let i = 0; i <= sides; i++) { const a = i / sides * Math.PI * 2, d = u.map((p, k) => p * Math.cos(a) + v[k] * Math.sin(a)); for (const [r, h, m] of [[.84, thick, w], [1, 0, d.map((p, k) => p + w[k] * .5)]] as const) { const e = Math.hypot(...m) || 1; s.positions.push(...at.map((p, k) => p + d[k] * radius * r + w[k] * h)); s.normals.push(...m.map(p => p / e)); s.uvs.push(Math.cos(a) * r, Math.sin(a) * r); } }
  for (let i = 0; i < sides; i++) { const a = 1 + i * 2; s.indices.push(0, a, a + 2, a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  return faced(s);
}
/** A surface seen from its other side: what is seen of a deck from below, of a bowl from outside. `lower` shifts it down. */
export function flipped(s: Surface, lower = 0): Surface { const out = surface(); out.positions = s.positions.map((v, i) => i % 3 === 1 ? v - lower : v); out.normals = s.normals.map(v => -v); out.uvs = [...s.uvs]; for (let i = 0; i < s.indices.length; i += 3) out.indices.push(s.indices[i], s.indices[i + 2], s.indices[i + 1]); return out; }
