// Bigger pieces for the Rolling Bones grey box, built from kit.mjs: cliffs, passages, columns, pipes with a painted
// line, marks on the road. They began as Ripcord River's; the colours are the night's.
import { GLOW, Body, range, rad, clamp, lerp, smooth, hash, shade, mix, n2 } from './kit.mjs';

export const PAL = {
  // the road and what is built of the same stone: bone, paler where he rides
  bone: '#e9dfc8', boneDark: '#cbbfa6', ivory: '#f3ecdb', wet: '#b9b6c6', ash: '#8f8a99',
  // the night around it
  slate: '#5b5680', slateDark: '#3b3659', rock: '#322e4d', rockDark: '#221f38', deep: '#0b1226', water: '#141d38', dark: '#120f1f', violet: '#6b5a9c', plum: '#4a3a63', moss: '#4d6a5c', mossDark: '#33493f',
  // what means something
  warn: '#ff4a36', white: '#fbf7ec', line: '#ff8a2e', safe: '#ffd23f', grind: '#ffd23f', bolt: '#7df3ff',
  // light
  lamp: '#ffb765', fire: '#ff7a1c', ember: '#c43a12', moon: '#dfe8ff',
  // names the older pieces use
  sand: '#e9dfc8', sandDark: '#cbbfa6', stone: '#5b5680', stoneDark: '#3b3659', cream: '#cbbfa6', tealPale: '#d6d2e0', teal: '#5b5680', tealDark: '#3b3659', brick: '#6b4a63', brickDark: '#4a3246', wood: '#6b5348', woodDark: '#443430', foam: '#c9d6ee', leaf: '#4d6a5c', leafDark: '#33493f', leafPale: '#7d9a7a', soil: '#4b4156', trunk: '#54443f', cord: '#ff4a36',
};
for (const [name, share] of [['warn', .75], ['white', .5], ['line', .7], ['safe', .7], ['bolt', .9], ['lamp', .95], ['fire', .95]]) GLOW.set(PAL[name], share);

/** A point in the frame of a station: r metres right, y absolute, f metres forward. */
export const loc = (c, s, r, y, f = 0) => { const p = c.plan.at(s), a = rad(p.h); return [p.x + Math.cos(a) * r + Math.sin(a) * f, y, p.z + Math.sin(a) * r - Math.cos(a) * f]; };
/** Box in the frame of a station: centre right/up/forward, size right/up/forward. */
export const lbox = (body, c, s, [r, y, f], size, color, o = {}) => body.box(loc(c, s, r, y, f), size, c.yaw(s) + (o.yaw ?? 0), color, o);
/** Unit vectors of a station's frame, for turn axes. */
export const axisRight = (c, s) => { const a = rad(c.plan.at(s).h); return [n2(Math.cos(a)), 0, n2(Math.sin(a))]; };
export const axisForward = (c, s) => { const a = rad(c.plan.at(s).h); return [n2(Math.sin(a)), 0, n2(-Math.cos(a))]; };
/** Cue zone across the course at a station. */
export const gateZone = (c, s, w = 40, h = 40, d = 3, y) => { const p = loc(c, s, 0, y ?? c.y(s) + h / 2 - 6); return [n2(p[0]), n2(p[1]), n2(p[2]), w, h, d, c.yaw(s)]; };

/** A pipe laid along the course: two transitions with a flat between, its floor flush with the road. */
export function pipe(c, name, a, b, { half = 5, rise = 4.5, deck = 2.4, color = PAL.tealPale, ds = 3, extra = {} } = {}) {
  c.floors.push({ a, b, at: () => [-half - rise - deck, half + rise + deck] }); const S = range(a, b, ds), o = c.p(a, 0); const pts = S.map(s => { const p = c.p(s, 0); return [n2(p[0] - o[0]), n2(p[2] - o[2]), 0, n2(p[1] - o[1])]; });
  // The hang keeps to its own wall: without the lock, a stick still held to the wall after the landing carries him off over the side.
  return c.put({ t: 'vertramp', vkind: 'half', p: o, pts, rise, w: half, arc: 90, deck, hangLock: true, tex: 'solid', color, ...extra, nm: name });
}

/** Both ends of a pipe: the walls and the deck rise out of the floor over `lead` metres before it and run out again over `tail` metres after it,
 *  and a plate closes the hollow under the curve. A rider who is still high on the wall rolls down to the road, and nobody sees under it.
 *  The way in reaches the height of the deck `early` metres inside the coping: whoever comes in right on the coping would otherwise slip under the deck, where there is no floor. */
export function pipeEnds(c, name, a, b, { half = 5, rise = 4.5, deck = 2.4, lead = 8, tail = 6, early = .3, color = PAL.tealPale } = {}) {
  for (const e of [-1, 1]) c.sides.push({ a: a - lead, b: b + tail, side: e, at: () => e * (half + rise + .55), seen: true }); // the course boundary keeps him near the coping: the outer half of the deck leads nowhere
  const wall = u => { const x = Math.max(0, Math.abs(u) - half); return x >= rise ? rise : rise - Math.sqrt(rise * rise - x * x); }, up = u => wall(Math.abs(u) > half + .6 ? Math.abs(u) + early : Math.abs(u)), w = half + rise + deck, end = new Body(`${name}: end plate`, { color: shade(color, -.2) });
  for (const [p, q, k, f, cols] of [[a - lead, a, s => smooth((s - a + lead) / lead), up, 16], [b, b + tail, s => 1 - smooth((s - b) / tail), wall, 12]]) { if (q - p < .5) continue;
    for (const e of [-1, 1]) c.ground(`${name}: ${p < a ? 'run-in' : 'run-out'}`, p, q, { edge: () => e < 0 ? [-w, -half + .1] : [half - .1, w], y: (s, u) => c.y(s, u) + .015 + f(u) * k(s), cols, ds: 1, depth: s => c.y(s, 0) - .8, color: shade(color, -.07), caps: p < a, front: false, extra: { edgeGrinding: false } }); }
  for (const [s, d] of [[a, -1], [b, 1]]) for (const e of [-1, 1]) { const n = 7, y0 = c.y(s, 0, d > 0), at = i => half + i / n * rise, P = (u, y) => loc(c, s, e * u, y0 + y, d * -.03); for (let i = 0; i < n; i++) end.quad(P(at(i), -1), P(at(i), wall(at(i)) - .02), P(at(i + 1), wall(at(i + 1)) - .02), P(at(i + 1), -1)); end.quad(P(half + rise, -1), P(half + rise, rise - .02), P(w, rise - .02), P(w, -1)); }
  return c.put(end.emit({ doubleSided: true }));
}
/** Tree of the ending: a flared trunk with a stacked crown. */
export function tree(trunks, crowns, [x, y, z], h, r, seed, { crown = 5.5, leaf = PAL.leaf, lean = 0, tiers = 3, base = PAL.trunk } = {}) {
  const dx = (hash(seed, 'x') - .5) * lean * 2, dz = (hash(seed, 'z') - .5) * lean * 2, bark = shade(base, (hash(seed, 'b') - .5) * .2);
  trunks.drum([x, y - .6, z], r * 1.7, r, 1.8, 7, shade(bark, -.08), { turn: hash(seed) }); trunks.drum([x, y + 1.2, z], r, r * .62, h - 1.2, 7, bark, { turn: hash(seed), dx, dz });
  for (let i = 0; i < 3; i++) { const a = hash(seed, 'r', i) * 6.28; trunks.box([x + Math.cos(a) * r * 1.5, y + .15, z + Math.sin(a) * r * 1.5], [r * 1.9, .9, r * .7], -a * 180 / Math.PI, shade(bark, -.12)); }
  for (let i = 0; i < tiers; i++) { const t = i / Math.max(1, tiers - 1), w = crown * (1 - t * .38) * (.86 + hash(seed, 'w', i) * .3), off = crown * .34 * (1 - t); crowns.blob([x + dx + (hash(seed, 'ox', i) - .5) * 2 * off, y + h - crown * .25 + i * crown * .52, z + dz + (hash(seed, 'oz', i) - .5) * 2 * off], [w, w * .55, w], shade(mix(leaf, PAL.leafPale, t * .45), (hash(seed, 'l', i) - .5) * .16), `${seed}${i}`, .14); }
}

/** Arrow heads on the ground pointing down-course (or along `bend`). */
export function chevrons(c, name, stations, u, { size = 1.6, color = PAL.safe, side = 0 } = {}) {
  const polys = []; for (const s of stations) { const v = typeof u === 'function' ? u(s) : u, k = size, L = side ? [[0, -k * .5 * side], [k * .5, 0], [0, k * .5 * side]] : null;
    if (side) polys.push([[s - k * .7, v - side * k * .5], [s - k * .25, v - side * k * .5], [s, v + side * k * .5], [s - k * .45, v + side * k * .5]], [[s, v + side * k * .5], [s - k * .45, v + side * k * .5], [s - k * .7 + k * .9, v - side * k * .5], [s + k * .65, v - side * k * .5]]);
    else polys.push([[s, v], [s - k * .8, v - k], [s - k * .35, v - k], [s + k * .45, v]], [[s, v], [s + k * .45, v], [s - k * .35, v + k], [s - k * .8, v + k]]); }
  c.decal(name, polys, color, { extra: { depthBias: -1 } });
}

/** Banded hazard edge: a strip along the brink of a gap or a ledge. */
export const lip = (c, name, s, u0, u1, color = PAL.warn, w = .7, extra) => c.decal(name, [[[s - w, u0], [s, u0], [s, u1], [s - w, u1]]], color, { y: (q, u) => c.y(q, u, true), extra: { depthBias: -1, ...extra } });
/** Three red bars before a gap or a sill that he has to hop: he lets go of Jump at the last one. Red on the road means this and nothing else.
 *  An ollie carries him 15 m at 24 m/s, so over 8 m of nothing it may start from 8 m before the edge up to the edge: the last bar stands where letting go is right already. */
export function hopBars(c, name, s, u0, u1, { at = [20, 13.5, 7], extra } = {}) {
  const n = Math.max(1, Math.round((u1 - u0) / 2.6)), polys = at.flatMap((d, i) => Array.from({ length: n }, (_, k) => { const a = lerp(u0, u1, k / n), b = lerp(u0, u1, (k + 1) / n), w = .7 + i * .25; return [[s - d, a], [s - d + w, a], [s - d + w, b], [s - d, b]]; }));
  c.decal(name, polys, PAL.warn, { extra: { depthBias: -1, ...extra } });
}
/** Yellow collars round a rail: the game draws every rail in the same grey steel, and yellow says that it can be ridden. `P` in the world. */
export function collars(c, name, P, { every = 4, size = .27, color = PAL.grind } = {}) {
  const b = new Body(name, { color }); let next = every / 2, run = 0;
  for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i], d = q.map((v, k) => v - p[k]), L = Math.hypot(...d); for (; next < run + L; next += every) { const t = (next - run) / L; b.box(p.map((v, k) => v + d[k] * t), [size, size, .5], Math.atan2(-d[0], -d[2]) * 180 / Math.PI, color, { tilt: Math.atan2(d[1], Math.hypot(d[0], d[2])) * 180 / Math.PI }); } run += L; }
  c.put(b.emit({ solid: false }));
}
/** A small ramp beside the lane, its top `w` wide, rising `h` metres from station a to b. Orange, because it throws him.
 *  Its flanks slope like a mound's: a ramp with upright sides stops whoever rides half beside it, whatever its nose looks like. */
export function sideRamp(c, name, a, b, u, h, { w = 2.6, flank = 1.65, color = PAL.line, extra } = {}) {
  const rise = s => h * (s - a) / (b - a), g = s => w / 2 + rise(s) * flank;
  c.ground(name, a, b, { edge: s => [u - g(s) - .05, u + g(s) + .05], y: (s, q) => c.y(s, q) - .05 + Math.min(rise(s), Math.max(0, g(s) - Math.abs(q - u)) / flank), cols: 9, color, sideColor: PAL.stoneDark, depth: 1.4, ds: .85, front: false, extra });
}
export { Body };

/** A block in the lane made of smaller blocks: solid to a rider, blown apart by the boulder.
 * Its two front corners are cut back like a bridge pier's, so that a brush past it slides off; only a square hit throws him. */
export function rubble(c, name, s, u, [w, h, d], { color = PAL.stoneDark, split, yaw = 0, burst = 15, y, sink = .5, quake = .08, nose = true, extra = {} } = {}) {
  c.note('block', `${name} ${Math.round(s)}`, s - d / 2, s + d / 2, u - w / 2, u + w / 2, { h });
  const [nx, ny, nz] = split ?? [Math.max(1, Math.round(w / 1.9)), Math.max(1, Math.round(h / 1.5)), Math.max(1, Math.round(d / 2))], b = new Body(name, { color }), H = h + sink, part = c.relief.part(s);
  const foot = (r, f) => (y ?? c.relief.of(part, s + f, u + r)) - sink; // every stack stands on the road under it, so a row across a banked bend is as high at one end as at the other
  const a = rad(yaw), C = Math.cos(a), Q = Math.sin(a), [ox, , oz] = loc(c, s, u, 0), R = axisRight(c, s), F = axisForward(c, s), N = nose ? Math.min(1.15, w * .3) : 0, L = Math.min(N * 1.5, d * .8);
  const world = ([r, f]) => { const x = r * C + f * Q, z = f * C - r * Q; return [ox + R[0] * x + F[0] * z, oz + R[2] * x + F[2] * z]; };
  const cut = (ring, e) => { const depth = ([r, f]) => (w / 2 - e * r) / N + (d / 2 + f) / L - 1, out = []; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], m = depth(p), n = depth(q); if (m >= 0) out.push(p); if (m * n < 0) { const t = m / (m - n); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }); return out; };
  const area = ring => Math.abs(ring.reduce((m, p, i) => { const q = ring[(i + 1) % ring.length]; return m + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const r0 = (i / nx - .5) * w, r1 = r0 + w / nx, f0 = (k / nz - .5) * d, f1 = f0 + d / nz; let ring = [[r0, f0], [r1, f0], [r1, f1], [r0, f1]]; if (N) for (const e of [-1, 1]) ring = cut(ring, e); if (ring.length < 3 || area(ring) < .06) continue; const base = foot(ring.reduce((m, p) => m + p[0], 0) / ring.length * C, ring.reduce((m, p) => m + p[1], 0) / ring.length); ring = ring.map(world);
    for (let j = 0; j < ny; j++) b.prism(ring, base + j * H / ny, base + (j + 1) * H / ny, shade(color, (hash(name, i, j, k) - .5) * .14 + (j === ny - 1 ? .06 : 0)), { capBottom: true }); }
  return c.put(b.emit({ solid: true, cue: { by: 'boulder', burst, quake, dust: 1.2 }, ...extra }));
}
/** Crates in a row, wall or stack: [ds, du, level] on the crate grid. */
export const crates = (c, s, u, list, { kind = 'wood', y } = {}) => { list.forEach(([ds, du, k = 0, kd], i) => c.crate(s + ds * 1.18, u + du * 1.18, { kind: kd ?? kind, lift: k * 1.16, y: y ?? c.y(s, u), nm: `Boxes at ${Math.round(s - c.start)} m: ${i + 1}` })); };

/** The measured ride up a wall at chase speed on a 5 % fall: metres from the turn-in, metres out, height over the pipe floor. */
export const CARVE = [[0, .05, 0], [2.7, .34, 0], [4.8, .88, 0], [6.8, 1.67, 0], [8.7, 2.69, 0], [10.4, 3.91, 0], [12.1, 5.17, 0], [13.9, 6.4, .24], [15.6, 7.49, .75], [17.5, 8.32, 1.48], [19.3, 8.84, 2.19], [21.3, 9.18, 2.86], [23.4, 9.34, 3.37], [25.5, 9.43, 3.76], [27.7, 9.45, 4.03]];
/** The box line of a pipe: a stripe that bends up the wall under boxes which only a hang reaches, fruit along it, and what waits on the coping after it.
 * `aside`: the line begins so far from the middle, where something else lies on the road.
 * `pop` hangs some higher, where only a hang popped at the lip goes; red bars under the lip say when to let go of Jump. `lead` puts a box where the line leaves the middle and one at the foot of the wall, `run` is how far before the turn the strip on the floor begins: boxes are followed by instinct, paint has to be believed. A second line from the same place takes `first: false`, or two pieces of fruit hang in one spot. */
export function boxLine(ctx, name, s0, side, { boxes = [38.4, 41.4, 44.4], kinds = [], lift = 7.55, color = PAL.line, bot = true, pop = false, lead = false, run = 9, stay = 60, first = true, aside = 0, half = 5, rise = 4.5 } = {}) {
  const c = ctx.c, floor = s => c.y(s, 0), at = ([ds, u, h], k = 0) => { const [x, z] = c.plan.world(s0 + ds, side * u); return [x, floor(s0 + ds) + h + k, z]; };
  // Ribbon laid on floor and wall: each cross-section is square to the ride and lies in the surface.
  const b = new Body(name, { color }), pts = CARVE.map(([ds, u, h]) => [ds, Math.max(u, aside && aside + ds * .06), h]), normal = u => { const e = clamp((u - half) / rise, 0, .999), a = Math.asin(e); return u <= half ? [0, 1] : [-Math.sin(a), Math.cos(a)]; };
  for (let i = 0; i < pts.length - 1; i++) {
    if (i % 3 === 2 && i < pts.length - 4) continue; // dashes
    const A = pts[i], B = pts[i + 1], w = lerp(.55, .85, i / pts.length), q = P => { const n = normal(P[1]), next = P === A ? B : P, prev = P === A ? A : A, ds = next[0] - prev[0], du = next[1] - prev[1], dh = next[2] - prev[2], l = Math.hypot(ds, du, dh); const t = [ds / l, du / l, dh / l], m = [t[1] * n[1] - t[2] * n[0], -t[0] * n[1], t[0] * n[0]]; return [-1, 1].map(e => at([P[0] + m[0] * w * e, P[1] + m[1] * w * e + n[0] * .05, P[2] + m[2] * w * e + n[1] * .05])); };
    const [a0, a1] = q(A), [b0, b1] = q(B); b.quad(a0, a1, b1, b0, color);
  }
  // arrow head at the coping, right under the boxes
  { const y = 4.05, tip = 4.5; b.quad(at([26.6, 9.42, 3.3]), at([26.6, 9.42, 4.5]), at([30.6, 9.42, tip]), at([29.4, 9.42, y - .5]), color); }
  c.put(b.emit({ doubleSided: true, castShadow: false }));
  if (pop) { const h = new Body(`${name}: pop here`, { color: PAL.warn }), wall = ds => pts.reduce((m, p) => Math.abs(p[0] - ds) < Math.abs(m[0] - ds) ? p : m); for (const ds of [21, 23, 25]) { const [, u, y] = wall(ds), n = normal(u), L = 1.15; h.quad(at([ds - .35, u - L * n[1] * .5 + n[0] * .07, y - L * .9]), at([ds - .35, 9.44, Math.min(4.4, y + L)]), at([ds + .35, 9.44, Math.min(4.4, y + L)]), at([ds + .35, u - L * n[1] * .5 + n[0] * .07, y - L * .9]), PAL.warn); } c.put(h.emit({ doubleSided: true, castShadow: false }));
    c.fruit([[29.6, 8], [31.4, 9.8], [33.4, 11], ...boxes.some(k => k[0] > 46) ? [[52.8, 6.2], [54.4, 4.6]] : [[47.4, 12], [50, 10.6]]].map(([ds, y]) => at([ds, half + rise + .1, y]).map(n2))); }
  { const n = Math.max(1, Math.round((run - 1.6) / 5.2)), L = (run - 1.6 - (n - 1) * 1.3) / n; c.decal(`${name}: turn here`, Array.from({ length: n }, (_, i) => { const a = s0 - run + i * (L + 1.3); return [[a, -.83], [a + L, -.83], [a + L, .83], [a, .83]].map(([q, w]) => [q, w + side * aside]); }), color); }
  c.fruit(pts.filter((_, i) => i > (first ? 1 : 3) && i % 2 === 0).map(p => { const n = normal(p[1]); return at([p[0], p[1] + n[0] * .8, p[2] + n[1] * .8]).map(n2); }));
  boxes.forEach((k, i) => { const [ds, up] = Array.isArray(k) ? k : [k, lift], p = at([ds, half + rise + .05, up]); c.put({ t: 'crate', p: p.map(n2), kind: kinds[i] ?? 'wood', nm: `${name}: hang box` }); });
  if (lead) for (const [ds, u, h] of [[7.4, 2.1, 0], [12.2, 5, 0]]) c.put({ t: 'crate', p: at([ds, u, h + .02]).map(n2), kind: 'wood', nm: `${name}: leading box` });
  if (bot) ctx.pipes = [...(ctx.pipes ?? []), { s0, side, pop: pop && 24, stay }];
}
