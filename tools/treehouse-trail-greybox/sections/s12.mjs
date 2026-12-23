// 12 Crown Village: decks in the treetops, bent round a deep clearing. Loose planks, a checkerboard, round decks that nearly touch, a balcony with pieces missing.
import { rect, ngon, roadAt } from '../kit.mjs'; import { frameAt } from '../spine.mjs'; import { treeline, Soft, TINT } from '../scenery.mjs'; import { slab, Mass, wall, DRAWN } from './s11.mjs';
const H = 32.6, FLOOR = 12, CATCH = 31.25, PORCH = 36.2; // first decks, forest floor, the lower deck that catches him, the great porch
const LOW = ['#8f6239', '#5f4127', '#38260f'], WALL = ['#e6d3ac', '#e3cda0', '#bfa67a'], BARK = [TINT.trunk, TINT.trunk, TINT.trunkDark], ROOF = '#b5764f', GLOW = '#ffd27a', BEAM = '#7a5535', LIT = { emissive: '#b98c3c' };
const DISCS = [[54.2, -1.6, 6, 33.4], [67.4, 2.2, 6, 34.6], [80.6, -1.6, 6, 35.4]]; // round decks: s, r, radius, height
const BOARD = { s: 32, r: -.5, f: -9 }, cell = (i, j) => [BOARD.f + 1.7 + 3 * i, BOARD.r + 3 * j]; // the checkerboard lies straight, in a frame at s 32: row i, column j

// ---- helpers ----
/** Points of a straight work frame T in the section's own f, r. */
const from = (S, T, q) => q.map(([f, r, ...h]) => { const [x, z] = T.F.at(f, r), F = S.F; return [(x - F.x) * F.sin - (z - F.z) * F.cos, (x - F.x) * F.cos + (z - F.z) * F.sin, ...h]; });
/** The section's own f, r as points of a straight work frame T. */
const into = (S, T, q) => q.map(([f, r]) => { const [x, z] = S.F.at(f, r), F = T.F; return [(x - F.x) * F.sin - (z - F.z) * F.cos, (x - F.x) * F.cos + (z - F.z) * F.sin]; });
/** A slab whose top climbs from height a at f0 to b at f1. */
const ramp = (S, nm, outline, [f0, a], [f1, b], o) => { const c = slab(S, nm, outline, b, o), v = c.vertices, F = S.F; for (let i = 0; i < v.length * .75; i += 3) { const f = (c.p[0] + v[i] - F.x) * F.sin - (c.p[2] + v[i + 2] - F.z) * F.cos; v[i + 1] = Math.round((v[i + 1] - (b - a) * (f1 - f) / (f1 - f0)) * 100) / 100; } return c; };
/** A post from the forest floor up to `top`, thinner on the way. */
const leg = (m, S, f, r, top, R = .4) => m.bar(S, [f, r, FLOOR - .3], [f, r, top], R * 1.5, 4, R);
/** A house in road coordinates [s0, s1, r0, r1]: walls, corner posts, hip roof; drawn only, for a solid wall top is a ledge he can catch and then he stands inside the roof. Whoever places one puts a hold before it. panes: lit windows, or doors with a 1 at the end: [side, from, to, low, high], side 'l' or 'r' (along s), 'a' or 'b' (its ends, along r). o: band = height of the beam round it, porch = how far the roof reaches out on its left. */
const house = (S, nm, [s0, s1, r0, r1], base, eaves, rise, panes, o = {}) => {
  slab(S, nm, S.on(rect(s0, s1, r0, r1), 4), eaves - .4, { bottom: base - .8, pal: WALL, ...DRAWN });
  const { band = 3, porch = .9 } = o, e = .9, n = Math.max(1, Math.ceil((s1 - s0) / 4)), m = (s0 + s1) / 2, q = (r0 + r1) / 2, W = (r1 - r0) / 2, L = (s1 - s0) / 2, keep = Math.max(.02, (L - W * .8) / L), t = Array.from({ length: n + 1 }, (_, i) => i / n * 2 - 1);
  const ring = (l, w, h, v = w) => [...t.map(u => S.at(m + u * l, q - v, h)), ...t.slice().reverse().map(u => S.at(m + u * l, q + w, h))]; new Mass().loft(S, [ring(L, W, eaves - .3), ring(L + e, W + e, eaves - .35, W + porch), ring(L * keep, .12, eaves + rise)]).put(S, nm + ' roof', ROOF);
  const at = (d, k) => ({ l: () => S.at(k, r0 - .05), r: () => S.at(k, r1 + .05), a: () => S.at(s0 - .05, k), b: () => S.at(s1 + .05, k) })[d](), glow = new Mass(), dark = new Mass(), beams = new Mass(); for (const [d, a, b, low, high, door] of panes) (door ? dark : glow).pane(S, at(d, a), at(d, b), base + low, base + high);
  for (const [s, r] of [[s0, r0], [s1, r0], [s1, r1], [s0, r1]]) beams.bar(S, S.at(s, r, base - .8), S.at(s, r, eaves - .45), .2); for (const r of [r0, r1]) for (let i = 0; i < n; i++) beams.bar(S, S.at(m + t[i] * L, r, base + band), S.at(m + t[i + 1] * L, r, base + band), .14);
  if (glow.v.length) glow.put(S, nm + ' windows', GLOW, LIT); if (dark.v.length) dark.put(S, nm + ' door', TINT.dark); beams.put(S, nm + ' beams', BEAM);
};
/** A round hut on its own trunk, seen from afar: deck at h, wall radius R. */
const hut = (S, s, r, h, R, turn = 0) => { const c = S.at(s, r), ring = (q, y, n = 8) => ngon(...c, q, n, turn).map(p => [...p, y]), put = (nm, col, m, o) => m.put(S, 'Hut ' + nm, col, o), w = ring(R + .04, 0), g = new Mass();
  put('trunk', TINT.trunk, new Mass().loft(S, [ring(1.9, FLOOR - .4, 7), ring(1.15, FLOOR + 3, 7), ring(.85, h - .5, 7)])); put('walls', TINT.timber, new Mass().loft(S, [ring(R * .5, h - 1.6), ring(R + 1.3, h - .4), ring(R + 1.3, h)]).loft(S, [ring(R, h), ring(R, h + 2.9)])); put('roof', ROOF, new Mass().loft(S, [ring(R, h + 2.8), ring(R + .9, h + 2.7), ring(.05, h + 3 + R * 1.05)]));
  for (const k of [0, 2, 3, 5, 6]) { const a = w[k], b = w[(k + 1) % 8], mix = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; g.pane(S, mix(.28), mix(.72), h + 1.1, h + 2.2); } put('windows', GLOW, g, LIT); };

/** A tree on the forest floor, H high, trunk radius R: pads = leaf masses [sideways, height as a part of H, radius], n-sided. */
const plant = (S, nm, s, r, H, R, i, pads, n = 7) => { const c = S.at(s, r), l = new Soft(), g = i * 2.3; new Mass().bar(S, [...c, FLOOR - .3], [...c, FLOOR + H * .86], R * 1.5, 6, R * .45).put(S, nm, TINT.trunk); pads.forEach(([d, y, W], k) => l.blob([Math.sin(g) * d, H * y, Math.cos(g) * d], W, .62, i + k, n)); l.put(S.k, S.nm(nm + ' leaves'), S.F.p(...c, FLOOR), [TINT.leaf, TINT.leafDark, TINT.leafLight][i % 3]); };

export default S => {
  const T = S.sub(BOARD.s, H), on = q => S.on(q, 3.5), side = q => S.path(q, 3.5).map(([f, r]) => [f, r]), wood = new Mass(), legs = new Mass();
  // s 0-12: the rock edge, the first deck
  S.floor('Rock edge', rect(0, 6, -6, 6), { h: H, bottom: FLOOR - 1, pal: 'rock' }); slab(S, 'First deck', on([[6, -6], [9, -6], [12, -3.2], [12, 3.2], [9, 6], [6, 6]]), H);
  // s 12-23: three loose planks, each laid like a lid on a low frame. 1.35 m below lies a deck that catches him: brown, close, and he climbs out again just by walking on (the game does that by
  // itself from .53 to 1.9 m). Too low to get under anything. A plank's own sides stop nobody, the frame does; its far side is open, so a plank that grows back never shuts him in.
  // The deck ends under the third row of the checkerboard
  for (const s of [14.1, 17.5, 20.9]) { const P = S.sub(s, H), frame = (f, r, l, w) => P.box('Plank frame', f, r, H - .45, [l, H - .45 - CATCH, w], BEAM, { edgeGrinding: false }); P.crumble('Loose plank', 0, 0, H, [2.6, 3.4]); frame(-1.24, 0, .12, 3.4); for (const q of [-1, 1]) frame(.06, q * 1.64, 2.48, .12); }
  const rim = [[...side([[6, -6], [13, -6], [22, -9.3]]), ...from(S, T, [[.4, -9.8]])], [...from(S, T, [[.4, 8.8]]), ...side([[22, 9], [13, 6], [6, 6]])]]; slab(S, 'Catch deck', rim.flat(), CATCH, { bottom: CATCH - .8, pal: LOW, edgeGrinding: false });
  // The first row of the checkerboard is one bar from rail to rail: he arrives. Beside the planks a wide ramp leads up to it on either hand, so whoever fell just goes on, on foot or on the board
  const edges = [[...rim[0], ...from(S, T, [[.4, -8.1]])], [...from(S, T, [[.4, 7.1]]), ...rim[1]].reverse()], inward = (q, k) => { const c = S.at(20, 0); return into(S, T, q.map(([f, r]) => { const d = Math.hypot(c[0] - f, c[1] - r); return [f + (c[0] - f) / d * k, r + (c[1] - r) / d * k]; })); }, line = edges.map(q => inward(q, .15)), UP = [-14, -9, BOARD.f + 3.4]; // the rail's two lines; foot of the ramps, front and back of the bar
  const on2 = (q, f) => { const k = q.findIndex((p, i) => i && p[0] >= f), [a, b] = [q[k - 1], q[k]]; return a[1] + (b[1] - a[1]) * (f - a[0]) / (b[0] - a[0]); };
  for (const k of [-1, 1]) { new Mass().rail(S, [.15, 3.05, 5.9].map(f => [f, k * 5.87, H]), 1.05, 3).put(S, 'rock edge rail', TINT.timberDark); wall(S, 'rock edge rail hold', [[0, k * 6], [6, k * 6]], H - 1.5, 6.4); } // the cascade's rail runs on to the first deck
  line.forEach((q, i) => { const m = new Mass(), cut = (f, h) => [f, on2(q, f), h]; m.rail(T, [...q.filter(p => p[0] < UP[0]).map(p => [...p, CATCH]), cut(UP[0], CATCH), cut(UP[1], H), cut(UP[2] - .1, H)], 1.05, 3).rail(T, [cut(UP[2] + .1, CATCH), ...q.filter(p => p[0] > UP[2] + .2).map(p => [...p, CATCH])], 1.05, 3).put(S, 'catch deck rail', '#5f4127'); wall(T, 'catch deck rail hold', inward(edges[i], 0), CATCH - .5, 6.4); });
  const [L, R] = line.map((q, i) => UP.map(f => [f, on2(q, f) + (i ? .2 : -.2)])), low = { bottom: CATCH - .4, pal: ['#b07c49', '#6b4a2d', '#38260f'], edgeGrinding: false }; slab(T, 'First row', [L[1], L[2], R[2], R[1]], H, { bottom: CATCH - .3 });
  for (const [nm, a, b, q] of [['left', L[0], L[1], [[-2.4, -8.96], [-2.55, -9.43], [-3.05, -11.98], [-3.21, -12.66], [-3.55, -14]]], ['right', R[0], R[1], [[1.12, -8.96], [.91, -10.08], [.41, -12.63], [.21, -13.51], [.09, -14]]]]) ramp(T, 'Ramp back up ' + nm, [a, [-8.96, b[1]], ...q.map(([r, f]) => [f, r])], [UP[0], CATCH - .04], [UP[1], H - .02], low);
  // s 26-41: the checkerboard. Walk the corners, or hop straight over the holes; two rows over the catch deck, then only air below
  for (let i = 1; i < 6; i++) for (let j = -2; j <= 2; j++) if ((i + j) % 2 === 0) { const [f, r] = cell(i, j); slab(T, 'Square', rect(f - 1.7, f + 1.7, r - 1.7, r + 1.7), H); if (i < 3) wood.bar(T, [f, r, CATCH], [f, r, H - .7], .2); else leg(legs, T, f, r, H - .7, .34); }
  for (const [f, r] of [[-19, 0], [-9, -8.6], [-9, 7.6], [-.6, -8.8], [-.6, 7.8], [-.6, -.5]]) leg(legs, T, f, r, CATCH - .8, .5);
  // s 41-47: a deck to catch his breath
  slab(T, 'Board deck', [[9, -7.5], [13, -7.5], [14.8, -4], [14.8, 4], [13, 6.5], [9, 6.5]], H); for (const [f, r] of [[10.5, -6.3], [10.5, 5.3], [13, 0]]) leg(legs, T, f, r, H - .7, .5);
  // s 48-87: three round decks on great trunks, nearly touching where the line crosses
  DISCS.forEach(([s, r, R, h], i) => { const c = S.at(s, r), ring = (q, y) => ngon(...c, q, 9).map(p => [...p, y]); slab(S, 'Round deck ' + (i + 1), ngon(...c, R, 18), h, i === 2 ? { edgeGrinding: false } : {}); /* a tree stands in the third one's rim */ new Mass().loft(S, [ring(2.6, FLOOR - .4), ring(1.6, FLOOR + 4), ring(1.15, h - .6)]).put(S, 'Great trunk', TINT.trunk);
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, p = (q, y) => [c[0] + Math.cos(a) * q, c[1] + Math.sin(a) * q, y]; wood.bar(S, p(.8, h - 5), p(R * .8, h - .7), .2); } });
  // a tree grows through the rim of the third; beside the second a hut with a flat roof: a bounce off the Mossback's shell gets him up there (so does a double jump)
  const tr = S.at(82.6, 4); slab(S, 'Tree through the deck', ngon(...tr, .65, 7), 48, { bottom: FLOOR - 1, pal: BARK, edgeGrinding: false }); { const p = S.F.p(...tr, 46), l = new Soft(); [[1.2, 2.2, .6, 4.6], [-1.6, 4.6, -.8, 3.8], [.8, 6.6, -.6, 3]].forEach(([x, y, z, R], i) => l.blob([x, y, z], R, .62, i + 2)); l.put(S.k, S.nm('Tree through the deck leaves'), p, TINT.leafDark); }
  S.enemy('turtle', ...S.at(67.4, 2.9), DISCS[1][3], { range: 2, speed: 1.4 });
  const K = S.sub(67.4, 34.6), roof = 39.2; slab(K, 'Roof hut', rect(-2.6, 2.6, 8.2, 13.4), roof - .4, { bottom: 33.8, pal: WALL, edgeGrinding: false }); slab(K, 'Flat roof', rect(-3.1, 3.1, 7.7, 13.9), roof, { bottom: roof - .45 });
  new Mass().pane(K, [-1.6, 8.15], [-.3, 8.15], 35.9, 37.4).pane(K, [-2.65, 9.6], [-2.65, 11.6], 35.9, 37.4).put(K, 'Roof hut windows', GLOW, LIT); new Mass().pane(K, [.5, 8.15], [1.9, 8.15], 34.62, 37.1).put(K, 'Roof hut door', TINT.dark); for (const [f, r] of [[-2.1, 9], [2.1, 9], [2.1, 12.8], [-2.1, 12.8]]) leg(legs, K, f, r, 33.8, .32);
  // s 88-118: the balcony of the great house. Three metres missing, then a longer gap half bridged by one loose plank
  [[88.2, 97], [100, 107], [110.6, 118]].forEach(([a, b], i) => { slab(S, 'Balcony ' + (i + 1), on(rect(a, b, -2.6, 2.5)), 35.4, i === 2 ? { edgeGrinding: false } : {}); /* the third one ends in the great porch */ const rail = S.path([[a + .15, 2.4, 35.4], [b - .15, 2.4, 35.4]], 3); new Mass().rail(S, rail).put(S, 'balcony rail', TINT.timberDark); wall(S, 'balcony rail hold', S.path([[a, 2.5, 35.4], [b, 2.5, 35.4]], 3), 34.5); for (const s of [a + .8, b - .8]) leg(legs, S, ...S.at(s, 1.9), 34.7, .36); });
  S.sub(108.8, 35.4).crumble('Loose plank', 0, -1.35, 35.4, [3.3, 2.2]);
  const row = (d, at, w, low, high) => at.map(s => [d, s, s + w, low, high]);
  house(S, 'Great house', [89, 107, -12.6, -2.55], 35.4, 42.6, 4.6, [['r', 93.2, 95.2, 0, 2.6, 1], ...row('r', [90.2, 97.4, 102], 1.8, 1.1, 2.5), ...row('r', [91, 95, 100, 104], 1.5, 4.4, 5.8), ...row('l', [91, 97, 102.6], 2.5, 1, 2.6), ...row('l', [91.4, 97.4, 102.8], 1.8, 4.4, 5.8), ...row('a', [-11, -7], 2, 1, 2.6), ['a', -9.4, -6.2, 4.3, 5.8]], { band: 3.5 });
  wall(S, 'great house hold', [S.at(89, -12), ...side([[89, -2.6], [107, -2.6]]), S.at(107, -12)], 34.5);
  for (const s of [90.5, 98, 105.5]) for (const r of [-11, -5]) leg(legs, S, ...S.at(s, r), 34.6, .6);
  // s 118-160: one step up, the great porch with its two houses
  slab(S, 'Great porch', S.on([[118, -2.6], [124, -6], [160.02, -6], [160.02, 6], [124, 6], [118, 2.5]], 5), PORCH, { bottom: PORCH - .8 });
  for (const s of [121, 128, 136, 144, 152, 158.6]) for (const r of [-5, 5]) leg(legs, S, ...S.at(s, s < 124 ? r * .4 : r), PORCH - .8, .5);
  for (const [i, s] of [127, 146].entries()) { house(S, 'Porch house ' + (i + 1), [s, s + 10, 8.1, 16], PORCH, PORCH + 4.4, 3.6, [['l', s + 4, s + 6, 0, 2.6, 1], ...row('l', [s + 1.2, s + 7], 1.8, 1.1, 2.6), ['a', 10.6, 13.4, 1.1, 2.6]], { porch: .05 }); slab(S, 'Door plank ' + (i + 1), S.on(rect(s + 4, s + 6, 5.95, 8.15), 5), PORCH, { bottom: PORCH - .35, ...DRAWN }); for (const q of [s + 1, s + 9]) leg(legs, S, ...S.at(q, 14.5), PORCH - .8, .5); } // two metres behind the rail, a plank to each door: closer, their roofs would hang between him and the camera
  for (const q of [[[118.2, -2.5], [124, -5.9], [159.9, -5.9]], [[118.2, 2.4], [124, 5.9], [130.9, 5.9]], [[133.1, 5.9], [149.9, 5.9]], [[152.1, 5.9], [159.9, 5.9]]]) new Mass().rail(S, S.path(q.map(p => [...p, PORCH]), 4), 1.05, 4).put(S, 'porch rail', TINT.timberDark);
  for (const q of [[[118.1, -2.6], [124, -6], [160, -6]], [[118.1, 2.5], [124, 6], [160, 6]]]) wall(S, 'porch edge', side(q), 35);
  wood.put(S, 'Trestles and braces', BEAM); legs.put(S, 'Legs', TINT.trunk);
  // the clearing below: the forest floor, huts and trees round it, nothing in the middle
  const C = S.at(8, -57.3), ground = [...Array.from({ length: 17 }, (_, i) => { const a = (-12 + i * 12) * Math.PI / 180; return [C[0] + 114 * Math.sin(a), C[1] + 114 * Math.cos(a)]; }), [28, -160], [8, -100], [-32, -60], [-32, 54]];
  S.pit('Forest floor', ground, { rim: H, depth: H - FLOOR, color: '#7f9275' }); S.sheet('Meadow', ngon(C[0] + 6, C[1] + 4, 31, 14, 10, 1, 1.1), FLOOR + .05, '#93a680', { castShadow: false });
  hut(S, 28, -29, 23, 2.8, 10); hut(S, 76, -31, 21, 2.6, 30); hut(S, 31, 26, 33, 3.2, 0); hut(S, 100, 21, 34, 3, 20); // all further off than any jump
  [[16, 25, 36], [44, 24, 38, 3], [57, 31, 34], [84, 24, 37, 3], [113, 27, 38, 3], [138, 31, 36]].forEach(([s, r, H, n = 2], i) => plant(S, 'tree', s, r, H, 1, i, [[1.5, .58, 6.4], [-2.6, .76, 4.8], [.8, .92, 3.4]].slice(3 - n)));
  [[17, -17, 13], [48, -19, 14], [60, -30, 12], [86, -26, 13], [122, -16, 14], [140, -20, 13]].forEach(([s, r, H], i) => plant(S, 'low tree', s, r, H, .5, i + 1, [[1.2, .72, 4.2], [-1.4, .9, 3.2]], 6));
  treeline(S.k, S.nm('forest edge'), S.line([...S.path([[0, 0, FLOOR], [160, 0, FLOOR]], 8), ...from(S, S.sub(160), [[18, 0, FLOOR], [36, 0, FLOOR]])], 8), 1, 52, { h: 27, amp: 5, base: -1, color: '#a9bbab', seed: 3 });
  // rewards
  const pile = (q, list) => S.crates(list.map(([a, b, c, kind]) => [q[0] + a * 1.16, q[1] + b * 1.16, q[2] + c * 1.152, kind])), [p1, p2, p3] = from(S, T, [[11.2, 4.2, H], [...cell(2, 2), H], [...cell(4, -2), H]]); // crates stand square to the world, not to the decks
  pile(p1, [[0, 0, 0], [0, 1, 0], [0, .5, 1]]); pile(p2, [[0, 0, 0], [0, 0, 1]]); pile(p3, [[0, 0, 0], [0, 0, 1]]); pile(from(S, K, [[-.5, 10.4, roof]])[0], [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0, 'multihit']]); pile(S.at(92.4, -1.75, 35.4), [[0, 0, 0], [0, 1, 0], [0, .5, 1]]);
  S.checkpoint(...S.at(82, 1.3), 35.4); S.checkpoint(...S.at(146, -1.4), PORCH);
  S.fruit([14.1, 17.5, 20.9].map(s => S.at(s, 0, H))); S.fruit(from(S, T, [[-5.8, 1], [-2.8, 1], [.2, 1], [3.2, 1], [6.2, 1]].map(q => [...q, H]))); // over the corners that touch: the way without a jump
  const arc = (s0, r0, h0, s1, r1, h1, n = 3) => S.fruitArc(S.at(s0, r0, h0), S.at(s1, r1, h1), 2, n); arc(46.2, -.5, H, 49.6, -.5, 33.4); arc(59.4, .1, 33.4, 62.8, .3, 34.6); arc(72.4, .3, 34.6, 75.8, .2, 35.4); arc(85.8, -.4, 35.4, 89.2, -.2, 35.4); arc(96.4, 0, 35.4, 100.6, 0, 35.4); arc(106.6, 1, 35.4, 111, 1, 35.4);
  S.fruit([[67.4, 2.9, 37.4], [67.6, 5, 39], [67.8, 7.2, 40]].map(q => S.at(...q)), 'fruit up to the roof'); S.fruit([126, 130, 134, 138, 142, 150, 154].map(s => S.at(s, 0, PORCH)));
  S.lane(S.path([[0, 0, H], [47, 0, H], [54, 0, 33.4], [67, 0, 34.6], [80, 0, 35.4], [118, 0, 35.4], [124, 0, PORCH], [160, 0, PORCH]], 7));
};
export const start = [1, 0, H];
/** Walk to (s, r) on the road; jump from s0 (its lip) to (s1, r1). Both work in a straight frame laid there, so they follow the bend. */
const go = (B, s, r = 0, o) => B.sub(s).to(0, r, o), jump = (B, how, s0, s1, r1, top, o) => { B.sub(s0); const F = frameAt(B.base.walk, s0), [x, z] = B.base.at(...roadAt(B.base, s1, r1)), dx = x - F.x, dz = z - F.z; return B[how](0, dx * F.sin - dz * F.cos, dx * F.cos + dz * F.sin, top, o); };
const planks = (B, o) => { go(B, 11, 0, o); for (const s of [12, 15.4, 18.8, 22.2]) jump(B, 'tap', s, s + 2.1, 0, H, o); };
const hops = B => { B.sub(BOARD.s).to(BOARD.f + 2.6, BOARD.r); for (const f of [-5.6, .4, 6.4]) B.tap(f, f + 4.2, BOARD.r, H).to(f + 5, BOARD.r); };
const discs = B => { go(B, 45, -.6); jump(B, 'tap', 46.6, 50.5, -.6, 33.4); go(B, 58, 0); jump(B, 'tap', 60, 63.6, -.3, 34.6); go(B, 67.4, -1.4); go(B, 71, .2); jump(B, 'tap', 73.2, 77, .2, 35.4); };
const balcony = B => { go(B, 84, -1); jump(B, 'tap', 86.4, 90.5, 0, 35.4); go(B, 95, 0); jump(B, 'tap', 97, 101.5, 0, 35.4); go(B, 105, 0); jump(B, 'tap', 107, 112, 0, 35.4); go(B, 116, 0); jump(B, 'tap', 116.6, 120.4, 0, PORCH); };
export const run = B => { planks(B); hops(B); discs(B); balcony(B); go(B, 140, 0); go(B, 156.9, 0); B.home(); };
/** Runs at the Mossback, lands on its shell and steers from the bounce to (f, r) of the frame at its deck. */
const bounce = (B, ctx, f, r, o = {}) => { const { p, l } = ctx, near = l.enemies.filter(e => e.alive).sort((a, b) => a.group.position.distanceTo(p.pos) - b.group.position.distanceTo(p.pos))[0], foe = () => { const q = near.group.position, F = frameAt(B.base.walk, 67.4); return [(q.x - F.x) * F.sin - (q.z - F.z) * F.cos, (q.x - F.x) * F.cos + (q.z - F.z) * F.sin]; }, steer = ([a, b]) => { const x = a - B.f, y = b - B.r; return B.dir(x, y, Math.min(1, Math.hypot(x, y) / .8)); };
  for (let i = 0; i < 300 && Math.hypot(foe()[0] - B.f, foe()[1] - B.r) > 3.2; i++) B.step(steer(foe())); for (let i = 0; i < 2; i++) B.step({ ...steer(foe()), jumpHeld: true });
  let up = 0, top = 0; for (let i = 0; i < 260; i++) { const v = p.vVel; B.step({ ...steer(up ? [f, r] : foe()), jumpHeld: !!up && !!o.hold }); if (!up && i > 4 && p.vVel > v + 4) up = i; top = Math.max(top, B.h); if (p.grounded && i > 4) break; } if (!up) B.fail('no bounce'); return `up to h${top.toFixed(1)}`; };
export const plays = {
  'main line': B => { B.place(...start); run(B); return B.where(); },
  'planks at walking pace': B => { B.place(...start); planks(B, { pace: .5 }); if (B.h < H - .3) B.fail('not on the board'); return B.where(); },
  'a pause on a plank, then out again': B => { B.sub(17.5).place(0, 0, H); B.wait(100); if (B.h > CATCH + .3) B.fail('the plank held'); B.to(1.4, -2.6); B.sub(BOARD.s).to(-12.5, -5).to(-7.4, -4, { stop: true }); if (B.h < H - .1) B.fail('not up'); return B.where(); },
  'a plank breaks and he just walks on': B => { let t = 0; for (const s of [14.1, 17.5, 20.9]) { B.sub(s).place(0, 0, H); let i = 0; for (; i < 200 && B.h > CATCH + .1; i++) B.step({}); if (B.h > CATCH + .1) B.fail('the plank held'); B.sub(BOARD.s); for (i = 0; i < 400 && !(B.f > -8.6 && B.h > H - .1); i++) B.step(B.dir(2.5, BOARD.r - B.r)); if (B.h < H - .1) B.fail(`from plank s${s}: stays down`); t = Math.max(t, i); } return `three planks, up on the board after at most ${(t / 60).toFixed(1)} s without a jump`; },
  'walk the corners': B => { B.sub(BOARD.s).place(...cell(0, 0), H); let a = cell(0, 0); for (const q of [[1, 1], [2, 0], [3, -1], [4, 0], [5, -1]]) { const b = cell(...q); B.to((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { stop: true, tol: .15, floor: H - .5 }).to(...b, { stop: true, tol: .5, floor: H - .5 }); a = b; } B.to(11, -2, { floor: H - .5 }); return B.where(); },
  'straight along the fruit': B => { B.sub(BOARD.s).place(...cell(0, 0), H); B.to(-6.5, 1, { stop: true, tol: .1 }).to(11, 1, { floor: H - .5 }); return B.where(); },
  'straight hops': B => { B.sub(BOARD.s).place(BOARD.f + 1, BOARD.r, H); hops(B); return B.where(); },
  'out of the catch deck': B => { const at = [[[-9.5, -.9], [-9.5, -.9], [-7.6, -.8]], [[-4.3, -.5], [-3.6, -.5], [-1.8, -.5]], [[-1.3, 2.5], [-1.9, 2.5], [-4.2, 2.5]], [[-1.3, -8.9], [-1.3, -8.9], [-1.3, -7]], [[-4.6, 5.5], [-3.6, 5.5], [-1.9, 5.5]]]; for (const [a, b, c] of at) { B.sub(BOARD.s).place(...a, CATCH); B.to(...b, { stop: true }); B.leap(0, ...c, { stand: true, top: H }); } return `${at.length} places`; },
  'out of the catch deck without a jump': (B, ctx) => { let n = 0, slow = 0; const at = [], S = B.sub(BOARD.s).base, T = frameAt(S.walk, BOARD.s); for (const s of [12.8, 13.8, 14.8, 15.8, 16.4]) for (const r of [-4.6, -2.4, 2.4, 4.6]) at.push(S.at(...roadAt(S, s, r))); for (const s of [12.4, 15.8, 19.2, 22.6]) at.push(S.at(...roadAt(S, s, 0))); for (const [i, j] of [[1, -2], [1, 0], [1, 2], [2, -1], [2, 1]]) at.push(T.at(...cell(i, j)));
    for (const [x, z] of at) { ctx.p.respawn(ctx.l, true, false, { position: new ctx.THREE.Vector3(x, CATCH + .2, z), heading: new ctx.THREE.Vector3(T.sin, 0, -T.cos) }); B.wait(8); if (B.h > CATCH + .1) B.fail('not on the catch deck'); n++; let i = 0; for (; i < 300 && !(B.h > H - .1 && ctx.p.grounded); i++) { const d = Math.hypot(11 - B.f, BOARD.r - B.r); B.step(B.dir((11 - B.f) / d, (BOARD.r - B.r) / d)); } if (B.h < H - .1) B.fail(`stays down at ${B.where()}`); slow = Math.max(slow, i); } return `${n} places, stick toward the next deck, at most ${(slow / 60).toFixed(1)} s`; },
  'up both ramps, on foot and on the board': B => { B.sub(BOARD.s); for (const board of [0, 1]) for (const q of [[[-17.5, 2.2], [-14.2, 3], [-7.4, 4]], [[-17.5, -7.2], [-14.2, -6.2], [-7.4, -6]]]) { B.place(...q[0], CATCH); if (B.h > CATCH + .2) B.fail('not on the catch deck'); if (board) B.mount({ r: q[1][1] }); B.to(...q[1]).to(...q[2]); if (B.h < H - .2) B.fail('not up'); } return B.where(); },
  'past the Mossback at any moment': B => { for (let i = 0; i < 12; i++) { B.home(); B.sub(54).place(0, -1, 33.4); B.wait(i * 25); B.home(); go(B, 58, 0); jump(B, 'tap', 60, 63.6, -.3, 34.6); go(B, 67.4, -1.4); go(B, 71, .2); } return '12 moments'; },
  'bounce to the roof': (B, ctx) => { B.sub(67.4).place(-5.2, 2, 34.6); const t = bounce(B, ctx, 1.6, 9.6); if (Math.abs(B.h - 39.2) > .2) B.fail('not on the roof'); return t; },
  'balcony, first gap': B => { B.sub(97).place(-4, 0, 35.4); jump(B.home(), 'tap', 97, 101.5, 0, 35.4); return B.where(); },
  'balcony, over the plank': B => { B.sub(107).place(-4, -1.3, 35.4); B.home(); for (const s of [107, 109, 111.5]) go(B, s, -1.35, { floor: 34.9 }); return B.where(); },
  'balcony, past the plank': B => { B.sub(107).place(-4, 1.2, 35.4); jump(B.home(), 'tap', 107, 112, 1.2, 35.4); return B.where(); },
};
