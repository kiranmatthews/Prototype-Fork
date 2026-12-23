// 2. The broken stair: a giant's staircase of terraces. Verb: drop, weave, bound.
import { Body, PAL, loc, lbox, cliff, column, avenue, rubble, falling, crates, water, cascade, gateZone, axisForward, axisRight, lip, chevrons, nosed, thrown, LENS } from '../parts.mjs';
import { shade, hash, range, lerp, smooth, n2, clamp } from '../kit.mjs';
import { MOUTH, blast } from './throat.mjs';

const E = { t2: 176, t3: 238, stairs: [300, 313, 326], split: 339, neck: 402, brink: 458, far: 465, gate: 492 };
export const GATE_A = E.gate;
const swell = (s, a, b) => smooth((s - a) / 7) * smooth((b - s) / 7);
export const stair = {
  key: 'stair', name: 'The broken stair',
  layout({ plan, relief }) {
    plan.go(26); plan.go(58, -14); plan.go(84, 22); plan.go(96, -20); plan.go(E.gate - plan.length, 12);
    relief.to(E.t2, -1.4); relief.drop(4);
    relief.to(E.t3, -3, (s, u) => (.55 * Math.sin((s - 186) / 15 * 2 * Math.PI) + .018 * Math.max(0, Math.abs(u) - 5) ** 2) * swell(s, 184, 232)); relief.drop(5);
    relief.to(288, -2.6, (s, u) => .35 * Math.sin(s / 11 * 2 * Math.PI + u * .25) * swell(s, 246, 288)); relief.to(E.stairs[0], .9);
    relief.drop(3.6); relief.to(E.stairs[1], -.3); relief.drop(3); relief.to(E.stairs[2], -.3); relief.drop(3); relief.to(E.split, -.4);
    relief.to(E.neck, -3.6, (s, u) => .5 * Math.sin((s - 345) / 13 * 2 * Math.PI) * swell(s, 346, 398)); relief.to(E.brink - 9, -2.6); relief.to(E.brink, 1.1); relief.drop(1.5); relief.to(E.gate, -1.2);
  },
  build({ c, shots, paces, guide }) {
    const col = PAL.sand, half = 10;
    const crack = s => 2.7 * smooth((s - 350) / 7) * smooth((384 - s) / 7);
    c.ground('Mouth ledge', MOUTH, E.t2, { edge: s => { const g = lerp(5.2, 11.5, smooth((s - MOUTH) / 18)); return [-g, g]; }, color: col, depth: 16, cols: 3 });
    c.ground('Terrace 2', E.t2, E.t3, { w: 2 * half, color: shade(col, -.05), depth: 14, cols: 7, ds: 1.6 });
    c.ground('Terrace 3', E.t3, 288, { w: 21, color: shade(col, .04), depth: 14, cols: 7, ds: 1.6 }); c.ground('Stair head', 288, E.stairs[0], { w: 21, color: shade(col, .1), depth: 14 });
    [[E.stairs[0], E.stairs[1]], [E.stairs[1], E.stairs[2]], [E.stairs[2], E.split]].forEach(([a, b], i) => c.ground(`Stair ${i + 1}`, a, b, { w: 21 + i, color: shade(col, i % 2 ? .02 : -.06), depth: 12 }));
    c.ground('Split, left', E.split, 400, { edge: s => [-10.5, Math.min(0, -crack(s))], color: shade(col, -.02), depth: 14, cols: 4, ds: 1.6 }); c.ground('Split, right', E.split, 400, { edge: s => [Math.max(0, crack(s)), 10.5], color: shade(col, -.02), depth: 14, cols: 4, ds: 1.6 });
    c.ground('The neck', 400, E.brink - 9, { edge: s => { const g = lerp(10.5, 7, smooth((s - 400) / 12)); return [-g, g]; }, color: shade(col, .05), depth: 18, cols: 3 }); c.ground('Neck kicker', E.brink - 9, E.brink, { w: 14, color: PAL.line, sideColor: shade(PAL.sandDark, -.14), depth: 18 });
    c.ground('Gate terrace', E.far, E.gate, { w: 20, color: shade(col, -.03), depth: 16, cols: 3 });
    for (const [s, w] of [[E.t2, 11.4], [E.t3, half], [E.stairs[0], 10.4], [E.stairs[1], 10.4], [E.stairs[2], 10.9]]) lip(c, 'Ledge line', s, -w, w, PAL.white, .8);
    lip(c, 'Brink line', E.brink, -7, 7, PAL.warn, .8);
    // Terrace 2: his face comes down round the rider. Each piece lands well ahead, left, right, left, and then it is something to weave through.
    const chunk = (name, s, u, [w, h, d], o, tint = 0) => { const b = new Body(name, { color: PAL.stone }), y = c.y(s), n = Math.max(1, Math.round(w / 2.2)), e = Math.sign(u) || 1; // cut corner toward the open side
      for (let i = 0; i < n - 1; i++) lbox(b, c, s, [u + e * ((i + 1.5) * w / n - w / 2), y - .4 + h / 2, 0], [w / n - .04, h - (i % 2) * .3, d - (i % 2) * .2], shade(PAL.stone, tint + (hash(name, s, i) - .5) * .16)); b.prism(nosed(c, s, u - e * (w / 2 - w / n / 2), [w / n - .04, d], { only: -e, cut: Math.min(1.3, w / n * .6), along: d * .6 }), y - .4, y + h - .4, shade(PAL.stone, tint + .06), { capBottom: true }); return thrown(c, b, s, u, { zone: blast(c), ...o }); };
    chunk('Thrown block', 211, -5, [6.4, 3, 3.2], { delay: .06, seconds: .84, back: 40, up: 30, side: 4 }); chunk('Thrown block', 227, 5, [6.6, 3.4, 3.2], { delay: .16, seconds: 1.2, back: 48, up: 38, side: -6 }, .05); chunk('Thrown block', 253, -6.4, [6.4, 3.6, 3.4], { delay: .5, seconds: 1.7, back: 60, up: 52, side: 8, spin: 400 }, -.04);
    for (const [s, u, w, delay, seconds, back, up] of [[196, -16, 4, .02, .7, 30, 24], [218, -19, 5.4, .2, 1, 40, 34], [236, -15.5, 3.4, .35, 1.3, 46, 40], [262, -20, 6, .6, 1.7, 58, 52]]) { const b = new Body('Thrown block, into the river', { color: PAL.stone }), y = c.y(s) - 3.6; b.blob([...loc(c, s, u, y + w * .2, 0)], [w * .62, w * .5, w * .62], shade(PAL.stone, (hash('tr', s) - .5) * .16), `tr${s}`, .2); thrown(c, b, s, u, { zone: blast(c), delay, seconds, back, up, solid: false, burst: undefined, dust: 5, quake: .15 }); }
    guide([[180, 0], [190, 0], [207, 3.8], [214, 3.8], [223, -3.4], [231, -3.4], [238, 0]], { to: 236 });
    crates(c, 209, 7.8, [[0, 0], [1, 0], [2, 0]]);
    // Terrace 3: a column twice the height of the road comes down across it.
    const fell = 270, by = c.y(fell) - .3, len = 16.8, col1 = new Body('Toppled column', { color: PAL.stone });
    for (let i = 0; i < 6; i++) lbox(col1, c, fell, [-13.5 + (i + .5) * len / 7, by + 1.5, 0], [len / 7 - .04, 3 - i * .1, 3 - i * .1], shade(PAL.stone, (hash('tc', i) - .5) * .14 + (i % 2 ? .05 : 0)));
    col1.prism(nosed(c, fell, -13.5 + 6.5 * len / 7, [len / 7 - .04, 2.4], { only: 1, cut: 1.3, along: 2 }), by, by + 2.4, shade(PAL.stone, .1), { capBottom: true });
    falling(c, col1, { at: 232, seconds: 1.05, turn: 88, axis: axisForward(c, fell).map(v => -v), pivot: loc(c, fell, -13.5, by, 0).map(n2), quake: .7, dust: 5 });
    const plinth = new Body('Column plinth', { color: PAL.stoneDark }); lbox(plinth, c, fell, [-15.4, by - 7, 0], [4.2, 15, 4.6]); c.put(plinth.emit({ solid: true }));
    chevrons(c, 'Way round the column', [254, 258.5, 263], 6.4, { size: 1.5 }); guide([[240, 0], [249, 0], [264, 6.9], [275, 6.9], [290, 0]], { from: 246 });
    // The stairs: bound down them, or take the rail along the edge.
    const railAt = (s, h) => c.p(s, 9.7, h, undefined); const R = [[293, .95], [300, 1.0], [312, 2.3], [325, 2.2], [337, .95], [343, .9]].map(([s, h]) => railAt(s, h)); c.rail('Stair rail', R);
    for (const s of [293.5, 300, 312.4, 325.4, 337]) { const q = railAt(s, 0), top = s === 312.4 || s === 325.4 ? 2.2 : .95, b = new Body('Rail post', { color: '#6d6a63' }); b.box([q[0], q[1] + top / 2 - .1, q[2]], [.16, top, .16]); c.put(b.emit({ solid: false })); }
    c.fruit([296, 301, 306, 311, 316, 321, 326, 331, 336].map(s => { const y = lerp(R[0][1], R[4][1], (s - 293) / 44); return [railAt(s, 0)[0], n2(y + 1.1), railAt(s, 0)[2]]; }));
    guide([[300, 0], [340, 0]], { step: 4.4, lift: s => 1 + 1.5 * Math.max(0, 1 - ((s - 300) % 13) / 8) });
    crates(c, 340, 7.6, [[0, 0], [0, -1], [1, 0], [1, -1]]);
    // The split: a crevasse opens; the left bank hops, the right bank rolls through crates.
    rubble(c, 'Crevasse wall', 367, -6.6, [7.6, 1, 1.6], { color: PAL.brick, split: [4, 1, 1] }); crates(c, 358, 6.6, [[0, -1], [0, 0], [0, 1]]); crates(c, 376, 6.6, [[0, -.5], [0, .5]]);
    guide([[342, 0], [354, 6.6], [382, 6.6], [398, 0]], { from: 344 });
    c.fruit(range(355, 379, 4).map(s => c.p(s, -6.6, .9 + 1.7 * smooth(1 - Math.abs(s - 367) / 6))));
    const dark = new Body('Crevasse', { color: PAL.dark }); { const P = (s, u, d) => { const [x, z] = c.plan.world(s, u); return [x, c.y(s) - d, z]; }; for (let s = 350; s < 384; s += 4) dark.quad(P(s, -3, 13), P(s, 3, 13), P(s + 4, 3, 13), P(s + 4, -3, 13), PAL.deep); } c.put(dark.emit({ doubleSided: true }));
    // The neck: columns the boulder ploughs through; slabs come down left, then right.
    avenue(c, 'Neck column', [418, 432, 446], { u: 7.9, h: 10, r: .9, color: PAL.stone });
    for (const [s, e, at] of [[416, -1, 378], [437, 1, 399]]) { const b = new Body('Fallen lintel', { color: PAL.brick }); for (let i = 1; i < 4; i++) lbox(b, c, s, [e * (1.6 + i * 1.5), c.y(s) + 1.1, 0], [1.46, 3, 2.6], shade(PAL.brick, (hash('fl', s, i) - .5) * .16)); b.prism(nosed(c, s, e * 1.6, [1.46, 2.6], { only: -e, cut: 1.1, along: 1.9 }), c.y(s) - .4, c.y(s) + 2.6, shade(PAL.brick, .08), { capBottom: true }); falling(c, b, { at, seconds: .9, move: [0, 17, 0], turn: 24 * e, axis: axisForward(c, s), quake: .5, dust: 3 }); }
    guide([[402, 1], [413, 3.8], [419, 3.8], [434, -3.8], [440, -3.8], [452, 0], [492, 0]], { to: 448 });
    c.fruit([452, 456, 460, 464, 468].map((s, i) => c.p(s, 0, 0, c.y(E.brink) + [1.1, 1.8, 2.1, 1.6, .2][i] - .4)));
    // --- what stands round it: the drop on one side, the river and its cliff on the other ---
    const lake = c.y(E.gate) - 30;
    cliff(c, 'Gorge wall', MOUTH + 2, E.gate - 4, -1, { u: s => 30 + 7 * Math.sin(s / 31) + 6 * smooth((s - 420) / 60), y0: () => lake - 4, h: s => 100 - (s - MOUTH) * .13 + 12 * Math.sin(s / 23), lean: .1, rows: 6, step: 13, color: '#a0967f', rough: 3.4 });
    const stacks = new Body('Sea stacks', { color: '#a59b88' }); for (let i = 0; i < 11; i++) { const s = MOUTH + 24 + i * 32, u = 40 + 46 * hash('su', i), h = 34 + 46 * hash('sh', i), [x, z] = c.plan.world(s, u), r = 7 + 7 * hash('sr', i); stacks.drum([x, lake - 4, z], r * 1.25, r, h * .6, 7, shade('#a59b88', (hash('sc', i) - .5) * .14), { turn: hash(i) }); stacks.drum([x, lake - 4 + h * .6, z], r * .92, r * .8, h * .4, 7, shade('#b5ab97', (hash('sd', i) - .5) * .1), { turn: hash(i, 2) }); stacks.blob([x, lake - 4.1 + h, z], [r * .9, 1.9, r * .9], PAL.moss, `st${i}`, .1, true); }
    c.put(stacks.emit({}));
    const lakeBody = new Body('The lake', { color: PAL.water }); { const [x, z] = c.plan.world(320, 40); lakeBody.box([x, lake - .5, z], [420, 1, 560]); } c.put(lakeBody.emit({ castShadow: false }));
    { const [x, z] = c.plan.world(320, 30); c.put({ t: 'pit', p: [n2(x), n2(lake + 1), n2(z)], s: [420, 1, 560], invisible: true, nm: 'The lake' }); }
    // The terraces' own cascades, beside the road.
    for (const [a, b] of [[MOUTH + 4, E.t2], [E.t2, E.t3], [E.t3, E.stairs[0]], [E.stairs[0], E.neck], [E.neck, E.gate]]) { const y0 = c.y((a + b) / 2) - 3.2; const g = b === E.gate ? 21 : 26; water(c, 'River', a, b, { edge: () => [-g, -11.6], y: s => y0 }); const f = new Body('Cascade', { color: PAL.foam }), y1 = b === E.gate ? lake : c.y(Math.min(E.gate - 2, b + 12)) - 3.2; cascade(f, c, b, -g, -11.6, y0 + .02, Math.min(y1, y0 - 1), { f: -.3, out: clamp((y0 - y1) * .5, 1.4, 5), step: 2.1, seed: `rv${Math.round(a)}` }); c.put(f.emit({ doubleSided: true, castShadow: false })); }
    paces[1] = 22.4;
    shots.push({ s: 220, ...LENS.road, height: 10.8 }, { s: 262, ...LENS.road, height: 10.8 }, { s: 300, ...LENS.low }, { s: 338, ...LENS.road, height: 10.6, lift: 3.2 }, { s: 372, ...LENS.road, height: 10.6, lift: 2.8 }, { s: 400, ...LENS.road }, { s: 450, ...LENS.gate });
  },
};
