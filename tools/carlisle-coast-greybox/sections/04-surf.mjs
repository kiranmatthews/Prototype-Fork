// 4 · SURF SOCKETS. He learns to steer in the air. Two rows of sockets stand in the water, one on each side of the way, and only every other one holds a net:
// left, right, left. The first step is a small one, then it is ten metres from side to side on every throw. Where a socket is empty a dark net hangs near
// the water: whoever does not steer comes down in it and is thrown on to the next, and has lost nothing but the boxes.
// The terrace at the top ends in front of a rock, and there he chooses: left of it, where the boxes are, right of it, where the ice is clear, or over its head.
import { C, Solid, clamp, n2, range } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';
import { hash } from '../../ripcord-river-greybox/kit.mjs';

export const id = 'surf';
export function build(c) {
  const a = start(id), top = level(id), high = 34, slide = slideAt(id), end = next(id), out = level('winch');
  const m = c.section(id, 'Surf sockets', a, { lip: a + 14, land: a + 78, slide, end, nose: slide + .3, tail: slide + 37 });
  c.deck('Surf quay', a, m.lip, 13, top, { color: C.rest }); c.check(a + 5, top, 'Surf sockets');
  c.lip(m.lip, 13, top);
  // (From the second on a step stronger than the way asks for: whoever goes out for the boxes comes round a longer way.)
  m.nets = [[a + 19.5, top - 1.7, 0, { wide: 13 }], [a + 34.5, 17, -4, { wide: 13, bounce: 43 }], [a + 49.5, 22.5, 5.5, { bounce: 44 }], [a + 64.5, 28, -5.5, { long: 12, bounce: 44.6 }]];
  m.flights = c.nets('Surf sockets', m.nets, { last: [m.land + 4, high, 0] });
  // The dark nets, one across from the third net and one across from the fourth. The first throws him on to the fourth net, the second straight up on to the terrace: it ends far enough
  // before the terrace that nobody rises against the underside of it.
  m.low = [[a + 48.9, 9, -5.4, 40, 18.8], [a + 66, 14, 5.4, 44, 17]]; // (the first reaches back under the net before it: whoever comes from the rail of the slide on his board flies four metres further)
  for (const [i, [s, y, u, bounce, long]] of m.low.entries()) c.net(`Dark net of the surf sockets · ${i + 1}`, s, y, { u, wide: 11.5, long, bounce, low: true });
  m.wide = c.column(m.flights[1], 1, { out: 3.1, up: 8, nm: 'Outside the third net' });

  // The terrace: a walker with skittles behind him, two metres to the left, so that from where he lands the arrow up to the rock stands clear beside them.
  c.deck('Surf terrace', m.land, slide, 19, high);
  m.walker = [m.land + 10.5, -1.9]; m.arrow = slide - 3.4;
  c.foe('grunt', ...m.walker, high, 'Walker before the skittles', { range: 1.3, speed: 1.5 }); c.pile(m.land + 16, -2.4, high, 3, 'Skittles');
  for (const e of [-1, 1]) c.lip(slide, 6, high, { u: e * 6.4 });
  c.row(m.arrow, 0, high, ['metalbounce', 'metalbounce'], { along: true, nm: 'Arrow up to the rock' });
  c.fruit([[-2.6, 4.4], [-1, 5.6], [.8, 5.9], [2.6, 5.4]].map(([d, h]) => c.p(slide + d, 0, high + h)), 'Up on to the rock');

  // The fork: the ice begins nineteen metres wide with the rock in the middle of it, and comes together again below.
  m.half = s => { const k = clamp((m.tail + 20 - s) / 18, 0, 1); return 6 + 3.5 * k * k * (3 - 2 * k); };
  const y = m.y = c.slick('Round the rock', slide, end, { from: high, to: out, wide: s => 2 * m.half(s) });
  m.rock = s => clamp(Math.min(1.6 + (s - m.nose) * 1.2, (m.tail - s) * .36), 0, 3.1);
  seaStack(c, m, y, high);
  // Left of the rock two stacks, far enough down that whoever drops off its head on that side has them too.
  for (const t of [15.5, 27.5]) c.stack(slide + t, -6.3, y(slide + t), 2, 'Left of the rock');
  c.fruitLine(range(3, 60, 6).map(t => { const s = slide + t; return [s, t < 38 ? 6.3 : 6.3 * clamp((56 - t) / 18, 0, 1), y(s)]; }), 'Right of the rock');
  c.row(slide + 53, 0, y(slide + 53), 2, { nm: 'Below the rock' });
}
/** The rock. Its head is a block with a flat top, four metres and a little over the terrace: too high for a hop and his hands (3.8 m), easy for the arrow. Behind it the back of the rock, too steep to stand on.
 * Round its foot runs the same low kerb the slide has: whoever comes at it to one side is turned to that side and loses nothing. */
function seaStack(c, m, y, high) {
  const S = [m.nose, ...range(m.nose + 1.2, m.tail - 1, 2), m.tail], [ox, , oz] = c.p((m.nose + m.tail) / 2), oy = Math.round(y((m.nose + m.tail) / 2));
  const loft = (stations, ring) => { // both sides and the top of something long, drawn from [half width, height over the sea] at each station: no faces inside it
    const v = [], idx = [], n = ring(stations[0], 0).length; stations.forEach((s, i) => { const R = ring(s, i); for (const e of [-1, 1]) for (const [u, h] of R) { const [x, z] = c.plan.world(s, e * u); v.push(n2(x - ox), n2(h - oy), n2(z - oz)); } });
    for (let r = 0; r < stations.length - 1; r++) { const at = (k, e, j) => (r + k) * 2 * n + (e > 0 ? n : 0) + j; for (let j = 0; j < n - 1; j++) for (const e of [-1, 1]) { const [p, q, o, t] = [at(0, e, j), at(1, e, j), at(1, e, j + 1), at(0, e, j + 1)]; e > 0 ? idx.push(p, q, o, p, o, t) : idx.push(p, o, q, p, t, o); } const [p, q, o, t] = [at(0, -1, n - 1), at(0, 1, n - 1), at(1, 1, n - 1), at(1, -1, n - 1)]; idx.push(p, q, o, p, o, t); }
    const f = (k, flip) => { const at = (e, j) => k * 2 * n + (e > 0 ? n : 0) + j; for (let j = 0; j < n - 1; j++) { const [p, q, o, t] = [at(-1, j), at(1, j), at(1, j + 1), at(-1, j + 1)]; flip ? idx.push(p, o, q, p, t, o) : idx.push(p, q, o, p, o, t); } }; f(0, false); f(stations.length - 1, true); // its two ends
    return { vertices: v, indices: idx };
  };
  const solid = { tex: 'solid', flatShading: true, solidSides: true, edgeGrinding: false };
  c.put({ t: 'mesh', nm: 'Kerb round the rock', p: [ox, oy, oz], ...loft(S, s => [[m.rock(s), y(s) - .5], [m.rock(s), y(s) + .45], [Math.max(0, m.rock(s) - .7), y(s) + .45]]), color: C.kerb, ...solid });
  // The head, eight-cornered, from under the ice to its own floor.
  m.head = { from: m.slide + .7, to: m.slide + 8.2, y: high + 4.3 }; const mid = (m.head.from + m.head.to) / 2, l = (m.head.to - m.head.from) / 2, w = 2.55, thick = 8.4;
  const { vertices, indices, colors, grindTopTriangles } = new Solid(thick).plate([[-1.4, -l], [1.4, -l], [w, 1.3 - l], [w, l - .6], [1.9, l], [-1.9, l], [-w, l - .6], [-w, 1.3 - l]].map(([u, d]) => [u, -d]), C.deck, C.rock).data(), [x, , z] = c.p(mid);
  c.put({ t: 'mesh', nm: 'Head of the rock', p: [x, n2(m.head.y - thick / 2), z], vertices, indices, colors, grindTopTriangles, yaw: c.yaw(mid), color: '#ffffff', ...solid });
  c.row(m.head.to - 2.2, 0, m.head.y, 2, { nm: 'On the head of the rock' }); c.box(m.head.to - 2.2, 0, m.head.y + 1.152, 'wood', 'On the head of the rock');
  // Its back: jagged, highest behind the head.
  const N = range(m.head.to - .4, m.tail - 1.4, 3.8), tall = i => 6.6 - i * .35 + 1.8 * hash('surf', i);
  c.put({ t: 'mesh', nm: 'Back of the rock', p: [ox, oy, oz], ...loft(N, (s, i) => { const w = Math.max(.1, m.rock(s) - .55), h = tall(i); return [[w, y(s) - .5], [w * (.86 + .1 * hash('w', i)), y(s) + h * .5], [w * .22, y(s) + h]]; }), color: C.rock, ...solid });
}
/** At a walker from behind, with a Spin when he is an arm and a half away: it flies on the way he was running. */
function* spun(b, [s, u]) {
  const [x, z] = b.plan.world(s, u), e = b.level.enemies.filter(q => q.alive).sort((p, q) => Math.hypot(p.group.position.x - x, p.group.position.z - z) - Math.hypot(q.group.position.x - x, q.group.position.z - z))[0], o = e.group.position, far = () => Math.hypot(o.x - b.p.pos.x, o.z - b.p.pos.z);
  yield* b.until(() => far() < 2.9 || !e.alive || b.s > s + 2, () => b.toward(o.x, o.z), 300, 'the walker'); yield* b.hold(() => ({ ...b.toward(o.x, o.z), spin: true }), 4);
}
/** Out to a column: aslant over to its line first, then along it. `to` is the middle of the net below, and he stays on that side of the boxes. */
const out = (b, k, to, by = 1.1) => { const u = k.u - Math.sign(k.u - to) * by, off = u - b.u, far = Math.abs(off) + 3; return Math.abs(off) > 2 ? b.plan.world(b.s + far, b.u + Math.sign(off) * far) : b.plan.world(k.s + 1.5, u); };
const left = m => s => s > m.tail - 1 ? 0 : -6.3;
export function* ride(b, m) {
  yield* b.off(m.lip);
  for (const [s, , u = 0] of m.nets) yield* b.net(() => b.plan.world(s, u), { held: b.held });
  yield* b.down(() => b.plan.world(m.land + 4, 0), { held: b.held });
  yield* spun(b, m.walker); yield* b.go(m.land + 16.5, -2.4); yield* b.go(m.tail + 2, left(m)); yield* b.go(m.end + 3, 0);
}
/** Out to the column at the third net; then from the skittles over to the arrow, up on the rock, and off its left side to the stacks. */
export function* boxes(b, m) {
  yield* b.off(m.lip);
  for (const [i, [s, , u = 0]] of m.nets.entries()) { const k = i === 2 && m.wide; yield* b.net(() => k ? out(b, k, u) : b.plan.world(s, u), { spinAt: k ? k.y + 11.5 : undefined }); }
  yield* b.down(() => b.plan.world(m.land + 4, 0));
  yield* spun(b, m.walker); yield* b.go(m.land + 15.6, -1.8);
  yield* b.hop(m.arrow - 3.7, () => b.to(m.arrow, 0)); yield* b.until(() => b.p.vVel > 15 || b.p.grounded && b.s > m.arrow - 1, () => b.to(m.arrow, 0), 120, 'the arrow');
  yield* b.land(() => b.to(m.head.from + 2.5, 0)); yield* b.until(() => b.s > m.head.to - 3.6, () => b.to(m.head.to, 0), 120, 'the boxes on the rock'); yield* b.hold(() => ({ ...b.to(m.head.to, -.6), spin: true }), 4);
  yield* b.until(() => !b.p.grounded, () => b.to(m.head.to - .6, -6), 120, 'the left edge of the rock'); yield* b.land(() => b.to(m.head.to + 4, -6.3));
  yield* b.go(m.tail + 2, left(m)); yield* b.go(m.end + 3, 0);
}
