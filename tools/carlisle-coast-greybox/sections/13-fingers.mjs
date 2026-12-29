// 13 · STORM FINGERS. Five long throws from one rock needle to the next, each of them nearly three seconds: high enough that the
// camera looks straight down on him, and time enough to choose. Every flight has one thing to decide, and all of it can be seen from the net before:
// a column to fall down through, something that hovers beside the line, a column with a Nitro behind it, one of two columns, and
// then nothing at all. Whoever only holds forward and keeps to the nets meets none of it.
import { Body, BOX, C, rad, shade, smooth } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'fingers';
export function build(c) {
  const a = start(id), top = level(id), high = 44, slide = slideAt(id), end = next(id), out = level('turbine');
  const m = c.section(id, 'Storm fingers', a, { lip: a + 14, land: a + 130.5, slide, end });
  c.deck('Storm quay', a, m.lip, 13, top, { color: C.rest }); c.check(a + 5, top, 'Storm fingers');
  c.lip(m.lip, 13, top);
  // The needles stand twenty-four metres apart and seven above one another, a step of four metres to one side or the other: never a zigzag, but nobody
  // gets to the fourth without steering. (Each throw is half a step stronger than the way asks for, so that a detour to a column still ends on the net.)
  m.nets = [[a + 19.5, top - 1.7, 0, { wide: 12, long: 11 }], [a + 39.5, 15.5, -3.5, { bounce: 56.8 }], [a + 63.5, 22.5, .5, { bounce: 57 }], [a + 87.5, 29.5, 5, { bounce: 56.6 }], [a + 111.5, 36.5, 5, { bounce: 55.4 }]];
  const f = m.flights = c.nets('Storm fingers', m.nets, { wide: 8.5, long: 8.5, stalk: false, last: [a + 134.5, high, 2] });
  for (const [i, [s, y, u]] of m.nets.entries()) needle(c, `Needle ${i + 1}`, s, u, y);

  m.first = c.column(f[0], -1, { out: 3.4, nm: 'Left of the second needle' });
  // What hovers is out of the way by a body and a half, but a Spin reaches it from the line, and throws it at the boxes behind. It hangs high and well short of the
  // needle: lower down, whoever left it alone would meet it again on his way up out of the net.
  const g = falling(c, f[1], 26); m.gull = { s: g.s - .7, y: g.y, u: g.u + 2.3 };
  c.foe('airlane', m.gull.s, m.gull.u, g.y, 'Gull beside the third needle', { range: 0, speed: 0, aloft: true });
  c.stack(m.gull.s, m.gull.u + 3, g.y - .4, 2, 'Behind the gull');
  m.third = c.column(f[2], 1, { out: 3.4, nm: 'Right of the fourth needle' });
  c.box(m.third.s, m.third.u + 2.4, m.third.y + BOX, 'nitro', 'Behind the column');
  m.near = c.column(f[3], -1, { out: 3.3, up: 11, count: 2, nm: 'Left of the fifth needle' });
  m.far = c.column(f[3], 1, { out: 4.3, up: 8, kinds: ['wood', 'life', 'wood'], nm: 'Right of the fifth needle' });
  // Whoever misses the third needle or the fourth to the left, or falls short of the fourth, is brought back once: a long net strung low between them over the
  // water, in a darker frame, because it is not the way. Nothing hangs over it, so the throw out of it goes clear, and it is strong enough from either end.
  m.low = [a + 82, 8, -4.1]; c.net('Storm net', ...m.low.slice(0, 2), { u: m.low[2], wide: 10, long: 27, bounce: 54, stalk: false }); c.lane.pop(); c.out.find(q => q.nm === 'Storm net').color = shade(C.net, -.5);
  for (const s of [a + 70, a + 94]) for (const u of [-8.4, .2]) needle(c, 'Post of the storm net', s, u, 8.2, .3);

  c.deck('Storm terrace', m.land, slide, 14, high); c.pile(a + 141, .8, high, 3, 'Storm terrace'); c.lip(slide, 12.5, high);
  // The S: 47 metres to the right, 47 to the left. It is a sixth faster than the other slides (and banked for that), and the second bend is a quarter narrower than the first.
  const bank = c.lean(slide, end, 580), y = m.y = c.slick('Storm slide', slide, end, { from: high, to: out, pace: 19.5, bank, wide: s => 12.5 - 3 * smooth((s - slide - 40) / 18) + 2 * smooth((s - slide - 78) / 14) });
  const at = (s, u) => [slide + s, u, y(slide + s) - Math.tan(rad(bank(slide + s))) * u]; // (what stands to one side of a banked bend stands higher or lower)
  pack(c, ...at(23, 3.4), 'Inside of the first bend');
  // The gate: three boxes between two Nitros. He may be a metre and a third out to either side and still Spin, and the first bend lets him out in the middle if he holds his line.
  pack(c, ...at(47, 0), 'Where it changes over'); for (const e of [-1, 1]) c.box(...at(47, e * 3), 'nitro', 'Post of the gate');
  // Two of them cross the second bend, one against the other, a Spin and a Spin two thirds of a second apart.
  c.foe('grunt', ...at(61, 0), 'First across the second bend', { range: 2.2, speed: 3, wake: 40 }); c.foe('grunt', ...at(73, 0), 'Second across the second bend', { range: 2.2, speed: 3, wake: 40, phase: 1.5 });
  pack(c, ...at(84, -2.7), 'Inside of the second bend');
}
/** Two boxes across the way and one on them, on a bend: boxes stay square to the world, so where the way runs aslant they stand further apart, corner to corner, and not in one another. */
function pack(c, s, u, y, nm) { const h = rad(c.plan.at(s).h), d = BOX / Math.max(Math.abs(Math.cos(h)), Math.abs(Math.sin(h))) / 2; for (const [k, l] of [[-d, 0], [d, 0], [0, 1]]) c.box(s, u + k, y + l * BOX, 'wood', nm); }
/** A plain throw `h` metres over the net it comes down on. */
function falling(c, f, h) { let q; for (let t = 1.2; t < 4; t += 1 / 60) { q = c.along(...f.from, f.to[0], f.to[2], f.bounce, t); if (t > 1.6 && q.y < f.to[1] + h) break; } return q; }
/** A finger of rock out of the sea with the net on its tip. */
function needle(c, nm, s, u, top, k = 1) {
  const [x, , z] = c.p(s, u), b = new Body(nm, { group: c.group }), h = top - 2.3 + 4, R = [[0, 4.6], [.3, 3.2], [.62, 2.7], [.86, 2.1], [1, 2.9]].map(([at, r]) => [at, r * k]);
  R.slice(1).forEach(([k, r], i) => { const [k0, r0] = R[i]; b.drum([x, -4 + k0 * h, z], r0, r, (k - k0) * h, 7, i % 2 ? C.rock2 : C.rock, { turn: s }); });
  c.put(b.emit({ castShadow: false }));
}
export function* ride(b, m) {
  yield* b.off(m.lip);
  for (const [i, [s, , u = 0]] of m.nets.entries()) yield* b.net(() => b.plan.world(s, u), { held: b.held, spinAt: i === 2 && !b.held ? m.gull.y + 4 : undefined }); // (one Spin as he falls past what hovers there)
  yield* b.down(() => b.plan.world(m.land + 4, 2));
  yield* slide(b, m);
}
function* slide(b, m) {
  yield* b.go(m.slide + 5, 0); yield* b.go(m.slide + 24, 2.6); yield* b.go(m.slide + 48, -.8); yield* b.go(m.slide + 60, 0); yield* b.go(m.slide + 72, -.8); yield* b.go(m.slide + 85, -3.4); yield* b.go(m.end + 3, 0);
}
/** Out to a column: over to its line first, then along it. `to` is the middle of the net below, and he stays on that side of the boxes. */
const beside = (b, k, to) => { const u = k.u - Math.sign(k.u - to) * 1.1, off = u - b.u, far = Math.abs(off) + 3; return Math.abs(off) > 1.5 && b.s < k.s - 3 ? b.plan.world(b.s + far * 1.5, b.u + Math.sign(off) * far) : b.plan.world(k.s + 1.5, u); };
export function* boxes(b, m) {
  yield* b.off(m.lip);
  const N = m.nets.map(([s, , u = 0]) => [s, u]), at = i => b.plan.world(...N[i]), col = (i, k, up = 11.5) => b.net(() => beside(b, k, N[i][1]), { spinAt: k.y + up });
  yield* b.net(() => at(0)); yield* col(1, m.first);
  yield* b.net(() => b.plan.world(m.nets[2][0], .6), { spinAt: m.gull.y + 4 });
  yield* col(3, m.third); yield* col(4, m.far); yield* col(4, m.near);
  yield* b.down(() => b.plan.world(m.land + 4, 2));
  yield* slide(b, m);
}
