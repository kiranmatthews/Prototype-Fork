// (THE FIRST VERSION'S TOOLS, from the plan's sketch. They go when the districts have been built: works.ts and the kit have the finished ones.)
import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import type { PutOptions, Zone } from '../../parkKit/plan';
import { faced, ground, surface, tube, type Surface } from '../../parkKit/surfaces';

export type V = readonly [number, number, number];
export const plus = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const minus = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const times = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const long = (a: V): number => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V): V => { const l = long(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a: V, b: V, t: number): V => [C.lerp(a[0], b[0], t), C.lerp(a[1], b[1], t), C.lerp(a[2], b[2], t)];
export const RAD = Math.PI / 180;
/** A row of numbers that is the same every time. */
export const dice = (seed: number): (() => number) => { let s = seed >>> 0; return () => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 >>> 0; s ^= s >>> 12; return (Math.imul(s, 0x297a2d39) >>> 0) / 4294967296; }; };

/** A place to build in: an origin and three directions. `at(a, b, c)` is a metres along the first, b along the second, c along the third. */
export interface Frame { at(a: number, b: number, c?: number): V; u: V; v: V; w: V }
export const frame = (o: V, u: V, v: V, w: V): Frame => ({ at: (a, b, c = 0) => plus(plus(plus(o, u, a), v, b), w, c), u, v, w });
/** A frame on the ground that looks along a bearing: a to its right, b up, c ahead. */
export const facing = (o: V, bearing: number): Frame => { const s = Math.sin(bearing * RAD), c = Math.cos(bearing * RAD); return frame(o, [c, 0, s], [0, 1, 0], [s, 0, -c]); };

/** A smooth line through places in space, its points `step` metres apart. */
export function space(p: readonly V[], step = 1.5): Curve {
  const n = p.length, fine: V[] = [], get = (i: number): V => i < 0 ? minus(times(p[0], 2), p[1]) : i >= n ? minus(times(p[n - 1], 2), p[n - 2]) : p[i];
  for (let s = 0; s < n - 1; s++) {
    const a = get(s - 1), b = get(s), c = get(s + 1), d = get(s + 2), t1 = Math.sqrt(Math.max(1e-6, long(minus(b, a)))), t2 = t1 + Math.sqrt(Math.max(1e-6, long(minus(c, b)))), t3 = t2 + Math.sqrt(Math.max(1e-6, long(minus(d, c)))), pieces = Math.max(6, Math.ceil(long(minus(c, b)) / step * 4));
    for (let k = 0; k < pieces; k++) {
      const t = C.lerp(t1, t2, k / pieces), a1 = mix(a, b, t / t1), a2 = mix(b, c, (t - t1) / (t2 - t1)), a3 = mix(c, d, (t - t2) / (t3 - t2)), b1 = mix(a1, a2, t / t2), b2 = mix(a2, a3, (t - t1) / (t3 - t1));
      fine.push(mix(b1, b2, (t - t1) / (t2 - t1)));
    }
  }
  fine.push(p[n - 1]);
  const at = [0]; for (let i = 1; i < fine.length; i++) at.push(at[i - 1] + long(minus(fine[i], fine[i - 1])));
  const total = at[at.length - 1], count = Math.max(1, Math.round(total / step)), out: V[] = []; let k = 1;
  for (let i = 0; i <= count; i++) { const s = total * i / count; while (k < at.length - 1 && at[k] < s) k++; out.push(mix(fine[k - 1], fine[k], Math.min(1, Math.max(0, (s - at[k - 1]) / (at[k] - at[k - 1] || 1))))); }
  return { points: out, closed: false };
}

/** A block from its middle and half its three edges. */
export function block(out: Surface, c: V, x: V, y: V, z: V, ends = true): void {
  for (const [n, u, v] of [[y, z, x], [times(y, -1), x, z], [z, x, y], [times(z, -1), y, x], ...(ends ? [[x, y, z], [times(x, -1), z, y]] as const : [])] as const) {
    const f = out.positions.length / 3, m = plus(c, n), w = unit(n);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { out.positions.push(...plus(plus(m, u, a), v, b)); out.normals.push(...w); out.uvs.push(a * long(u), b * long(v)); }
    out.indices.push(f, f + 1, f + 2, f, f + 2, f + 3);
  }
}
/** A beam from place to place, `wide` across and `high`. */
export function beamTo(out: Surface, a: V, b: V, wide = .4, high = wide, ends = true): void {
  const d = times(minus(b, a), .5), s = Math.abs(unit(d)[1]) > .98 ? [1, 0, 0] as V : unit(cross(d, [0, 1, 0])), t = unit(cross(s, d));
  block(out, mix(a, b, .5), d, times(s, wide / 2), times(t, high / 2), ends);
}
export const put = (z: Zone, name: string, paint: string, make: (out: Surface) => void, o: PutOptions = {}): void => { const s = surface(); make(s); z.put(name, paint, faced(s), o); };
export const beam = (z: Zone, name: string, paint: string, a: V, b: V, wide = .4, high = wide, o: PutOptions = {}): void => put(z, name, paint, s => beamTo(s, a, b, wide, high), o);

/** A flat shape with holes, cut out of a board: drawn in a frame's first two directions, `thick` along its third (its front is at 0). */
export function plate(z: Zone, name: string, paint: { front: string; back?: string; side?: string }, f: Frame, outline: readonly (readonly [number, number])[], o: { holes?: readonly (readonly (readonly [number, number])[])[]; thick?: number } & PutOptions = {}): void {
  const { holes = [], thick = .3, ...rest } = o, flat = (l: readonly (readonly [number, number])[]): Curve => ({ closed: true, points: l.map(([a, b]) => [a, 0, b] as Point) }), filled = ground(flat(outline), holes.map(flat), { spacing: 1e3 });
  const face = (c: number, n: V): Surface => { const s = surface(); for (let i = 0; i < filled.positions.length; i += 3) { s.positions.push(...f.at(filled.positions[i], filled.positions[i + 2], c)); s.normals.push(...n); s.uvs.push(filled.positions[i], filled.positions[i + 2]); } s.indices = [...filled.indices]; return faced(s); };
  const fore = Math.max(0, -thick), aft = Math.min(0, -thick); // (thinner than nothing: it stands out of what it lies on)
  z.put(name, paint.front, face(fore, f.w), rest); z.put(name, paint.back ?? paint.front, face(aft, times(f.w, -1)), rest);
  put(z, name, paint.side ?? paint.back ?? paint.front, s => {
    [outline, ...holes].forEach((l, k) => { const area = l.reduce((v, p, i) => { const q = l[(i + 1) % l.length]; return v + p[0] * q[1] - q[0] * p[1]; }, 0), way = (area > 0 ? 1 : -1) * (k ? -1 : 1);
      l.forEach((p, i) => { const q = l[(i + 1) % l.length], m = unit(plus(times(f.u, (q[1] - p[1]) * way), f.v, (p[0] - q[0]) * way)), at = s.positions.length / 3; for (const v of [f.at(p[0], p[1], fore), f.at(q[0], q[1], fore), f.at(q[0], q[1], aft), f.at(p[0], p[1], aft)]) { s.positions.push(...v); s.normals.push(...m); s.uvs.push(0, 0); } s.indices.push(at, at + 1, at + 2, at, at + 2, at + 3); }); });
  }, rest);
}
export const round = (a: number, b: number, r: number, n = 20, from = 0, to = 360): [number, number][] => Array.from({ length: to - from >= 360 ? n : n + 1 }, (_, i) => { const q = (from + (to - from) * i / n) * RAD; return [a + Math.cos(q) * r, b + Math.sin(q) * r]; });
export const rect = (a0: number, b0: number, a1: number, b1: number): [number, number][] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];

/** A disc that stands `thick` off what it lies on: a sucker, an eye, a lamp. */
export function disc(out: Surface, c: V, normal: V, r: number, thick = .15, n = 10): void {
  const w = unit(normal), u = unit(Math.abs(w[1]) > .9 ? cross(w, [1, 0, 0]) : cross(w, [0, 1, 0])), v = cross(w, u), at = out.positions.length / 3;
  out.positions.push(...plus(c, w, thick)); out.normals.push(...w); out.uvs.push(0, 0);
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, d = plus(times(u, Math.cos(a)), v, Math.sin(a)); for (const [k, h, m] of [[.82, thick, w], [1, 0, d]] as const) { out.positions.push(...plus(plus(c, d, r * k), w, h)); out.normals.push(...unit(plus(w, m))); out.uvs.push(0, 0); } }
  for (let i = 0; i < n; i++) { const a = at + 1 + i * 2; out.indices.push(at, a, a + 2, a, a + 1, a + 2, a + 1, a + 3, a + 2); }
}

export interface ArmOptions { from: number; to: number; /** How fast it gets thinner (1: evenly). */ taper?: number; sides?: number; skin?: string; sucker?: string; /** To which side its suckers look. */ inner: (t: number, at: V, way: V) => V; every?: number; rows?: 1 | 2; bare?: readonly [number, number] }
/** A TENTACLE: a round arm along a line in space with two rows of suckers on its inner side. */
export function tentacle(z: Zone, name: string, line: Curve, o: ArmOptions, put2: PutOptions = {}): void {
  const { from, to, taper = 1, sides = 10, skin = 'kraken', sucker = 'kraken-pale', inner, every = 1.05, rows = 2, bare = [0, 1] } = o, p = line.points, at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + long(minus(p[i], p[i - 1])));
  const total = at[at.length - 1], r = (t: number): number => C.lerp(from, to, t ** taper), s = tube(line, t => r(t), sides); z.put(name, skin, s, { solid: false, ...put2 });
  const place = (d: number): [V, V] => { let k = 1; while (k < at.length - 1 && at[k] < d) k++; const t = (d - at[k - 1]) / (at[k] - at[k - 1] || 1); return [mix(p[k - 1], p[k], t), unit(minus(p[k], p[k - 1]))]; };
  put(z, `${name} suckers`, sucker, out => { for (let d = total * bare[0] + r(0) * .5; d < total * bare[1] - .3;) {
    const t = d / total, [q, way] = place(d), own = inner(t, q, way), n = unit(minus(own, times(way, own[0] * way[0] + own[1] * way[1] + own[2] * way[2]))), side = cross(way, n), R = r(t);
    for (const k of rows === 2 ? [-1, 1] : [0]) { const m = unit(plus(n, side, k * .52)); disc(out, plus(q, m, R * .97), m, R * (rows === 2 ? .4 : .55), .1 + R * .07, R > 1.6 ? 9 : R > .9 ? 7 : 6); }
    d += Math.max(.5, R * every);
  } }, { solid: false, ...put2 });
}

/** Loose boards over a hole, each a piece of its own: crooked, with gaps, a few missing. `f`: along the boards (a), across them (b), up (c). */
export function boards(z: Zone, name: string, paint: string | readonly string[], f: Frame, size: readonly [number, number], o: { wide?: number; gap?: number; missing?: number; seed?: number; lean?: number; sag?: (a: number, b: number) => number; thick?: number } & PutOptions = {}): void {
  const { wide = .95, gap = .16, missing = .12, seed = 7, lean = 3.5, sag = () => 0, thick = .16, ...rest } = o, roll = dice(seed), n = Math.round(size[1] / (wide + gap)), list = typeof paint === 'string' ? [paint] : paint, made = list.map(() => surface());
  for (let i = 0; i < n; i++) {
    const b = (i + .5) * (wide + gap) - size[1] / 2, turn = (roll() - .5) * 2 * lean * RAD, slip = (roll() - .5) * .9, l = size[0] / 2 * (.96 + roll() * .1), tilt = (roll() - .5) * .06, gone = roll() < missing, own = Math.floor(roll() * list.length); if (gone) continue;
    const x = plus(times(f.u, Math.cos(turn)), f.v, Math.sin(turn)), y = plus(times(f.v, Math.cos(turn)), f.u, -Math.sin(turn)), halves = Math.max(1, Math.round(size[0] / 5));
    for (let k = 0; k < halves; k++) { const a = -l + (k + .5) * 2 * l / halves, h0 = sag(a - l / halves, b), h1 = sag(a + l / halves, b), d = plus(times(x, l / halves), f.w, (h1 - h0) / 2); block(made[own], f.at(a * Math.cos(turn) - 0 + slip, b + a * Math.sin(turn), (h0 + h1) / 2 + thick / 2 + (roll() - .5) * .08), d, times(unit(plus(y, f.w, tilt)), wide / 2), times(f.w, thick / 2)); }
  }
  made.forEach((s, i) => z.put(name, list[i], faced(s), rest));
}

/** A broken edge from place to place: planks of one width that end where they broke. `out` says to which side they may stand out. */
export function broken(a: readonly [number, number], b: readonly [number, number], o: { wide?: number; deep?: number; seed?: number; y?: number | ((x: number, z: number) => number) } = {}): Point[] {
  const { wide = 2.2, deep = 1.6, seed = 3, y = 0 } = o, d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / wide)), u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], q = [-u[1], u[0]], roll = dice(seed), out: Point[] = [], h = (x: number, z: number): number => typeof y === 'number' ? y : y(x, z);
  for (let i = 0; i < n; i++) { const r = (roll() - .5) * 2 * deep; for (const k of [i + .02, i + .98]) { const x = a[0] + u[0] * d * k / n + q[0] * r, z = a[1] + u[1] * d * k / n + q[1] * r; out.push([x, h(x, z), z]); } }
  return out;
}

/** A sheet turned to look down: what is seen of a deck from below. */
export function under(s: Surface, by = 0): Surface { const out = surface(); out.positions = s.positions.map((v, i) => i % 3 === 1 ? v - by : v); out.normals = s.normals.map(v => -v); out.uvs = [...s.uvs]; for (let i = 0; i < s.indices.length; i += 3) out.indices.push(s.indices[i], s.indices[i + 2], s.indices[i + 1]); return out; }

export interface TrackOptions { /** Over all. */ wide?: number; every?: number; ground: (x: number, z: number) => number; deck?: string | ((s: number) => string); wood?: string | ((s: number) => string); rail?: string; /** Stretches [from, to] in metres where its deck is loose boards; where it is gone; where it has no legs. */ loose?: readonly (readonly [number, number])[]; gone?: readonly (readonly [number, number])[]; bare?: readonly (readonly [number, number])[]; lean?: number }
/** THE COASTER'S TRACK: a road along a line in space on a trestle of timber, its two rails to grind on. */
export function track(z: Zone, name: string, line: Curve, o: TrackOptions): void {
  const { wide = 5, every = 8, ground: floor, deck = 'ply', wood = 'timber-white', rail = 'rail', loose = [], gone = [], bare = [], lean = .13 } = o, at = C.distances(line), total = at[at.length - 1], h = wide / 2, within = (s: number, l: readonly (readonly [number, number])[]): boolean => l.some(([a, b]) => s >= a && s <= b);
  const dirs = C.sideways(line, 'right'), side = (s: number): readonly [V, V] => { let k = 1; while (k < at.length - 1 && at[k] < s) k++; const t = (s - at[k - 1]) / (at[k] - at[k - 1] || 1), a = dirs[k - 1], b = dirs[k]; return [C.pointAt(line, s, at), unit([C.lerp(a[0], b[0], t), 0, C.lerp(a[1], b[1], t)])]; };
  // its deck in runs, each of one paint
  const step = 2.4, n = Math.ceil(total / step), paintAt = (s: number): string => typeof deck === 'string' ? deck : deck(s), woodAt = (s: number): string => typeof wood === 'string' ? wood : wood(s), kind = (s: number): string => within(s, gone) ? '' : within(s, loose) ? `*${paintAt(s)}` : paintAt(s);
  let from = 0; const run = (a: number, b: number): void => {
    const own = kind((a + b) / 2); if (!own || b - a < .2) return; const part = C.part(line, a, b);
    if (own[0] !== '*') { z.loft(`${name} deck`, [woodAt((a + b) / 2), own, woodAt((a + b) / 2), woodAt((a + b) / 2)], part, [[h, -.35], [h, 0], [-h, 0], [-h, -.35]]); }
    else { const roll = dice(Math.round(a * 7 + 3)), s = surface(); for (let d = a + .5; d < b; d += 1.08) { if (roll() < .14) continue; const [p, r] = side(d), [q] = side(Math.min(total, d + .3)), w = unit(minus(q, p)), turn = (roll() - .5) * .34, x = unit(plus(r, w, turn)), y = unit(plus(w, r, -turn)); block(s, plus(plus(p, [0, -.08 + (roll() - .5) * .2, 0]), r, (roll() - .5) * .7), plus(times(x, h * (.9 + roll() * .2)), [0, (roll() - .5) * .5, 0]), [0, .09, 0], times(y, .43)); } z.put(`${name} loose boards`, own.slice(1), faced(s)); }
    for (const e of [-1, 1]) { const l: Curve = { closed: false, points: C.offset(part, h - .32, e < 0 ? 'left' : 'right').points.map(p => [p[0], p[1] + .12, p[2]] as Point) }; z.rail(l, { bare: true, name: `${name} rail` }); z.tube(`${name} rails`, rail, C.thinned(l, .03), .1, { sides: 4, solid: false }); }
  };
  for (let i = 1; i <= n; i++) { const a = (i - .5) * total / n, b = (i + .5) * total / n; if (i === n || kind(a) !== kind(b)) { run(from, i * total / n); from = i * total / n; } }
  // its legs: a bent every few metres, leaning out, a cross in each storey, and beams from bent to bent
  const bents = Math.max(1, Math.round(total / every)), wooden = new Map<string, Surface>(), to = (s: number): Surface => { const k = woodAt(s); let own = wooden.get(k); if (!own) wooden.set(k, own = surface()); return own; };
  let last: { l: V[]; r: V[] } | null = null;
  for (let i = 0; i <= bents; i++) {
    const s = total * i / bents; if (within(s, gone) || within(s, bare)) { last = null; continue; }
    const [p, r] = side(s), g = floor(p[0], p[2]), tall = p[1] - g; if (tall < 1.2) { last = null; continue; }
    const out = to(s), leg = (e: number, d: number): V => plus([p[0], p[1] - .3 - d, p[2]], r, e * (h - .35 + d * lean)), storeys = Math.max(1, Math.round(tall / 6)), l: V[] = [], q: V[] = [];
    for (const e of [-1, 1]) beamTo(out, leg(e, 0), leg(e, tall + .4), .42, .42, false);
    for (let k = 0; k <= storeys; k++) { const d = (tall - .3) * k / storeys; l.push(leg(-1, d)); q.push(leg(1, d)); if (k < storeys) beamTo(out, leg(-1, d), leg(1, d), .32, .32, false); if (k) { beamTo(out, leg(-1, (tall - .3) * (k - 1) / storeys), leg(1, d), .22, .22, false); beamTo(out, leg(1, (tall - .3) * (k - 1) / storeys), leg(-1, d), .22, .22, false); } }
    if (last) for (const [a, b] of [[last.l, l], [last.r, q]]) for (let k = 0; k < Math.min(a.length, b.length) - 1; k++) { beamTo(out, a[k], b[k], .26, .26, false); }
    last = { l, r: q };
  }
  for (const [paint, s] of wooden) z.put(`${name} legs`, paint, faced(s), { solid: false });
}

/** A ball, or as much of it as is asked for. */
export const ball = (r: number, from = -90, to = 90, n = 7): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * RAD; return [Math.max(0, Math.cos(a) * r), Math.sin(a) * r] as [number, number]; });

/** (what is burnt is burnt by where it stands, in the picture: a thing has one paint) */
export const by = <A>(_x: number, _z: number, whole: A, ..._burnt: A[]): A => whole;
export const DECKS = ['deck', 'deck', 'deck'] as const, WOOD = ['timber-white', 'timber-white', 'timber-white'] as const;
/** What has come down. */
export interface State { wheel?: boolean; tower?: boolean; arm?: boolean; front?: boolean; map?: boolean }
