// Out of the crater, one bar in which nothing is asked, the board, and once round the brim: the lake of fire level with the road on his right, the whole night on his left.
// The tune once more, on wheels and twice as large. In the crater he knocked and the wall answered two bars later. Here the mountain is one beat ahead of him: as he leaves one
// stone, the one after the next is there. The two short ones are half a road wide: in, out. Then silence, and the highest ground of the island.
//
// FOR WHOEVER BUILDS ROUND IT. Heights in metres over the sea, s from the start of this scene, u to the right of the line (the lake), R 67.5 round the crater's middle in the north.
//   Road       10 m wide (u -5 to 5), a slab .9 m thick: the rock under it ends .9 m lower. Its top is the line's own height, plan.line.h(…): 157.2 from s 0 to 124 ·
//              160.2 at 280, rising to 161.6 at 298 · 161.6 to 352, the highest ground of the island · down to 157.2 at 385.2, where the kicker begins (to 401.7, lip 160.8).
//   Broken rim s 124 to 280 (bearings 302 to 434.4 from the middle, by way of north). No rock over 153.4 there, from the crater's wall out to the cliff, and none over 157 within
//              12 m outside of it: the lake stands in it at 156.5. The old rim, which stands there until he comes up and falls away in front of him, is drawn here, and so are the
//              five great stones, 11 m deep with their tops at 158, 158.8, 159.6, 159.6 and 159.8. They wait unseen under the lava.
//   Sixth      the crystal's pillar: basalt 11 m across, round (88.6, -35.4), top 160.2, free in front of the cliff, drawn here from y 70 up. A wire runs from it to the road at s 327.
//   Lake       this scene brings its own surface, 156.5, out to the road's inner edge all the way round, as he comes round the corner (s 12). The crater's last sheet stays 1.3 m under it.
//   Start      his deck begins at s 0. Between it and the prow, 9 m apart, stands a row of broken teeth, so that nobody hops from the one to the other. They are scene 17's.
//   Breach     x 20.9 to -.1, z 44 to 64: open down to 140. The dam in it (z 43 to 51, its crest at 157) is scene 17's, and so is what bursts out of it.
//   Prow       scene 17's deck: 17 m wide and 1 m thick, 155.6 at the breach, 157.2 at its tip (-37, 81.5), where it runs to a point. The tallest lamp stands on a shoulder of rock to
//              the left of the tip, round (-31.1, 80.1). The last picture looks from about (-50, 168, 70) to the south-east: nothing else may stand there by then (the stone hand of scene 12 has fallen).
//   When       the dam breaks as he leaves the lip: `breaks(c)` in 17-leap.mjs gives the trigger for whatever is to start with it. From s 280 on until then nothing on the clock may be
//              in sight or in earshot.
import { hash, n2, rad, range, shade } from '../kit.mjs';
import { bar } from './flight.mjs';
import { PAINT, crust, pool, shine } from '../look.mjs';
import { LAVA, SAND, between, blocks, faces, fire, flat, foam, great, hop, inside, jet, line as lit, stretch, through } from './brim.mjs';
export const title = 'The brim';

export const LEAPS = [124, 161, 198, 216.5, 235, 272], GAPS = [6, 6.5, 6.5, 5, 5, 8], LAST = 280; // where he leaves the road and the five stones: long, long, short, short, long; the gap before each; where the road begins again
export const TOPS = [0, .8, 1.6, 2.4, 2.4, 2.6, 3];    // heights over the road: the road, stone 1 … stone 5, and the road again. (The short ones are level: he has only a touch of ground to load the next leap on.)
export const HIGH = 4.4, TIP = 352, LIP = 3.6, END = 401.7; // the high road; where it tips over, so that everybody has the speed for the last leap; the lip of the kicker, and where it is
export function lay(line) {
  const north = (to, rise = 0) => line.bend(to - line.here, (to - line.here) * 180 / 212, { rise }), south = (to, rise = 0) => line.bend(to - line.here, (to - line.here) * 90 / 53.4, { rise });
  line.go(3).bend(25.1, 180).mark('west').go(58.2).mark('north');
  LEAPS.forEach((s, i) => north(s).step(TOPS[i + 1] - TOPS[i])); north(LAST); north(298.3, HIGH - TOPS[6]);
  line.mark('east').go(33.5); south(TIP); south(385.2, -HIGH); line.mark('kicker').go(16.5, { rise: LIP });
}

const BEAT = 37, KNOCK = 10.7;                         // metres to a beat; so far before an edge a stone has to start, for it to strike home as he lets go there
const FAN = [[240, -6.5], [250, -7.2], [258, -9.4], [265, -12.4], [272, -16.2]]; // the fifth stone opens to the left: whoever does not turn has ground under him as far as the others
const SIDES = [() => [-5, 5], () => [-5, 5], () => [.5, 5.9], () => [-6.5, 1.3], s => [between(FAN, s), 5]]; // left and right edge of each stone
const SIXTH = [235, -1.3, 54.6];                       // the pillar stands straight on from where he leaves the fourth stone, so many metres

export function draw(c) {
  road(c); oldRim(c); stones(c); sixth(c); lake(c);
  // In the silence the eye turns a little to the right, over the lake: there lie the kicker, the dam and the prow, all of it at once.
  const [X, Y, Z] = c.around(287, TIP, { side: 6, low: 30, high: 30 }); c.lens('Over the lake to the breach', [[X[0] - 12, X[1] + 24], Y, [Z[0], Z[1] + 9]], 18, { from: 15, tilt: 18, back: 13, aim: 2.8, fov: 60 });
  c.pit('Night outside of the rim', 0, END, { u: -21, w: 30, y: -15, seen: false });
}

function road(c) {
  const kick = c.m('kicker'), up = s => LIP * (s - kick) / (END - kick) + .06;
  c.floor('The rim', 0, LEAPS[0], { w: 10, thick: .9 }).draw('Plinth of the light', b => { for (const [d, a, r, h] of [[0, 0, 1.5, 3.2], ...range(0, 5, 1).map(k => [2.5, k * 60 + 10, 1.45, 1.1 + 1.5 * hash('plinth', k)])]) b.drum(c.square(3, 8 + d * Math.sin(rad(a)), d * Math.cos(rad(a)), -.9), r, r * .97, h + .9, 6, shade(PAINT.rock, .12 * hash('plinth', a, 'tint'))); }, { solid: true });
  { const P = range(0, 24, 1).map(k => c.square(3, 8 + 4.4 * Math.cos(rad(15 * k)), 4.4 * Math.sin(rad(15 * k)), -1)), o = P[0]; c.put({ t: 'wallpath', nm: 'Round the plinth, unseen', p: o, pts: P.map(q => [n2(q[0] - o[0]), n2(q[2] - o[2])]), w: .4, rise: 12, invisible: true, containment: true }); } // (whoever stood in the middle of the corner would have both halves of the road equally near, and the picture would not know where to look)
  c.floor('The high road', LAST, kick, { w: 10, thick: .9 }).plank('The kicker', kick, END, { w: 9, y: 0, to: LIP, thick: 1.2, color: c.C.step });
  c.floor('Beside the kicker', kick - 2, END, { u: 6.8, w: 4.6, y: 0, thick: .9 }); // (the slow way: from here he walks over the dam)
  c.course.group = c.id; c.course.ground('Rock inside the high road', c.from + LAST + 1, c.from + kick - 2, { edge: () => [4.9, 7.6], depth: 1, color: PAINT.rockHigh, y: s => c.line.h(s) - 1, extra: { edgeGrinding: false } });
  // light: along the drop, at the lips he leaves in time, and on the kicker the place where he lets go
  c.put(lit(c, 'Edge over the night', 14, LEAPS[0], -4.8), lit(c, 'Edge over the night', LAST, kick, -4.8), lit(c, 'Lip of the brink', LEAPS[0] - .5, LEAPS[0] - .02, 0, { w: 10 }), lit(c, 'Lip of the kicker', END - .5, END - .02, 0, { w: 9, y: up }), lit(c, 'Let go here', END - 3.2, END - 2.5, 0, { w: 7.4, y: up, hex: PAINT.mark }));

  c.checkpoint(7, { u: -1.4, nm: 'Checkpoint · Over the flue' }).lamp(7, { u: -1.4 }).checkpoint(75, { nm: 'Checkpoint · Before the brink' }).checkpoint(141, { u: -.5, nm: 'Checkpoint · On the first stone' }).checkpoint(336, { u: -.4, nm: 'Checkpoint · The high road' });
  c.add('platform', 'Unseen ground under the checkpoint', 143, 0, { y: TOPS[1] - .2, s: [3, .4, 8], yaw: c.yaw(141), invisible: true, edgeGrinding: false }); // (its stone is not there yet for whoever is set down here by a skip)
  for (const s of [47, 54, 61]) c.boxes(s, 'w', { nm: 'They draw the line' });
  for (const [i, s] of [[1, 131.5], [2, 169.5]]) c.boxes(s, 'w', { u: -.3, y: TOPS[i] + 1.3, nm: 'On the arc of a clean leap', float: true });
  for (const [s, u] of [[182, 2], [188, 2.2]]) c.boxes(s, 'w', { u, y: TOPS[2], nm: 'In: they wait for a stone', float: true });
  for (const d of [24, 33]) c.put({ t: 'crate', nm: 'Floating · Straight on: they wait for a stone', kind: 'wood', p: c.square(SIXTH[0], SIXTH[1], d, TOPS[5]) });
}

/** A cue for him anywhere on the rim from the corner to the first stone. A box that stands askew, so that the mouth of the flue lies beside it: nothing starts while he can still slip back into that. */
function onTheRim(c, extra = {}, from = 15) {
  const [A, B] = [c.p(from), c.p(141)], turn = Math.atan2(A[0] - B[0], A[2] - B[2]), mid = k => (A[k] + B[k]) / 2;
  return { by: 'runner', zone: [mid(0) - 12.5 * Math.cos(turn), c.y0 + 3.8, mid(2) + 12.5 * Math.sin(turn), 30, 8.4, Math.hypot(A[0] - B[0], A[2] - B[2]) + 14, turn * 180 / Math.PI].map(n2), ...extra };
}

/** The old rim. As he turns to the north it falls into the lake, slab by slab, and every slab is as long as its note: long, long, short, short, long. */
function oldRim(c) {
  const ends = [...LEAPS.slice(0, 5), LAST], chunk = (a, b, l, r, key) => { const at = (s, u, y) => c.p(s, u, { y }), sag = .5 * hash('sag', key); return [[at(a, l, -4 - sag), at(a, r, -4), at(a, r, 0), at(a, l, 0), at(b, l, -4), at(b, r, -4 - sag), at(b, r, 0), at(b, l, 0)], PAINT.rockLow, c.C.floor]; };
  [0, .8, 1.6, 2, 2.4].forEach((delay, i) => {
    const [a, b] = [ends[i], ends[i + 1]], S = range(a, b, (b - a) / Math.round((b - a) / 4.6)), pieces = S.slice(1).flatMap((s, k) => { const split = (hash('split', i, k) - .5) * 3; return [chunk(S[k], s, -5.6, split, `${i} ${k} l`), chunk(S[k], s, split, 5.6, `${i} ${k} r`)]; });
    c.put(blocks(`The old rim, ${i + 1} of 5`, pieces, { cue: onTheRim(c, { delay: delay + .25, shake: .25, burst: 3.2, quake: .5, dust: 3 }, 48) })); // (from there on he has the rim before him)
  });
}

/** The five great stones, the fire where the short ones have no ground, and the lake's answer to each of his landings: a jet on his right. The landing on the road gets none. */
function stones(c) {
  const comes = i => extra => i ? stretch(c, LEAPS[i] - BEAT - KNOCK, LEAPS[i] - 14, extra) : inside(c.around(LEAPS[0] - BEAT - KNOCK, 146, { side: 8, low: 2, high: 9 }), extra); // (a stretch and not a line, so that they also come for somebody who is set down behind the line)
  SIDES.forEach((sides, i) => {
    const s = LEAPS[i], short = i === 2 || i === 3;
    great(c, `Great stone ${i + 1}`, s + GAPS[i], LEAPS[i + 1], { sides, y: TOPS[i + 1], comes: comes(i), quake: short ? .25 : .4 });
    if (short) for (const d of [7, 11.5, 16]) fire(c, `Fire beside great stone ${i + 1}`, flat(c, s + d, i === 2 ? -3.7 : 4.3), comes(i));
    jet(c, `Jet ${i + 1}, on his landing`, flat(c, s + 29, 17), extra => stretch(c, s + GAPS[i] + 1, s + GAPS[i] + 15, { delay: .22, ...extra }, { w: 16, h: 3.4 }), { high: short ? 20 : 30 });
  });
}

/**
 * The sixth stone is the note that nobody plays: a lone column over the night, straight on from where he leaves the fourth. Whoever does not turn on the fifth and leaps on comes down in the ash
 * on it, with the crystal; or he holds Grind and is on the diggers' wire at once. It takes him round over the drop and back to the road, and ends high over it: nobody gets on there and rides out to the crystal by the back way.
 */
function sixth(c) {
  const [S, side, D] = SIXTH, top = TOPS[6], on = (ahead, u, y) => c.square(S, side + u, ahead, y), y = v => c.y0 + v;
  const hex = (r, d = 0, u = 0) => range(0, 300, 60).map(a => { const [x, , z] = on(D + d + r * Math.cos(rad(a)), u + r * Math.sin(rad(a)), 0); return [x, z]; });
  c.draw('The sixth stone', b => { b.prism(hex(5.6), y(-87), y(top - .5), PAINT.rock); for (const [d, u, r, h] of [[6.6, -5.6, 3.4, -5], [-1.5, -8.8, 3.2, -14], [8.6, 3.2, 3, -9], [-6.4, 6.4, 3, -19], [2.4, 8.6, 3.1, -27]]) b.prism(hex(r, d, u), y(-87), y(h), hash('pipe', d) > .5 ? PAINT.rockHigh : PAINT.rockLow); }, { solid: true });
  c.draw('Ash on the sixth stone', b => b.prism(hex(5.6), y(top - .5), y(top), SAND), { solid: true, groundSpeedLimit: 6 });
  const [A, B] = [hex(5.6), hex(5.25)].map(q => q.map(([x, z]) => [x, y(top + .04), z])); c.put(faces('Edge of the sixth stone', A.map((p, i) => { const j = (i + 1) % 6; return [PAINT.edge, p, A[j], B[j], B[i]]; }), shine(PAINT.edge)));
  c.put({ t: 'crystal', nm: 'Crystal · The note that nobody plays', p: on(D + .6, 0, top + .3) });
  const wire = [...[-4.6, 0, 6].map(d => on(D + d, 0, top + 2.5)), ...[[287, -23.5, 5.4], [296, -20.5, 5.3], [305, -15.4, 5.4], [311, -11, 6.2], [317, -7.5, 7.4]].map(([s, u, y]) => c.p(s, u, { y }))];
  c.course.group = c.id; c.course.rail('The diggers\' wire', through(wire), { color: PAINT.edge });
  c.draw('Struts under the end of the diggers\' wire', b => { const end = c.p(317, -7.5, { y: 7.25 }); for (const s of [314, 317.4]) bar(b, c.p(s, -4.8, { y: c.h(s) - .3 }), end, .26, '#8c7a74'); bar(b, c.p(317, -4.8, { y: c.h(317) + 1.6 }), c.p(317, -6.1, { y: c.h(317) + 1.6 }), .2, '#8c7a74'); }, { solid: false });
}

/**
 * The lake, brim-full. The crater's last sheet stands 1.3 m lower; as he comes round the corner the lake rises over it, level with the road, and out to the cliff where the rim is broken. It burns whatever is under it, and once it is up nobody is, for scenes 4 and 5, which run under the broken rim, are long past.
 */
function lake(c) {
  const [a, b] = [LEAPS[0] + .3, LAST - .3], y = c.y0 + LAVA;
  const up = onTheRim(c);
  const along = (p, q, u, d) => range(p, q, d).map(s => flat(c, s, u)), [x, , z] = c.square(192.3, 67.5, 0, 0), south = range(187, 216, 7).map(t => [x + 59.4 * Math.sin(rad(t)), z - 59.4 * Math.cos(rad(t))]);
  const shore = [...along(29, a, 4.9, 6), ...along(a, b, -7, 5), ...along(b, 383, 4.9, 5), flat(c, 384, 9), flat(c, END, 9), flat(c, END + .2, 12.6), flat(c, END + 22, 12.6), ...south, flat(c, .1, -4.2), flat(c, .1, 10.6)]; // (all the way round: along the road, out to the cliff where the rim is broken, behind the dam, and past the flue)
  c.put(pool('The lake, brim-full', shore, y, { extra: { lethal: true, burns: true, doubleSided: true, cue: { ...up, delay: .2, hidden: true, from: { move: [0, -5, 0] }, seconds: 1.6, ease: 'launch' } } }));
  const then = { ...up, delay: 1.4, hidden: true, from: { move: [0, -1, 0] }, seconds: .6, ease: 'launch' }, rim = (nm, p, q, u, d) => { const at = v => range(p, q, 2.5).map(s => { const [px, pz] = flat(c, s, v); return [px, y + .1, pz]; }); c.put(foam(nm, at(u), at(u + d), { cue: then })); };
  c.put(...crust('Floes', [x, y + .06, z], 6, 57, { plates: 130, degrees: .7, size: [1.2, 4.2], seed: 8 }).map(m => ({ ...m, cue: then })));
  rim('Heat along the road', 29, LEAPS[0], 6.4, -1.5); rim('Heat along the road', 385, 401, 10.2, -1.4); rim('Where the lake spills over', a, b, -5.4, -1.7);
}

const LANE = [0, 0, 1.9, 0, -1.5, 0], TAPS = [0, 2, 3.2, 1.2, 0, 0]; // where he should be as he leaves: in for the first short stone, and the bend takes him out to the second by itself. (With keys he flies straight on while the road bends, and has to be farther in)
/** The other way from the fifth stone: he does not turn, leaps over the end of it with Grind held, and the wire takes him through the crystal and home. */
function* straightOn(r) {
  const { line } = r.run_, S = r.leg.section.from + SIXTH[0], a = rad(line.plan.at(S).h), [x, , z] = line.world(S, SIXTH[1]), gone = () => (r.p.pos.x - x) * Math.sin(a) - (r.p.pos.z - z) * Math.cos(a);
  const on = () => { const d = gone() + 9, dx = x + Math.sin(a) * d - r.p.pos.x, dz = z - Math.cos(a) * d - r.p.pos.z, n = Math.hypot(dx, dz); return [dx / n, dz / n]; }, edge = 40.4 + r.run_.slip() * .38;
  while (r.on === 'ground' && gone() < edge) yield* r.hold({ aim: on(), jump: true });
  for (let n = 0; r.on === 'ground' && n < 5; n++) yield* r.hold({ aim: on() });
  for (let n = 0; r.on === 'air' && n < 120; n++) yield* r.hold({ y: 1, grind: n > 8 });
  yield* r.grind({ by: 9 }); yield* r.land({ want: 'ground' });
}
export const legs = [
  { name: 'Round the corner', from: 5, *go(r) { yield* r.bank(7, { u: -1.4 }); yield* r.run(32); yield* r.mount(); yield* r.run(77); } },
  { name: 'The brink', from: 75, *go(r) { if (!r.board) yield* r.mount(); yield* hop(r, LEAPS[0] - 1.5); yield* r.run(143); } },
  { name: 'The tune', from: 141, grid: .8, flow: true, *go(r) { if (!r.board) yield* r.mount(); for (const i of r.all ? [1, 2, 3, 4] : [1, 2, 3, 4, 5]) yield* hop(r, LEAPS[i] - 1.5, (r.run_.options.keys ? TAPS : LANE)[i]); if (r.all) yield* straightOn(r); yield* r.run(345); } },
];
