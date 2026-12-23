// 10 Split Lip: the road splits like a swallow's tail into two orange lips over one chasm. Straight on: wide and easy. Right: a rock shelf, higher, with six crates.
import { rect, r2, DRAWN } from '../kit.mjs'; import { dress, bank, boulder, guard, goalposts, treeline, Shape, BANKS, TINT } from '../scenery.mjs';
const LIP = 56, FAR = 76.5, H0 = 19, H1 = 16, H2 = 13, H3 = 17.1, SHELF = 14, BED = 6; // the road ends at LIP and starts again at FAR; heights of porch, lips, landing, exit, rock shelf, floor of the chasm
const IN = 2.7, OUT = 5.1, TIP = 45, L = 5.8, R = 10, LL = 6.6, RR = 11.2; // the notch: r of its two sides at the lips, s of its tip; the road's edges at the lips; the landing's edges, a little wider on both sides
const mix = (a, b, t) => a + (b - a) * t, ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const slope = (s, a, b, h0, h1, q) => { const soft = u => u <= -q ? 0 : u >= q ? u : (u + q) ** 2 / (4 * q); return h0 + (h1 - h0) / (b - a) * (soft(s - a) - soft(s - b)); }; // height on a straight slope from a to b, its corners rounded over q metres on both sides
const high = s => s < 60 ? slope(s, 10.5, 27.5, H0, H1, 2.5) : slope(s, 110, 130, H2, H3, 4); // height of the road
const wide = s => s < 60 ? [mix(6, L, ease((s - 22) / 20)), mix(6, R, ease((s - 22) / 20))] : [mix(LL, 6, ease((s - 94) / 24)), mix(RR, 6, ease((s - 94) / 24))]; // its half widths [left, right]
const notch = (s, k) => k < 0 ? mix(3.05, IN, (s - TIP) / (LIP - TIP)) : mix(4.75, OUT, (s - TIP) / (LIP - TIP)); // r of the notch's left (-1) and right (1) side; its tip is blunt, or he sticks between the walls on his way down
const along = (S, x, z) => (x - S.F.x) * S.F.sin - (z - S.F.z) * S.F.cos; // metres along the section of a point in the world
/** The centre line from s = a to b, one sample every `gap` metres, s counted from a. */
const line = (S, a, b, gap = 2) => { const n = Math.round((b - a) / gap); return Array.from({ length: n + 1 }, (_, i) => { const s = a + (b - a) * i / n, F = S.sub(s).F; return { x: F.x, z: F.z, tx: F.sin, tz: -F.cos, h: high(s), s: s - a }; }); };
/** An orange ramp that fills its whole prong: there is no side to run into. */
const ramp = (S, nm, len, rise, r0, r1) => { const f0 = LIP - len; S.k.prism(S.nm(nm), S.w([[f0, r0(f0)], [LIP, r0(LIP)], [LIP, r1(LIP)], [f0, r1(f0)]]), [], (x, z) => H1 + rise * Math.min(1, Math.max(0, (along(S, x, z) - f0) / len)), H1 - .3, 'kick', { vert: false }); };
/** A drawing in one plain colour, no collision. */
const draw = (S, nm, shape, O, color, o = {}) => S.add({ t: 'mesh', p: O.map(r2), vertices: shape.v, indices: shape.i, color, solid: false, vert: false, flatShading: true, tex: 'solid', nm: S.nm(nm), ...o });
/** The joints between a deck's planks. */
const planks = (S, f0, f1, h, half = 5.95) => { const q = new Shape(), O = S.F.p(f0, 0, h), at = (f, r) => S.F.p(f, r, h + .02).map((v, i) => v - O[i]); for (let f = f0; f < f1 - .4; f += 1.6) q.face([at(f - .05, -half), at(f - .05, half), at(f + .05, half), at(f + .05, -half)], '#000'); draw(S, 'plank joints', q, O, '#b27c49', { castShadow: false }); };
/** A low handrail on the bank beside a deck, from f0 to f1. */
const rail = (S, side, f0, f1, h, posts = 3) => { const q = new Shape(), O = S.F.p(f0, side * 6.2, h), at = (t, up) => S.F.p(f0 + (f1 - f0) * t, side * 6.2, h + up).map((v, i) => v - O[i]); for (let i = 0; i < posts; i++) q.box(at(i / (posts - 1), .5), [.16, 1, .16], '#000', -S.F.heading); q.box(at(.5, 1), [.15, .15, f1 - f0], '#000', -S.F.heading); draw(S, 'porch rail', q, O, TINT.timberDark); };
/** The chasm runs across the whole world. Its near rim lies low, so that the black shows from far off; its far rim rises to both sides, and beside the landing it is only half a metre higher: whoever hangs there cannot slide round the corner into the bank. */
const chasm = S => {
  const W = 80; S.pit('Chasm', rect(LIP - 2.4, FAR + 14, -W, W), { rim: H2, depth: H2 - BED });
  for (const k of [-1, 1]) for (const near of [true, false]) { const e = near ? LIP : FAR, dir = near ? -1 : 1, r0 = near ? (k < 0 ? L : R) : (k < 0 ? LL : RR), to = i => k * (r0 + (W - r0) * (i / 5) ** 1.6), front = [0, .9, -.4, 1.5, .1, 1.1].map((t, i) => [e + dir * t, to(i)]);
    S.floor(near ? 'Near rim' : 'Far rim', [...front, [e + dir * 6, to(5)], [e + dir * 6, to(1)], [e + dir * 6, k * r0], [e + dir * .3, k * r0]], { h: near ? H1 + .42 : (f, r) => { const q = Math.abs(r) - r0; return H2 + .5 + .15 * Math.max(0, f - FAR) / 6 + 1.9 * Math.min(1, q / 5) + q * .066; }, bottom: BED - .5, pal: 'bank', void: (x, z) => near ? along(S, x, z) > LIP - 2.5 : along(S, x, z) < FAR + 2.5, ...DRAWN }); }
  // Invisible edges in one piece per side (a joint would stop whoever leans on it), also beside the gap, so that a crooked flight still comes down between the posts. They begin a hand's breadth outside the edge of the section before and end inside that of the next one.
  const side = (s, i) => s < LIP || s > FAR ? wide(s)[i] : mix(wide(LIP)[i], wide(FAR)[i], (s - LIP) / (FAR - LIP)), len = S.len; for (const k of [-1, 1]) guard(S.k, S.nm(k < 0 ? 'left edge' : 'right edge'), line(S, -.25, len + .25, 2.5), k, s => side(s - .25, k < 0 ? 0 : 1) + .1 + .06 * (Math.max(0, 1 - s / 3) - Math.max(0, 1 - (len + .5 - s) / 3)), { down: H2 - BED, up: 22, gap: 2.4 });
  for (const [a, b] of [[-130, -40], [40, 130]]) treeline(S.k, S.nm('forest beyond'), Array.from({ length: 16 }, (_, i) => { const [x, z] = S.F.at(FAR + 7, a + (b - a) * i / 15); return { x, z, h: H2, tx: S.F.cos, tz: S.F.sin, s: i * 6 }; }), -1, 3, { h: 18, base: 1, color: '#a9bbab', seed: a });
};
export default S => {
  // Porch, then the ground falls away to the fork.
  S.floor('Porch', rect(0, 8, -6, 6), { h: H0, pal: 'deck' }); planks(S, .8, 8, H0); for (const k of [-1, 1]) rail(S, k, .3, 7.8, H0);
  S.road('Run-up', line(S, 8, 32, 2.4), { half: s => wide(s + 8) }); S.sheet('hold strip', rect(20, 20.7, -5.7, 5.7), f => high(f) + .03, '#fff1cc', { castShadow: false });
  S.ground('Fork', S.strip(line(S, 32, 58), s => wide(s + 32)), [{ at: [[TIP, notch(TIP, -1)], [LIP, IN], [LIP, -14], [LIP + 3, -14], [LIP + 3, 14], [LIP, 14], [LIP, OUT], [TIP, notch(TIP, 1)]], kind: 'dark', depth: H1 - BED, nm: 'Notch' }], { h: H1, pal: 'path', depth: H1 - BED + .4, edgeGrinding: false }); // its edges run in under the ramps
  ramp(S, 'Main lip', 6, 1.5, () => -L, s => notch(s, -1) - .04); ramp(S, 'High lip', 7, 1.75, s => notch(s, 1) + .04, () => R);
  chasm(S);
  // Landing between the posts, the rock shelf on its right, the brake hill.
  S.floor('Landing', S.strip(line(S, FAR, 104, 4), s => wide(s + FAR).map((w, i) => w + (i && s < 15 ? -.2 : .03))), { h: H2, depth: H2 - BED + .5, pal: 'path', void: true, edgeGrinding: false }); /* its right edge runs in under the rock shelf */ S.road('Brake hill', line(S, 104, 146, 3), { half: s => wide(s + 104) });
  S.floor('Rock shelf', [[FAR, 4.4], [FAR + .1, 4.4], [93.5, 4.4], [93.5, RR + .05], [FAR + .1, RR + .05], [FAR + .06, RR + .05], [FAR, 10.1]], { h: SHELF, bottom: BED - .4, pal: 'rock', void: (x, z) => along(S, x, z) < FAR + .08 }); goalposts(S, FAR, [LL, RR], H2);
  // Banks: they sink to nothing before the chasm.
  dress(S, line(S, -.25, 32, 4), { id: ' 1', half: s => wide(s - .25), guard: false, trees: { every: 15 } }); dress(S, line(S, 81.7, 146.25, 4), { id: ' 2', half: s => wide(s + 81.7), guard: false, trees: { every: 17 }, seed: 1 }); // a hand's breadth longer than needed at every joint: no crack shows
  const low = line(S, 31.75, 50.4); for (const k of [-1, 1]) { const w = s => wide(s + 31.75)[k < 0 ? 0 : 1]; bank(S.k, S.nm('low bank'), low, k, s => { const e = w(s), t = ease(s / 15), y = v => mix(v, .4, t); return [[e, -5], [e, y(.6)], [e + 2.8, y(.9)], [e + 3, y(1.7)], [e + 8, y(2.2)], [e + mix(34, 70, t), y(4.1)]]; }, BANKS); }
  // The first grey rocks of the cascade already stand beside the brake hill
  for (const [s, r, R, q = .95] of [[101, -13, 4], [108.5, -16.5, 6], [117, -13.6, 4.6], [124, -17.5, 6.6], [131, -13.4, 4.2], [105, 13.6, 4.4], [113.5, 17, 6.4], [122, 14, 5], [130, 17.5, 6]]) boulder(S, 'grey rock', ...S.at(s, r), high(s) + 1.6, R, { squash: q });
  // Rewards: the fruit forks with the road. Six crates in two files on the rock shelf: one ride down the middle takes them all.
  const on = (s, r) => S.at(s, r, high(s)); S.fruit([on(12, -.8), on(18, -.8), on(24, -.8), ...[[30, -1], [36, -1.4], [42, -1.6], [48, -1.6], [31, 3], [37, 5.6], [43, 7], [49, 7.5]].map(q => on(...q))]);
  S.fruit([[58.5, 18.7], [62.5, 19.9], [66.5, 20.2], [70.5, 19.4], [74.5, 17.2]].map(([s, h]) => [s, -1.6, h]), 'main arc'); S.fruit([[58.5, 19], [62.5, 20.4], [66.5, 20.9], [70.5, 20.4], [74.5, 18.6]].map(([s, h]) => [s, 7.5, h]), 'high arc'); S.fruitLine([90, -1, H2], [106, 0, H2], 4);
  S.crates([85.6, 88, 90.4].flatMap(s => [[s, 6.74, SHELF], [s, 7.96, SHELF]])); S.crates([-1.2, 0, 1.2].map(r => S.at(134, r, H3))); S.checkpoint(...S.at(139, 0, H3));
  S.lane(S.path([[0, 0, H0], [28, 0, H1], [LIP, 0, H1], [FAR, 0, H2], [110, 0, H2], [130, 0, H3], [146, 0, H3]], 14));
};
export const start = [1, 0, H0];
export const board = true;
const charge = { hold: { jumpHeld: true } }, MAIN = -1.6, HIGH = 7.4;
const over = (B, r, top, early = .6) => { B.launch(LIP, r, { top, floor: top - 2, early }); return `lip at ${B.lipSpeed.toFixed(1)} m/s, down at s ${B.landed.toFixed(1)}`; };
const steer = (B, from, r0 = 0) => B.along([[from - 8, r0], [from, r0], [from + 11, mix(r0, HIGH, .5)], [from + 22, HIGH - .1], [from + 26, HIGH]], charge); // a calm swing from r0 to the high lip, begun at s = from
const porch = B => { B.place(...start); return B.mount({ keep: true }); }, strip = B => { B.place(20, 0, high(20)); return B.mount({ keep: true }); };
const smashed = B => B.ctx.l.crates.filter(c => !c.alive).length;
export const run = B => { B.mount({ keep: true }); over(B, MAIN, H2); B.to(106, 0); B.along(B.path([[106, 0], [135, 0]])); B.stepOff(); B.through(...B.at(142, 0)); };
export const plays = {
  'whole ride': B => { B.place(...start); run(B); return B.where(); },
  'main lip, from the porch': B => over(porch(B), MAIN, H2), 'main lip, standing start at the strip': B => over(strip(B), MAIN, H2),
  'main lip, let go 5 m early': B => over(porch(B), MAIN, H2, 5), 'main lip, at the edge': B => over(porch(B), MAIN, H2, 0), 'main lip, 5 m late': B => over(porch(B), MAIN, H2, -5),
  'high lip, from the porch': B => { porch(B).to(14, 0, charge); steer(B, 22); return over(B, HIGH, SHELF); }, 'high lip, standing start at the strip': B => { strip(B); steer(B, 28); return over(B, HIGH, SHELF); },
  'high lip, let go 5 m early': B => { porch(B).to(14, 0, charge); steer(B, 22); return over(B, HIGH, SHELF, 5); }, 'high lip, at the edge': B => { porch(B).to(14, 0, charge); steer(B, 22); return over(B, HIGH, SHELF, 0); }, 'high lip, 5 m late': B => { porch(B).to(14, 0, charge); steer(B, 22); return over(B, HIGH, SHELF, -5); },
  'from the middle to the high lip, decided at s 29': B => { porch(B).to(21, 0, charge); steer(B, 29); return over(B, HIGH, SHELF); },
  'six crates in one ride': B => { porch(B).to(14, 0, charge); steer(B, 22); over(B, HIGH, SHELF); B.to(98, 7.3); const n = smashed(B); if (n < 6) B.fail(`only ${n} crates`); return B.to(110, 2).where(); },
  '!main lip on foot': B => { B.place(40, MAIN, H1); B.double(LIP, FAR + 1, MAIN, H2, { glide: true }); }, '!high lip on foot': B => { B.place(42, HIGH, H1); B.double(LIP, FAR, HIGH, SHELF, { glide: true }); },
};
