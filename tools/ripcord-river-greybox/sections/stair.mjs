// 2. The broken stair: a giant's staircase of terraces. Verb: drop, weave, bound.
import { Body, PAL, loc, lbox, cliff, column, avenue, rubble, falling, crates, water, cascade, gateZone, axisForward, axisRight, lip, chevrons, hopBars, nosed, thrown, parapet, sideRamp, collars, LENS } from '../parts.mjs';
import { shade, hash, range, lerp, smooth, n2, clamp } from '../kit.mjs';
import { MOUTH, blast } from './throat.mjs';

const E = { t2: 176, t3: 246, stairs: [300, 313, 326], split: 339, neck: 402, brink: 458, far: 465, gate: 492 };
export const GATE_A = E.gate;
const swell = (s, a, b) => smooth((s - a) / 7) * smooth((b - s) / 7);
export const stair = {
  key: 'stair', name: 'The broken stair',
  layout({ plan, relief }) {
    plan.go(26); plan.go(58, -14); plan.go(84, 22); plan.go(96, -20); plan.go(E.gate - plan.length, 12);
    relief.to(E.t2, -1.4); relief.drop(4);
    relief.to(E.t3, -3, (s, u) => (.55 * Math.sin((s - 186) / 15 * 2 * Math.PI) + .018 * Math.max(0, Math.abs(u) - 5) ** 2) * swell(s, 186, 238)); relief.drop(5);
    relief.to(288, -2.6, (s, u) => .35 * Math.sin(s / 11 * 2 * Math.PI + u * .25) * swell(s, 254, 288)); relief.to(E.stairs[0], .9);
    relief.drop(3.6); relief.to(E.stairs[1], -.3); relief.drop(3); relief.to(E.stairs[2], -.3); relief.drop(3); relief.to(E.split, -.4);
    relief.to(E.neck, -3.6, (s, u) => .5 * Math.sin((s - 345) / 13 * 2 * Math.PI) * swell(s, 346, 398)); relief.to(E.brink - 9, -2.6); relief.to(E.brink, 1.1); relief.drop(1.5); relief.to(E.gate, -1.2);
  },
  build({ c, shots, paces, paceKeys, guide, act }) {
    const col = PAL.sand, half = 10, own = [0, 0]; // (the terraces' own edges lie behind their walls: he grinds the walls, not what is beyond them)
    const crack = s => 2.7 * smooth((s - 350) / 7) * smooth((384 - s) / 7);
    c.ground('Mouth ledge', MOUTH, E.t2, { edge: s => { const g = lerp(5.2, 11.5, smooth((s - MOUTH) / 18)); return [-g, g]; }, color: col, depth: 16, cols: 3, rims: own });
    c.ground('Terrace 2', E.t2, E.t3, { edge: s => { const g = lerp(12.6, half, smooth((s - 189) / 14)); return [-g, g + 3.9 * smooth((s - 227.5) / 3.5) * smooth((240.5 - s) / 3.5)]; }, color: shade(col, -.05), depth: 14, cols: 7, ds: 1.6, rims: own }); // Every terrace begins a little wider than the one above it ends: whoever comes off a wall there lands inside the next.
    c.ground('Terrace 3', E.t3, 288, { edge: s => { const g = lerp(11.3, 10.5, smooth((s - 254) / 8)); return [-g - 3.9 * smooth((s - 257) / 3.5) * smooth((270.5 - s) / 3.5), g]; }, color: shade(col, .04), depth: 14, cols: 7, ds: 1.6, rims: own }); c.ground('Stair head', 288, E.stairs[0], { w: 21, color: shade(col, .1), depth: 14, rims: own });
    [[E.stairs[0], E.stairs[1]], [E.stairs[1], E.stairs[2]], [E.stairs[2], E.split]].forEach(([a, b], i) => c.ground(`Stair ${i + 1}`, a, b, { edge: () => [-11.3 - i * .5, 10.9], color: shade(col, i % 2 ? .02 : -.06), depth: 12, rims: own }));
    const outer = s => lerp(12.3, 10.5, smooth((s - 353) / 14)), righter = s => lerp(11.4, 10.6, smooth((s - 372) / 26)), FOOT = 349, HEAL = 385, below = { color: shade(col, -.02), depth: 14, ds: 1.6 };
    c.ground('Stair foot', E.split, FOOT, { edge: s => [-outer(s), righter(s)], cols: 5, ...below, rims: own }); c.ground('Split, left', FOOT, HEAL, { edge: s => [-outer(s), Math.min(0, -crack(s))], cols: 4, ...below, rims: [0, 1] }); c.ground('Split, right', FOOT, HEAL, { edge: s => [Math.max(0, crack(s)), righter(s)], cols: 4, ...below, rims: [1, 0] });
    c.ground('Below the crack', HEAL, E.neck, { edge: s => [-outer(s), righter(s)], cols: 5, ...below, rims: own });
    c.ground('The neck', E.neck, E.brink - 9, { edge: s => { const g = lerp(11, 7, smooth((s - 412) / 16)); return [-g, g]; }, color: shade(col, .05), depth: 18, cols: 3, rims: own }); c.ground('Neck kicker', E.brink - 9, E.brink, { w: 14, color: PAL.line, sideColor: shade(PAL.sandDark, -.14), depth: 18, rims: own });
    c.ground('Gate terrace', E.far, E.gate, { edge: s => { const g = lerp(10.6, 11.2, smooth((s - 476) / 8)); return [-g, g]; }, color: shade(col, -.03), depth: 16, cols: 3, rims: own });
    for (const [s, w] of [[E.t2, 11.4], [E.t3, half], [E.stairs[0], 10.4], [E.stairs[1], 10.4], [E.stairs[2], 10.9]]) lip(c, 'Ledge line', s, -w, w, PAL.white, .8);
    lip(c, 'Brink line', E.brink, -7, 7, PAL.white, .8);
    // A broken parapet on both sides of the giant's stair: nobody rolls off it by accident. What fell on it has knocked holes in it.
    const rim = (a, b, u, gaps = [], sides = [-1, 1], more = {}) => { for (const e of sides) parapet(c, 'Parapet', a, b, e, { u, gaps: gaps.filter(g => (g[2] ?? e) === e), ...more }); };
    // The wall behind a hole steps back a little, and the one before it runs past the trough of the wave: whoever grinds or leans on it is handed on and not thrown at its end.
    // Below every ledge it starts as high as the terrace he comes from and slopes down with his flight, like the cheek of a stair: he cannot sail over the side.
    const cheek = (a, b, u, drop, sides = [-1, 1], more = {}) => { for (const e of sides) parapet(c, 'Stair cheek', a, b, e, { u, h: s => .95 + drop * (1 - smooth((s - a) / (b - a))), thick: 1, ds: 2, color: shade(PAL.cream, -.05), ...more }); };
    rim(MOUTH + 16, E.t2, s => lerp(5.2, 11.5, smooth((s - MOUTH) / 18)) - .7); const after = s => lerp(11.6, half - .7, smooth((s - 188) / 14)); cheek(E.t2, 202, after, 4); rim(202, E.t3, after, [], [-1], { chunk: 99 }); rim(202, 230.5, after, [], [1], { chunk: 99 }); rim(238, E.t3, s => after(s) + .8 * smooth((244 - s) / 6), [], [1]); cheek(E.t3, 259.5, s => lerp(10.3, 9.8, smooth((s - 252) / 7.5)), 5); rim(268, E.stairs[0], s => 9.8 + .8 * smooth((275 - s) / 7), [], [-1]); rim(259.5, E.stairs[0], () => 9.8, [], [1], { grind: false });
    // On his left the walls widen with the stairs. On his right they keep one line, with the rail along the top; past its end the wall steps back and stands taller: the road bends away under him there, and it keeps him in. Only the rail itself can be ground here, not the wall under it.
    const FLIGHTS = [[E.stairs[0], E.stairs[1], 10.3, 3.6], [E.stairs[1], E.stairs[2], 10.8, 3], [E.stairs[2], E.split, 11.3, 3]], RAIL_END = 344;
    for (const [a, b, u, drop] of FLIGHTS) { cheek(a, b, () => u, drop, [-1]); cheek(a, b, () => 9.8, drop, [1], { grind: false }); }
    rim(E.split, 400, s => outer(s) - .7, [], [-1]); rim(E.split, RAIL_END, () => 9.8, [], [1], { grind: false }); rim(RAIL_END, 400, s => righter(s) - .75, [], [1], { h: s => .95 + 1.9 * (1 - smooth((s - 368) / 20)), chunk: 99 }); rim(400, E.brink - 9, s => lerp(11, 7, smooth((s - 412) / 16)) - .65);
    // Over the gap only the floor is gone: its two side walls still stand. Behind them the parapet steps out, so that whoever ground his way across comes down on the terrace.
    rim(484, E.gate - .3, () => 10.4, [], [-1, 1], { h: 1.7, grind: false });
    { const u = s => lerp(6.9, 9.6, smooth((s - E.brink) / 12)), h = s => 1 + 2.4 * smooth((s - E.brink + 9) / 6) * smooth((484 - s) / 14); for (const e of [-1, 1]) for (const [a, b, rail] of [[E.brink - 9, E.gate - 15.4, true], [E.gate - 15.4, 484, false]]) c.wall('Wall over the gap', a, b, { u: s => e * u(s), side: e, thick: 1.1, h, inner: rail, base: s => c.y(s, 0) - lerp(6, 2.6, Math.abs(s - 466) / 18), ds: 2, color: shade(PAL.cream, -.08), extra: rail ? { edgeGrinding: undefined } : {} }); } // his rail ends where the gate's wing begins: carried on into it, he would be shoved out on its far side
    // Terrace 2: his face comes down round the rider. Each piece lands well ahead, left, right, left, and then it is something to weave through.
    const chunk = (name, s, u, [w, h, d], o, tint = 0) => { const b = new Body(name, { color: PAL.stone }), y = c.y(s), n = Math.max(1, Math.round(w / 2.2)), e = Math.sign(u) || 1; // cut corner toward the open side
      for (let i = 0; i < n - 1; i++) lbox(b, c, s, [u + e * ((i + 1.5) * w / n - w / 2), y - .4 + h / 2, 0], [w / n - .04, h - (i % 2) * .3, d - (i % 2) * .2], shade(PAL.stone, tint + (hash(name, s, i) - .5) * .16)); b.prism(nosed(c, s, u - e * (w / 2 - w / n / 2), [w / n - .04, d], { only: -e, cut: Math.min(1.3, w / n * .6), along: d * .6 }), y - .4, y + h - .4, shade(PAL.stone, tint + .06), { capBottom: true }); return thrown(c, b, s, u, { zone: blast(c), ...o }); };
    // One lands in the lane and is the first thing he has to steer round; the others only knock holes in the parapet.
    chunk('Thrown block', 214, 3.4, [7.8, 3.2, 3.2], { delay: .06, seconds: .95, back: 40, up: 28, side: 17 }, .05); chunk('Thrown block', 234, 11.7, [3.6, 3.4, 4.4], { delay: .3, seconds: 1.25, back: 46, up: 38, side: 22 }); chunk('Thrown block', 263.6, -12, [4, 3.8, 4.6], { delay: .5, seconds: 1.7, back: 56, up: 46, side: -22, spin: 400 }, -.04);
    chevrons(c, 'Way past the first block', [188.5, 192.5], -1.4, { size: 1.5, side: -1 }); chevrons(c, 'Way past the first block', [200, 204.5], -3.4, { size: 1.5 });
    // A low kicker in the lane he has just learnt: the first small flight, for nothing but the fun of it.
    sideRamp(c, 'First kicker', 220.5, 227.5, -4.2, .9); c.fruit([229.5, 232.5, 235.5].map((s, i) => c.p(s, -4.2, [1.95, 1.75, 1.1][i])));
    for (const [s, u, w, delay, seconds, back, up] of [[196, -16, 4, .02, .7, 30, 24], [218, -19, 5.4, .2, 1, 40, 34], [236, -15.5, 3.4, .35, 1.3, 46, 40], [262, -20, 6, .6, 1.7, 58, 52]]) { const b = new Body('Thrown block, into the river', { color: PAL.stone }), y = c.y(s) - 3.6; b.blob([...loc(c, s, u, y + w * .2, 0)], [w * .62, w * .5, w * .62], shade(PAL.stone, (hash('tr', s) - .5) * .16), `tr${s}`, .2); thrown(c, b, s, u, { zone: blast(c), delay, seconds, back, up, solid: false, burst: undefined, dust: 5, quake: .15 }); }
    guide([[180, 0], [190, -.6], [206, -4], [217, -4.2], [228, -4.2], [240, -1.6], [246, .4]], { to: 218 });
    crates(c, 206, 8, [[0, 0], [1, 0], [2, 0]]);
    // Terrace 3: a column twice the height of the road comes down across it.
    const fell = 282, by = c.y(fell) - .3, len = 14.8, col1 = new Body('Toppled column', { color: PAL.stone });
    for (let i = 0; i < 6; i++) lbox(col1, c, fell, [-13.5 + (i + .5) * len / 7, by + 1.5, 0], [len / 7 - .04, 3 - i * .1, 3 - i * .1], shade(PAL.stone, (hash('tc', i) - .5) * .14 + (i % 2 ? .05 : 0)));
    col1.prism(nosed(c, fell, -13.5 + 6.5 * len / 7, [len / 7 - .04, 2.4], { only: 1, cut: 1.3, along: 2 }), by, by + 2.4, shade(PAL.stone, .1), { capBottom: true });
    falling(c, col1, { at: 231, seconds: 1.05, turn: 88, axis: axisForward(c, fell).map(v => -v), pivot: loc(c, fell, -13.5, by, 0).map(n2), quake: .7, dust: 5 });
    const plinth = new Body('Column plinth', { color: PAL.stoneDark }); lbox(plinth, c, fell, [-15.4, by - 7, 0], [4.2, 15, 4.6]); c.put(plinth.emit({ solid: true }));
    chevrons(c, 'Way round the column', [237.5, 241.5], .4, { size: 1.5, side: 1 }); chevrons(c, 'Way round the column', [257.5, 262], s => lerp(2.2, 3.8, (s - 257.5) / 4.5), { size: 1.5, side: 1 }); chevrons(c, 'Way round the column', [268, 272.5], 5.4, { size: 1.5 }); guide([[246, .4], [258, 1.6], [272, 5.4], [284, 5.8], [292, 6]], { from: 258, to: 290 });
    // The stairs: bound down them, take the rail along the edge, or fly over the first two off the ramp. Each way has its box.
    const RAIL = 9.93; sideRamp(c, 'Stair ramp', 287, 295.5, 5.8, 1.6, { w: 2.2, extra: { edgeGrinding: false } }); for (const [s, up] of [[302.5, 2.6], [306, 1.6], [309.4, -.9]]) c.crate(s, 5.8, { y: c.y(295, 5.8) + up });
    c.crate(348, 9.75, {}); c.crate(349.2, 9.75, {});
    // The rail lies on the wall and goes down the stairs as the wall does, in three waves. In the lane itself its tube would throw whoever brushes it.
    const cap = s => { const f = FLIGHTS.find(([a, b]) => s > a && s < b); return c.y(s, 9.8) + .95 + (f ? f[3] * (1 - smooth((s - f[0]) / (f[1] - f[0]))) : 0); }, onWall = (s, up) => { const [x, z] = c.plan.world(s, RAIL); return [x, n2(cap(s) + up), z]; };
    const bar = [261, 267, 273, 279, 285, 291, 297, ...FLIGHTS.flatMap(([a, b]) => [.01, .13, .26, .38, .5, .62, .74, .87, .99].map(k => a + (b - a) * k)), 341.5, RAIL_END - .1]; c.rail('Stair rail', bar.map(s => onWall(s, .08))); collars(c, 'Rail collars', bar.map(s => onWall(s, .08)), { every: 3 });
    c.decal('Rail line', bar.slice(1).map((s, i) => [[bar[i], RAIL - .11], [bar[i], RAIL + .52], [s, RAIL + .52], [s, RAIL - .11]]), PAL.grind, { y: s => cap(s), lift: .02 });
    c.fruit([292, 297, 302, 306.5, 311, 316, 320.5, 325, 330, 335].map(s => onWall(s, 1.1)));
    guide([[300, 6.1], [315, 1.2], [326, 0], [340, 0]], { from: 318, step: 4.4, lift: s => 1 + 1.5 * Math.max(0, 1 - ((s - 300) % 13) / 8) });
    crates(c, 340, 7.6, [[0, 0], [0, -1], [1, 0], [1, -1]]);
    // The split: a crevasse opens, and a low wall lies across both banks. It is the first thing he has to hop, on ground where the stone is well behind him.
    // Who runs into it is stopped, and that stretch of bricks gives way: its zone is so low that only a board on the road touches it.
    for (const e of [-1, 1]) { for (const k of [-1, 1]) { const u = e * 6.6 + k * 1.9; rubble(c, 'Crevasse wall', 367, u, [3.8, .75, 1.6], { color: PAL.brick, split: [2, 1, 1], nose: false, extra: { cue: { by: 'runner', zone: [...loc(c, 365.8, u, c.y(365.8, u) - .1).map(n2), 4.7, 1, 1.5, c.yaw(367)], delay: .16, burst: 7, quake: .25, dust: 1.5 } } }); }
      hopBars(c, 'Crevasse wall bars', 367, e > 0 ? 3 : -10.2, e > 0 ? 10.2 : -3); c.fruit([-6, -2, 2, 6].map((d, i) => c.p(367 + d, e * 6.5, [1.5, 2.4, 2.4, 1.5][i]))); }
    act(360.5, 'ollie'); crates(c, 378.5, 8.4, [[0, -1], [0, 0], [0, 1]]); crates(c, 383.5, 8.4, [[0, -.5], [0, .5]]);
    chevrons(c, 'Way past the crevasse', [331, 335], 2.6, { size: 1.5, side: 1 }); guide([[342, 0], [354, 6.2], [368, 6.2], [377, 5.2], [386, 5], [398, 1]], { from: 344, skip: s => s > 350 && s < 376 });
    const dark = new Body('Crevasse', { color: PAL.dark }); { const P = (s, u, d) => { const [x, z] = c.plan.world(s, u); return [x, c.y(s) - d, z]; }; for (let s = 350; s < 384; s += 4) dark.quad(P(s, -3, 13), P(s, 3, 13), P(s + 4, 3, 13), P(s + 4, -3, 13), PAL.deep); } c.put(dark.emit({ doubleSided: true }));
    // The neck: columns the boulder ploughs through; slabs come down left, then right.
    avenue(c, 'Neck column', [418, 432, 446], { u: 7.9, h: 10, r: .9, color: PAL.stone });
    for (const [s, e, at] of [[412, -1, 360], [438.5, 1, 356]]) { const b = new Body('Fallen lintel', { color: PAL.stoneDark }); for (let i = 1; i < 5; i++) lbox(b, c, s, [e * (-.4 + i * 1.5), c.y(s) + 1.1, 0], [1.46, 3, 2.6], shade(PAL.stoneDark, (hash('fl', s, i) - .5) * .16)); b.prism(nosed(c, s, e * -.4, [1.46, 2.6], { only: -e, cut: 1.1, along: 1.9 }), c.y(s) - .4, c.y(s) + 2.6, shade(PAL.stoneDark, .08), { capBottom: true }); falling(c, b, { at, seconds: .9, move: [0, 17, 0], turn: 24 * e, axis: axisForward(c, s), quake: .5, dust: 3 }); }
    chevrons(c, 'Way past the first lintel', [388, 392.5], 2.2, { size: 1.5, side: 1 }); chevrons(c, 'Way past the second lintel', [417.5, 421.5], -.4, { size: 1.4, side: -1 }); guide([[400, 1.4], [409, 3.7], [415, 3.7], [434, -3.7], [441, -3.7], [452, 0], [492, 0]], { to: 446 });
    c.fruit([452, 456, 460, 464, 468].map((s, i) => c.p(s, 0, 0, c.y(E.brink) + [1.1, 1.8, 2.1, 1.6, .2][i] - .4)));
    // --- what stands round it: the drop on one side, the river and its cliff on the other ---
    const lake = c.y(E.gate) - 30;
    cliff(c, 'Gorge wall', MOUTH + 2, E.gate - 4, -1, { u: s => 30 + 7 * Math.sin(s / 31) + 6 * smooth((s - 420) / 60), y0: () => lake - 4, h: s => 100 - (s - MOUTH) * .13 + 12 * Math.sin(s / 23), lean: .1, rows: 6, step: 13, color: '#a0967f', rough: 3.4 });
    const stacks = new Body('Sea stacks', { color: '#a59b88' }); for (let i = 0; i < 11; i++) { const s = MOUTH + 24 + i * 32, u = 40 + 46 * hash('su', i), h = 34 + 46 * hash('sh', i), [x, z] = c.plan.world(s, u), r = 7 + 7 * hash('sr', i); stacks.drum([x, lake - 4, z], r * 1.25, r, h * .6, 7, shade('#a59b88', (hash('sc', i) - .5) * .14), { turn: hash(i) }); stacks.drum([x, lake - 4 + h * .6, z], r * .92, r * .8, h * .4, 7, shade('#b5ab97', (hash('sd', i) - .5) * .1), { turn: hash(i, 2) }); stacks.blob([x, lake - 4.1 + h, z], [r * .9, 1.9, r * .9], PAL.moss, `st${i}`, .1, true); }
    c.put(stacks.emit({}));
    const lakeBody = new Body('The lake', { color: PAL.water }); { const [x, z] = c.plan.world(320, 40); lakeBody.box([x, lake - .5, z + 61.5], [420, 1, 437]); lakeBody.box([x + 20.5, lake - .5, z - 218.5], [379, 1, 123]); } // the far end is cut short on the dam's side, where it would hang in the picture of the spillway c.put(lakeBody.emit({ castShadow: false }));
    { const [x, z] = c.plan.world(320, 30); c.put({ t: 'pit', p: [n2(x), n2(lake + 1), n2(z)], s: [420, 1, 560], invisible: true, nm: 'The lake' }); }
    // The terraces' own cascades, beside the road.
    for (const [a, b] of [[MOUTH + 4, E.t2], [E.t2, E.t3], [E.t3, E.stairs[0]], [E.stairs[0], E.neck], [E.neck, E.gate]]) { const y0 = c.y((a + b) / 2) - 3.2; const g = b === E.gate ? 21 : 26; water(c, 'River', a, b, { edge: () => [-g, -11.6], y: s => y0 }); const f = new Body('Cascade', { color: PAL.foam }), y1 = b === E.gate ? lake : c.y(Math.min(E.gate - 2, b + 12)) - 3.2; cascade(f, c, b, -g, -11.6, y0 + .02, Math.min(y1, y0 - 1), { f: -.3, out: clamp((y0 - y1) * .5, 1.4, 5), step: 2.1, seed: `rv${Math.round(a)}` }); c.put(f.emit({ doubleSided: true, castShadow: false })); }
    // The stone is close behind him out of the mouth. From the first block on it hangs back, so that one fall can be ridden out, and down the stairs, where he is quickest himself, it picks up again.
    paces[1] = 22.4; for (const [s, pace] of [[MOUTH, 21.8], [150, 18.6], [168, 17.6], [192, 20.8], [235, 19.6], [262, 22.6], [300, 21], [340, 21.6], [380, 22.4], [412, 22.6]]) paceKeys.push({ s, pace });
    c.bound(MOUTH + .5, E.gate - .4, { wide: [[256, 346, 1, 10.45]], early: 1.1, late: 3.1 });
    shots.push({ s: 300, ...LENS.low, height: 7.6, fov: 37, lift: 2.7 }, { s: 338, ...LENS.road, height: 10.6, fov: 34, lift: 3.8 }, { s: 372, ...LENS.road, height: 10.6, fov: 34, lift: 3.4 }, { s: 400, ...LENS.road, fov: 34, lift: 1.6 }, { s: 450, ...LENS.gate });
  },
};
