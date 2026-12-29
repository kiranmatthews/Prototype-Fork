// 1 · FOAM STEPS. The whole course in small: a slide, and nets that turn what is left of it into height.
// One Spin on dry stone, one on the ice, then boxes to the left and to the right of it for whoever leans over; and off the white lip
// he is thrown. Forward is all he needs to hold: every net lies where a plain throw comes down. Four throws, four beats each: that is
// the pulse of the course. The nets are long and lie close: he may keep Jump down the whole way and still comes across.
import { C } from '../course.mjs';
import { level, next, start } from '../path.mjs';

export const id = 'foam';
export function build(c) {
  const a = start(id), top = level(id), low = 18, slide = a + 12, lip = a + 80, m = c.section(id, 'Foam steps', a, { slide, apron: a + 68, lip, land: lip + 59.5, left: slide + 29, right: slide + 52 });
  c.deck('Clifftop', a - 12, slide, 16, top, { thick: 2.4, color: C.rest });
  c.pile(a + 6, 0, top, 2, 'Starter parcels');
  c.part('clock', 'Stopwatch', a - 7, -5, top);
  const y = c.slick('First slide', slide, m.apron, { from: top, to: low, wide: 14 });
  // The first two stand in the middle, a second after the ice begins: they open to a Spin and he loses nothing. The others leave the middle clear: whoever wants them leans over and Spins,
  // and has a second and a half to get across to the other side.
  for (const [s, u, nm] of [[slide + 14, 0, 'In the middle of the slide'], [m.left, -2.3, 'Left of the slide'], [m.right, 2.3, 'Right of the slide']]) c.row(s, u, y(s), 2, { nm });
  c.fruitLine([[19, -.4], [22.5, -1.2], [26, -1.9], [32.5, -1.9], [37, -1], [41.5, .3], [46, 1.5], [54, 1.6]].map(([s, u]) => [slide + s, u, y(slide + s)]));
  c.deck('First apron', m.apron, lip, 14, low); c.lip(lip, 14, low);
  // (He touches the first net two metres in. From there it is sixteen metres and a half to each middle with a tap and five more with Jump held, which still is the next net; and who holds it again flies over one
  // and just reaches the one after, or the landing. So nobody who presses forward falls between them, whatever his other thumb does: all sixteen ways of tapping and holding have been tried.)
  m.nets = [[lip + 4.5, low - 1.7, 0, { wide: 13, long: 9 }], [lip + 18, 20, 0, { wide: 13, long: 15 }], [lip + 34.5, 24, 0, { wide: 12, long: 13 }], [lip + 50.5, 28, 0, { wide: 12, long: 13 }]];
  const f = c.nets('Foam steps', m.nets, { last: [lip + 67.5, 32] });
  m.column = c.column(f[1], 1);
  c.deck('First landing', m.land, next(id), 14, 32);
  c.pile(lip + 71, 0, 32, 2, 'Landing parcels');
}
/** Down the middle with one Spin, a lean to either side for the box that stands nearest, and four throws. */
export function* ride(b, m) {
  yield* b.go(m.slide + 14.5, 0); yield* b.go(m.left + 1, -1.4); yield* b.go(m.right + 1, 1.4); yield* b.go(m.apron + 2, 0);
  yield* b.off(m.lip);
  for (const [s, , u = 0] of m.nets) yield* b.net(() => b.plan.world(s, u), { held: b.held });
  yield* b.down(() => b.plan.world(m.lip + 67.5, 0), { held: b.held });
}
/** Both pairs on the ice, and out to the side of the third net, down through the column there. */
export function* boxes(b, m) {
  yield* b.go(m.slide + 14.5, 0); yield* b.go(m.left + 1, -2.6); yield* b.go(m.right + 1, 2.6); yield* b.go(m.apron + 2, 0);
  yield* b.off(m.lip);
  for (const [i, [s, , u = 0]] of m.nets.entries()) { const k = i === 2 && m.column; yield* b.net(() => k ? b.plan.world(k.s, k.u - 1.2) : b.plan.world(s, u), { spinAt: k ? k.y + 7 : undefined }); }
  yield* b.down(() => b.plan.world(m.lip + 67.5, 0)); yield* b.go(m.lip + 72, 0);
}
