// arch · a hole that breathes, off to the right · S S over the first pool · urchin · S S S climbing · BLOW up to the terrace: crab, view · BLOW BLOW · rest · S S L to the cave
import { COLOR, SEA, curve, smooth, clamp, mix, rand, r3 } from '../coast.mjs';
import { C, reef, rocks, mouth, sin, cos, max, min, abs, hypot, PI } from '../sea.mjs';
import { frame, loft, lump, tube } from '../shapes.mjs';
import { land, rows, tide, rgb, over, short, boards } from './01-landing.mjs';

const WET = '#857363', WET2 = '#74645a', TOP = '#e4cda2';
/** White water that moves cannot glow in this game: so it takes the light everywhere as if it faced the sky, and is a little blue at its foot (`tall` metres to where it is white). */
const WHITE = (v, tall = 0) => ({ tex: 'solid', color: '#ffffff', normals: v.map((_, i) => i % 3 === 1 ? 1 : 0), colors: v.flatMap((_, i) => i % 3 ? [] : over(rgb('#8fd0e4'), rgb('#ffffff'), tall ? v[i + 1] / tall : 1).map(r3)) });
/** A soft band of foam about something that stands in the water, `w` by `d` metres. */
export function froth(k, s, u, w, d = w, { wide = .7, y = SEA + .07, turn = 0 } = {}) {
  const own = k.seed++, F = frame(k, s, u, y, { turn }), n = 32;
  loft(k, Array.from({ length: n + 1 }, (_, i) => { const a = i / n * 2 * PI, q = 1 + .03 * sin(3 * a + own) + .02 * sin(5 * a + own * 2), z = wide * (.8 + .3 * sin(4 * a + own * 3) + .2 * sin(7 * a + own)); return [F([cos(a) * w / 2 * q, 0, sin(a) * d / 2 * q]), F([cos(a) * (w / 2 * q + z), 0, sin(a) * (d / 2 * q + z)])]; }), { closed: false, caps: false, color: C.foam, castShadow: false, nm: 'foam' });
}
/** The dress of a stone or a terrace: a light rounded lip, and under it dark layers. `at(i, r, y)`: corner i of its outline, r times as far out. */
function strata(k, at, n, y, bottom, body, { lip = .12, step = .75, flare = .16 } = {}) {
  const own = k.seed++, m = max(3, Math.round((y - bottom) / step)), rings = [], wide = i => 1 + (rand(own, i) - .5) * .05;
  for (let j = 0; j < m; j++) { const t = (j + .6) / m, h = mix(y - .3, bottom, t), out = 1 + lip * .4 + t * flare + (j % 2 ? -.05 : .045); rings.push([out - .01, h + step * .16, j], [out + .01, h - step * .16, j]); }
  loft(k, [[1 + lip * .2, y - .24, 0], ...rings].map(([r, h, j]) => Array.from({ length: n }, (_, i) => at(n - 1 - i, r + (rand(own, i, j) - .5) * .06, h))), { caps: false, color: body, nm: 'wet rock' });
  loft(k, [[1 - lip * 1.6, y + .012], [1 - lip * .5, y - .03], [1 + lip * .35, y - .17], [1 + lip * .42, y - .36]].map(([r, h]) => Array.from({ length: n }, (_, i) => at(n - 1 - i, r * wide(n - 1 - i), h))), { caps: false, flat: false, color: TOP, nm: 'rounded edge' });
}
/** What he stands on and runs into: a flat top with upright sides down to `low`, all round the outline `pts` ([x, z] about (s, u)). (An outlined `platform` is only a floor: he would walk and swim into it.) */
function block(k, s, u, y, pts, { low = -1.9, color = TOP, nm = 'stone' } = {}) {
  const n = pts.length, v = [0, y, 0], ix = [], put = (x, h, z) => v.push(r3(x), r3(h), r3(z)); for (const [x, z] of pts) put(x, y, z); for (const [x, z] of pts) put(x * .99, y - .01, z * .99); for (const [x, z] of pts) put(x * .99, low, z * .99);
  const area = pts.reduce((q, [x, z], i) => { const [x1, z1] = pts[(i + 1) % n]; return q + x * z1 - x1 * z; }, 0), tri = area < 0 ? (a, b, c) => ix.push(a, b, c) : (a, b, c) => ix.push(a, c, b);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(0, 1 + i, 1 + j); tri(1 + n + i, 1 + 2 * n + i, 1 + n + j); tri(1 + n + j, 1 + 2 * n + i, 1 + 2 * n + j); }
  const o = k.p(s, u, 0); return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color, flatShading: true, solidSides: true, edgeGrinding: false, nm });
}
/** A stone in the water: he lands on its flat light top. Solid down to the bottom. */
export function step(k, s, u, y, w = 3.7, d = w, { body = WET, top = TOP, deep = 1.8, foam = true, nm = 'stepping stone' } = {}) {
  const own = k.seed++, n = 12, q = Array.from({ length: n }, (_, i) => .93 + rand(own, i) * .14), at = (i, r) => { const e = -i / n * 2 * PI; return [cos(e) * w / 2 * q[i] * r, -sin(e) * d / 2 * q[i] * r]; }, F = frame(k, s, u, 0);
  strata(k, (i, r, h) => { const [x, z] = at(i, r); return F([x, h, z]); }, n, y, -1.9, body); if (foam) froth(k, s, u, w * 1.16, d * 1.16, { wide: .5 });
  return block(k, s, u, y, k.turned(Array.from({ length: n }, (_, i) => { const [x, z] = at(i, 1); return [x, -z]; }), k.at(s).h), { low: -deep, color: top, nm });
}
/**
 * A hole the sea breathes through: the white water in it rises and sinks, and throws him up about `up` metres. It throws only who falls onto it, and off common ground
 * he is let down as much as 1.4 m without falling: so the rim he comes over must have solid sides (then .3 m are enough), and whoever just runs on is thrown too.
 * The jet moves as a stage does, but it is made of open cups with no face that looks up: nothing ever stands on it, he flies through. `vent`: a cone of rock round
 * it, higher on the side he comes from.
 */
export function breath(k, s, u, y, { up = 5, w = 4.6, tall = up * .6, amp = tall * .24, speed = 2.1, phase = 0, vent = true } = {}) {
  const own = k.seed++, F = frame(k, s, u, 0), n = 14, v = [], ix = [], cup = (list, jag) => { const o = v.length / 3; list.forEach(([r, h], j) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, q = r * (1 + (rand(own, i, j) - .5) * .12), z = j === list.length - 1 ? (rand(own, i, jag) - .5) * jag : 0; v.push(r3(cos(a) * q), r3(h + z), r3(sin(a) * q)); } }); for (let j = 0; j + 1 < list.length; j++) for (let i = 0; i < n; i++) { const p = o + j * n + i, q = o + j * n + (i + 1) % n; ix.push(p, p + n, q, q, p + n, q + n); } };
  cup([[.6, -amp - .7], [.64, tall * .4], [.9, tall * .66], [1.5, tall * .84], [2.1, tall * .9]], .5); cup([[.5, tall * .6], [.95, tall * .86], [1.45, tall * 1.02]], .55); cup([[.3, tall * .8], [.75, tall * 1.18]], .6);
  k.add({ t: 'mover', p: k.p(s, u, y), s: [2, .1, 2], yaw: 0, axis: 'y', amp: r3(amp), speed, phase, vertices: v, indices: ix, ...WHITE(v, tall * .8), nm: 'jet of sea' });
  const P = [0, -.02, 0], T = [], R = [[.34, .16], [.62, .02], [.86, .1], [1.02, -.2], [1.05, -.8]]; R.forEach(([r, h], j) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI; P.push(r3(cos(a) * r * w / 2), r3(h + (j < 3 ? (rand(own, i, j, 5) - .5) * .16 : 0)), r3(sin(a) * r * w / 2)); } });
  for (let i = 0; i < n; i++) T.push(0, 1 + (i + 1) % n, 1 + i); for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < n; i++) { const p = 1 + j * n + i, q = 1 + j * n + (i + 1) % n; T.push(p, q, p + n, q, q + n, p + n); }
  if (vent) { loft(k, [[.5, y - .6, 0], [.5, y - .02, .5], [.6, y + .02, .5], [.76, y - .32, .34], [1.06, -2.2, 0]].map(([r, h, lip], j) => Array.from({ length: 16 }, (_, i) => { const a = -i / 16 * 2 * PI, q = 1 + (rand(own, i, 7) - .5) * (j < 2 ? .04 : .14); return F([cos(a) * w * r * q, h + lip * smooth((.5 - sin(a)) / 1.1), sin(a) * w * r * q]); })), { caps: false, solid: true, solidSides: true, flat: false, color: WET, nm: 'vent' }); froth(k, s, u, w * 1.4, w * 1.4, { wide: 1.1 }); }
  k.add({ t: 'platform', p: k.p(s, u, y - 2.4), s: [w * .8, 3.6, w * .8], yaw: k.yaw(s), tex: 'solid', color: WET2, edgeGrinding: false, nm: 'rock in the hole' }); // (nobody gets under it)
  return k.add({ t: 'mover', p: k.p(s, u, y), s: [w, .4, w], yaw: 0, axis: 'y', amp: .12, speed, phase, bounce: r3(Math.sqrt(66 * up)), vertices: P, indices: T, ...WHITE(P), nm: 'blowhole' });
}
/** Sea anemones, coral heads: soft bright lumps in a pool's shallow edge, [s, u, y, size] each. All of one colour are one part. */
export function anemones(k, list, color) { for (const [s, u, y, z] of list) for (let i = 0; i < 3; i++) { const a = i * 2.4 + s, r = i ? .62 * z : 0, q = z * [1, .7, .55][i]; lump(k, frame(k, s, u, y), [cos(a) * r, .12 * q, sin(a) * r], [1.1 * q, .95 * q, 1.1 * q], { color, rough: .05, n: 8, m: 4, seed: i, nm: 'anemones' }); } }
/** Starfish on the rock, [s, u, y, size] each: one part. */
export function stars(k, list, color = '#ef7a3a') { for (const [s, u, y, z] of list) { const F = frame(k, s, u, y, { turn: s * 40 }), P = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * 2 * PI, r = z * (i % 2 ? .34 : 1); return [cos(a) * r, i % 2 ? .1 * z : .03, sin(a) * r]; }); loft(k, [P.map(q => F([q[0], -.1, q[2]])), P.map(q => F(q)), P.map(() => F([0, .26 * z, 0]))], { caps: false, flat: true, color, nm: 'starfish' }); } }
/** The rim and bank of a pool, laid round over the rock: `at(e, angle)` gives the place `e` metres outside its edge, `rock(s, u)` the height there. `steep`: a hole with upright walls that he falls into, not a pool he walks out of. */
function pool(k, at, rock, deep, r, steep) {
  const n = max(18, Math.round(r * 4.4)), list = [[1.5, .03, 0], [.75, .07, .25], [.12, .1, 1], [-.35, -.12, .8], ...(steep ? [[-.35, .5, 0], [-.35, 1, 0]] : [[-1, .42, 0], [-1.9, .8, 0], [-3, 1, 0]])], v = [], ix = [], cs = [], C0 = rgb('#8c7866'), C1 = rgb('#e9d8b8'), C2 = rgb(C.pale), o = at(0, 0), O = k.p(o[0], o[1], 0);
  list.forEach(([e, down, light], j) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, near = .5 - .5 * cos(a), E = e < 0 && !steep ? max(e * mix(1, .42, near), -r * .8) : e, [s, u] = at(E, a), top = rock(s, u), y = j < 3 ? top + down : j === 3 ? top - .14 : mix(top - .1, SEA - deep, down), p = k.p(s, u, y); v.push(r3(p[0] - O[0]), p[1], r3(p[2] - O[2])); cs.push(...(y < SEA - .15 ? over(C0, C2, (SEA - .1 - y) / .5) : over(C0, C1, light)).map(r3)); } });
  for (let j = 0; j + 1 < list.length; j++) for (let i = 0; i < n; i++) { const p = j * n + i, q = j * n + (i + 1) % n; ix.push(p, p + n, q, q, p + n, q + n); }
  return k.add({ t: 'mesh', p: O, vertices: v, indices: ix, colors: cs, tex: 'solid', color: '#ffffff', edgeGrinding: false, ...(steep ? { solidSides: true } : {}), nm: 'pool' });
}
/** The biggest of the breathing rocks: it lies in the surf like a whale, and it blows. */
function whale(k, s, u, turn, z) {
  const F = frame(k, s, u, SEA, { turn }), n = 16, o = { color: '#5f554e', nm: 'the whale rock' }, prof = [[-20, 1.2, 2.4], [-19.2, 5, 5.6], [-16, 7, 7.6], [-10, 8, 8.4], [-3, 7.6, 7.8], [4, 6.2, 6], [10, 4.4, 4], [15, 2.8, 2.6]];
  loft(k, prof.map(([x, w, h], j) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI, q = 1 + (rand('wh', i, j) - .5) * .07; return F([x * z, (Math.sin(a) * h * q - .8) * z, Math.cos(a) * w * q * z]); })), { flat: false, ...o });
  tube(k, [F([13 * z, -.6 * z, 0]), F([17.5 * z, .6 * z, 0]), F([20.4 * z, 4 * z, 0]), F([21.6 * z, 8.4 * z, 0])], t => mix(2.8, 1.1, t) * z, { sides: 10, ...o });
  for (const q of [-1, 1]) loft(k, [[0, 1.5, 1], [2.6, 2.9, .8], [5.4, 2.5, .55], [8, .5, .2]].map(([x, w, h]) => Array.from({ length: 8 }, (_, i) => { const a = i / 8 * 2 * PI; return F([(21.4 + Math.cos(a) * w + x * .22) * z, (8.6 + Math.sin(a) * h + x * .3) * z, q * x * z]); })), o);
  froth(k, s, u, 42 * z, 18 * z, { wide: 1.6, y: .06, turn });
  for (let i = 0; i < 15; i++) { const q = j => rand('ba', i, j), x = mix(-17, 9, q(1)), a = mix(.25, .8, q(2)) * PI, [w, h] = [curve(prof.map(r => [r[0], r[1]]))(x), curve(prof.map(r => [r[0], r[2]]))(x)], r = .5 + q(3) * .9; lump(k, F, [x * z, (Math.sin(a) * h - .85) * z, Math.cos(a) * w * z], [r * 1.5, r, r * 1.5], { color: '#cdbfa6', rough: .16, n: 7, m: 4, seed: i, nm: 'barnacles' }); }
  const p = F([-12 * z, 6.6 * z, 0]), m = 14, v = [], ix = [], list = [[.8, -5], [.9, 0], [1.2, 4], [2, 6.6], [3.6, 8]]; list.forEach(([r, h], j) => { for (let i = 0; i < m; i++) { const a = i / m * 2 * PI; v.push(r3(cos(a) * r), r3(h + (j === 4 ? rand('wb', i) * 1.2 - .6 : 0)), r3(sin(a) * r)); } }); for (let j = 0; j + 1 < list.length; j++) for (let i = 0; i < m; i++) { const g = j * m + i, q = j * m + (i + 1) % m; ix.push(g, g + m, q, q, g + m, q + m); }
  k.add({ t: 'mover', p: p.map(r3), s: [2, .1, 2], yaw: 0, axis: 'y', amp: 3.4, speed: 1.2, vertices: v, indices: ix, ...WHITE(v, 5), nm: 'the whale breathes' }); // (up out of its head, and back)
}

/** The same stone, only great: it lies across the way from s0 to s1 and reaches `half` metres to either side. */
function terrace(k, s0, s1, y, half) {
  const s = (s0 + s1) / 2, d = (s1 - s0) / 2, own = k.seed++, n = 20, sq = v => Math.sign(v) * abs(v) ** .55, F = frame(k, s, 0, 0), P = Array.from({ length: n }, (_, i) => { const e = -(i + .5) / n * 2 * PI, q = .97 + rand(own, i) * .05; return [r3(sq(cos(e)) * half * q), r3(sq(sin(e)) * d * q)]; });
  strata(k, (i, r, h) => { const l = hypot(...P[i]), q = 1 + (r - 1) * 3.4 / l; return F([P[i][0] * q, h, -P[i][1] * q]); }, n, y, -1.9, WET, { lip: .2, step: 1.15, flare: .3 });
  block(k, s, 0, y, k.turned(P, k.at(s).h), { nm: 'terrace' });
}

export default { id: 'pools', name: 'The Breathing Rocks', spine: [[22, 22], [58, 56], [30, 0], [26, 34], [24, -22]], parts(k, a, b) {
  mouth(k, a - 2, 1.4, { left: 40, right: 30, h: 26, gap: 12.5, clear: 10.5, deep: 10, lintel: 11 });
  // the rock the waves have cut flat, and the pools in it: [where, across, radius, depth, how wide]
  const STAIRS = [[64, -6.2, 2], [69.4, -8.2, 3.3], [75, -9.8, 4.6]], SIDE = [a + 11, 9, 2.7, 1.4, 1], ONE = [a + 21, -.4, 7.6, 1.2, 1.1], TWO = [a + 48.6, 0, 9.4, 1.4, 1.05], HOLE = [a + 70, 0, 3, 1.5, 1.15], TWIN = [a + 103.4, 0, 13.4, 1.5, .84], POOLS = [SIDE, ONE, TWO, HOLE, TWIN, [a + 35.4, 9.6, 2.4, .8, 1], [a + 61.6, 9, 2.6, .8, 1.1]];
  const rim = s => 13.8 + 1.6 * sin(s * .19) + 1.1 * sin(s * .43 + 1), cracks = [a + 121.3, a + 130.1, a + 141];
  const bulge = (s0, e) => 1 + .05 * sin(e * 3 + s0) + .035 * sin(e * 5 + s0 * 2), edge = ([s0, u0, r, , wide], e, angle) => { const q = r * bulge(s0, angle) + e; return [s0 + cos(angle) * q, u0 + sin(angle) * q * wide]; };
  const from = ([s0, u0, r, , wide], s, u) => { const x = s - s0, y = (u - u0) / wide; return hypot(x, y) - r * bulge(s0, Math.atan2(y, x)); }, near = (s, u) => POOLS.reduce((q, p) => min(q, from(p, s, u)), 99); // (metres outside a pool's edge)
  const rock = (s, u) => .78 + .1 * sin(s * .5 + u * .4) + .08 * sin(u * .9 - s * .3) + max(0, -u - 7.2) * .3 - max(0, u - rim(s)) * 1 - .24 * (1 - smooth((s - a - .4 - 1.1 * sin(u * .7) - .5 * sin(u * 1.9)) / 2.6)); // (it rises from a column of the mesh on: else the pools' rims go under there; at the arch it comes up out of the sand)
  const Y = (s, u) => { let y = rock(s, u); for (const p of POOLS) y = mix(y, SEA - p[3] - .5, smooth((.74 - from(p, s, u)) / 1.1)); for (const c of cracks) { const x = abs(s - c - .2 * u) / (c > a + 137 ? 3.2 : 2.3); y = mix(y, min(y, -.9), (1 - smooth((x - .42) / .95)) * smooth((u + 9) / 5)); } return mix(y, -3, smooth((s - b + 6 + 1.4 * sin(u * .55)) / 7) * (1 - smooth((abs(u) - 9) / 4))); }; // (at the cave it goes down under the water, but only as wide as the cave)
  const grid = 1.7, U = [-19, -16, -13.2, -10.6, ...Array.from({ length: 12 }, (_, i) => -8.9 + i * grid), s => rim(s) - 2.4, s => rim(s) - .9, rim, s => rim(s) + 1.4, s => rim(s) + 5, s => rim(s) + 14];
  land(k, rows(a - 1, b + 4, [a, ...POOLS.map(p => p[0]), a + 38, a + 92, a + 114, ...cracks, b], { fine: grid, wide: 2.8, reach: 9 }).flatMap((s, i, all) => cracks.some(c => abs(c - s) < 4.4) && all[i + 1] ? [s, (s + all[i + 1]) / 2] : [s]), U, Y, { color: '#ab9580', nm: 'wave-cut rock',
    move: (s, u) => { for (const p of POOLS) { const e = from(p, s, u) - .8; if (abs(e) < grid * .55) return edge(p, .8, Math.atan2((u - p[1]) / p[4], s - p[0])); } return [s, u]; },
    tint: (s, u, y) => [['#8c7866', .9 * (1 - smooth((near(s, u) - .8) / 2.6))], ['#8c7866', smooth((.45 - y) / .5)], [C.pale, smooth((SEA - .1 - y) / .5)], [COLOR.deep, smooth((-3.4 - y) / 3)], ['#d6c3a4', .6 * smooth((y - 1.1) / 1.2)], [COLOR.sand, 1 - smooth((s - a - 1.2 - 1.3 * sin(u * .7) - .6 * sin(u * 1.9)) / 3.4)]] });
  for (const p of POOLS) { const [s0, u0, r, deep, wide] = p, q = r * 1.09 + .4; pool(k, (e, angle) => edge(p, e, angle), rock, deep, r, p === SIDE || p === HOLE); k.swim(s0 - q, s0 + q, u0 - q * wide, u0 + q * wide); }
  tide(k, a, b - 8, s => rim(s) + 1.5, { wide: 1.6, second: 3 });

  // one: a hole beside the way that breathes, and what it is good for
  k.y(a + 2, .8); k.y(a + 12, .85); breath(k, a + 11, 9, -.2, { up: 6.6, w: 5.6, vent: false }); step(k, a + 17.4, 11.6, 4.6, 5, 4.6, { deep: 1.5 }); step(k, a + 24.8, 11.2, 3, 3.6, 3.6);
  // two: stones, short and short; three: stones that climb
  step(k, a + 17.8, -.8, 1.1); step(k, a + 24.2, 1.1, 1.35); k.y(a + 18, 1.1); k.y(a + 25, 1.3); k.y(a + 29, .8); k.y(a + 39, .8);
  step(k, a + 43.6, -.9, 1.3); step(k, a + 49.4, 1.5, 2); step(k, a + 55.2, -.5, 2.7); k.y(a + 43, 1.2); k.y(a + 55.4, 2.6); k.y(a + 59.4, .9); k.y(a + 66, .9);
  // four: the sea lifts him over the wall; whoever does not trust it climbs the stones on the left
  breath(k, a + 70, 0, -.2, { up: 7.6, w: 6.4, phase: 2, vent: false }); for (const [s, u, y] of STAIRS) step(k, a + s, u, y, 3.5, 3.5, { foam: false });
  terrace(k, a + 73.6, a + 90.6, 6, 7.4); k.y(a + 70, 1.6); k.y(a + 74, 6); k.y(a + 90, 6); k.checkpoint(a + 77, -2.4, 6, 'The Breathing Rocks');
  rocks(k, 'sunnycliff', [[a + 81.6, -15.8, -1, 14, 18, 8, 78, COLOR.rock], [a + 79, 12.2, -2, 14, 14, 9, -84, COLOR.rock], [a + 88, 12.6, -2, 12, 10, 9, -74, COLOR.rock2]]); k.palm(a + 85.4, -5.8, 5.9, { k: 1.15, turn: 30, trunk: true }); k.palm(a + 80, 13.6, 11.6, { k: 1.2, turn: 200 });
  // five: twice in a row
  breath(k, a + 96.8, 0, -.2, { up: 5.4, phase: 1 }); breath(k, a + 104, 0, -.2, { up: 5.9, phase: 3 }); for (const [s, u, y] of [[93.8, -7.8, 3.2], [99.4, -8.8, 2], [105, -7.8, 2]]) step(k, a + s, u, y, 3.9); k.y(a + 94, 3); k.y(a + 106, 2.8);
  terrace(k, a + 108.4, a + 119.8, 2.6, 5.4); k.y(a + 110, 2.6); k.y(a + 119.6, 2.6);
  // and boards to the cave: short, short, long
  boards(k, a + 122.8, a + 128.6, 2.4, { base: -1.4, low: true }); boards(k, a + 131.6, a + 138.6, 2.4, { base: -1.4, low: true }); k.pennants(a + 138.3, 2.4, { w: 6.4 }); boards(k, a + 143.8, b + 13, [[a + 143.8, 2.4], [b - 6, 2.4], [b + 4, 1.9]], { base: -3, low: b - 6 });

  // the cliff comes forward: round this corner he sees the cave
  rocks(k, 'sunnycliff', [[a + 122.6, -10, -1.4, 10, 12.4, 9.4, 86, COLOR.rock], [a + 119.6, -14.6, -1.4, 13, 16, 9, 24, COLOR.rock2]]);

  whale(k, a + 66, 38, -62, 1);
  k.cliff(a + 8, b - 4, { u: [[a, 10], [a + 30, 13.5], [a + 72, 12], [a + 100, 13], [b, 10]], h: [[a, 26], [a + 80, 31], [b, 28]] }); k.fence(a, b, -1, { u: [[a, 5.6], [a + 5, 7], [a + 10, 10], [a + 22, 9.6], [a + 30, 9], [a + 60, 9], [a + 64, 10.4], [a + 69, 11.8], [a + 84, 11.8], [a + 92, 11], [a + 100, 10.8], [a + 106, 9.7], [a + 109, 8.1], [a + 115.6, 7.8], [a + 118.6, 4.9], [a + 127, 4.8], [a + 130, 7.6], [a + 136, 9], [b - 14, 9.6], [b - 5, 7.2], [b, 6.2]] });
  k.fence(a, b, 1, { u: s => min(rim(s) + 1, mix(5.6, 20, smooth((s - a - 1) / 13)), mix(6.2, 20, smooth((b - s) / 15)), mix(6.8, 20, smooth((abs(s - a - 82.4) - 9.4) / 5))) }); // (beside the terrace he is held at its edge: behind it is only a hole between two rocks)
  rocks(k, 'coastv2buttress', [[a + 33, -16.5, -1.2, 17, 13, 14, 70, C.wet], [a + 58, -16, -1.2, 16, 15, 14, 100, C.wet2], [a + 108, -15.4, -1.2, 18, 14, 15, 80, C.wet]]);
  reef(k, a + 6, b - 14, s => rim(s) + 5, s => rim(s) + 12, { n: 11, h: 2.6, w: 6.5 }); rocks(k, 'bayrock', [[a + 98, 34, -2.6, 26, 17, 20, 200, C.wet], [a + 130, 29, -2.6, 18, 11, 15, 100, C.wet2]]);
  const grow = list => list.map(([p, angle, z]) => [...edge(p, -.95, angle), SEA + .08, z]), lie = list => list.map(([p, angle, z]) => { const [s, u] = edge(p, 1.3, angle); return [s, u, rock(s, u) + .06, z]; });
  anemones(k, grow([[ONE, 1.2, 1.1], [ONE, -2, .9], [ONE, -.9, 1], [TWO, .8, 1.2], [TWO, -1.4, 1.2], [TWO, 2.2, 1], [TWIN, 1, 1.4], [TWIN, 1.9, 1.2], [TWIN, -.6, 1]]), C.coral); anemones(k, grow([[ONE, 1.6, .8], [ONE, -1.5, 1.1], [TWO, 1.2, .9], [TWO, -.9, .8], [TWO, -2.1, 1], [TWIN, 1.35, 1], [TWIN, 2.3, .9], [TWIN, -1.1, .9]]), '#a77cc0');
  stars(k, lie([[ONE, 2.2, .55], [ONE, -.5, .6], [TWO, 2.6, .6], [TWO, .5, .5], [TWO, -2.5, .5], [HOLE, 2, .6], [SIDE, -2, .5], [TWIN, .7, .6]]));
  // (thrown up, he lands between 203 and 212 however he presses: the crab waits behind that)
  // what he meets: an urchin and a crab on open rock, crates at the foot of the stairs, on the terraces and on the way back from the first hole
  k.enemy('spiker', a + 35, -1.6, .8, { range: 2 }); k.enemy('grunt', a + 85.6, .8, 6, { range: 2 }); k.crate(a + 81.6, -3.2, 6, 'multihit'); k.crate(a + 80.6, 3.4, 6); k.crate(a + 81.8, 3.4, 6);
  k.crate(a + 17.6, 12.2, 4.6); k.crate(a + 18.4, 11.4, 4.6); k.crate(a + 62.4, 3.8, rock(a + 62.4, 3.8) + .05); k.crate(a + 63.6, 3.8, rock(a + 63.6, 3.8) + .05); k.crate(a + 114, 2.4, 2.6); k.crate(a + 115.2, 2.4, 2.6); k.crate(a + 149.4, 2.2, 2.4); k.crate(a + 150.6, 2.2, 2.4);
  for (const [s, u, y] of [...STAIRS, [93.8, -7.8, 3.2], [99.4, -8.8, 2], [105, -7.8, 2], [24.8, 11.2, 3]]) k.fruit(a + s, u, y);
  k.side('the hole beside the way', [a + 3, 3, .9], [{ do: 'springs', s: a + 7.4, u: 8.4, jump: true, pads: [[a + 11, 9]], to: a + 17.2, u1: 11.4, y: 4.6 }, { do: 'hop', s: a + 19.6, u: 11.4, to: a + 24.6, u1: 11.2, y: 3 }, { do: 'hop', s: a + 26.4, u: 11, to: a + 30, u1: 6, y: .8 }, { do: 'run', s: a + 34, u: 3 }]);
  k.side('the stairs beside the great hole', [a + 58.8, 4, .9], [{ do: 'run', s: a + 60, u: -1 }, { do: 'hop', s: a + 61.6, u: -3.6, to: a + 63.4, u1: -6, y: 2 }, { do: 'hop', s: a + 65.8, u: -6.9, to: a + 68.8, u1: -8.1, y: 3.3 }, { do: 'hop', s: a + 71.2, u: -8.8, to: a + 74.4, u1: -9.6, y: 4.6 }, { do: 'hop', s: a + 76.4, u: -8.8, to: a + 79.4, u1: -5.2, y: 6 }]);
  k.side('the stairs beside the two holes', [a + 83.6, -3.2, 6], [{ do: 'hop', s: a + 89.6, u: -5, to: a + 93.2, u1: -7.6, y: 3.2 }, { do: 'hop', s: a + 95.5, u: -8, to: a + 98.7, u1: -8.7, y: 2 }, { do: 'hop', s: a + 101.1, u: -8.6, to: a + 104.3, u1: -7.9, y: 2 }, { do: 'hop', s: a + 106.7, u: -7.3, to: a + 110.6, u1: -3.4, y: 2.6 }]);
}, route(k, a, b) {
  k.run(a + 13); short(k, a + 13.2, a + 17.4, 1.1, { u1: -.8 }); short(k, a + 19.4, a + 24, 1.35, { u: -.8, u1: 1.1 }); short(k, a + 25.9, a + 30, .8, { u: 1.1, u1: 0 }); k.run(a + 39);
  short(k, a + 39.2, a + 43.2, 1.3, { u1: -.9 }); short(k, a + 45.2, a + 49.2, 2, { u: -.9, u1: 1.5 }); short(k, a + 51, a + 55, 2.7, { u: 1.5, u1: -.5 }); short(k, a + 56.8, a + 61, .8, { u: -.5, u1: 0 });
  k.run(a + 65); k.springs(a + 65.4, [[a + 70, 0]], a + 76, 6, { fruit: 0 }); k.run(a + 90); k.springs(a + 90.6, [[a + 96.8, 0], [a + 104, 0]], a + 111, 2.6, { fruit: 0 }); k.run(a + 119.8);
  short(k, a + 119.8, a + 124.4, 2.4); k.run(a + 128.6); short(k, a + 128.6, a + 133.2, 2.4); k.run(a + 138.6); k.hop(a + 138.6, a + 144.6, 2.4); k.run(a + 172);
  for (const [s, u, y] of [[11, 9, 4.9], [70, 0, 5.4], [96.8, 0, 3.9], [104, 0, 3.9]]) for (const h of [0, 1.3]) k.fruit(a + s, u, y + h); // (over a hole the fruit says: up)
} };
