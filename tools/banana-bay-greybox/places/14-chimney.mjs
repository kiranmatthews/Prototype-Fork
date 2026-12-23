// doorstep · S · the sea throws him up · S S (or left through the white water: the life) · it throws him higher, out of a hollow nobody runs past · rest and a crab · the window
// A violet shaft that the sea breathes in. Nobody dies in here: whoever drops lands in the pool, and the pool has a small spout of its own that throws him back up onto the great one.
import { COLOR, curve, r3 } from '../coast.mjs';
import { W, ring, stone, blowhole, beam, rocks, veil, wall, mouth, fall, pond, lathe } from '../sea.mjs';
const V = { color: '#8f7d9c', color2: '#75668a' }, PALE = '#e6d6ea', w0 = 9.8, GREAT = 61.65; // (w0: how high the pool stands; GREAT: where the great spout is)

/** A violet crystal, six-sided, leaning a little: [how thick, how tall]. */
const crystal = (k, s, u, y, r, h, lean) => lathe(k, s, u, y, [[r * .8, 0], [r, h * .2], [r * .82, h * .74], [.04, h]], { n: 6, wob: .08, lean, color: '#c3a5f2', emissive: '#5b3a9c', flatShading: true, castShadow: true, nm: 'violet crystal' });
/** The unseen solid body of a round rock that stands in the pool: the outline of its top `cap`, from `low` up to `y`. (An outlined platform is only a floor: he would swim into it.) `lid`: closed at top and bottom, for an outline without notches. */
function body(k, cap, y, low, lid = true) {
  const n = cap.pts.length, v = cap.pts.flatMap(([x, z]) => [x * .98, 0, z * .98, x * .98, y - low, z * .98]).map(r3), ix = [];
  for (let i = 0; i < n; i++) { const p = i * 2, q = (i + 1) % n * 2; ix.push(p, q, p + 1, q, q + 1, p + 1); if (lid && i > 1) ix.push(1, p - 1, p + 1, 0, p, p - 2); }
  k.add({ t: 'mesh', p: [cap.p[0], low, cap.p[2]], vertices: v, indices: ix, tex: 'solid', color: COLOR.rock, invisible: true, solidSides: true, edgeGrinding: false, nm: 'rock (solid)' });
}

export default { id: 'chimney', name: 'The Chimney', spine: [[12, 0, 'The doorstep under the falls'], [12, 0], [34, -30], [15, 0], [22, 0, 'The window over the sea']], parts(k, a, b) {
  const y0 = 11.6, top = 24, half = curve([[a, 6], [a + 22, 8], [a + 34, 14], [a + 70, 13]]);

  // the face of the cape with a hole in it, the shaft behind it, and high up in its far wall the way out
  mouth(k, a + 2, y0, { left: 60, right: 60, h: 40, gap: 13, clear: 10.5, lintel: 18, sink: 15, green: 0 }); for (const [s, u, y, r, h, x] of [[.4, -5.5, 8.4, 1.15, 8.4, .1], [1.6, -4.3, 8.4, .7, 4.4, -.16], [.4, 5.6, 8.4, 1.05, 7.4, -.12], [1.8, 4.4, 8.4, .75, 5, .14]]) crystal(k, a + s, u, y, r, h, [x, 0]); k.cave(a + 3, a + 22, y0, { r: [[a + 3, 7.4], [a + 22, 9.6]], color: V.color });
  for (const side of [-1, 1]) wall(k, a + 21, a + 74, { side, u: [[a + 21, 10], [a + 34, 13.5], [a + 60, 13], [a + 74, 9]], h: 36, base: 5, green: .25, step: 9.5, ...V });
  rocks(k, 'custardgorgecliff', [[a + 77, 0, 4, 36, 19.4, 13, 0, V.color2], [a + 82, 0, 35, 44, 12, 22, 0, V.color]]); mouth(k, a + 72, top, { left: 24, right: 24, h: 20, gap: 12, clear: 9.6, deep: 8, sink: 1, behind: false, ...V, green: 0 }); k.cave(a + 73, b + 1, top, { r: 7.4, color: V.color });

  // the pool: it spills over the doorstep into the sea, and nobody is washed out with it
  pond(k, a + 1.6, a + 61, s => -half(s) - 1.5, s => half(s) + 1.5, w0, { deep: 3, floor: '#e9d8ff', emissive: '#5b4a86' });
  const fence = (pts, y, h) => { const P = pts.map(([s, u]) => k.p(s, u, y)), o = P[0]; k.add({ t: 'coastwall', p: o, w: .6, rise: h, nm: 'edge of the course', pts: P.map(q => [r3(q[0] - o[0]), r3(q[2] - o[2])]) }); };
  for (const side of [-1, 1]) fence([...Array.from({ length: 16 }, (_, i) => [a + 1.4 + i * 4, side * (half(a + 1.4 + i * 4) - .7)]), [a + 66, side * 9.4], [a + 69.6, side * 5.6], [a + 84, side * 5.6], [b + 1, side * 5.6]], 6, 40); // along the pool, in at the far wall, and along the way out
  fence([[a + 1.4, -6], [a + 1.4, 6]], 6, 4.6); fence([[a + 69.6, -6], [a + 69.6, 6]], 6, 17.6);
  rocks(k, 'custardgorgecliff', [[a + 2.4, 0, w0 - 9, 17, 8.8, 5, 0, COLOR.rock2]]); veil(k, a + .1, 0, -.6, w0 + .1, 15, { opacity: .85, spread: 1.05, nm: 'waterfall' }); ring(k, a - 1.4, 0, 16.4, 4.4, { wide: 1.5 }); W(k, a - 4, a + 11, y0, { posts: false, w: 6 });

  // stones in the pool, tall ones for the second storey; round every spout a crater of rock
  const L = (s, u, y, w, d, lane = true) => { const cap = stone(k, a + s, u, y, { w, d, h: y - w0 + 3.4, rock: V.color2, cap: PALE, foam: false }); body(k, cap, y - .03, w0 - 2); ring(k, a + s, u, w * 1.06, d * 1.06, { y: w0 + .06 }); if (lane) { k.y(a + s - d / 2 + .5, y); k.y(a + s + d / 2 - .5, y); } };
  const spout = (s, u, y, up) => { blowhole(k, a + s, u, y, { up, w: 3.8, rock: false }); lathe(k, a + s, u, y - 2.6, [[4.1, 0], [3.3, 1.7], [2.75, 2.75], [2.1, 2.5]], { n: 12, wob: .16, color: V.color, castShadow: true, flatShading: true, nm: 'crater' }); };
  L(17.4, 0, y0 + .2, 6.4, 6); spout(27, 0, w0 + .6, 8);
  L(36.4, 0, 16.4, 9, 6); L(34, .3, 12.6, 11, 6.4, false); L(44.2, -2, 17.8, 5, 4.4); L(51.6, .6, 19.2, 5.4, 4.8);
  // a terrace right across the shaft: who falls short of the top falls no lower than this. (Low rocks stand before it and before the tall stone: one tap out of the water, one more up.)
  const cap = k.add({ t: 'platform', p: k.p(a + 63.5, 0, 15.85), s: [31, 1.5, 16], pts: k.turned([[-15.5, -2], [-15.5, 4], [-10.5, 7.2], [-6, 8], [7, 8], [11, 6.8], [15.5, 3], [15.5, -2], [11, -8], [2.9, -8], [2.9, 4.4], [-2.9, 4.4], [-2.9, -8], [-11, -8]], k.at(a + 63.5).h), tex: 'solid', color: '#c3abd0', edgeGrinding: false, nm: 'terrace top' });
  k.model('crowngrottofloor', a + 63.5, 0, w0 - 3, [32, 8.2, 17], { color: V.color2, nm: 'terrace' }); body(k, cap, 16.57, w0 - 2, false); L(55.7, -.6, 12.7, 18, 6.8, false); k.crates(a + 61, -7, 16.6, 2);
  blowhole(k, a + GREAT, 0, 15.6, { up: 10.8, w: 5.6, d: 4.8, rock: false }); // (in a hollow of the terrace right before the wall: whoever runs on drops a metre into it, and up he goes)
  k.shelf(a + 67.4, 0, top, { w: 6.8, d: 12, h: 8, cap: PALE }); k.components.at(-2).color = V.color; k.face(a + 64.2, 1, top, { w: 12.4, foot: w0 - 2, deep: 5.8, seen: false }); k.y(a + 65, top); k.y(b, top);

  // the quickest way back up for whoever fell off the second storey: a low rock before the tall stone, and a spout beside it
  L(46.6, 2.6, w0 + .5, 3.6, 3.2, false); spout(49, 7, w0 + .5, 9.4);

  // behind the white water: a ledge, wood, and a life
  L(43.6, -8.9, 17, 5, 5.6, false); veil(k, a + 40.2, -9, w0, 34, 5.4, { opacity: .55 }); rocks(k, 'sunnycliff', [[a + 48.6, -10, w0 - 2, 8, 24, 5, 14, V.color2], [a + 39.9, -11, 32.6, 11, 9, 3.6, 6, V.color]]); k.face(a + 46.7, 1, w0 + 22, { u: -10, w: 7, deep: 3.8, foot: w0 - 2, seen: false }); k.crate(a + 45, -9.6, 17, 'life'); k.crates(a + 43.4, -8.8, 17, 2);
  beam(k, a + 44, -9.4, w0, 44, 2.6, 1.8, [.03, 0]);

  // out through the rock: a floor of stone, somebody at home, and light at the end of it
  const side = curve([[a + 69, 5], [a + 73, 7.4]]); k.ground(a + 69, b + 2, s => -side(s), side, top - .06, { color: V.color2, cuts: 4, nm: 'cave floor', sand: false });
  rocks(k, 'custardgorgecliff', [[b - 8, 0, 14.6, 17, 9.2, 26, 0, V.color2]]); k.checkpoint(a + 73, -2.2, top, 'Out of the Chimney'); k.crates(a + 73, 2.6, top, 1, 2); k.enemy('grunt', a + 83, 0, top, { range: 2.2 }); k.crates(a + 87, -2.6, top, 2);
  W(k, b - 5, b + 4, top + .05, { posts: false, w: 10.6, nm: 'balcony' });

  fall(k, a + 56, -12, w0, 41, 5, { turn: 45 }); fall(k, a + 53, 12.4, w0, 41, 3.6, { turn: -45 }); // (turned to him: from the side they are only a white line)
  for (const [s, u, z] of [[14, -8, 1.6], [20, 8.6, 2], [31, -13.2, 2.4], [40, 14.6, 2.4]]) k.model('hollowglowfungus', a + s, u, w0 - .6, [2.1 * z, 2.2 * z, 1.8 * z], { turn: s * 50, color: '#f29ad0', nm: 'glowing sponge' });
}, route(k, a, b) {
  k.run(a + 10.6); k.hop(a + 11, a + 16.6, 11.8); k.run(a + 20); k.springs(a + 20.4, [[a + 27, 0]], a + 36, 16.4, { jump: true });
  k.hop(a + 39.4, a + 43.6, 17.8, { u1: -2 }); k.hop(a + 46.4, a + 50.8, 19.2, { u: -2, u1: .6 }); k.springs(a + 54, [[a + GREAT, 0]], a + 67.4, 24, { u: .6, jump: 'tap' }); k.run(b + 3);
  const tap = (s, u, y, nm) => { const [x, , z] = k.p(s, 0, 0); return { do: 'recipe', nm, s, frame: [x, z, k.at(s).h], steps: [{ do: 'mount', u, y }] }; }; // one tap at a face, forward held
  k.side('The life behind the white water', [a + 35, 0, 16.4], [{ do: 'run', s: a + 37.4, u: -3 }, { do: 'hop', s: a + 38.4, to: a + 42.4, y: 17, u: -3.6, u1: -8.4 }, { do: 'run', s: a + 44.6, u: -9.2 }, { do: 'hop', s: a + 45, to: a + 45, y: 17.8, u: -6.6, u1: -2.2 }]);
  k.side('Again after the first throw', [a + 28, 4, w0], [{ do: 'out', s: a + 32.2, u: 1.6, y: 12.6 }, tap(a + 33.4, 1.4, 16.4, 'the tall stone')]);
  k.side('Again by the small spout', [a + 42, 5, w0], [{ do: 'swim', s: a + 45.4, u: 6.8, within: 1 }, tap(a + 47.3, 7, 16.6, 'the small spout')]);
  k.side('Again by the rocks', [a + 47, -6, w0], [{ do: 'out', s: a + 54, u: -5, y: 12.7 }, tap(a + 55.5, -4.6, 16.6, 'the terrace'), { do: 'run', s: a + 57, u: -2.4 }, { do: 'springs', s: a + 59, pads: [[a + GREAT, 0]], to: a + 67.4, y: 24, u: -1.4, u1: 0, jump: false }]);
} };
