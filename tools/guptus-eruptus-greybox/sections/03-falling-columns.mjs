// The board, and the tune on wheels. The mountain shakes: two columns break at the foot and fall across the road, away from him, and the wall of a second ago is his ramp.
// Then the road gives way in three places, and the last long note ends on the wire. The mountain plays every note a beat before him: a column lands, and a beat later he leaves it.
import { inside } from './04-wires.mjs';
import { fence, ground, lights, organ, pillars, rock } from './basalt.mjs';
import { clamp, deg, hash, lerp, rad, range, smooth } from '../kit.mjs';
import { cracks, halo, painted, river, shine } from '../look.mjs';
export const title = 'The falling columns';

const FOOT = [70, 102], LIP = [82, 114], CRACK = [142.9, 162.9, 181.4], GAP = 4.5, END = 206.3;   // where each column stands and where its far end comes to lie; where the road gives way, and for how many metres
/**
 * [station, metres over the ledge]; two heights at one station are a step. The deck between the columns is level: there a slow rider finds his speed again, and from the
 * third leap on everybody rides in the same time. So is the road where the old one joins it: from there a slow rider finds his speed again before the first crack. Behind each crack it goes on no more than 1.2 m higher: a leap that comes a little after the edge still gets up there.
 */
const PROFILE = [[20, 0], [59, 5.6], [70, 7.8], [82, 12], [91, 12], [91, 12.3], [102, 12.3], [114, 16.5], [123, 16.5], [123, 16.8], [131, 16.8], [142.9, 19.37], [147.4, 19.37], [147.4, 20.57], [162.9, 23.89], [167.4, 23.89], [167.4, 25.09],
  [181.4, 28.11], [185.9, 28.11], [185.9, 29.31], [191.9, 30.6], [END, 30.6]];
export function lay(line) { line.profile(PROFILE, k => k.go(12).bend(47, -101.2).bend(20, 3.7).bend(32, 8.5).bend(27, 7.3).bend(42, -41.7).bend(26.3, 17.4)); }
/** Where he lets go of Jump. Whoever holds it down again in the air gets 2.2 m/s more at the landing, and then the leaps come 1.6, 1.5, .8, .8 and 1.4 s apart. */
const LEAP = [LIP[0] - 2.9, LIP[1] - 2.9, ...CRACK.map(s => s - 2)];

const CLIFF = -6, KERB = 5.5, OUT = 12.6;                  // where the rock stands on his left and the drop begins on his right; how far out the old road reaches
const DECK = LIP[0] + 6, FORK = 53, JOIN = 125;            // where the ground begins again behind the first column (a fast rider flies twenty metres); where the old road leaves the new one, and where they are one again
/**
 * The old road, like the new one: [station, metres over the ledge]. Level where people fall on to it and before each climb: a board that runs out of speed on a slope rolls back, and
 * there he can push off again. Its two steps take the speed from those who come fast (the columns are for them); where somebody may come at a slant it climbs in ramps, for a step
 * would turn his board round.
 */
const OLD = [[FORK, 4.74], [58, 4.74], [74, 7.3], [78.5, 7.3], [78.5, 8.3], [79.4, 8.28], [95, 8.28], [103.4, 12], [107.3, 12], [107.3, 13], [108.2, 12.98], [111.5, 13.4], [116.5, 15], [119.5, 15.4], [JOIN, 16.8]];
const old = s => { const i = clamp(OLD.findIndex(([q]) => q >= s), 1, OLD.length - 1), [a, y0] = OLD[i - 1], [b, y1] = OLD[i]; return lerp(y0, y1, clamp((s - a) / (b - a), 0, 1)); };
const WARN = .6, FALL = 1;                                 // seconds a column trembles and falls: one beat from the first stir to the blow
const NOTES = { columns: [16, 43.5], cracks: [98.5, 113, 127] };   // where he sets them off: each strikes a beat before the leap it belongs to
const EVERYBODY = { u: 3, w: 24, h: 30, lift: 2 };         // what these triggers feel: the new road, the old one beside it, and whoever flies

export function draw(c) {
  const deckY = c.h(FOOT[1]), low = OLD[0][1];
  const edge = s => s < FORK ? lerp(6, OUT, smooth((s - FORK + 12) / 12)) : lerp(OUT, KERB, smooth((s - 108) / 34)), outer = s => s < FORK || s > JOIN ? c.h(s) : old(s);   // the edge over the drop, and the ground there
  const wall = s => CLIFF + 1.6 * Math.max(...FOOT.map((foot, i) => smooth((s - foot + 10) / 10) * (1 - smooth((s - LIP[i]) / 5)))); // the rock on his left stands close to each column: nobody rides past it into the dark
  const rim = s => s < FOOT[0] ? lerp(5.9, 4.2, smooth((s - 58) / 12)) : Math.min(lerp(3.4, 5.4, smooth((s - DECK) / 5)), lerp(5.4, 4.2, smooth((s - 94) / 8))); // the new road over the old one: as wide as the column at its foot; the deck's corner is cut, so that it hides nobody who fell

  // --- the new road, for the board ---
  ground(c, 'Ledge and corner', 0, FORK, { left: CLIFF, right: edge });
  ground(c, 'Run-up', FORK - .1, FOOT[0], { left: CLIFF, right: rim, front: false });
  ground(c, 'Deck between the columns', DECK, FOOT[1], { left: CLIFF, right: rim, y: deckY, thick: 1.6, ds: 1 });
  ground(c, 'Deck behind the columns', JOIN, CRACK[0], { left: CLIFF, right: edge, thick: 6, side: c.C.glow, front: false });
  CRACK.forEach((s, i) => ground(c, i < 2 ? `Road between the cracks ${i + 1}` : 'Road behind the last crack', s + GAP, CRACK[i + 1] ?? 190, { left: CLIFF, right: KERB, thick: 6, side: c.C.glow, ds: 1 }));
  ground(c, 'North-east rib', 190, END, { left: s => inside(s - END), right: KERB, thick: 6, ds: 1, front: false }); // (at its end the road round the ravine goes off to the left)

  // --- the old road below it, for whoever walks, comes too slowly for the leap or falls short of it ---
  OLD.slice(1).forEach(([b, y1], i) => {
    const [a, y0] = OLD[i], ramp = y1 - y0 > .3 * (b - a);
    const left = b < 79 ? s => Math.max(3.8, rim(s) - .5) : a > 94 && b < 108 ? 3.9 : CLIFF; // under both leaps it runs through to the rock, and catches whoever falls
    if (a === b) c.block('Step in the old road', a, { u: (CLIFF + OUT) / 2, w: OUT - CLIFF, h: 2.4, y: y1 - 2.4, deep: 1.2, color: c.C.step }); // only a plain block is clambered from the board; the road goes on from under its edge
    else if (b - a > 1.3) ground(c, ramp ? 'Ramp in the old road' : 'The old road', a - (i ? 0 : .1), b, { left, right: edge, y: s => lerp(y0, y1, (s - a) / (b - a)), color: ramp ? c.C.step : c.C.floor, front: false });
  });

  // --- the rock ---
  for (const [i, a, b] of [[0, FOOT[0], 78.6], [1, FOOT[1] - .1, 108]]) rock(c, `Rock under column ${i + 1}`, [[a, CLIFF - .5], [a, 4.1], [b, 4.1], [b, CLIFF - .5]], low - 3, c.h(FOOT[i]) - .15); // (as high as the column lets it: nobody gets lost under there)
  rock(c, 'Rock under the deck', [[86.4, CLIFF - .5], ...range(91, FOOT[1], 1).map(q => [q, rim(q) - .15]), [FOOT[1], CLIFF - .5]], low - 1, deckY - 1.65); // its face slants, and leads whoever fell out to the old road
  for (const s of LIP) pillars(c, 'Pier under the lip', [-2.4, 0, 2.4].map(u => [s - 1.6, u, old(s) - .5, c.h(s - 1.6) - 2.2]), { solid: true });
  organ(c, 'Cliff', -2, END - 26, { u: wall, side: -1, foot: -12, head: s => c.h(s) + 3.5 + 7.5 * (smooth((s - 45) / 30) - smooth((s - 168) / 12)), rough: 2.2, rows: 2 }); // low round the corner: from the ledge he sees both columns over it
  organ(c, 'Columns under the deck', 91.5, 108, { u: s => rim(s) - .05, side: -1, foot: s => old(s) - 1, head: s => deckY - (s < FOOT[1] ? 2.2 : .6), rough: .3 });
  for (const [a, b] of [[1.2, CRACK[0]], [CRACK[0] + GAP, CRACK[1]], [CRACK[1] + GAP, CRACK[2]], [CRACK[2] + GAP, END - 1]]) organ(c, 'Kerb of broken columns', a, b, { u: s => edge(s) + .1, side: 1, foot: s => outer(s) - 16, head: s => outer(s) + .55, rough: .45, wide: 2.2 });
  fence(c, 'Cliff, unseen', -2, END - 13, { u: wall, side: -1, low: 9 });
  fence(c, 'Kerb, unseen', -1, END - 1, { u: edge, side: 1, low: 8 });

  // --- what falls ---
  const cue = (s, rest) => c.cue(s, { zone: EVERYBODY, delay: WARN, shake: WARN, ...rest });
  FOOT.forEach((s, i) => column(c, `Column ${i + 1}`, s, LIP[i], cue(NOTES.columns[i])));
  CRACK.forEach((s, i) => {
    const mid = s + GAP / 2, y = c.h(s), { s: _, ...slab } = painted([11.4, 1.2, GAP], { side: c.C.crumble, marks: cracks(11.4, GAP) });
    c.add('mesh', `Slab ${i + 1}, breaks away`, mid, -.25, { y: y - .6, yaw: c.yaw(mid), ...slab, solidSides: true, edgeGrinding: false, cue: cue(NOTES.cracks[i], { to: { move: [0, -14, 0] }, seconds: 1, ease: 'fall', gone: true, quake: .3 }) });
    c.pit(`Lava in crack ${i + 1}`, s, s + GAP, { u: .1, w: 12.2, y: y - 1.5 }); // high enough to glow over the lip a second before he is there
    const out = [[5.6, 1.45, 3.4], [7.4, 2.4, 3.2], [8.8, 8, 2.8], [10.4, 18, 2.4]].map(([u, down, w]) => [...c.p(mid, u, { y: y - down }), w]);
    c.put(...river(`Lava out of crack ${i + 1}`, out, { rim: 0 }), halo(`Glow of crack ${i + 1}`, c.p(mid + .6, -.2, { y: y + .3 }), 13, 5, { yaw: c.yaw(mid), opacity: .55 }));
  });

  // --- light: where he leaves the ground, and where he may set foot again ---
  lights(c, 'Lips', [[DECK, CLIFF, rim(DECK), deckY], [78.5, 4.2, OUT, 6.6], [103.05, rim(103), OUT, old], [107.3, 4.3, OUT, 11.3], ...[116.15, JOIN - .35].map(s => [s, CLIFF, edge(s), old]), ...CRACK.flatMap(s => [[s - .45, CLIFF, KERB, c.h(s)], [s + GAP, CLIFF, KERB, q => c.h(q)]])]);

  // --- what he takes along, and where he starts again ---
  c.boxes(4.6, 'wwww', { u: -4.2, along: true, nm: 'They point down the road' });
  LIP.forEach((lip, i) => { // three together, 2.3 m to the right of the straight way: a rider who leans over goes through them in one blow, and whoever leaps on foot down the middle has nothing over his head
    const a = lip - 2.9, b = a + 19.5, m = a + 6.9, deck = c.h(i ? 123.5 : FOOT[1]);
    c.boxes(m, ['w', 'ww'], { u: 2.3, y: deck + 3.5, nm: `At the top of the flight off column ${i + 1}`, float: true }).fruits(a + 1.5, b - 1, { n: 7, rise: 4.4, lift: 1.3 });
  });
  for (const s of [54.5, 58, 61.5]) c.boxes(s, 'w', { u: 11.2, y: old(s), nm: 'Where the old road leaves' }); // (at its edge: in the middle they would stop whoever walks)
  for (const s of [88.6, 91, 93.4]) c.boxes(s, 'w', { u: 11.2, y: old(s), nm: 'On the old road, beside the first gap' });
  c.boxes(END - 3.5, 'www', { u: 3.6, along: true, nm: 'On the rib, before the wire' });
  c.checkpoint(8.8, { u: -1.4 }).lamp(8.8, { u: -1.4, aside: -5 }).checkpoint(202.8, { u: .3 }).lamp(202.8);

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
  part(nm, body => { // its end leans back under it: square to the slope it would lean out, count as ground, and stop the board of whoever lets go of Jump on the very lip
    const w = W + .3, [top, low] = [[L, 0], [L - .6, 1.2]].map(([l, deep]) => [[-w, 0], [w, 0], [w, l], [-w, l]].map(([u, y]) => P(u, y, deep)));
    body.quad(...top, c.C.step).quad(low[1], low[0], low[3], low[2], c.C.step).quad(top[3], top[2], low[2], low[3], c.C.step).quad(low[0], low[1], top[1], top[0], c.C.step).quad(low[0], top[0], top[3], low[3], c.C.step).quad(top[1], low[1], low[2], top[2], c.C.step);
  }, { solid: true }); // (a hand wider than the road that leads on to it: nobody catches its corner)
  part(`${nm}, its pipes`, (body, face) => [.5, -.7, .9, -.2].forEach((more, i) => { // broken at the end, each at a length of its own, and lit like something round
    const u = 2 * i - 3; body.drum(P(u, 0, 1.6), 1.12, 1.12, L + more, 6, c.C.step2, { turn: -h + Math.PI / 6 });
    face(u - 1, u - .5, 0, L, .02, '#cdb88c'); face(u - .5, u + .5, 0, L, .02, c.C.step); face(u + .5, u + 1, 0, L, .02, '#e2cfa2'); }), { castShadow: false });
  part(`${nm}, its light`, (body, face) => { for (const u of [.12 - W, W - .12]) face(u - .12, u + .12, 0, L, .05, c.C.edge); face(-W, W, L - .4, L, .05, c.C.edge); face(-W, W, L - 3.3, L - 3, .05, c.C.edge); }, shine(c.C.edge));
  // stones that come loose at the first stir: he hears them before he sees it move
  c.draw(`${nm}, loose stones`, body => range(0, 8, 1).forEach(i => { const q = k => hash(nm, i, k), r = .3 + .35 * q('r'); body.blob(P((q('u') - .5) * 8.6, L * (.35 + .6 * q('y')), -.4 - .5 * q('b')), [r, r * .8, r], c.C.step2, `${nm}${i}`); }), { castShadow: false, cue: { by: cue.by, zone: cue.zone, to: { move: [0, -L - 3, 0] }, seconds: 1.1, ease: 'fall', gone: true, quake: .12, dust: 1 } });
}

/** An ollie as a player does it: he steers on the ground only, and only when he is more than a metre off. Jump comes up at the mark and goes down again in the air, the stick straight up. */
function* hop(r, at) {
  const to = r.all ? 2.1 : 0; yield* r.ollie(at, { land: false, u: () => Math.abs(r.u - to) < (r.all ? .3 : 1.1) ? r.u : to });
  for (let n = 0; r.on === 'air'; n++) { if (n > 150) r.fail('never came down'); yield* r.hold({ x: 0, y: 1, jump: n > 14 }); }
}
export const legs = [
  { name: 'Over the columns', from: 8.8, *go(r) {
    yield* r.bank(8.8);
    if (r.all) { // on foot to the boxes of the ledge and the fork, and back for the run-up
      yield* r.stop(12, { u: -3.2 }); yield* r.spin({ boxes: 4, to: 3, u: -3.2, by: 5 }); yield* r.run(53, { u: s => s < 45 ? -3 : 10.6, by: 9 }); yield* r.spin({ boxes: 3, to: 64, u: 10.6, by: 4 });
      yield* r.run(50, { u: 9 }); yield* r.run(16, { by: 9 });
    } else yield* r.run(10);
    yield* r.mount(); for (const s of LEAP.slice(0, r.all ? 2 : 5)) yield* hop(r, s);
    if (r.all) { // on foot down to the boxes of the old road, and on over the cracks
      yield* r.dismount(); yield* r.run(112, { u: 7, by: 8 }); yield* r.run(95.6, { u: 10.4 }); yield* r.spin({ boxes: 3, to: 85, u: 10.6, by: 4 });
      yield* r.jump(105.6, { u: 8, hold: 10 }); yield* r.run(124, { u: 3 }); for (const s of CRACK) yield* r.jump(s - .6, { double: 20 });
    }
    yield* r.run(Math.max(r.s + .5, 196.5));
  } },
];
