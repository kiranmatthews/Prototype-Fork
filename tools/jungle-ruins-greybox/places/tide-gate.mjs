// 1 TIDE GATE — read the holes. A clearing above the beach, two broken pylons, a drowned court with missing tiles (a fall
// only gets him wet), then the first deadly holes of the broken road. No enemies.
import { C } from '../kit.mjs';

export function build(course, a) {
  // ---- the clearing: the beach is behind him, the pylons ahead frame the temple --------------------------------------
  a.block(-8, 23, -13, 13, 0, { bottom: -5, nm: 'clearing' });
  a.block(2, 9, -13, -10.4, 1.1, { bottom: -2, c: C.floor2, nm: 'low wall' }); a.block(9, 16, -13, -11.2, 2.1, { bottom: -2, c: C.floor2, nm: 'low wall' });
  a.block(12, 15.4, 7.2, 10.6, 1.5, { bottom: -2, c: C.ledge, nm: 'fallen lintel' });
  a.wall(-8, 26, -31, -13, -5, 9.4, { c: C.jungle, nm: 'west bank' }); a.wall(-2, 14, -29, -15.5, 9.4, 12.6, { c: C.jungle2, nm: 'west crown' });
  a.wall(-8, 26, 13, 31, -5, 8.8, { c: C.jungle, nm: 'east bank' }); a.wall(6, 24, 16, 30, 8.8, 12, { c: C.jungle2, nm: 'east crown' });
  a.put('clock', 4.98, 6, .02); a.trail(9, 19, { n: 4 }); a.crates(17.5, -6.6, 'w/ww', 0);

  // ---- the gate: unequal pylons, no lintel ----------------------------------------------------------------------------
  a.block(23, 31, -5.6, 5.6, .6, { bottom: -5, c: C.ledge, nm: 'threshold' }); a.block(25.4, 31, -5.6, 5.6, 1.2, { bottom: -5, c: C.ledge, nm: 'threshold' });
   a.wall(22, 31, -13, -5.6, -5, 9.5, { nm: 'west pylon' }); a.wall(23.4, 29.6, -12, -7.4, 9.5, 16, { c: C.wall2, nm: 'west pylon' });
  a.wall(22, 31, 5.6, 13, -5, 8.6, { nm: 'east pylon' }); a.wall(24, 29, 8.6, 12.2, 8.6, 11.6, { c: C.wall2, nm: 'east pylon' });

  // ---- the drowned court: slabs 1.6 above shallow water; left in long hops, right on a causeway, crates in the middle --
  a.block(31, 73, -16, 16, -.4, { bottom: -5, c: C.shallow, nm: 'shallow water' });
  a.tiles(`
...####...
...####...
......##..
.##....##.
.##.......
....aa..#.
.#..aa.##.
.#.....#..
...##..##.
##.##.....
##......#.
...##...#.
...######.
...####...
`, { f: 31, r: -15, cell: 3, y: 1.2, bottom: -4, nm: 'court slab', legend: { a: { y: 1.2, c: C.ledge } } });
  a.crates(56.6, 0, 'w.w/www', 2.4);
  for (const [f0, f1, w, e] of [[31, 45, 9, 7.8], [45, 60, 8.4, 6.8], [60, 66, 9.9, 7.4]]) { a.wall(f0, Math.min(f1, 64), -19, -16, -5, w, { c: C.wall2, nm: 'court wall' }); a.wall(f0, f1, 16, 19, -5, e, { c: C.wall2, nm: 'court wall' }); }
  a.wall(26, 64, -34, -19, -5, 9.5, { c: C.jungle, nm: 'west bank' }); a.wall(64, 70.6, -34, -27, -5, 9.5, { c: C.jungle, nm: 'west bank' }); a.wall(26, 98, 19, 40, -5, 8.6, { c: C.jungle, nm: 'east bank' }); a.wall(36, 66, 22, 38, 8.6, 13, { c: C.jungle2, nm: 'east crown' });

  // ---- the corner: the road turns west, then north ---------------------------------------------------------------------
  // (In this bend the lens swings over the court's two far corners. Each is one solid block with no wall inside it: from inside he
  // looks out through its back, but an end wall in there would fill the picture)
  a.block(73, 84, -7, 10.5, 1.2, { bottom: -5, nm: 'corner' }); a.checkpoint(77, 2.4, 1.2, 'court');
  a.wall(84, 90, -11, 12, -5, 9.7, { c: C.jungle2, nm: 'north bank' }); a.wall(66, 84, 10.5, 24, -5, 8.5, { c: C.wall, nm: 'corner wall' });
  const b = a.from(78, -7, 1.2, 'left'); // west
  b.block(0, 20, -5, 6, 0, { bottom: -6, nm: 'cross road' }); b.wall(1, 20, -14, -5, -6, 7.4, { c: C.wall, nm: 'corner tower' }); b.crates(6, 3.9, 'ww'); b.enemy('grunt', 8.4, .6, 0, { walk: 'across', range: 2.6, speed: 1.7, nm: 'first crab' });
  b.wall(20, 27, -1.4, 6, -6, 9, { c: C.jungle, nm: 'west bank' }); b.wall(20, 26, -9, -1.4, -6, 7.8, { c: C.jungle, nm: 'west bank' });

  // ---- the broken road ---------------------------------------------------------------------------------------------------
  const c = b.from(15, 0, 0, 'right'), road = { bottom: -9, nm: 'road' }; // north, from (-22, 3.2, -72)
  c.block(6, 13, -5, 5, 0, road); c.trail(7, 12, { n: 3 });
  // two fingers: up the left one, a jump sideways, on along the right one
  c.tiles(`
###
..#
..#
#.#
#.#
#..
#..
#..
###
`, { f: 13, r: -5.1, cell: 3.4, along: 2.5, y: 0, bottom: -9, nm: 'fingers' });
  c.trail(16, 22, { r0: -3.4, n: 3 }); c.trail(29, 33, { r0: 3.4, n: 3 });
  const d = c.from(11); // the same road, 11 m on
  d.block(22, 27, -5, 5, 0, road);
  // stepped slot: 3 m on the left; 4.4 m on the right, to a higher slab with crates
  d.block(30, 39, -5, 0, 0, road); d.block(31.4, 39, 0, 5, 1.2, { ...road, c: C.ledge }); d.crates(34.4, 2.6, 'w/ww', 1.2); d.arc(26.6, 30.4, { r0: -2.5 });
  d.block(39, 47, -5, 5, 1.2, road); d.block(39.6, 45.4, -10, -5, 1.2, { ...road, c: C.floor2, nm: 'side court' }); d.crates(43, -7.6, 'ww/ww', 1.2); d.checkpoint(43, 2.4, 1.2, 'broken road');
  // broken stair: up two blocks, then a leap down over the hole behind it. The step there shows him the far side before he jumps
  d.block(47, 50, -5, 5, 2.6, { ...road, c: C.ledge, nm: 'stair' }); d.block(50, 57.4, -5, 5, 4, { ...road, c: C.ledge, nm: 'stair' }); d.trail(51, 56, { y0: 4, n: 3 });
  d.block(61, 64.4, -5, 5, 3, { ...road, c: C.ledge, nm: 'stair' }); d.block(64.4, 71, -5, 5, 1.6, road); d.arc(57.4, 61.6, { r0: 1.5, y0: 4, y1: 3, n: 3, up: 1.2 });
  // the cloister: a square well as wide as the court. Two slabs lead across it to the left, a broken gallery leads round it,
  // and one more slab off to the right only has crates. The road goes on from its far left corner.
  const walk = { ...road, c: C.floor2, nm: 'gallery' };
  d.block(68, 72, -21, -5, 1.6, walk); d.block(72, 78, -21, -17.2, 1.6, walk); d.block(81.4, 88, -21, -17.2, 1.6, walk); d.trail(70, 70, { r0: -7, r1: -14, y0: 1.6, n: 4 }); d.crates(69.6, -18.8, 'ww/ww', 1.6); d.arc(78, 81.4, { r0: -19, y0: 1.6 });
  d.block(75.4, 79.2, -6, -2.2, 2.4, { ...road, c: C.ledge, nm: 'well slab' }); d.block(79.8, 83.8, -13.2, -8.6, 1.6, { ...road, c: C.ledge, nm: 'well slab' });
  d.block(78.6, 83, .8, 4.8, 2.8, { ...road, c: C.option, nm: 'well slab with crates' }); d.crates(81.6, 2.8, 'w/ww', 2.8);
  d.arc(72, 75.4, { r0: -3.4, r1: -4, y0: 1.6, y1: 2.4 }); d.arc(77.8, 81.6, { r0: -6, r1: -8.8, y0: 2.4, y1: 1.6 });
  d.block(87.4, 107, -20, -10, .8, road); d.trail(98, 106, { r0: -15, y0: .8, n: 4 });
  // what lies beside it: banks on the west, walls round the cloister, a drop and tree tops on the east. Those near the road lie 8 m
  // and more below it, so that nobody takes them for a step
  course.pit(-80, 40, -192, -79, -6.5, { nm: 'dark under the road' });
  c.wall(6, 32, -14, -5.1, -9, 7.4, { c: C.jungle, nm: 'west bank' }); d.wall(21, 39.6, -15, -5, -9, 10.8, { c: C.jungle, nm: 'west bank' }); d.wall(39.6, 45.4, -16, -10, -9, 11.4, { c: C.wall2, nm: 'side court wall' });
  d.wall(45.4, 60, -34, -5, -9, 12, { c: C.jungle, nm: 'west bank' }); d.wall(47, 58, -32, -11, 12, 15.6, { c: C.jungle2, nm: 'west crown' }); d.wall(8, 34, -30, -15, -9, 12.2, { c: C.jungle2, nm: 'west crown' });
  d.wall(68, 88, -30, -21, -9, 11.2, { c: C.wall2, nm: 'cloister wall' }); d.wall(88, 108, -32, -20, -9, 13.4, { c: C.jungle, nm: 'west bank' }); d.wall(61, 87.8, 5, 9, -9, 12.4, { nm: 'cloister wall' });
  d.wall(87.8, 91.4, -9.6, 9, -9, 8.6, { c: C.wall2, nm: 'cloister wall' });
  c.wall(6, 35.5, 5.1, 10, -9, 8.5, { c: C.wall, nm: 'east wall' });
  for (const [f, r, w, n, y] of [[34, 14, 7, 8, -8], [43, 21, 11, 9, 1.2], [53, 13.5, 8, 7, -8], [58, 24, 12, 12, 2.6], [72, 16, 9, 11, -8], [84, 26, 12, 9, 1.4], [63.6, -10.4, 9, 6, -8], [64, -21.4, 11, 7, -.2], [97, 0, 10, 8, -8], [101, 13, 11, 12, -1.8]]) d.wall(f - n / 2, f + n / 2, r - w / 2, r + w / 2, -9, y, { c: f % 2 ? C.jungle : C.jungle2, nm: 'tree tops' });
  // two broken piers where the ravine opens. They go on beside the stair to the sill, for behind a lone column he would be out of sight,
  // and stay low: from the sill he looks over them and sees both ways through the ravine
  d.block(103, 106, -19.9, -17.6, 6.2, { bottom: -9, c: C.wall, nm: 'pier' }); d.block(106, 113, -19.9, -17.6, 5, { bottom: -9, c: C.wall, nm: 'pier' }); d.block(103, 113, -12.2, -9.9, 4.6, { bottom: -9, c: C.wall, nm: 'pier' });

  // ---- the camera's line and the scripted player ----------------------------------------------------------------------------
  // The line begins out at the gem's island: so on the beach and on the sea Up is up the course, too
  for (const [x, y, z] of [[7.4, 1, 136], [6, 1, 118], [2, .6, 98], [0, .6, 80], [0, .6, 62], [0, .6, 44], [0, .6, 30], [0, 1.2, 23], [0, 1.9, 18]]) course.cam(x, y, z);
  for (const f of [-8, -2, 4, 10, 16, 22]) a.cam(f); for (const f of [28, 34, 40, 46, 52, 58, 64, 70]) a.cam(f, 0, 1.2); a.cam(75, 0, 1.2); a.cam(77.4, -2, 1.2);
  for (const f of [0, 5, 10]) b.cam(f); b.cam(13.6, 1.2);
  for (const f of [4, 10, 16, 22, 28, 34]) c.cam(f); for (const [f, y] of [[28, 0], [34, .4], [40, 1.2], [46, 1.6], [50, 3.6], [56, 4], [61, 2.6], [66, 1.6]]) d.cam(f, 0, y);
  for (const [f, r, y, q] of [[71, -.6, 1.6, 4], [76, -3.6, 2], [81, -8, 2], [86, -12.4, 1.2, 5], [91, -15, .8, 4], [97, -15, .8], [103, -15, .8]]) d.cam(f, r, y, q);
  a.run(20, 0).run(29, 0, { y: 1.2 }).run(37, -3, { y: 1.2 });
  a.hop(40, 45, { r: -3, y: 1.2 }).hop(49, 53.4, { r: -2, r1: -1.6, y: 1.2, y1: 2.4 }); // the middle: over the crates' block
  a.run(54.6, -2.4, { y: 2.4 }).hop(57, 60.4, { r: -2.6, r1: -7.4, y: 2.4, y1: 1.2 }).hop(63.8, 68.6, { r: -6.6, r1: -4.4, y: 1.2 }).run(76, 0, { y: 1.2 });
  b.act('hit', 8.4, .6).run(12, 1); c.run(9, -2).run(18, -3.2).hop(24, 26, { r: -1.75, r1: 3.4 }).run(34, 3).run(36.4, -2);
  d.hop(27, 32.4, { r: -2.6, y: 0 }).hop(38.6, 41, { r: -2.4, y: 0, y1: 1.2 }).hop(46.4, 48.6, { r: 0, y: 1.2, y1: 2.6 }).hop(49.6, 52, { r: 0, y: 2.6, y1: 4 });
  d.hop(57.4, 62.6, { r: 0, y: 4, y1: 3 }).run(68, -2, { y: 1.6 }).hop(72, 77.2, { r: -3.4, r1: -4.1, y: 1.6, y1: 2.4 }).hop(78, 81.8, { r: -6, r1: -11.3, y: 2.4, y1: 1.6 }).hop(83.8, 89.2, { r: -11.8, r1: -13, y: 1.6, y1: .8 }).run(97, -15, { y: .8 }).run(106, -15, { y: .8 });
  course.alt('causeway', a.at(33, 4, 1.2), () => { a.run(35.5, 10.5, { y: 1.2 }).hop(43, 47.4, { r: 10.5, r1: 10, y: 1.2 }).run(50.4, 7.6, { y: 1.2 }).run(53.6, 9, { y: 1.2 }).hop(58, 62.4, { r: 10.5, r1: 10, y: 1.2 }).run(65.4, 6, { y: 1.2 }).run(69, 4, { y: 1.2 }); });
  course.alt('out of the water', a.at(42, -4, -.4), () => { a.hop(42.9, 45, { r: -3, y: -.4, y1: 1.2 }); });
  course.alt('upper slab', d.at(23, 2, 0), () => { d.hop(27, 32.6, { r: 2.4, y: 0, y1: 1.2 }); });
  course.alt('off the tip', c.at(14, -3.4, 0), () => { c.run(18, -3.4).hop(28, 34.4, { r: -3.4, hold: 'full' }); });
  course.alt('gallery', d.at(66, -2, 1.6), () => { d.run(70, -8, { y: 1.6 }).run(70.6, -16.4, { y: 1.6 }).run(73.6, -19, { y: 1.6 }).hop(78, 83.4, { r: -19, y: 1.6 }).run(87.6, -19, { y: 1.6 }).run(92, -16, { y: .8 }); });
  course.alt('crate slab', d.at(77, -4, 2.4), () => { d.hop(78, 80, { r: -2.2, r1: 2.4, y: 2.4, y1: 2.8 }).hop(79.6, 77.6, { r: .8, r1: -4, y: 2.8, y1: 2.4 }); });
}
