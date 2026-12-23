// 6 RAMPART: high and exposed. The walk on top of the great wall, round two sides of the temple: over the teeth of a broken
// battlement, along steps that slide out of a tower, past a corner with the whole temple in view, on two thin walls, across
// piers beside the temple, and off the top of a bridge without its crown. A miss drops into the dark and ends quickly.
import { C, SHOT } from '../kit.mjs';

export function build(course, a, next) {
  const DEEP = -15, down = leg => DEEP - leg.y; // the foot of the wall, in the world and on a leg
  /**
   * A piece of the wall: the paving he runs on, and the mass under it. The mass stands .8 m back, so that the paving throws a
   * shadow and nobody who falls short finds a second lip under it, where he could hang but not pull himself up.
   */
  const piece = (leg, f0, f1, r0, r1, y = 0, { c = C.floor, nm = 'wall walk', mass = C.temple2, in0 = .8, in1 = .8 } = {}) => {
    leg.block(f0, f1, r0, r1, y, { h: 1.4, c, nm });
    leg.block(f0 + in0, f1 - in1, r0 + .8, r1 - .8, y - 1.4, { bottom: down(leg), c: mass, nm: 'great wall', t: 'wall' }); // a wall: its edge cannot be caught
  };

  // ==== the east leg ========================================================================================================
  // ---- the walk: he comes up over the wall's lip and turns east. What is left of the parapet on his right stops a walker.
  // The first three teeth stand on the walk itself: he learns their distance where a miss is a step down
  a.block(-1, 29, -3.5, 3.5, .1, { h: 1.1, nm: 'wall walk' }); a.block(8.3, 28.2, -4.4, 4.1, -.08, { bottom: down(a), c: C.temple2, nm: 'great wall', edgeGrinding: false }); // its crown: low enough to walk back up from
  a.block(8.1, 28.8, 3.5, 4.9, .55, { bottom: -1, c: C.floor2, nm: 'parapet' });
  a.checkpoint(10, -2, .1, 'on the wall');
  const tooth = (f0, y, from = 0) => a.block(f0, f0 + 3, .7, 3.5, y, { bottom: from, c: C.ledge, nm: 'tooth' }); // from: its foot
  tooth(13.4, 1.6, .1); tooth(19.7, 1.6, .1); tooth(26, 1.6, .1);
  // ---- the battlement: the walk is gone, and no two of the teeth that still stand are alike: a long low one to line up on, one at the left
  // edge, a tall one at the right, a thin slab as wide as the wall, and a leap down behind it. Between the left and the right one a piece of
  // the walk has held: who jumps short lands there beside the crates, and climbs or runs on from it
  piece(a, 32, 36.6, -1, 3.5, .8, { c: C.ledge, nm: 'long tooth' });
  a.block(40.5, 48.5, -3.05, 3.45, 0, { bottom: down(a), c: C.floor2, nm: 'broken wall' }); a.crates(44.3, 2.1, 'ww', 0);
  a.block(39.6, 42.6, -3.1, -.3, 1.6, { bottom: -1, c: C.ledge, nm: 'left tooth' }); a.block(45.6, 48.6, .7, 3.5, 2.4, { bottom: -.2, c: C.ledge, nm: 'tall tooth' });
  piece(a, 51.6, 54.6, -3.5, 3.5, 1.6, { c: C.ledge, nm: 'wide tooth' });
  a.block(28.6, 58.8, -4.2, 5, -17, { bottom: down(a), c: C.temple2, nm: 'broken wall' });
  // ---- the sliding steps: two over a ledge that catches him, a pier, then one over nothing. They come out one after the other:
  // whoever goes with the first gets through in one run
  piece(a, 58.6, 65.4, -2.4, 4.6, 0, { in1: 0 }); a.checkpoint(61, 3.2, 0, 'before the steps'); a.crates(64, 3.3, 'ww', 0); // to break while the steps are in
  a.block(65.4, 80.6, -2.4, 4.6, -3.3, { bottom: down(a), c: C.floor2, nm: 'ledge that catches him' }); a.crates(76, 3, 'w/ww', -3.3);
  piece(a, 80.6, 84.8, -2.4, 4.6, 0, { c: C.ledge, nm: 'pier', in0: 0 }); piece(a, 94, 99, -3.5, 3.5, 0, { in1: 0 });
  a.wall(66, 80, -9.4, -2.6, down(a), 13, { nm: 'tower wall' }); a.wall(62.6, 91.8, -8.6, -2.4, down(a), 9.8, { c: C.wall2, nm: 'tower wall' });
  const out = { w: 3.2, d: 4, side: 'left', cycle: 4, beats: 2, slide: .7 };
  a.slot(70, -.3, 0, { ...out, beat: 0, nm: 'sliding step 1' }); a.slot(76, -.3, 0, { ...out, beat: 0, phase: .83, nm: 'sliding step 2' }); a.slot(89.4, -.3, 0, { ...out, beat: 1, nm: 'sliding step 3' });

  // ---- the corner tower: a tall ledge to haul up. A moa walks before the way out
  a.block(99, 101.2, -7, 7, 3.6, { h: 1.4, c: C.ledge, nm: 'lip of the corner tower' }); a.block(101.2, 113, -7, 7, 3.6, { h: 1.4, nm: 'corner tower' }); a.block(99.1, 112.2, -6.2, 6.2, 2.2, { bottom: down(a), c: C.temple2, nm: 'corner tower', t: 'wall' });
  a.checkpoint(103, 2.4, 3.6, 'corner tower'); a.crates(111, 4.6, 'w/www', 3.6);
  a.enemy('moa', 108.6, -3.2, 3.6, { walk: 'across', range: 2.2, speed: 1.5, nm: 'moa at the way out' });

  // ==== the north leg: down off the tower, a balcony to look from, then two thin walls ======================================
  const b = course.leg(178, 36, -717, 'N');
  piece(b, 0, 3.2, -5, 5, 2.4, { in1: 0 }); piece(b, 3.2, 6.2, -5, 5, 1.2, { in0: 0, in1: 0 }); piece(b, 6.2, 21.4, -3.6, 3.6, 0, { in0: 0, in1: 0 });
  // Two walls side by side, one of them broken at a time. By the ties he changes over; straight on along the right it is two leaps
  b.tiles(`
#.#
#..
#..
###
..#
..#
..#
###
#.#
#..
#..
`, { f: 21.4, r: -3.6, cell: 2.4, along: 2.4, y: 0, bottom: down(b), c: C.floor, nm: 'thin wall' });
  // the corner: straight on a high perch with crates on it. The turtle walks before it: on its back it is a springboard, and a column of
  // fruit over it shows the way up. The road turns left
  piece(b, 47.8, 65, -7, 7, 0, { nm: 'corner', in1: 0 }); b.enemy('turtle', 61, .8, 0, { walk: 'across', range: 2.6, speed: 1.6 });
  b.block(65, 69.3, -2.3, 2.3, 7.5, { bottom: down(b), c: C.option, nm: 'high perch' }); b.crates(67.5, 0, 'www', 7.5); b.fruit(62, .5, 2.1); b.fruit(63.5, .3, 4.6); b.fruit(65.5, 0, 7.3);

  // ==== the jog west: a quiet bastion, open to the temple's side. The road turns right ========================================
  const c = course.leg(178, 35, -775, 'W');
  piece(c, 10.2, 20, -4, 4, 0, { in1: 0 }); piece(c, 20, 37.5, -7, 7, 0, { nm: 'bastion', in0: 0 }); c.checkpoint(25, -1, 0, 'bastion'); c.crates(34.6, -3.6, 'w/ww', 0);

  // ==== the last leg north: the temple close on his left, the broken moon arm ahead of him ===================================
  const d = course.leg(148, 35, -782, 'N');
  const pier = (f0, f1, r0, r1, y) => d.block(f0, f1, r0, r1, y, { bottom: down(d), c: C.ledge, nm: 'pier' });
  // what is left of the wall: its left half, its right half, its whole width
  pier(3.4, 7, -3, .8, -1.2); pier(10.6, 15.2, -1.2, 3, 0);
  // a tongue of stone slides out of the next pier, towards him: his bridge while it is out
  pier(22, 28.4, -3, 3, .6); d.slot(20.2, .3, -.5, { w: 3.6, d: 3.4, cycle: 4, beats: 2, slide: .7, nm: 'sliding tongue' });
  pier(32.6, 36.4, -.8, 3, -.8); pier(40, 46, -3.4, 3.4, -1.6);
  // the bridge without its crown: up, off the top between the broken posts, and down to where the rail begins. The one wide gap of the wall: it
  // wants a held jump. He sees it from the foot of the bridge, has the whole slope to run up and six metres to land on
  d.ramp(46, 60, -1.6, 3, 5.2, { nm: 'bridge' }); d.block(60, 65.6, -2.6, 2.6, 3, { h: 1.6, nm: 'bridge' });
  d.block(71.2, 77.4, -2.6, 2.6, 3, { h: 1.6, nm: 'bridge' }); d.ramp(77.4, 88, 3, -1, 5.2, { nm: 'bridge' });
  for (const [f, y] of [[64, 4.9], [71.3, 5.5]]) for (const r of [-3.9, 2.5]) d.block(f, f + 1.5, r, r + 1.4, y, { bottom: .6, c: C.temple2, nm: 'broken post' });
  piece(d, 88, 98, -5, 5, -1, { nm: 'end of the wall' }); d.checkpoint(93, 3, -1, 'end of the wall');

  // ---- falls end at y 26: south of the wall, north of its first part, and in the whole chasm between the wall and the temple
  const fall = (x0, x1, z0, z1) => course.pit(x0, x1, z0, z1, 26, { floor: false, nm: 'fall from the wall' });
  fall(80.5, 101, -705.8, -657); fall(101, 215, -745, -640); fall(60, 101, -745, -717.2); fall(110, 215, -884, -745);

  // ---- fruit shows the line --------------------------------------------------------------------------------------------------
  a.trail(3, 11, { r1: 1.2, n: 4 }); a.fruit(15, 2.1, 1.6); a.arc(16.4, 19.7, { r0: 2.1, y0: 1.6, n: 1 }); a.arc(29, 32, { r0: 2.1, r1: 1.8, y0: 1.6, y1: .8, n: 2 }); a.fruit(34.8, .7, .8); a.arc(36.6, 39.6, { r0: -.4, r1: -1.4, y0: .8, y1: 1.6, n: 2 }); a.arc(42.6, 45.6, { r0: -1.2, r1: 1.5, y0: 1.6, y1: 2.4, n: 2 }); a.fruit(47.1, 2, 2.4); a.arc(48.6, 51.6, { r0: 1.6, r1: .8, y0: 2.4, y1: 1.6, n: 2, up: 1.3 }); a.arc(54.6, 58.6, { r0: .5, y0: 1.6, y1: 0, n: 3, up: 1.2 });
  a.trail(82, 84, { r0: -.4, n: 2 }); a.trail(95.4, 97.8, { r0: -.6, n: 2 });
  b.trail(8, 18, { n: 4 }); b.trail(25, 31, { r0: -2.4, n: 3 }); b.trail(35, 40, { r0: 2.4, n: 3 }); b.trail(43, 46, { r0: -2.4, n: 2 });
  b.arc(21.4, 26.2, { r0: 2.4, n: 2 }); b.arc(40.6, 45.4, { r0: 2.4, n: 2 }); // the bold line
  c.arc(7, 10.2, { y0: 1, y1: 0, n: 2 }); c.trail(14, 24, { r0: 0, r1: 1, n: 3 });
  d.arc(0, 3.4, { r0: -.4, y1: -1.2, n: 1 }); d.arc(7, 10.6, { y0: -1.2, y1: 0, n: 1 }); d.trail(24, 27, { y0: .6, n: 2 }); d.arc(28.4, 32.6, { y0: .6, y1: -.8, n: 2 }); d.trail(48, 58, { y0: -.9, y1: 2.4, n: 4 }); d.arc(65.6, 71.2, { y0: 3, n: 3, up: 2.2 }); d.trail(79, 86, { y0: 2.4, y1: -.2, n: 3 });

  // ---- the camera's line and its two views -----------------------------------------------------------------------------------
  for (const [f, r, y] of [[1, 0, 0], [8, .5, 0], [15, 1.4, 0], [22, 2.1, .6], [29, 1.8, 1.2], [36, 1, .8], [43, .5, 1.6], [50, .5, 2], [57, .4, .8], [63, .2, 0], [70, 0, 0], [77, 0, 0], [84, 0, 0], [91, 0, 0], [97, 0, 1]]) a.cam(f, r, y);
  a.cam(101, -.2, 3.6); a.cam(106, -.6, 3.6, 7); for (const [f, y] of [[-2, 3.6], [4, 1.4], [11, 0], [18, 0], [25, 0], [32, 0], [39, 0], [46, 0], [52, 0]]) b.cam(f, 0, y); b.cam(57.6, -.4, 0, 7);
  for (const f of [6, 12, 18, 24]) c.cam(f, 0, f > 8 ? 0 : 1); c.cam(29.6, .4, 0, 7);
  for (const [f, y] of [[-2, 0], [5, -.8], [12, -.4], [19, -.2], [26, .6], [33, -.4], [40, -1.4], [46, -1.6], [53, .8], [60, 3], [67, 3], [76, 3], [82, 1.3], [88, -1]]) d.cam(f, 0, y);
  b.view(-3, 21, -16, 14, -8, 14, { ...SHOT.vista, turn: -34, nm: 'the temple whole' });
  d.view(-4, 90, -16, 16, -12, 16, { dist: 11, tilt: 9.5, aim: 3.3, fov: 59, feather: 6, nm: 'beside the temple' }); // the course camera with its chin up: the crystal stays in the picture, and nothing moves while he leaps off the bridge

  // ---- the scripted player -----------------------------------------------------------------------------------------------------
  a.run(10, .6, { y: .1 }).hop(11.8, 14.8, { r: 1.9, y: .1, y1: 1.6 }).hop(16.4, 21.2, { r: 2.1, y: 1.6 }).hop(22.7, 27.4, { r: 2.1, y: 1.6 }).hop(29, 33.6, { r: 2.1, r1: 1.4, y: 1.6, y1: .8 }).hop(36.6, 41.1, { r: -.2, r1: -1.7, y: .8, y1: 1.6 }).hop(42.6, 47.1, { r: -1.2, r1: 2, y: 1.6, y1: 2.4 }).hop(48.6, 52.9, { r: 1.7, r1: .7, y: 2.4, y1: 1.6 }).hop(54.6, 60.4, { r: .6, y: 1.6, y1: 0 });
  a.run(62, .2).hop(65.4, 70, { r: -.4, when: [{ slot: 'sliding step 1', in: .8, for: .4 }, { slot: 'sliding step 2', in: 1.5, for: .4 }], stay: a.at(62.4, -.2, 0) }).hop(71.6, 76, { r: -.4 }).hop(77.6, 82, { r: -.4 }).hop(84.8, 89.4, { r: -.4, when: { slot: 'sliding step 3', in: .8, for: .4 }, stay: a.at(82, -.2, 0) }).hop(91, 95.4, { r: -.4 }).hop(98.4, 101, { r: -.6, y: 0, y1: 3.6, hold: 'tap', hang: true });
  a.run(103.4, -4.6, { y: 3.6 }); b.run(1, -2.6, { y: 2.4 }).run(9, 0).run(19, -1);
  b.run(22, -2.4).run(29.8, -2.4).run(29.8, 2.4).run(39.4, 2.4).run(39.4, -2.4).run(48.4, -2.4).run(57, -1);
  c.run(4, 0, { y: 1 }).hop(7, 12, { r: 0, y: 1, y1: 0 }).run(18, .6).run(24, 1.4).run(28.6, 2.4);
  d.run(-3, -.2).hop(0, 5.2, { r: -.4, y: 0, y1: -1.2 }).hop(7, 12.4, { r: -.2, r1: .3, y: -1.2, y1: 0 }).hop(15.2, 20.2, { r: .3, y: 0, y1: -.5, when: { slot: 'sliding tongue', in: .75, for: .5 }, stay: d.at(12.6, .3, 0) }).run(24, .3, { y: .6 }).hop(28.4, 34.4, { r: .4, r1: .8, y: .6, y1: -.8 }).hop(36.4, 42, { r: .7, r1: .3, y: -.8, y1: -1.6 });
  d.run(46, 0, { y: -1.6 }).run(60.6, 0, { y: 3 }).hop(65.6, 73.6, { y: 3, hold: 'full' }).run(80, 0, { y: 1.6 }).run(94, 0, { y: -1 });
  // the other ways
  course.alt('down between the teeth', a.at(41, -1.7, 1.6), () => a.run(43.4, 0).act('hit', 44.3, 2.1, 0).act('wait', 44, 2, 0, { s: .7 }).run(43.6, 2).hop(44.7, 47, { r: 2.1, y1: 2.4, hang: true }), [1, 0, 0]);
  course.alt('on from between the teeth', a.at(44, 0, 0), () => a.run(46.4, -1.2).hop(48.5, 52.8, { r: -1.2, y1: 1.6, hold: 'full', hang: true }).hop(54.6, 60.4, { r: -.8, r1: 0, y: 1.6, y1: 0 }), [1, 0, 0]);
  course.alt('low road under the steps', a.at(69.6, .6, -3.3), () => a.act('hit', 76, 3, -3.3).run(77.4, .8, { y: -3.3 }).hop(80.6, 82, { r: .8, y: -3.3, y1: 0, hold: 'full', hang: true }), [1, 0, 0]);
  course.alt('crates on the tower', a.at(101, 0, 3.6), () => { a.act('hit', 111, 4.6, 3.6).run(106, 2.6, { y: 3.6 }).run(103.6, -4.6, { y: 3.6 }); b.run(1, -2.6, { y: 2.4 }).run(8, 0); }, [1, 0, 0]);
  course.alt('straight on along the thin wall', b.at(9, 1), () => b.run(15, 2.4).hop(21.4, 27.6, { r: 2.4, hold: 'full' }).run(36, 2.4).hop(40.6, 46.8, { r: 2.4, hold: 'full' }).run(52, 1));
}
