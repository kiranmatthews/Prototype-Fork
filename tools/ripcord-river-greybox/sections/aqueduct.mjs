// 7. The aqueduct: a white road in the sky with pieces missing, and it comes down behind the boulder span by span. Verb: leap.
import { Body, PAL, loc, lbox, crates, gateZone, falling, lip, chevrons, cliff, axisForward, axisRight, headwall, LENS } from '../parts.mjs';
import { shade, hash, range, lerp, smooth, n2, mix } from '../kit.mjs';
import { MILL_END } from './mill.mjs';

const E = MILL_END, K = { ch: E + 24, g1: E + 62, g1e: E + 67.5, h1: E + 96, h1e: E + 106, h2: E + 132, h2e: E + 142, g2: E + 156, g2e: E + 164, n: E + 199, ne: E + 207, b: E + 234, be: E + 260, bend: E + 348, gate: E + 370 }, MID = E + 119, S2 = E + 182, S3 = E + 220.5;
export const GATE_C = K.gate;
const IVORY = '#e4dbc6', ROSE = '#c98d6c', swell = (s, a, b, k = 9) => smooth((s - a) / k) * smooth((b - s) / k), HW = 7;
export const aqueduct = {
  key: 'aqueduct', name: 'The aqueduct',
  layout({ plan, relief: r }) {
    plan.go(62, 6); plan.go(102, -12); plan.go(100, 6); plan.go(84, -90); plan.go(K.gate - plan.length);
    r.to(K.ch, -.9); r.drop(1.2); r.to(K.g1, -1.3); r.drop(1.4); r.to(K.g2, -2.2); r.drop(2.6); r.to(K.ne, -1.3); r.drop(1.6); r.to(K.b, -1); r.to(K.be, -9);
    r.to(K.bend, -2.6, (s, u) => .15 * u * swell(s, K.be + 2, K.bend, 18)); r.to(K.gate, -.6);
  },
  build(ctx) {
    const { c, shots, paces, guide, act } = ctx, low = c.y(K.gate) - 42;
    // A span: deck, arch and pier go down together once the rock has crossed them.
    const past = (b, zs = b === K.n ? b - 9 : b - 1) => ({ zone: gateZone(c, zs, 26, 14, 2, c.y(b, 0, true) + 3), delay: n2(.62 + (b - 1 - zs) / 23.5) });
    const fall = (a, b) => { const q = hash('sp', a); return { by: 'boulder', ...past(b), seconds: 2.3, gone: true, quake: .14, dust: 2.5, to: { move: [0, -44, 0], turn: n2((q - .5) * 40), axis: q < .5 ? axisForward(c, a) : axisRight(c, a), pivot: loc(c, b, 0, c.y(b, 0, true) - 1, 0).map(n2) } }; };
    const deck = (a, b, { l = -HW, r = HW, cols = 3, arch = true, wall = true, cue = true, tone = 0, front = true } = {}) => {
      const drop = cue ? { cue: fall(a, b) } : {}, top = s => c.relief.of(c.relief.part((a + b) / 2), s, 0);
      c.ground('Aqueduct deck', a, b, { edge: () => [l, r], color: shade(IVORY, tone), depth: 1.9, cols, ds: 2.2, front, extra: drop });
      if (wall) for (const [p, q] of b - a > 13 ? [[a, (a + b) / 2], [(a + b) / 2, b]] : [[a, b]]) { const w = new Body('Parapet', { color: ROSE }), n = Math.max(1, Math.round((q - p) / 2.5)); for (let i = 0; i < n; i++) for (const e of [-1, 1]) { if (e < 0 ? l > -HW : r < HW) continue; const s = p + (i + .5) * (q - p) / n, h = 1.05 + .22 * (hash('ph', s, e) > .6); lbox(w, c, s, [e * (HW + .4), c.y(s, e * HW) + h / 2 - .2, 0], [.9, h + .4, (q - p) / n - .06], shade(ROSE, (hash('pc', s, e) - .5) * .14)); } if (w.parts.length) c.put(w.emit({ solid: true, cue: { by: 'boulder', burst: 12, quake: 0, dust: .5 } })); }
      if (arch) { const L = b - a, R = L / 2 - 1.5, m = (a + b) / 2, yb = Math.min(top(a), top(b)) - 1.9, yc = yb - R - .9, v = new Body('Aqueduct arch', { color: IVORY }), n = 7; for (let i = 0; i < n; i++) { const t = Math.PI * (i + .5) / n; lbox(v, c, m, [0, yc + Math.sin(t) * (R + .7), -Math.cos(t) * (R + .7)], [9.6, 1.7, Math.PI * (R + .7) / n * 1.02], shade(IVORY, (i % 2 ? -.02 : -.12)), { tilt: 90 - t * 180 / Math.PI }); }
        for (const e of [-1, 1]) for (let i = 0; i < 2; i++) { const f = e * (L / 2 - 1.6 - i * 2.2), h = (R + .7) * (1 - Math.sqrt(Math.max(0, 1 - ((L / 2 - 1.6 - i * 2.2) / (R + 1.6)) ** 2))) ; if (h > .5) lbox(v, c, m, [0, yb - h / 2, f], [8.8, h, 2.2], shade(IVORY, -.16)); }
        const seg = 5, H = yc - low; for (let i = 0; i < seg; i++) lbox(v, c, a, [0, low + (i + .5) * H / seg, 1.5], [10.4 + (seg - i) * .5, H / seg - .06, 3 + (seg - i) * .35], shade(IVORY, -.3 + .04 * i)); c.put(v.emit({ ...(cue ? { cue: { by: 'boulder', ...past(b), burst: 7, quake: .1, dust: 3 } } : {}) })); }
    };
    const edge = (s, l = -HW, r = HW, a = s - 12) => lip(c, 'Brink line', s, l, r, PAL.warn, .8, { cue: fall(a, s) });
    // --- out of the mill ---
    c.ground('Mill step', E, K.ch, { edge: s => { const g = lerp(9.5, 8.4, smooth((s - E) / 16)); return [-g, g]; }, color: PAL.cream, depth: 26, cols: 3 }); lip(c, 'Ledge line', K.ch, -8.4, 8.4, PAL.white, .8);
    headwall(c, 'Mill rock', MILL_END - 15, { y0: c.y(E), gap: 17.5, over: 27, tall: 74, low: 72, spread: 120, color: '#a98d76', depth: 26, flat: .5, thin: r => r < 0 ? 3 : r < 52 ? 2.4 : 26, shift: r => r < 0 ? 21 : r < 52 ? 24 : 0 }); // sheets where the mill's lens looks past their edge
    // --- the road, with pieces missing ---
    deck(K.ch, E + 43); deck(E + 43, K.g1, { front: false }); edge(K.g1); deck(K.g1e, K.h1); deck(K.h1, K.h1e, { l: .2, arch: false }); deck(K.h1e, MID); deck(MID, K.h2); deck(K.h2, K.h2e, { r: -.2, arch: false }); deck(K.h2e, K.g2); edge(K.g2);
    c.decal('Hole line', [[[K.h1 - .7, -HW], [K.h1, -HW], [K.h1, .2], [K.h1 - .7, .2]]], PAL.warn, { extra: { cue: fall(K.g1e, K.h1) } }); c.decal('Hole line', [[[K.h2 - .7, -.2], [K.h2, -.2], [K.h2, HW], [K.h2 - .7, HW]]], PAL.warn, { extra: { cue: fall(MID, K.h2) } });
    chevrons(c, 'Way past the hole', [K.h1 - 9, K.h1 - 5.4], 3.7, { size: 1.3 }); chevrons(c, 'Way past the hole', [K.h2 - 9, K.h2 - 5.4], -3.7, { size: 1.3 });
    guide([[E + 6, 0], [E + 68, 0], [K.h1 - 2, 3.7], [K.h1e + 1, 3.7], [K.h2 - 2, -3.7], [K.h2e + 1, -3.7], [K.g2 - 2, 0], [K.b - 9, 0]], { from: E + 10, to: K.n - 4, skip: s => s > K.g1 - 3 && s < K.g1e + 3 || s > K.g2 - 3 && s < K.g2e + 5 });
    for (const [a, b, up] of [[K.g1, K.g1e, 1.6], [K.g2, K.g2e, 2.1], [K.n, K.ne, 1.9]]) { const y0 = c.y(a, 0, true), y1 = c.y(b + 3), n = 5; c.fruit(range(0, 1, 1 / (n - 1)).map(t => c.p(lerp(a - 1.5, b + 3, t), 0, 0, lerp(y0, y1, t) + .8 + up * 4 * t * (1 - t)))); act(a - 1.9, 'ollie'); }
    crates(c, E + 34, -5.6, [[0, 0], [1, 0], [0, 0, 1]]); crates(c, E + 52, 5.4, [[0, 0], [1, 0], [2, 0]]); crates(c, K.h1e - 5.2, 5.8, [[0, 0], [1, 0]]); crates(c, K.g2e + 11, -5.6, [[0, 0], [1, 0], [2, 0], [0, 0, 1], [1, 0, 1]]);
    // --- a second boulder comes down the side of the valley and takes the road out ---
    deck(K.g2e, S2); deck(S2, K.n); lip(c, 'Brink line', K.n, -HW, HW, PAL.warn, .8, { cue: fall(S2, K.n) });
    const X = K.n + 4, D = c.y(K.n), slab = new Body('Deck in the way', { color: IVORY }); for (let i = 0; i < 4; i++) for (let k = 0; k < 7; k++) lbox(slab, c, X, [-6 + k * 2, D - .95, -3 + i * 2], [1.96, 1.9, 1.96], shade(IVORY, (hash('sl', i, k) - .5) * .12)); for (let i = 0; i < 3; i++) for (const e of [-1, 1]) lbox(slab, c, X, [e * (HW + .4), D + .5, -2.7 + i * 2.7], [.9, 1.3, 2.6], ROSE); c.put(slab.emit({ solid: true, cue: { by: 'boulder', burst: 15, quake: .8, dust: 5 } }));
    const at = (u, y, s = X) => c.p(s, u, 0, D + y), R2 = 5.4; c.put({ t: 'stone', p: at(47, 15.8), radius: R2, speed: 27, pts: [[47, 15.8], [38, 12.2], [24, 6], [13, 1.4], [6, .3], [-4, .1], [-10, -1.2], [-17, -10], [-25, -42]].map(([u, y]) => at(u, y)), cue: { by: 'runner', zone: gateZone(c, K.n - 73), delay: 0, quake: .3, dust: 2 }, nm: 'Boulder across the aqueduct' });
    { const b = new Body('Side valley', { color: '#a59b88' }); for (let i = 0; i < 6; i++) { const u0 = 12.5 + i * 9.4, y = 1.1 + i * 3.95; lbox(b, c, X, [u0 + 4.7, D + y - 22 + 1.4, 0], [9.6, 44, 15 + 3 * hash('sv', i)], shade('#a59b88', (hash('sw', i) - .5) * .12), { roll: 23 }); for (const e of [-1, 1]) lbox(b, c, X, [u0 + 4.7, D + y - 16, e * (12.6 + 2 * hash('sx', i, e))], [9.8, 48 + 8 * hash('sy', i, e), 9], shade('#a59b88', (hash('sz', i, e) - .5) * .16 + .03)); } c.put(b.emit({})); }
    // --- the broken span: line up with the tongue of road, or take the pipe ---
    deck(K.ne, S3); deck(S3, K.b); edge(K.b, -HW, HW, S3);
    c.ground('Broken span', K.b, K.be, { edge: s => [-HW, lerp(-1.2, -.2, (s - K.b) / 26)], color: shade(IVORY, -.06), depth: 1.9, cols: 2, ds: 2, extra: { cue: fall(K.b, K.be) } });
    { const v = new Body('Broken arch', { color: IVORY }); for (let i = 0; i < 3; i++) lbox(v, c, K.b + 4 + i * 9, [-3.6, (c.y(K.b + 4 + i * 9) - 2 + low) / 2, 0], [5.4, c.y(K.b + 4 + i * 9) - 2.4 - low, 2.6], shade(IVORY, -.2 - .04 * i)); c.put(v.emit({ cue: { by: 'boulder', ...past(K.be), burst: 7, dust: 3 } })); }
    const pipe = [[K.b - 5, 4.2, .85], [K.b, 4.2, .85], [K.b + 8, 4.2, .4], [K.be - 4, 4.2, .9], [K.be + 5, 4.2, .85]].map(([s, u, h]) => c.p(s, u, h)); pipe[2][1] = n2(lerp(pipe[1][1], pipe[3][1], .3)); c.rail('Water pipe', pipe, { color: PAL.grind });
    for (const [i, s] of [[0, K.b - 4], [1, K.b - .6], [3, K.be + .8], [4, K.be + 4.4]]) { const q = c.p(s, 4.2, 0), b = new Body('Pipe bracket', { color: '#7a6a55' }); b.box([q[0], q[1] + .4, q[2]], [.2, .8, .2]); c.put(b.emit({ solid: false })); }
    c.fruit(range(0, 1, .125).map(t => { const s = lerp(K.b, K.be - 2, t), y = lerp(pipe[1][1], pipe[3][1], (s - K.b) / (K.be - 4 - K.b)); const w = c.plan.world(s, 4.2); return [w[0], y + 1.1, w[1]]; })); chevrons(c, 'Line up', [K.b - 12, K.b - 8, K.b - 4], -3.8, { size: 1.4 });
    guide([[K.ne + 3, 0], [K.b - 9, -3.9], [K.be + 3, -3.9], [K.be + 26, -1.2], [K.bend - 26, -1.2], [K.bend, 0], [K.gate + 3, 0]], { from: K.be + 6 }); c.fruit([K.b + 14, K.b + 18, K.b + 22].map(s => c.p(s, -3.9, 1)));
    // --- the bend: the road behind is seen from the side while it falls; the tower goes over ---
    range(K.be, K.bend, 22).slice(0, -1).forEach((s, i) => deck(s, s + 22, { cols: 5, front: !i, tone: i % 2 ? -.03 : .02 })); deck(K.bend, K.gate, { cue: false, front: false });
    { const t = K.be + 47, b = new Body('Watch tower', { color: ROSE }), y0 = c.y(t, 6) - .1, n = 9, L = 27.6; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) lbox(b, c, t, [17 - (i + .5) * L / n, y0 + 1.55 + j * 2.9, (k - .5) * 2.9], [L / n - .06, 2.84, 2.84], shade(i === n - 2 ? IVORY : ROSE, (hash('wt', i, j, k) - .5) * .16)); for (let j = 0; j < 4; j++) lbox(b, c, t, [17 - L - .7, y0 + .7 + (j % 2) * 4.4, (j < 2 ? -1 : 1) * 2.2], [1.4, 1.6, 1.5], IVORY);
      falling(c, b, { at: t + 7, delay: 0, seconds: 1.15, turn: 90, axis: axisForward(c, t), pivot: loc(c, t, 17, y0 + .1, 0).map(n2), quake: .8, dust: 7, burst: 19 }); const p = new Body('Tower foot', { color: IVORY }); for (let i = 0; i < 5; i++) lbox(p, c, t, [20.2, y0 - 4 - i * 8, 0], [7.4 + i * .5, 7.9, 7.4 + i * .5], shade(IVORY, -.14 - .03 * i)); c.put(p.emit({})); }
    crates(c, K.be + 34, 6, [[0, 0], [1, 0], [2, 0]]); crates(c, K.bend - 10, -5.4, [[0, 0], [1, 0], [0, 0, 1]]);
    // --- the valley ---
    cliff(c, 'Valley wall, right', E + 6, K.be + 30, 1, { u: s => 74 + 8 * Math.sin(s / 29), y0: () => low - 6, h: s => 104 + 12 * Math.sin(s / 23), lean: .1, rows: 6, step: 15, color: '#a59b88', rough: 3 });
    cliff(c, 'Valley wall, left', E + 6, K.g2 + 40, -1, { u: s => 96 + 10 * Math.sin(s / 31), y0: () => low - 6, h: s => 74 + 10 * Math.sin(s / 19), lean: .14, rows: 5, step: 16, color: '#a59b88', rough: 3 });
    { const b = new Body('Older aqueduct', { color: IVORY }), y = c.y(E + 100) - 13; for (let i = 0; i < 6; i++) { const s = E + 50 + i * 21, h = y - low - (i === 3 ? 9 : 0); lbox(b, c, s, [-52 - i * 3, low + h / 2, 0], [6, h, 4.4], shade(IVORY, -.24)); if (i !== 3 && i !== 2) lbox(b, c, s + 10.5, [-53.5 - i * 3, y + 1, 0], [6.6, 2.6, 21], shade(IVORY, -.16)); } c.put(b.emit({})); }
    { const [x, z] = c.plan.world(E + 190, 0), lake = new Body('Valley river', { color: PAL.water }); lake.box([x + 30, low - .5, z - 40], [560, 1, 520]); c.put(lake.emit({ castShadow: false })); c.put({ t: 'pit', p: [n2(x + 30), n2(low + 2), n2(z - 40)], s: [560, 1, 520], invisible: true, nm: 'Valley river' }); }
    paces[3] = 23.9;
    const S = (x, o) => shots.push({ s: E + x, ...o });
    S(30, { distance: 36, height: 9, fov: 50, lead: 0, lift: 3.4 }); S(66, { ...LENS.road, height: 11 }); S(134, { ...LENS.road, height: 11.4 }); S(163, { distance: 58, height: 21, fov: 45, orbit: 24, lead: 9, lift: 0 }); S(194, { distance: 58, height: 20, fov: 45, orbit: 22, lead: 9, lift: 0 });
    S(221, { ...LENS.road, height: 10.8, fov: 38, orbit: 6 }); S(240, { ...LENS.road, height: 10, lift: 1.4 }); S(262, { distance: 40, height: 9.1, fov: 40, lead: 1, lift: 2.6 }); /* short, so that the watch tower does not fill the picture */ S(304, { distance: 44, height: 9, fov: 43, orbit: -14, lead: 0, lift: 3.4 }); S(336, { ...LENS.gate, orbit: -2 });
  },
};
