// What the ride round the brim and the leap share: the lake that has come up to the road, the great stones that shoot out of it, jets, broken rock, and how he is ridden.
// The board: with Jump held he rolls at 23 m/s, and an ollie keeps him .55 s and some 12 m in the air. So a beat of the tune is 37 m here, two and a half times what it is on foot.
import { clamp, hash, lerp, n2, rad, range, shade } from '../kit.mjs';
import { PAINT, facets, rgb, rng, shine, strip } from '../look.mjs';
import { BEATS } from './tune.mjs';

/** A field of ash from a to b that takes his speed little by little, where one whole sheet would stop him dead: strips .7 m long that brake him, closer and closer together, and thin ash between them that does not. All of it is painted alike. [from, to, does it brake?] */
export const ripples = (a, b, gap = 1.9) => { const list = []; for (let s = a; s < b - .7; gap *= .92) { const e = Math.min(b, s + .7 + gap); list.push([s, s + .7, true], [s + .7, e, false]); s = e; } list.at(-1)[1] = b; return list; };
export const LAVA = -.7, SAND = '#6a6f8c';                  // the brim-full lake, metres over the road; ash that takes his speed, painted like the sand of the lagoon
/** On the board: rides on with Jump down, u metres to the right of the line, and lets go at station `at`. Over the last 9 m and in the air the stick only points ahead: there it would send him off askew, here it would turn the board under him. */
export function* hop(r, at, u = 0) { yield* r.ollie(at, { u: s => s > at - (r.run_.options.keys ? 5 : 9) ? r.u : u, land: false }); for (let n = 0; r.on === 'air' && n < 200; n++) yield* r.hold({ y: 1 }); if (r.on !== 'ground') r.fail(`came to ${r.on}`); r.run_.mark('land'); }

/** The plan of a point beside the course, [x, z]. */
export const flat = (c, s, u) => { const [x, , z] = c.p(s, u); return [x, z]; };
/** A line of light on the road from station a to b, `w` metres wide round u, 7 cm over the line's own height or at `y(s)`. */
export const line = (c, nm, a, b, u, { w = .28, y, hex = PAINT.edge } = {}) => { const S = range(a, b, Math.min(2, b - a)), at = (s, e) => c.p(s, u + e * w / 2, y ? { y: y(s) } : { lift: .07 }); return faces(nm, S.slice(1).map((s, i) => [hex, at(S[i], -1), at(S[i], 1), at(s - .01, 1), at(s - .01, -1)]), shine(hex)); };
/** Faces of one colour each, [colour, corner, corner, …], seen from the side on which their corners run anticlockwise. */
export const faces = (nm, list, extra = {}) => ({ nm, ...facets(list.flatMap(([hex, ...q]) => q.slice(2).map((p, i) => [q[0], q[i + 1], p, rgb(hex)])), { color: '#ffffff', solid: false, castShadow: false, ...extra }) });
/** Loose blocks in one part: each keeps its own eight corners, so that a cue with `burst` can throw them. `list`: [eight corners, the near four below and above first; colour below, colour above]. */
export function blocks(nm, list, extra = {}) {
  const at = list[0][0][0].map(Math.round), vertices = [], colors = [], indices = [];
  for (const [q, low, high] of list) { const n = vertices.length / 3; q.forEach((p, i) => { vertices.push(...p.map((v, k) => n2(v - at[k]))); colors.push(...rgb(i % 4 < 2 ? low : high)); }); for (const [a, b, c, d] of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]]) indices.push(n + a, n + b, n + c, n + a, n + c, n + d); }
  return { t: 'mesh', nm, p: at, vertices, colors, indices, tex: 'solid', color: '#ffffff', flatShading: true, solid: false, castShadow: false, ...extra };
}
/** Round lumps that a cue with `burst` throws, `n` of them within `r` metres of a point, [smallest, largest] across: nothing is seen of them before. A splinter `under` metres below makes them all go up. */
export function lumps(nm, [x, y, z], n, r, [small, large], cue, { under = 7, seed = nm, high = 1 } = {}) {
  const rand = rng(Math.round(hash(seed) * 1e6)), vertices = [], indices = [], add = (p, s) => { const k = vertices.length / 3; for (const [i, j, l] of [[1, 0, 0], [-1, 0, 0], [0, 1.35, 0], [0, -1.35, 0], [0, 0, 1], [0, 0, -1]]) vertices.push(n2(p[0] + i * s), n2(p[1] + j * s), n2(p[2] + l * s)); indices.push(...[0, 2, 4, 4, 2, 1, 1, 2, 5, 5, 2, 0, 4, 3, 0, 1, 3, 4, 5, 3, 1, 0, 3, 5].map(i => i + k)); };
  for (let i = 0; i < n; i++) { const a = rand() * 6.283, q = r * Math.sqrt(rand()); add([Math.sin(a) * q, rand() * high, Math.cos(a) * q], (small + (large - small) * rand() ** 2) / 2); } if (under) add([0, -under, 0], .02);
  return { t: 'mesh', nm, p: [x, y, z].map(n2), vertices, indices, tex: 'solid', ...shine(PAINT.hot), cue: { ...cue, hidden: true } };
}

/** A cue for him anywhere on the road from station a to b: a stretch and not a line, so that it also comes for somebody who is set down behind the line. */
export const stretch = (c, a, b, extra = {}, { w = 24, h = 15 } = {}) => c.cue((a + b) / 2, { zone: { w, h, l: b - a, lift: h / 2 - 2.5 }, ...extra });
/** The same for a box in world axes, [[x, x], [y, y], [z, z]], as `around` gives it. */
export const inside = (Q, extra = {}) => ({ by: 'runner', zone: [...Q.map(([a, b]) => (a + b) / 2), ...Q.map(([a, b]) => b - a)].map(n2), ...extra });

// --- the great stones ---------------------------------------------------------------------------------------------------
const DEEP = 11;
/**
 * A great stone from station a to b, `sides(s)` its left and right edge and `y` its top. It waits unseen under the lava, shoots up when
 * the cue `comes(extra)` says so, and stays. Light runs round the edge of it, its foot glows, and lava runs off it as it comes.
 */
export function great(c, nm, a, b, { sides, y, comes, quake = .3 }) {
  const cue = extra => comes({ hidden: true, from: { move: [0, -DEEP - 2, 0] }, seconds: .4, ease: 'launch', ...extra }), S = range(a, b, 1.5), P = (s, side, up, out = 0) => c.p(s, sides(s)[side] + (side ? out : -out), { y: up });
  c.course.group = c.id; c.course.ground(nm, c.from + a, c.from + b, { edge: s => sides(s - c.from), depth: DEEP, color: BEATS.top, sideColor: BEATS.color, ds: 1.5, y: () => y + c.y0, extra: { cue: cue({ quake, dust: 2 }) } });
  // its light: a broad line where he leaves it, a fine one along both sides
  const up = y + .04, along = side => S.slice(1).map((s, i) => { const q = [P(S[i], side, up), P(S[i], side, up, -.22), P(s, side, up, -.22), P(s, side, up)]; return [PAINT.edge, ...(side ? q.reverse() : q)]; }), across = (s, d) => [PAINT.edge, P(s, 0, up), P(s, 1, up), P(s + d, 1, up), P(s + d, 0, up)];
  c.put(faces(`${nm} · its light`, [...along(0), ...along(1), across(b - .5, .5), across(a, .22)], { ...shine(PAINT.edge), cue: cue() }));
  // its foot, hot from the lake, and what runs off it
  const wall = (f, extra) => S.slice(1).flatMap((s, i) => [0, 1].map(side => { const q = [P(S[i], side, f[0], .05), P(s, side, f[0], .05), P(s, side, f[1], .05), P(S[i], side, f[1], .05)]; return [extra, ...(side ? q.reverse() : q)]; })), ends = [[a - .05, 0, 1], [b + .05, 1, 0]].map(([s, l, r]) => [PAINT.throat, P(s, l, LAVA - .3), P(s, r, LAVA - .3), P(s, r, LAVA + .75), P(s, l, LAVA + .75)]);
  c.put({ ...faces(`${nm} · its hot foot`, [...wall([LAVA - .3, LAVA + .75], PAINT.throat), ...ends], shine(PAINT.throat)), cue: cue() });
  const rand = rng(Math.round(hash(nm) * 1e6)), run = range(a + 1, b - 1, 2.4).flatMap(s => [0, 1].map(side => { const w = .25 + .5 * rand(), l = .8 + 2.2 * rand(), q = [P(s - w, side, y - l, .1), P(s + w, side, y - l, .1), P(s + w, side, y + .05, .1), P(s - w, side, y + .05, .1)]; return [PAINT.hot, ...(side ? q.reverse() : q)]; }));
  c.put({ ...faces(`${nm} · lava running off it`, run, shine(PAINT.hot)), cue: comes({ hidden: true, delay: .38, to: { move: [0, -4, 0] }, seconds: 1.5, ease: 'fall', gone: true }) });
  for (const s of range(a + 2, b - 2, 8)) for (const [side, u] of sides(s).entries()) c.put(lumps(`${nm} · splash`, c.p(s, u + (side ? 2.4 : -2.4), { y: LAVA - 1.2 }), 7, 1.2, [.25, .8], comes({ delay: .08, burst: 12 }), { seed: nm + s + side })); // (beside it: what falls on the stone would lie there glowing)
  return c;
}

// --- fire ---------------------------------------------------------------------------------------------------------------
/** Three blades of light through one upright line, `high` metres tall from the foot at y 0. */
const blades = (wide, high, n = 3) => { const v = [], i = []; for (let k = 0; k < n; k++) { const a = k * Math.PI / n, x = Math.cos(a), z = Math.sin(a), m = v.length / 3; for (const [q, h] of [[-.8, 0], [.8, 0], [1, .12], [.72, .5], [0, 1], [-.72, .5], [-1, .12]]) v.push(n2(q * wide / 2 * x), n2(h * high), n2(q * wide / 2 * z)); for (let j = 1; j < 6; j++) i.push(m, m + j, m + j + 1); } return { vertices: v, indices: i }; };
/** A jet that shoots up out of the lake at the world point [x, z] and is gone, with lava that falls back from it. `cue(extra)` sets it off. */
export function jet(c, nm, [x, z], cue, { high = 26, wide = 4, blobs = 22 } = {}) {
  const y = c.y0 + LAVA - .2, up = { move: [0, n2(high), 0] };
  c.put({ t: 'mesh', nm, p: [n2(x), n2(y - high), n2(z)], ...blades(wide, high), tex: 'solid', ...shine(PAINT.lava), doubleSided: true, cue: cue({ hidden: true, to: up, seconds: 1.2, ease: 'launch', gone: true }) },
    { t: 'mesh', nm: `${nm} · its heart`, p: [n2(x), n2(y - high), n2(z)], yaw: 30, ...blades(wide * .5, high * .8), tex: 'solid', ...shine('#ffc65a'), doubleSided: true, cue: cue({ hidden: true, to: up, seconds: 1.2, ease: 'launch', gone: true }) },
    lumps(`${nm} · falling back`, [x, y - 1.5, z], blobs, wide * .4, [.35, 1.3], cue({ burst: Math.min(34, 12 + high * .55), quake: .2 })));
  return c;
}
/** A low fire that comes up and stays where a stone has no ground: he looks over it at what comes next. */
export function fire(c, nm, [x, z], cue, { high = 3.6, wide = 3.6 } = {}) {
  const y = c.y0 + LAVA - .2, from = { move: [0, -high - 1, 0] };
  for (const [part, w, h, hex, speed] of [['', wide, high, PAINT.lava, 150], [' · its heart', wide * .55, high * .82, PAINT.hot, -260]]) c.put({ t: 'mesh', nm: `${nm}${part}`, p: [n2(x), n2(y), n2(z)], ...blades(w, h, 4), tex: 'solid', ...shine(hex), doubleSided: true, turning: { axis: [0, 1, 0], speed }, cue: cue({ hidden: true, from, seconds: .5, ease: 'launch' }) });
  return c;
}
/** A flickering rim of heat along a line of world points, `wide` metres to its right. */
export const foam = (nm, left, right, extra = {}) => ({ nm, ...strip(left, right, { tex: 'custard-foam', color: PAINT.hot, opacity: 1, solid: false, ...extra }), uvs: left.flatMap((_, i) => [i * .7, 0, i * .7, 1]) });

// --- rock ---------------------------------------------------------------------------------------------------------------
/** A tooth of rock: a leaning stump with a broken end, standing on `foot`. */
export function tooth(b, [x, y, z], wide, high, lean, yaw, hex, seed) {
  const a = rad(yaw), n = 6, ring = (r, h, dx, k) => range(0, n - 1, 1).map(i => { const t = i / n * 6.283 + .4, q = r * (.82 + .36 * hash(seed, k, i)), u = Math.cos(t) * q + dx, v = Math.sin(t) * q * .8; return [x + u * Math.cos(a) + v * Math.sin(a), y + h * (k > 1 ? .82 + .36 * hash(seed, 'top', i) : 1), z - u * Math.sin(a) + v * Math.cos(a)]; });
  const R = [ring(wide * .62, -4, 0, 0), ring(wide * .5, high * .35, lean * .3, 1), ring(wide * .24, high, lean, 2)], hull = []; for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, q = k * n; hull.push(q + i, q + n + i, q + n + j, q + i, q + n + j, q + j); } for (let i = 1; i < n - 1; i++) hull.push(2 * n, 2 * n + i + 1, 2 * n + i);
  return b.add(R.flat(), hull, shade(hex, (hash(seed, 'tone') - .5) * .2));
}
/** A line through points, rounded off, `n` pieces from each to the next. */
export const through = (P, n = 4) => P.flatMap((p, i) => { if (i === P.length - 1) return [p]; const q = P[i + 1], a = P[i - 1] ?? p, d = P[i + 2] ?? q; return range(0, n - 1, 1).map(k => { const t = k / n; return p.map((v, j) => .5 * (2 * v + (q[j] - a[j]) * t + (2 * a[j] - 5 * v + 4 * q[j] - d[j]) * t * t + (3 * v - a[j] - 3 * q[j] + d[j]) * t ** 3)); }); });
/** What a table [[station, value], …] says at a station, straight between its entries. */
export const between = (table, s) => { let i = 1; while (i < table.length - 1 && table[i][0] < s) i++; const [p, q] = [table[i - 1], table[i]]; return lerp(p[1], q[1], clamp((s - p[0]) / (q[0] - p[0]), 0, 1)); };
