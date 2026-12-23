// 08 Moon Meadow: pits in the phases of the moon. Go round the first, choose your side of the second, ride the drifting logs across the third.
import { rect, ngon, arc, cut, COL } from '../kit.mjs';
import { dress, tree } from '../scenery.mjs';
import { hidden, centre, slim } from './s07.mjs';
import { ROUTE } from '../route.mjs';

const H0 = 6.3, H1 = 7.8, H2 = 9.3, STEP = 5, LEVEL = 56, ROCK = 13.9; // heights: shelf, foot and top of the meadow; where the rock step stands and where the meadow becomes level; top of the pedestal
const C = 79, RO = 20.3, RI = 9.3, OR = 14.8, TURN = 35; // the full moon: centre, shore, island, orbit of the log slices, seconds a turn. The water on either side of the slices is 3.5 m wide: 11 m from shore to island are too far for a double jump with a run-up
const STONE = [69.6, -4.25]; // in the water: a step up to the island
/** The easy way out of the water, on foot and on the board: a ramp along the wall of the far shore, clear of the slices. It climbs from 40 to 19 degrees left of the way out. */
const DEG = 180 / Math.PI, RAMP = [...arc(C, 0, 17.4, -40, -12, 5), ...arc(C, 0, RO + .2, -12, -40, 5)], climb = (f, r) => H2 - 2.25 * clamp((-19 - Math.atan2(r, f - C) * DEG) / 21);
const CR = 2.7, HALF = 37; // the crescent lies this far right of the middle, so that its right horn runs into the bank and leaves no dead end beside it; near lip of the half moon
const clamp = t => Math.min(1, Math.max(0, t)), soft = t => clamp(t) ** 2 * (3 - 2 * clamp(t)), lawn = s => H1 + (H2 - H1) * clamp((s - STEP) / (LEVEL - STEP));
/** Half width of the ground: shelf 6, meadow 7.5, drawn in to 6 at the half moon, round the full moon, 6 all the way out. */
const half = s => { const pinch = Math.abs(s - 39.5) < 8 ? .75 * (1 + Math.cos(Math.PI * (s - 39.5) / 8)) : 0, moon = Math.abs(s - C) < RO ? Math.sqrt(RO * RO - (s - C) ** 2) : 0; return Math.max(s < 60 ? 6 + 1.5 * soft((s - 5.4) / 6) - pinch : s < C ? 7.5 : 6, moon); };
const BENDS = [31.5, 33.5, 35.5, 37.5, 39.5, 41.5, 43.5, 45.5, 47.5], ROUND = Array.from({ length: 17 }, (_, i) => C - RO * Math.cos((21.7 + 141.1 * i / 16) * Math.PI / 180)), OUT = [98.5, 102, 104, 105.5, 107, 108.5, 110]; // where the edges bend: at the half moon, round the full moon, on the way out
/** Both edges of the ground at the given s, as an outline. */
const strip = list => [...list.map(s => [s, -half(s)]), ...list.map(s => [s, half(s)]).reverse()];
const CRESCENT = cut(ngon(20.1, CR, 5.6, 28), [ngon(17, CR, 4.5, 24)])[0].outline;
const HALFMOON = [[HALF, -7], [HALF, 7], ...arc(31.4, 0, 10, 44.4, -44.4, 10)];

export default S => {
  // The ride ends on the shelf: a rock step from bank to bank, and above it the meadow, tilted up away from him
  S.floor('Shelf', rect(0, 5.4, -6, 6), { h: H0, pal: 'path', edgeGrinding: false });
  S.floor('Rock step', [[5, -6], [5.3, -3.6], [5, -1.4], [5.3, 1], [4.95, 3.8], [5.2, 6], [6.4, half(6.4)], [6.4, -half(6.4)]], { h: s => lawn(s), bottom: H0 - 1, pal: 'rock' });
  // First moon, a thin crescent: over its belly, across its shoulder, or past it on the left. Second, a half moon from bank to bank: short at the sides, long in the middle
  S.ground('Meadow', strip([6.4, 8, 9.5, 11.4, ...BENDS, LEVEL]), [{ at: CRESCENT, nm: 'Crescent' }, { at: HALFMOON, nm: 'Half moon' }], { h: s => lawn(s), pal: 'grass' });
  S.crates([[31, CR - .62, lawn(31)], [31, CR + .62, lawn(31)]]); S.fruitArc([21.2, CR, lawn(21)], [26.4, CR, lawn(26)], 2, 5); S.fruitArc([HALF - .3, 0, lawn(HALF)], [41.9, 0, lawn(42)], 2, 5);
  S.fruit([[13.5, -3.6], [17.5, -5], [21.5, -5.4], [25.5, -4.6]].map(([s, r]) => [s, r, lawn(s)]), 'way round');
  S.enemy('grunt', 50, 0, lawn(50), { range: 4.2, speed: 2 });
  // Third, the full moon: a round pool with an island; five log slices drift round it and carry him
  const pool = ngon(C, 0, RO, 48), bed = ngon(C, 0, RO + .6, 48); S.ground('Shore', [rect(LEVEL, 64, -7.5, 7.5), S.on([[94, -6], ...strip(OUT.concat(112)), [94, 6]])], [{ at: pool, kind: 'none' }], { h: H2, pal: 'grass', add: [ngon(C, 0, RI, 36)] });
  S.sheet('Full moon bed', bed, H2 - 2.2, '#9ab9a8', { solid: true, vert: false, edgeGrinding: false }); S.sheet('Full moon water', bed, H2 - 1.85, COL.creek);
  for (let i = 0; i < 5; i++) S.raft('Log slice ' + (i + 1), C, 0, H2 - .5, 2, { orbit: OR, period: TURN, phase: i / 5, n: 14, depth: 1.45, pal: 'wood' });
  const orbit = a => [C - OR * Math.cos(a * Math.PI / 180), -OR * Math.sin(a * Math.PI / 180), H2 - .5]; S.fruit([30, 50, 70, 90, 110, 130, 150].map(orbit), 'round trip'); // for those who stay on their slice for half a turn
  S.stone('Stepping stone', ...STONE, H2 - 1.1, .85, { n: 7, depth: 1.6 }); S.floor('Way out of the water', RAMP, { h: climb, bottom: H2 - 2.6, pal: 'grass', edgeGrinding: false });
  // On the island a Mossback, beside the way and not on it: stomped, it lies on its back and is a trampoline; the fruit draws the flight from it onto the rock. Three crates for whoever looks round
  S.enemy('turtle', 74, -4.6, H2, { range: 1.4, speed: 1.2 }); S.stone('Pedestal', 80.5, -5, ROCK, 1.9, { n: 7, depth: ROCK - H2 + .5, pal: 'rock' });
  S.crates([[81, -5.77, ROCK], [81.35, -4.67, ROCK], [81, -5.77, ROCK + 1.152, 'life'], [81.35, -4.67, ROCK + 1.152], [82.55, 6.3, H2], [81.45, 6.85, H2], [80.35, 7.4, H2]]);
  S.fruit([[75.2, -4.7, 12.2], [76.2, -4.75, 14], [77.3, -4.8, 15.2], [78.5, -4.9, 15.6], [79.5, -5, 15.2]], 'trampoline'); S.fruitLine([100.6, 0, H2], [103, 0, H2], 2); S.checkpoint(...S.at(105, 0, H2));
  // Banks, hidden edges, camera
  const edges = [6.4, 8, 9.5, 11.4, 21, ...BENDS, LEVEL, 58.8, ...ROUND, ...OUT], L = centre(S, [-.1, 3.4, 4.6, 5.4, ...edges, 112.1], s => s < LEVEL ? H0 + (Math.max(lawn(s), H1) - H0) * clamp((s - 3.4) / 2) : H2);
  dress(S, L, { half: s => [half(s - .1), half(s - .1)], guard: false, trees: false });
  for (const k of [-1, 1]) hidden(S, k < 0 ? 'left edge' : 'right edge', [0, 3, 5.4, ...edges, 112].map(s => [s, k * (half(s) + (s ? 0 : .06))]), 0, 34);
  for (const [s, r, H] of [[7, -21, 18], [27, -19, 16], [45, -22, 19], [101, -21, 17], [16, 20, 17], [37, 21, 19], [55, 24, 16], [99, 22, 18]]) tree(S.k, S.nm('tree'), ...S.F.at(...S.at(s, r)), lawn(s) + 2.6, { H, R: .8, clear: 7, masses: 2, sides: 6, W: 6 });
  S.view('meadow from above', [20, 0, 9], [70, 60, 40], { dist: 18, pitch: 26, feather: 8 }); // from the checkpoint to the half moon he looks down on the moons
  S.view('over the rock', [86, -5, 9.5], [15, 14, 10], { dist: 15, pitch: 62, feather: 4 }); // whoever walks behind the pedestal is seen from high above it
  S.lane([...S.path([[0, 0, H0], [LEVEL, 0, H2], [98, 0, H2]], 14), ...S.path([[103, 0, H2], [112, 0, H2]], 4)]);
  slim(S, /Meadow|Rock step/);
};

export const start = [0, 0, H0];
const FRAME = ROUTE.find(q => q.id === 's08').frame;
/** The log slice i, t seconds from now: they drift from right to left at the near shore, from left to right at the far one. */
const slice = (B, i, t = 0) => { const [f, r] = B.raft('Log slice ' + i), a = Math.atan2(r, f - C) + 2 * Math.PI / TURN * t; return [C + OR * Math.cos(a), OR * Math.sin(a)]; };
const shore = (f, r) => Math.hypot(f - C, r) > RO, isle = (f, r) => Math.hypot(f - C, r) < RI, onSlice = (B, i) => (f, r) => Math.hypot(f - B.raft('Log slice ' + i)[0], r - B.raft('Log slice ' + i)[1]) < 1.95;
/** Waits for a slice that is just drifting in front of (f, 0), hops onto it and says which. side -1: near shore, 1: far shore. */
const board1 = (B, side, edge) => { const f = C + side * OR; for (let k = 0; k < 900; k++) { const i = [1, 2, 3, 4, 5].find(i => { const [a, r] = slice(B, i); return Math.abs(a - f) < 1.2 && r * side < -.2 && r * side > -2.4; }); if (i) { B.waited = k; B.hop(() => slice(B, i, .3), edge, { floor: H2 - 1.6 }); return i; } B.step({}); } B.fail('none came'); };
/** If he comes in on the board, he rolls against the rock step, stands, steps off; then up the step. */
const upStep = B => { const { p } = B.ctx; if (p.freeSkate) { for (let i = 0; i < 60; i++) B.step(B.dir(1, 0)); B.wait(40); for (let i = 0; i < 120 && p.freeSkate; i++) B.step({ grabHeld: true }); if (p.freeSkate) B.fail('still on the board'); } B.to(3.2, 0); B.tap(4.7, 6.6, 0, lawn(6.6)); };
const belly = (B, o) => { B.to(14, CR); B.tap(21.5, 26.8, CR, lawn(26.8), o); }, halfmoon = (B, r, o) => { B.to(33.5, r); B.tap(HALF, r ? 42 : 42.6, r, lawn(42), o); };
const ring = B => { B.to(C - RO - 1.2, 0, { stop: true }); const i = board1(B, -1, shore); B.hop(() => [C - RI + 1.6, 1.2], onSlice(B, i), { floor: H2 - 1.6 }); };
const leave = B => { B.to(C + RI - 1.2, 0, { stop: true }); const j = board1(B, 1, isle); B.hop(() => [C + RO + 2, 0], onSlice(B, j), { floor: H2 - 1.6 }); };
export const run = B => { upStep(B); belly(B); B.to(30, -.6); halfmoon(B, -3.8); B.through(56, 0); ring(B); B.to(74, 4.6).to(80, 4); leave(B); B.to(102, 1.6).to(...B.at(105, 1.7)); B.along(B.path([[105, 1.7], [111, 0]]).map(q => [q[0], q[1], 0]), { end: 5 }); };
/** Runs at the Mossback and stomps it: it turns over and is a trampoline from then on. After `times` bounces he steers onto the pedestal. */
const bounce = (B, held, times = 1) => { B.place(C - RI + .8, 1.5, H2); const { l, p } = B.ctx, F = FRAME, e = l.enemies.filter(e => e.alive).map(e => [Math.hypot(e.group.position.x - p.pos.x, e.group.position.z - p.pos.z), e]).sort((a, b) => a[0] - b[0])[0][1], at = () => [(e.group.position.x - F.x) * F.sin - (e.group.position.z - F.z) * F.cos, (e.group.position.x - F.x) * F.cos + (e.group.position.z - F.z) * F.sin];
  const go = (f, r, o = {}) => { const d = Math.hypot(f - B.f, r - B.r); B.step({ ...B.dir(f - B.f, r - B.r, Math.min(1, d)), ...o }); return d; }; for (let i = 0; i < 400 && Math.hypot(at()[0] - B.f, at()[1] - B.r) > 3.4; i++) go(...at()); for (let i = 0; i < 2; i++) go(...at(), { jumpHeld: true });
  let hits = 0, top = 0, i = 0; for (; i < 400; i++) { const v = p.vVel; go(...(hits < times ? at() : [80.1, -4.4]), { jumpHeld: held && (hits >= times || v < 0 && B.h < H2 + 2.6) }); if (v < 0 && p.vVel > 5) hits++; if (hits === times) top = Math.max(top, B.h); if (hits && p.grounded) break; }
  if (hits < times) B.fail(`${hits} bounces`); if (B.h < ROCK - .2) B.fail('not on the pedestal'); return `apex ${top.toFixed(1)}, stands at h${B.h.toFixed(2)}, grabs ${B.grabs ?? 0}`; };
const place = (B, s, r = 0) => B.place(s, r, s < STEP ? H0 : lawn(s));
export const plays = {
  'main line': B => { B.place(...start); run(B); return B.where(); },
  'crescent, over the belly': B => { place(B, 9); belly(B); return `grabs ${B.grabs ?? 0}`; },
  'crescent, across its left shoulder': B => { place(B, 11); B.to(15.8, 0); B.in(FRAME.next(17, CR, -45), 'on the tongue'); B.tap(4.5, 8, 0, lawn(21)); return `grabs ${B.grabs ?? 0}`; },
  'crescent, round it on the left': B => { place(B, 9); B.to(14, -5.4).to(26, -5.4).to(30, 0); return `lowest path h${B.h.toFixed(2)}`; },
  '!crescent, straight on without a jump': B => { place(B, 9); B.to(14, CR).to(27, CR); },
  ...Object.fromEntries([-5, -4, 0, 4, 5].map(r => [`half moon at r ${r}`, B => { place(B, 31, r * .8); halfmoon(B, r); return `grabs ${B.grabs ?? 0}`; }])),
  '!half moon without a jump': B => { place(B, 33); B.to(43, 0); },
  'pool, to the island': B => { place(B, 57); ring(B); return `waited ${(B.waited / 60).toFixed(1)} s, grabs ${B.grabs ?? 0}`; }, 'pool, from the island': B => { B.place(84, 3, H2); leave(B); return `waited ${(B.waited / 60).toFixed(1)} s, grabs ${B.grabs ?? 0}`; },
  'pool, half a turn on one slice': B => { place(B, 57); B.to(C - RO - 1.2, 0, { stop: true }); const i = board1(B, -1, shore); let k = 0; while (k++ < 1300) { const [f, r] = slice(B, i, .2); B.step(B.dir(f - B.f, r - B.r, Math.min(1, Math.hypot(f - B.f, r - B.r) / 2))); if (B.h < H2 - 1.2) B.fail('off the slice'); if (f > C + 13 && r > -3.5) break; } B.hop(() => [C + RO + 2, B.r], onSlice(B, i), { floor: H2 - 1.6 }); if (B.f < C + RO - .5) B.fail('not on the far shore'); return `${(k / 60).toFixed(1)} s on the slice`; },
  'out of the pool, all round the island and at both shores': B => { const spots = [...Array.from({ length: 18 }, (_, i) => [C, 0, 20 * i, RI + 1.2, RI - .8]), ...[-4, 0, 5].flatMap(r => [[C, 0, 180 - Math.asin(r / RO) * DEG, RO - 1.2, RO + .8], [C, 0, Math.asin(r / RO) * DEG, RO - 1.2, RO + .8]])]; let grabs = 0;
    for (const [f, r, a, from, to] of spots) { const at = R => [f + R * Math.cos(a / DEG), r + R * Math.sin(a / DEG)]; B.place(...at(from), H2 - 2.2); B.in(FRAME.next(...at(from), to > from ? a : a + 180), `in the pool at ${a.toFixed(0)} degrees`); B.grabs = 0; B.leap(0, Math.abs(to - from), 0, { stand: true, hold: 26, floor: H2 - 4, top: H2 }); grabs += B.grabs; B.in(FRAME, 's08'); } return `${spots.length} places, one held jump each, ${grabs} end in a ledge grab`; },
  'out of the pool over the stepping stone, one tap each': B => { const go = (a, b) => [Math.atan2(b[1] - a[1], b[0] - a[0]) * DEG, Math.hypot(b[0] - a[0], b[1] - a[1])]; let [turn, d] = go([69.3, -7.05], STONE); B.place(69.3, -7.05, H2 - 2.2); B.in(FRAME.next(69.3, -7.05, turn), 'to the stone'); B.leap(0, d, 0, { stand: true, hold: 2, floor: H2 - 3, top: H2 - 1.1 }); [turn, d] = go(STONE, [71, -3.8]); B.in(FRAME.next(...STONE, turn), 'from the stone'); B.leap(0, d, 0, { stand: true, hold: 2, floor: H2 - 3, top: H2 }); },
  ...Object.fromEntries([false, true].map(ride => [`out of the pool by the ramp, ${ride ? 'on the board' : 'on foot'}`, B => { const at = (a, R = 17.9) => [C + R * Math.cos(a / DEG), R * Math.sin(a / DEG)], to = ([f, r]) => { for (let i = 0; i < 400; i++) { const df = f - B.f, dr = r - B.r; if (Math.hypot(df, dr) < .9) return; B.step(B.dir(df, dr)); } B.fail('never got there'); }; B.place(...at(-90), H2 - 2.2); if (ride) { for (let i = 0; i < 90 && !B.ctx.p.freeSkate; i++) { const [f, r] = at(-70); B.step({ ...B.dir(f - B.f, r - B.r), jumpHeld: true }); } if (!B.ctx.p.freeSkate) B.fail('did not mount'); } for (let a = -63; a <= -15; a += 5) to(at(a)); to([99.5, -3.5]); to([102, -1]); if (B.h < H2 - .1) B.fail('not up'); if (B.ctx.p.freeSkate !== ride) B.fail('changed over'); return B.where(); }])),
  'round behind the pedestal': B => { B.place(74.6, -7, H2); B.to(79, -8.1).to(83, -7.3).to(85.6, -5).to(86, -2).to(83, 1); return `lowest h${B.h.toFixed(1)}`; },
  'off the Mossback onto the pedestal': B => bounce(B, false), 'twice off the Mossback onto the pedestal': B => bounce(B, false, 2), 'twice off the Mossback, Jump held': B => bounce(B, true, 2),
};
