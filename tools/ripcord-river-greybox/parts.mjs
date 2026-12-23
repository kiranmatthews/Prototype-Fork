// Bigger pieces for the Ripcord River grey box, built from kit.mjs: cliffs, tunnels,
// columns, gatehouses, the river god, pipes with a painted line, trees.
import { Body, range, rad, clamp, lerp, smooth, hash, shade, mix, n2, strip } from './kit.mjs';

export const PAL = {
  sand: '#d8c9a6', sandDark: '#b7a37c', stone: '#b9b3a6', stoneDark: '#8f897d', slate: '#76808a', slateDark: '#4f5a66', teal: '#5f9d9a', tealDark: '#3f7376', tealPale: '#a9cdc8',
  brick: '#c07a55', brickDark: '#8c5238', cream: '#e9e1cf', ivory: '#f1ece0', wood: '#8a6a4c', woodDark: '#5f4731', water: '#4fa9cf', deep: '#2f7fa8', foam: '#e4f4f8',
  moss: '#7ea35a', leaf: '#5d9a4c', leafDark: '#3c7340', leafPale: '#9cc163', soil: '#8b7a55', trunk: '#75573d', dark: '#24211e', lamp: '#ffb765', line: '#ff7a2f', warn: '#e4572e', safe: '#ffd23f', grind: '#f2c12e', white: '#fbf7ec', cord: '#cf1f2c',
};

/** A point in the frame of a station: r metres right, y absolute, f metres forward. */
export const loc = (c, s, r, y, f = 0) => { const p = c.plan.at(s), a = rad(p.h); return [p.x + Math.cos(a) * r + Math.sin(a) * f, y, p.z + Math.sin(a) * r - Math.cos(a) * f]; };
/** Box in the frame of a station: centre right/up/forward, size right/up/forward. */
export const lbox = (body, c, s, [r, y, f], size, color, o = {}) => body.box(loc(c, s, r, y, f), size, c.yaw(s) + (o.yaw ?? 0), color, o);
/** Unit vectors of a station's frame, for turn axes. */
export const axisRight = (c, s) => { const a = rad(c.plan.at(s).h); return [n2(Math.cos(a)), 0, n2(Math.sin(a))]; };
export const axisForward = (c, s) => { const a = rad(c.plan.at(s).h); return [n2(Math.sin(a)), 0, n2(-Math.cos(a))]; };
/** Cue zone across the course at a station. */
export const gateZone = (c, s, w = 40, h = 40, d = 3, y) => { const p = loc(c, s, 0, y ?? c.y(s) + h / 2 - 6); return [n2(p[0]), n2(p[1]), n2(p[2]), w, h, d, c.yaw(s)]; };

/** Faceted rock wall beside the course. `u(s)` is its foot, it leans back by `lean` and rises `h(s)` from `y0(s)`. */
export function cliff(c, name, a, b, side, { u, y0, h, lean = .16, rows = 4, step = 9, color = PAL.stoneDark, tint = .16, rough = 2.4, solid = false, seed = name, top = true, ledges = .35 } = {}) {
  const body = new Body(name, { color }), S = range(a, b, step), fn = v => typeof v === 'function' ? v : () => v, U = fn(u), Y = fn(y0), H = fn(h);
  const pt = (i, r) => { const s = S[i], t = r / rows, rag = r === 0 ? 0 : (hash(seed, i, r) - .5) * 2 * rough, stepBack = r === 0 ? 0 : Math.floor(t * 3) * ledges * 2, along = r === 0 || i === 0 || i === S.length - 1 ? 0 : (hash(seed, 'a', i, r) - .5) * step * .5;
    const height = H(s) * t + (r === rows ? (hash(seed, 't', i) - .3) * H(s) * .22 : r ? (hash(seed, 'h', i, r) - .5) * H(s) / rows * .5 : 0);
    const [x, z] = c.plan.world(s + along, side * (U(s) + Math.max(0, H(s) * t * lean + stepBack + rag))); return [x, Y(s) + height, z]; };
  for (let i = 0; i < S.length - 1; i++) {
    for (let r = 0; r < rows; r++) { const q = [pt(i, r), pt(i, r + 1), pt(i + 1, r + 1), pt(i + 1, r)], tone = shade(color, (hash(seed, 'c', i, r) - .5) * tint + (r / rows - .5) * .1); side > 0 ? body.quad(q[0], q[1], q[2], q[3], tone) : body.quad(q[3], q[2], q[1], q[0], tone); }
    if (top) { const A = pt(i, rows), B = pt(i + 1, rows), back = (s, y) => { const [x, z] = c.plan.world(s, side * (U(s) + H(s) * lean + 26)); return [x, y - 3, z]; }; const C = back(S[i + 1], B[1]), D = back(S[i], A[1]); side > 0 ? body.quad(A, D, C, B, shade(color, .12)) : body.quad(A, B, C, D, shade(color, .12)); }
  }
  c.put(body.emit({ solid, doubleSided: true })); return body;
}

/** The walls and roof of a passage. The walls stand plumb and stop a rider; the roof is only seen.
 * `segment` splits it into bodies that can each go their own way (`cue(a, b)`).
 * `guard`: the rock behind the vault, as high as that over the floor. A double jump catches a ledge 6.3 m up: without it he climbs over the wall and out of the world. `guardCue(a, b)` is how it goes. */
export function passage(c, name, a, b, { half = 3.6, wall = 3, height = 5.4, color = '#8d8578', roof, thick = 1.2, ds = 4, segment = 60, cue, seed = name, open, guard, guardCue, guardEnd = b } = {}) {
  const prof = [[-half, wall], [-half * .8, lerp(wall, height, .62)], [-half * .38, height * .97], [half * .38, height * .97], [half * .8, lerp(wall, height, .62)], [half, wall]];
  for (let k = 0, cuts = range(a, b, segment); k < cuts.length - 1; k++) {
    const p = cuts[k], q = cuts[k + 1], extra = cue ? { cue: cue(p, q, k) } : {}, S = range(p, q, ds);
    const walls = new Body(`${name} wall`, { color }), top = new Body(`${name} roof`, { color: roof ?? color });
    for (let i = 0; i < S.length - 1; i++) for (const side of [-1, 1]) {
      const s0 = S[i], s1 = S[i + 1], P = (s, r, y) => { const [x, z] = c.plan.world(s, side * r); return [x, y, z]; }, y0 = c.y(s0), y1 = c.y(s1), v = [P(s0, half, y0 - 1), P(s0, half, y0 + wall), P(s1, half, y1 + wall), P(s1, half, y1 - 1), P(s0, half + thick, y0 - 1), P(s0, half + thick, y0 + wall), P(s1, half + thick, y1 + wall), P(s1, half + thick, y1 - 1)];
      const f = side > 0 ? [0, 1, 2, 0, 2, 3, 1, 5, 6, 1, 6, 2, 0, 4, 5, 0, 5, 1, 3, 2, 6, 3, 6, 7] : [0, 2, 1, 0, 3, 2, 1, 6, 5, 1, 2, 6, 0, 5, 4, 0, 1, 5, 3, 6, 2, 3, 7, 6]; walls.add(v, f, shade(color, (hash(seed, 'w', k, i, side) - .5) * .16));
    }
    for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < prof.length - 1; j++) {
      if (open?.(S[i], S[i + 1], j)) continue;
      const P = (s, m) => { const w = m === 0 || m === prof.length - 1 ? 0 : (hash(seed, Math.round(s * 2), m) - .5) * .5, [x, z] = c.plan.world(s, prof[m][0] * (1 + w * .12)); return [x, c.y(s) + prof[m][1] + w * .7, z]; };
      top.quad(P(S[i], j), P(S[i], j + 1), P(S[i + 1], j + 1), P(S[i + 1], j), shade(roof ?? color, (hash(seed, 'r', k, i, j) - .5) * .2));
    }
    // With a guard the lining is only seen: a ledge between the two bodies would be a ledge he can pull himself up on.
    c.put(walls.emit({ solid: !guard, ...extra }), top.emit({ doubleSided: true, ...extra }));
    if (guard && p < guardEnd - 1) { const rock = new Body(`${name} rock`, { color: shade(color, -.3) }), R = S.map(s => Math.min(s, guardEnd)).filter((s, i, l) => !i || s > l[i - 1] + .1);
      for (let i = 0; i < R.length - 1; i++) for (const side of [-1, 1]) { const P = (s, r, y) => { const [x, z] = c.plan.world(s, side * r); return [x, y, z]; }, s0 = R[i], s1 = R[i + 1], y0 = c.y(s0), y1 = c.y(s1), v = []; for (const r of [half + .02, half + thick]) v.push(P(s0, r, y0 - 1), P(s0, r, y0 + guard), P(s1, r, y1 + guard), P(s1, r, y1 - 1));
        rock.add(v, side > 0 ? [0, 1, 2, 0, 2, 3, 1, 5, 6, 1, 6, 2, 0, 4, 5, 0, 5, 1, 3, 2, 6, 3, 6, 7, 5, 4, 7, 5, 7, 6] : [0, 2, 1, 0, 3, 2, 1, 6, 5, 1, 2, 6, 0, 5, 4, 0, 1, 5, 3, 6, 2, 3, 7, 6, 5, 7, 4, 5, 6, 7]); }
      c.put(rock.emit({ solid: true, castShadow: false, ...(guardCue ? { cue: guardCue(p, q, k) } : {}) })); }
  }
}

/** Timber frame across a passage. */
export function propFrame(c, s, { half = 3.2, h = 4.1, color = PAL.wood, thick = .42 } = {}) {
  const b = new Body(`Prop ${Math.round(s)}`, { color }); for (const side of [-1, 1]) lbox(b, c, s, [side * half, c.y(s) + h / 2 - .2, 0], [thick, h + .4, thick], shade(color, side * .05)); lbox(b, c, s, [0, c.y(s) + h + thick / 2, 0], [half * 2 + 1, thick * 1.1, thick * 1.1], shade(color, .06)); return b;
}

/** A drum column: base, shaft, capital. Returns the body so that the caller chooses how it stands or falls. */
export function column(name, [x, y, z], h, r, color, { sides = 8, broken = 0, seed = name, cap = true } = {}) {
  const b = new Body(name, { color }); b.drum([x, y, z], r * 1.5, r * 1.36, .7, 8, shade(color, -.08), { turn: Math.PI / 8 });
  const n = Math.max(2, Math.round(h / (r * 2.2))), dh = (h - .7 - (cap ? 1.1 : 0)) / n;
  for (let i = 0; i < n; i++) b.drum([x, y + .7 + i * dh, z], r * (1 - .02 * i), r * (1 - .02 * (i + 1)), dh - .04, sides, shade(color, (hash(seed, i) - .5) * .12), { turn: .2 });
  if (cap) { b.box([x, y + h - .75, z], [r * 2.4, .7, r * 2.4], 0, shade(color, .05)); b.box([x, y + h - .2, z], [r * 3, .4, r * 3], 0, shade(color, .1)); }
  return b;
}

/** Pairs of columns at the road's edge that a 16 m boulder cannot miss. */
export function avenue(c, name, stations, { u = 7.6, h = 9, r = .95, color = PAL.stone, burst = 17, quake = .12, lintel = false } = {}) {
  for (const s of stations) for (const side of [-1, 1]) {
    const p = loc(c, s, side * u, c.y(s, side * u) - .3), b = column(`${name} ${Math.round(s)}${side < 0 ? 'L' : 'R'}`, p, h + (hash(name, s, side) - .5) * 2, r, shade(color, (hash(name, 'c', s, side) - .5) * .12));
    c.put(b.emit({ solid: true, cue: { by: 'boulder', burst, quake, dust: 1 } }));
  }
}

/** The river god: a block face whose mouth is a doorway. Origin = the sill of the mouth, looking down-course.
 * k scales it; returns { face, brow, lids, eyes } bodies. */
export function riverGod(c, s, y, { k = 1, stone = PAL.stone, accent = PAL.brick, tooth = PAL.ivory, seed = 'god', mossy = 0, asleep = false, doorway = 3.9, doorTop = 5.6, core = 0 } = {}) {
  const face = new Body('River god: face', { color: stone }), heart = core ? new Body('River god: heart of the face', { color: stone }) : face, brow = new Body('River god: brow', { color: stone }), lids = new Body('River god: eyelids', { color: shade(stone, -.1) }), eyes = new Body('River god: eyes', { color: '#6fe3f2' });
  // `core`: the blocks within that many metres of the middle are a body of their own, so the stone can punch them out while the rest only comes down.
  const q = (b, r, yy, w, h, f, d, color, o) => lbox(b === face && Math.abs(r) * k < core ? heart : b, c, s, [r * k, y + (yy + h / 2) * k, (f - d / 2) * k], [w * k - .05, h * k - .05, d * k], color ?? tone(r, yy), o);
  const tone = (r, yy) => { const base = shade(stone, (hash(seed, r, yy) - .5) * .13); return mossy && hash(seed, 'm', r, yy) < mossy ? mix(base, PAL.moss, .75) : base; };
  const D = doorway / k, T = doorTop / k;
  // jaw either side of the mouth, three courses high
  for (let row = 0; row < 3; row++) for (const e of [-1, 1]) for (let j = 0; j < 3; j++) q(face, e * (D + 1.75 + j * 3.4), row * T / 3, 3.4, T / 3, 2.6 - j * .8 - row * .15, 5);
  // lower lip steps and beard flanking the road
  for (const e of [-1, 1]) { q(face, e * (D + 1.1), 0, 2.2, 1.1, 4.4, 3, shade(stone, .1)); q(face, e * (D + 9), -7, 5, 9, 2.2, 6); q(face, e * (D + 4.2), -7, 4.6, 7, 3.4, 6, shade(stone, -.05)); }
  // upper lip, teeth
  for (let j = 0; j < 5; j++) q(face, (j - 2) * 3.3, T, 3.3, 2.1, 4.2 - Math.abs(j - 2) * .5, 6, shade(stone, .1));
  for (let j = 0; j < 4; j++) q(face, (j - 1.5) * D * .52, T - 1.25, D * .36, 1.3, 4, 1.4, tooth, { taper: 1 });
  // nose, cheeks
  q(face, 0, T + 2.1, 5.2, 2.6, 6.4, 7, shade(stone, .06)); q(face, 0, T + 4.7, 4, 2.6, 5.2, 6, shade(stone, .03)); q(face, 0, T + 7.3, 3.2, 3.4, 4, 5);
  for (const e of [-1, 1]) { q(face, e * 6.2, T + 2.1, 7.2, 3, 3.6, 6); q(face, e * 10.9, T, 5, 6.5, 1.8, 5); }
  // eye sockets, eyes, lids
  const shut = asleep ? [-1, 1].map(e => new Body(`River god: ${e < 0 ? 'right' : 'left'} eyelid`, { color: shade(stone, .04) })) : null;
  for (const e of [-1, 1]) { q(brow, e * 6.1, T + 5.1, 8.6, 5.2, .4, 3, PAL.dark); q(eyes, e * 5.9, T + 6, 4.4, 2.7, 1.7, 1.4, '#6fe3f2'); if (shut) { const b = shut[(e + 1) / 2]; q(b, e * 6.05, T + 5.2, 8.7, 5.2, 2.6, 1.6, shade(stone, .04)); q(b, e * 6.05, T + 5, 8.8, .8, 3.1, 1.6, shade(stone, -.34)); } else q(lids, e * 5.9, T + 5.7, 5.2, 3.4, 2.4, 1); q(brow, e * 11.8, T + 5, 3.4, 6.6, 2.2, 5); }
  // brow, crown of river reeds
  q(brow, 0, T + 10.4, 6.4, 3, 4.6, 6, shade(stone, .05)); for (const e of [-1, 1]) { q(brow, e * 6.7, T + 10.3, 7.4, 2.4, 4.4, 6, shade(stone, .09), { roll: e * (asleep ? -5 : 5) }); q(brow, e * 12.4, T + 10.4, 4.4, 4, 2.6, 5); }
  for (let j = 0; j < 9; j++) { const r = (j - 4) * 3.5, h = 5 + 5.5 * Math.cos((j - 4) / 3.1); q(brow, r, T + 13, 3.3, h, 2.4 - Math.abs(j - 4) * .35, 5, j % 2 ? accent : shade(stone, -.04)); }
  return { face, heart, brow, lids, eyes, shut };
}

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

/** Chase lenses. The camera flies ahead of the rider and looks back: a long lens keeps the stone big behind him and shows about a second and a half of level road before him.
 *  road: straights and wide bends. bend: walls closer than about 60 m of radius. low: a drop or a kicker, seen from under it. */
export const LENS = {
  road: { distance: 52, height: 9.8, fov: 38, lead: 6.5, lift: .9 },
  bend: { distance: 43, height: 9, fov: 43, lead: 5, lift: 1.1 },
  low: { distance: 47, height: 6.8, fov: 36, lead: 3.4, lift: 1.7 },
  gate: { distance: 30, height: 5.2, fov: 45, lead: 0, lift: 2.6 }, // about 35 m before a gate: the lens has to fit under its lintel first
};
/** Tree of the ending: a flared trunk with a stacked crown. */
export function tree(trunks, crowns, [x, y, z], h, r, seed, { crown = 5.5, leaf = PAL.leaf, lean = 0, tiers = 3, base = PAL.trunk } = {}) {
  const dx = (hash(seed, 'x') - .5) * lean * 2, dz = (hash(seed, 'z') - .5) * lean * 2, bark = shade(base, (hash(seed, 'b') - .5) * .2);
  trunks.drum([x, y - .6, z], r * 1.7, r, 1.8, 7, shade(bark, -.08), { turn: hash(seed) }); trunks.drum([x, y + 1.2, z], r, r * .62, h - 1.2, 7, bark, { turn: hash(seed), dx, dz });
  for (let i = 0; i < 3; i++) { const a = hash(seed, 'r', i) * 6.28; trunks.box([x + Math.cos(a) * r * 1.5, y + .15, z + Math.sin(a) * r * 1.5], [r * 1.9, .9, r * .7], -a * 180 / Math.PI, shade(bark, -.12)); }
  for (let i = 0; i < tiers; i++) { const t = i / Math.max(1, tiers - 1), w = crown * (1 - t * .38) * (.86 + hash(seed, 'w', i) * .3), off = crown * .34 * (1 - t); crowns.blob([x + dx + (hash(seed, 'ox', i) - .5) * 2 * off, y + h - crown * .25 + i * crown * .52, z + dz + (hash(seed, 'oz', i) - .5) * 2 * off], [w, w * .55, w], shade(mix(leaf, PAL.leafPale, t * .45), (hash(seed, 'l', i) - .5) * .16), `${seed}${i}`, .14); }
}
export function bush(body, [x, y, z], r, seed, leaf = PAL.leaf) { for (let i = 0; i < 2; i++) body.blob([x + (hash(seed, i, 'x') - .5) * r, y + r * .3, z + (hash(seed, i, 'z') - .5) * r], [r * (1 - i * .25), r * .75, r * (1 - i * .25)], shade(leaf, (hash(seed, i) - .5) * .24), `${seed}b${i}`, .2, true); }
export function fern(body, [x, y, z], r, seed, leaf = PAL.leafPale) { const n = 5; for (let i = 0; i < n; i++) { const a = i / n * 6.28 + hash(seed) * 3, dx = Math.cos(a), dz = Math.sin(a), w = r * .2; body.add([[x + dz * w, y + .1, z - dx * w], [x - dz * w, y + .1, z + dx * w], [x + dx * r * .6 - dz * w, y + r * .62, z + dz * r * .6 + dx * w], [x + dx * r * .6 + dz * w, y + r * .62, z + dz * r * .6 - dx * w], [x + dx * r * 1.15, y + r * .3, z + dz * r * 1.15]], [0, 1, 2, 0, 2, 3, 3, 2, 4], shade(leaf, (hash(seed, i) - .5) * .2)); } }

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
/** A low broken parapet along an open edge: it keeps a rider on the road, and its coping can be ground. `u(s)` is its inner face, `gaps` are stretches that something has carried away. */
export function parapet(c, name, a, b, side, { u, h = .95, thick = .7, gaps = [], color = PAL.cream, ds = 4, chunk = 26, grind } = {}) { // (`grind: false`: not to be ground at all, for a wall that carries a rail)
  const at = typeof u === 'function' ? u : () => u; let from = a, k = 0;
  for (const [p, q] of [...gaps.filter(([p, q]) => q > a && p < b), [b, b]]) {
    if (p - from > 2) for (const [i, s] of range(from, p, chunk).slice(0, -1).entries()) { const cuts = range(from, p, chunk); c.wall(name, s, cuts[i + 1] - (i === cuts.length - 2 ? .04 : 0), { u: x => side * at(x), side, thick, h, color: shade(color, (hash(name, side, k++) - .5) * .12), ds, chunk: 999, inner: true, extra: { edgeGrinding: grind } }); }
    from = q;
  }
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
/** A rock face square across the course, with room for a gate in the middle: `gap` metres clear to each side up to `over`. */
export function headwall(c, name, s, { y0, gap = 12, over = 24, spread = 84, low = 40, tall = 60, color = '#a59b88', step = 10.5, back = 0, depth = 22, flat = 1, thin, shift } = {}) {
  const b = new Body(name, { color }), slab = (r, y, w, h, f, tone) => { const D = thin?.(r) ?? depth; return lbox(b, c, s, [r, y0 + y + h / 2, f - D / 2 - back + (shift?.(r) ?? 0)], [w - .08, h, D], shade(color, tone + (hash(name, r, y) - .5) * .12)); };
  for (const e of [-1, 1]) for (let r = gap + step / 2, j = 0; r < spread; r += step, j++) { const h = tall * (1 - j * .045) + 13 * hash(name, 'h', e, j), f = -j * 1.3 * flat + 2.6 * hash(name, 'f', e, j), a = h * (.3 + .12 * hash(name, 'a', e, j)), m = h * .42; slab(e * r, -low, step, low + a, f, -.06); slab(e * (r + .5), a, step * .95, m, f - 1.8 - 1.6 * hash(name, 'g', e, j), .02); slab(e * (r + 1), a + m, step * .84, Math.max(4, h - a - m), f - 4.6, .1); }
  for (let r = -gap + step / 2, j = 0; r < gap; r += step, j++) { slab(r, over + 2 * hash(name, 'o', j), step, tall * .34 + 8 * hash(name, 'p', j), 1 - 2 * hash(name, 'q', j), .02); slab(r, over + tall * .34 + 3, step * .9, tall * .22 + 9 * hash(name, 'r', j), -3, .1); }
  c.put(b.emit({}));
}
export { strip, Body };

/** Footprint of a block w × d with its two front corners cut back, in the frame of a station, as world [x, z] points: what a brush past slides along. */
export const nosed = (c, s, u, [w, d], { cut = Math.min(1.15, w * .3), along = Math.min(cut * 1.5, d * .8), yaw = 0, f = 0, only = 0 } = {}) => { const a = rad(yaw), C = Math.cos(a), Q = Math.sin(a), L = -w / 2, R = w / 2, B = -d / 2, T = d / 2, ring = [...(only > 0 ? [[L, B]] : [[L, B + along], [L + cut, B]]), ...(only < 0 ? [[R, B]] : [[R - cut, B], [R, B + along]]), [R, T], [L, T]]; return ring.map(([r, k]) => { const p = loc(c, s, u + r * C + k * Q, 0, f + k * C - r * Q); return [p[0], p[2]]; }); };
/** Low wing walls that close in on a doorway at a shallow angle: they steer a rider in, and the boulder smashes them.
 *  They are narrower than the doorway (4.6 m to each side), reach that width `front` metres before it and run on into it, so that a rider who comes in along one never meets the post. */
export function wings(c, name, s, { from = 9.6, to = 4.25, len = 15, low = .9, high = 2.1, thick = 1.5, color = PAL.stone, n = 5, burst = 14, solidOnly = false, front = 1.5, tail = .4 } = {}) {
  const parts = Array.from({ length: n }, (_, i) => [s - len + i * (len - front) / n, s - len + (i + 1) * (len - front) / n, lerp(from, to, i / n), lerp(from, to, (i + 1) / n), lerp(low, high, (i + .5) / n)]); parts.push([s - front, s + tail, to, to, high]);
  for (const e of [-1, 1]) { c.sides.push({ a: s - len, b: s + tail, side: e, at: q => e * lerp(from, to, clamp((q - s + len) / (len - front), 0, 1)), seen: true }); const b = new Body(name, { color }); for (const [i, [a, q1, ua, ub, h]] of parts.entries()) { const z = q1 - .04, y = Math.min(c.y(a, e * ua), c.y(z, e * ub)); b.prism([[a, ua], [z, ub], [z, ub + thick], [a, ua + thick]].map(([q, u]) => c.plan.world(q, e * u)), y - .8, y + h, shade(color, (hash(name, e, i) - .5) * .14), { capBottom: true }); }
    c.put(b.emit({ solid: true, ...(solidOnly ? {} : { cue: { by: 'boulder', burst, quake: .1, dust: 1.4 } }) })); }
}

/** A block in the lane made of smaller blocks: solid to a rider, blown apart by the boulder.
 * Its two front corners are cut back like a bridge pier's, so that a brush past it slides off; only a square hit throws him. */
export function rubble(c, name, s, u, [w, h, d], { color = PAL.stoneDark, split, yaw = 0, burst = 15, y, sink = .5, quake = .08, nose = true, extra = {} } = {}) {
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
/** A slab or pillar that comes down on the lane well ahead of the rider, then is an obstacle until the boulder comes. */
export function falling(c, body, { at, delay = .1, seconds = 1, turn, axis, pivot, move, quake = .45, dust = 3, shake, ease = 'fall', burst = 15, hidden, extra = {}, zone } = {}) {
  return c.put(body.emit({ solid: true, cue: { by: 'runner', zone: zone ?? gateZone(c, at), delay, ...(shake ? { shake } : {}), seconds, ease, ...(hidden ? { hidden } : {}), quake, dust, from: { ...(turn ? { turn, axis, pivot } : {}), ...(move ? { move } : {}) }, ...(burst ? { burst } : {}) }, ...extra }));
}
/** A piece of the mountain the blast has thrown: unseen until then, it comes over the rider's head and is part of the road when he gets there.
 *  Lands `delay + seconds` after the stone breaks through at `zone`, flying in from `back` metres up-course and `up` metres above. */
export function thrown(c, body, s, u, { zone, delay = .1, seconds = 1.2, back = 46, up = 38, side = 0, spin = 250, quake = .6, dust = 4, solid = true, burst = 15 } = {}) {
  const h = rad(c.plan.at(s).h), move = [-Math.sin(h) * back + Math.cos(h) * side, up, Math.cos(h) * back + Math.sin(h) * side].map(n2);
  return c.put(body.emit({ solid, cue: { by: 'boulder', zone, delay, seconds, ease: 'linear', hidden: true, from: { move, turn: spin, axis: axisRight(c, s), pivot: loc(c, s, u, c.y(s) + 1.2, 0).map(n2) }, burst, quake, dust } }));
}
/** A stone no bigger than a football that has got loose from the big one: it rolls in and stops beside the road. Harmless. */
export function pebble(c, name, from, to, { zone, r = .62, delay = .05, seconds = 1.5, lift = .5, quake = .12 } = {}) {
  const p = c.p(to[0], to[1], r).map(n2), a = c.p(from[0], from[1], r + lift), move = a.map((k, i) => n2(k - p[i])), L = Math.hypot(move[0], move[2]), b = new Body(name, { color: PAL.stoneDark });
  b.blob(p, [r, r, r], '#3d4149', name, .1); b.box([p[0] + r * .2, p[1] + r * .62, p[2]], [r * .9, r * .5, r * .5], 20, '#efe3c6');
  return c.put(b.emit({ solid: false, cue: { by: 'runner', zone, delay, seconds, ease: 'launch', hidden: true, from: { move, turn: n2(-L / r * 180 / Math.PI), axis: [n2(-move[2] / L), 0, n2(move[0] / L)], pivot: p }, quake, dust: .5 } }));
}
/** Someone enormous, up to the waist in the valley, holding a stone over his head. One of them has dropped his. */
export function colossus(b, [x, y, z], h, { stone = true, color = '#c3b59a', yaw = 0, seed = 'col' } = {}) {
  const k = h / 60, a = rad(yaw), c0 = Math.cos(a), s0 = Math.sin(a), q = (dx, dy, dz, w, hh, d, tone = 0, o = {}) => b.box([x + (dx * c0 + dz * s0) * k, y + dy * k, z + (-dx * s0 + dz * c0) * k], [w * k, hh * k, d * k], yaw, shade(color, tone + (hash(seed, dx, dy) - .5) * .06), o);
  for (const e of [-1, 1]) { q(e * 5.4, -14, 0, 7.6, 34, 8, -.08); q(e * 11.6, 23, 0, 5.6, 17, 6.4, -.04, { roll: e * -14 }); q(e * 12.2, 38.5, .6, 4.9, 17, 5.6, .03, { roll: e * 9 }); q(e * 9.6, 48, .8, 6.4, 4, 7, .08, { roll: e * 16 }); }
  q(0, 6, 0, 17, 8, 9, -.1); q(0, 16.5, 0, 19, 14, 10, 0); q(0, 24.6, 0, 23, 5, 10.6, .06); q(0, 32.4, 1.2, 9.6, 11.4, 9.4, .04); q(0, 35.4, 6.3, 10.4, 2, 2.4, .1); q(0, 29.4, 6.3, 6, 1.6, 1.8, -.3); q(0, 39.4, .8, 11.6, 3, 10.6, .1); // hips, chest, shoulders, head, brow, mouth, crown
  for (const e of [-1, 1]) q(e * 2.5, 33.4, 6, 2.2, 1.6, 1.2, -.45);
  if (stone) b.blob([x, y + 58.6 * k, z], [10.4 * k, 10.4 * k, 10.4 * k], '#3d4149', `${seed}s`, .06);
}
/** Water sheet between two edges of the course, following `y(s)`. Seen only. */
export function water(c, name, a, b, { edge, y, ds = 6, color = PAL.water, extra = {} } = {}) {
  const S = range(a, b, ds), body = new Body(name, { color }); for (let i = 0; i < S.length - 1; i++) { const P = (s, k) => { const [x, z] = c.plan.world(s, edge(s)[k]); return [x, y(s, k), z]; }; body.quad(P(S[i], 0), P(S[i], 1), P(S[i + 1], 1), P(S[i + 1], 0), shade(color, (hash(name, i) - .5) * .05)); }
  return c.put(body.emit({ doubleSided: true, castShadow: false, ...extra }));
}
/** Fruit along the lane: stations with a side offset and a lift. */
export const fruitLine = (c, a, b, u = 0, { step = 3.4, lift = .9, y } = {}) => c.fruit(range(a, b, step).map(s => { const v = typeof u === 'function' ? u(s) : u; return c.p(s, v, typeof lift === 'function' ? lift(s) : lift, y ? y(s, v) : undefined); }));
/** Crates in a row, wall or stack: [ds, du, level] on the crate grid. */
export const crates = (c, s, u, list, { kind = 'wood', y } = {}) => { list.forEach(([ds, du, k = 0, kd], i) => c.crate(s + ds * 1.18, u + du * 1.18, { kind: kd ?? kind, lift: k * 1.16, y: y ?? c.y(s, u), nm: `Boxes at ${Math.round(s - c.start)} m: ${i + 1}` })); };

/** The measured ride up a wall at chase speed on a 5 % fall: metres from the turn-in, metres out, height over the pipe floor. */
export const CARVE = [[0, .05, 0], [2.7, .34, 0], [4.8, .88, 0], [6.8, 1.67, 0], [8.7, 2.69, 0], [10.4, 3.91, 0], [12.1, 5.17, 0], [13.9, 6.4, .24], [15.6, 7.49, .75], [17.5, 8.32, 1.48], [19.3, 8.84, 2.19], [21.3, 9.18, 2.86], [23.4, 9.34, 3.37], [25.5, 9.43, 3.76], [27.7, 9.45, 4.03]];
export const HANG = [[32.2, 4.75], [35.2, 6.45], [38.2, 7.6], [41.2, 8.21], [44.2, 8.26], [47.2, 7.76], [50.2, 6.7], [53.2, 5.1]];
/** The box line of a pipe: a stripe that bends up the wall under boxes which only a hang reaches, fruit along it, and what waits on the coping after it.
 * `pop` hangs some higher, where only a hang popped at the lip goes; red bars under the lip say when to let go of Jump. `lead` puts a box where the line leaves the middle and one at the foot of the wall, `run` is how far before the turn the strip on the floor begins: boxes are followed by instinct, paint has to be believed. A second line from the same place takes `first: false`, or two pieces of fruit hang in one spot. */
export function boxLine(ctx, name, s0, side, { boxes = [38.4, 41.4, 44.4], kinds = [], lift = 7.55, color = PAL.line, bot = true, pop = false, lead = false, run = 9, stay = 60, first = true, half = 5, rise = 4.5 } = {}) {
  const c = ctx.c, floor = s => c.y(s, 0), at = ([ds, u, h], k = 0) => { const [x, z] = c.plan.world(s0 + ds, side * u); return [x, floor(s0 + ds) + h + k, z]; };
  // Ribbon laid on floor and wall: each cross-section is square to the ride and lies in the surface.
  const b = new Body(name, { color }), pts = CARVE, normal = u => { const e = clamp((u - half) / rise, 0, .999), a = Math.asin(e); return u <= half ? [0, 1] : [-Math.sin(a), Math.cos(a)]; };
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
  { const n = Math.max(1, Math.round((run - 1.6) / 5.2)), L = (run - 1.6 - (n - 1) * 1.3) / n; c.decal(`${name}: turn here`, Array.from({ length: n }, (_, i) => { const a = s0 - run + i * (L + 1.3); return [[a, -.83], [a + L, -.83], [a + L, .83], [a, .83]]; }), color); }
  c.fruit(pts.filter((_, i) => i > (first ? 1 : 3) && i % 2 === 0).map(p => { const n = normal(p[1]); return at([p[0], p[1] + n[0] * .8, p[2] + n[1] * .8]).map(n2); }));
  boxes.forEach((k, i) => { const [ds, up] = Array.isArray(k) ? k : [k, lift], p = at([ds, half + rise + .05, up]); c.put({ t: 'crate', p: p.map(n2), kind: kinds[i] ?? 'wood', nm: `${name}: hang box` }); });
  if (lead) for (const [ds, u, h] of [[7.4, 2.1, 0], [12.2, 5, 0]]) c.put({ t: 'crate', p: at([ds, u, h + .02]).map(n2), kind: 'wood', nm: `${name}: leading box` });
  if (bot) ctx.pipes = [...(ctx.pipes ?? []), { s0, side, pop: pop && 24, stay }];
}

/** The red cord: strung across the way between two iron rings, and whipped aside by whoever runs through it. */
export function cord(c, name, s, half, { y = 1.15, turn = 122 } = {}) {
  const y0 = c.y(s), rings = new Body(`${name}: rings`, { color: PAL.dark });
  for (const e of [-1, 1]) { const b = new Body(name, { color: PAL.cord }), n = 4; for (let i = 0; i < n; i++) lbox(b, c, s, [e * half * (1 - (i + .5) / n), y0 + y - .07 * (i + .5) ** 1.3, 0], [half / n + .05, .15, .15], shade(PAL.cord, i % 2 ? .06 : -.04)); lbox(rings, c, s, [e * (half + .1), y0 + y, 0], [.36, .5, .36]);
    c.put(b.emit({ castShadow: false, cue: { by: 'runner', zone: gateZone(c, s - .8, half * 2 + 1, 7, 1.6, y0 + 2.6), seconds: .34, ease: 'launch', to: { turn: -e * turn, axis: [0, 1, 0], pivot: loc(c, s, e * half, y0 + y, 0).map(n2) } } })); }
  c.put(rings.emit({ castShadow: false }));
}

/** Falling water: a faceted curtain that curls over its lip and stands out from the rock, with foam heaped at its foot. */
export function cascade(body, c, s, r0, r1, y0, y1, { f = 0, out = 3.2, step = 2.4, seed = 'cascade', foam = true, water = PAL.water } = {}) {
  const n = Math.max(2, Math.round((r1 - r0) / step)), H = y0 - y1, rows = [[0, 0], [.42, .035], [.72, .16], [.9, .5], [1, 1]];
  const P = (i, k) => { const rib = (hash(seed, 'r', i) - .5) * 1.5; return loc(c, s, lerp(r0, r1, i / n), y0 - H * rows[k][1], f + out * rows[k][0] + (k ? rib * (.35 + rows[k][1] * .65) : 0)); };
  for (let i = 0; i < n; i++) for (let k = 0; k < rows.length - 1; k++) body.quad(P(i, k), P(i, k + 1), P(i + 1, k + 1), P(i + 1, k), k === 0 ? shade(water, .3) : mix(shade(water, .42), PAL.foam, clamp(.35 + .75 * hash(seed, 'c', i) + (k - 2) * .16, 0, 1)));
  if (foam) for (let i = 0; i < n * .75; i++) { const w = 2.2 + 2 * hash(seed, 'w', i); body.blob(loc(c, s, lerp(r0, r1, hash(seed, 'fr', i)), y1 + .2, f + out + 1.6 * hash(seed, 'ff', i)), [w, .9 + 1.5 * hash(seed, 'fh', i), w * .8], shade(PAL.foam, -.1 * hash(seed, 'fc', i)), `${seed}f${i}`, .2, true); }
  return body;
}
