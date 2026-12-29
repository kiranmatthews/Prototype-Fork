// 6 · BEACON CHIMNEY. Straight up to the lighthouse on six throws, and once and a quarter round it on the ice: the finale of act I.
// The six are not six times the same: the nets step to the left and right and change their size, two of them have a column beside
// them, one a gull, and the last throw goes higher than the others. Whoever leans left on that one comes down on the bell stand;
// whoever leans left and holds Jump, as the skip in section 3 has taught him, comes up to the platform over it, and to the crystal.
import { Body, C, Solid, n2, rad } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'beacon';
const TOP = 62, LAMP = 10.4; // the gallery, and how far the round deck reaches: the inner edge of the ice is 14 m from the tower's middle, a hop away
const BELL = 76, CROW = 92; // a plain throw off the last net rises to 84 (87 with a press of Jump in the air, 89 with his hands on an edge), a held one to 102
export function build(c) {
  const a = start(id), top = level(id), slide = slideAt(id), end = next(id), out = level('dial'), m = c.section(id, 'Beacon chimney', a, { lip: a + 18, slide, end, land: slide - 22 });
  // Everything up here is squared to the straight, also where the ice has begun to turn away from it: `at` goes on straight ahead.
  const o = c.plan.at(slide), h = rad(o.h), at = m.at = (s, u) => [o.x + Math.sin(h) * (s - slide) + Math.cos(h) * u, o.z - Math.cos(h) * (s - slide) + Math.sin(h) * u];
  const mid = c.plan.world((slide + end) / 2, 20), dx = mid[0] - o.x, dz = mid[1] - o.z, ls = slide + dx * Math.sin(h) - dz * Math.cos(h), lu = dx * Math.cos(h) + dz * Math.sin(h); m.lamp = [ls, lu]; // the middle of the coil
  const deck = (nm, s, u, y, points, color, thick = 1.6, rim = 0) => plate(c, nm, at(s, u), h, y, points, color, thick, rim), box = (l, w) => [[-l, -w], [-l, w], [l, w], [l, -w]];

  c.deck('Lighthouse steps', a, m.lip, 14, top, { color: C.rest }); c.check(a + 5, top, 'Beacon chimney');
  c.lip(m.lip, 14, top);
  // From here everything he will do stands over his head: for the first ten metres the camera looks up at it.
  c.lookUp('Look up at the lighthouse', a - 3, a + 16, top, { tilt: 7, far: 12 });

  m.nets = [[m.lip + 5.5, top - 1.7, 0, { wide: 12 }], [a + 37.5, 18.6, -2.2, { long: 12 }], [a + 54.5, 26.9, .4], [a + 71.5, 35.2, 2.6, { wide: 10, long: 10 }], [a + 88.5, 43.5, 0], [a + 105.5, 51.8, -1.4, { wide: 12, long: 12 }]];
  m.flights = c.nets('Chimney', m.nets, { last: [m.land + 4.5, TOP] });
  // Both columns, and the gull, stand on the side the net has stepped to or away from the one before: whoever only holds forward and forgets to steer comes down well clear of them, near the edge of the net.
  m.low = c.column(m.flights[0], -1, { out: 2.8, nm: 'Column by the second net' }); m.high = c.column(m.flights[2], 1, { out: 2.8, nm: 'Column by the fourth net' });
  // Beside the fifth net a gull hovers in front of two boxes: one Spin in passing sends it into them.
  { const [s, y, u] = m.nets[4]; m.gull = y + 9; c.foe('airlane', s - 1.8, u - 2.4, m.gull, 'Gull over the fifth net', { range: 0, speed: 0, aloft: true }); c.row(s - 1.1, u - 4.6, m.gull, 2, { along: true, nm: 'Behind the gull' }); } // (it flies off away from him: however far short of the middle he passes, it meets one of them, mostly both)

  // The bell stand, to the left of the gallery. Lean left on the way down from a plain throw: two boxes. Hold Jump on the net as well: the crystal. The way back is one step down, and another.
  m.bell = [a + 122, -10.6]; m.crow = [a + 121, -18.6];
  deck('Bell stand', ...m.bell, BELL, box(4.5, 3), C.rest, 1, .5); deck('Bell stand · crow\'s nest', ...m.crow, CROW, box(4.5, 4), C.rest, 1, .5);
  { const [x, z] = at(a + 128.2, -14.2), b = new Body('Bell stand · post', { group: c.group }); b.drum([x, -6, z], 1.6, .9, CROW + 9, 8, C.rock2); for (const [y, u] of [[BELL - 1.4, -10.6], [CROW - 1.4, -18.6]]) { const [p, q] = at(a + 125, u); b.box([(p + x) / 2, y, (q + z) / 2], [1, .8, Math.hypot(p - x, q - z) + 1], Math.atan2(p - x, q - z) * 180 / Math.PI, C.rock2); } c.put(b.emit({ castShadow: false })); }
  for (const e of [-.6, .6]) { const [x, z] = at(m.bell[0] + 1.5 + e, m.bell[1]); c.put({ t: 'crate', kind: 'wood', nm: 'On the bell stand', p: [n2(x), BELL, n2(z)] }); }
  { const [x, z] = at(...(m.crystal = [m.crow[0] - 3.4, m.crow[1]])); c.put({ t: 'crystal', nm: 'Crystal: over the lighthouse', p: [n2(x), CROW + .8, n2(z)] }); } // (at the near edge, or the platform would hide it from the steps, 80 m below)
  { const [s, y, u] = m.nets[5], f = m.flights[5]; c.arc(s, y, u, m.crow[0], m.crow[1], f.bounce, { held: true, step: 20, skip: 2 }); }

  // The gallery: a deck with its corners cut off, a bridge, and the round deck about the lamp room inside the curl of the slide.
  deck('Gallery', slide - 11, 0, TOP, [[-11, -7], [-11, 7], [-5, 12], [5, 12], [11, 6.7], [11, -6.7], [5, -12], [-5, -12]], C.deck); c.lane.push([slide - 22, TOP], [slide, TOP]);
  { const f = [slide - 7.5, 10.5], d = Math.hypot(ls - f[0], lu - f[1]), l = d - LAMP + 1, [p, q] = [(ls - f[0]) / d, (lu - f[1]) / d]; m.bridge = [f[0] + p * l, f[1] + q * l]; deck('Bridge to the lamp room', ...f, TOP - .02, [[0, -2.2], [0, 2.2], [l, 2.2], [l, -2.2]].map(([e, w]) => [p * e - q * w, q * e + p * w]), C.deck2); }
  deck('Lamp deck', ls, lu, TOP, Array.from({ length: 28 }, (_, i) => [Math.cos(i * Math.PI / 14) * LAMP, Math.sin(i * Math.PI / 14) * LAMP]), C.rest);
  { const b = new Body('Lamp room', { group: c.group }), [x, z] = at(ls, lu); b.drum([x, TOP - 1, z], 3.6, 3.6, 2.2, 12, C.white); b.drum([x, TOP + 1.2, z], 3.3, 3.3, 3.4, 12, C.trim); c.put(b.emit({ solid: true })); }
  // Two pairs round the lamp room, and at the second the red bar: from there he hops on to the ice below, and need not go back.
  m.ring = [[-62, 6.8], [28, 6.8]].map(([d, r]) => [ls + Math.cos(rad(d)) * r, lu + Math.sin(rad(d)) * r]); m.off = [ls + LAMP - .4, lu - 1];
  for (const [i, [s, u]] of m.ring.entries()) { const [x, z] = at(s, u); for (let k = 0; k < 2; k++) c.put({ t: 'crate', kind: 'wood', nm: i ? 'Seaward of the lamp room' : 'Landward of the lamp room', p: [n2(x), n2(TOP + k * 1.152), n2(z)] }); }
  { const b = new Body('Jump here', { group: c.group, color: C.red }), q = (l0, l1, w) => [[l0, -w], [l0, w], [l1, w], [l1, -w]].map(([l, u]) => { const [x, z] = at(ls + l, lu - 1 + u); return [x, TOP + .045, z]; }); b.quad(...q(LAMP - 1.2, LAMP - .5, 2.4)); b.quad(...q(LAMP - 2.4, LAMP - 2.1, 2.4)); c.put(b.emit({ doubleSided: true, castShadow: false })); }
  c.check(slide - 14, TOP, 'Beacon gallery'); c.pile(slide - 6, 0, TOP, 3, 'Gallery parcels');

  // Once and a quarter round, 44 m down. A pair on the inside, another, one on the outside, and the last on the inside again.
  const y = c.slick('Helter-skelter', slide, end, { from: TOP, to: out }), bank = c.lean(slide, end); m.y = y;
  m.boxes = [[slide + 50, 3.2], [slide + 79, 3.2], [slide + 110, -2.4], [slide + 141, 2.9]];
  // (Side by side, each on its own piece of the bank, with its foot where the ice is a metre before it: a lid less than .6 m over his feet he runs up on to, Spin or no Spin.)
  m.boxes.forEach(([s, u], i) => { for (const e of [-.6, .6]) c.box(s, u + e, y(s) - Math.tan(rad(bank(s))) * (u + e) + .35, 'wood', ['Inside of the curl', 'Inside again', 'Outside of the curl', 'Inside, last time'][i]); if (i === 3) c.box(s, u, y(s) - Math.tan(rad(bank(s))) * u + .35 + 1.152 + .17, 'wood', 'Inside, last time'); });
  c.fruitLine([8, 15, 22, 29, 36, 64, 94, 125, 154, 161].map(d => [slide + d, d > 40 && d < 70 ? 1.6 : 0, y(slide + d)]), 'Round the lighthouse');
}
/** A level deck of any convex outline, [along the straight, to its right] about its middle. `rim`: a gold edge so wide round it, for the two that are a reward. */
function plate(c, nm, [x, z], h, top, points, color, thick, rim) {
  const turn = list => list.map(([f, r]) => [Math.sin(h) * f + Math.cos(h) * r, -Math.cos(h) * f + Math.sin(h) * r]), P = turn(points), Q = turn(points.map(([f, r]) => [f - Math.sign(f) * rim, r - Math.sign(r) * rim]));
  const m = new Solid(thick).plate(P, color, rim ? C.gold : C.side, rim ? { bands: [[Q, color], ...P.map((p, i) => { const k = (i + 1) % P.length; return [[p, P[k], Q[k], Q[i]], C.gold]; })] } : {});
  c.put({ t: 'mesh', nm, p: [n2(x), n2(top - thick / 2), n2(z)], ...m.data(), s: undefined, tex: 'solid', color: '#ffffff', flatShading: true, solidSides: true, edgeGrinding: false });
}
/** The lighthouse itself, in the eye of the slide. */
export function scenery(c) {
  const m = c.marks[id], [x, z] = m.at(...m.lamp), b = new Body('Lighthouse', { group: c.group }), R = y => 7.4 - 3 * y / 60;
  for (let i = 0; i < 6; i++) b.drum([x, i * 9 - (i ? 0 : 6), z], R(i * 9), R(i * 9 + 9), i ? 9 : 15, 14, i % 2 ? C.white : C.roof);
  b.drum([x, 54, z], R(54), 9.4, 6.4, 14, C.white); b.drum([x, TOP + 4.6, z], 4.6, 3.6, .8, 12, C.roof); b.drum([x, TOP + 5.4, z], 3.6, 0, 4.4, 12, C.roof); b.drum([x, TOP + 9, z], .25, .1, 5, 6, C.ink);
  c.put(b.emit({ castShadow: false, scenerySolid: false, edgeGrinding: false }));
}

const near = (b, [x, z]) => Math.hypot(b.p.pos.x - x, b.p.pos.z - z);
function* walk(b, to, close = 1, most = 400) { yield* b.until(() => near(b, to) < close, () => b.toward(...to), most, 'the place on the deck'); }
function* down(b, m, lean = 1) {
  const line = s => { for (const [q, u] of m.boxes) if (s < q + 14) return u * lean; return 0; }; // (`go` looks some 11 m ahead of him)
  yield* b.go(m.slide + 16, 0); yield* b.go(m.end + 3, line);
}
export function* ride(b, m) {
  yield* b.off(m.lip);
  for (const [s, , u = 0] of m.nets) yield* b.net(() => b.plan.world(s, u), { held: b.held });
  yield* b.down(() => b.plan.world(m.land + 4, 0), { held: b.held });
  yield* down(b, m);
}
/** Down through both columns, a Spin at the gull, over to the bell stand; then round the lamp room and off its far side on to the ice. */
export function* boxes(b, m) {
  yield* b.off(m.lip);
  for (const [i, [s, , u = 0]] of m.nets.entries()) { const k = i === 1 ? m.low : i === 3 ? m.high : null; yield* b.net(() => k ? b.plan.world(s, k.u + (k.u > u ? -1 : 1.2)) : b.plan.world(s, u + (i === 4 ? -1.4 : 0)), { spinAt: k ? k.y + 7 : i === 4 ? m.gull + 8 : undefined }); }
  yield* b.down(() => m.at(m.bell[0] - 2, m.bell[1])); yield* walk(b, m.at(m.bell[0] + 2.5, m.bell[1]));
  yield* back(b, m); yield* walk(b, m.at(m.slide - 14, 0));
  yield* walk(b, m.at(m.slide - 6, 0)); yield* walk(b, m.at(m.slide - 8, 10)); yield* walk(b, m.at(...m.bridge));
  yield* walk(b, m.at(...m.ring[0]), 1.6); yield* walk(b, m.at(m.lamp[0], m.lamp[1] - 6.6)); yield* walk(b, m.at(...m.ring[1]), 1.6); yield* walk(b, m.at(...m.off));
  yield* b.jump(() => b.toward(...m.at(m.off[0] + 8, m.off[1]))); yield* b.land(() => b.toward(...m.at(m.off[0] + 8, m.off[1])));
  yield* down(b, m, 1.1);
}
/** From the bell stand down to the gallery. */
function* back(b, m) { yield* walk(b, m.at(m.bell[0] + 1, m.bell[1])); yield* b.until(() => !b.p.grounded, () => b.toward(...m.at(m.bell[0] + 9, m.bell[1] + 3)), 200, 'the edge of the bell stand'); yield* b.land(() => b.toward(...m.at(m.bell[0] + 9, m.bell[1] + 4))); }
/** Jump held on the last net, and left. */
export function* crystal(b, m) {
  yield* b.off(m.lip);
  for (const [i, [s, , u = 0]] of m.nets.entries()) yield* b.net(() => b.plan.world(s, u), { held: i === 5 });
  yield* b.down(() => m.at(m.crow[0] - 1, m.crow[1]), { held: true }); yield* walk(b, m.at(...m.crystal), .6);
  yield* b.until(() => !b.p.grounded, () => b.toward(...m.at(m.bell[0], m.bell[1])), 200, 'the edge of the crow\'s nest'); yield* b.land(() => b.toward(...m.at(...m.bell)));
  yield* back(b, m); yield* walk(b, m.at(m.slide - 5, 0)); yield* down(b, m);
}
