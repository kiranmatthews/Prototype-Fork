// 09 Stump Stair: a stair of tree stumps climbs out of a soft hollow, left, right, left; then two broken steps up to a house on a ridge.
import * as THREE from 'three';
import { rect, cut, ngon, area, r2, PAL } from '../kit.mjs'; import { dress, bank, guard, treeline, tree, treehouse, Shape, BANKS, TINT } from '../scenery.mjs'; import { ROUTE } from '../route.mjs';
const H0 = 9.3, H1 = 10.8, FLOOR = 8.9, H2 = 15.6, MID = 17.3, RIDGE = 19, DEEP = FLOOR - .5; // heights: way in, first terrace, floor of the hollow, second terrace, broken step, ridge; how far down everything reaches
/** The stumps: centre f, r, height, radius. Left, right, left, each 1.2 m higher; the fourth stands off the line and pays two crates. */
const STUMPS = [[17.7, -1.5, 12, 2.15], [23.5, 1.7, 13.2, 2.15], [29.4, -1.3, 14.4, 2.2], [23.4, -4.9, 14.8, 2]], NEAR = 13, END = 34; // the hollow's near and far lip on the centre line
const BARK = ['#a07a52', '#72553a', '#3c2c1e'], WOOD = ['#efd9ac', '#866547', '#3f2e1f'], LEDGE = ['#bcc5ce', '#6d7781', '#2c3238'], TURF = ['#a9c97f', '#6d7781', '#2c3238'];
const mix = (a, b, t) => a + (b - a) * t, ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const wide = s => { const b = ease((s - 8) / 10); return [6 + 2.3 * b * ease((END + 7.5 - s) / 8), 6 + 1.4 * b * ease((END + 5 - s) / 10)]; }; // half widths [left, right]: the way swells into both banks round the hollow
const rim = s => s < 13 ? mix(H0, H1, ease((s - 3) / 3)) : s < 40 ? mix(H1, H2, Math.min(1, (s - 13) / 20)) : mix(mix(H2, MID, ease((s - 41.5) / 2.5)), RIDGE, ease((s - 48) / 3)); // height of the banks' foot: always a little ahead of the path
/** The centre line, sampled more finely where the banks swell and where the path bends; a hand's breadth longer than the section at both ends, so that no crack shows at the seams. */
const line = S => [-.25, 3, 6, 8, 10, 12.5, 15, 18, 22, 26, 30, 33, 35.5, 38, 41, 44, 46.5, 49, 51.5, 54, 56.5, 60, 64, 68, 72, 76, 80.25].map(s => { const F = S.sub(s).F; return { x: F.x, z: F.z, tx: F.sin, tz: -F.cos, h: rim(s), s }; });
/** Solid ground of any outline [[f, r], ...]: light top, dark sides. Like S.floor, with a third of the data. h = one height, or one per corner (then `faces` says how the top is cut into triangles). */
const land = (S, nm, outline, h, pal, bottom = DEEP, faces) => {
  const [top, side, deep] = (Array.isArray(pal) ? pal : PAL[pal]).map(c => { const q = new THREE.Color(c); return [q.r, q.g, q.b].map(r2); }); const w = S.w(outline).map((q, i) => [...q, h[i] ?? h]), n = w.length; if (area(w) > 0) { w.reverse(); faces = faces?.map(t => t.map(i => n - 1 - i)); }
  const H = w[0][2], [cx, cz] = [0, 1].map(j => r2(w.reduce((s, q) => s + q[j], 0) / n)), v = [], col = [], idx = [], up = ([a, b, c]) => area([w[a], w[b], w[c]]) < 0 ? [a, b, c] : [a, c, b];
  for (const [d, c] of [[0, top], [.32, top.map(q => r2(q * .82))], [.32, side], [null, deep]]) for (const [x, z, y] of w) { v.push(r2(x - cx), r2((d === null ? bottom : Math.max(bottom, y - d)) - H), r2(z - cz)); col.push(...c); }
  const tris = faces ?? THREE.ShapeUtils.triangulateShape(w.map(([x, z]) => new THREE.Vector2(x, z)), []); for (const t of tris) idx.push(...up(t)); for (const k of [0, 2]) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; idx.push(a, a + n, b + n, a, b + n, b); }
  return S.add({ t: 'mesh', p: [cx, H, cz], vertices: v, indices: idx, colors: col, solidSides: true, grindTopTriangles: tris.length, flatShading: true, tex: 'solid', nm: S.nm(nm) });
};
/** Its edge runs into the next, higher block. A grind along it would go on through that block's wall and drop him inside, so Grind leaves it alone. */
const still = c => { c.edgeGrinding = false; return c; };
/** A root: a strip of ground through cross-sections [f, r, h, half width]. */
const root = (S, nm, q) => { const n = q.length, side = k => q.map(([f, r, , half], i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [f - k * half * (b[1] - a[1]) / L, r + k * half * (b[0] - a[0]) / L]; });
  return land(S, nm, [...side(-1), ...side(1).reverse()], [...q, ...[...q].reverse()].map(p => p[2]), BARK, DEEP, q.slice(1).flatMap((_, i) => { const j = 2 * n - 1 - i; return [[i, i + 1, j - 1], [i, j - 1, j]]; })); };
/** Outline of a stump: round, with the slight waves of a trunk's foot. k = 1 is its rim, smaller follows it inwards like a growth ring. */
const lobes = ([f, r, , R], k = 1, n = 20) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, w = R * k * (1 + .022 * Math.cos(3 * a + f) + .014 * Math.cos(5 * a + r)); return [f + w * Math.cos(a), r + w * Math.sin(a)]; });
/** Bark rim, two growth rings and the heart, painted on every top; one mesh for all. */
const rings = (S, list) => { const O = S.F.p(23, 0, 13).map(r2), v = [], i = [], put = out => { const at = v.length / 3; for (const [f, r, h] of out) { const p = S.F.p(f, r, h); v.push(r2(p[0] - O[0]), r2(p[1] - O[1]), r2(p[2] - O[2])); } return at; };
  for (const q of list) { for (const [a, b, n] of [[1.004, .925, 20], [.7, .655, 16], [.4, .35, 12]]) { const ring = k => put(lobes(q, k, n).map(p => [...p, q[2] + .025])), A = ring(a), B = ring(b); for (let k = 0; k < n; k++) { const l = (k + 1) % n; i.push(A + k, B + k, B + l, A + k, B + l, A + l); } } const C = put(ngon(q[0], q[1], .2, 7).map(p => [...p, q[2] + .025])); for (let k = 1; k < 6; k++) i.push(C, C + k + 1, C + k); }
  S.add({ t: 'mesh', p: O, vertices: v, indices: i, color: '#a97f52', solid: false, vert: false, tex: 'solid', castShadow: false, nm: S.nm('growth rings') }); };
/** A drawing in one plain colour, no collision. */
const draw = (S, nm, shape, O, color, o = {}) => S.add({ t: 'mesh', p: O.map(r2), vertices: shape.v, indices: shape.i, color, solid: false, vert: false, flatShading: true, tex: 'solid', nm: S.nm(nm), ...o });
/** The joints between a deck's planks. */
const planks = (S, s0, s1, h, half = 5.95) => { const q = new Shape(), O = S.F.p(...S.at(s0, 0, h)), at = (s, r) => S.F.p(...S.at(s, r, h + .02)).map((v, i) => v - O[i]); for (let s = s0; s < s1; s += 1.6) q.face([at(s - .05, -half), at(s - .05, half), at(s + .05, half), at(s + .05, -half)], '#000'); draw(S, 'plank joints', q, O, '#b27c49', { castShadow: false }); };
/** A low handrail on the bank beside a deck, from s0 to s1. */
const rail = (S, side, s0, s1, h, posts = 4) => { const q = new Shape(), O = S.F.p(...S.at(s0, side * 6.2, h)), yaw = -S.F.heading + 15, at = (t, up) => { const p = S.F.p(...S.at(s0 + (s1 - s0) * t, side * 6.2, h + up)); return p.map((v, i) => v - O[i]); }; for (let i = 0; i < posts; i++) q.box(at(i / (posts - 1), .5), [.16, 1, .16], '#000', yaw); q.box(at(.5, 1), [.15, .15, s1 - s0], '#000', yaw); draw(S, 'porch rail', q, O, TINT.timberDark); };
export default S => {
  const all = line(S), arc = (c, near) => ngon(c, 0, 17, 48).filter(([f, r]) => (near ? f < c : f > c) && Math.abs(r) < 10).sort((a, b) => a[1] - b[1]), hollow = [...arc(NEAR + 17, true), ...arc(END - 17, false).reverse()]; // the hollow: two shallow arcs that meet in the banks
  // Way in, a root across the path (the board stops here), first terrace.
  land(S, 'Way in', rect(0, 6, -6, 6), H0, 'grass'); const sill = [[6, -6], [6.9, -6], [7.5, -3.4], [7, -.6], [7.7, 2], [7.2, 4.4], [7.5, 6.1], [6, 6]]; land(S, 'Root step', sill, H1, BARK);
  for (const q of cut(S.strip(all, wide, 6, 20), [hollow, sill])) land(S, 'First terrace', q.outline, H1, 'grass');
  // The hollow: soft brown floor from bank to bank, four stumps, a root along the right wall that leads back up. Behind every stump a broad root runs down its back: it fills just the place where the stump would hide him from the camera, and leads up again.
  S.pit('Hollow', rect(11, 36, -9, 8), { rim: H1, depth: H1 - FLOOR, kind: 'mud' }); STUMPS.forEach((q, i) => land(S, i < 3 ? `Stump ${i + 1}` : 'Bonus stump', lobes(q), q[2], WOOD)); rings(S, STUMPS);
  root(S, 'Root ramp', [[31, 5.6, FLOOR - .1, 1], [27, 6.3, 9.3, 1], [21, 6.5, 9.9, 1], [16.5, 6, 10.5, 1], [13.6, 5.2, H1, 1.1]]);
  still(root(S, 'Root 1', [[17.7, -1.5, 11.1, 2], [19.85, -1.5, 11.1, 1.95], [22, -1.6, 10.15, 1.65], [24.8, -1.7, FLOOR - .05, 1]])); still(root(S, 'Root 2', [[23.5, 1.7, 12.3, 2], [25.65, 1.7, 12.3, 1.95], [29, 1.8, 10.8, 1.85], [33.2, 2, FLOOR - .05, 1.6]]));
  still(root(S, 'Root 3', [[29.4, -1.3, 13.5, 2.05], [31.6, -1.3, 13.5, 2], [34.5, -1.4, 12.2, 2]])); still(root(S, 'Root 4', [[23.4, -4.9, 13.9, 1.9], [25.4, -4.9, 13.9, 1.85], [29.5, -5, 12.05, 1.75], [33.8, -5.1, 10.1, 1.6]]));
  // Second terrace, then two broken steps: the first begins on the right, the second on the left.
  for (const q of cut([S.strip(all, wide, 28, 44), S.on([[43.9, -6], [48, -6], [48, -.8], [44, .8], [43.9, .8]])], [hollow])) still(land(S, 'Second terrace', q.outline, H2, 'grass'));
  const step1 = [[44, 6], [44, .8], [48, -.8], [48, -6]], step2 = [[51, -6], [51, -.8], [55, .8], [55, 6]]; still(land(S, 'Broken step', S.on([...step1, ...step2], 2.5), MID, LEDGE, H2 - 1));
  land(S, 'Ridge', S.on([...step2, [67, 6], [67, -6]], 2.5), RIDGE, TURF, MID - 1); land(S, 'Porch', S.on(rect(67, 80, -6, 6)), RIDGE, 'deck'); planks(S, 67, 80, RIDGE); for (const k of [-1, 1]) rail(S, k, 67.3, 79.7, RIDGE);
  // Banks. On the ridge the left one lies flat: there stands the house, on the skyline from the first step on.
  const flat = s => ease((s - 47) / 6) * ease((76 - s) / 8), low = [.15, .25, .3, .4, .9], full = [.6, .9, 1.7, 2.2, 4.1];
  dress(S, all, { half: wide, foot: 7.5, sides: 'right', guard: false, trees: { every: 17 } });
  bank(S.k, S.nm('left bank'), all, -1, s => { const e = wide(s)[0], t = flat(s), y = i => mix(full[i], low[i], t); return [[e, -7.5], [e, y(0)], [e + 2.8, y(1)], [e + 3, y(2)], [e + 8, y(3)], [e + 34, y(4)]]; }, BANKS);
  for (const k of [-1, 1]) guard(S.k, S.nm(k < 0 ? 'left edge' : 'right edge'), all, k, s => wide(s)[k < 0 ? 0 : 1] + .1 + .06 * (Math.max(0, 1 - s / 3) - Math.max(0, 1 - (80 - s) / 3)), { down: 5, up: 22, gap: 2.5 }); // invisible edges: they begin a hand's breadth outside those of the section before and end inside those of the next, for a joint would stop whoever leans on it
  treeline(S.k, S.nm('left forest edge'), all, -1, 38, { h: 16, base: 1, color: '#a9bbab', seed: 4 });
  treehouse(S.k, S.nm('Ridge House'), ...S.F.at(...S.at(60, -14)), RIDGE + .3, { deck: 2.6, yaw: 25 });
  for (const [s, r, up, H] of [[9, -17, 2.6, 17], [30, -21, 3.2, 18], [76, -16, 2, 17]]) tree(S.k, S.nm('tree'), ...S.F.at(...S.at(s, r)), rim(s) + up, { H, clear: 6.5 });
  // Rewards: an arc of fruit over every hop, two crates on the tall stump, two in the pocket of the broken step, four beside the house.
  const hop = (a, b, up = 2) => S.fruit([.25, .5, .75].map(t => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t) + up * 3.4 * t * (1 - t)]), 'fruit arc'); hop([13, -.9, H1], STUMPS[0]); hop([18.9, -.9, 12], STUMPS[1]); hop([24.7, 1.2, 13.2], STUMPS[2]); hop([31, -1.2, 14.4], [35.6, -.8, H2]);
  S.fruit([S.at(39, .6, H2), S.at(42, 1.4, H2), S.at(47, 1.4, MID), S.at(50, .4, MID), S.at(58, -1, RIDGE), S.at(61, -1.8, RIDGE)]); S.fruit([[31.6, -5.05, 11.1], [29.6, -5, 12], [27.6, -4.95, 12.9]], 'fruit on the root');
  S.crates([0, 1.152].map(h => [23.3, -6, 14.8 + h])); S.crates([4, 5.18].map(r => S.at(54.1, r, MID))); S.crates([0, 1.152].flatMap(h => [-3.4, -4.58].map(r => S.at(64, r, RIDGE + h)))); S.checkpoint(...S.at(73, 0, RIDGE));
  // Camera: at the foot it looks up the whole stair to the house, then it takes its usual place.
  S.lane(S.path([[0, 0, H0], [13, 0, H1], [34, 0, H2], [44, 0, H2], [51, 0, MID], [57, 0, RIDGE], [80, 0, RIDGE]], 7)); S.view('first sight', [1, 0, H0], [22, 14, 40], { dist: 14, pitch: 14, feather: 6, target: 5 });
};
export const start = [1, 0, H0];
/** Up the stumps, one tap each. o goes to every jump. */
const stair = (B, o = {}) => { const [a, b, c] = STUMPS; B.to(11, -.9); B.tap(NEAR + .05, a[0], a[1], a[2], o); B.to(18.6, -1); B.tap(19.55, b[0], b[1], b[2], o); B.to(24.4, 1.2); B.tap(25.4, c[0], c[1], c[2], o); B.to(30.6, -1.2); B.tap(31.55, 35.8, -1, H2, o); };
const up = (B, s, r, top, r1 = r) => B.full(B.at(s - 1.2, r)[0], ...B.at(s + 1.8, r1), top); // a held jump up a step whose face stands at s
const steps = B => { B.to(...B.at(40, 1.2)); up(B, 44, 1.6, MID, 1.2); B.to(...B.at(48, .6)); up(B, 53, 0, RIDGE, -.4); };
export const run = B => { B.to(3, 0); B.tap(4.6, 8.4, 0, H1); stair(B); steps(B); B.to(...B.at(66, 0)); B.to(...B.at(72, 1)); B.to(...B.at(76.5, 0)); };
/** One jump straight from stump a to stump b, whatever way that points: a run of `back` metres, then a held jump at the rim. */
const across = (B, a, b, o = {}) => { const F = ROUTE.find(q => q.id === 's09').frame, L = Math.hypot(b[0] - a[0], b[1] - a[1]); B.in(F.next(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI), 'on the stumps'); if (o.place !== false) B.place(-(o.back ?? 1.3), 0, a[2]); B[o.jump ?? 'full'](a[3], L, 0, b[2]); return B.in(F, 's09'); };
const out = (B, f, r, tf, tr, top, o = {}) => { B.place(f, r, FLOOR); B.leap(0, tf, tr, { stand: true, hold: 26, top, floor: FLOOR - 1, ...o }); return B; }; // one jump out of the hollow, from where he stands
const climb = (B, q, a) => { const F = ROUTE.find(q => q.id === 's09').frame, L = Math.hypot(a[0] - q[0], a[1] - q[1]); B.in(F.next(q[0], q[1], Math.atan2(a[1] - q[1], a[0] - q[0]) * 180 / Math.PI), 'on the root'); B.place(0, 0, q[2]); B.tap(L - a[3] - 1.1, L, 0, a[2]); return B.in(F, 's09'); }; // from the low end of a root up its back and onto its stump
const [S1, S2, S3, TALL] = STUMPS, upTo = (B, o) => { B.place(9, -.5, H1); stair(B, o); return `grabs ${B.grabs ?? 0}`; };
export const plays = {
  'main line': B => { B.place(...start); run(B); return B.where(); },
  'every stump, 1 m early': B => upTo(B, { early: 1.25 }), 'every stump, at the last moment': B => upTo(B, { early: -.1 }), 'every stump, a held jump': B => upTo(B, { hold: 26 }),
  'broken steps on the left': B => { B.place(43, -3, H2); for (const [s, h] of [[48, MID], [51, RIDGE]]) B.tap(B.at(s - 1.3, -3)[0], ...B.at(s + .9, -3), h); return B.where(); }, 'broken steps on the right': B => { B.place(36, 3, H2); up(B, 44, 3.4, MID, 2.4); up(B, 55, 2, RIDGE); return B.where(); },
  'tall stump from the third': B => { across(B, S3, TALL); return `grabs ${B.grabs ?? 0}`; }, 'tall stump from the second': B => { across(B, S2, TALL); return `grabs ${B.grabs ?? 0}`; }, 'tall stump from the first': B => { across(B, S1, TALL); return `grabs ${B.grabs ?? 0}`; }, 'back to the line from the tall stump': B => { across(B, TALL, S3); return B.where(); },
  'out of the hollow by the root': B => { B.place(29, 2.5, FLOOR); B.to(31.8, 5.4, { stop: true, tol: .5 }); B.along([[31, 5.6], [27, 6.4], [21, 6.5], [16, 5.9], [13.6, 5], [11, 3.6]].map(q => [...q, 0])); if (B.h < H1 - .1) B.fail('not up'); return B.where(); },
  'up the root of every stump': B => { climb(B, [25.4, -1.7, FLOOR], S1); climb(B, [33, 2, FLOOR + .1], S2); climb(B, [33.6, -1.3, 12.6], S3); B.place(33, -7.6, FLOOR); B.leap(0, 33, -5.6, { stand: true, hold: 14, top: 10.45, floor: FLOOR - 1 }); climb(B, [33, -5.1, 10.5], TALL); return `grabs ${B.grabs ?? 0}`; },
  'from the root under the last gap up to the terrace': B => { B.place(31.9, -1.3, 13.4); B.tap(32.7, 35.5, -1.2, H2); B.place(32.6, .2, 13.1); B.leap(0, 35.5, .2, { stand: true, hold: 26, top: H2, floor: FLOOR }); return `grabs ${B.grabs ?? 0}`; },
  'out of the hollow in one jump': B => { const r = []; for (const [f, q, tf, tr, top] of [[14.4, 0, 11.5, 0, H1], [14.6, -1.5, 17.7, -1.5, 12], [20.6, 0, S2[0], S2[1], 13.2], [20.2, -5, S1[0], S1[1], 12], [27, 0, S2[0], S2[1], 13.2]]) { B.grabs = 0; out(B, f, q, tf, tr, top); r.push(`from f${f} r${q}: ${B.grabs ? 'grab' : 'clean'}`); } return r.join(', '); },
};
