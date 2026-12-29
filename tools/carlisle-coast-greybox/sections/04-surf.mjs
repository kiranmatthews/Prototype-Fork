// 4 · SURF SOCKETS. He learns to steer in the air: five nets to the left and to the right of the way. The first step is a
// small one, then it is eleven metres from side to side on every throw, and the last one brings him back to the middle.
// The boxes ask for the same thing twice: steer a little further than necessary, then a little less. The deck at the top plays the air foe's
// game again on the ground, and the ice below it goes round both sides of a rock.
import { C, clamp, n2, range, shade } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';
import { hash } from '../../ripcord-river-greybox/kit.mjs';

export const id = 'surf';
export function build(c) {
  const a = start(id), top = level(id), high = 34, slide = slideAt(id), end = next(id), out = level('winch');
  const m = c.section(id, 'Surf sockets', a, { lip: a + 14, land: a + 92, slide, end, nose: slide + 30, tail: slide + 63 });
  c.deck('Surf quay', a, m.lip, 13, top, { color: C.rest }); c.check(a + 5, top, 'Surf sockets');
  c.lip(m.lip, 13, top);
  // (From the second on a step stronger than the way asks for: whoever goes out for the boxes comes round a longer way.)
  m.nets = [[a + 19.5, top - 1.7, 0, { wide: 13 }], [a + 34.5, 16.5, -4.5, { bounce: 43 }], [a + 49.5, 21, 5.5, { bounce: 44 }], [a + 64.5, 25.5, -5.5, { bounce: 44 }], [a + 79.5, 30, 5.5, { bounce: 42.5, wide: 13 }]];
  m.flights = c.nets('Surf sockets', m.nets, { last: [a + 96, high, 1] });
  // Across from the third net the socket is empty. A long net hangs there near the water, in a darker frame, because it is not the way: whoever does not steer
  // comes down in it and is thrown on to the fourth.
  m.low = [a + 49.8, 5.5, -5.4]; c.net('Low net of the surf sockets', ...m.low.slice(0, 2), { u: m.low[2], wide: 11.5, long: 17, bounce: 45 }); c.lane.pop(); c.out.find(q => q.nm === 'Low net of the surf sockets').color = shade(C.net, -.5);
  m.wide = c.column(m.flights[1], 1, { out: 3.1, up: 8, nm: 'Outside the third net' });
  // (Higher over its net than the other and so further back: whoever leaves the gull alone must not meet it again on his way up. The net is two metres wider for whoever cuts the corner. No fruit
  // leads there: it is a thing to be seen, and not where a line of fruit sends somebody who has not looked.)
  m.short = { s: m.nets[4][0] - 3, u: .9, y: 43 }; c.stack(m.short.s, m.short.u, m.short.y, 3, 'Inside the fifth net');
  c.foe('airlane', m.short.s, m.short.u, m.short.y + 3 * 1.152 + .5, 'Gull on the boxes', { range: 0, speed: 0, aloft: true });

  c.deck('Surf terrace', m.land, slide, 16, high);
  m.walkers = [[a + 103, .5], [a + 111.5, -4.6]];
  c.foe('grunt', ...m.walkers[0], high, 'First walker', { range: 1.3, speed: 1.5 }); c.pile(a + 109, 0, high, 3, 'Skittles');
  c.foe('grunt', ...m.walkers[1], high, 'Second walker', { range: 1.2, speed: 1.5 }); c.pile(a + 117, -4.6, high, 2, 'Left corner');
  c.lip(slide, 12, high);

  // The fork: the ice widens to nineteen metres and a rock stands in the middle of it.
  m.half = s => { const t = s - slide, k = t < 14 ? 0 : t < 32 ? (t - 14) / 18 : t < 60 ? 1 : t < 78 ? (78 - t) / 18 : 0; return 6 + 3.5 * k * k * (3 - 2 * k); };
  const y = m.y = c.slick('Round the rock', slide, end, { from: high, to: out, wide: s => 2 * m.half(s) });
  m.rock = s => clamp(Math.min((s - m.nose) * .29, (m.tail - s) * .4), 0, 3.1);
  seaStack(c, m, y);
  for (const t of [35, 47, 59]) c.stack(slide + t, -6.3, y(slide + t), 2, 'Left of the rock');
  c.fruitLine(range(20, 74, 6).map(t => { const s = slide + t; return [s, m.rock(s) ? (m.rock(s) + m.half(s)) / 2 : t < 40 ? clamp((t - 14) / 16, 0, 1) * 4.6 : 4.6 - (t - 62) * .28, y(s)]; }), 'Right of the rock');
  c.row(slide + 82, 0, y(slide + 82), 2, { nm: 'Below the rock' });
}
/** The rock itself, too high to jump, and round its foot the same low kerb the slide has: whoever comes at it to one side of its nose is turned to that side
 * and loses nothing. The nose stands a little left of the middle, so that a runner who does not steer at all goes to the right, where it is clear. */
function seaStack(c, m, y) {
  const S = [m.nose, ...range(m.nose + 1, m.tail - 1, 2), m.tail], [ox, , oz] = c.p((m.nose + m.tail) / 2), oy = Math.round(y((m.nose + m.tail) / 2)), mid = s => -.8 * clamp((m.nose + 4 - s) / 4, 0, 1);
  const loft = (stations, ring) => { // both sides and the top of something long, drawn from [half width, height over the ice] at each station: no faces inside it
    const v = [], idx = [], n = ring(stations[0], 0).length; stations.forEach((s, i) => { const R = ring(s, i); for (const e of [-1, 1]) for (const [u, h] of R) { const [x, z] = c.plan.world(s, mid(s) + e * u); v.push(n2(x - ox), n2(y(s) + h - oy), n2(z - oz)); } });
    for (let r = 0; r < stations.length - 1; r++) { const at = (k, e, j) => (r + k) * 2 * n + (e > 0 ? n : 0) + j; for (let j = 0; j < n - 1; j++) for (const e of [-1, 1]) { const [p, q, o, t] = [at(0, e, j), at(1, e, j), at(1, e, j + 1), at(0, e, j + 1)]; e > 0 ? idx.push(p, q, o, p, o, t) : idx.push(p, o, q, p, t, o); } const [p, q, o, t] = [at(0, -1, n - 1), at(0, 1, n - 1), at(1, 1, n - 1), at(1, -1, n - 1)]; idx.push(p, q, o, p, o, t); }
    return { vertices: v, indices: idx };
  };
  const solid = { tex: 'solid', flatShading: true, solidSides: true, edgeGrinding: false };
  c.put({ t: 'mesh', nm: 'Kerb round the rock', p: [ox, oy, oz], ...loft(S, s => [[m.rock(s), -.5], [m.rock(s), .45], [Math.max(0, m.rock(s) - .7), .45]]), color: C.kerb, ...solid });
  const N = range(m.nose + 1.8, m.tail - 1.6, 3.6), tall = i => 5.5 + 3 * hash('surf', i) + (i > 1 && i < 6 ? 2 : 0), foot = s => s === N[0] || s === N.at(-1) ? 0 : m.rock(s) - .55; // (a sharp edge at either end closes it)
  c.put({ t: 'mesh', nm: 'Sea stack', p: [ox, oy, oz], ...loft(N, (s, i) => [[foot(s), -.5], [foot(s) * (.86 + .1 * hash('w', i)), tall(i) * .5], [foot(s) * .6, tall(i)]]), color: C.rock, ...solid });
}
const over = (m, s, u) => s < m.nose - 12 ? 0 : s > m.tail + 2 ? 0 : u;
/** At a walker from behind, with a Spin when he is an arm and a half away: it flies on the way he was running. */
function* spun(b, [s, u]) {
  const [x, z] = b.plan.world(s, u), e = b.level.enemies.filter(q => q.alive).sort((p, q) => Math.hypot(p.group.position.x - x, p.group.position.z - z) - Math.hypot(q.group.position.x - x, q.group.position.z - z))[0], o = e.group.position, far = () => Math.hypot(o.x - b.p.pos.x, o.z - b.p.pos.z);
  yield* b.until(() => far() < 2.9 || !e.alive || b.s > s, () => b.toward(o.x, o.z), 300, 'the walker'); yield* b.hold(() => ({ ...b.toward(o.x, o.z), spin: true }), 4);
}
/** Out to a column: aslant over to its line first, then along it. `to` is the middle of the net below, and he stays on that side of the boxes. */
const out = (b, k, to, by = 1.1) => { const u = k.u - Math.sign(k.u - to) * by, off = u - b.u, far = Math.abs(off) + 3; return Math.abs(off) > 2 ? b.plan.world(b.s + far, b.u + Math.sign(off) * far) : b.plan.world(k.s + 1.5, u); };
export function* ride(b, m) {
  yield* b.off(m.lip);
  for (const [s, , u = 0] of m.nets) yield* b.net(() => b.plan.world(s, u), { held: b.held });
  yield* b.down(() => b.plan.world(m.land + 4, 1));
  yield* spun(b, m.walkers[0]); yield* b.go(m.slide - 9, 0); yield* b.go(m.slide + 8, 0);
  yield* b.go(m.tail + 1, s => over(m, s, -6.3)); yield* b.go(m.end + 3, 0);
}
export function* boxes(b, m) {
  yield* b.off(m.lip);
  for (const [i, [s, , u = 0]] of m.nets.entries()) { const k = i === 2 ? m.wide : i === 4 && m.short; yield* b.net(() => k ? out(b, k, u, i === 4 ? 1.4 : 1.1) : b.plan.world(s, u), { spinAt: k ? k.y + (i === 4 ? 8.5 : 11.5) : undefined }); }
  yield* b.down(() => b.plan.world(m.land + 4, 1));
  yield* spun(b, m.walkers[0]); yield* b.go(m.slide - 11.5, -.6); yield* spun(b, m.walkers[1]); yield* b.go(m.slide - 1.5, -4.6); yield* b.go(m.slide + 8, 0);
  yield* b.go(m.tail + 1, s => over(m, s, -6.3)); yield* b.go(m.end + 3, 0);
}
