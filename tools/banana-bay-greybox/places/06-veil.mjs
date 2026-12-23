// The Veil: a green gorge full of falling water. Three climbs, and between them two leaps through the falls; behind the last one is a room.
// The beat:  LONG through the gate, rest · S · S · net UP · leap through the thin veil · a fishing net between two spouts throws him UP · LONG through the white fall · the room behind the water · ladder UP into the light
// Beside it: a niche behind the white water on the left of the first storey. A miss: under each leap hangs a net that throws him up again.
import { COLOR, r3, mix, smooth, rand } from '../coast.mjs';
import { C, W, ring, skin, mouth, sin } from '../sea.mjs';
import { slab, frame, lump } from '../shapes.mjs';
import { BAY, net, patches, quay } from './04-village.mjs';

/** Heavy water: each of `runs` goes from one place to another ([s, u] each), a sheet of blue with white tongues running down before it, bent `out` ([along, across]) as it falls. All in one piece. */
function white(k, runs, y0, y1, { out = [-1.2, 0], opacity = .96, nm = 'the great fall' } = {}) {
  const own = k.seed++, m = 8, back = [], tongues = [], far = Math.hypot(...out), foam = (c, t) => c.map(v => mix(v, 1, .85 * smooth((t - .82) / .18)));
  runs.forEach(([A, B], r) => {
    const wide = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.round(wide / .9)), many = Math.max(2, Math.round(wide * 1.5)), R = (...q) => rand(own, r, ...q);
    const at = (e, t, on = 0) => { const f = Math.sqrt(t) + on / far; return k.p(mix(A[0], B[0], e) + out[0] * f, mix(A[1], B[1], e) + out[1] * f, mix(y1, y0, t)); }, rows = Array.from({ length: m + 1 }, (_, j) => j / m);
    back.push([rows.map(t => Array.from({ length: n + 1 }, (_, i) => at(i / n, t))), (j, i) => foam([.05, .4, .62].map(v => v * (.75 + .5 * R('b', i))), j / m)]);
    for (let i = 0; i < many; i++) {
      const e = (i + .5 + (R(i) - .5) * .8) / many, half = mix(.1, .34, R(i, 1)), whole = R(i, 2) < .55, t0 = whole ? 0 : R(i, 3) * .45, t1 = whole ? 1 : mix(.6, 1, R(i, 4)), on = .1 + .3 * R(i, 5), tone = [[1, 1, 1], [.8, .94, 1], [.36, .7, .86]][Math.floor(R(i, 6) * 3)];
      tongues.push({ on, skin: [rows.map(q => { const t = mix(t0, t1, q), w = Math.min(half * (1 + .5 * t) * Math.min(1, (t0 ? 0 : 1) + q * 5) * Math.min(1, (t1 < 1 ? 0 : 1) + (1 - q) * 3) + .01, wide * Math.min(e, 1 - e) + .06) / wide; return [at(e - w, t, on), at(e + w, t, on)]; }), j => foam(tone, mix(t0, t1, j / m))] });
    }
  });
  return patches(k, [...back, ...tongues.sort((a, b) => a.on - b.on).map(q => q.skin)], { opacity, emissive: '#8ba6b1', castShadow: false, nm });
}
/** Thin strands of water, one at each [s, u]. */
const strands = (k, list, y0, y1, { opacity = .5, nm } = {}) => patches(k, list.map(([s, u], i) => [Array.from({ length: 7 }, (_, j) => [-1, 1].map(q => k.p(s - 1.2 * Math.sqrt(j / 6), u + q * (.07 + .05 * (i % 2) + .05 * j / 6), mix(y1, y0, j / 6)))), '#ffffff']), { opacity, emissive: '#c3dbe4', castShadow: false, nm });
/** A curtain across the way that parts in the middle: he goes through between thin strands and sees where he lands. */
const curtain = (k, s, half, gap, y0, y1, { opacity, thin, nm } = {}) => { white(k, [-1, 1].map(q => [[s, q * gap], [s, q * half]]), y0, y1, { opacity, nm }); strands(k, [-.74, -.3, .18, .66].map(u => [s, u * gap]), y0, y1, { opacity: thin, nm }); };
/** Round logs, each from one point to another, `r` thick. */
const logs = (k, list, nm) => patches(k, list.map(([A, B, r], i) => { const d = B.map((v, q) => v - A[q]), n = Math.hypot(d[0], d[2]), x = [-d[2] / n, 0, d[0] / n]; return [[0, .33, .67, 1].map(t => Array.from({ length: 9 }, (_, j) => { const e = j / 8 * Math.PI * 2, q = r * (1.12 - .24 * t) * (1 + .06 * rand(i, j % 8, t)); return A.map((v, w) => v + d[w] * t + (x[w] * Math.cos(e) + (w === 1) * Math.sin(e)) * q); })), COLOR.trunk]; }), { nm });
/** A deck high up between the walls of the gorge, on two logs wedged from rock to rock: the pool under it stays open. */
function wedged(k, s0, s1, y, { wall = 11, ...more } = {}) {
  W(k, s0, s1, y, { w: 7, posts: false, ...more });
  logs(k, [s0 + 1.3, s1 - 1.3].flatMap((s, i) => [[k.p(s, -wall, y - .6 - i * .5), k.p(s, wall, y - 1.1 + i * .5), .34], ...[-1, 1].map(q => [k.p(s, q * wall, y - 5.4), k.p(s, q * 2.4, y - .9), .2])]), 'wedged logs');
}
/** A net under a leap, close before a wall at `s1`: he is thrown up along the wall. It lies on the water, and below it is solid: a swimmer hops onto it instead of diving under it. */
function safety(k, s1, up) {
  net(k, s1 - 1.45, 0, -.2, { w: 7, d: 3, up, tall: 1.5, held: 1 }); k.add({ t: 'platform', p: k.p(s1 - 1.45, 0, -1.68), s: [6.8, 2.6, 2.8], yaw: k.yaw(s1 - 1.45), invisible: true, edgeGrinding: false, nm: 'under the net (solid)' });
}
/** Bars from `y0` to `y1`, `w` wide, that nobody gets through, and light falls through them. */
function bars(k, s, y0, y1, w) {
  k.beams(Array.from({ length: 6 }, (_, i) => (i / 5 - .5) * (w - .6)).map(u => [k.p(s, u, y0), k.p(s, u, y1), .13]), { nm: 'bars behind the net' }); k.add({ t: 'platform', p: k.p(s + .05, 0, (y0 + y1) / 2), s: [w, r3(y1 - y0 - .1), .3], yaw: k.yaw(s), invisible: true, edgeGrinding: false, nm: 'bars behind the net (solid)' });
}
/** A cargo net from deck to deck, as wide as they are: whoever comes takes hold of it, and whoever jumps off it again falls against the bars and not through it. */
function climb(k, s, y0, y1, w = 7) { k.net(s, 0, y1, y1 - y0 - .1, w); bars(k, s + .1, y0 - .2, y1 - .1, w); }
/** Where heavy water lands: a heap of foam, [s, u, how wide] each, on the height `y`. */
const spray = (k, y, list) => list.forEach(([s, u, w], i) => lump(k, frame(k, s, u, y), [0, .1, 0], [w, w * .55, w * .8], { color: C.foam, rough: .12, n: 10, m: 6, seed: i, castShadow: false, nm: 'spray' }));

export default { id: 'veil', name: 'The Veil', spine: [[8, 0], [16, -28], [12, 0], [12, -17], [47, 0]], parts(k, a, b) {
  const y = 2.5;
  mouth(k, a + 4.6, y, { left: 40, right: 24, h: 34, gap: 16, clear: 12, deep: 9, lintel: 15, sink: 6 });
  skin(k, a, a + 61, [[a, -20], [a + 14, -16]], [[a, 20], [a + 14, 16]], (s, u) => BAY.y(s)(u), { cuts: 7, step: 5, color: C.pale, nm: 'lagoon floor' }); k.swim(a - 2, a + 60.6, [[a - 2, -15], [a + 24, -12]], [[a - 2, 14], [a + 24, 10]]);
  k.fence(a + 1, b + 6.2, -1, { u: [[a + 1, 12], [a + 5, 7.4], [a + 12, 8.4], [a + 24, 9.4], [a + 31, 9.8], [a + 32.4, 11.8], [a + 39.6, 11.8], [a + 41, 10], [a + 48, 8.2], [b, 7.8], [b + 6.2, 6]] }); k.fence(a + 1, b + 1.6, 1, { u: [[a + 1, 11], [a + 5, 7.4], [a + 12, 8], [a + 30, 7.8], [b, 8.2]] });
  k.cliff(a + 12, b + 2, { u: [[a + 12, 17], [a + 24, 11], [a + 36, 13], [a + 48, 9.5], [b, 9]], h: [[a + 12, 30], [a + 40, 36], [b, 32]], base: -3, green: 1 }); k.cliff(a + 49.5, b + 2, { side: 1, u: 9.4, h: [[a + 49, 29], [b, 26]], base: -3, back: false, green: 1 });
  k.cliff(a + 21, a + 42, { side: 1, u: [[a + 21, 9.2], [a + 42, 9.6]], h: [[a + 21, 5], [a + 30, 5.4], [a + 33, 9], [a + 42, 10]], base: -3, back: false, green: 0, nm: 'broken wall' }); // (here the wall on the right has fallen: the open sea lies beyond, and he sees it from the net on)
  quay(k, a + 1.7, a + 12, y, { w: 7 }); quay(k, a + 15.2, a + 20.8, y, { w: 7 }); quay(k, a + 23.8, a + 31, y, { w: 7 }); k.crates(a + 8, 2.6, y, 2);
  // the first storey: a leap through a thin veil from an old flume
  wedged(k, a + 31, a + 40.5, 7.8); wedged(k, a + 44.1, a + 46.6, 7.8); climb(k, a + 31, 2.5, 7.8); safety(k, a + 44.1, 9.5); k.add({ t: 'platform', p: k.p(a + 44.34, 0, 2.4), s: [6.6, 10.2, .4], yaw: k.yaw(a + 44.3), tex: 'solid', color: COLOR.board2, edgeGrinding: false, nm: 'planks behind the net' }); // (whoever jumps short falls into the net, and whoever swims hops onto it)
  k.beams([[k.p(a + 42.2, -13, 24), k.p(a + 42.2, 6, 22.4), .5], [k.p(a + 43.6, -13, 24), k.p(a + 43.6, 6, 22.4), .5]], { nm: 'old flume' }); curtain(k, a + 43.2, 4.6, 1.7, -.4, 22.2, { opacity: .7, thin: .45, nm: 'the thin veil' }); ring(k, a + 42.4, 0, 9, 4, { wide: 1.6 });
  // the second: a fishing net between two spouts throws him up, and the long leap into the white
  wedged(k, a + 53.6, a + 61.5, 13, { w: 8.4 }); net(k, a + 50.2, 0, 6.6, { w: 6.4, d: 6.8, up: 8.9, held: 1, tall: 1.9 }); bars(k, a + 53.8, 5.4, 12.7, 6.4); k.pennants(a + 61.5, 13, { w: 8.4 }); white(k, [-1, 1].map(q => [[a + 53.3, q * 4.7], [a + 53.3, q * 6.2]]), -.4, 25, { nm: 'spout' });
  const wet = { color: C.wet, side: C.wet2, note: false }; slab(k, a + 60.6, a + 67.4, s => -9.4, s => 9.4, (s, u) => 5.2 + sin(u * 1.1 + s) * .06, { ...wet, deep: 7.4, rag: 0, nm: 'wet ledge' }); safety(k, a + 60.6, 7); k.face(a + 60.6, 1, 5.2, { w: 18.8, deep: 6.4, foot: -2, seen: false, nm: 'wet ledge' }); // (so low that the lens sees him from under the deck he fell from)
  slab(k, a + 66.7, a + 75.6, s => -8, s => 8, (s, u) => 13 + sin(u * .9 + s) * .05, { ...wet, deep: 8.7, rag: .4, nm: 'room behind the water' }); net(k, a + 65.3, 0, 5.5, { w: 5.4, d: 2.8, up: 9.1, foot: 4.8, tall: 1, held: 1 }); k.face(a + 66.7, 1, 13, { w: 16, deep: 8.8, foot: 4.6, seen: false, nm: 'room behind the water' }); k.face(a + 75, 1, 17.6, { w: 24, deep: 2.4, foot: 12.4, seen: false, nm: 'cliff top' });
  k.model('sunnycliff', a + 65.3, -.6, 26, [31, 6, 5], { color: C.wet, nm: 'rock bridge over the great fall' }); curtain(k, a + 63.2, 9, 3.9, 5.2, 28); spray(k, 5.2, [[a + 61.8, -7.4, 3.2], [a + 61.9, -4.9, 2.6], [a + 61.9, 4.8, 2.6], [a + 61.8, 7.3, 3.2]]); /* (so wide and so near the boards that the water never hangs between him and the lens while he looks round in the room) */ white(k, [-1, 1].map(q => [[a + 60.7, q * 4.2], [a + 60.7, q * 7.6]]), -.4, 5.2, { out: [-.5, 0] });
  k.crates(a + 71.4, 4.4, 13, 2, 2); k.model('crowntreasurehoard', a + 71.6, -5, 13, [3, 2.2, 2.4], { turn: 40, color: C.yellow, nm: 'gold behind the water' });
  // out on top: grass, palms, and the drop on the other side
  slab(k, a + 75, a + 77.6, s => -13, s => 13, s => s < a + 76 ? 17.66 : 17.4, { color: COLOR.turf, side: COLOR.rock2, deep: 21, rag: .3, note: false, nm: 'cliff top' }); k.ladder(a + 75, 1.2, 17.66, 4.7); k.y(a + 75.2, 17.6); for (const [s, u, y0, w, h, d] of [[a + 75.6, -5.9, 12.6, 7.6, 5.9, 2.6], [a + 75.8, 6.4, 12.6, 7, 5.6, 2.6]]) k.model('sunnycliff', s, u, y0, [w, h, d], { color: C.wet, nm: 'back wall' }); for (const q of [-1, 1]) k.model('sunnycliff', a + 71, q * 9, 11.6, [10, 8.6, 3], { turn: q * -90, color: C.wet2, nm: 'side wall' });
  W(k, a + 79, b + 3, 17.74, { base: 15.6, w: 6, ends: [0, 1], s: [1, .03, 1], supports: false, scaffold: false }); k.checkpoint(a + 88, -2, 17.74, 'Over the Veil'); // (so thin that the boards get no side walls: those push whoever steps down beside them along the whole deck)
  k.model('treehousecavearch', a + 36, -11.4, 7, [7.4, 6.4, 5.4], { turn: 90, color: COLOR.rock2, nm: 'niche' }); k.model('crowntreasurehoard', a + 36, -12.2, 7.8, [3, 2.2, 2.4], { turn: 90, color: C.yellow, nm: 'gold behind the water' }); white(k, [[[a + 33.8, -8.6], [a + 38.2, -8.6]]], 7.8, 27, { out: [0, .8], nm: 'side fall' }); white(k, [[[a + 34.2, -6.2], [a + 37.8, -6.2]]], -.4, 7.7, { out: [0, .7], nm: 'side fall' }); white(k, [[[a + 23.8, -10.5], [a + 25.4, -10.5]], [[a + 27.2, -10.3], [a + 28, -10.3]]], -.4, 27, { out: [0, .8], nm: 'side fall' }); k.shelf(a + 36, -8.8, 7.8, { w: 6.6, d: 5 }); k.add({ t: 'platform', p: k.p(a + 36, -9.2, 2.6), s: [4.4, 9.4, 6], yaw: k.yaw(a + 36), invisible: true, edgeGrinding: false, nm: 'rock shelf (solid)' }); k.crates(a + 34.4, -9.6, 7.8, 2); k.crate(a + 38, -9.8, 7.8);
  k.greens(a + 14, a + 58, -9.5, -7.4, -.6, { n: 9 }); k.greens(a + 14, a + 58, 7.4, 9.5, -.6, { n: 9 }); for (const [s, u, h] of [[a + 46, 7.6, 11], [a + 55, -7.6, 15], [a + 70, 7.6, 16.6], [a + 72, -7.6, 15]]) k.model('bayvine', s, u, h, [3.6, 7, 2], { turn: u > 0 ? -90 : 90, color: COLOR.vine, nm: 'hanging vine' });
}, route(k, a, b) {
  k.side('The niche behind the water', [a + 32.6, 0, 7.8], [{ do: 'run', s: a + 34.6, u: -2.4 }, { do: 'hop', s: a + 35.6, to: a + 36, y: 7.8, u: -3.1, u1: -8.4 }, { do: 'hop', s: a + 37.4, to: a + 38.2, y: 7.8, u: -6.6, u1: -1.6 }, { do: 'run', s: a + 40, u: 0 }]);
  k.side('Up again from the thin veil', [a + 40, 4.6, -.36], [{ do: 'out', s: a + 45.6, u: 1.4, y: 7.8 }, { do: 'run', s: a + 50, u: 0 }]);
  k.side('Up again from under the net', [a + 50, -4.6, -.36], [{ do: 'out', s: a + 60.9, u: 0, y: 5.2 }, { do: 'springs', s: a + 63.6, jump: 'tap', pads: [[a + 65.3, 0]], to: a + 68.6, y: 13, u: 0, u1: 0 }, { do: 'run', s: a + 72, u: 1 }]);
  const y = 2.5; k.run(a + 11.4); k.hop(a + 12, a + 16.8, y); k.hop(a + 20.8, a + 25.4, y); k.climb(a + 31, 0, 7.8); k.run(a + 40); k.hop(a + 40.5, a + 45.6, 7.8); k.springs(a + 46.6, [[a + 48.8, 0]], a + 56, 13, { jump: false }); k.hop(a + 61.5, a + 68.6, 13); k.run(a + 72, .8); k.climb(a + 75, 1.2, 17.6); k.run(a + 90);
} };
