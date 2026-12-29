// Columns slide out of the cliff one after another, stay for one beat and slide back: nine leaps, a half-beat apart, on steps that are not there yet.
import { BEATS } from './tune.mjs';
import { columns, keep, slab } from './page.mjs';
import { clamp, lerp, range, shade } from '../kit.mjs';
import { dial, shine } from '../look.mjs';
export const title = 'The stair that comes out';
export function lay(line) {
  line.bend(36.4, -74).go(11).mark('stair').go(60.8, { rise: 10.8 }).mark('ledge').go(14);
}

export const STEP = 7.2, LEAP = .87;         // metres from leap to leap; the moment of the bar at which he leaves the corner, if he is in step since the lifting stone
const RISE = 1.2, HALF = .8;                 // from leap to leap: metres up, seconds
const OUT = .44;                             // a step starts to slide out that long before he leaves for it
const GATE = [41.4, 43.2], OPEN = .15;       // the stone in front of the stair, and the moment at which it lies level with the road
const FIXED = 4, FACE = -2, SHELF = -2.2;    // the step that is rock and stays; metres from his line to the cliff; the ground under the first four gaps, from which he can climb back

export function draw(c) {
  const e = c.m('stair'), l = c.m('ledge'), [g0, g1] = GATE, at = i => e + 5.2 + STEP * i, top = i => RISE * (i + 1), mouths = range(0, 7, 1).filter(i => i !== FIXED);
  // --- the corner, and the stone that lets him through only in step: whoever runs over it while it is down reaches every step in time
  // The road narrows, or the stone would stand between him and the lens while he waits for it.
  const edge = s => lerp(4.75, 1.5, clamp((s - 28) / 11, 0, 1)); c.course.group = c.id;
  c.course.ground('South-west corner', c.from, c.from + g0, { edge: s => [-4.75, edge(s - c.from)], depth: 1.2, color: c.C.floor, ds: 2, y: s => c.line.h(s), extra: { edgeGrinding: false } });
  c.floor('Brink of the stair', g1, e, { w: 6.25, u: -1.625, thick: 1.2, edgeGrinding: false }).block('Rock under the brink', g1, { u: -2, w: 5.4, h: 1.6, deep: e - g1 - .1, y: -2.8, edgeGrinding: false });
  c.mover('Gate stone', (g0 + g1) / 2, { u: -1.65, w: 4.9, l: g1 - g0 - .04, thick: 9, y: 3.6, amp: 3.6, at: OPEN + 1.6, ...BEATS });
  c.voice((g0 + g1) / 2, [OPEN]).lip(e, { u: -1.625, w: 6 });
  c.wall('Holds him off the rock', 0, e, { u: -4.75, side: -1, h: 7, thick: .6, invisible: true });
  // --- the steps
  mouths.forEach(i => c.slot(`Step ${i + 1}`, at(i), { y: top(i), w: 4, l: 4, thick: .6, hill: -1, at: LEAP - OUT + HALF * i, tex: 'solid', color: c.C.step }));
  const [f0, f1] = [at(FIXED) - 2, at(FIXED) + 2];
  c.floor(`Step ${FIXED + 1}, stands fast`, f0, f1, { w: 4, y: top(FIXED), thick: .6, color: c.C.step, edgeGrinding: false }).block(`Column under step ${FIXED + 1}`, f0 + .02, { w: 3.9, h: 20, deep: 3.96, y: top(FIXED) - 20.6, color: c.C.rockHigh, edgeGrinding: false });
  // Under the first half lies a shelf: a slip costs him the way back to the corner. Under the second half there is nothing.
  c.floor('Shelf under the first steps', e, f0, { w: 4.2, y: SHELF, thick: 1.2, color: '#6a6f8c', edgeGrinding: false });
  c.floor('Ledge before the rope', l, l + 14, { w: 6.5, thick: 1.2, edgeGrinding: false });
  // --- the cliff, a mouth in it for every step, and the one column that still stands
  const near = s => mouths.find(i => Math.abs(s - at(i)) < 2.6);
  columns(c, 'Rock behind the corner', [[0, -4.85], [e, -4.85], [e, -2.35]], { foot: -9, head: 9.5 });
  columns(c, 'Cliff behind the stair', [[e, -2.35], ...range(0, 7, 1).flatMap(i => [at(i) - 2.6, at(i) + 2.6].map(s => [s, -2.35])), [l + .1, -2.35], [l + .1, -3.45], [l + 3.9, -3.45]], { foot: s => c.h(s) - 18, head: s => c.h(s) + 9.5, hole: (s, u) => { const i = u > -2.4 ? near(s) : undefined; return i === undefined ? null : [top(i) - 1.2, top(i) + 2.95]; } });
  columns(c, 'Rock under the corner', [[0, 4.75], [28, 4.75], [39, 1.5], [e, 1.5], [e, -4.7]], { foot: -20, head: -1.15, ragged: 0 });
  columns(c, 'Rock under the shelf', [[e, 1.95], [f0, 1.95]], { foot: -20, head: SHELF - 1.1, ragged: 0 });
  columns(c, 'Rock under the ledge', [[l + .1, -2.4], [l + .1, 3.2], [l + 14, 3.2], [l + 14, -3.4]], { foot: c.h(l) - 18, head: c.h(l) - 1.15, ragged: 0 });
  c.draw('Mouths of the stair', B => mouths.forEach(i => mouth(B, c, at(i), top(i))));
  c.draw('Edge light of the mouths', B => mouths.forEach(i => slab(B, c, [at(i) - 2.08, at(i) + 2.08], [-2, -1.84], [top(i) + .04, top(i) + .2], c.C.edge, ['right', 'top'])), shine(c.C.edge));
  // --- what he finds
  c.boxes(19.3, ['.w..', 'wwww'], { u: 2.6, along: true, nm: 'South-west corner' });
  c.boxes(33.3, '!', { u: -2.8, nm: 'The switch' }).boxes(l + 2.3, ['www', 'www'], { u: -2.3, along: true, nm: 'The six the switch fills', outline: true });
  c.fruit(range(0, 8, 1).flatMap(i => [[e + STEP * i + 1, 0, 2.3], [e + STEP * i + 2.4, 0, 2.7]]), 'Over the gaps of the stair');
  c.checkpoint(11.3, { u: 1.4 }).lamp(11.3).checkpoint(l + 8.5, { u: 1.4, nm: 'Checkpoint · ledge before the rope' }).lamp(l + 8.5, { aside: -3.1 });
  c.put(...dial('Dial at the stair', c.p(56.2, FACE - .2, { y: 7.4 }), 1.9, 3.2));
  // --- the line seen square on, and what keeps him on it
  for (const side of [-1, 1]) keep(c, [[29, 4.6], [36, 2.4], [40, .91], [l - 1.8, .91], [l + .4, 3.05], [side < 0 ? l + 3.9 : l + 9.8, 3.05]].map(([s, u]) => [s, side * u]), -8, c.h(l) + 6);
  const [x, y, z] = c.p(e, 0, { y: 0 });
  c.steer('South face, upper line', [[x - 9.1, x + 74.8 + 18.5], , [z - 7.8, z + 7.2]], 'E', 'side');
  c.lens('The page, upper line', [[x - 28.1, x + 105.9], [y - 43.9, y + 72.1], [z - 21.8, z + 35.2]], 17, { from: 180, tilt: 13, back: 28, fov: 46, lead: .2 });
}

/** The mouth a step comes out of: a frame of cut rock round the slot, and a dark hollow over it as high as a man. */
function mouth(B, c, s, y) {
  const F = FACE - .03, D = FACE - 1.2, P = ([d, h], u = F) => c.p(s + d, u, { y: y + h }), rock = c.C.rockHigh, dark = c.C.dark, band = (a, b, hex, from, to) => B.quad(P(a, from), P(b, from), P(b, to), P(a, to), hex);
  const hollow = [[-2.08, -.68], [-2.08, .1], [-1.7, 2], [-1, 2.9], [1, 2.9], [1.7, 2], [2.08, .1], [2.08, -.68]], frame = [[-2.6, -1.5], [-2.6, .1], [-2.6, 2], [-2, 3.6], [2, 3.6], [2.6, 2], [2.6, .1], [2.6, -1.5]];
  for (let i = 0; i < 8; i++) { const k = (i + 1) % 8; B.quad(P(hollow[i]), P(hollow[k]), P(frame[k]), P(frame[i]), rock); band(frame[k], frame[i], shade(rock, -.2), D, F); if (i > 0 && i < 6) band(hollow[i], hollow[k], dark, D, F); }
  for (const [a, b, d, e] of [[1, 6, 5, 2], [2, 5, 4, 3]]) B.quad(...[a, b, d, e].map(i => P(hollow[i], D)), dark);
  B.quad(P(hollow[1], FACE - .3), P(hollow[6], FACE - .3), P(hollow[6], D), P(hollow[1], D), dark);
}
