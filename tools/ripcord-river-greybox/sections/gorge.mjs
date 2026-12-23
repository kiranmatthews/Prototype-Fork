// 8. The flood gorge: the sluice house gives way and the river comes down after him. Verb: carve the banks, hop what the river left.
import { Body, PAL, loc, lbox, crates, gateZone, falling, rubble, lip, chevrons, cliff, axisForward, axisRight, headwall, nosed } from '../parts.mjs';
import { shade, hash, range, lerp, smooth, n2, mix, clamp } from '../kit.mjs';
import { SLUICE_END } from './sluice.mjs';

const G = SLUICE_END, SLATE = '#7d7a96', DEEP = '#5b5875', PALE = '#aaa7bd', K = { bend1: G + 30, c1: G + 92, log: G + 119, tree: G + 144, c2: G + 160, p1: G + 177, p1e: G + 181.2, p2: G + 198, p2e: G + 202.4, end: G + 226, kick: G + 262, brink: G + 272 };
export const BRINK = K.brink;
const swell = (s, a, b, k = 9) => smooth((s - a) / k) * smooth((b - s) / k), wide = s => lerp(lerp(8.4, 12.4, smooth((s - G) / 16)), 9.6, smooth((s - K.end) / 14)), half = s => lerp(wide(s), 3.9, smooth((s - K.brink + 30) / 25));
export const gorge = {
  key: 'gorge', name: 'The flood gorge',
  layout({ plan, relief: r }) {
    plan.go(30); plan.go(58, 34); plan.go(68, -58); plan.go(62, 24); plan.go(K.brink - plan.length);
    const bank = (s, u) => .055 * Math.max(0, Math.abs(u) - 5.2) ** 2, roll = (A, L, s0) => s => A * Math.sin((s - s0) / L * 2 * Math.PI);
    r.to(K.bend1, -1.5); const w1 = roll(.5, 13, K.bend1); r.to(K.c1, -3.2, (s, u) => (w1(s) - .1 * u + bank(s, u)) * swell(s, K.bend1, K.c1)); r.drop(3.2);
    const w2 = roll(.38, 11, K.c1); r.to(K.c2, -3.2, (s, u) => (w2(s) * swell(s, K.log + 8, K.c2) + .13 * u + bank(s, u)) * swell(s, K.c1 + 4, K.c2)); r.drop(2.4);
    const hump = (a, b) => (s, u) => (.3 * Math.sin((s - a) / 7 * 2 * Math.PI + u * .3) + .6 * bank(s, u)) * swell(s, a, b, 4);
    r.to(K.p1, -.5, hump(K.c2, K.p1)); r.drop(1); r.to(K.p2, -.5, hump(K.p1e, K.p2)); r.drop(1); r.to(K.end, -.8, hump(K.p2e, K.end)); r.to(K.kick, -1.7, (s, u) => .28 * Math.sin((s - K.end) / 12 * 2 * Math.PI) * swell(s, K.end, K.kick)); r.to(K.brink, 0);
  },
  build(ctx) {
    const { c, shots, releases, guide, act } = ctx, y0 = c.y(G), edge = s => { const h = half(s); return [-h, h]; };
    const bed = (name, a, b, o = {}) => c.ground(name, a, b, { edge, color: PALE, depth: 9, cols: 7, ds: 1.7, ...o });
    bed('Gorge head', G, K.bend1, { cols: 3 }); bed('Gorge, first bend', K.bend1, K.c1); bed('Gorge, second bend', K.c1, K.c2, { color: shade(PALE, -.06) }); bed('River slab 1', K.c2, K.p1, { color: shade(PALE, .06), cols: 5 }); bed('River slab 2', K.p1e, K.p2, { color: shade(PALE, -.03), cols: 5 }); bed('River slab 3', K.p2e, K.end, { color: shade(PALE, .06), cols: 5 }); bed('Last straight', K.end, K.kick, { color: shade(PALE, -.04), cols: 3 }); bed('Threshold', K.kick, K.brink, { color: PAL.stone, sideColor: DEEP, cols: 2, band: 3.4 });
    for (const [s, k] of [[K.c1, PAL.white], [K.c2, PAL.white], [K.p1, PAL.warn], [K.p2, PAL.warn], [K.brink, PAL.white]]) lip(c, 'Ledge line', s, -half(s), half(s), k, .8);
    // walls: a plumb bank to touch, a leaning one to look at
    for (const e of [-1, 1]) { c.wall('Gorge bank', G + 1, K.end + 6, { u: s => e * (half(s) - .1), side: e, thick: 2.4, h: s => 3.4 + 1.6 * hash('gb', Math.round(s / 4), e), color: shade(DEEP, e * .05), ds: 4 }); c.wall('Turned-in bank', K.end + 6, K.brink - 1, { u: s => e * (half(s) - .1), side: e, thick: 1.4, h: 1.7, color: DEEP, ds: 3, chunk: 6.6, extra: { cue: { by: 'boulder', burst: 13, dust: 1 } } });
      cliff(c, `Gorge wall ${e < 0 ? 'left' : 'right'}`, G + 2, K.end + 10, e, { u: s => 13.4 + 2.5 * Math.sin(s / 13 + e) + 24 * smooth((s - K.end + 24) / 34), y0: s => c.y(s) - 3, h: s => 46 + 10 * Math.sin(s / 17 + e * 2), lean: .16, rows: 6, step: 9, color: mix(SLATE, DEEP, .3), rough: 2, tint: .22, top: false }); }
    // --- behind him: the sluice house bursts, rock first and then the water ---
    const front = new Body('Sluice front', { color: '#58788c' }); for (let r = 0; r < 11; r++) for (let k = 0; k < 13; k++) { const u = (k - 6) * 3, y = r * 2.5; if (Math.abs(u) < 5 && y < 7) continue; lbox(front, c, G, [u, y0 + y + 1.25, -1.2 - .5 * hash('sf', r, k)], [2.94, 2.44, 2.6], shade(Math.abs(u) < 8 && y < 11 ? '#a9bfca' : '#58788c', (hash('sg', r, k) - .5) * .14)); } c.put(front.emit({ solid: true, cue: { by: 'boulder', burst: 20, quake: 1, dust: 8 } }));
    headwall(c, 'Gorge head wall', G + 1, { y0, gap: 19.4, over: 27, tall: 62, low: 20, spread: 90, color: DEEP, flat: .4 });
    const jets = new Body('Water through the cracks', { color: PAL.foam }); for (let i = 0; i < 6; i++) lbox(jets, c, G, [(i < 3 ? -1 : 1) * (7 + (i % 3) * 3.4), y0 + 3 + 7 * hash('jt', i), 3.4], [.5, .5, 7.5], i % 2 ? PAL.foam : shade(PAL.water, .4), { tilt: 24 }); c.put(jets.emit({ castShadow: false }));
    // The river is squeezed past the stone: it climbs both walls beside it and closes over the road behind it.
    for (const [i, s] of range(G + 12, K.brink - 5, 9.5).entries()) { const b = new Body('The flood', { color: PAL.water }), w = wide(s) + 3.4, n = 8, open = smooth((s - K.end + 12) / 26), P = (u, y, f) => loc(c, s, u, c.y(s) + y, f); let prev = null;
      for (let k = 0; k <= n; k++) { const t = Math.abs(k / n * 2 - 1), u = lerp(-w, w, k / n), h = lerp(4.8, 10.5 - 4.5 * open, t ** 2.2) + 2 * (hash('fk', i, k) - .4), ahead = 7.5 * t * t, at = [P(u, -1.5, 5 + ahead), P(u, h * .45, 4.8 + ahead - .9 * hash('fm', i, k)), P(u, h, 1.6 + ahead * .7), P(u, h - 1.1, -2.2 + ahead * .4), P(u, 4, -11.5)]; if (prev) for (let j = 0; j < 4; j++) b.quad(prev[j], at[j], at[j + 1], prev[j + 1], j < 2 ? mix(PAL.foam, shade(PAL.water, .3), hash('fn', i, k, j) * .5) : j === 2 ? PAL.foam : shade(PAL.water, .06 + .16 * hash('fo', i, k))); prev = at; }
      c.put(b.emit({ doubleSided: true, castShadow: false, cue: { by: 'boulder', zone: gateZone(c, s, 28, 16, 2, c.y(s) + 5), delay: .1, seconds: .5, ease: 'launch', hidden: true, quake: .12, dust: 1, from: { move: [0, -11, 0] } } })); }
    // --- what the river left in the way ---
    const fin = (s, e) => { const b = new Body('Rock fin', { color: SLATE }); for (let j = 0; j < 4; j++) b.prism(nosed(c, s + (hash('ff', s, j) - .5), e * (9.6 + j * .5), [4.4 - j * .7, 3.6 - j * .5], { only: -e, cut: 1.9 - j * .2, along: 3 - j * .35 }), c.y(s, e * 9.6) - .6 + j * 2.2, c.y(s, e * 9.6) + 1.64 + j * 2.2, shade(SLATE, (hash('fc', s, e, j) - .5) * .18 + j * .04), { capBottom: true }); c.put(b.emit({ solid: true, cue: { by: 'boulder', burst: 15, quake: .1, dust: 1.4 } })); };
    for (const [s, e] of [[G + 44, 1], [G + 74, 1], [G + 130, 1], [G + 152, -1]]) fin(s, e);
    rubble(c, 'Rock in the stream', G + 61, -1.6, [4.4, 3.4, 3], { color: SLATE, yaw: 8 });
    { const b = new Body('Drift log', { color: PAL.trunk }), s = K.log, y = c.y(s) + .28; for (let i = 0; i < 6; i++) { const r = (i - 2.5) * 4; lbox(b, c, s, [r, y + (hash('dl', i) - .5) * .1, 0], [3.96, 1.05, 1.1], shade(PAL.trunk, (hash('dm', i) - .5) * .2)); } c.put(b.emit({ solid: true, cue: { by: 'boulder', burst: 15, quake: .2, dust: 2 } })); act(s - 5, 'ollie'); c.fruit([-3, 0, 3, 6].map((d, i) => c.p(s + d, 0, [1.8, 2.6, 2.5, 1.6][i]))); }
    { const s = K.tree, b = new Body('Great tree', { color: PAL.trunk }), y = c.y(s) + 7.3, L = 36, n = 9; for (let i = 0; i < n; i++) { const r = 17.5 - (i + .5) * L / n, w = 3.4 - i * .16; lbox(b, c, s, [r, y, 0], [L / n - .05, w, w], shade(PAL.trunk, (hash('gt', i) - .5) * .2)); lbox(b, c, s, [r, y, 0], [L / n - .3, w * .74, w * 1.34], shade(PAL.trunk, (hash('gu', i) - .5) * .2 - .1)); } for (let i = 0; i < 7; i++) b.blob(loc(c, s, -15.5 - 5 * hash('gx', i), y + 6 * (hash('gy', i) - .4), 7 * (hash('gz', i) - .5)), [4.2, 3.2, 4.2], shade(PAL.leaf, (hash('gl', i) - .5) * .3), `gb${i}`, .2);
      falling(c, b, { at: s - 27, delay: 0, seconds: .95, turn: 84, axis: axisForward(c, s), pivot: loc(c, s, 17.5, y - 1, 0).map(n2), quake: .8, dust: 6, burst: 20 }); }
    crates(c, G + 50, 9.6, [[0, 0], [1, 0], [2, 0]]); crates(c, G + 66, -9.8, [[0, 0], [1, 0], [0, 0, 1]]); crates(c, G + 106, 8.4, [[0, 0], [1, 0], [2, 0]]); crates(c, K.p1e + 8, -6.6, [[0, 0], [1, 0], [0, 0, 1]]); crates(c, K.p2e + 9, 6.4, [[0, 0], [1, 0], [2, 0]]);
    rubble(c, 'River block', G + 212, -3.8, [5.4, 2, 2.4], { color: SLATE });
    guide([[G + 4, 0], [G + 36, -1.6], [G + 54, 3.4], [G + 66, 3.4], [G + 80, 0], [K.c1 - 4, 0], [K.log + 6, 0], [K.tree, -1.5], [K.c2 - 3, 0], [K.p2 + 6, 0], [G + 207, 3.2], [G + 216, 3.2], [K.kick - 6, 0], [K.brink + 40, 0]], { from: G + 12, to: K.brink - 3, skip: s => Math.abs(s - K.log) < 8 || s > K.p1 - 2 && s < K.p1e + 2 || s > K.p2 - 2 && s < K.p2e + 2 });
    // --- the river itself, either side of the last straight ---
    releases[4] = { from: G - 28, at: G + 13, drop: 0, rolling: true, quake: 1 };
    const S = (x, o) => shots.push({ s: G + x, ...o });
    S(14, { distance: 27, height: 8, fov: 58, lead: 0, lift: 6 }); S(44, { distance: 30, height: 10, fov: 56, lead: 3, lift: 3.6 }); S(88, { distance: 28, height: 9.5, fov: 56, lead: 4, lift: 2.6 }); S(116, { distance: 29, height: 9, fov: 56, lead: 4, lift: 3 }); S(142, { distance: 27, height: 6.6, fov: 58, lead: 2, lift: 5 }); S(172, { distance: 31, height: 11, fov: 55, lead: 5, lift: 2.4 }); S(214, { distance: 32, height: 11, fov: 54, lead: 5, lift: 2.4 });
  },
};
