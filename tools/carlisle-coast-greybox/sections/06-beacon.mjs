// 6 · BEACON CHIMNEY. Straight up to the lighthouse on five throws, ten metres higher on every one, and once and a quarter round it on the ice: the finale of act I.
// The higher the net, the smaller: twelve metres the first, nine the last. Beside the third hovers a gull with boxes behind it. Off the last one he can lean left:
// with a plain throw he comes down on the bell stand; with Jump held, as the skip in section 3 has taught him, on the crow's nest over it, where the crystal and one more box are.
// From there it is one step down to the bell stand and another to the gallery, so that whoever wants everything takes it in one go.
import { Body, C, Solid, n2, rad } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'beacon';
const TOP = 62, COIL = 18, LAMP = 8.4; // the gallery; the radius of the slide; and how far the round deck in its eye reaches: the inner edge of the ice is 12 m from the tower's middle, a hop away
const OFF = -66; // where on the round deck the red bar is, in degrees from straight ahead: from there a hop comes down on the ice eleven metres before the first pair
const BELL = 76, CROW = 92; // a plain throw off the last net rises to 84 (87 with a press of Jump in the air, 89 with his hands on an edge), a held one to 102
export function build(c) {
  const a = start(id), top = level(id), slide = slideAt(id), end = next(id), out = level('dial'), m = c.section(id, 'Beacon chimney', a, { lip: a + 16, slide, end, land: slide - 16 });
  // Everything up here is squared to the straight, also where the ice has begun to turn away from it: `at` goes on straight ahead.
  const o = c.plan.at(slide), h = rad(o.h), at = m.at = (s, u) => [o.x + Math.sin(h) * (s - slide) + Math.cos(h) * u, o.z - Math.cos(h) * (s - slide) + Math.sin(h) * u];
  const mid = c.plan.world((slide + end) / 2, COIL), dx = mid[0] - o.x, dz = mid[1] - o.z, ls = slide + dx * Math.sin(h) - dz * Math.cos(h), lu = dx * Math.cos(h) + dz * Math.sin(h); m.lamp = [ls, lu]; // the middle of the coil
  const deck = (nm, s, u, y, points, color, thick = 1.6, rim = 0) => plate(c, nm, at(s, u), h, y, points, color, thick, rim), box = (l, w) => [[-l, -w], [-l, w], [l, w], [l, -w]];

  c.deck('Lighthouse steps', a, m.lip, 14, top, { color: C.rest }); c.check(a + 5, top, 'Beacon chimney');
  c.lip(m.lip, 14, top);
  // From here everything he will do stands over his head: for the first ten metres the camera looks up at it.
  c.lookUp('Look up at the lighthouse', a - 3, a + 14, top, { tilt: 12, far: 12 });

  m.nets = [[m.lip + 5.5, top - 1.7, 0, { wide: 12 }], [a + 35.5, 20.7, -2.2, { wide: 12, long: 12 }], [a + 52.5, 31, 2], [a + 69.5, 41.4, -1.2, { wide: 10, long: 10 }], [a + 86.5, 51.8, 1, { wide: 9, long: 9 }]];
  m.flights = c.nets('Chimney', m.nets, { last: [m.land + 4.5, TOP] });
  // Beside the third net a gull hovers in front of two boxes, on the side the net has stepped to: one Spin in passing sends it into them, and whoever only holds forward and forgets to steer comes down well clear of it.
  { const [s, y, u] = m.nets[2]; m.gull = y + 9; c.foe('airlane', s - 1.8, u + 2.6, m.gull, 'Gull over the third net', { range: 0, speed: 0, aloft: true }); c.row(s - 1.1, u + 4.8, m.gull, 2, { along: true, nm: 'Behind the gull' }); } // (it flies off away from him: however far short of the middle he passes, it meets one of them, mostly both)

  // The bell stand, to the left of the gallery. Lean left on the way down from a plain throw: two boxes. Hold Jump on the net as well: the crystal. The way back is one step down, and another.
  m.bell = [a + 103, -10.2]; m.crow = [a + 102, -17.8];
  deck('Bell stand', ...m.bell, BELL, box(4.5, 3), C.rest, 1, .5); deck('Bell stand · crow\'s nest', ...m.crow, CROW, box(4.5, 4), C.rest, 1, .5);
  { const [x, z] = at(a + 109.7, -13.6), b = new Body('Bell stand · post', { group: c.group }); b.drum([x, -6, z], 1.6, .9, CROW + 9, 8, C.rock2); for (const [y, u] of [[BELL - 1.4, m.bell[1]], [CROW - 1.4, m.crow[1]]]) { const [p, q] = at(a + 106.5, u); b.box([(p + x) / 2, y, (q + z) / 2], [1, .8, Math.hypot(p - x, q - z) + 1], Math.atan2(p - x, q - z) * 180 / Math.PI, C.rock2); } c.put(b.emit({ castShadow: false })); }
  for (const e of [-.6, .6]) { const [x, z] = at(m.bell[0] + 1.5 + e, m.bell[1]); c.put({ t: 'crate', kind: 'wood', nm: 'On the bell stand', p: [n2(x), BELL, n2(z)] }); }
  { const [x, z] = at(...(m.crystal = [m.crow[0] - 3.4, m.crow[1]])); c.put({ t: 'crystal', nm: 'Crystal: over the lighthouse', p: [n2(x), CROW + .8, n2(z)] }); } // (at the near edge, or the platform would hide it from the steps, 80 m below)
  { const [x, z] = at(...(m.last = [m.crow[0] + 2.4, m.crow[1]])); c.put({ t: 'crate', kind: 'wood', nm: 'In the crow\'s nest', p: [n2(x), CROW, n2(z)] }); }
  { const [s, y, u] = m.nets[4], f = m.flights[4]; c.arc(s, y, u, m.crow[0], m.crow[1], f.bounce, { held: true, step: 20, skip: 2 }); }

  // The gallery: a deck with its corners cut off, a bridge, and the round deck about the lamp room inside the curl of the slide.
  deck('Gallery', slide - 8, 0, TOP, [[-8, -7], [-8, 7], [-4.5, 11], [3.5, 11], [8, 6.7], [8, -6.7], [3.5, -11], [-4.5, -11]], C.deck); c.lane.push([slide - 16, TOP], [slide, TOP]);
  { const f = [slide - 7, 10.2], d = Math.hypot(ls - f[0], lu - f[1]), l = d - LAMP + 1, [p, q] = [(ls - f[0]) / d, (lu - f[1]) / d]; m.bridge = [f[0] + p * l, f[1] + q * l]; deck('Bridge to the lamp room', ...f, TOP - .02, [[0, -2.2], [0, 2.2], [l, 2.2], [l, -2.2]].map(([e, w]) => [p * e - q * w, q * e + p * w]), C.deck2); }
  deck('Lamp deck', ls, lu, TOP, Array.from({ length: 28 }, (_, i) => [Math.cos(i * Math.PI / 14) * LAMP, Math.sin(i * Math.PI / 14) * LAMP]), C.rest);
  { const b = new Body('Lamp room', { group: c.group }), [x, z] = at(ls, lu); b.drum([x, TOP - 1, z], 3.6, 3.6, 2.2, 12, C.white); b.drum([x, TOP + 1.2, z], 3.3, 3.3, 3.4, 12, C.trim); c.put(b.emit({ solid: true })); }
  // Three boxes in front of the lamp room, and past them the red bar: from there he hops on to the ice below, a little before the first pair on it, and need not go back.
  const spot = (deg, r) => [ls + Math.cos(rad(deg)) * r, lu + Math.sin(rad(deg)) * r]; m.ring = spot(-112, 5.6); m.off = spot(OFF, LAMP - .4); m.over = spot(OFF, LAMP + 7);
  { const [x, z] = at(...m.ring); for (let k = 0; k < 3; k++) c.put({ t: 'crate', kind: 'wood', nm: 'By the lamp room', p: [n2(x), n2(TOP + k * 1.152), n2(z)] }); }
  { const b = new Body('Jump here', { group: c.group, color: C.red }), k = [Math.cos(rad(OFF)), Math.sin(rad(OFF))], q = (l0, l1, w) => [[l0, -w], [l0, w], [l1, w], [l1, -w]].map(([l, u]) => { const [x, z] = at(ls + k[0] * l - k[1] * u, lu + k[1] * l + k[0] * u); return [x, TOP + .045, z]; }); b.quad(...q(LAMP - 1.2, LAMP - .5, 2.4)); b.quad(...q(LAMP - 2.4, LAMP - 2.1, 2.4)); c.put(b.emit({ doubleSided: true, castShadow: false })); }
  c.check(slide - 4, TOP, 'Beacon gallery'); // (close to the ice: whoever comes back here is on it again in half a second)

  // Once and a quarter round, 44 m down, and a pair of boxes every second and three quarters: the first and the last in the middle, and between them inside, outside, inside.
  const y = c.slick('Helter-skelter', slide, end, { from: TOP, to: out, pace: 19 }), bank = c.lean(slide, end); m.y = y;
  m.boxes = [[slide + 26, 1.1], [slide + 56, 2.8], [slide + 85, -2.4], [slide + 113, 2.8], [slide + 139, 0]];
  // (Side by side, each on its own piece of the bank, with its foot where the ice is a metre before it: a lid less than .6 m over his feet he runs up on to, Spin or no Spin.)
  // (The first two stand one on the other: he comes at them slowly, and from the lamp deck aslant, and has both with one Spin wherever he passes.)
  m.boxes.forEach(([s, u], i) => { if (!i) c.stack(s, u, y(s) - Math.tan(rad(bank(s))) * u + .2, 2, 'At the head of the curl'); else for (const e of [-.6, .6]) c.box(s, u + e, y(s) - Math.tan(rad(bank(s))) * (u + e) + .35, 'wood', ['', 'Inside of the curl', 'Outside of the curl', 'Inside again', 'At the foot of the curl'][i]); });
  c.fruitLine([[4, 0], [10, 0], [17, 0], [35, .4], [42, .4], [49, 1.8], [63, 1.6], [70, .2], [78, -1.4], [92, -1.2], [99, .4], [106, 1.8], [121, 1.6], [130, .6], [147, 0]].map(([d, u]) => [slide + d, u, y(slide + d) - Math.tan(rad(bank(slide + d))) * u]), 'Round the lighthouse');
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
  b.drum([x, 54, z], R(54), 7.6, 6.4, 14, C.white); b.drum([x, TOP + 4.6, z], 4.6, 3.6, .8, 12, C.roof); b.drum([x, TOP + 5.4, z], 3.6, 0, 4.4, 12, C.roof); b.drum([x, TOP + 9, z], .25, .1, 5, 6, C.ink);
  c.put(b.emit({ castShadow: false, scenerySolid: false, edgeGrinding: false }));
}

const near = (b, [x, z]) => Math.hypot(b.p.pos.x - x, b.p.pos.z - z);
function* walk(b, to, close = 1, most = 400) { yield* b.until(() => near(b, to) < close, () => b.toward(...to), most, 'the place on the deck'); }
function* down(b, m) {
  const line = s => { for (const [q, u] of m.boxes) if (s < q + 14) return u; return 0; }; // (`go` looks some 11 m ahead of him)
  yield* b.go(m.slide + 16, 0); yield* b.go(m.end + 3, line);
}
export function* ride(b, m) {
  yield* b.off(m.lip);
  for (const [s, , u = 0] of m.nets) yield* b.net(() => b.plan.world(s, u), { held: b.held });
  yield* b.down(() => b.plan.world(m.land + 4, 0), { held: b.held });
  yield* down(b, m);
}
/** A Spin at the gull, Jump held and left on the last net: crow's nest, bell stand, gallery; then past the lamp room and off its far side on to the ice. */
export function* boxes(b, m) {
  yield* b.off(m.lip);
  for (const [i, [s, , u = 0]] of m.nets.entries()) yield* b.net(() => b.plan.world(s, u + (i === 2 ? 1.4 : 0)), { held: i === 4, spinAt: i === 2 ? m.gull + 8 : undefined });
  yield* up(b, m); yield* walk(b, m.at(m.bell[0] + 2.5, m.bell[1]));
  yield* back(b, m); yield* walk(b, m.at(m.slide - 5, 1), 1.6); yield* walk(b, m.at(m.slide - 7, 9.4)); yield* walk(b, m.at(...m.bridge));
  yield* walk(b, m.at(...m.ring), 1.6); yield* walk(b, m.at(...m.off), .5);
  yield* b.jump(() => b.toward(...m.at(...m.over))); yield* b.land(() => b.toward(...m.at(...m.over)));
  yield* down(b, m);
}
/** From the bell stand down to the gallery. */
function* back(b, m) { yield* walk(b, m.at(m.bell[0] + 1, m.bell[1])); yield* b.until(() => !b.p.grounded, () => b.toward(...m.at(m.bell[0] + 9, m.bell[1] + 3)), 200, 'the edge of the bell stand'); yield* b.land(() => b.toward(...m.at(m.bell[0] + 9, m.bell[1] + 4))); }
/** Jump held on the last net, and left. */
export function* crystal(b, m) {
  yield* b.off(m.lip);
  for (const [i, [s, , u = 0]] of m.nets.entries()) yield* b.net(() => b.plan.world(s, u), { held: i === 4 });
  yield* up(b, m); yield* back(b, m); yield* walk(b, m.at(m.slide - 5, 0)); yield* down(b, m);
}
/** On to the crow's nest, to the crystal and the box there, and one step down to the bell stand. */
function* up(b, m) {
  yield* b.down(() => m.at(m.crow[0] - 1, m.crow[1]), { held: true }); yield* walk(b, m.at(...m.crystal), .6); yield* walk(b, m.at(...m.last), 1.8);
  yield* b.until(() => !b.p.grounded, () => b.toward(...m.at(m.bell[0], m.bell[1])), 200, 'the edge of the crow\'s nest'); yield* b.land(() => b.toward(...m.at(...m.bell)));
}
