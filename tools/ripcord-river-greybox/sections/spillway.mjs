// 5. The spillway: the boulder comes over the dam. Verb: carve. The pipes pay in boxes that only a hang reaches.
import { Body, PAL, loc, lbox, cliff, column, rubble, falling, crates, water, gateZone, axisForward, axisRight, lip, chevrons, pipe, boxLine, avenue, LENS } from '../parts.mjs';
import { shade, hash, range, lerp, smooth, n2, clamp, rad } from '../kit.mjs';
import { CISTERN_END } from './cistern.mjs';

const A = CISTERN_END, P1 = A + 28, P1e = P1 + 104, W = P1e, DROP = W + 88, P2 = DROP + 14, P2e = P2 + 102, TURN = P2e + 6, OUT = TURN + 126, END = OUT + 22;
export const GATE_B = END;
const swell = (s, a, b, k = 7) => smooth((s - a) / k) * smooth((b - s) / k);
export const spillway = {
  key: 'spillway', name: 'The spillway',
  layout({ plan, relief }) {
    plan.go(P1e - plan.length); plan.go(DROP + 8 - plan.length, -12); plan.go(P2e + 4 - plan.length); plan.go(OUT - plan.length, 102); plan.go(END - plan.length);
    relief.to(P1, -1.2); relief.to(P1e, -5.2);
    relief.to(DROP - 9, -2.8, (s, u) => .42 * Math.sin((s - W) / 12.5 * 2 * Math.PI) * swell(s, W + 4, DROP - 11)); relief.to(DROP, 1.05); relief.drop(4.6);
    relief.to(P2, -.4); relief.to(P2e, -5.1); relief.to(TURN + 10, -.8);
    relief.to(OUT, -8, (s, u) => -.17 * u * swell(s, TURN + 6, OUT, 22) + .3 * Math.sin(s / 14 * 2 * Math.PI) * swell(s, TURN + 14, OUT - 8)); relief.to(END, -.6);
  },
  build(ctx) {
    const { c, shots, paces, releases, guide, act } = ctx, col = PAL.tealPale;
    c.ground('Apron', A, P1, { edge: s => { const g = lerp(7, 9.6, smooth((s - A) / 10)); return [-g, g]; }, color: col, depth: 12, cols: 3 });
    pipe(c, 'Pipe 1', P1, P1e, { color: shade(col, .12) }); boxLine(ctx, 'Pipe 1 box line', P1 + 6, 1, { boxes: [[35.4, 7.5], 38.4, 41.4, 44.4, [47.3, 7.2], [50, 5.9]] }); // the boxes draw the arc of a hang
    guide([[A + 8, 0], [P1 + 6, 0]], { from: A + 12 }); guide([[P1 + 7, 0], [P1e, 0]], { fruit: false });
    // Baffle field: rows of teeth, one open door in each. Training walls hold in a rider who comes off the end of the pipe's wall sideways.
    const training = (a, b, u) => { for (const e of [-1, 1]) c.wall('Training wall', a, b, { u: s => e * u(s), side: e, thick: 1.5, h: s => lerp(.7, 2.3, smooth(Math.min(s - a, b - s) / 9)), color: shade(col, -.16), ds: 4 }); };
    training(W - 1.5, DROP - 10, () => 12); training(P2e - 1.5, TURN + 30, s => lerp(9.5, 11, smooth((s - P2e) / 16)));
    c.ground('Baffle field', W, DROP - 9, { w: 24, color: shade(col, -.06), depth: 13, cols: 5, ds: 1.6 }); c.ground('Baffle kicker', DROP - 9, DROP, { w: 24, color: PAL.line, sideColor: shade(col, -.3), depth: 13 }); lip(c, 'Baffle brink', DROP, -12, 12, PAL.white);
    const row = (s, open, w = 6.4) => { for (let u = -10.4; u <= 10.5; u += 4.16) if (Math.abs(u - open) > w / 2) rubble(c, 'Baffle block', s, u, [2.5, 2.1, 2.1], { color: PAL.teal, split: [2, 2, 1] }); chevrons(c, 'Baffle door', [s - 9, s - 5.5], open, { size: 1.3 }); };
    row(W + 38, -4.2); row(W + 62, 4.2);
    guide([[P1e + 18, 0], [W + 35, -4.2], [W + 41, -4.2], [W + 59, 4.2], [W + 65, 4.2], [DROP - 10, 0], [P2 + 4, 0]], { to: DROP - 3 });
    crates(c, W + 49, -9.6, [[0, 0], [1, 0], [0, 0, 1]]); crates(c, W + 24, 9.4, [[0, 0], [1, 0], [2, 0]]);
    c.fruit([1, 5, 9, 13].map((d, i) => c.p(DROP + d, 0, 0, c.y(DROP - .5) + [1.6, 2, 1.2, -1][i])));
    // Pipe 2, the other wall; the crystal hangs past the boxes.
    c.ground('Landing', DROP, P2, { w: 20, color: col, depth: 12 }); pipe(c, 'Pipe 2', P2, P2e, { color: shade(col, .12) }); boxLine(ctx, 'Pipe 2 box line', P2 + 5, -1, { boxes: [[38.4, 11.5], [41.4, 11.7], [44.4, 11.4], [47.5, 10.2], [50.3, 8.6]], kinds: ['wood', 'life', 'wood', 'wood', 'wood'], pop: true }); guide([[P2 + 6, 0], [P2e, 0]], { fruit: false });
    // Banked bend round to the east.
    c.ground('Banked bend', P2e, OUT, { edge: s => { const g = lerp(9.5, 11, smooth((s - P2e) / 16)); return [-g, g]; }, color: shade(col, -.04), depth: 14, cols: 5, ds: 2 }); c.ground('Mill apron', OUT, END, { w: 21, color: shade(col, .06), depth: 12 });
    // Pipe rings drop onto the bend, and the road runs through them.
    for (const [s, at] of [[TURN + 40, TURN + 10], [TURN + 58, TURN + 28]]) { const b = new Body('Culvert ring', { color: PAL.cream }), y = c.y(s), n = 12; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n, r = 9.3; lbox(b, c, s, [Math.cos(a) * r, y + .2 + Math.sin(a) * r, 0], [1.6, 2.6, 4.6], i % 2 ? PAL.cream : shade(PAL.brick, .1), { roll: a * 180 / Math.PI }); }
      for (const e of [-1, 1]) lbox(b, c, s, [e * 9.6, y - .3, 0], [1.7, 4.8, 4.6], shade(PAL.cream, -.08)); falling(c, b, { at, delay: 0, seconds: .75, move: [0, 26, 0], quake: .6, dust: 5 }); }
    rubble(c, 'Bend block', TURN + 82, 5, [6.4, 2.4, 2.6], { color: PAL.teal }); rubble(c, 'Bend sill', TURN + 104, -4.4, [9, .95, 1.5], { color: PAL.brick, split: [5, 1, 1] });
    guide([[P2e + 2, 0], [TURN + 62, 0], [TURN + 78, -4], [TURN + 86, -4], [TURN + 101, 4.6], [TURN + 107, 4.6], [OUT + 4, 0], [END, 0]], { from: P2e + 8 }); crates(c, TURN + 108, 8, [[0, 0], [1, 0], [2, 0]]); crates(c, TURN + 30, 9, [[0, 0], [1, 0]]);
    // --- the dam behind it all ---
    const dam = new Body('Dam', { color: '#a7bdb8' }), y0 = c.y(A), slab = (r, y, w, h, f, d, t = 0) => lbox(dam, c, A, [r, y0 + y + h / 2, f - d / 2], [w, h, d], shade('#a7bdb8', t));
    for (let i = -6; i <= 6; i++) { if (Math.abs(i) < 1) continue; const r = i * 12.4; slab(r, -30, 12.2, 82, -.6 - Math.abs(i) * .5, 14, (hash('dm', i) - .5) * .08); slab(r - Math.sign(i) * 5.4, -30, 2.4, 78, 2.6 - Math.abs(i) * .5, 6, -.1); slab(r, 51, 12.6, 3, 1.4 - Math.abs(i) * .5, 16, .1); }
    slab(0, 20.5, 12.4, 27, -1, 14, -.04); c.put(dam.emit({}));
    const spill = new Body('Dam overflow', { color: PAL.foam }); for (let i = -2; i <= 2; i++) lbox(spill, c, A, [i * 2.3, y0 + 34, 1.4 + (i % 2 ? .25 : 0)], [2.2, 29, .7], i % 2 ? PAL.foam : shade(PAL.water, .35)); c.put(spill.emit({ castShadow: false }));
    const low = c.y(END) - 26; cliff(c, 'Spillway wall', A + 4, P2e, 1, { u: s => 26 + 8 * Math.sin(s / 27), y0: () => low - 4, h: s => 70 + 10 * Math.sin(s / 19), lean: .1, rows: 6, step: 11, color: '#a3b3ac', rough: 2.4, tint: .2 });
    cliff(c, 'Spillway wall, outer', TURN - 60, END - 30, -1, { u: s => 40 + 8 * Math.sin(s / 21), y0: () => low - 4, h: s => 62 + 12 * Math.sin(s / 17), lean: .12, rows: 5, step: 14, color: '#8fa09a', rough: 3 });
    cliff(c, 'Spillway valley, far side', A + 14, TURN - 44, -1, { u: s => 78 + 10 * Math.sin(s / 23), y0: () => low - 4, h: s => 74 + 14 * Math.sin(s / 29), lean: .18, rows: 5, step: 17, color: '#a3b3ac', rough: 3.4 });
    const pool = new Body('Spillway pool', { color: PAL.water }), [px, pz] = c.plan.world((A + END) / 2 + 20, -30); pool.box([px + 20, low - .5, pz], [460, 1, 520]); c.put(pool.emit({ castShadow: false })); c.put({ t: 'pit', p: [n2(px + 20), n2(low + 1), n2(pz)], s: [460, 1, 520], invisible: true, nm: 'Spillway pool' });
    releases[2] = { from: A + 12, at: A + 17, drop: 46, quake: .8 }; paces[2] = 25;
    shots.push({ s: A + 4, distance: 25, height: 5.4, fov: 62, lead: 0, lift: 7 }, { s: A + 16, distance: 42, height: 7, fov: 66, lead: 0, lift: 19.5 }, { s: A + 27, distance: 46, height: 8.5, fov: 62, lead: 0, lift: 15 }, { s: P1 + 20, ...LENS.road, height: 9.6, fov: 41, lift: 4 }, { s: P1 + 60, ...LENS.road, height: 9.6, fov: 40, lift: 3.4 }, { s: W + 14, ...LENS.road, height: 9.6 }, { s: DROP - 4, ...LENS.low }, { s: P2 + 24, ...LENS.road, height: 9.6, fov: 41, lift: 3.4 }, { s: TURN + 2, ...LENS.bend, height: 7.7 }, { s: TURN + 40, ...LENS.bend, height: 7, lift: 2.6 }, { s: TURN + 74, ...LENS.bend }, { s: OUT - 10, ...LENS.gate });
  },
};
