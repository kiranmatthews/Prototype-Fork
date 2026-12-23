// 6. The mill: the chase breaks off, the picture swings round to the side, and the way through is a water mill coming down.
// Everything here is on foot and in profile. Distances are x = metres into the mill, heights are over its sill.
import { Body, PAL, loc, lbox, crates, column, gateZone, wings, cascade, colossus } from '../parts.mjs';
import { shade, hash, range, lerp, smooth, n2, rad, mix } from '../kit.mjs';
import { GATE_B } from './spillway.mjs';
import { gatehouse, refugeDoor } from './keystone.mjs';

const M = GATE_B, LEN = 352, WHEEL = { x: 242.55, y: -11.3, r: 12.5, speed: .42, n: 8 };
export const MILL_END = M + LEN;
const BRICK = '#b8694b', CREAM = '#ecdcc0', DARK = '#6b4233', IRON = '#3d6f73', WOOD = '#a9814f';
export const mill = {
  key: 'mill', name: 'The mill',
  layout({ plan, relief: r }) {
    plan.go(M + LEN - plan.length); const to = (x, dy = 0, bump, ease) => r.to(M + x, dy, bump, ease);
    to(28.2); r.drop(-.9); to(45.6); r.drop(-1.3); to(60); to(66, -2.2);
    to(82, 0, s => .42 * Math.sin((s - M - 66) / 7 * 2 * Math.PI) * smooth((s - M - 66) / 3) * smooth((M + 79 - s) / 3)); r.drop(1.2); to(98); to(103.5, .7);
    to(162); r.drop(3.5); to(165.5); r.drop(3.5); to(169); r.drop(3.5); to(228); to(WHEEL.x, 12.6, null, true); to(253, -3.3, null, true);
    to(268.1); r.drop(-.8); to(279.3); r.drop(-1.3); to(296); r.drop(-.8); to(308); r.drop(1.2); to(319.9); r.drop(1); to(335); to(LEN, -.5);
  },
  build(ctx) {
    const { c, shots, shelters, releases, paces, walk } = ctx, Y = c.y(M), LINE = c.plan.world(M, 0)[1], X0 = c.plan.world(M, 0)[0];
    const at = (x, u, y) => [n2(X0 + x), n2(Y + y), n2(LINE + u)];
    /** Box from edge to edge: along, up, across (across is + toward the lens). */
    const bx = (b, x0, x1, y0, y1, u0, u1, color, o) => lbox(b, c, M + (x0 + x1) / 2, [(u0 + u1) / 2, Y + (y0 + y1) / 2, 0], [u1 - u0, y1 - y0, x1 - x0], color, o);
    const BACK = -4.6, FRONT = 2.4;
    /** A floor to walk on: its top is `y`. */
    const deck = (x0, x1, y, { u0 = BACK, u1 = FRONT, h = 1.5, color = CREAM, nm = 'Mill floor', ...extra } = {}) => c.put({ t: 'platform', p: at((x0 + x1) / 2, (u0 + u1) / 2, y - h / 2), s: [n2(x1 - x0), h, n2(u1 - u0)], tex: 'solid', color, nm, ...extra });
    /** The masonry under a floor, down to the race: blocks in courses, a little back from the lip. */
    const pier = new Body('Mill masonry', { color: BRICK }); const LOW = -30;
    const mass = (x0, x1, top, { bottom = LOW, u1 = FRONT - .35, u0 = BACK + .3, tone = 0 } = {}) => { const rows = Math.max(1, Math.round((top - bottom) / 2.6)), h = (top - bottom) / rows; for (let r = 0; r < rows; r++) { const n = Math.max(1, Math.round((x1 - x0) / 4.4)), w = (x1 - x0) / n, y = bottom + r * h; for (let k = 0; k < n; k++) bx(pier, x0 + k * w, x0 + (k + 1) * w - .05, y, y + h - .05, u0, u1 - .28 * (hash('mp', x0, r, k) < .3), shade(mix(BRICK, DARK, .75 - .7 * (r + 1) / rows), (hash('mc', x0, r, k) - .5) * .14 + tone)); } };
    const cueAt = (x, w = 2, h = 30) => { const p = at(x, 0, 2); return [p[0], p[1], p[2], w, h, 12]; }, RUN = [0, 0, 1];

    // ---- the gate it jams in ----
    gatehouse(c, 'Mill gate', M, { height: 24, width: 20, color: BRICK, trim: CREAM }); refugeDoor(c, M, 'Mill'); wings(c, 'Mill wing', M, { from: 10.7, len: 16, color: BRICK });
    const wing = new Body('Mill gate wing', { color: BRICK }); for (let r = 0; r < 9; r++) for (let k = 0; k < 4; k++) bx(wing, .3, 4.2, r * 2.7 - 1, r * 2.7 + 1.65, -10 - (k + 1) * 4.4, -10 - k * 4.4 - .05, shade(BRICK, (hash('gw', r, k) - .5) * .16)); c.put(wing.emit({}));
    { const b = new Body('Gate stones', { color: BRICK }); for (let i = 0; i < 9; i++) bx(b, 3.2 + hash('gs', i), 5 + hash('gs', i), 7.2 + (i % 3) * 1.7, 8.8 + (i % 3) * 1.7, -5 + (i / 3 | 0) * 3.2, -3.2 + (i / 3 | 0) * 3.2, shade(CREAM, (hash('gt', i) - .5) * .2)); const p = at(-9.5, 0, 8); c.put(b.emit({ cue: { by: 'boulder', zone: [...p, 4, 12, 12], burst: 7, quake: .5, dust: 4 } })); }
    // ---- floors on foot ----
    deck(-1, 27, 0); mass(0, 27, -1.5); deck(29.4, 44, .9); mass(29.4, 44, -.6); deck(47.2, 60, 2.2); mass(47.2, 60, .7);
    c.ground('Settled floor', M + 60, M + 66, { edge: () => [BACK, FRONT], color: CREAM, depth: 3.2 }); c.ground('Settled floor', M + 66, M + 80, { edge: () => [BACK, FRONT], color: shade(CREAM, -.05), depth: 1.6, ds: .7 }); mass(60, 80, -1.4);
    deck(83.8, 98, -1.2); c.ground('Lip up to the span', M + 98, M + 103.5, { edge: () => [BACK, FRONT], color: PAL.line, sideColor: shade(BRICK, -.1), depth: 2.2 }); mass(83.8, 103.5, -2.7);
    const zone = { t: 'zone', p: at((4.5 + 336) / 2, 0, 0), s: [331.5, 1, 12], dir: 'E', sideOn: true, nm: 'Mill: walked in profile' }; zone.p[1] = 0; c.put(zone);
    for (const e of [-1, 1]) { c.put({ t: 'wall', p: at((13 + 333) / 2, e * 1.13, 0), s: [320, 70, .6], invisible: true, nm: 'Mill line' }); const run = 8.4, side = 4.4 - .83, l = Math.hypot(run, side); c.put({ t: 'wall', p: at(4.6 + run / 2, e * ((4.4 + .83) / 2 + .3), 4), s: [n2(l + .5), 14, .6], yaw: n2(e * Math.atan2(side, run) * 180 / Math.PI), invisible: true, nm: 'Mill line funnel' }); }
    c.put({ t: 'checkpoint', p: at(15.5, 0, 0), yaw: -90, nm: 'Mill checkpoint' }); walk({ x: 13.2, kind: 'spin' });
    crates(c, M + 21, 0, [[0, 0], [1, 0]]); walk({ x: 18.6, kind: 'spin' }); walk({ x: 25.8, kind: 'jump' }, { x: 42.8, kind: 'jump', hold: 8 }, { x: 78.6, kind: 'jump', hold: 8 });
    const arc = (x0, x1, y0, y1, up, n = 4) => c.fruit(range(0, 1, 1 / n).map(t => at(lerp(x0, x1, t), 0, lerp(y0, y1, t) + .9 + up * 4 * t * (1 - t)))); arc(26, 30.4, 0, .9, 1.2); arc(43, 48.2, .9, 2.2, 1.4); arc(79, 84.8, 0, -1.2, 1.6);

    // ---- the colonnade goes over like dominoes, and its last column falls across the gap ----
    const COL = [20, 34, 48, 62, 76, 90], CU = -9.4, FOOT = -9, TALL = 28, start = cueAt(31), step = 1;
    for (const [i, x] of COL.entries()) {
      const plinth = new Body('Column plinth', { color: DARK }); bx(plinth, x - 2.6, x + 2.6, LOW, FOOT, CU - 2.6, CU + 2.6, shade(BRICK, -.3)); c.put(plinth.emit({}));
      const b = column(`Colonnade ${i + 1}`, at(x, CU, FOOT), TALL, 1.75, CREAM, { seed: `cn${i}` });
      c.put(b.emit({ cue: { by: 'runner', zone: start, delay: n2(.15 + i * step), seconds: 1.25, quake: .34, dust: 5, to: { turn: i === COL.length - 1 ? -74 : -62, axis: RUN, pivot: at(x + 2.3, CU, FOOT) } } }));
      const beam = new Body(`Colonnade beam ${i + 1}`, { color: BRICK }), x1 = i === COL.length - 1 ? 104 : COL[i + 1]; for (let k = 0; k < 3; k++) bx(beam, lerp(x, x1, k / 3) + .06, lerp(x, x1, (k + 1) / 3) - .06, FOOT + TALL, FOOT + TALL + 2.6, CU - 1.9, CU + 1.9, shade(BRICK, .04 * k)); c.put(beam.emit({ cue: { by: 'runner', zone: start, delay: n2(.35 + i * step), seconds: 1.5, dust: 0, gone: true, to: { move: [8, -46, 0], turn: -84, axis: RUN, pivot: at(x1, CU, FOOT + TALL + 1) } } }));
    }
    const span = new Body('Fallen column', { color: CREAM }), R = 2.2, P = at(105.7, 0, -.5 - R), oct = R / Math.cos(Math.PI / 8);
    for (let k = 0; k < 8; k++) span.drum([P[0], P[1] - 2.1 + k * 2.1, P[2]], oct * (k % 2 ? .985 : 1), oct * (k % 2 ? .985 : 1), 2.06, 8, shade(CREAM, (hash('sp', k) - .5) * .12 + (k === 0 ? -.1 : 0)), { turn: Math.PI / 8 });
    span.turn(-90, RUN, P); c.put(span.emit({ solid: true, cue: { by: 'runner', zone: start, delay: n2(.2 + COL.length * step), shake: .4, seconds: 1.5, quake: .85, dust: 8, from: { turn: 90, axis: RUN, pivot: P, move: [0, 0, -4.4] } } }));
    for (const [a, b] of [[103.5, 108.4], [117, 120.5]]) { const s = new Body('Corbel', { color: BRICK }); bx(s, a, b, -8.4, -5, BACK - 2.4, FRONT - .4, shade(BRICK, -.08)); bx(s, a === 103.5 ? a : a + 1.6, a === 103.5 ? b - 1.6 : b, -11, -8.4, BACK - 2, FRONT - .8, shade(BRICK, -.2)); c.put(s.emit({})); }
    arc(104, 120, -.5, -.5, .5, 5);

    // ---- a boulder on the aqueduct: overtakes overhead, then comes down through the floor ----
    deck(120.5, 162, -.5); mass(120.5, 158.5, -2); deck(133, 141, .75, { h: 1.25, color: shade(BRICK, .16) }); crates(c, M + 135.4, 0, [[0, 0], [1, 0], [0, 0, 1], [2, 0]], { y: Y + .75 }); walk({ x: 131, kind: 'jump' }, { x: 132.6, kind: 'spin' });
    const AU = -17, AY = 9.5, aq0 = 97;
    for (let i = 0; i < 6; i++) { const x = aq0 + i * 11, b = new Body(`Aqueduct ${i + 1}`, { color: CREAM }); bx(b, x - 1.7, x + 1.7, LOW, AY - 5.4, AU - 3.4, AU + 3.4, shade(BRICK, -.12)); for (let k = 0; k < 5; k++) { const t0 = k / 5, w = 11 / 5; bx(b, x + (k - 2.5) * w, x + (k - 1.5) * w - .05, AY - 1.6 - (k === 0 || k === 4 ? 4.4 : k === 2 ? 0 : 1.8), AY - .3, AU - 5, AU + 5, shade(CREAM, (hash('aq', i, k) - .5) * .1)); } for (const e of [-1, 1]) bx(b, x - 5.5, x + 5.45, AY - .3, AY + 1.5, AU + e * 5.6 - .5, AU + e * 5.6 + .5, shade(BRICK, .05)); bx(b, x - 5.5, x + 5.5, AY - .3, AY - .05, AU - 5, AU + 5, PAL.water);
      c.put(b.emit({ cue: { by: 'boulder', delay: .55, burst: 6, quake: .3, dust: 3 } })); }
    const BR = 5, call = cueAt(130.5);
    c.put({ t: 'stone', p: at(103, AU, AY), radius: BR, speed: 26, pts: [[103, AU, AY], [150, AU, AY], [158, AU + 2, AY - .1], [164, AU + 7, 8], [168.5, -6, 2.4], [171.5, -3.6, -4], [173.4, -3, -11], [180, -3, -11], [188, -3.6, -11], [197, -9.6, -11], [206, -15, -11.6], [213, -18, -14], [219, -19, -34]].map(([x, u, y]) => at(x, u, y)), cue: { by: 'runner', zone: call, delay: .1, quake: .35, dust: 3 }, nm: 'Boulder on the aqueduct' });
    { const s = new Body('Floor over the undercroft', { color: CREAM }); for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) bx(s, 162 + i * 14 / 6, 162 + (i + 1) * 14 / 6 - .03, -2, -.5, BACK + k * 7 / 3, BACK + (k + 1) * 7 / 3 - .03, shade(CREAM, (hash('fs', i, k) - .5) * .12)); c.put(s.emit({ solid: true, cue: { by: 'boulder', burst: 12, quake: .9, dust: 7 } })); }
    { const w = new Body('Fallen end of the upper floor', { color: BRICK }); for (let r = 0; r < 7; r++) for (let k = 0; k < 3; k++) bx(w, 176 + hash('fe', r, k) * 1.2, 183 + hash('ff', r, k) * 2, -.6 + r * 2.5, 1.85 + r * 2.5, BACK - 4 + k * 3.8, BACK - .25 + k * 3.8, shade(BRICK, (hash('fg', r, k) - .5) * .2), { roll: (hash('fh', r, k) - .5) * 8 }); c.put(w.emit({ solid: true })); }
    // ---- down into the undercroft, and through the hole it left ----
    deck(158.6, 165.5, -4, { h: 7.2, color: BRICK }); deck(165.5, 169, -7.5, { h: 4, color: shade(BRICK, .06) }); deck(158, 228, -11, { u0: -21, h: 2, color: mix(CREAM, BRICK, .35), nm: 'Undercroft' }); mass(158, 228, -13, { u0: -20 });
    { const hole = [-7, -5.9], keep = new Body('Undercroft wall', { color: DARK }), plug = new Body('Undercroft wall: plug', { color: BRICK }), h = 1.6; for (let r = 0; r < 7; r++) for (let k = 0; k < 15; k++) { const y0 = -11 + r * h, u0 = -21 + k * 1.56, u = u0 + .78, y = y0 + h / 2, inside = Math.hypot(u + 3.4, y + 5.9) < 5.7 || y < -8 && Math.abs(u) < 1.7; bx(inside ? plug : keep, 185, 187.4 - (hash('uw', r, k) < .3 ? .3 : 0), y0, y0 + h - .03, u0, u0 + 1.53, shade(inside ? BRICK : DARK, (hash('uv', r, k) - .5) * .18)); }
      c.put(keep.emit({ solid: true }), plug.emit({ solid: true, cue: { by: 'boulder', burst: 13, quake: .7, dust: 6 } })); }
    c.put({ t: 'checkpoint', p: at(191.5, 0, -11), yaw: -90, nm: 'Undercroft checkpoint' }); walk({ x: 188.9, kind: 'spin' });
    // The stamps: one shaft lifts three hammers, a third of a turn apart.
    const cycle = 3.2, H = [200, 208.6, 217.2]; for (const [i, x] of H.entries()) { c.put({ t: 'crusher', p: at(x, 0, -11), s: [3.3, 3.2, 3.6], tex: 'solid', color: PAL.warn, cycle, phase: n2((cycle * 4 - (x - H[0]) / 9) % cycle), nm: `Stamp ${i + 1}` });
      const g = new Body('Stamp frame', { color: IRON }); for (const e of [-1, 1]) bx(g, x + e * 2.3 - .3, x + e * 2.3 + .3, -11, -.4, -3.4, -2.6, shade(IRON, e * .05)); bx(g, x - 3, x + 3, -.9, -.1, -3.6, -2.4, shade(IRON, .1)); c.put(g.emit({})); }
    { const shaft = new Body('Cam shaft', { color: WOOD }), o = at(208.6, -5.6, -3.6); bx(shaft, 194, 223, -4.05, -3.15, -6.05, -5.15, WOOD); for (const [i, x] of H.entries()) for (const k of [0, 1, 2]) { const a = i * 118 + k * 0, b2 = new Body('cam'); bx(b2, x - .8, x + .8, -3.6, -1.1 - k * .3, -5.6 - 1.1 + k * .3, -5.6 + 1.1 - k * .3, shade(IRON, .12)); b2.turn(a, [1, 0, 0], o); shaft.parts.push(...b2.parts); } c.put(shaft.emit({ solid: false, origin: o, turning: { axis: [1, 0, 0], speed: 112.5 } })); }
    crates(c, M + 224.2, 0, [[0, 0], [0, 0, 1]], { y: Y - 11 }); for (const x of [204.3, 212.9, 221.4]) c.put({ t: 'wumpa', p: at(x, 0, -10), nm: 'Between the stamps' });
    walk({ x: H[0] - 3, kind: 'wait', what: 'stamps clear', until: l => { const k = l.crushers.find(q => Math.abs(q.x - (X0 + H[0])) < 1); const f = ((l.time + k.phase) % cycle) / cycle; return f > .985 || f < .06; } }, { x: 222.2, kind: 'spin' });

    // ---- the great wheel carries him up ----
    const hub = at(WHEEL.x, -4.4, WHEEL.y), deg = WHEEL.speed * 180 / Math.PI, W = new Body('Great wheel', { color: WOOD }), polar = (b, a, r0, r1, wide, u0, u1, color) => { const x = WHEEL.x + Math.cos(a) * (r0 + r1) / 2, y = WHEEL.y + Math.sin(a) * (r0 + r1) / 2; lbox(b, c, M + x, [(u0 + u1) / 2, Y + y, 0], [u1 - u0, r1 - r0, wide], color, { tilt: a * 180 / Math.PI - 90 }); };
    const wheelBody = (b, r, { n = 16, u0 = -6.8, u1 = -2.6, arms = 0, tone = 0 } = {}) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; for (const [p, q] of [[u0, u0 + .8], [u1 - .8, u1]]) { polar(b, a, r - 1.1, r + .15, 2 * Math.PI * r / n * .985, p, q, shade(WOOD, tone + (i % 2 ? .06 : -.03))); } polar(b, a + Math.PI / n, r - 2.2, r + .5, .34, u0 + .8, u1 - .8, shade(WOOD, tone - .22)); if (i % 2 === 0) for (const p of [u0 + .1, u1 - .7]) polar(b, a, .8, r - 1, .72, p, p + .6, shade(WOOD, tone - .1)); }
      for (let i = 0; i < arms; i++) { const a = i / arms * 2 * Math.PI; polar(b, a, r - .5, r + .5, 1, u1, -.9, IRON); } };
    wheelBody(W, WHEEL.r, { arms: WHEEL.n }); bx(W, WHEEL.x - 1.5, WHEEL.x + 1.5, WHEEL.y - 1.5, WHEEL.y + 1.5, -8.6, -1.9, IRON); c.put(W.emit({ solid: false, origin: hub, turning: { axis: RUN, speed: n2(-deg) } }));
    for (let i = 0; i < WHEEL.n; i++) c.put({ t: 'mover', p: at(WHEEL.x, .1, WHEEL.y), s: [4.2, .6, 2.6], axis: 'z', amp: 0, orbit: [WHEEL.r, WHEEL.r], speed: -WHEEL.speed, phase: n2(i / WHEEL.n * 2 * Math.PI), tex: 'solid', color: PAL.safe, nm: 'Wheel bucket' });
    { const a = new Body('Wheel bearings', { color: IRON }); for (const u of [-9, -7.4]) for (const e of [-1, 1]) lbox(a, c, M + WHEEL.x + e * 3.6, [u, Y + (WHEEL.y + LOW) / 2, 0], [.9, WHEEL.y - LOW, 1.2], shade(IRON, u < -8 ? -.2 : 0), { tilt: e * 17 }); c.put(a.emit({})); }
    c.fruit([170, 150, 130, 110, 90, 70, 55].map(a => at(WHEEL.x + Math.cos(rad(a)) * WHEEL.r, 0, WHEEL.y + Math.sin(rad(a)) * WHEEL.r + 1.4)));
    walk({ x: 226.6, kind: 'board', what: 'a bucket at the bank', deck: (l, p) => l.movers.find(m => { const x = m.mesh.position.x - X0, y = m.mesh.position.y + .3 - Y; return x < WHEEL.x && x - 2.1 < 229.3 && y > -12.4 && y < -11.4; }) }, { x: 231, kind: 'ride', until: (l, p) => p.pos.x - X0 > WHEEL.x + 5.6 });
    // The crystal: stay on the bucket to the top, up and back to the hanging stone, then across above the wheel.
    { const hang = new Body('Chains', { color: IRON }), stone = (x0, x1, y, h, nm) => { deck(x0, x1, y, { h, u0: -1.9, u1: 1.6, color: mix(CREAM, PAL.water, .22), nm }); for (const x of [x0 + .3, x1 - .3]) bx(hang, x - .13, x + .13, y - .1, 26, -1.75, -1.49, IRON); };
      stone(231.2, 235.6, 5.2, .9, 'Hanging stone'); stone(240.3, 244.8, 6.9, .9, 'Crystal stone'); c.put(hang.emit({ castShadow: false }));
      c.put({ t: 'crystal', p: at(WHEEL.x, 0, 7), nm: 'Crystal over the great wheel' }); c.fruit([[238.6, 4.2], [236.4, 6.4], [237.9, 8.6], [247.2, 9.4], [250, 7.8], [252.4, 4.4]].map(([x, y]) => at(x, 0, y))); }
    // the head race pours down behind it
    { const f = new Body('Head race', { color: PAL.foam }); for (let k = 0; k < 4; k++) bx(f, 249.2 + k * 1.7, 250.8 + k * 1.7, LOW, 16 + (k % 2) * .4, -9.6 + (k % 2) * .3, -9, k % 2 ? PAL.foam : shade(PAL.water, .35)); c.put(f.emit({ castShadow: false })); const ch = new Body('Head race trough', { color: BRICK }); bx(ch, 247.6, 257.6, 14.5, 16, -30, -8.6, shade(BRICK, .05)); c.put(ch.emit({})); }

    // ---- the gallery: the second wheel breaks loose and runs beside him while the floor goes ----
    deck(253, 258.5, -1.7, { h: .6 }); mass(256.6, 258.5, -2.3); c.put({ t: 'checkpoint', p: at(257.3, 0, -1.7), yaw: -90, nm: 'Wheel top checkpoint' }); walk({ x: 254.4, kind: 'spin', frames: 30 });
    const plank = (x, y, i) => { c.put({ t: 'crumble', p: at(x + 2, -.6, y), s: [3.96, .5, 3.4], shake: .7, speed: 30, tex: 'solid', color: i % 2 ? WOOD : shade(WOOD, .1), nm: 'Gallery plank' }); const b = new Body('Gallery post', { color: shade(WOOD, -.25) }), lean = (hash('gp', x) - .5) * 60; bx(b, x + 1.7, x + 2.3, LOW, y - .5, -2, -1.4, shade(WOOD, -.25)); bx(b, x + .1, x + 3.9, y - 1, y - .5, -2, -1.4, shade(WOOD, -.15)); c.put(b.emit({ cue: { by: 'runner', zone: cueAt(x + 5.6), delay: .15, seconds: 1.3, gone: true, dust: 0, to: { move: [2, -30, 0], turn: n2(lean), axis: RUN, pivot: at(x + 2, -1.7, -20) } } })); };
    [[258.7, -1.7], [262.8, -1.7], [269.6, -.9], [273.7, -.9], [286.2, .4], [290.3, .4], [297.9, 1.2], [302, 1.2], [310.2, 0], [314.3, 0]].forEach(([x, y], i) => plank(x, y, i));
    deck(281, 286, .4, { h: 1.2 }); mass(281.4, 285.6, -.8); crates(c, M + 283, 0, [[0, 0], [1, 0]], { y: Y + .4 }); deck(321.7, 333.5, -1, { h: 1.4 }); mass(322, 335, -2.4);
    walk({ x: 265.6, kind: 'jump', hold: 8 }, { x: 276.6, kind: 'jump', hold: 8 }, { x: 280.9, kind: 'spin' }, { x: 293.2, kind: 'jump', hold: 8 }, { x: 305, kind: 'jump', hold: 8 }, { x: 317.6, kind: 'jump', hold: 8 });
    arc(266, 270.4, -1.7, -.9, 1.5); arc(277, 281.8, -.9, .4, 1.5); arc(293.6, 298.6, .4, 1.2, 1.4); arc(305.4, 311, 1.2, 0, 1.6); arc(318, 322.6, 0, -1, 1.4);
    const w2 = { x: 262, y: 7.4, r: 9.5, u: -12 }, loose = new Body('Loose wheel', { color: WOOD }), hub2 = at(w2.x, w2.u, w2.y), keep = { x: WHEEL.x, y: WHEEL.y }; WHEEL.x = w2.x; WHEEL.y = w2.y; wheelBody(loose, w2.r, { u0: w2.u - 1.8, u1: w2.u + 1.8, tone: .06 }); WHEEL.x = keep.x; WHEEL.y = keep.y; bx(loose, w2.x - 1.2, w2.x + 1.2, w2.y - 1.2, w2.y + 1.2, w2.u - 3.4, w2.u + 3.4, IRON);
    const far = 59.6, roll = 5.2, snap = cueAt(264.5); c.put(loose.emit({ solid: false, origin: hub2, cue: { by: 'runner', zone: snap, delay: .7, shake: .7, seconds: roll, ease: 'fall', quake: .55, dust: 6, to: { move: [far, -6, 0], turn: n2(-far / w2.r * 180 / Math.PI), axis: RUN, pivot: hub2 } } }));
    { const a = new Body('Loose wheel track', { color: BRICK }), n = 10; for (let k = 0; k < n; k++) { const x = w2.x - 4 + k * (far + 16) / n, y = w2.y - w2.r - 6 * (k + .5) / n; bx(a, x, x + (far + 16) / n - .05, LOW, y - .1, w2.u - 3, w2.u + 3, shade(mix(BRICK, DARK, .5), (hash('lt', k) - .5) * .12)); } for (const e of [-1, 1]) lbox(a, c, M + w2.x + e * 3, [w2.u - 3.6, Y + w2.y - 5, 0], [.8, 12, 1], IRON, { tilt: e * 16 }); c.put(a.emit({})); }
    // ---- out through the end wall ----
    const END = 332; { const b = new Body('Mill end wall', { color: BRICK }), rows = 9, bh = 2.4; for (let r = 0; r < rows; r++) for (let k = 0; k < 9; k++) { const u0 = -17 + k * 3, u = u0 + 1.5, y0 = -1 + r * bh; if (Math.abs(u) < 3.2 && r < 3) continue; if (u > 7 || u > 4 && r > 5 || u > 1 && r > 7) continue; bx(b, END + .3 * hash('ew', r, k), END + 3, y0, y0 + bh - .04, u0, u0 + 2.96, shade(r === 3 && Math.abs(u) < 4 ? CREAM : BRICK, (hash('ex', r, k) - .5) * .16)); }
      c.put(b.emit({ solid: true, cue: { by: 'boulder', burst: 18, quake: 1, dust: 9 } }));
      const g = new Body('Mill doors', { color: WOOD }); for (let k = 0; k < 6; k++) bx(g, END + 1, END + 1.5, -1, 5.9, -3 + k, -3 + k + .96, shade(WOOD, (hash('md', k) - .5) * .2)); for (const y of [.6, 4.2]) bx(g, END + .75, END + 1, y, y + .5, -3, 3, IRON); c.put(g.emit({ solid: true, cue: { by: 'runner', zone: snap, delay: n2(.7 + roll - .12), burst: 13, quake: .9, dust: 6 } })); }
    c.ground('Mill terrace', M + 335, M + LEN, { edge: s => { const g = lerp(4.4, 9.5, smooth((s - M - 335) / 12)); return [-g, g]; }, color: PAL.cream, depth: 24, cols: 3 }); c.ground('Mill threshold', M + 333.4, M + 335, { edge: () => [-4.4, 4.4], color: PAL.cream, depth: 20 });
    // The yard is walled: the picture turns a quarter circle here, and nobody turns his thumb as fast.
    for (const e of [-1, 1]) c.wall('Yard wall', M + 336, M + LEN + 23, { u: s => e * (s < M + LEN ? lerp(4.3, 9.2, smooth((s - M - 335) / 12)) : lerp(9.2, 8.2, smooth((s - M - LEN) / 16))), side: e, thick: .9, h: s => 1.35 * smooth((M + LEN + 23.5 - s) / 5), color: PAL.brick, ds: 3 });
    c.put({ t: 'checkpoint', p: c.p(M + 343, 0), yaw: -90, nm: 'Mill terrace checkpoint' }); ctx.act(M + 335.5, 'spin', { frames: 64 }); crates(c, M + 341, -5, [[0, 0], [1, 0], [2, 0], [0, 0, 1]]);

    // ---- the valley behind the wall: he is standing on the bucket, with nothing to do but look, when the wall goes over ----
    { const v = new Body('Valley', { color: '#b7ab93' }), far = (x, u, y0, y1, r, color, k) => { v.drum(at(x, u, y0), r * 1.2, r, (y1 - y0) * .62, 7, shade(color, (hash('va', k) - .5) * .08), { turn: hash('vb', k) }); v.drum(at(x + r * .1, u, y0 + (y1 - y0) * .62), r * .93, r * .8, (y1 - y0) * .38, 7, shade(color, .05 + (hash('vc', k) - .5) * .08), { turn: hash('vd', k) }); };
      for (let k = 0; k < 7; k++) far(-60 + k * 78 + 20 * hash('ve', k), -470 - 60 * hash('vf', k), -90, 34 + 58 * hash('vg', k), 48 + 20 * hash('vh', k), '#c9cfcb', `f${k}`);
      for (const [x, u, h, r] of [[96, -300, 70, 40], [170, -340, 30, 30], [392, -330, 84, 44], [456, -290, 44, 34], [10, -280, 26, 36]]) far(x, u, -90, h, r, '#bdb8a4', `m${x}`);
      for (const [x, u, h, r] of [[138, -175, 6, 22], [388, -165, 16, 20], [420, -190, -8, 26]]) { far(x, u, -90, h, r, '#ab9f86', `n${x}`); v.blob(at(x, u, h), [r * .8, 3.4, r * .8], PAL.moss, `vm${x}`, .12, true); }
      c.put(v.emit({ castShadow: false }));
      const pour = new Body('Valley falls', { color: PAL.foam }); for (const [x, u, h, w] of [[352, -322, 58, 13], [211, -345, 20, 9]]) for (let k = 0; k < 4; k++) pour.box(at(x + (k - 1.5) * w / 4, u + (k % 2), (h - 62) / 2), [w / 4 - .1, h + 62, 3], 0, k % 2 ? PAL.foam : shade(PAL.water, .45)); c.put(pour.emit({ castShadow: false }));
      // Three of them wade in the river with a stone over their heads. One has nothing left to hold.
      for (const [i, [x, u, h, stone, yaw]] of [[203, -208, 78, true, 22], [284, -186, 86, false, 5], [361, -216, 78, true, -18]].entries()) { const g = new Body(`Stone bearer ${i + 1}`, { color: '#b9ab90' }), p = at(x, u, -36); colossus(g, p, h, { stone, yaw, seed: `g${i}`, color: i === 1 ? '#ab9a78' : '#a1947b' }); c.put(g.emit({ castShadow: false })); } }
    const FALL = [8, 9, 10, 11], rising = [...at(236, 0, .5), 12, 15, 12];
    // ---- the hall behind it all ----
    const HALL = '#c79c80', back = new Body('Mill back wall', { color: HALL }), BU = -33, bay = 25; for (let i = -1; i < 13; i++) { const x = 6 + i * bay, tone = (hash('bw', i) - .5) * .08, falls = FALL.includes(i), top = falls ? new Body(`Mill back wall, bay ${i}`, { color: HALL }) : back; bx(back, x, x + bay - .1, LOW, 2, BU - 3, BU, shade(mix(HALL, '#8fa39b', .7), tone - .06)); bx(top, x - 5.4, x + 5.4, 2, i === 12 ? 19.6 : 24, BU - 3, BU + .6, shade(HALL, tone)); if (i < 12) bx(top, x, x + bay - .1, 24, 33, BU - 3, BU, shade(HALL, tone - .12)); for (let k = 0; k <= (i === 12 ? 1 : 6); k++) { const a = Math.PI * k / 6, r = 7.1; lbox(top, c, M + x + bay / 2 - Math.cos(a) * r, [BU + .5, Y + 16 + Math.sin(a) * r, 0], [2, 3.2, 3.1], shade(BRICK, k % 2 ? .08 : -.05), { tilt: 90 - k * 30 }); } bx(back, x + 4.8, x + bay - 4.8, .6, 2.4, BU, BU + 2, shade(CREAM, -.12)); if (falls) { bx(top, x + 12, x + 13, 24, 33, BU - 3, BU - .1, shade(HALL, tone - .16)); c.put(top.emit({ cue: { by: 'runner', zone: rising, delay: n2(.1 + .32 * FALL.indexOf(i)), shake: .5, seconds: 2.5, ease: 'fall', quake: .55, dust: 9, to: { move: [0, -11, -5], turn: -101, axis: [1, 0, 0], pivot: at(x + bay / 2, BU - 3, 2) } } })); } } c.put(back.emit({}));
    const race = new Body('Mill race', { color: PAL.deep }); for (const [x0, x1, u0, u1] of [[-45, 336, -36, 51], [-45, 317, 51, 402], [336, 356.5, -9, 51], [-45, 352, -430, -36.2], [352, 468, -430, -114]]) race.box(at((x0 + x1) / 2, (u0 + u1) / 2, LOW + 3), [x1 - x0, 1, u1 - u0]); { const falls = new Body('Mill race spills', { color: PAL.foam }), sea = LOW + 3.5, d = Y - c.y(M + 710) + 42; cascade(falls, c, M + 356.5, 8, 18.5, Y + sea, Y - d, { seed: 'spill right' }); cascade(falls, c, M + 336, -18.5, -8, Y + sea, Y - d, { seed: 'spill left' }); cascade(falls, c, M + 352, -112, -40, Y + sea, Y - d, { step: 5, seed: 'spill far left' }); c.put(falls.emit({ castShadow: false })); } c.put(race.emit({ castShadow: false })); { const p = at(LEN / 2 - 4, 6, LOW + 5); c.put({ t: 'pit', p, s: [LEN - 14, 1, 70], invisible: true, nm: 'Mill race' }); }
    c.put(pier.emit({}));

    shelters.push({ entry: M, exit: M + LEN }); releases[3] = { from: M + 303, at: M + LEN + 7, drop: 0, rolling: true, quake: 1 };
    const S = (x, o) => shots.push({ s: M + x, ...o });
    S(-12, { distance: 19, height: 4.8, fov: 54, lead: 0, lift: 2.6 }); S(1, { distance: 13, height: 3.6, fov: 52, orbit: -20, lead: 1, lift: 2 }); S(9, { distance: 25, height: 5, fov: 44, orbit: -74, lead: -1, lift: 3.2 }); S(17, { distance: 40, height: 7.5, fov: 33, orbit: -91, lead: -2, lift: 4.6 }); S(34, { distance: 45, height: 8.5, fov: 30, orbit: -90, lead: 6, lift: 4.8 }); S(98, { distance: 46, height: 8.5, fov: 30, orbit: -90, lead: 8, lift: 4.6 });
    S(114, { distance: 47, height: 8, fov: 31, orbit: -90, lead: 4, lift: 4.6 }); S(131, { distance: 52, height: 8.5, fov: 33, orbit: -90, lead: 6, lift: 5.4 }); S(151, { distance: 53, height: 10, fov: 33, orbit: -90, lead: 9, lift: 1.4 }); S(164, { distance: 40, height: 8, fov: 32, orbit: -90, lead: 6, lift: 3 }); S(178, { distance: 34, height: 6.5, fov: 32, orbit: -90, lead: 5, lift: 3.2 });
    S(219, { distance: 38, height: 7.5, fov: 32, orbit: -90, lead: 7, lift: 4.6 }); S(234, { distance: 54, height: 7.5, fov: 33, orbit: -90, lead: 6, lift: 1.5 }); S(252, { distance: 50, height: 7.5, fov: 32, orbit: -90, lead: 7, lift: 3 }); S(268, { distance: 37, height: 5, fov: 35, orbit: -84, lead: 4, lift: 3.6 }); S(318, { distance: 35, height: 5, fov: 35, orbit: -80, lead: 6, lift: 3.4 });
    S(334, { distance: 30, height: 6, fov: 42, orbit: -52, lead: 2, lift: 3 }); S(345, { distance: 25, height: 6.5, fov: 52, orbit: -8, lead: 0, lift: 3.4 }); S(362, { distance: 34, height: 9, fov: 58, orbit: 0, lead: -2, lift: 6 });
  },
};
