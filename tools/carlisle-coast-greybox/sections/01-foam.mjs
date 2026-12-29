// 1 · FOAM STEPS. The whole course in small: a slide, and nets that turn what is left of it into height.
// He weaves past two pairs of boxes, runs off the white lip and is thrown. Forward is all he needs to hold: every net
// lies where a plain throw comes down. Four throws, about two seconds each: that is the beat of the course.
import { C } from '../course.mjs';
import { level, next, start } from '../path.mjs';

export const id = 'foam';
export function build(c) {
  const a = start(id), top = level(id), low = 18, m = c.section(id, 'Foam steps', a, { slide: a + 14, apron: a + 64, lip: a + 76, land: a + 150 });
  c.deck('Clifftop', a - 12, m.slide, 16, top, { thick: 2.4, color: C.rest });
  c.pile(a + 7, 0, top, 2, 'Starter parcels');
  c.part('clock', 'Stopwatch', a - 7, -5, top);
  const y = c.slick('First slide', m.slide, m.apron, { from: top, to: low, wide: 14 });
  // Left, then right, with the middle left clear: whoever wants them leans over and Spins, and has a second and a half for the other side.
  c.row(a + 31, -3, y(a + 31), 2, { nm: 'Left of the slide' }); c.row(a + 55, 3, y(a + 55), 2, { nm: 'Right of the slide' });
  c.fruitLine([[20, 0], [23.5, -1], [27, -2], [37, -1.4], [43, 0], [49, 1.4], [59, 1.4], [63, 0]].map(([s, u]) => [a + s, u, y(a + s)]));
  c.deck('First apron', m.apron, m.lip, 14, low); c.row(m.apron + 5, 0, low, 2, { nm: 'On the apron' });
  c.lip(m.lip, 14, low);
  m.nets = [[a + 81.6, low - 1.7, 0, { wide: 12 }], [a + 99, 20], [a + 117, 24], [a + 135, 28]];
  const f = c.nets('Foam steps', m.nets, { last: [a + 153, 32] });
  m.column = c.column(f[1], 1);
  c.deck('First landing', m.land, next(id), 14, 32);
  c.pile(m.land + 6, 0, 32, 2, 'Landing parcels');
}
export function* ride(b, m) {
  yield* b.go(m.slide + 9, 0); yield* b.go(m.slide + 18, -2.4); yield* b.go(m.slide + 42, 2.4); yield* b.go(m.apron + 2, 0);
  yield* b.off(m.lip);
  for (const [s, , u = 0] of m.nets) yield* b.net(() => b.plan.world(s, u));
  yield* b.down(() => b.plan.world(m.land + 3.5, 0));
}
/** Both pairs on the ice, and out to the side of the third net, down through the column there. */
export function* boxes(b, m) {
  yield* b.go(m.slide + 3, -1); yield* b.go(m.slide + 17.5, -4); yield* b.go(m.slide + 42, 3.4); yield* b.go(m.apron + 2, 0);
  yield* b.off(m.lip);
  for (const [i, [s, , u = 0]] of m.nets.entries()) { const k = i === 2 && m.column; yield* b.net(() => k ? b.plan.world(k.s, k.u - 1.2) : b.plan.world(s, u), { spinAt: k ? k.y + 11 : undefined }); }
  yield* b.down(() => b.plan.world(m.land + 3, 0)); yield* b.go(m.land + 8, 0);
}
