// S S S to the island in the light · through the white fall: four crates · raft · raft · S S L out of the bright window · crab in the sun
import { COLOR, SEA, curve, mix, rand, smooth } from '../coast.mjs';
import { C, lagoon, mouth, sin, cos, PI } from '../sea.mjs';
import { loft } from '../shapes.mjs';
import { boards, cascade, land, rows, short } from './01-landing.mjs';
import { step } from './02-pools.mjs';

const BLUE = '#5a8fb4', BLUE2 = '#47799f', DEEP = '#3d6a90';
/** A raft on two fat floats that reach well under the water, so that a swimmer finds something to climb. It drifts `amp` metres each way across the course. */
function raft(k, s, u, y, { w = 4.4, d = 4, amp = 2, phase = 0 } = {}) { const across = Math.round(k.at(s).h / 90) % 2 ? 'z' : 'x'; return k.add({ t: 'mover', p: k.p(s, u, y - .7), s: [w, 1.4, d], yaw: k.yaw(s), axis: across, amp, speed: .8, phase, tex: 'solid', color: COLOR.board, flatShading: true, ...k.planked(w, d, { top: .7, logs: 1.15 }), nm: 'raft' }); }

/** A deck is solid only at its two ends; between them a swimmer comes up under the planks and hangs there. Over deep water a short deck is solid all along, so he can climb it anywhere. */
const full = (k, s0, s1, y, { u = 0, w = 6.4 } = {}) => k.add({ t: 'platform', p: k.p((s0 + s1) / 2, u, (y + SEA - 1.52) / 2), s: [w, y - SEA + 1.48, s1 - s0 - 3], yaw: k.yaw((s0 + s1) / 2), invisible: true, edgeGrinding: false, nm: 'deck side (solid)' });

/** Teeth of stone that hang from a roof, [s, u, where they begin, how long, how thick] each: all of one colour are one part. */
function teeth(k, list, color) { list.forEach(([s, u, y, long, r], e) => loft(k, [[1, 0], [.8, .16], [.56, .42], [.3, .72], [.03, 1]].map(([w, t], j) => Array.from({ length: 7 }, (_, i) => { const a = -i / 7 * 2 * PI, q = r * w * (.86 + rand('tooth', e, i, j) * .28); return k.p(s + cos(a) * q, u + sin(a) * q, y - long * t); })), { caps: false, color, nm: 'teeth of stone' })); }
/** A flat light patch, `r` metres round, on water or rock. */
const patch = (k, s, u, y, r, o) => loft(k, [1, .6, .01].map(q => Array.from({ length: 22 }, (_, i) => { const a = i / 22 * 2 * PI, z = r * q * (1 + .05 * sin(3 * a + s) + .04 * sin(5 * a)); return k.p(s + cos(a) * z, u + sin(a) * z, y); })), { caps: false, flat: false, castShadow: false, ...o });

export default { id: 'grotto', name: 'The Blue Grotto', spine: [[5, 0, 'The cave mouth'], [12, -16], [36, -54], [34, 50], [10, 0, 'The bright window'], [8, 0]], parts(k, a, b) {
  mouth(k, a, 2, { left: 48, right: 44, h: 31, gap: 15, clear: 12, lintel: 16, behind: false, green: 0 }); teeth(k, [[-3.6, -6, 6.6, 1.3], [-4, -4.6, 4.4, 1], [-3.4, -3.3, 3.2, .8], [-4.1, -1.7, 2, .6], [-3.5, 1.9, 2.4, .7], [-4.1, 3.3, 3.8, .9], [-3.6, 4.8, 5.8, 1.2], [-4, 6.1, 6.4, 1.1]].map(([s, u, long, r]) => [a + s, u, 15, long, r]), COLOR.rock2);
  for (const [s, u, y, z] of [[4, -13, 27, 1.2], [3, 14, 22, 1.1], [6, -3, 30, 1]]) k.palm(a + s, u, y, { k: z });
  // the cave, open to the sky in the middle: [where, how wide]
  const R = curve([[a, 8.8], [a + 28, 11.4], [a + 33, 12.4], [a + 50, 12.6], [a + 70, 11.4], [a + 89, 9.2]]), o = { color: BLUE, r: R };
  k.cave(a + 2, a + 23, 1.2, o); k.cave(a + 50, a + 87, 1.2, o);
  lagoon(k, a - 2, a + 92, -15, 15, { y: -2.4, color: '#a8fff4', emissive: '#2f8f98', nm: 'glowing water' }); land(k, rows(a + 92, b - 1, [], { wide: 3 }), [-19, -16, -13, -6, 0, 6, 13, 16, 19], () => -2.4, { color: C.pale, tint: (s, u) => [[COLOR.deep, smooth((Math.abs(u) - 13) / 6)]], nm: 'lagoon floor' }); k.swim(a - 2, b, -13, 13);
  k.fence(a, b, -1, { u: [[a, 6.2], [a + 6, 6.6], [a + 20, 8.4], [a + 27, 9.8], [a + 32.6, 10.2], [a + 34.2, 14.4], [a + 39.6, 14.4], [a + 41.4, 11.4], [a + 45, 11.4], [a + 52, 10], [a + 58, 8.6], [a + 62, 7.8], [a + 75, 7.6], [a + 84, 7], [a + 91, 7], [a + 96, 9], [a + 99, 12], [b, 13]] });
  k.fence(a, b, 1, { u: [[a, 6.2], [a + 6, 6.6], [a + 20, 8], [a + 27, 7.6], [a + 33, 9.6], [a + 52, 9.8], [a + 62, 8.8], [a + 74, 8.4], [a + 83, 6.8], [a + 91, 7], [a + 96, 9], [a + 99, 12], [b, 13]] });

  k.checkpoint(a - 5.4, -2, 2.38, 'The Blue Grotto'); k.checkpoint(b - 3, -2, 2.43, 'Crab Town'); // (one before the cave, one in the sun behind it)

  // stones to the island under the hole in the roof
  const wet = { body: DEEP }; step(k, a + 18.6, -.6, 1.6, 4.3, 4.3, wet); step(k, a + 25.9, .9, 1.7, 4.1, 4.1, wet); step(k, a + 35.6, -.4, 1.8, 9.4, 9, { ...wet, nm: 'island' }); k.y(a + 13, 1.9); k.y(a + 19, 1.6); k.y(a + 26, 1.7); k.y(a + 32, 1.8); k.y(a + 40, 1.8);
  k.palm(a + 33.4, 3.2, 1.7, { k: 1, turn: 60, trunk: true }); k.greens(a + 32.6, a + 34.8, 2.7, 3.9, 1.8, { n: 3 }); // (on the near side and to the right: he waits for the raft at the far end, and his lens is nine metres behind him)
  for (const [s, u, w, h, turn, color] of [[24.4, -21.4, 17, 28, 80, BLUE2], [46.8, -19.6, 22, 29, 100, BLUE2], [36, -22.4, 32, 33, 90, BLUE], [30, 14.6, 13, 27, -86, BLUE], [40.5, 15.2, 14, 29, -96, BLUE2], [51.5, 15.4, 13, 26, -84, BLUE], [54, -15.6, 12, 26, 90, BLUE]]) k.model('sunnycliff', a + s, u, -4, [w, h, 9], { turn, color, nm: 'wall of the light well' });
  for (const [s, u, z] of [[25, -21, 1.2], [46.4, -19.4, 1.4], [35, 16, 1.3], [46, 16, 1]]) k.palm(a + s, u, 22.4, { k: z }); for (const [s, u, turn] of [[36, 11.6, -90], [45.5, 11.8, -96], [44.6, -15.2, 90]]) k.model('bayvine', a + s, u, 9.5, [4.4, 11, 1.8], { turn, color: COLOR.vine, nm: 'hanging vine' });
  // the light that falls through the hole in the roof: on the island, and on the water round it
  loft(k, [[3.5, 1.86, 0], [2.7, 26, 2.4]].map(([r, y, lean]) => Array.from({ length: 16 }, (_, i) => { const e = i / 16 * 2 * PI; return k.p(a + 34.8 + lean + cos(e) * r, .5 + sin(e) * r, y); })), { caps: false, flat: false, color: '#fff1c4', opacity: .14, emissive: '#94844e', castShadow: false, nm: 'shaft of light' });
  patch(k, a + 34.8, .5, 1.83, 3.3, { color: '#fff6dc', emissive: '#4a432c', nm: 'light on the island' }); patch(k, a + 36, .6, -2.3, 11, { color: '#e4fffa', emissive: '#58b8b8', nm: 'light in the water' });
  // behind the white fall there is something
  k.model('custardgorgecliff', a + 35.6, -14.6, 9.8, [31, 6.6, 12.4], { turn: 90, color: BLUE2, nm: 'shelf over the fall' }); step(k, a + 36.6, -11.6, 1.8, 7.4, 9, { ...wet, foam: false, nm: 'ledge behind the fall' });
  cascade(k, a + 36.6, -8.3, SEA, 15, 6.6, { out: .8, spread: 1.12, strands: [[0, .3], [.36, .41], [.5, .54], [.64, 1]], burst: 7 });
  for (const [s, u, d] of [[42.8, -10, 3.5], [46.8, -8.8, 3.5], [51.2, -7.8, 3.5], [56.5, -6.6, 4]]) step(k, a + s, u, 1.5, 3.5, d, wet);

  step(k, a + 96.4, -7, .7, 3.6, 3.6, { body: '#857363' }); step(k, a + 99.6, 7.4, 1, 3, 3, { body: '#857363' }); // (and out of the water beside the last boards)

  // rafts: the first hardly leaves its place, the second does
  raft(k, a + 45.1, 0, .7, { amp: 1.1 }); raft(k, a + 52.1, 0, .7, { amp: 2.8, phase: 1.6 }); k.y(a + 45, .8); k.y(a + 52, .8);
  // boards: over to the right, over to the left (he steers on the deck he stands on, and jumps the way he runs), and long, out into the sun
  for (const [s0, s1, y, o] of [[57.1, 65.6, 1.6, {}], [68.6, 74.6, 1.8, { u: 2.4, w: 4.4 }], [77.6, 85.2, 2, { u: -2.2, w: 4.6 }]]) { boards(k, a + s0, a + s1, y, { base: -3, ...o }); full(k, a + s0, a + s1, y, o); } k.pennants(a + 84.9, 2, { u: -2.2, w: 4.6 }); boards(k, a + 90.4, b + 14, [[a + 90.4, 2], [a + 98, 2.2], [b, 2.6]], { base: -3, low: true });

  const inside = [[a + 7.5, -11.4, 9, 19, 84, BLUE2], [a + 15.6, -12, 9, 21, 96, BLUE2], [a + 8.5, 11.4, 10, 20, -92, BLUE2], [a + 17.4, 12, 9, 22, -84, BLUE2], [a + 75, 11.8, 9, 19, -98, BLUE2], [a + 27, 11.4, 9, 20, -50, BLUE2], [a + 62, -11.6, 9, 20, 80, BLUE2], [a + 74, -11.4, 8, 18, 70, BLUE], [a + 66, 12.4, 9, 20, -80, BLUE], [a + 83, 10.6, 7, 18, -80, BLUE2], [a + 84.6, -10.8, 7, 18, 80, BLUE2], [a + 56.6, 13, 10, 21, -88, BLUE2]]; for (const [s, u, w, h, turn, color] of inside) k.model('sunnycliff', s, u, -4, [w, h, 7], { turn, color, nm: 'rock in the cave' });
  k.model('crownstalactitevault', a + 14.6, 0, 10.6, [21, 7, 15], { color: BLUE2 }); k.model('crownstalactitevault', a + 66, 0, 10.8, [24, 7, 16], { color: BLUE2, turn: 180 });
  k.model('custardgorgecliff', a + 68.5, 0, 17, [34, 7, 33], { color: BLUE2, nm: 'rock over the cave' }); // (the cave's own roof has hair-thin cracks: through them he sees this, not the sky)
  // the window, dark from inside, and its bright outside
  k.model('treehousecavearch', a + 87.5, 0, -3.4, [28, 18, 7], { color: BLUE2, nm: 'the bright window' });
  for (const [s, u, w, h, turn] of [[93, -19, 15, 25, 168], [93, 19, 15, 22, 192], [102, -23, 15, 23, 96]]) k.model('sunnycliff', a + s, u, -3, [w, h, 9], { turn, color: s > 100 ? COLOR.rock2 : COLOR.rock, nm: 'headland' }); k.model('custardgorgecliff', a + 89, 0, 13.4, [36, 9, 10], { color: BLUE2, nm: 'rock over the window' }); k.model('treehousecavearch', a + 93, 0, -3.6, [42, 27, 6], { color: COLOR.rock2, nm: 'headland' });
  // the foot of the walls: a bank of worn rock that runs down into the water, in folds, and low where the cave is open (else it buries what lies behind the fall), but not before the bore has ended: its cut edge would show; at the mouth it comes out of the wall, already blue
  const bank = curve([[-1.4, 6.8], [-.3, 5.4], [.8, 3.6], [1.5, 1.9], [2.1, .4], [2.8, -.9], [3.8, -2.6]]), low = (s, side) => mix(1, .26, smooth((s - a - (side < 0 ? 23 : 31.2)) / 2) * (1 - smooth((s - a - 48) / 3)));
  for (const side of [-1, 1]) land(k, rows(a + 3, a + 86, [], { wide: 2.2 }), [-1.4, -.3, .8, 1.5, 2.1, 2.8, 3.8].map(d => s => side * (R(s) * .94 - d)).sort((p, q) => p(a + 9) - q(a + 9)), (s, u) => { const y = bank(R(s) * .94 - Math.abs(u) + 3.6 * (1 - smooth((s - a - 4.4) / 4.4)) - .3 * Math.sin(s * .5 + side) - .34 * Math.sin(s * 1.3 + side * 2)); return y > 0 ? y * low(s, side) * (1 + .2 * Math.sin(s * .62 + side * 2)) : y; }, { solid: false, color: BLUE2, tint: (s, u, y) => [['#8fd8e0', .6 * smooth((-.6 - y) / 1.2)], [DEEP, y > -.6 && y < 1 ? .6 * smooth((s - a - 5) / 6) : 0]], nm: 'foot of the wall' });
  // and a sill of rock under the window, where the blue water ends and the bright begins
  land(k, rows(a + 85, a + 96, [], { wide: 1.1 }), [-9, -7.4, -5.8, -4.2, -2.6, -1, .6, 2.2, 3.8, 5.4, 7, 9], (s, u) => -3 + 1.55 * smooth(1.25 - Math.abs(s - a - 90.6 - .8 * Math.sin(u * .6) - .5 * Math.sin(u * 1.7 + 1)) / (3.3 + .7 * Math.sin(u * 1.1 + 2))) + .16 * Math.sin(s * 2.1 + u), { solid: false, color: DEEP, tint: s => [['#a8967c', smooth((s - a - 88) / 5)]], nm: 'sill of the window' });

  // what he meets: four crates behind the fall, two after the rafts, two and a crab out in the sun
  for (const [s, u] of [[34.6, -12.6], [35.8, -12.9], [37, -12.9], [38.2, -12.6]]) k.crate(a + s, u, 1.8); k.crate(a + 62.6, -2.1, 1.6); k.crate(a + 63.8, -2.1, 1.6); k.crate(a + 96.4, 2.2, 2.17); k.crate(a + 97.6, 2.2, 2.2); k.enemy('grunt', a + 98.6, -.8, 2.24, { range: 1.6 });
  k.side('through the white fall', [a + 33, -1, 1.8], [{ do: 'run', s: a + 33, u: -3.1 }, { do: 'hop', s: a + 34.8, u: -4, to: a + 36.2, u1: -10, y: 1.8 }, { do: 'run', s: a + 38, u: -11.4 }, { do: 'hop', s: a + 40, u: -11, to: a + 42.6, u1: -10, y: 1.5 }, { do: 'hop', s: a + 44.2, u: -9.6, to: a + 46.6, u1: -8.9, y: 1.5 }, { do: 'hop', s: a + 48.2, u: -8.5, to: a + 51, u1: -7.8, y: 1.5 }, { do: 'hop', s: a + 52.8, u: -7.5, to: a + 55.6, u1: -6.8, y: 1.5 }, { do: 'hop', s: a + 57.6, u: -5.9, to: a + 61, u1: -1.8, y: 1.6 }]);
}, route(k, a, b) {
  short(k, a + 13, a + 18, 1.6, { u1: -.6 }); short(k, a + 20.7, a + 25.4, 1.7, { u: -.6, u1: .9 }); short(k, a + 27.9, a + 32.6, 1.8, { u: .9, u1: -.2 }); k.run(a + 39.6);
  k.do({ do: 'raft', s: a + 40, to: a + 45.1, nm: 'raft' }); k.do({ do: 'raft', s: a + 47.1, to: a + 52.1, nm: 'raft', from: 'raft' }); k.do({ do: 'off', s: a + 54.1, to: a + 58.6, y: 1.6, from: 'raft' });
  k.run(a + 65.6, 1.2); short(k, a + 65.6, a + 70.2, 1.8, { u: 1.2, u1: 2.2 }); k.run(a + 74.6, .8); short(k, a + 74.6, a + 79.2, 2, { u: .8, u1: -1.6 }); k.run(a + 85.2, -1.9); k.hop(a + 85.2, a + 91.2, 2, { u: -1.9, u1: -1.7 }); k.run(b - 3);
} };
