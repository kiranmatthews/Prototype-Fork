// 14 Long Root: the road runs downhill into a funnel and onto one yellow root, the only way across a ravine; behind it a brake hill and a shelf where the ride ends.
import { rect } from '../kit.mjs'; import { goalposts, Soft, TINT } from '../scenery.mjs';
import { steps, mix, slope, chain, slim, oak, root, limbs, tear, banks, forestEdge, edge } from './s13.mjs';
const RUN = 18, TONGUE = 13.4, LAND = 11.9, SHELF = 18.2; // heights: start, tongue, landing, shelf
const LIP = 34, FAR = 64, HILL = 87; // the ravine from lip to lip; where the brake hill begins
const down = s => slope(s, 5, 32, RUN, TONGUE, 10, 5), up = s => slope(s, HILL, 119, LAND, SHELF, 4, 4); // height before and behind the ravine: about 13 degrees down and up
const side = s => s < 50 ? chain([[0, 6], [6, 6], [28, 2.5], [34, 2.4]], s) : chain([[64, 7], [100, 7], [114, 6], [124, 6]], s); // half width of the road
/** The root: [f, r, height of its back, half thickness]. It rises out of the road, swings once to each side and dives into the landing. Before the lip it is only 20 cm high: whoever does not grind yet rolls on straight over it and can still come down on it from the air. */
const swing = s => s < 36 ? 0 : 1.5 * Math.sin((s - 36) / 31.6 * 2 * Math.PI), crest = s => mix(TONGUE + .2, LAND + .7, (s - LIP) / 30), ROOT = [...[[30, -.45, .35], [30.7, .02, .45], [31.4, .16, .55], [32.3, .2, .65]].map(([s, h, R]) => [s, 0, down(s) + h, R]), ...steps(LIP, 62, 4.7).map((s, i) => [s, swing(s), crest(s), [.75, .85, .9, .9, .88, .85, .78][i]]), [65, swing(65), LAND + .5, .62], [67.6, 0, LAND + .05, .45], [69.4, 0, LAND - .45, .35]];
const GIANT = [78, -19], ROOTS = '#80624a'; // the tree it belongs to, and its colour
export default S => {
  // (Where two pieces of road meet they overlap by 10 cm and the farther one begins 1 cm lower, so that no line shows.)
  // Run-up: a slope that gives him speed, narrowing to a tongue. Grind on the tongue must find the root, so its own edges cannot be ground.
  S.road('Run-up', [-.1, ...steps(3, 32.1, 2.9)].map(s => [s, 0, down(s) - (s < 0 ? .01 : 0)]), { half: s => [side(s - .1), side(s - .1)], gap: 3, edgeGrinding: false }); slim(S.k.c[S.k.c.length - 1]);
  S.floor('Tongue', [[32, -side(32)], [LIP, -2.4], [LIP, 2.4], [32, side(32)]], { h: TONGUE, depth: 12, pal: 'path', void: true, edgeGrinding: false });
  for (const k of [-1, 1]) { edge(S, 'funnel edge', [[-2, 6.25], [6, 6.1], [28, 2.6], [LIP, 2.5]].map(([f, r]) => [f, k * r]), TONGUE - 1, RUN + 26); edge(S, 'flight edge', [[46, 9], [FAR, 6.95], [74, 6.95]].map(([f, r]) => [f, k * r]), LAND - 2, RUN + 26); }
  S.checkpoint(5, 0, RUN);
  // The ravine and the root across it, held from below by smaller roots
  tear(S, 'Ravine', LIP, FAR, { half0: 2.4, half1: 7, h0: TONGUE, h1: LAND, from: 14, depth: 10, seed: 3, rows0: [-1.2, 6, 11, 16, 22, 28, 31], rows1: [68, 73], near: { half: side, h: (f, u) => down(f) + u } });
  root(S, 'Root', ROOT, { skip: 1, start: 37, wide: .34, colour: ROOTS });
  limbs(S, 'root arch', [[[33, 7, -4.9, .7], [36, 5.4, -1.5, .6], [40, 1.9, .4, .5]], [[43, -13, -11.4, 1.1], [44, -8.5, -4.9, .8], [46, -3, -1, .62], [49, 0, -.1, .5]], [[60, 11, -11.4, 1], [58, 6.5, -4.9, .75], [55.5, 1.5, -1.2, .6], [53, -1, -.4, .5]], [[65, -8.5, -5.4, .7], [62, -5, -1.9, .6], [58, -1.6, -.6, .5]]].map(P => P.map(([f, r, h, R]) => [f, r, LAND + h, R])));
  // Landing, brake hill, shelf
  S.floor('Landing', rect(FAR, 84.1, -7, 7), { h: LAND, depth: 10, pal: 'path', void: true }); goalposts(S, FAR, 7, LAND);
  const H = [84, HILL, 89, 91, 94, 98, 102, 106, 110, 113, 115, 117, 119, 121, 124]; S.road('Brake hill', S.path(H.map(s => [s, 0, up(s) - (s < 85 ? .01 : 0)]), 3), { half: s => [side(s + 84), side(s + 84)], gap: 2.5 }); slim(S.k.c[S.k.c.length - 1]);
  banks(S, S.line(S.path([72, 78, ...H].map(s => [s, 0, up(s)]), 3), 2.5), s => side(s + 72));
  // The giant the root belongs to, trees, forest edge
  const [x, z] = S.F.at(...GIANT); new Soft().tube([[[0, -1.5, 0], 7.2], [[0, 1.2, 0], 4.9], [[0, 4.5, 0], 3.7], [[.4, 16, .3], 3], [[1, 34, .8], 2.1]], 12).put(S.k, S.nm('giant'), [x, LAND + 2, z], ROOTS); const L = new Soft(); for (const [a, b, c, R] of [[-5, 30, 3, 8], [6, 32, -2, 8], [0, 37, -5, 8]]) L.blob([a, b, c], R, .55, a, 8); L.put(S.k, S.nm('giant leaves'), [x, LAND + 2, z], TINT.leafDark);
  limbs(S, 'giant root', [[[79, -17, 4.3, 1.4], [76.5, -13, 3.2, 1], [73.5, -10.8, 2.2, .8], [71, -9.3, 1.4, .65], [69, -8.2, .2, .5]], [[78, -22.5, 4.3, 1.5], [73, -26.5, 3.4, 1.1], [68, -29.5, 1.8, .8]], [[82, -20.5, 4.2, 1.4], [87, -23.5, 3, .9], [91, -24.5, 1.9, .6]]].map(P => P.map(([f, r, h, R]) => [f, r, LAND + h, R])), ROOTS);
  // Two torn roots arch out of the banks beside the brake hill: the great trees reach this far
  limbs(S, 'torn root', [[[80.5, -16.5, .8, 1.35], [83, -13.4, 4.4, 1.3], [87.5, -11.4, 6.2, 1.15], [92.5, -11.3, 6, 1.05], [96.5, -12.8, 4.6, .9], [98.5, -14.6, 2.6, .75]], [[92, 16.5, 2.6, 1.3], [94.5, 13.4, 6.4, 1.25], [99, 11.4, 8.6, 1.1], [104, 11.3, 9.2, 1], [108, 12.8, 8.2, .85], [110, 14.6, 6.2, .7]]].map(P => P.map(([s, r, h, R]) => [...S.at(s, r), LAND + h, R])), ROOTS);
  for (const [s, r, H] of [[6, -15, 17], [11, 16, 18], [22, 13, 16], [24, -14, 18], [30, 18, 15], [31, -22, 17], [69, 17, 17], [79, 15, 18], [92, 17, 17], [71, -31, 19], [98, -16, 18], [112, 17, 16], [116, -15, 17]]) oak(S, ...S.at(s, r), (s < 60 ? down(s) : up(s)) + 2.2, H);
  for (const k of [-1, 1]) forestEdge(S, 'forest edge', [[0, k * 46, RUN + 4], [12, k * 48, down(12) + 4], [24, k * 51, down(24) + 4.3], [40, k * 55, TONGUE + 4], [58, k * 55, LAND + 4.6], [76, k * 43, LAND + 4.1], [94, k * 42, up(94) + 4], ...steps(104, 124, 5).map(s => [...S.at(s, k * (k > 0 ? 38 : 44)), up(s) + 3.6])], { seed: k + 4, taper: [0, 0] });
  S.fruit([...[13, 18, 23].map(s => [s, 0, down(s)]), ...steps(31, 61, 5).map(s => [s, swing(s), crest(Math.max(LIP, s))]), ...steps(78, 114, 6).map(s => S.at(s, 2.75 * Math.sin((s - 76) / 40 * 2 * Math.PI), up(s)))]); S.crates([-1.95, -.65, .65, 1.95].map(r => S.at(121, r, SHELF)));
  S.lane([[0, 0, RUN], [9, 0, down(9)], [18, 0, down(18)], [27, 0, down(27)], [33, 0, TONGUE], ...[40, 50, 60].map(s => [s, swing(s), crest(s)]), [70, 0, LAND], ...[80, HILL, 94, 101, 108, 116, 124].map(s => S.at(s, 0, up(s)))]);
};
export const start = [1, 0, RUN]; export const board = true;
// ---- Playing it ----
/** From wherever he stands: up to the tongue, across the root, over the hill to the shelf. */
export const run = B => { B.to(24, 0); cross(B); up2(B); };
const cross = (B, o = {}) => { B.grind(68, { r: 0, floor: 10, ...o }); if (B.f < FAR || Math.abs(B.r) > 7) B.fail('came down beside the landing'); }, up2 = B => B.along(B.path([[74, 0], [120, 0]]).map(q => [q[0], q[1], 0]));
const tell = B => `on the root f${B.rail0.toFixed(1)} to f${B.rail1.toFixed(1)}, down at f${B.f.toFixed(1)} r${B.r.toFixed(1)}`, speed = B => B.ctx.p.speed.toFixed(1);
/** o: at = where he starts, r = off the middle, keep = Jump held to the tongue, v = speed given to him, from = where he presses Grind. */
const ride = (o = {}) => B => { const p = B.ctx.p; B.place(o.at ?? 1, o.r0 ?? o.r ?? 0, RUN); B.mount({ keep: o.keep }); if (o.v) p.speed = o.v; B.to(o.from ?? 22, o.r ?? 0, { hold: o.keep ? { jumpHeld: true } : {} }); const v = speed(B); cross(B, { r: o.r ?? 0, raw: o.raw }); const t = tell(B), w = speed(B); up2(B); return `v ${v} before, ${w} behind, ${speed(B)} on the shelf; ${t}`; };
/** Slow hands: he sees the needle `late` steps after it moved, and then holds left or right fully until it is nearly back. soft: never touches Jump. */
const hands = (o = {}) => B => { const p = B.ctx.p, seen = []; let push = 0, on = 0, off = 0; B.place(6.5, 0, RUN); B.mount({ keep: !o.soft }); if (o.v) p.speed = o.v; for (let i = 0; i < 700 && B.f < 78; i++) { if (p.state === 'grind') { on ||= B.f; seen.push(p.balance); const b = o.late ? seen[Math.max(0, seen.length - 1 - o.late)] : 0; if (Math.abs(b) > .25) push = -Math.sign(b); else if (Math.abs(b) < .1 || Math.sign(b) === push) push = 0; B.step({ moveX: push, moveY: 1, grindHeld: true }); } else { if (on) off ||= B.f; if (on && p.isBailing && !p.grounded) B.step({}); else B.step({ ...B.dir(9, -B.r), jumpHeld: !o.soft && B.f < 24, grindHeld: B.f > 24 && !on }); } if (B.h < 10) B.fail(`fell, off the root at f${off.toFixed(0)}`); } if (B.f < FAR) B.fail('not across'); return `off the root at f${off.toFixed(0)}, standing at f${B.f.toFixed(0)}`; };
const walk = (hold, o = {}) => B => { B.place(20, 0, down(20)); B.to(LIP - 6, 0); B.leap(LIP, FAR + 1, 0, { hold, floor: 9, top: LAND, ...o }); if (B.f < FAR) B.fail('not across'); };
export const plays = {
  'main line': B => { B.place(...start); B.mount({ keep: true }); run(B); return `${B.rail0.toFixed(1)} to ${B.rail1.toFixed(1)} on the root, ${speed(B)} m/s at the shelf, ${B.where()}`; },
  'cruising from the start': ride(), 'Jump held up to the tongue': ride({ keep: true }), 'at full speed from the road above': ride({ v: 27 }), 'standing start at the checkpoint': ride({ at: 6.5 }), 'standing start on the slope': ride({ at: 14 }),
  '1.5 m left': ride({ r: -1.5 }), '1.5 m right': ride({ r: 1.5 }), '1.5 m left at full speed': ride({ r: -1.5, v: 27 }), '1.5 m right at full speed': ride({ r: 1.5, v: 27 }), 'Grind only at the lip, full speed': ride({ v: 27, from: 32.5 }),
  'slow hands, from the checkpoint': hands({ late: 15 }), 'slow hands, from the checkpoint with the stick only': hands({ late: 15, soft: true }), 'slow hands, full speed': hands({ late: 18, v: 27 }), 'no hands at all, full speed': hands({ v: 27 }), 'no hands at all, from the checkpoint with Jump held': hands({}),
  '!on foot: runs over it': B => { B.place(20, 0, down(20)); B.to(FAR + 1, 0, { floor: 9 }); }, '!on foot: one jump': walk(26), '!on foot: double jump': walk(26, { double: 26 }), '!on foot: double jump and glide': walk(26, { double: 26, glide: true }),
  '!on the board, without Grind': B => { B.place(6.5, 0, RUN); B.mount(); B.to(FAR + 1, 0, { floor: 9 }); }, '!on the board, a jump at full charge': B => { B.place(1, 0, RUN); B.mount({ keep: true }); B.launch(LIP, 0, { top: LAND, floor: 9 }); },
};
