// The board, and the tune on wheels. The mountain shakes: two columns break at the foot and fall across the road, away from him, and the wall of a second ago is his ramp.
// Then the road gives way in three places, and the last long note ends on the wire. The mountain plays every note a beat before him: a column lands, and a beat later he leaves it.
import { fence, ground, lights, organ, pillars, rock } from './basalt.mjs';
import { LEAPS } from './tune.mjs';
import { clamp, deg, hash, lerp, rad, range, smooth } from '../kit.mjs';
import { cracks, painted, river, shine } from '../look.mjs';
export const title = 'The falling columns';

const FOOT = [70, 102], LIP = [82, 114], CRACK = [143.4, 162.4, 181.4], GAP = 4.5, END = 206.3;   // where each column stands and where its far end comes to lie; where the road gives way, and for how many metres
/**
 * [station, metres over the ledge]; two heights at one station are a step. The deck between the columns is level: there a slow rider finds his speed again, and from the
 * third leap on everybody rides in the same time. Behind each crack it goes on no more than 1.2 m higher: a leap that comes a little after the edge still gets up there.
 */
const PROFILE = [[20, 0], [59, 3.9], [70, 6.1], [82, 10.3], [91, 10.3], [91, 10.6], [102, 10.6], [114, 14.8], [123, 14.8], [123, 15.1], [143.4, 19.48], [147.9, 19.48], [147.9, 20.68], [162.4, 23.79], [166.9, 23.79], [166.9, 24.99],
  [181.4, 28.11], [185.9, 28.11], [185.9, 29.31], [191.9, 30.6], [END, 30.6]];
export function lay(line) { line.profile(PROFILE, k => k.go(12).bend(47, -90).go(8).bend(14, -8).go(60.3).bend(10.5, -8).go(54.5)); }
/** Where he lets go of Jump. Whoever holds it down again in the air gets 2.2 m/s more at the landing, and then the leaps come 1.6, 1.5, .8, .8 and 1.4 s apart. */
const LEAP = [LIP[0] - 2.9, LIP[1] - 2.9, ...CRACK.map(s => s - 2)];

const CLIFF = -6, KERB = 5.5, OUT = 12.6;                  // where the rock stands on his left and the drop begins on his right; how far out the old road reaches
const FORK = 53, STEP = 1;                                 // where the old road leaves the new one; a step he still clambers over on the board, uphill
const STEPS = LEAPS.slice(0, 5).map(d => 78.5 + d);        // it climbs in five of them, laid like the five stones in the sea: on foot it is the tune once more
const DECK = [LIP[0] + 6, STEPS[4]];                       // where the ground begins again behind each column. (A fast rider flies twenty metres.)
const WARN = .6, FALL = 1;                                 // seconds a column trembles and falls: one beat from the first stir to the blow
const NOTES = { columns: [16, 43.5], cracks: [98.5, 113, 127] };   // where he sets them off: each strikes a beat before the leap it belongs to
const EVERYBODY = { u: 3, w: 24, h: 30, lift: 2 };         // what these triggers feel: the new road, the old one beside it, and whoever flies

export function draw(c) {
  const deckY = c.h(FOOT[1]), low = c.h(FORK), high = c.h(DECK[1] + 2), grade = (high - low - 5 * STEP) / LEAPS[4], tread = i => low + i * STEP + grade * LEAPS[Math.max(0, i - 1)];   // the height at which tread i of the old road begins
  const old = s => { const i = STEPS.findLastIndex(q => s > q + .01) + 1; return i ? tread(i) + grade * (s - STEPS[i - 1]) : low; }, inner = [5.4, 4.6, CLIFF, CLIFF, CLIFF];   // its height anywhere; how far in each step reaches. (Its first tread, and all from the third on, run through under the leaps and catch whoever falls.)
  const edge = s => s < FORK ? lerp(6, OUT, smooth((s - FORK + 12) / 12)) : lerp(OUT, KERB, smooth((s - 124) / 15)), outer = s => s < FORK ? c.h(s) : s > STEPS[4] ? c.h(Math.max(s, 123)) : old(s);   // the edge over the drop, and the ground there

  // --- the new road, for the board ---
  ground(c, 'Ledge and corner', 0, FORK, { left: CLIFF, right: edge });
  ground(c, 'Run-up', FORK - .1, FOOT[0], { left: CLIFF, right: 5.9 });
  ground(c, 'Deck between the columns', DECK[0], FOOT[1], { left: CLIFF, right: 5, y: deckY, thick: 1.6 });
  ground(c, 'Deck behind the columns', DECK[1] + 1.2, CRACK[0], { left: CLIFF, right: edge, y: outer, thick: 6, side: c.C.glow });
  CRACK.forEach((s, i) => ground(c, i < 2 ? `Road between the cracks ${i + 1}` : 'North-east rib', s + GAP, CRACK[i + 1] ?? END, { left: CLIFF, right: KERB, thick: 6, side: c.C.glow, ds: 1 }));

  // --- the old road below it, for whoever walks, comes too slowly for the leap or falls short of it ---
  ground(c, 'The old road', FORK - .1, STEPS[0], { left: 5.4, right: OUT, y: low });
  STEPS.forEach((s, i) => { const y = tread(i + 1), next = STEPS[i + 1]; // (only a plain block is clambered from the board: each step begins with one)
    c.block(`Step ${i + 1} of the old road`, s, { u: (inner[i] + OUT) / 2, w: OUT - inner[i], h: STEP + 1.4, y: y - STEP - 1.4, deep: 1.2, color: c.C.step });
    if (next) ground(c, `The old road, tread ${i + 1}`, s + 1.2, next, { left: i === 1 ? inner[1] : CLIFF, right: OUT, y: q => lerp(y, old(next), (q - s - 1.2) / (next - s - 1.2)) }); });

  // --- the rock ---
  rock(c, 'Rock under the first column', [[FOOT[0], CLIFF], [FOOT[0], 5.4], [STEPS[0], 5.4], [STEPS[0], CLIFF]], low - 3, c.h(FOOT[0]) - 2.2);
  rock(c, 'Rock under the deck', [[87, CLIFF], [STEPS[1] - .4, 4.6], [STEPS[2] + 1, 4.6], [STEPS[2] + 1, CLIFF]], low - 1, deckY - 1.65); // its face slants, and leads whoever fell out to the old road
  LIP.forEach((s, i) => pillars(c, `Pier under lip ${i + 1}`, [-2.4, 0, 2.4].map(u => [s - 1.6, u, i ? old(108) : low, c.h(s - 1.6) - 3.2]), { solid: true }));
  organ(c, 'Cliff', -2, END - 13, { u: CLIFF, side: -1, foot: -12, head: s => c.h(s) + lerp(3.5, 11, smooth((s - 45) / 30)), rough: 2.2, rows: 2 }); // low round the corner: from the ledge he sees both columns over it
  organ(c, 'Rock between the roads', FORK + 4, STEPS[0], { u: s => s < FOOT[0] ? 5.85 : 5.35, side: -1, foot: low - 1, head: s => c.h(Math.min(s, FOOT[0])) - (s < FOOT[0] ? 1.4 : 2.4), rough: .4 });
  organ(c, 'Columns under the deck', STEPS[1], STEPS[2] + 1, { u: 4.75, side: -1, foot: s => old(s) - 1, head: deckY - 2.2, rough: .3 });
  for (const [a, b] of [[-1, CRACK[0]], [CRACK[0] + GAP, CRACK[1]], [CRACK[1] + GAP, CRACK[2]], [CRACK[2] + GAP, END - 1]]) organ(c, 'Kerb of broken columns', a, b, { u: s => edge(s) + .1, side: 1, foot: s => outer(s) - 16, head: s => outer(s) + .55, rough: .45, wide: 2.2 });
  fence(c, 'Cliff, unseen', -2, END - 13, { u: CLIFF, side: -1, low: 9 });
  fence(c, 'Kerb, unseen', -1, END - 1, { u: edge, side: 1, low: 8 });

  // --- what falls ---
  const cue = (s, rest) => c.cue(s, { zone: EVERYBODY, delay: WARN, shake: WARN, ...rest });
  FOOT.forEach((s, i) => column(c, `Column ${i + 1}`, s, LIP[i], cue(NOTES.columns[i])));
  CRACK.forEach((s, i) => { const mid = s + GAP / 2, y = c.h(s), { s: _, ...slab } = painted([11.4, 1.2, GAP], { side: c.C.crumble, marks: cracks(11.4, GAP) });
    c.add('mesh', `Slab ${i + 1}, breaks away`, mid, -.25, { y: y - .6, yaw: c.yaw(mid), ...slab, solidSides: true, edgeGrinding: false, cue: cue(NOTES.cracks[i], { to: { move: [0, -14, 0] }, seconds: 1, ease: 'fall', gone: true, quake: .3 }) });
    c.pit(`Lava in crack ${i + 1}`, s, s + GAP, { u: .1, w: 12.2, y: y - 1.5 }); // (high enough to glow over the lip a second before he is there)
    c.put(...river(`Lava out of crack ${i + 1}`, [[5.6, 1.45, 3.4], [7.4, 2.4, 3.2], [8.8, 8, 2.8], [10.4, 18, 2.4]].map(([u, down, w]) => [...c.p(mid, u, { y: y - down }), w]), { rim: 0 })); });

  // --- light: where he leaves the ground, and where he may set foot again ---
  lights(c, 'Lips', [[DECK[0], CLIFF, 5, deckY], ...STEPS.map((s, i) => [s, inner[i], OUT, tread(i + 1)]), ...CRACK.flatMap(s => [[s - .45, CLIFF, KERB, c.h(s)], [s + GAP, CLIFF, KERB, q => c.h(q)]])]);

  // --- what he takes along, and where he starts again ---
  c.boxes(4.6, 'wwww', { u: -4.2, along: true, nm: 'They point down the road' });
  for (const [i, lip] of LIP.entries()) { // three together at the top of a clean flight: he goes through them in one blow, and that costs him no more than the landing gives back
    const a = lip - 2.9, b = a + 19.5, top = lerp(c.h(a), c.h(b), .52) + 4.6; c.boxes(lerp(a, b, .52), ['w', 'ww'], { y: top - .1, nm: `At the top of the flight off column ${i + 1}`, float: true }).fruits(a + 1.5, b - 1, { n: 7, rise: 4.4, lift: 1.3 });
  }
  for (const s of [54.5, 58, 61.5]) c.boxes(s, 'w', { u: 9.2, y: low, nm: 'Where the old road leaves' });
  c.boxes(127, 'www', { u: 9.6, y: c.h(127), nm: 'Where it comes in again' }).boxes(END - 3.5, 'www', { u: 3.6, along: true, nm: 'On the rib, before the wire' });
  c.checkpoint(8.8, { u: -1.4 }).lamp(8.8, { aside: -5 }).checkpoint(200).lamp(200);

  // --- steering and picture ---
  const bend = c.around(3, 46, { side: 8 }); c.steer('South-east bend', [bend[0], 0, [c.p(46)[2], bend[2][1]]], 'E', 'lane'); // (in it Right means on, and nobody could turn off to the old road)
  const [X, , Z] = c.around(83, 95, { side: 5 }); c.lens('Down in the first gap', [X, [c.y0 + 1, c.y0 + c.h(LIP[0]) - 1.1], Z], 2.2, { course: true, tilt: 54, back: 13, aim: 1.2, fov: 60 });
}

/** Four pipes of basalt side by side. Everything is drawn standing at `a`, as it is before the fall, and then turned down to where it ends: a ramp from a to b. */
function column(c, nm, a, b, cue) {
  const rise = c.h(b) - c.h(a), L = Math.hypot(b - a, rise), h = rad(c.heading((a + b) / 2)), slope = deg(Math.atan2(rise, b - a)), axis = [Math.cos(h), 0, Math.sin(h)], pivot = c.p(a), W = 4;
  const P = (u, up, back = 0) => [pivot[0] + Math.cos(h) * u + Math.sin(h) * back, pivot[1] + up, pivot[2] + Math.sin(h) * u - Math.cos(h) * back];
  const part = (name, paint, extra) => c.draw(name, body => { paint(body, (u0, u1, y0, y1, out, hex) => body.quad(P(u0, y0, -out), P(u1, y0, -out), P(u1, y1, -out), P(u0, y1, -out), hex)); body.turn(slope - 90, axis, pivot); },
    { cue: { ...cue, from: { turn: 90 - slope, axis, pivot }, seconds: FALL, ease: 'fall', quake: .4 }, ...extra });
  part(nm, body => body.box(P(0, L / 2, .6), [2 * W, L, 1.2], -deg(h), c.C.step), { solid: true });
  part(`${nm}, its pipes`, (body, face) => [.5, -.7, .9, -.2].forEach((more, i) => { // broken at the end, each at a length of its own, and lit like something round
    const u = 2 * i - 3; body.drum(P(u, 0, 1.6), 1.12, 1.12, L + more, 6, c.C.step2, { turn: -h + Math.PI / 6 });
    face(u - 1, u - .5, 0, L, .02, '#cdb88c'); face(u - .5, u + .5, 0, L, .02, c.C.step); face(u + .5, u + 1, 0, L, .02, '#e2cfa2'); }), { castShadow: false });
  part(`${nm}, its light`, (body, face) => { for (const u of [.12 - W, W - .12]) face(u - .12, u + .12, 0, L, .05, c.C.edge); face(-W, W, L - .4, L, .05, c.C.edge); face(-W, W, L - 3.3, L - 3, .05, c.C.edge); }, shine(c.C.edge));
  // stones that come loose at the first stir: he hears them before he sees it move
  c.draw(`${nm}, loose stones`, body => range(0, 8, 1).forEach(i => { const q = k => hash(nm, i, k), r = .3 + .35 * q('r'); body.blob(P((q('u') - .5) * 8.6, L * (.35 + .6 * q('y')), -.4 - .5 * q('b')), [r, r * .8, r], c.C.step2, `${nm}${i}`); }), { castShadow: false, cue: { by: cue.by, zone: cue.zone, to: { move: [0, -L - 3, 0] }, seconds: 1.1, ease: 'fall', gone: true, quake: .12, dust: 1 } });
}

/** An ollie as a player does it: he steers on the ground only, and only when he is more than a metre off. Jump comes up at the mark and goes down again in the air, the stick straight up. */
function* hop(r, at) {
  yield* r.ollie(at, { land: false, u: () => Math.abs(r.u) < 1.1 ? r.u : 0 });
  for (let n = 0; r.on === 'air'; n++) { if (n > 150) r.fail('never came down'); yield* r.hold({ x: 0, y: 1, jump: n > 14}); }
}
export const legs = [
  { name: 'Over the columns', from: 8.8, *go(r) {
    if (r.all) { yield* r.stop(12, { u: -3.2 }); yield* r.spin({ boxes: 4, to: 3, u: -3.2, by: 5 }); yield* r.run(53, { u: s => s < 45 ? -3 : 8.6, by: 9 }); yield* r.spin({ boxes: 3, to: 64, u: 8.6, by: 4 }); yield* r.run(50, { u: 8.6 }); yield* r.run(16, { by: 9 }); }
    else yield* r.run(10);
    yield* r.mount(); for (const s of LEAP.slice(0, r.all ? 2 : 5)) yield* hop(r, s);
    if (r.all) { yield* r.dismount(); yield* r.run(129, { u: 8.6, by: 6 }); yield* r.spin({ seconds: 1.2, to: 122, u: 9.6 }); for (const s of CRACK) yield* r.jump(s - .6, { double: 20 }); }
    yield* r.run(Math.max(r.s + .5, 196.5));
  } },
];
