// On ONE the mountain throws him off, and he hangs in the tune at half speed: long, long, short, short, long. One demand in a bar, so that he can find the swing.
import { hash, n2, range } from '../kit.mjs';
import { PAINT, facets, halo, shine, strip } from '../look.mjs';
import { BAR, LEFT, LIGHT, PALE, RIGHT, byBeat, closed, closedAlong, column, columns, edge, fin, flown, hang, on } from './flight.mjs';
export const title = 'First flight: the tune at half speed';
export function lay(line) {
  line.profile([[6, 0], [18, .9], [222, 14.7]], k => k.go(45).bend(132, -90).bend(24.2, 14).bend(24.2, -14).bend(5, -2.77));
}
const SPOUT = [on(2) - 3, on(2) + 25], TOWER = [on(4) - 3, on(4) + 25], INNER = on(6), OUTER = on(7); // from where to where the two long walls stand, and where the two dikes
const DRUM = 964.4;                                                                                   // the whole stretch, from the bar to the drum
const KEYS = [[1.07, 'R'], [3.07, 'L'], [5.15, 'R'], [6.19, 'L'], [7.33, '0']], LINE = flown(KEYS, { stand: true });

export function draw(c) {
  // The kite of the whole stretch. It pulls only on ONE; with no wind and one pace he then keeps time to a hundredth of a second, all the way to the drum.
  c.kite(-6, 975, { pickup: 0, pulse: [3.2, 0], release: DRUM - 2, wind: 0, fall: 9, speeds: [[-6, 18]], step: 3,
    flights: [{ at: [-5, 225.4], canopy: [88, 31] }, { at: [235.4, 455.8], canopy: [88, 31] }, { at: [465.8, 686.2], canopy: [88, 31] }, { at: [696.2, DRUM + 6.8], canopy: [88, 35] }],
    shots: [{ at: [-6, 896], ease: 20, camDist: 12, camHeight: 6.5, camPitch: 16, camFov: 70, follow: 1 }, { at: [896, 950], ease: 22, camDist: 13, camHeight: 8, camPitch: 33, camFov: 70, follow: 1 }, { at: [950, DRUM - 2], ease: 12, camDist: 11, camHeight: 7, camPitch: 22, camFov: 66, follow: 1 }] });

  gust(c);

  // Long: a gutter of basalt carries an arm of the river out from the flank, and it spills over the front of it.
  closedAlong(c, 'Spout of the river', ...SPOUT, LEFT, 3.8);
  c.draw('Spout of the river', b => {
    for (const s of range(SPOUT[0] - .2, SPOUT[1] + .2, 2.3)) column(b, c, s, 2.8, 2, -40, 7.8 + 3 * hash('crest', s));
    columns(b, c, [SPOUT[0] - .75, SPOUT[1] + .75], [-22, 1.7], 2.37, -40, (s, u) => u > -11.5 && u < -2.6 && s < SPOUT[0] + 14 ? 2.6 : u < -11 && s < SPOUT[0] + 4 ? 7.8 + 2 * hash(s, u) : 3.9 - .7 * hash(s, u));
  });
  spill(c, SPOUT[0]);

  // Long: a tower that stood when the slope slid away. He goes between it and the mountain.
  closedAlong(c, 'The tower', ...TOWER, RIGHT, 3.8);
  c.draw('The tower', b => {
    for (const s of range(TOWER[0] - .2, TOWER[1] + .2, 2.3)) column(b, c, s, -2.8, 2, -62, 7.6 + 3.2 * hash('crest', s), { color: PALE });
    columns(b, c, [TOWER[0] - .75, TOWER[1] + .75], [-1.75, 15], 2.37, -62, (s, u) => u < 5 ? 3.9 - .6 * hash(s, u) : s < TOWER[0] + 2 ? 7.7 + 1.4 * hash(s, u) : 4.4 + 4.4 * hash(s, u), PALE);
  });

  // Short, short: two dikes, blades of harder rock. One grows out of the mountain, the other leans in from the sea over the road he rode.
  closed(c, 'Dike, from the mountain', INNER, LEFT, 2.5);
  c.draw('Dike, from the mountain', b => fin(b, c, INNER, q => 2.5 - q, [0, 2.4, 4.8, 6.4, 7, 10, 14, 19, 26, 36], q => -8.5 - 1.5 * q, q => q < 6.5 ? 3.9 : 5 + .5 * q), { doubleSided: true });
  closed(c, 'Dike, from the sea', OUTER, RIGHT, 2.5);
  c.draw('Dike, from the sea', b => fin(b, c, OUTER, q => -2.5 + q, [0, 2.4, 4.8, 6.4, 7, 10, 14, 18, 22, 28], q => Math.max(-104, -8.5 - .9 * q - .16 * q * q), q => q < 6.5 ? 3.9 : 9.5 - .06 * q, PALE), { doubleSided: true });

  c.draw('Light on the edges', b => {
    edge(b, c, SPOUT[0], [3.7, -8], [3.7, 4.05]); edge(b, c, SPOUT[1], [3.8, -8], [3.8, 4.05], .8);
    edge(b, c, TOWER[0], [-3.7, -8], [-3.7, 4.05]); edge(b, c, TOWER[1], [-3.8, -8], [-3.8, 4.05], .8);
    edge(b, c, INNER, [2.4, -8], [2.4, 4.05]); edge(b, c, OUTER, [-2.4, -8], [-2.4, 4.05]);
  }, LIGHT);

  // The rock under the bar knocks on ONE, and then each wall as he comes to it: 2, 4, 6, 7, and the slab on 8. That is the tune, at half its speed.
  for (const [s, u, at, deep = 3] of [[-5, 0, 0, 12], [SPOUT[0] + 3, -3, 0], [TOWER[0] + 3, 3, 0], [INNER, -3, 0], [OUTER, 3, 1.6]]) c.voice(s, at, { u, deep });
  for (const s of [15.5, 20]) c.boxes(s, 'w', { lift: 4.6, float: true, nm: 'Over the first metres' }); // Jump lifts him: here he may find it out for nothing
  hang(c, LINE, 12, 222, [['First lean', [50, 55, 60]], ['Second lean', [106, 111, 116]], ['Third lean', [155, 159.5, 164]], ['Fourth lean', [184, 188.5, 193]]]);
}
/** What throws him: a gust out of the rock under the tongue. It comes up before the lip on every ONE and flies out over his way, with him or without him. */
function gust(c) {
  const hub = c.square(0, 0, 15, c.h(0) - 7), R = c.square(0, 1, 0, 0).map((v, i) => i === 1 ? 0 : v - c.p(0)[i]), N = [R[2], 0, -R[0]], wisps = []; // a wheel 11 m round, its axle across his way; R points right, N on
  for (let k = 0; k < 16; k++) {
    const roll = key => hash('gust', k, key), a = 2.5 + .055 * k + .05 * roll('a'), r = 9.5 + 3 * roll('r'), u = 4.4 * (roll('u') - .5), tip = a + .24 + .2 * roll('l'), w = .2 + .3 * roll('w');
    const P = (turn, far, side) => [N[0] * Math.cos(turn) * far + R[0] * side, Math.sin(turn) * far, N[2] * Math.cos(turn) * far + R[2] * side];
    wisps.push([P(a, r, u - w), P(a, r, u + w), P(tip, r, u)], [P(a, r - w, u), P(a, r + w, u), P(tip, r, u)], [P(a, r, u + w), P(a, r, u - w), P(a - .06, r, u)]);
  }
  c.put({ nm: 'Gust under the tongue', ...facets(wisps, { ...shine(PAINT.stripe), opacity: .55, doubleSided: true, turning: { axis: R.map(v => Math.round(v * 1e4) / 1e4), speed: -360 / BAR } }, [0, 0, 0]), p: hub.map(n2) });
}
/** The arm of the river that runs out over the spout at station s and falls off its front, and over it its heat, as high as he can swing: up there his way is closed too. */
function spill(c, s) {
  const at = (ahead, u, v) => c.square(s, u, ahead, c.h(s) + v), way = [[14.9, -12, 3.5], [5.9, -8.6, 3.4], [-.7, -7, 3.2], [-1.3, -7, 2.2], [-1.8, -7, -6], [-2.3, -7, -36]], bank = (off, up) => way.map(([ahead, u, v]) => at(ahead, u + off, v + up)), flames = [];
  c.put({ nm: 'River in the spout', ...strip(bank(-3.9, 0), bank(3.9, 0), { ...shine(PAINT.lava), doubleSided: true }) }, { nm: 'River in the spout · hot', ...strip(bank(-1.4, .12), bank(1, .12), { ...shine(PAINT.hot), doubleSided: true }) });
  for (let k = 0; k < 9; k++) for (const [ahead, tall] of [[.3, 1], [3.5, .8]]) { const u = -11.4 + 1.05 * k; flames.push([at(ahead, u - .95, 2.8), at(ahead, u + .95, 2.8), at(ahead, u + .5 * (hash('flame', k, ahead) - .5), 2.6 + tall * (4.6 + 2 * hash('flame', k, tall)))]); }
  c.put({ nm: 'Heat over the spout', ...facets(flames, { ...shine(PAINT.hot), opacity: .42, doubleSided: true }) }, halo('Glow of the spout', at(-3, -7, -4), 34, 40, { yaw: c.yaw(s), opacity: .4, light: 110, reach: 60 }));
}
export const legs = [
  { name: 'First flight', from: -4, flow: true, *go(r) { yield* byBeat(r, r.all ? [...KEYS, [.45, 'J+'], [1.2, 'J-']] : KEYS, 230.4); } },
];
