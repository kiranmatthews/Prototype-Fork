// doorstep · S · the sea throws him up · S S (or left through the white water: the life) · it throws him higher, out of a hollow nobody runs past · rest and a crab · the window
// A violet shaft that the sea breathes in. Nobody dies in here: whoever drops lands in the pool, and the pool has a small spout of its own that throws him back up onto the great one.
import { COLOR, curve, mix, rand, r3 } from '../coast.mjs';
import { W, ring, stone, blowhole, beam, rocks, veil, wall, mouth, fall, pond, lathe, sin, cos, PI } from '../sea.mjs';
import { frame, loft, lump } from '../shapes.mjs';
const V = { color: '#8f7d9c', color2: '#75668a' }, PALE = '#e6d6ea', w0 = 9.8, GREAT = 61.65; // (w0: how high the pool stands; GREAT: where the great spout is)

/** A violet crystal, six-sided, leaning a little: [how thick, how tall]. */
const crystal = (k, s, u, y, r, h, lean) => lathe(k, s, u, y, [[r * .8, 0], [r, h * .2], [r * .82, h * .74], [.04, h]], { n: 6, wob: .08, lean, color: '#c3a5f2', emissive: '#5b3a9c', flatShading: true, castShadow: true, nm: 'violet crystal' });
/** The unseen solid body of a round rock that stands in the pool: the outline of its top `cap`, from `low` up to `y`. (An outlined platform is only a floor: he would swim into it.) `lid`: closed at top and bottom, for an outline without notches. */
function body(k, cap, y, low, lid = true) {
  const n = cap.pts.length, v = cap.pts.flatMap(([x, z]) => [x * .98, 0, z * .98, x * .98, y - low, z * .98]).map(r3), ix = [];
  for (let i = 0; i < n; i++) { const p = i * 2, q = (i + 1) % n * 2; ix.push(p, q, p + 1, q, q + 1, p + 1); if (lid && i > 1) ix.push(1, p - 1, p + 1, 0, p, p - 2); }
  k.add({ t: 'mesh', p: [cap.p[0], low, cap.p[2]], vertices: v, indices: ix, tex: 'solid', color: COLOR.rock, invisible: true, solidSides: true, edgeGrinding: false, nm: 'rock (solid)' });
}
/** Several shapes in one part: whatever `draw` lofts comes out as one mesh. */
export function one(k, draw, more) {
  const v = [], ix = []; let o; draw({ add: c => { o ??= c.p; const m = v.length / 3; c.vertices.forEach((q, i) => v.push(r3(q + c.p[i % 3] - o[i % 3]))); ix.push(...c.indices.map(i => i + m)); } });
  return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', edgeGrinding: false, ...more });
}
/**
 * A table of rock high over the pool: a broad cap on a leg. (Whole pillars stood here, and whoever fell in behind one saw nothing but rock: the lens follows him low over the water. Now he is seen under the cap.)
 * `leg`: [how far behind the middle, how far right of it at the top and at the foot, half as wide, half as deep, from what height]; `sq` under 1: squarer
 */
function table(k, s, u, y, w, d, [ds, u1, u0, rw, rd, foot], sq = 1) {
  const own = k.seed++, n = sq < 1 ? 20 : 14, q = Array.from({ length: n }, (_, i) => sq < 1 ? .98 + rand(own, i) * .04 : .94 + rand(own, i) * .12), F = frame(k, s, u, 0), g = v => Math.sign(v) * Math.abs(v) ** sq, P = (r, h, x = w / 2, z = d / 2, c = 0, b = 0) => Array.from({ length: n }, (_, i) => { const e = i / n * 2 * PI; return F([c + g(cos(e)) * x * q[i] * r, h, b + g(sin(e)) * z * q[i] * r]); });
  const leg = r => [[0, 1.4], [.3, 1.08], [.72, 1], [1, 1.35]].map(([t, z]) => P(z * r, mix(foot, y - 1.15, t), rw, rd, mix(u0, u1, t), ds));
  one(k, m => { loft(m, [P(.98, y - .22), P(1.03, y - .5), P(.97, y - .95), P(.7, y - 1.35), P(.3, y - 1.5)]); loft(m, leg(1)); }, { color: V.color2, flatShading: true, doubleSided: true, solid: false, nm: 'stone table' });
  one(k, m => { loft(m, [P(.98, y - .03), P(.98, y - 1.25)]); loft(m, leg(.94)); }, { color: COLOR.rock, invisible: true, solid: true, solidSides: true, nm: 'stone table (solid)' });
  const o = k.p(s, u, y - .2); return k.add({ t: 'platform', p: o, s: [w, .4, d], pts: P(1, 0).map(([x, , z]) => [r3(x - o[0]), r3(z - o[2])]), tex: 'solid', color: PALE, edgeGrinding: false, nm: 'stone table top' });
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
  // (the second storey stands on legs, and the middle under it is open water: he swims through and is seen all the way. The first table has a broad leg on the right with a step before it: there he goes up again)
  L(33.8, 3.2, 12.6, 5.8, 6, false); k.face(a + 33.5, 1, 16.4, { u: 2.2, w: 3.8, foot: 12.4, seen: false });
  for (const [s, u, y, w, d, leg, sq] of [[36.4, 0, 16.4, 9, 6, [-1.95, 2.2, 2.6, 1.8, .85, 12.4], .6], [44.2, -2, 17.8, 5, 4.4, [0, -.5, -1.6, .66, .66, w0 - 2.6]], [51.6, .6, 19.2, 5.4, 4.8, [0, .9, 3.8, .66, .66, w0 - 2.6]]]) {
    table(k, a + s, u, y, w, d, leg, sq); k.y(a + s - d / 2 + .5, y); k.y(a + s + d / 2 - .5, y); if (leg[5] < w0) ring(k, a + s, u + leg[2], 3.8, 3.8, { y: w0 + .06, wide: .8 });
  }
  // a terrace right across the shaft: who falls short of the top falls no lower than this. (A low rock stands before it: one tap out of the water, one more up.)
  const cap = k.add({ t: 'platform', p: k.p(a + 63.5, 0, 15.85), s: [31, 1.5, 16], pts: k.turned([[-15.5, -2], [-15.5, 4], [-10.5, 7.2], [-6, 8], [7, 8], [11, 6.8], [15.5, 3], [15.5, -2], [11, -8], [2.9, -8], [2.9, 4.4], [-2.9, 4.4], [-2.9, -8], [-11, -8]], k.at(a + 63.5).h), tex: 'solid', color: '#c3abd0', edgeGrinding: false, nm: 'terrace top' });
  k.model('crowngrottofloor', a + 63.5, 0, w0 - 3, [32, 8.2, 17], { color: V.color2, nm: 'terrace' }); body(k, cap, 16.57, w0 - 2, false); L(55.7, -.6, 12.7, 18, 6.8, false); k.net(a + 55.5, 0, 16.5, 3.7, 6); // (whoever swam to the end climbs the terrace by the net)
  k.crates(a + 61, -7, 16.6, 2);
  blowhole(k, a + GREAT, 0, 15.6, { up: 10.8, w: 5.6, d: 4.8, rock: false }); // (in a hollow of the terrace right before the wall: whoever runs on drops a metre into it, and up he goes)
  k.shelf(a + 67.4, 0, top, { w: 6.8, d: 12, h: 8, cap: PALE }); k.components.at(-2).color = V.color; k.face(a + 64.2, 1, top, { w: 12.4, foot: w0 - 2, deep: 5.8, seen: false }); k.y(a + 65, top); k.y(b, top);

  // the quickest way back up for whoever fell off the second storey: a small spout on the right
  spout(49, 7, w0 + .5, 9.4);

  // behind the white water: a ledge, wood, and a life
  L(43.6, -8.9, 17, 5, 5.6, false); veil(k, a + 40.2, -9, w0, 34, 5.4, { opacity: .55 }); rocks(k, 'sunnycliff', [[a + 48.6, -10, w0 - 2, 8, 24, 5, 14, V.color2], [a + 39.9, -11, 32.6, 11, 9, 3.6, 6, V.color]]); k.face(a + 46.7, 1, w0 + 22, { u: -10, w: 7, deep: 3.8, foot: w0 - 2, seen: false }); k.crate(a + 45, -9.6, 17, 'life'); k.crates(a + 43.4, -8.8, 17, 2);
  beam(k, a + 44, -9.4, w0, 44, 2.6, 1.8, [.03, 0]);

  // out through the rock: a floor of stone, somebody at home, and light at the end of it
  const side = curve([[a + 69, 5], [a + 73, 7.4]]); k.ground(a + 69, b + 2, s => -side(s), side, top - .06, { color: V.color2, cuts: 4, nm: 'cave floor', sand: false });
  rocks(k, 'custardgorgecliff', [[b - 8, 0, 14.6, 17, 9.2, 26, 0, V.color2]]); k.checkpoint(a + 73, -2.2, top, 'Out of the Chimney'); k.crates(a + 73, 2.6, top, 1, 2); k.enemy('grunt', a + 83, 0, top, { range: 2.2 }); k.crates(a + 87, -2.6, top, 2);
  one(k, m => { for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const q = j => rand('foot', e, i, j) - .5, w = 3.2 + q(1) * .8; lump(m, frame(k, a + 77.4 + i * 2.3 + q(2), e * (5.45 + w / 2), top), [0, .15, 0], [w, 2.9 + q(3) * 1.4, 3.9 + q(4)], { pow: .75, rough: .05, n: 10, m: 7, seed: i + 7 * e }); } }, { color: V.color, solid: false, castShadow: false, nm: 'stones at the foot of the walls' }); // (the walls of the cave are a thin shell, and its edge on the floor looks torn)
  W(k, b - 5, b + 4, top + .05, { posts: false, w: 10.6, nm: 'balcony' });

  fall(k, a + 56, -12, w0, 41, 5, { turn: 45 }); fall(k, a + 53, 12.4, w0, 41, 3.6, { turn: -45 }); // (turned to him: from the side they are only a white line)
  for (const [s, u, z] of [[14, -8, 1.6], [20, 8.6, 2], [31, -13.2, 2.4], [40, 14.6, 2.4]]) k.model('hollowglowfungus', a + s, u, w0 - .6, [2.1 * z, 2.2 * z, 1.8 * z], { turn: s * 50, color: '#f29ad0', nm: 'glowing sponge' });
}, route(k, a, b) {
  k.run(a + 10.6); k.hop(a + 11, a + 16.6, 11.8); k.run(a + 20); k.springs(a + 20.4, [[a + 27, 0]], a + 36, 16.4, { jump: true });
  k.hop(a + 39.4, a + 43.6, 17.8, { u1: -2 }); k.hop(a + 46.4, a + 50.8, 19.2, { u: -2, u1: .6 }); k.springs(a + 54, [[a + GREAT, 0]], a + 67.4, 24, { u: .6, jump: 'tap' }); k.run(b + 3);
  const tap = (s, u, y, nm) => { const [x, , z] = k.p(s, 0, 0); return { do: 'recipe', nm, s, frame: [x, z, k.at(s).h], steps: [{ do: 'mount', u, y }] }; }; // one tap at a face, forward held
  k.side('The life behind the white water', [a + 35, 0, 16.4], [{ do: 'run', s: a + 37.4, u: -3 }, { do: 'hop', s: a + 38.4, to: a + 42.4, y: 17, u: -3.6, u1: -8.4 }, { do: 'run', s: a + 44.6, u: -9.2 }, { do: 'hop', s: a + 45, to: a + 45, y: 17.8, u: -6.6, u1: -2.2 }]);
  k.side('Again after the first throw', [a + 28, 4, w0], [{ do: 'out', s: a + 32.2, u: 3, y: 12.6 }, tap(a + 33.4, 2.2, 16.4, 'the first table')]);
  k.side('Again by the small spout', [a + 42, 5, w0], [{ do: 'swim', s: a + 45.4, u: 6.8, within: 1 }, tap(a + 47.3, 7, 16.6, 'the small spout')]);
  k.side('Again by the rocks', [a + 47, -6, w0], [{ do: 'out', s: a + 54, u: -5, y: 12.7 }, tap(a + 55.5, -4.6, 16.6, 'the terrace'), { do: 'run', s: a + 57, u: -2.4 }, { do: 'springs', s: a + 59, pads: [[a + GREAT, 0]], to: a + 67.4, y: 24, u: -1.4, u1: 0, jump: false }]);
} };
