// 5 NET WALL — one crack, crossed three times. Out of the last street he goes down two steps into a quiet court, and the great wall
// stands in front of him, split from top to bottom, with light behind the crack. He climbs from one side of it to the other: hand over
// hand along a wide net, with a leap off a tall net, and at last with a jump on the run along the top. Who falls from the lower half
// lands in the court, who falls from the upper half lands in the crack beside the middle ledge, or on the floor of the gallery.
import { C, SHOT } from '../kit.mjs';

export function build(course, a, next) {
  // g: the wall. f 0 = its foot, r 0 = the middle of the crack, y 0 = the floor of the court (4 m in the world)
  const g = course.leg(50, 4, -696.5, 'N'), DEEP = -16, DARK = C.pit;
  /** Plain masonry: the body of the wall. */
  const mass = (f0, f1, r0, r1, y, c = C.temple, bottom = DEEP, nm = 'great wall') => g.block(f0, f1, r0, r1, y, { bottom, c, nm });
  /**
   * A ledge of the wall: a light slab he stands on, and the masonry under it, set a little back. The masonry runs up inside the slab: if it
   * ended under it, its own top would be a second lip a metre lower, and he could hang on there where he should fall.
   */
  const ledge = (f0, f1, r0, r1, y, c = C.temple2, back = .3, side = .1) => { g.block(f0, f1, r0, r1, y, { c: C.ledge, nm: 'ledge' }); mass(f0 + .2, f1 + back, r0 + side, r1 - side, y - .1, c); };

  // ==== the court: the wall grows while he walks towards it. One crab walks across his way, seen from the steps, with room on both sides ====
  const court = { bottom: DEEP, nm: 'court' };
  g.block(-41.5, -34.5, -8, 8, 2, { ...court, c: C.floor2, nm: 'broad step' });
  g.block(-41.5, -34.5, -27, -8, 0, court); g.block(-41.5, -34.5, 8, 27, 0, court); g.block(-34.5, -17, -27, 27, 0, court); g.block(-17, 9, -27, 27, 0, court);
  g.wall(-41.5, -3.5, -36, -27, DEEP, 10.6, { nm: 'court wall' }); g.wall(-41.5, -3.5, 27, 36, DEEP, 13, { c: C.wall2, nm: 'court wall' });
  g.checkpoint(-30, 2.8, 0, 'court'); g.enemy('grunt', -19.5, -3.4, 0, { walk: 'across', range: 2.8, speed: 1.7, nm: 'crab in the court' });
  // what broke out of the wall lies on the right, against the buttress: up on it for the crates
  mass(-8.5, -3.5, 14.5, 18.5, 2, C.option, -1, 'fallen block'); mass(-10, -3.5, 18.5, 25, 4.5, C.option, -1, 'fallen block'); g.crates(-6, 22.4, 'w/ww', 4.5);

  // ==== the crack. A dark niche at its foot with crates straight ahead of him; above it a hollow, open to the back: that is the light he
  // sees from the court. It is wider behind the front than in it, so that nobody kicks himself up between its sides ==============
  mass(9, 20.4, -2.1, 2.1, 4.4, DARK, DEEP, 'crack'); mass(3.9, 20.4, -2.1, 2.1, 11, DARK, 4.4, 'crack'); g.crates(7, 0, 'w/ww', 0);
  g.block(3.6, 5.6, -2, 2, 11.1, { h: 1, c: C.floor2, nm: 'floor of the hollow' }); g.block(5.6, 19.3, -5, 2, 11.1, { h: 1, c: C.floor2, nm: 'floor of the hollow' });
  mass(5.8, 20.4, -5, -2.1, 11); g.block(19.3, 20.5, -5, 2, 13.1, { bottom: 10.1, c: C.temple2, nm: 'parapet' }); g.crates(14.5, -.6, 'www', 11.1);

  // ==== the lower half: a net, two hops, and the first crossing along a wide net ===================================================
  ledge(0, 3.7, -19, -10.5, 5.7, C.temple); ledge(0, 3.7, -10.5, -7, 7.8, C.temple); ledge(0, 3.7, -7, -2, 9.9, C.temple);
  g.net(0, -13.5, 5.7, { len: 5.6, nm: 'first net' });
  g.net(3.5, 1.6, 12.6, { len: 2.6, w: 11.2, nm: 'wide net' });

  // ==== the middle ledge, and the second crossing: a haul to the right, a leap onto the tall net, a leap off it to the left ==========
  ledge(3.5, 7.2, 2, 8.5, 12.6); ledge(3.5, 7.2, 8.5, 14.5, 16.4);
  g.checkpoint(6, 6.8, 12.6, 'middle ledge'); g.crates(5.7, 13, 'w/ww', 16.4);
  g.net(7.2, 2.8, 23.8, { len: 6, w: 3.2, nm: 'tall net' });

  // ==== the left side again: a long ledge past an open gallery, where he looks right through the wall at the temple. Then a torn net: he
  // catches the lower half, leaps to the upper half and climbs out on top ===========================================================
  g.block(3.5, 7.2, -19, -2, 22.6, { c: C.ledge, nm: 'long ledge' }); mass(3.7, 7.4, -19, -5, 22.5, C.temple2); mass(3.7, 5.6, -5, -2.2, 22.5, C.temple2);
  mass(7.2, 20.4, -19, -10, 30.5); mass(7.3, 20.4, -10.1, -5, 22.4);
  g.block(7.2, 11, -10, -2, 22.6, { c: C.floor2, nm: 'gallery' }); g.block(11, 19.3, -10, 2, 22.6, { c: C.floor2, nm: 'gallery' }); g.block(19.3, 20.5, -10, 2, 24.6, { bottom: 21.4, c: C.temple2, nm: 'parapet' });
  for (const f of [8.6, 17.4]) g.pillar(f, -5.8, 29.4, 1.8, { bottom: 22.6, c: C.temple2, nm: 'column' });
  g.checkpoint(6, -5.8, 22.6, 'gallery'); g.crates(14, -8, 'ww', 22.6);
  g.net(7, -16.4, 28, { len: 3, w: 3, nm: 'torn net, lower half' }); g.net(7, -11.7, 30.6, { len: 3.4, w: 3, nm: 'torn net, upper half' });

  // ==== the top: he runs along the wall over the gallery and jumps the crack for the third time, up onto the highest part. Over a last
  // crest, and the walk on the wall lies before him ================================================================================
  g.block(7, 20.5, -19, -2, 30.6, { c: C.ledge, nm: 'top of the wall' });
  // the far side of the crack is dark under its slab: that is how he sees the gap from up here
  ledge(7, 20.5, 2, 12, 32.5, C.temple, -.1, .3); mass(7.15, 20.35, 2.1, 4, 32.3, DARK, 22.7, 'crack');
  mass(7.2, 20.5, 12, 30, 30); g.block(9.3, 18, 12, 30, 32, { h: 2, c: C.floor, nm: 'top of the wall' });
  g.block(8.6, 18.8, 12.6, 18.6, 33.9, { bottom: 27, c: C.ledge, nm: 'crest' }); g.crates(18.6, 7.6, 'w/ww', 32.5);
  mass(5.9, 9.3, 23, 29.9, 30.9, C.temple2, 24, 'corbel'); // it carries the raised course of the walk that begins here

  // ==== the rest of the wall: a tower on the left and a buttress on the right frame the climb. Plain towers and piers at its back ======
  mass(-3.5, 23.5, -36, -19, 39, C.temple, DEEP, 'wall tower'); g.block(-4.3, 24.3, -36.8, -18.2, 41, { h: 2, c: C.temple2, nm: 'wall tower' });
  mass(-3.5, 7.2, 14.5, 28, 30, C.temple, DEEP, 'buttress');
  mass(5.5, 20.5, -104, -36, 32, C.temple2); mass(6.5, 19.5, -114, -104, 22.4, C.temple2, DEEP, 'broken end'); mass(3, 23.5, -92, -78, 35.4, C.temple, DEEP, 'wall tower');
  // whoever goes over the back edge is lost at once: from the top, and out of the hollow. The lower one is as wide as he can fly out of the
  // hollow, or he would come down alive on the plaza behind the wall, a third of the course further on
  course.pit(13, 60, -745, -717.2, 26, { floor: false, nm: 'fall from the wall' }); course.pit(12, 80, -741, -717.2, 9, { floor: false, nm: 'fall from the crack' });

  // ---- the camera's line: across the court to the first net, up beside the last net, and round the corner on top, east along the walk.
  // Over the walk it runs a few metres high, so that the gallery under the walk still belongs to the climb ------------------------------
  for (const [f, r, y] of [[-36, 0, 2], [-30, 0, 0], [-22, -2.4, 0], [-14, -5.8, 0], [-7, -8.7, 0], [-1, -9.5, 0], [1.4, -9.5, 8], [4, -9.5, 16], [9, -9.5, 23], [9.5, -9.5, 28.5]]) g.cam(f, r, y);
  for (const [f, r, y] of [[11.4, -7.1, 32.8], [12.6, -2.4, 36], [13.2, 3, 37.2], [13.5, 9, 37.2], [13.5, 14, 36.6], [13.5, 19, 34]]) g.cam(f, r, y);
  // In the court and on the front of the wall the picture looks straight at the wall, wherever he climbs, and so does his stick
  const ahead = (f0, f1, r0, r1, nm) => course.add({ t: 'zone', p: g.at((f0 + f1) / 2, (r0 + r1) / 2, 0), s: [r1 - r0, 1, f1 - f0], dir: 'S', nm });
  ahead(-33, -3.5, -27, 27, 'the court looks at the wall'); ahead(-3.5, 7, -10, 14.5, 'the climb looks at the wall');
  g.view(-33, -14, -40, 40, -8, 14, { ...SHOT.tall, tilt: -5 });
  // The climb is seen straight on, the last net and the left end of the top as well: the temple comes up over the lip while he climbs. As he
  // walks to the right the shot lets go, and the picture swings round to the walk with him
  g.view(-6, 27, -26, 21, -8, 30.5, { ...SHOT.climb, feather: 5 }); g.view(-8, 30, -28, -7.5, 14, 52, { ...SHOT.climb, feather: 7, nm: 'view on the last net' });

  // ---- fruit: it draws the line he takes ----------------------------------------------------------------------------------------------
  g.trail(-24, -4, { r0: -2.5, r1: -13.5, n: 6 }); g.trail(-.6, -.6, { r0: -13.5, y0: 1.6, y1: 3.8, n: 2 });
  g.fruit(1.8, -8.8, 7.8); g.trail(2.7, 2.7, { r0: -1, r1: 4.6, y0: 10.4, n: 4 });
  g.arc(6, 6.3, { r0: 8.5, r1: 4.6, y0: 16.4, y1: 18, n: 2 }); g.arc(6, 5.6, { r0: 1.2, r1: -2, y0: 21.4, y1: 22.6, up: 1.2, n: 3 });
  g.trail(4.8, 4.8, { r0: -4, r1: -14.4, y0: 22.6, n: 5 }); g.arc(6.2, 6.2, { r0: -15.4, r1: -12.2, y0: 26, y1: 27.6, up: .9, n: 2 });
  g.fruit(9.8, -9.8, 30.6); g.fruit(11.8, -7, 30.6); g.fruit(12.9, -4.2, 30.6); g.arc(13.2, 13.4, { r0: -2, r1: 2, y0: 30.6, y1: 32.5, n: 3 }); g.trail(13, 13.5, { r0: 14, r1: 17.4, y0: 33.9, n: 2 });

  // ---- the scripted player ----------------------------------------------------------------------------------------------------------
  const tap = { hold: 'tap', hang: true };
  const low = () => g.act('climb', 1.6, -13.5, 5.7, { at: g.at(-1, -13.5, 0) }).hop(1.8, 1.8, { r: -10.9, r1: -9, y: 5.7, y1: 7.8, ...tap }).hop(1.8, 1.8, { r: -7.4, r1: -5.4, y: 7.8, y1: 9.9, ...tap }); // the edge of a hop onto a block is where the block stops him
  g.run(-36, 0, { y: 2 }).run(-28, 0).run(-18, -3.6, { spin: 6 }).run(-12, -8).run(-2.4, -13.5); low();
  g.act('climb', 2.6, -3.2, 11, { off: false, at: g.at(2.3, -3.2, 9.9) }).act('shift', 2.6, 3.4, 11).act('climb', 4.4, 3.4, 12.6);
  g.run(4.6, 6, { y: 12.6 }).hop(4.8, 5.2, { r: 8.1, r1: 10, y: 12.6, y1: 16.4, ...tap });
  g.hop(5.6, 6.4, { r: 8.5, r1: 3.6, y: 16.4, y1: 18.6, onto: 'net' }).act('shift', 6.3, 1.8, 19).act('climb', 6.3, 1.8, 21, { off: false }).act('leap', 5.4, -4, 22.6);
  g.run(4.6, -9, { y: 22.6 }).run(5, -16.4, { y: 22.6 }).hop(5.4, 6.4, { r: -16.4, r1: -16.4, y: 22.6, y1: 25.6, onto: 'net' }).act('climb', 6.4, -16.4, 26.2, { off: false }).act('leap', 6.4, -11.7, 28.2, { onto: 'net', hold: 'tap' }).act('climb', 8.4, -11.7, 30.6);
  g.run(10, -9.6, { y: 30.6 }).run(12.4, -5.6, { y: 30.6 }).hop(13.2, 13.4, { r: -2, r1: 4, y: 30.6, y1: 32.5, hang: true }).hop(13.4, 13.5, { r: 12.2, r1: 14, y: 32.5, y1: 33.9, ...tap }).run(13.5, 21, { y: 32 });

  course.alt('straight on into the crack', g.at(-35, 0, 2), () => { g.run(-10, 0).act('hit', 7, 0, 0).run(-1.4, 0).run(-3, -9); });
  course.alt('fallen block', g.at(-6, 9, 0), () => { g.hop(-6, -6, { r: 14.1, r1: 16, y: 0, y1: 2, ...tap }).hop(-6, -6, { r: 18.1, r1: 20, y: 2, y1: 4.5, ...tap }).act('hit', -6, 22.4, 4.5).run(-12, 16); });
  course.alt('fallen from the wide net', g.at(1.4, .6, 0), () => { g.run(-2, -9).run(-2.4, -13.5); low(); });
  course.alt('fallen into the crack', g.at(5, 0, 11.1), () => { g.run(5, 5, { y: 12.6 }); });
  course.alt('crates in the hollow', g.at(5.2, 4.4, 12.6), () => { g.run(5.2, 0, { y: 11.1 }).act('hit', 14.5, -.6, 11.1).run(5, 0, { y: 11.1 }).run(5, 5, { y: 12.6 }); });
  course.alt('crates on the block', g.at(5.2, 9.6, 16.4), () => { g.act('hit', 5.7, 13, 16.4).run(5.4, 9.6, { y: 16.4 }); });
  course.alt('an early leap', g.at(5.6, 10, 16.4), () => { g.hop(5.6, 6.4, { r: 8.5, r1: 3.6, y: 16.4, y1: 18.6, onto: 'net' }).act('shift', 6.3, 1.8, 19).act('leap', 5.4, -4, 22.6, { hang: true }); });
  course.alt('into the gallery', g.at(5, -8, 22.6), () => { g.act('hit', 14, -8, 22.6).run(5, -8, { y: 22.6 }); });
  course.alt('fallen from the last jump', g.at(12, 0, 22.6), () => { g.run(9, -3.6, { y: 22.6 }).run(4.8, -9, { y: 22.6 }).run(4.8, -16, { y: 22.6 }); });
  course.alt('off the side of the walk', g.at(6, 17, 30), () => { g.run(6, 21, { y: 30 }).hop(8.9, 11, { r: 21, y: 30, y1: 32, ...tap }); });
}
